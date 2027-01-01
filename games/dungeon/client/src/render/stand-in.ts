// Hình thay tạm: model của loài này chưa về (mạng chậm, tải hỏng) thì quái vẫn hiện là một con quái, không đánh người từ chỗ trống.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import type { SnapEnemy } from '../../../shared/types.ts';
import { actorMaterial, makeUniforms, MATTER } from './actor-material.ts';
import { ball, limb, mold, piece, type V } from './mold.ts';
import type { Def } from './rigs.ts';

const MAX = 24, /** cao của hình gốc, m */ TALL = 2;
/** bóng người gù có sừng, tay dài, mắt đỏ rực; mặt trước +Z */
const body = (): THREE.BufferGeometry => mold([
  piece(limb([[0, 0, 0], [0, 0.7, -0.06], [0, 1.3, 0.1]], (t) => 0.3 + 0.2 * Math.sin(t * Math.PI * 0.8), { n: 7, k: 9 }), 0x5c5266, MATTER.cloth),
  piece(ball(0.29, 1), 0xa89cb4, MATTER.bone, { at: [0, 1.5, 0.22] }),
  ...[-1, 1].flatMap((s) => [
    piece(limb([[s * 0.18, 1.66, 0.18], [s * 0.38, 1.84, 0.14], [s * 0.34, TALL, 0.24]] as V[], (t) => 0.075 * (1 - t) + 0.008, { n: 5, k: 6 }), 0xe0d8c8, MATTER.bone),
    piece(limb([[s * 0.4, 1.2, 0.05], [s * 0.66, 0.8, 0.2], [s * 0.5, 0.48, 0.5]] as V[], 0.095, { n: 5, k: 6 }), 0x7a6e86, MATTER.cloth),
    piece(ball(0.065, 1), 0xff4a2a, 1, { at: [s * 0.12, 1.54, 0.46] }),
  ]),
]);

interface Spot { x: number; z: number; yaw: number; def: Def; stamp: number }
export class StandIns {
  readonly mesh: THREE.InstancedMesh;
  private at = new Map<number, Spot>(); private stamp = 0; private o = new THREE.Object3D();
  constructor() {
    const u = makeUniforms(); u.uRim.value.set(0xff7050);
    this.mesh = new THREE.InstancedMesh(body(), actorMaterial(u), MAX);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.prime();
  }
  /** một con dưới sàn vài khung để shader sẵn sàng */
  prime(): void { this.o.position.set(0, -30, 0); this.o.updateMatrix(); this.mesh.setMatrixAt(0, this.o.matrix); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.count = 1; this.mesh.visible = true; }
  begin(): void { this.stamp++; }
  show(s: SnapEnemy, def: Def): void {
    let p = this.at.get(s[0]);
    if (!p) this.at.set(s[0], (p = { x: s[2], z: s[3], yaw: s[4], def, stamp: 0 }));
    p.def = def; p.stamp = this.stamp; p.yaw = s[4]; this.to.set(s[0], s);
  }
  private to = new Map<number, SnapEnemy>();
  /** con nào không còn được gọi tên (đã chết, hoặc model đã về) thì bỏ */
  end(): void { for (const [id, p] of this.at) if (p.stamp !== this.stamp) { this.at.delete(id); this.to.delete(id); } }
  update(dt: number, t: number, warm: boolean): void {
    if (!this.at.size) { if (!warm) this.mesh.visible = false; return; }
    let n = 0;
    for (const [id, p] of this.at) {
      if (n >= MAX) break;
      const s = this.to.get(id)!, k = damp(18, dt), h = p.def.head / 1.15 / TALL;
      p.x += (s[2] - p.x) * k; p.z += (s[3] - p.z) * k;
      this.o.position.set(p.x, Math.abs(Math.sin(t * 5 + id)) * 0.08, p.z); this.o.rotation.set(0, p.yaw, 0);
      this.o.scale.set(Math.max(h, p.def.blob * 0.9), h, Math.max(h, p.def.blob * 0.9)); this.o.updateMatrix(); this.mesh.setMatrixAt(n++, this.o.matrix);
    }
    this.mesh.count = n; this.mesh.visible = true; this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear(): void { this.at.clear(); this.to.clear(); this.mesh.visible = false; }
}
