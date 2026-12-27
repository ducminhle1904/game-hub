// Lõi lò: nằm, lăn, bị kéo, khiêng đôi, cắm vào ổ; dây kéo và vệt đất.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, damp } from '@hub/core/math.ts';
import type { SnapCore, SnapPlayer } from '../../../shared/types.ts';
import { bend } from './bend.ts';
import { bake, block, solid } from './materials.ts';
import { slope, type Grip } from './crew.ts';
import { Drape, patchGrid, type Height } from './drape.ts';

/** tâm lõi trên chân lõi khi đứng, nằm nghiêng, và khi nằm trong ổ */
const HALF = 0.5, SIDE = 0.47, SOCKET = 0.7, HANDLE = 0.515, SEAT = 0.9, ROPE = 10, MARKS = 40;
const UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3();
const N = new THREE.Vector3();
const TEAL = new THREE.Color(0x35e0d0), RED = new THREE.Color(0xff3a28);

export class Carry {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly glow = bend(new THREE.MeshBasicMaterial({ vertexColors: true }));
  private readonly rope: THREE.InstancedMesh;
  private readonly marks = new Drape(patchGrid(2, 2, (u, v) => [(u - 0.5) * 0.5, (v - 0.5) * 0.45]), MARKS, { color: 0x2c2130, opacity: 0.3 });
  private readonly spin = new THREE.Group();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private height: Height | null = null;
  private readonly grips = new Map<number, Grip>();
  private readonly pool: Grip[] = [0, 1].map(() => ({ left: new THREE.Vector3(), right: new THREE.Vector3(), yaw: 0, duo: false }));
  private readonly goal = new THREE.Quaternion();
  private yaw = 0; private docking = -1; private fresh = true; private mark = 0; private t = 0;
  private readonly from = new THREE.Vector3(); private readonly last = new THREE.Vector3(); private readonly at = new THREE.Vector3();

