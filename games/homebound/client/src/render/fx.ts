// Hiệu ứng: bể hạt cỡ cố định trên 5 InstancedMesh (đạn, chớp nòng, hạt văng, bụi, sóng cắm lõi).
import * as THREE from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { FxApi } from '../contracts.ts';
import { bend } from './bend.ts';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();
const FWD = new THREE.Vector3(0, 0, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

interface Item { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; t: number; life: number; size: number; len: number }
type Shape = (it: Item, k: number, scale: THREE.Vector3) => void;

class Pool {
  readonly mesh: THREE.InstancedMesh;
  private readonly list: Item[];
  private next = 0; private live = 0; private dirty = false;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, private readonly shape: Shape, private readonly gravity = 0) {
    this.mesh = new THREE.InstancedMesh(geo, bend(mat), n);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, C.set(0xffffff));
    this.list = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), t: 0, life: 1, size: 1, len: 1 }));
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, ZERO);
  }
  add(life: number, size: number, color: THREE.Color): Item {
    const i = this.next, it = this.list[i];
    this.next = (i + 1) % this.list.length;
    if (it.t <= 0) this.live++;
    it.t = it.life = life; it.size = size; it.len = 1; it.v.set(0, 0, 0); it.q.identity();
    this.mesh.setColorAt(i, color); this.mesh.instanceColor!.needsUpdate = true;
    return it;
  }
  update(dt: number): void {
    // bể trống thì khỏi vẽ, hạt cỡ 0 vẫn tốn tam giác
    this.mesh.visible = this.live > 0;
    if (!this.live && !this.dirty) return;
    this.dirty = false;
    for (let i = 0; i < this.list.length; i++) {
      const it = this.list[i];
      if (it.t === 0) continue;
      if (it.t < 0) { it.t = 0; this.mesh.setMatrixAt(i, ZERO); this.mesh.instanceMatrix.needsUpdate = true; continue; }
      it.v.y -= this.gravity * dt; it.p.addScaledVector(it.v, dt);
      // vẽ trước rồi mới trừ tuổi: hạt sống 0,08 giây vẫn hiện đủ dù khung dài
      this.shape(it, 1 - it.t / it.life, S);
      this.mesh.setMatrixAt(i, M.compose(it.p, it.q, S));
      it.t -= dt;
      if (it.t <= 0) { this.live--; it.t = -1; this.dirty = true; }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const glow = () => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

export class Fx implements FxApi {
  readonly root = new THREE.Group();
  // chia nhiều đốt để vệt đạn dài cong theo mặt đất
  private readonly bolts = new Pool(new THREE.BoxGeometry(1, 1, 1, 1, 1, 12), glow(), 16, (it, k, s) => s.set(it.size * (1 - k * 0.7), it.size * (1 - k * 0.7), it.len));
  private readonly flashes = new Pool(new THREE.OctahedronGeometry(1), glow(), 8, (it, k, s) => s.setScalar(it.size * (1 - k)));
  private readonly sparks = new Pool(new THREE.TetrahedronGeometry(1), new THREE.MeshBasicMaterial({ toneMapped: false }), 180, (it, k, s) => s.setScalar(it.size * (1 - k * k)), 11);
  private readonly puffs = new Pool(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }), 64, (it, k, s) => s.setScalar(it.size * (0.5 + k) * (1 - k * k * k)));
  private readonly rings = new Pool(new THREE.RingGeometry(0.86, 1, 64, 1).rotateX(-Math.PI / 2), glow(), 4, (it, k, s) => { const r = 0.5 + (1 - (1 - k) ** 2) * it.size; s.set(r, 1, r); });
  private readonly all = [this.bolts, this.flashes, this.sparks, this.puffs, this.rings];

  constructor() { for (const p of this.all) this.root.add(p.mesh); (this.rings.mesh.material as THREE.Material).side = THREE.DoubleSide; }

  private spray(p: V3, n: number, color: number, gain: number, speed: number, up: number, size: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = speed * (0.3 + Math.random() * 0.7);
      const it = this.sparks.add(0.25 + Math.random() * 0.3, size * (0.6 + Math.random() * 0.8), C.set(color).multiplyScalar(gain));
      it.p.set(p.x, p.y, p.z); it.v.set(Math.cos(a) * r, up * (0.3 + Math.random()), Math.sin(a) * r);
      it.q.setFromAxisAngle(D.set(Math.random(), Math.random(), Math.random()).normalize(), a);
    }
  }

  bolt(from: V3, to: V3, hit: 'foe' | 'ground' | 'none'): void {
    D.set(to.x - from.x, to.y - from.y, to.z - from.z);
    const len = D.length();
    Q.setFromUnitVectors(FWD, D.divideScalar(len || 1));
    // lõi trắng mảnh trong quầng xanh ngọc
    for (const [w, c, g] of [[0.11, 0x25e8d0, 0.9], [0.035, 0xeafffb, 2]] as const) {
      const it = this.bolts.add(0.08, w, C.set(c).multiplyScalar(g));
      it.len = len; it.q.copy(Q); it.p.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    }
    this.flashes.add(0.07, 0.24, C.set(0x8ffff0).multiplyScalar(1.6)).p.set(from.x, from.y, from.z);
    if (hit === 'ground') { this.spray(to, 9, 0xffc060, 2, 3, 3.5, 0.05); this.puff(to, 3, 0x9a8a9a, 0.18); }
    else if (hit === 'foe') this.splat(to);
  }
  splat(p: V3): void {
    this.spray(p, 8, 0x8dff6a, 1.6, 3.5, 3, 0.08);
    this.flashes.add(0.09, 0.3, C.set(0xc8ff90)).p.set(p.x, p.y, p.z);
  }
  private puff(p: V3, n: number, color: number, size: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, it = this.puffs.add(0.35 + Math.random() * 0.3, size * (0.6 + Math.random() * 0.7), C.set(color));
      it.p.set(p.x + Math.cos(a) * 0.15, p.y + 0.08, p.z + Math.sin(a) * 0.15); it.v.set(Math.cos(a) * 0.6, 0.5, Math.sin(a) * 0.6);
    }
  }
  dust(p: V3, n = 3): void { this.puff(p, n, 0xc2b6a4, 0.14); }
  land(p: V3): void {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, it = this.puffs.add(0.45, 0.18, C.set(0xc2b6a4));
      it.p.set(p.x + Math.cos(a) * 0.3, p.y + 0.08, p.z + Math.sin(a) * 0.3); it.v.set(Math.cos(a) * 2, 0.3, Math.sin(a) * 2);
    }
  }
  dock(p: V3): void {
    for (const [life, r] of [[1.1, 16], [0.7, 7]] as const) this.rings.add(life, r, C.set(0x6ff5dc).multiplyScalar(1.1)).p.set(p.x, p.y + 0.3, p.z);
    P.set(p.x, p.y + 0.8, p.z);
    this.spray(P, 40, 0x9ffff0, 2, 4, 6, 0.07);
    this.flashes.add(0.35, 1.6, C.set(0x8ffff0)).p.copy(P);
  }
  update(dt: number, _cam: THREE.PerspectiveCamera): void { for (const p of this.all) p.update(dt); }
}
