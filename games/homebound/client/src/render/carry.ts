// Đồ nặng (lõi lò, buồng lái, động cơ, pin): nằm, lăn, rơi, bị kéo, khiêng đôi; lõi cắm vào ổ; dây kéo và vệt đất.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, damp } from '@hub/core/math.ts';
import { LOADS } from '../../../shared/data.ts';
import type { SnapLoad, SnapPlayer } from '../../../shared/types.ts';
import { bend } from './bend.ts';
import { bake, block } from './materials.ts';
import { glowing, slope, type Grip } from './crew.ts';
import { Drape, patchGrid, type Height } from './drape.ts';

/** tâm món trên chân khi đứng, nằm nghiêng, và khi nằm trong ổ */
const HALF = 0.5, SIDE = 0.47, SOCKET = 0.7, HANDLE = 0.515, SEAT = 0.9, ROPE = 10, MARKS = 40, N_LOADS = LOADS.length;
const UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3();
const N = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3();
const TEAL = new THREE.Color(0x35e0d0), RED = new THREE.Color(0xff3a28), PALE = [0x35e0d0, 0xbfeaff, 0xffb45a, 0x7fe8ff];

/** Một món: nhóm ngoài nghiêng theo dốc, nhóm trong xoay. */
class Load {
  readonly body = new THREE.Group();
  readonly spin = new THREE.Group();
  readonly up = new THREE.Vector3(0, 1, 0);
  readonly goal = new THREE.Quaternion();
  readonly from = new THREE.Vector3(); readonly last = new THREE.Vector3(); readonly at = new THREE.Vector3();
  yaw = 0; docking = -1; fresh = true; glow = new THREE.Color();
  constructor() { this.body.add(this.spin); this.body.visible = false; }
  reset(): void { this.fresh = true; this.docking = -1; this.body.visible = false; this.body.quaternion.identity(); this.spin.quaternion.identity(); this.up.set(0, 1, 0); }
}

export class Carry {
  readonly root = new THREE.Group();
  private readonly loads = LOADS.map(() => new Load());
  private readonly rope: THREE.InstancedMesh;
  private readonly marks = new Drape(patchGrid(2, 2, (u, v) => [(u - 0.5) * 0.5, (v - 0.5) * 0.45]), MARKS, { color: 0x2c2130, opacity: 0.3 });
  private height: Height | null = null;
  private readonly grips = new Map<number, Grip>();
  private readonly pool: Grip[] = Array.from({ length: N_LOADS * 2 }, () => ({ left: new THREE.Vector3(), right: new THREE.Vector3(), yaw: 0, duo: false }));
  private used = 0; private ropes = 0; private mark = 0; private t = 0;

