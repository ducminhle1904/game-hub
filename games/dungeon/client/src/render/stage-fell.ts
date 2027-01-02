// Cây đổ phía hình: cây đốn được (rung, nứt, nghiêng, nằm, mọc lại), khấc đá, bụi gai, suối của Dựng Lối và bóng mờ chỗ cây sẽ nằm.
// Góc nghiêng là hàm của giờ server (`lean`), không cộng dồn theo khung: máy 30 hay 144 khung/giây, người vào lại giữa chừng đều thấy một dáng.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import { FELL } from '../../../shared/config.ts';
import { awayFrom, fellYaw, trunkLen } from '../../../shared/fell.ts';
import type { FloorData, GameEvent, ObjDef, V2 } from '../../../shared/types.ts';
import { HERD } from './critters.ts';
import { U } from './cutaway.ts';
import { wood } from './forest-shapes.ts';
import type { WildLook } from './looks.ts';
import { glow, MAT } from './materials.ts';
import type { ObjView } from './stage-objs.ts';
import { stream, type Stream } from './stage-tide.ts';
import { BARS } from './tele.ts';

/** thân xoay quanh mặt cắt của gốc; nằm hẳn thì ngọn chạm đất nên quá vuông góc một chút */
const PIVOT = 0.5, REST = Math.PI / 2 + 0.045;
/** độ gắt của cú đổ: càng lớn càng chần chừ lúc đầu rồi sập nhanh lúc cuối */
const GRIT = 4.2;
/** Góc nghiêng (rad), u = 0 lúc gãy, 1 lúc chạm đất; quá 1 thì nảy nhẹ một nhịp rồi yên. */
export function lean(u: number, sec: number): number {
  if (u < 1) return (REST * (Math.cosh(GRIT * Math.max(0, u)) - 1)) / (Math.cosh(GRIT) - 1);
  return REST - 0.075 * Math.abs(Math.sin(sec * 13)) * Math.exp(-sec * 7);
}

export type Timber = 'land' | 'grow';
/** món cây đang hiện, thêm những gì Stage cần điều khiển */
export interface TreeView extends ObjView { fell(e: Extract<GameEvent, { k: 'fell' }>): void; /** thân nằm dài bao nhiêu (m) theo hướng v */ span: (v: number) => number; now: () => number; /** thân vừa chạm đất, cây vừa mọc */ on: (what: Timber, v: number, broken: boolean) => void; /** tán đang che quái: vẽ thưa */ thin: boolean; /** thân gác làm cầu: nằm thấp và bè ra cho người đi lên */ bridge: (v: number) => boolean }
export const isTree = (v: ObjView): v is TreeView => v.def.kind === 'tree';

