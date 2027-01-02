// Cảnh kết của chương 3, ngoài trời: thắng là sớm hửng nắng, gốc chiên đàn đã đổ bên luỹ tre, cọp được cứu thì ngoái lại từ bìa rừng; thua là mưa đêm ở đúng tầng vừa gục: hang cọp, bờ sông, hay gốc cây còn đứng.
// Model chỉ tải khi đang chơi chương 3 (`load`), xong thì nằm ẩn trong trại để shader được mồi sẵn lúc rảnh.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { merge } from '@hub/core/render/geometry.ts';
import { SH, Sprites } from '@hub/core/render/particles.ts';
import { lastFloor } from '../../../shared/chapters.ts';
import type { Fate } from '../../../shared/types.ts';
import { Actor } from './actors.ts';
import { loadSolids } from './assets.ts';
import { paint } from './camp-set.ts';
import { LANTERN_NODE, loadWood, OVER, wood } from './forest-shapes.ts';
import { surface } from './materials.ts';
import { FOES, loadRigs } from './rigs.ts';
import { WET } from './stage-forest.ts';
import { Rain } from './stage-rain.ts';

export type Geos = Map<string, THREE.BufferGeometry>;
const col = new THREE.Color(), tmp = new THREE.Color();
export const smooth = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export const rand = (i: number) => { const v = Math.sin(i * 71.3 + 19.7) * 43758.5453; return v - Math.floor(v); };

/** màu của hai cảnh: đất, rêu, vỏ cây, lá, cây cỏ thấp, đá, tre */
export interface Tone { earth: number; moss: number; bark: number; leaf: number[]; low: number; stone: number; bamboo: number }
const DAWN: Tone = { earth: 0xa8977c, moss: 0x86a062, bark: 0x8a6a4e, leaf: [0x8fb058, 0xb0b85c, 0x6f9c50], low: 0x86a84e, stone: 0xa09c8c, bamboo: 0xf4f0d0 };
const NIGHT: Tone = { earth: 0x565a5c, moss: 0x4a5656, bark: 0x54483f, leaf: [0x5f6e66, 0x6e7c70, 0x525c58], low: 0x55665a, stone: 0x6e7478, bamboo: 0xb8c4c0 };

/** đất phẳng chỗ nhóm đứng, dâng dần ra rừng */
export const high = (x: number, z: number) => smooth(8, 16, Math.hypot(x * 0.8, Math.min(0, z + 1))) * (Math.sin(x * 0.4 + 1) * Math.cos(z * 0.33) * 0.35 + 0.4);
/** dip: chỗ này đất sụt xuống bao nhiêu m (lòng sông) */
export function ground(tone: Tone, dip = (_x: number, _z: number) => 0): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(90, 86, 72, 70).rotateX(-Math.PI / 2).translate(0, 0, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, high(p.getX(i), p.getZ(i)) - dip(p.getX(i), p.getZ(i)));
  paint(g, (x, _y, z) => {
    const n = Math.sin(x * 0.9 + Math.sin(z * 0.7) * 1.4) * Math.cos(z * 0.8 + Math.sin(x * 0.5)) * 0.5 + 0.5;
    return col.setHex(tone.earth).lerp(tmp.setHex(tone.moss), Math.min(1, n * 0.55 + smooth(4, 10, Math.hypot(x * 0.7, z + 1)))).multiplyScalar(0.9 + rand(Math.round(x * 3) + Math.round(z * 5) * 17) * 0.16);
  });
  g.computeVertexNormals();
  return g;
}

