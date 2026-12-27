// Phi hành gia (kèm ba lô), robot Mít, bốn loài quái, bốn món nặng. Nạp sẵn đủ chỗ, ẩn hiện chứ không tạo giữa trận.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { BODY, MAX_PLAYERS } from '../../../shared/config.ts';
import { F, type V3 } from '../../../shared/types.ts';
import { CREW, HUMANS, type ActorsApi, type Frame } from '../contracts.ts';
import { bend, seeThrough } from './bend.ts';
import { bake, block, solid } from './materials.ts';
import { Carry } from './carry.ts';
import { Foes } from './foes.ts';
import { FOE_HUES } from './fx.ts';
import type { Height } from './drape.ts';
import { Bot, Motion, Rig, gait, glowing, measureGun, weld } from './crew.ts';

const LIQUID = ['packHp', 'packO2', 'packEn'] as const, TINT = [0xff5f57, 0x2fe0c8, 0xffc53d];
const HAND = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1);
const M = new THREE.Matrix4(), L = new THREE.Matrix4(), C = new THREE.Color();

interface Slot { id: number; crew: number; seen: number; m: Motion; rigs: Rig[]; bot: Bot }

export class Actors implements ActorsApi {
  readonly root = new THREE.Group();
  private readonly carry = new Carry();
  private readonly foes = new Foes();
  private seen: Frame['foes'] = [];
  private readonly slots: Slot[] = [];
  private crew: ReadonlyMap<number, number> = new Map();
  private stamp = 0; private t = 0;
  private height: Height | null = null; private waver = 0; private waveLen = 0;
  private pack!: THREE.InstancedMesh; private stripe!: THREE.InstancedMesh; private glass!: THREE.InstancedMesh; private liquid!: THREE.InstancedMesh;
  private tool!: THREE.InstancedMesh;
  private readonly mount: THREE.Matrix4[] = [];
  private readonly cols: THREE.Vector3[] = [];