const tinted = (m: THREE.Mesh, c: number): THREE.Mesh => { m.userData.tint = new THREE.Color(c); return m; };
function add(name: string, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(wood(name), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = !(mat instanceof THREE.MeshBasicMaterial);
  parent.add(m);
  return m;
}
const ease = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

/** hide: cây to giữa bụi rậm, chắn lối vào phòng giấu */
export function buildTree(o: ObjView, look: WildLook, hide: boolean): void {
  const v = o as TreeView, root = v.root, leaf = look.leaf[(v.def.id * 7) % 3];
  add('tree_stump', MAT.solid, root);
  const crack = new THREE.Group(); root.add(crack); add('tree_crack', MAT.solid, crack);
  // aim quay về hướng đổ, tilt nghiêng quanh mặt cắt, bole giữ góc xoay riêng của cây
  const aim = new THREE.Group(), tilt = new THREE.Group(), bole = new THREE.Group();
  aim.position.y = PIVOT; root.add(aim); aim.add(tilt); tilt.add(bole);
  add('tree_trunk', MAT.solid, bole);
  const top = tinted(add('tree_top', MAT.solid, bole), leaf), sheer = tinted(add('tree_top', MAT.thin, bole), leaf);
  const sprout = new THREE.Group(); sprout.position.y = PIVOT; root.add(sprout);
  tinted(add('shrub', MAT.solid, sprout), leaf).scale.setScalar(0.5);
  const bushes = hide ? [-1.45, 1.45, -0.75, 0.75].map((x, i) => { const b = tinted(add('bush', MAT.solid, root, x, 0, i < 2 ? 0 : 0.45), look.leaf[i % 3]); b.scale.set(0.85, 1.5 - (i >> 1) * 0.4, 0.7); return b; }) : [];
  const spin = v.def.r * (Math.PI / 180);
  /** hướng đang nhớ độ dài: dò vật chắn mỗi khung thì phí */ let known = -1, reach: number = FELL.len;
  let fall: { v: number; t0: number; t1: number; broken: boolean; down: boolean } | null = null, hit = 9, age = 9, gone = 9, sly = 0;
  v.span = () => FELL.len; v.now = () => 0; v.on = () => {}; v.bridge = () => false; v.thin = false;
  v.fell = (e) => { fall = { v: e.v, t0: e.t0, t1: e.t1, broken: !!e.broken, down: false }; };
  v.set = (st, val, snap) => {
    const was = v.st, before = v.v;
    v.st = st; v.v = val;
    if (st === 0) {
      fall = null;
      if (!snap && was === 0 && val > before) hit = 0;
      if (!snap && was === 2) { age = 0; v.on('grow', 0, false); } else if (was !== 0) age = 9;
      // hướng mặt nứt: về phía người đứng gần nhất, tức người đang chém
      if (val > before) { let bd = Infinity; for (const h of U.heroes.value) { const d = Math.hypot(h.x - root.position.x, h.z - root.position.z); if (d < bd) { bd = d; sly = Math.atan2(h.x - root.position.x, h.z - root.position.z); } } }
    }
    if (st === 2 && was !== 2) gone = snap ? 9 : 0;
  };
  v.update = (dt, t) => {
    hit += dt; age += dt; gone += dt;
    const now = v.now(), st = v.st, lying = st === 3, falling = st === 1 && !!fall;
    if (fall && !fall.down && (now >= fall.t1 || st >= 2)) { fall.down = true; v.on('land', fall.v, fall.broken || st === 2); }
    const dir = lying || st === 1 ? v.v : 0, u = fall ? (now - fall.t0) / Math.max(0.1, fall.t1 - fall.t0) : 1, down = lying || !!fall?.down;
    let a = lying || falling ? lean(fall ? (down ? Math.max(1, u) : Math.min(0.999, u)) : 1, fall ? Math.max(0, now - fall.t1) : 9) : 0;
    if (dir !== known) { known = dir; reach = v.span(dir); }
    const span = lying || st === 1 ? reach : FELL.len, bridge = (lying || st === 1) && v.bridge(dir), low = bridge ? Math.min(1, Math.max(0, u * 4 - 3)) : 0;
    aim.rotation.y = lying || st === 1 ? fellYaw(dir) - spin : 0;
    // nhát trúng: gốc giật rồi tắt dần; đã nứt thì còn rùng mình nhẹ
    const jolt = st === 0 ? Math.sin(hit * 46) * Math.exp(-hit * 8) * 0.06 * (1 + v.v * 0.35) : 0, worry = st === 0 && v.v >= 2 ? Math.sin(t * 21) * 0.006 + 0.02 : 0;
    if (st === 0 && (v.v || hit < 1)) { aim.rotation.y = sly - spin; a = jolt + worry; }
    // cầu nằm phẳng, lưng nhô khỏi mặt nước một gang: thấp hơn thì chìm mất, cao hơn thì che chân người đi trên đó
    tilt.rotation.x = a - low * (REST - Math.PI / 2); aim.position.y = PIVOT - low * 0.45;
    bole.rotation.y = -aim.rotation.y;
    // gãy ngọn ở chỗ vướng: rút ngắn trong phần tư cuối của cú đổ; thân làm cầu thì bè ra
    const near = Math.min(1, Math.max(0, u * 4 - 3)), long = 1 + (span / FELL.len - 1) * (falling || lying ? near : 0);
    tilt.scale.set(1 + low * 1.3, long, 1 - low * 0.6);
    const grown = st === 0 ? ease(Math.min(1, age / 0.7)) : 1;
    aim.visible = (st !== 2 || !!(fall && !fall.down)) && grown > 0.01; aim.scale.setScalar(Math.max(0.01, grown));
    top.visible = !down && !v.thin; sheer.visible = !down && v.thin;
    const open = st === 0 ? [0, 0.6, 1][Math.min(2, v.v)] : st === 1 ? 1.15 : 0;
    crack.visible = open > 0; crack.scale.set(open, 0.6 + open * 0.4, open); crack.rotation.y = (st === 1 ? fellYaw(dir) + Math.PI : sly) - spin;
    sprout.visible = st === 2; sprout.scale.setScalar(Math.max(0.01, ease(Math.min(1, gone / 1.4))) * (1 + Math.sin(t * 2.3) * 0.03));
    for (const b of bushes) { b.visible = st < 2 && !down; b.rotation.z = jolt * 2; }
  };
}
export function buildNotch(v: ObjView): void {
  add('notch', MAT.solid, v.root);
  const lit = add('notch_glow', glow(0xffd070, 1.7), v.root);
  v.update = (_dt, t) => { lit.visible = v.st === 1 || v.v > 0; lit.scale.setScalar(v.st === 1 ? 1 : 1 + 0.05 * Math.sin(t * 5)); };
}
/** chỗ từng bụi trong hộp 4,1 x 3,1 m */
const BRAMBLE = [[-1.35, -0.8, 0.3], [0, -0.95, 1.9], [1.35, -0.75, 3.1], [-1.3, 0.75, 4.4], [0.05, 0.7, 5.6], [1.3, 0.8, 0.9]] as const;
export function buildThorn(v: ObjView): void {
  const all = new THREE.Group(); v.root.add(all);
  for (const [x, z, r] of BRAMBLE) { const m = add('thorn', MAT.solid, all, x, 0, z); m.rotation.y = r; m.scale.setScalar(0.95); }
  let k = v.st === 2 ? 0 : 1, snap = true;
  v.set = (st, val, now) => { v.st = st; v.v = val; if (now) snap = true; };
  v.update = (dt) => { const to = v.st === 2 ? 0 : 1; k = snap ? to : k + (to - k) * damp(9, dt); snap = false; all.visible = k > 0.03; all.scale.set(1 + (1 - k) * 0.12, Math.max(0.02, k), 1 + (1 - k) * 0.12); };
}

/** tán cao từ đâu tới đâu, rộng bao nhiêu (m, tính cả thân quái); hết che rồi còn để thưa thêm bao lâu, kẻo nhấp nháy */
const CROWN = { y0: 4.8, y1: 8.8, r: 1.5, hold: 0.5 };
/** tầm đứng gần cây thì hiện bóng mờ (m) */
const HINT = 2.6;
/** Suối và bóng mờ của tầng có luật cây đổ. */
export class FellView {
  readonly root = new THREE.Group();
  private water: Stream | null = null;
  private ghost: THREE.Mesh; private shade = { value: 0 };
  private at: { o: ObjDef; v: number } | null = null;
  /** cây đang để thưa tới lúc nào */ private veil = new Map<number, number>();
  private f: FloorData; private trees: () => Iterable<ObjView>;
  constructor(f: FloorData, trees: () => Iterable<ObjView>) {
    this.f = f; this.trees = trees;
    if (f.fell!.brook.length) { this.water = stream(f.fell!.brook); this.root.add(this.water.root); }
    this.ghost = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { k: this.shade, t: U.time },
      vertexShader: 'varying vec2 p; void main(){ p = vec2(position.x * 2., position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float k, t; varying vec2 p; ${BARS}
void main(){ float side = smoothstep(1., .8, abs(p.x)), end = smoothstep(0., .04, p.y) * smoothstep(1., .9, p.y), chev = bars(.6, p.y * 7. - abs(p.x) * .7 - t * .8);
  gl_FragColor = vec4(.96, .97, .9, k * side * end * (.16 + .16 * chev)); }`,
    }));
    this.ghost.renderOrder = 2; this.ghost.position.y = 0.13; this.root.add(this.ghost);
  }
  /** chỉ ở phòng học và câu đố: trong trận bóng mờ chen với vòng báo đòn */
  private pick(who: readonly V2[]): typeof this.at {
    const fell = this.f.fell!, rooms = [0, ...this.f.rooms.filter((r) => r.puzzle?.kind === 'ford').map((r) => r.id)];
    let best: typeof this.at = null, bd = HINT;
    for (const v of this.trees()) {
      if (v.def.kind !== 'tree' || v.st !== 0 || fell.hide.includes(v.def.id) || !rooms.includes(v.def.room)) continue;
      for (const p of who) { const d = Math.hypot(p.x - v.def.x, p.z - v.def.z); if (d < bd) { bd = d; best = { o: v.def, v: awayFrom(v.def, p) }; } }
    }
    return best;
  }
  /** tán của cây này có nằm giữa camera và một con quái không */
  private hides(o: ObjDef, cam: THREE.Vector3): boolean {
    return HERD.some((f) => {
      // khúc tia nhìn từ ngực quái lên camera nằm trong khoảng cao của tán, chiếu xuống mặt sàn
      const a = (CROWN.y0 - 1) / (cam.y - 1), b = (CROWN.y1 - 1) / (cam.y - 1), dx = cam.x - f.x, dz = cam.z - f.z;
      const k = Math.min(b, Math.max(a, ((o.x - f.x) * dx + (o.z - f.z) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(f.x + dx * k - o.x, f.z + dz * k - o.z) < CROWN.r;
    });
  }
  update(dt: number, t: number, cam: THREE.Vector3): void {
    this.water?.time(t);
    for (const v of this.trees()) if (isTree(v)) {
      if (v.st < 2 && this.hides(v.def, cam)) this.veil.set(v.def.id, t + CROWN.hold);
      v.thin = t < (this.veil.get(v.def.id) ?? 0);
    }
    const to = this.pick(U.heroes.value);
    if (to) {
      this.at = to;
      this.ghost.position.x = to.o.x; this.ghost.position.z = to.o.z; this.ghost.rotation.y = fellYaw(to.v); this.ghost.scale.set(1.5, 1, trunkLen(this.f, to.o, to.v));
    }
    this.shade.value += ((to ? 1 : 0) - this.shade.value) * damp(10, dt);
  }
  dispose(): void { this.water?.dispose(); this.ghost.geometry.dispose(); (this.ghost.material as THREE.Material).dispose(); this.root.removeFromParent(); }
}