export function setter(village: Geos, tone: Tone, seed: number) {
  const list: THREE.BufferGeometry[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), r = rng(seed);
  const put = (src: THREE.BufferGeometry | undefined, x: number, z: number, yaw = 0, s = 1, tint = 0xffffff, y = high(x, z)) => {
    if (!src) return;
    const g = (src.index ? src.toNonIndexed() : src.clone()).applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(s, s, s))), c = g.attributes.color, t = col.setHex(tint).multiplyScalar(0.92 + r() * 0.16);
    for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b);
    list.push(g);
  };
  const leaf = () => tone.leaf[Math.floor(r() * 3)];
  return {
    put, r,
    /** món của làng */ thing: (name: string, x: number, z: number, yaw = 0, s = 1, tint?: number, y?: number) => put(village.get(name), x, z, yaw, s, tint, y),
    tree: (k: 1 | 2 | 3, x: number, z: number, s = 1) => { const yaw = r() * 6.28; put(wood(`edge${k}`), x, z, yaw, s, tone.bark); put(wood(`edge${k}_over`), x, z, yaw, s, tone.bark, high(x, z) + OVER * s); const t = [[-0.09, -0.08], [-0.14, -0.11], [0.3, 0.01]][k - 1], c = Math.cos(yaw), n = Math.sin(yaw); put(wood(`edge${k}_top`), x + (t[0] * c + t[1] * n) * s, z + (t[1] * c - t[0] * n) * s, yaw, s, leaf(), high(x, z) + 5 * s); },
    bamboo: (x: number, z: number, s = 1) => put(village.get(r() < 0.6 ? 'bamboo_tall_a' : 'bamboo_tall_b'), x, z, r() * 6.28, s, tone.bamboo),
    low: (name: 'shrub' | 'fern' | 'pebble' | 'shroom' | 'bush', x: number, z: number, s = 1) => put(wood(name), x, z, r() * 6.28, s, name === 'pebble' ? tone.stone : name === 'shroom' ? 0xe8dccb : r() < 0.4 ? leaf() : tone.low),
    done: () => merge(list),
  };
}
type Setter = ReturnType<typeof setter>;
/** rừng hai bên, chừa khoảng giữa; near: bụi thấp ven sân */
function woods(s: Setter, gap: (x: number, z: number) => boolean): void {
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1, x = side * (7.5 + s.r() * 19), z = -7.5 - s.r() * 17;
    if (!gap(x, z)) s.tree((1 + (i % 3)) as 1 | 2 | 3, x, z, 0.85 + s.r() * 0.35);
  }
  // hàng cây xa bịt chân trời
  for (let i = 0; i < 22; i++) s.tree((1 + (i % 3)) as 1 | 2 | 3, -36 + i * 3.4 + s.r() * 1.6, -27 - s.r() * 7, 0.9 + s.r() * 0.3);
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1, x = side * (5.6 + s.r() * 10), z = 3.5 - s.r() * 15, k = s.r();
    if (Math.abs(x) < 9 && z > -3.5 && k < 0.5) continue;
    s.low(k < 0.5 ? 'shrub' : k < 0.84 ? 'fern' : k < 0.94 ? 'pebble' : 'shroom', x, z, 0.7 + s.r() * 0.5);
  }
}

/** Mộc Tinh lắp từ các khớp rời; số đặt ghi ở đầu `treant.py` */
class Tree {
  readonly root = new THREE.Group(); readonly crown: THREE.Object3D; readonly arms: THREE.Object3D[] = []; readonly brows: THREE.Object3D[] = []; readonly jaw: THREE.Object3D; readonly eyes: THREE.Mesh; readonly eyeMat = new THREE.MeshBasicMaterial();
  constructor(geos: Geos, mat: THREE.Material) {
    const add = (n: string, x = 0, y = 0, z = 0, side = 1, m = mat) => { const o = new THREE.Mesh(geos.get(`treant_${n}`), m); o.position.set(x * side, y, z); o.scale.x = side; o.castShadow = o.receiveShadow = m === mat; this.root.add(o); return o; };
    add('trunk'); add('face'); add('heart_hole');
    this.crown = add('crown', 0, 4.35, -0.35); this.jaw = add('jaw', 0, 2.7, 0.75); this.eyes = add('eyes_glow', 0, 0, 0, 1, this.eyeMat);
    for (const s of [1, -1]) { this.arms.push(add('arm', 0.72, 3.55, 0.1, s)); this.brows.push(add('brow', 0.2, 3.56, 1.1, s)); add('bark', 0.585, 1.28, 0.92, s); }
  }
}