  constructor() {
    const rope = bend(new THREE.MeshStandardMaterial({ color: 0xf08a2e, roughness: 0.6 }));
    this.rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 5, 1, true), rope, ROPE * N_LOADS);
    this.rope.frustumCulled = false;
    this.root.add(this.rope, this.marks.mesh);
    for (const l of this.loads) this.root.add(l.body);
    this.clear();
  }
  /** parts: các GLB có node tên theo LOADS (core ở camp, còn lại ở jumpship); thiếu thì dùng khối thay */
  load(parts: readonly THREE.Object3D[]): void {
    for (const [k, l] of this.loads.entries()) {
      const id = LOADS[k].id, geos: THREE.BufferGeometry[] = [];
      for (const [name, lit] of [[id, 0], [`${id}Glow`, 1]] as const) {
        const n = parts.map((p) => p.getObjectByName(name)).find(Boolean);
        const g = n ? mergeGeometries(bake(n.clone(false)))! : lit ? null : block(0.8, 1, [0, 0xd8d0c0, 0x9a8a7a, 0x8fd8ff][k] || 0xffffff, -HALF);
        if (!g) continue;
        g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(lit), 1));
        geos.push(g);
      }
      const skin = glowing(PALE[k]), mesh = new THREE.Mesh(mergeGeometries(geos)!, skin.mat);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      l.glow = skin.glow; l.spin.add(mesh);
    }
  }
  clear(): void {
    for (const l of this.loads) l.reset();
    this.grips.clear(); this.mark = 0; this.rope.count = 0;
    for (let i = 0; i < MARKS; i++) this.marks.hide(i);
    this.marks.show(0);
  }
  ground(h: Height): void { this.height = this.marks.height = h; }
  grip(id: number): Grip | null { return this.grips.get(id) ?? null; }

  /** đặt các món và điểm tay nắm của người cầm; gọi trước khi tạo dáng người */
  update(list: readonly SnapLoad[], players: readonly SnapPlayer[], dt: number): void {
    this.t += dt; this.used = this.ropes = 0;
    this.grips.clear();
    for (const l of this.loads) l.body.visible = false;
    for (const c of list) this.one(c, players, dt);
    this.rope.count = this.ropes * ROPE; this.rope.visible = this.ropes > 0;
    this.rope.instanceMatrix.needsUpdate = true;
  }
  private one(c: SnapLoad, players: readonly SnapPlayer[], dt: number): void {
    const l = this.loads[c.k];
    // món đã lắp lên Tàu Nhảy thì cảnh trại vẽ; chỉ lõi còn nằm trong ổ
    if (!l || (c.docked && c.k !== 0)) return;
    let a: SnapPlayer | undefined, b: SnapPlayer | undefined;
    for (const p of players) { if (p.id === c.a) a = p; else if (p.id === c.b) b = p; }
    const { body, spin, at } = l, speed = Math.hypot(c.vx, c.vz);
    body.visible = true;
    if (c.docked) {
      if (l.docking < 0) { l.docking = l.fresh ? 9 : 0; l.from.copy(l.fresh ? V.set(c.x, c.y + SOCKET, c.z) : body.position); }
      l.docking += dt;
      // xoay một vòng rưỡi, hạ xuống ổ
      const k = Math.min(1, l.docking / 0.9), e = k * k * (3 - 2 * k);
      at.set(c.x, c.y + SOCKET, c.z);
      body.position.lerpVectors(l.from, at, e); body.position.y += Math.sin(Math.PI * k) * 0.5;
      body.quaternion.identity();
      spin.quaternion.setFromAxisAngle(UP, l.yaw + (1 - e) * Math.PI * 3);
      l.glow.copy(TEAL).multiplyScalar(2.2 * (l.docking < 0.9 ? 1 : 1 + 3 * Math.max(0, 1 - (l.docking - 0.9) / 0.6)));
      l.fresh = false;
      return;
    }
    l.docking = -1;
    const duo = !!(a && b), falling = !a && !!this.height && c.y - this.height(c.x, c.z) > 0.8;
    let y = duo ? c.y : c.y + HALF;
    if (duo) l.yaw = Math.atan2(-(b!.z - a!.z), b!.x - a!.x);
    else if (a) l.yaw = Math.atan2(-(c.z - a.z), c.x - a.x); // trục +X quay ra xa người kéo, tay nắm -X về phía họ
    if (a) {
      l.goal.setFromAxisAngle(UP, l.yaw);
      if (!duo) l.goal.multiply(Q.setFromAxisAngle(V.set(0, 0, 1), 0.16));
      spin.quaternion.slerp(l.goal, l.fresh ? 1 : damp(10, dt));
    } else if (falling) spin.quaternion.premultiply(Q.setFromAxisAngle(V.set(0.8, 0.2, 0.55).normalize(), dt * 5));
    else if (speed > 0.15) {
      // lăn trên hông: trục trụ nằm ngang vuông góc hướng lăn, quay đúng quãng / bán kính
      V.set(c.vz, 0, -c.vx).normalize();
      W.copy(UP).applyQuaternion(spin.quaternion);
      if (W.dot(V) < 0) W.negate();
      spin.quaternion.premultiply(Q.setFromUnitVectors(W, P0.copy(W).lerp(V, damp(9, dt)).normalize()));
      spin.quaternion.premultiply(Q.setFromAxisAngle(V, (speed * dt) / SIDE));
    }
    const lying = 1 - Math.abs(W.copy(UP).applyQuaternion(spin.quaternion).y);
    if (!a) y = c.y + HALF + (SIDE - HALF) * clamp(lying, 0, 1);
    // nghiêng theo dốc khi đang nằm, lăn hay bị lê; khiêng đôi và đang rơi thì không
    slope(duo || falling ? null : this.height, c.x, c.z, 0.7, N);
    l.up.lerp(N, l.fresh ? 1 : damp(8, dt)).normalize();
    body.quaternion.setFromUnitVectors(UP, l.up);
    at.set(c.x, y, c.z);
    if (l.fresh) { body.position.copy(at); l.last.copy(at); l.fresh = false; }
    else { body.position.x = at.x; body.position.z = at.z; body.position.y += (at.y - body.position.y) * damp(12, dt); }
    const shake = c.strain > 0.35 ? (c.strain - 0.35) * 0.09 : 0;
    body.position.x += Math.sin(this.t * 53) * shake; body.position.y += Math.sin(this.t * 71) * shake * 0.6;
    body.updateMatrixWorld(true);
    l.glow.set(PALE[c.k]).lerp(RED, clamp(c.strain * 1.3, 0, 1)).multiplyScalar(1.6 + c.strain * Math.max(0, Math.sin(this.t * 22)));

    if (duo) { this.hold(l, a!, -1); this.hold(l, b!, 1); return; }
    if (!a) return;
    // người kéo quay mặt về món (lưng về hướng đi), hai tay chìa ra nắm dây
    const g = this.pool[this.used++];
    g.duo = false; g.yaw = Math.atan2(c.x - a.x, c.z - a.z);
    const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
    g.left.set(a.x + fx * 0.55 + fz * 0.14, a.y + SEAT, a.z + fz * 0.55 - fx * 0.14);
    g.right.set(a.x + fx * 0.55 - fz * 0.14, a.y + SEAT, a.z + fz * 0.55 + fx * 0.14);
    this.grips.set(a.id, g);
    W.set(-HANDLE, 0.25, 0).applyMatrix4(spin.matrixWorld);
    V.copy(g.left).add(g.right).multiplyScalar(0.5);
    for (let i = 0; i < ROPE; i++) this.segment(this.ropes * ROPE + i, V, W, i / ROPE, (i + 1) / ROPE);
    this.ropes++;
    if (body.position.distanceToSquared(l.last) > 0.09) {
      this.marks.place(this.mark % MARKS, c.x, c.y, c.z, Math.atan2(c.x - l.last.x, c.z - l.last.z), 1, 1);
      this.mark++; this.marks.show(Math.min(MARKS, this.mark));
      l.last.copy(body.position);
    }
  }
  private hold(l: Load, p: SnapPlayer, side: number): void {
    const g = this.pool[this.used++], m = l.spin.matrixWorld;
    g.duo = true; g.yaw = Math.atan2(l.body.position.x - p.x, l.body.position.z - p.z);
    // người đứng phía -X nhìn về +X: tay trái của họ ở phía -Z của món
    g.left.set(side * HANDLE, 0.25, side * 0.12).applyMatrix4(m);
    g.right.set(side * HANDLE, 0.25, -side * 0.12).applyMatrix4(m);
    this.grips.set(p.id, g);
  }
  /** một đoạn dây võng */
  private segment(i: number, a: THREE.Vector3, b: THREE.Vector3, k0: number, k1: number): void {
    const sag = (k: number, out: THREE.Vector3) => { out.lerpVectors(a, b, k); out.y -= Math.sin(Math.PI * k) * 0.14; return out; };
    const p = sag(k0, P0), d = sag(k1, P1).sub(p), len = d.length();
    Q.setFromUnitVectors(UP, d.divideScalar(len || 1));
    this.rope.setMatrixAt(i, M.compose(p.addScaledVector(d, len / 2), Q, S.set(1, len, 1)));
  }
}