  async load(onProgress?: (k: number) => void): Promise<void> {
    const get = (f: string) => loadGltf(`/models/homebound/${f}.glb`);
    const [anim, camp, jump, robot, ...models] = await Promise.all([get('crew_anim'), get('camp'), get('jumpship').catch(() => null), get('crew_robot'), ...CREW.slice(0, HUMANS).map((c) => get(`crew_${c.id}`))]);
    onProgress?.(0.6);
    const clips = new Map(anim.animations.map((a) => [a.name, a]));
    this.waveLen = clips.get('Wave')!.duration;
    const kits = models.map((g) => ({ scene: g.scene, gun: measureGun(g.scene), gaits: { Walk: gait(g.scene, clips.get('Walk')!), Run: gait(g.scene, clips.get('Run')!) }, mount: mountOf(g.scene) }));
    weld(robot.scene, glowing(0x8fd3ff).mat);
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const bot = new Bot(robot.scene, robot.animations);
      bot.root.visible = false; this.root.add(bot.root);
      const rigs = kits.map((k) => new Rig(k.scene, clips, k.gaits, k.gun));
      for (const r of rigs) { r.root.visible = false; r.reset(); this.root.add(r.root); }
      this.slots.push({ id: 0, crew: 0, seen: 0, m: new Motion(), rigs, bot });
    }
    for (const k of kits) this.mount.push(k.mount);
    this.buildPacks(camp.scene);
    this.carry.load(jump ? [camp.scene, jump.scene] : [camp.scene]);
    // dụng cụ cầm tay lúc làm việc: cán và đầu cuốc nhỏ
    const stick = new THREE.BoxGeometry(0.05, 0.05, 0.42).translate(0, 0, 0.12), head = new THREE.BoxGeometry(0.06, 0.26, 0.08).translate(0, -0.04, 0.32);
    this.tool = new THREE.InstancedMesh(mergeGeometries([stick, head])!, bend(new THREE.MeshStandardMaterial({ color: 0xf08a2e, roughness: 0.5 })), MAX_PLAYERS);
    this.tool.frustumCulled = false; this.tool.count = 0; this.root.add(this.tool);
    await this.foes.load();
    this.root.add(this.carry.root, this.foes.root);
    onProgress?.(1);
  }

  private buildPacks(camp: THREE.Object3D): void {
    const part = (name: string) => {
      const n = camp.getObjectByName(name);
      if (!n) return block(0.3, 0.4, 0xffffff);
      const c = n.clone(false); c.position.set(0, 0, 0);
      return mergeGeometries(bake(c))!;
    };
    const make = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.root.add(m);
      return m;
    };
    this.pack = make(part('pack'), seeThrough(solid({ roughness: 0.55 }), true), MAX_PLAYERS);
    this.pack.receiveShadow = true;
    // vạch màu người trên nẹp trên, nhìn từ sau và từ trên
    this.stripe = make(new THREE.BoxGeometry(0.36, 0.035, 0.215).translate(0, 0.318, -0.1), seeThrough(bend(new THREE.MeshBasicMaterial()), true), MAX_PLAYERS);
    this.liquid = make(part('packHp'), seeThrough(bend(new THREE.MeshBasicMaterial({ toneMapped: false })), true), MAX_PLAYERS * 3);
    this.glass = make(part('packGlass'), seeThrough(bend(new THREE.MeshStandardMaterial({ color: 0xd8ecff, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false })), true), MAX_PLAYERS);
    this.glass.renderOrder = 2;
    for (const n of LIQUID) this.cols.push(camp.getObjectByName(n)?.position.clone() ?? new THREE.Vector3());
    this.stripe.setColorAt(0, C.set(0xffffff)); this.liquid.setColorAt(0, C);
  }

  cast(crew: ReadonlyMap<number, number>): void { this.crew = crew; }

  update(f: Frame, dt: number): void {
    if (!this.pack) return;
    this.t += dt;
    const stamp = ++this.stamp;
    this.carry.update(f.loads, f.players, dt);
    let n = 0, tools = 0;
    for (const p of f.players) {
      let s: Slot | undefined, free: Slot | undefined;
      for (const x of this.slots) { if (x.id === p.id) s = x; else if (!x.id) free ??= x; }
      const crew = (this.crew.get(p.id) ?? p.id % HUMANS) % CREW.length;
      if (!s) { if (!free) continue; s = free; s.id = p.id; s.m.reset(); s.crew = crew; for (const r of s.rigs) r.reset(); s.bot.reset(); }
      if (s.crew !== crew) { if (crew < HUMANS) s.rigs[crew].reset(); else s.bot.reset(); }
      if (this.waver === p.id) { s.m.waving = this.waveLen; this.waver = 0; }
      s.crew = crew; s.seen = stamp;
      // ngồi trong tàu thì đã khuất
      const seated = !!(p.f & F.SEAT), grip = p.f & F.DOWN ? null : this.carry.grip(p.id);
      for (let i = 0; i < s.rigs.length; i++) s.rigs[i].root.visible = i === crew && !seated;
      s.bot.root.visible = crew >= HUMANS && !seated;
      s.m.step(p, grip, dt);
      if (crew >= HUMANS) { s.bot.pose(p, s.m, dt); continue; }
      const rig = s.rigs[crew];
      rig.pose(p, s.m, grip, this.height, dt);
      rig.flash = Math.max(0, s.m.hit - 0.15) * 2.5;
      if (p.f & F.DIG && p.f & F.WORK && !(p.f & F.HELP) && !grip && !seated) {
        rig.hand(HAND);
        this.tool.setMatrixAt(tools++, M.compose(HAND, Q.setFromEuler(E.set(1.1 - Math.sqrt(Math.abs(Math.sin(s.m.t * 4.2))) * 2.2, s.m.yaw, 0, 'YXZ')), ONE));
      }
      // nằm ngủ thì tháo ba lô, ngồi thì khuất
      if (seated || p.f & F.BED) continue;
      // ba lô theo xương lưng
      M.multiplyMatrices(rig.torso.matrixWorld, this.mount[crew]);
      this.pack.setMatrixAt(n, M); this.glass.setMatrixAt(n, M); this.stripe.setMatrixAt(n, M);
      this.stripe.setColorAt(n, C.set(CREW[crew].color));
      for (let i = 0; i < 3; i++) {
        const v = (i === 0 ? p.hp : i === 1 ? p.o2 : p.en) / 100, c = this.cols[i];
        L.makeScale(1, Math.max(0.03, v), 1).setPosition(c.x, c.y, c.z);
        this.liquid.setMatrixAt(n * 3 + i, L.premultiply(M));
        this.liquid.setColorAt(n * 3 + i, C.set(TINT[i]).multiplyScalar(v < 0.25 ? (Math.sin(this.t * 12) > 0 ? 2.2 : 0.35) : 1.25));
      }
      n++;
    }
    for (const s of this.slots) if (s.id && s.seen !== stamp) this.free(s);
    this.tool.count = tools; this.tool.visible = tools > 0; this.tool.instanceMatrix.needsUpdate = true;
    for (const m of [this.pack, this.glass, this.stripe, this.liquid]) m.visible = n > 0;
    this.pack.count = this.glass.count = this.stripe.count = n; this.liquid.count = n * 3;
    for (const m of [this.pack, this.glass, this.stripe, this.liquid]) m.instanceMatrix.needsUpdate = true;
    this.stripe.instanceColor!.needsUpdate = this.liquid.instanceColor!.needsUpdate = true;
    this.seen = f.foes;
    this.foes.update(f.foes, dt);
  }

  private free(s: Slot): void { s.id = 0; s.bot.root.visible = false; for (const r of s.rigs) r.root.visible = false; }
  private find(id: number): Slot | undefined { for (const s of this.slots) if (s.id === id) return s; return undefined; }
  // người chưa hiện thì nhớ lại, vẫy ngay khung họ xuất hiện
  wave(id: number): void { const s = this.find(id); if (s) s.m.waving = this.waveLen; else this.waver = id; }
  ground(h: Height): void { this.height = h; this.carry.ground(h); this.foes.ground(h); }
  muzzle(id: number, out: THREE.Vector3): THREE.Vector3 {
    const s = this.find(id);
    if (!s) return out.set(0, 0, 0);
    if (s.crew < HUMANS) {
      const rig = s.rigs[s.crew];
      if (s.m.arm >= 0.8) return rig.muzzle(out);
      // tay chưa giơ: nòng còn cạnh chân, lấy điểm trước ngực theo hướng người
      const p = rig.root.position;
      return out.set(p.x + Math.sin(s.m.yaw) * 0.8, p.y + BODY.muzzle, p.z + Math.cos(s.m.yaw) * 0.8);
    }
    return out.copy(s.bot.root.position).setY(s.bot.root.position.y + 0.9);
  }
  shoot(id: number): void { this.find(id)?.m.fire(); }
  hurt(id: number): void { this.find(id)?.m.hurt(); }
  foeHit(id: number): void { this.foes.hit(id); }
  /** màu tia cho phát đạn tới `p`: theo loài con quái gần nhất */
  hueAt(p: V3): number {
    let best = Infinity, k = 0;
    for (const f of this.seen) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < best) { best = d; k = f.k; } }
    return FOE_HUES[k];
  }
  /** chỗ thân Mẹ Gai vừa vỡ (trả một lần) */
  popped(): V3 | null { const p = this.foes.popped; this.foes.popped = null; return p; }
  toss(id: number): void { this.find(id)?.m.throw(); }
  /** Mẹ Gai sắp giậm (sự kiện 'slam'): không gọi thì dáng báo đòn như cú lao */
  slam(id: number, sec: number): void { this.foes.slam(id, sec); }
  clear(): void {
    this.seen = [];
    for (const s of this.slots) this.free(s);
    if (this.pack) this.pack.count = this.glass.count = this.stripe.count = this.liquid.count = this.tool.count = 0;
    this.carry.clear(); this.foes.clear(); this.waver = 0;
  }
}

/** Chỗ ba lô so với xương lưng: áp vào mặt sau thân, đo ở dáng nghỉ. */
function mountOf(scene: THREE.Object3D): THREE.Matrix4 {
  scene.updateMatrixWorld(true);
  const torso = scene.getObjectByName('Torso')!, at = torso.getWorldPosition(new THREE.Vector3()), v = new THREE.Vector3();
  let back = -0.2;
  scene.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    for (let i = 0; i < o.geometry.attributes.position.count; i++) {
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      if (Math.abs(v.x) < 0.2 && Math.abs(v.y - at.y) < 0.12) back = Math.min(back, v.z);
    }
  });
  return torso.matrixWorld.clone().invert().multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, at.y + 0.02, back + 0.03), new THREE.Quaternion(), new THREE.Vector3(0.92, 0.92, 0.92)));
}