/** trời: một tấm ở xa, dốc màu từ chân trời lên và quầng mặt trời */
export function sky(low: number, top: number, sun: number, at: [number, number], k: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(170, 60), new THREE.ShaderMaterial({
    depthWrite: false, uniforms: { a: { value: new THREE.Color(low) }, b: { value: new THREE.Color(top) }, s: { value: new THREE.Color(sun).multiplyScalar(k) }, at: { value: new THREE.Vector2(...at) } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 a, b, s; uniform vec2 at; varying vec2 p; void main(){ float d = distance(p, at); gl_FragColor = vec4(mix(a, b, smoothstep(-16., 16., p.y)) + s * (exp(-d * d * .006) * .5 + exp(-d * d * .05)), 1.); }',
  }));
  m.position.set(0, 14, -48); m.renderOrder = -1;
  return m;
}
/** vệt nắng xiên qua tán: mấy tấm mờ dần ở hai mép và hai đầu, một lệnh vẽ */
function shafts(): THREE.Mesh {
  const g = merge([[-7, -6, 2.2], [-2.6, -9, 3], [2.4, -7.5, 1.8], [6.4, -9, 2.6]].map(([x, z, w]) => {
    const q = new THREE.PlaneGeometry(w, 15).rotateZ(-0.5).translate(x, 5, z);
    return q.toNonIndexed();
  }));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 u; void main(){ float k = sin(u.x * 3.1416); gl_FragColor = vec4(vec3(1., .8, .46) * k * k * smoothstep(0., .35, u.y) * .2, 1.); }',
  }));
  m.renderOrder = 3;
  return m;
}

/** Mắt cọp là hai khối trắng tự sáng, hợp với đêm; giữa nắng thì nhợt mất ánh nhìn nên nhuộm hổ phách và thêm con ngươi. Chỗ mắt lấy từ các đỉnh tự sáng của model. */
export function pupils(a: Actor): void {
  const m = a.mesh as THREE.SkinnedMesh, { position: p, color: c, skinIndex: s } = m.geometry.attributes, v = new THREE.Vector3(), sides = [new THREE.Box3(), new THREE.Box3()], mat = new THREE.MeshBasicMaterial({ color: 0x120a06 });
  a.u.uGlow.value.setRGB(0.04, -0.1, -0.24);
  let bone = -1;
  for (let i = 0; i < p.count; i++) if (c.getW(i) > 0.5) { bone = s.getX(i); v.fromBufferAttribute(p, i).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[bone]); sides[+(v.x > 0)].expandByPoint(v); }
  if (bone < 0) return;
  for (const b of sides) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), mat), d = b.getSize(new THREE.Vector3());
    b.getCenter(o.position); o.position.x += Math.sign(o.position.x) * d.x * 0.22; o.position.z += d.z * 0.3; o.scale.set(0.8, 1.15, 0.8);
    m.skeleton.bones[bone].add(o);
  }
}

/** cảnh kết ngoài trời của một chương: `CampRooms` chọn theo chương rồi gọi như nhau */
export interface EndScene {
  readonly win: THREE.Group; readonly lose: THREE.Group; readonly ready: boolean; fate: Fate | undefined; floor: number;
  load(floor: number): Promise<void>;
  /** vừa chuyển sang cảnh này: diễn lại từ đầu */ start?(): void;
  /** half = nửa bề ngang khung ở chỗ nhóm đứng (m) */ fit(half: number): void;
  /** hai đèn điểm soi người: [màu, cường độ, tầm, x, y, z] */ lamps(win: boolean, t: number): readonly [Lamp, Lamp];
  updateWin(dt: number, t: number, x0: number, P: Sprites): void; updateLose(dt: number, t: number, x0: number, P: Sprites): void;
}
export type Lamp = [color: number, power: number, dist: number, x: number, y: number, z: number];

