// Phi hành gia (kèm ba lô), quái Gai, lõi lò. Nạp sẵn đủ 4 người và 10 quái, ẩn hiện chứ không tạo giữa trận.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { MAX_PLAYERS } from '../../../shared/config.ts';
import { CREW, type ActorsApi, type Frame } from '../contracts.ts';
import { bend } from './bend.ts';
import { bake, block, solid } from './materials.ts';
import { Carry } from './carry.ts';
import { Foes } from './foes.ts';
import type { Height } from './drape.ts';
import { Motion, Rig, gait, measureGun } from './crew.ts';

const LIQUID = ['packHp', 'packO2', 'packEn'] as const, TINT = [0xff5f57, 0x2fe0c8, 0xffc53d];
const M = new THREE.Matrix4(), L = new THREE.Matrix4(), C = new THREE.Color();

interface Slot { id: number; crew: number; seen: number; m: Motion; rigs: Rig[] }

export class Actors implements ActorsApi {
  readonly root = new THREE.Group();
  private readonly carry = new Carry();
  private readonly foes = new Foes();
  private readonly slots: Slot[] = [];
  private crew: ReadonlyMap<number, number> = new Map();
  private stamp = 0; private t = 0;
  private height: Height | null = null; private waver = 0; private waveLen = 0;
  private pack!: THREE.InstancedMesh; private stripe!: THREE.InstancedMesh; private glass!: THREE.InstancedMesh; private liquid!: THREE.InstancedMesh;
  private readonly mount: THREE.Matrix4[] = [];
  private readonly cols: THREE.Vector3[] = [];

  async load(onProgress?: (k: number) => void): Promise<void> {
    const get = (f: string) => loadGltf(`/models/homebound/${f}.glb`);
    const [anim, camp, ...models] = await Promise.all([get('crew_anim'), get('camp'), ...CREW.map((c) => get(`crew_${c.id}`))]);
    onProgress?.(0.6);
    const clips = new Map(anim.animations.map((a) => [a.name, a]));
    this.waveLen = clips.get('Wave')!.duration;
    const kits = models.map((g) => ({ scene: g.scene, gun: measureGun(g.scene), gaits: { Walk: gait(g.scene, clips.get('Walk')!), Run: gait(g.scene, clips.get('Run')!) }, mount: mountOf(g.scene) }));
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const rigs = kits.map((k) => new Rig(k.scene, clips, k.gaits, k.gun));
      for (const r of rigs) { r.root.visible = false; r.reset(); this.root.add(r.root); }
      this.slots.push({ id: 0, crew: 0, seen: 0, m: new Motion(), rigs });
    }
    for (const k of kits) this.mount.push(k.mount);
    this.buildPacks(camp.scene);
    this.carry.load(camp.scene);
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
    this.pack = make(part('pack'), solid({ roughness: 0.55 }), MAX_PLAYERS);
    this.pack.receiveShadow = true;
    // vạch màu người trên nẹp trên, nhìn từ sau và từ trên
    this.stripe = make(new THREE.BoxGeometry(0.36, 0.035, 0.215).translate(0, 0.318, -0.1), bend(new THREE.MeshBasicMaterial()), MAX_PLAYERS);
    this.liquid = make(part('packHp'), bend(new THREE.MeshBasicMaterial({ toneMapped: false })), MAX_PLAYERS * 3);
    this.glass = make(part('packGlass'), bend(new THREE.MeshStandardMaterial({ color: 0xd8ecff, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false })), MAX_PLAYERS);
    this.glass.renderOrder = 2;
    for (const n of LIQUID) this.cols.push(camp.getObjectByName(n)?.position.clone() ?? new THREE.Vector3());
    this.stripe.setColorAt(0, C.set(0xffffff)); this.liquid.setColorAt(0, C);
  }

  cast(crew: ReadonlyMap<number, number>): void { this.crew = crew; }

  update(f: Frame, dt: number): void {
    if (!this.pack) return;
    this.t += dt;
    const stamp = ++this.stamp;
    this.carry.update(f.core, f.players, dt);
    let n = 0;
    for (const p of f.players) {
      let s: Slot | undefined, free: Slot | undefined;
      for (const x of this.slots) { if (x.id === p.id) s = x; else if (!x.id) free ??= x; }
      const crew = (this.crew.get(p.id) ?? p.id) % CREW.length;
      if (!s) { if (!free) continue; s = free; s.id = p.id; s.m.reset(); s.crew = crew; for (const r of s.rigs) r.reset(); }
      if (s.crew !== crew) s.rigs[crew].reset();
      if (this.waver === p.id) { s.m.waving = this.waveLen; this.waver = 0; }
      s.crew = crew; s.seen = stamp;
      for (let i = 0; i < s.rigs.length; i++) s.rigs[i].root.visible = i === crew;
      const rig = s.rigs[crew], grip = p.f & 8 ? null : this.carry.grip(p.id);
      s.m.step(p, grip, dt);
      rig.pose(p, s.m, grip, this.height, dt);
      rig.flash = Math.max(0, s.m.hit - 0.15) * 2.5;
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
    for (const s of this.slots) if (s.id && s.seen !== stamp) { s.id = 0; for (const r of s.rigs) r.root.visible = false; }
    this.pack.count = this.glass.count = this.stripe.count = n; this.liquid.count = n * 3;
    for (const m of [this.pack, this.glass, this.stripe, this.liquid]) m.instanceMatrix.needsUpdate = true;
    this.stripe.instanceColor!.needsUpdate = this.liquid.instanceColor!.needsUpdate = true;
    this.foes.update(f.foes, dt);
  }

  private find(id: number): Slot | undefined { for (const s of this.slots) if (s.id === id) return s; return undefined; }
  // người chưa hiện thì nhớ lại, vẫy ngay khung họ xuất hiện
  wave(id: number): void { const s = this.find(id); if (s) s.m.waving = this.waveLen; else this.waver = id; }
  ground(h: Height): void { this.height = h; this.carry.ground(h); this.foes.ground(h); }
  muzzle(id: number, out: THREE.Vector3): THREE.Vector3 {
    const s = this.find(id);
    return s ? s.rigs[s.crew].muzzle(out) : out.set(0, 0, 0);
  }
  shoot(id: number): void { this.find(id)?.m.fire(); }
  hurt(id: number): void { this.find(id)?.m.hurt(); }
  foeHit(id: number): void { this.foes.hit(id); }
  clear(): void {
    for (const s of this.slots) { s.id = 0; for (const r of s.rigs) r.root.visible = false; }
    if (this.pack) this.pack.count = this.glass.count = this.stripe.count = this.liquid.count = 0;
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