  constructor() {
    const rope = bend(new THREE.MeshStandardMaterial({ color: 0xf08a2e, roughness: 0.6 }));
    this.rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 5, 1, true), rope, ROPE);
    this.rope.frustumCulled = false;
    this.body.add(this.spin);
    this.root.add(this.rope, this.marks.mesh, this.body);
    this.clear();
  }
  load(camp: THREE.Object3D): void {
    const part = (name: string) => { const n = camp.getObjectByName(name); return n ? mergeGeometries(bake(n.clone(false)))! : block(1, 1, 0xffffff, -HALF); };
    const body = new THREE.Mesh(part('core'), solid({ roughness: 0.6 })), glow = new THREE.Mesh(part('coreGlow'), this.glow);
    body.castShadow = body.receiveShadow = true; body.frustumCulled = glow.frustumCulled = false;
    this.spin.add(body, glow);
  }
  clear(): void {
    this.fresh = true; this.docking = -1; this.mark = 0; this.grips.clear();
    this.rope.count = 0; this.body.quaternion.identity(); this.spin.quaternion.identity(); this.up.set(0, 1, 0);
    for (let i = 0; i < MARKS; i++) this.marks.hide(i);
    this.marks.show(0);
  }
  ground(h: Height): void { this.height = this.marks.height = h; }
  grip(id: number): Grip | null { return this.grips.get(id) ?? null; }

  /** đặt lõi và điểm tay nắm của người cầm; gọi trước khi tạo dáng người */
  update(c: SnapCore, players: readonly SnapPlayer[], dt: number): void {
    this.t += dt;
    let a: SnapPlayer | undefined, b: SnapPlayer | undefined;
    for (const p of players) { if (p.id === c.a) a = p; else if (p.id === c.b) b = p; }
    this.grips.clear();
    const body = this.body, spin = this.spin, speed = Math.hypot(c.vx, c.vz), at = this.at;
    let y = c.y + HALF;
    if (c.docked) {
      if (this.docking < 0) { this.docking = this.fresh ? 9 : 0; this.from.copy(this.fresh ? V.set(c.x, c.y + SOCKET, c.z) : body.position); }
      this.docking += dt;
      // xoay một vòng rưỡi, hạ xuống ổ
      const k = Math.min(1, this.docking / 0.9), e = k * k * (3 - 2 * k);
      at.set(c.x, c.y + SOCKET, c.z);
      body.position.lerpVectors(this.from, at, e); body.position.y += Math.sin(Math.PI * k) * 0.5;
      body.quaternion.identity();
      spin.quaternion.setFromAxisAngle(UP, this.yaw + (1 - e) * Math.PI * 3);
      const flare = this.docking < 0.9 ? 1 : 1 + 3 * Math.max(0, 1 - (this.docking - 0.9) / 0.6);
      this.glow.color.copy(TEAL).multiplyScalar(2.2 * flare);
      this.rope.count = 0; this.fresh = false;
      return;
    }
    this.docking = -1;
    const duo = !!(a && b);
    if (duo) { y = c.y; this.yaw = Math.atan2(-(b!.z - a!.z), b!.x - a!.x); }
    else if (a) this.yaw = Math.atan2(-(c.z - a.z), c.x - a.x); // trục +X quay ra xa người kéo, tay nắm -X về phía họ
    if (a) {
      this.goal.setFromAxisAngle(UP, this.yaw);
      if (!duo) this.goal.multiply(Q.setFromAxisAngle(V.set(0, 0, 1), 0.16));
      spin.quaternion.slerp(this.goal, this.fresh ? 1 : damp(10, dt));
    } else if (speed > 0.15) {
      // lăn trên hông: trục trụ nằm ngang vuông góc hướng lăn, quay đúng quãng / bán kính
      V.set(c.vz, 0, -c.vx).normalize();
      W.copy(UP).applyQuaternion(spin.quaternion);
      if (W.dot(V) < 0) W.negate();
      spin.quaternion.premultiply(Q.setFromUnitVectors(W, P0.copy(W).lerp(V, damp(9, dt)).normalize()));
      spin.quaternion.premultiply(Q.setFromAxisAngle(V, (speed * dt) / SIDE));
    }
    const lying = 1 - Math.abs(W.copy(UP).applyQuaternion(spin.quaternion).y);
    if (!a) y = c.y + HALF + (SIDE - HALF) * clamp(lying, 0, 1);
    // nghiêng theo dốc khi đang nằm, lăn hay bị lê; khiêng đôi thì giữ ngang
    slope(duo ? null : this.height, c.x, c.z, 0.7, N);
    this.up.lerp(N, this.fresh ? 1 : damp(8, dt)).normalize();
    body.quaternion.setFromUnitVectors(UP, this.up);
    at.set(c.x, y, c.z);
    if (this.fresh) { body.position.copy(at); this.last.copy(at); this.fresh = false; }
    else { body.position.x = at.x; body.position.z = at.z; body.position.y += (at.y - body.position.y) * damp(12, dt); }
    const shake = c.strain > 0.35 ? (c.strain - 0.35) * 0.09 : 0;
    body.position.x += Math.sin(this.t * 53) * shake; body.position.y += Math.sin(this.t * 71) * shake * 0.6;
    body.updateMatrixWorld(true);
    this.glow.color.copy(TEAL).lerp(RED, clamp(c.strain * 1.3, 0, 1)).multiplyScalar(1.6 + c.strain * Math.max(0, Math.sin(this.t * 22)));

    if (duo) { this.hold(a!, -1, 0); this.hold(b!, 1, 1); }
    this.rope.count = 0;
    if (a && !b) {
      // người kéo quay mặt về lõi (lưng về hướng đi), hai tay chìa ra nắm dây
      const g = this.pool[0];
      g.duo = false; g.yaw = Math.atan2(c.x - a.x, c.z - a.z);
      const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
      g.left.set(a.x + fx * 0.55 + fz * 0.14, a.y + SEAT, a.z + fz * 0.55 - fx * 0.14);
      g.right.set(a.x + fx * 0.55 - fz * 0.14, a.y + SEAT, a.z + fz * 0.55 + fx * 0.14);
      this.grips.set(a.id, g);
      this.rope.count = ROPE;
      W.set(-HANDLE, 0.25, 0).applyMatrix4(spin.matrixWorld);
      V.copy(g.left).add(g.right).multiplyScalar(0.5);
      for (let i = 0; i < ROPE; i++) this.segment(i, V, W, i / ROPE, (i + 1) / ROPE);
      this.rope.instanceMatrix.needsUpdate = true;
      if (body.position.distanceToSquared(this.last) > 0.09) {
        const dir = Math.atan2(c.x - this.last.x, c.z - this.last.z);
        this.marks.place(this.mark % MARKS, c.x, c.y, c.z, dir, 1, 1);
        this.mark++; this.marks.show(Math.min(MARKS, this.mark));
        this.last.copy(body.position);
      }
    }
  }
  private hold(p: SnapPlayer, side: number, i: number): void {
    const g = this.pool[i], m = this.spin.matrixWorld;
    g.duo = true; g.yaw = Math.atan2(this.body.position.x - p.x, this.body.position.z - p.z);
    // người đứng phía -X nhìn về +X: tay trái của họ ở phía -Z của lõi
    g.left.set(side * HANDLE, 0.25, side * 0.12).applyMatrix4(m);
    g.right.set(side * HANDLE, 0.25, -side * 0.12).applyMatrix4(m);
    this.grips.set(p.id, g);
  }
  /** một đoạn dây võng */
  private segment(i: number, a: THREE.Vector3, b: THREE.Vector3, k0: number, k1: number): void {
    const sag = (k: number, out: THREE.Vector3) => { out.lerpVectors(a, b, k); out.y -= Math.sin(Math.PI * k) * 0.14; return out; };
    const p = sag(k0, P0), d = sag(k1, P1).sub(p), l = d.length();
    Q.setFromUnitVectors(UP, d.divideScalar(l || 1));
    this.rope.setMatrixAt(i, M.compose(p.addScaledVector(d, l / 2), Q, S.set(1, l, 1)));
  }
}
const P0 = new THREE.Vector3(), P1 = new THREE.Vector3();