const LEAVES = 70, /** tầng có Mộc Tinh */ LAST = lastFloor(3);
export class ForestEnd implements EndScene {
  readonly win = new THREE.Group(); readonly lose = new THREE.Group();
  /** tầng của màn thua sắp hiện; dựng riêng từng tầng, tầng nào tới mới dựng */ floor = LAST;
  private back = new Map<number, THREE.Group>(); private base = false; private loading: Promise<void> | null = null; private geos: Geos[] = [];
  get ready(): boolean { return this.base && this.back.has(this.floor); }
  /** số phận con cọp; chưa chọn thì bìa rừng trống */ fate: Fate | undefined;
  private tiger: Actor | null = null; private turn: { o: THREE.Object3D; base: THREE.Quaternion; yaw: number }[] = [];
  private standing: Tree | null = null; private rain: Rain | null = null; private leaves: THREE.InstancedMesh | null = null;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1);

  async load(floor: number): Promise<void> {
    this.floor = floor;
    await this.common();
    if (!this.back.has(floor)) {
      const g = new THREE.Group(); this.back.set(floor, g); this.lose.add(g);
      if (floor === 1) await this.buildDen(g); else if (floor === 2) await this.buildBank(g); else this.buildRoot(g, this.geos[0], this.geos[1]);
    }
    for (const [n, g] of this.back) g.visible = n === this.floor;
  }
  private common(): Promise<void> {
    return (this.loading ??= Promise.all([loadSolids('village'), loadSolids('treant'), loadWood(), loadRigs([FOES.tiger])]).then(async ([village, treant]) => {
      // tải xong giữa trận: mỗi cảnh dựng ở một khung riêng cho khỏi khựng
      this.geos = [village, treant];
      await new Promise((r) => setTimeout(r, 30)); this.buildWin(village, treant);
      await new Promise((r) => setTimeout(r, 30));
      this.rain = new Rain(); this.lose.add(sky(0x2c343c, 0x161b22, 0x5c7080, [4, 6], 0.35), this.rain.mesh);
      this.base = true;
    }));
  }
  private solid = surface({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  private add(zone: THREE.Group, g: THREE.BufferGeometry, mat: THREE.Material = this.solid, cast = true): THREE.Mesh { const o = new THREE.Mesh(g, mat); o.castShadow = cast; o.receiveShadow = true; zone.add(o); return o; }
  /** cổng làng và luỹ tre bên trái, bìa rừng bên phải, gốc cây đổ nằm giữa */
  private buildWin(village: Geos, treant: Geos): void {
    this.add(this.win, ground(DAWN), WET, false).name = 'đất';
    const w = setter(village, DAWN, 11);
    woods(w, (x, z) => x < 1 || (x < 10.5 && z > -12));
    w.thing('gate', -8.4, -10.5, 0.42, 1.15); w.thing('roof', -15.5, -17, 0.3, 1.25, undefined, 3.1);
    for (const [a, b] of [[-3, -1.3], [3, -1.3], [-3, 1.3], [3, 1.3]]) w.thing('post', -15.5 + a * 1.1, -17 + b * 1.1, 0, 1.35);
    for (const [x, z, s] of [[-12.6, -8.6, 1], [-14.6, -7, 1.05], [-16.5, -5, 1], [-4.6, -12.4, 1], [-2.4, -13.4, 1.05], [-0.2, -14.2, 0.95], [2.2, -15, 1.05], [4.4, -15.4, 1], [-11.5, -12.5, 0.9], [-18.6, -9, 1.1], [-20, -13, 1.1], [-6.5, -19, 1], [-1.5, -19, 1.1], [3.5, -20, 1.1]]) w.bamboo(x, z, s);
    w.put(wood(LANTERN_NODE), -5.9, -8.6, 0.4, 1.1);
    for (const [n, x, z, s] of [['bush', 8.6, -7.6, 1.1], ['bush', 9.6, -5.4, 0.9], ['fern', 7.9, -4, 1.2], ['fern', 5.4, -8.6, 1.3], ['fern', -5.2, -5.4, 1.1], ['shrub', -4.4, -8.4, 1]] as const) w.low(n, x, z, s);
    this.add(this.win, w.done()).name = 'làng, rừng';
    const down = new Tree(treant, this.solid), lie = new THREE.Group();
    down.crown.visible = down.eyes.visible = false; down.jaw.rotation.x = 0.3; down.jaw.position.y = 2.5;
    down.brows.forEach((b, i) => { b.rotation.z = i ? 0.3 : -0.3; }); down.arms[0].rotation.z = 0.3; down.arms[1].rotation.z = 0.9;
    down.root.rotation.y = -0.3; lie.add(down.root); lie.rotation.z = 1.36; lie.scale.setScalar(1.45); lie.position.set(4.3, 1.1, -9.2); this.win.add(lie);
    const cub = (this.tiger = new Actor(FOES.tiger, false));
    cub.reset(6.9, -6.4, 1.6); cub.both('tiger/idle', 0.01); cub.mesh.castShadow = true; pupils(cub); this.win.add(cub.root);
    for (const [n, yaw] of [['chest', -0.35], ['neck', -0.75], ['head', -0.75]] as const) { const o = cub.root.getObjectByName(n); if (o) this.turn.push({ o, base: o.quaternion.clone(), yaw }); }
    const flake = new THREE.PlaneGeometry(0.2, 0.12);
    this.leaves = new THREE.InstancedMesh(flake, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), LEAVES);
    for (let i = 0; i < LEAVES; i++) this.leaves.setColorAt(i, col.setHex([0xc8b048, 0x9ab04a, 0xd89a3a, 0x7f9c48][i % 4]));
    this.leaves.frustumCulled = false;
    this.win.add(this.leaves, sky(0xffdfae, 0x8fb4cc, 0xffd890, [-16, -6], 0.9), shafts());
  }
  /** gốc chiên đàn đứng giữa đêm mưa */
  private buildRoot(into: THREE.Group, village: Geos, treant: Geos): void {
    this.add(into, ground(NIGHT), WET, false);
    const l = setter(village, NIGHT, 23);
    woods(l, (x, z) => Math.abs(x) < 8.5 && z > -11);
    for (const [x, z, s] of [[-8.6, -11.5, 1], [-6, -14, 1.1], [-3, -15.5, 1], [3.2, -15.5, 1.05], [6.2, -14, 1.1], [8.8, -11.5, 1], [-11.5, -9, 1], [11.8, -8.6, 1]]) l.bamboo(x, z, s);
    const root = (n: string, x: number, z: number, yaw: number, s = 1) => l.put(treant.get(n), x, z, yaw, s);
    for (const [x, z, yaw, s] of [[-4.6, -3.6, 1.5, 1], [4.9, -3.2, -1.3, 1.05], [-6.6, -6.2, 1, 1.2], [6.9, -6.4, -1, 1.15]]) root('root_hook', x, z, yaw, s);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) root(i === 3 ? 'furrow_end' : i % 2 ? 'furrow_b' : 'furrow_a', s * (1.5 + i * 0.62), -4.6 + i * 1, s * 0.56, 1);
    this.add(into, l.done());
    const t = (this.standing = new Tree(treant, this.solid));
    t.root.position.set(0, 0, -7); t.root.scale.setScalar(1.12); into.add(t.root);
  }
  /** tầng 1: cửa hang cọp giữa rừng, trong hang có mắt sáng */
  private async buildDen(into: THREE.Group): Promise<void> {
    const forest = await loadSolids('forest'), s = setter(forest, NIGHT, 31);
    this.add(into, ground(NIGHT), WET, false);
    woods(s, (x, z) => Math.abs(x) < 6 && z > -13);
    s.put(forest.get('den'), 0, -8.2, 0, 1.35, 0x8a9490);
    s.tree(1, -6.4, -6.2, 1); s.tree(3, 6.8, -6.8, 1.05); s.tree(2, -3.6, -14, 1.1); s.tree(1, 4.4, -14.5, 1.1);
    for (const [x, z, k] of [[-4.6, -3.4, 1], [5, -3.6, 1.1]]) s.put(forest.get('tree_stump'), x, z, x, k, NIGHT.bark);
    for (const [n, x, z, k] of [['fern', -3.6, -5.2, 1.3], ['fern', 3.9, -5.6, 1.2], ['bush', -7.6, -3.6, 1], ['bush', 7.9, -4, 1.1], ['pebble', 2.6, -3.2, 1]] as const) s.low(n, x, z, k);
    this.add(into, s.done());
    const eyes = forest.get('den_glow'); if (eyes) { const o = this.add(into, eyes, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2a0).multiplyScalar(1.5) }), false); o.position.set(0, high(0, -8.2), -8.2); o.scale.setScalar(1.35); }
  }
  /** tầng 2: bờ sông đêm, bè mắc cạn sau lưng, rừng bên kia sông */
  private async buildBank(into: THREE.Group): Promise<void> {
    const river = await loadSolids('river'), wet = (_x: number, z: number) => smooth(-4.2, -6.2, z) * smooth(-26, -23, z) * 1.6;
    this.add(into, ground(NIGHT, wet), WET, false);
    const water = new THREE.PlaneGeometry(90, 24, 30, 10).rotateX(-Math.PI / 2).translate(0, -0.35, -15);
    paint(water, (x, _y, z) => col.setHex(0x24505c).lerp(tmp.setHex(0x3f7c84), 0.5 + 0.5 * Math.sin(x * 0.5 + Math.sin(z * 0.9) * 1.6) * Math.cos(z * 0.8)));
    this.add(into, water, WET, false);
    const s = setter(river, NIGHT, 37), at = (n: string, x: number, z: number, yaw = 0, k = 1, y = -0.35) => s.put(river.get(n), x, z, yaw, k, 0xb8c4c8, y);
    woods(s, (_x, z) => z > -26.5);
    for (const n of ['raft', 'raft_rail', 'raft_prow']) at(n, 0.4, -9.4, 0.35, 0.8, -0.2);
    for (const [n, x, z, yaw, k] of [['reef_a', -8.4, -8.2, 1, 1.2], ['reef_b', 9.4, -9.6, 2, 1.3], ['reef_c', -12.8, -13, 4, 1.5], ['drift_log', 7.2, -6.6, 0.4, 1.2], ['stake', -5.4, -6.4, 0, 1.2], ['stake', -6.1, -7.1, 1, 1.1], ['stake', 5.6, -12.6, 2, 1.2]] as const) at(n, x, z, yaw, k);
    at('crane_stand', -8.4, -8.2, 0.9, 1.3, 0.55);
    this.add(into, s.done());
  }

  /** màn hình dọc thì cọp đứng vào gần giữa để không bị cắt; half = nửa bề ngang khung ở chỗ nhóm đứng (m) */
  fit(half: number): void { if (this.tiger) this.tiger.root.position.x = Math.min(6.9, Math.max(3.6, half - 2.4)); }
  lamps(win: boolean, t: number): readonly [Lamp, Lamp] {
    if (win) return [[0xffe2b0, 16, 15, 0, 4, 5], [0xffd080, 10, 9, 4.5, 3, -3]];
    return [[0xa8c0d8, 18, 15, 0, 5, 4.5], this.floor === LAST ? [0xffc050, 12 + Math.sin(t * 1.4) * 3, 7, 0, 4.4, -4.6] : [0x90b8d0, 12, 9, 0, 4.4, -4.6]];
  }
  updateWin(dt: number, t: number, x0: number, P: Sprites): void {
    const saved = this.fate === 'saved', a = this.tiger!;
    a.root.visible = saved;
    if (saved) {
      // trả xương về dáng của clip trước khi chạy tiếp: mixer không ghi lại giá trị không đổi
      for (const k of this.turn) k.o.quaternion.copy(k.base);
      a.animate(dt);
      // xoay quanh trục đứng của thế giới: trục Y của xương nằm dọc xương, xoay theo nó thì đầu chỉ nghiêng
      for (const k of this.turn) {
        k.base.copy(k.o.quaternion); k.o.parent!.getWorldQuaternion(this.q);
        this.v.set(0, 1, 0).applyQuaternion(this.q.invert()); k.o.quaternion.premultiply(this.q.setFromAxisAngle(this.v, k.yaw * (1 + Math.sin(t * 0.5) * 0.06)));
      }
    }
    const L = this.leaves!;
    for (let i = 0; i < LEAVES; i++) {
      const u = (t * (0.035 + rand(i) * 0.04) + rand(i + 7)) % 1;
      this.v.set((rand(i + 1) - 0.5) * 24 + Math.sin(t * 0.7 + i) * 0.9, 8 - u * 8.2, -9 + rand(i + 2) * 12);
      L.setMatrixAt(i, this.m.compose(this.v, this.q.setFromEuler(this.e.set(t * 1.3 + i, t * 0.8 + i * 2, i)), this.one));
    }
    L.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 50; i++) {
      const u = (t * (0.03 + rand(i) * 0.05) + rand(i + 20)) % 1;
      P.push(x0 + (rand(i + 40) - 0.5) * 20 + Math.sin(t * 0.4 + i) * 0.5, 0.3 + u * 5, -8 + rand(i + 80) * 11, SH.GLOW, 0.09, 0.09, 1, 0.82, 0.45, Math.sin(u * Math.PI) * 0.7);
    }
  }
  updateLose(dt: number, t: number, x0: number, P: Sprites): void {
    if (this.floor === LAST) this.glare(t, x0, P);
    this.rain!.update({ x: x0, z: 0 });
    for (let i = 0; i < 22; i++) {
      const x = ((rand(i + 400) * 24 + t * 0.25) % 24) - 12;
      P.push(x0 + x, 0.35, -8 + rand(i + 500) * 7, SH.SMOKE, 4.4, 1.3, 0.16, 0.2, 0.24, 0.13 * Math.min(1, (12 - Math.abs(x)) / 3), i);
    }
  }
  /** Mộc Tinh đang nhìn xuống */
  private glare(t: number, x0: number, P: Sprites): void {
    const k = this.standing!, beat = 0.5 + Math.sin(t * 1.4) * 0.5;
    k.crown.rotation.z = Math.sin(t * 0.8) * 0.035; k.crown.rotation.x = Math.sin(t * 0.6 + 1) * 0.03;
    k.arms.forEach((o, i) => { const s = i ? -1 : 1; o.rotation.z = s * (0.35 + Math.sin(t * 0.7 + i) * 0.08); });
    k.brows.forEach((o, i) => { o.rotation.z = (i ? -1 : 1) * 0.46; });
    k.jaw.rotation.x = 0.1 + beat * 0.1; k.jaw.position.y = 2.66 - beat * 0.07;
    k.eyeMat.color.setHex(0xffd45a).multiplyScalar(1.7 + beat * 0.7);
    for (const s of [-1, 1]) P.push(x0 + s * 0.42, 3.62, -5.6, SH.GLOW, 1.7, 1.1, 1, 0.72, 0.2, 0.3 + beat * 0.14);
  }
}
