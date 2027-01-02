// Mảnh vỡ của món đồ: hình từ objs.glb gộp trong một BatchedMesh, văng ra, nảy, lăn rồi chìm xuống sàn.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import type { ObjKind } from '../../../shared/types.ts';
import { loadSolids } from './assets.ts';
import { MAT } from './materials.ts';

const PLANKS = ['shard_plank_A', 'shard_plank_B', 'shard_plank_A', 'shard_plank_B', 'shard_hoop'];
const POT = ['shard_pot_A', 'shard_pot_B'], STONE = ['shard_stone_A', 'shard_stone_B'];
/** món vỡ → mảnh, số mảnh, màu nhân thêm */
const KINDS: Partial<Record<ObjKind, [names: string[], n: number, tint?: [number, number, number]]>> = {
  crate: [PLANKS, 12], barrel: [PLANKS, 14, [1.5, 0.55, 0.5]], coffin: [PLANKS, 14, [0.7, 0.6, 0.6]],
  oil: [POT, 12], crack: [STONE, 26], idol: [STONE, 14], glass: [['shard_glass'], 16], tree: [PLANKS.slice(0, 4), 9, [0.75, 0.62, 0.5]],
};
const CAP = 96, LIFE = 2.5, SINK = 0.6;
interface Piece { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; axis: THREE.Vector3; spin: number; t: number; s: number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();

export class Debris {
  readonly mesh: THREE.BatchedMesh;
  private ids = new Map<string, number>();
  private list: Piece[] = [];
  private next = 0;
  static load = (): Promise<Map<string, THREE.BufferGeometry>> => loadSolids('objs');
  constructor(geos: Map<string, THREE.BufferGeometry>) {
    const use = [...PLANKS, ...POT, ...STONE, 'shard_glass'].filter((n, i, a) => geos.has(n) && a.indexOf(n) === i);
    let v = 3, ix = 3;
    for (const n of use) { v += geos.get(n)!.attributes.position.count; ix += geos.get(n)!.index!.count; }
    this.mesh = new THREE.BatchedMesh(CAP, v, ix, MAT.solid);
    for (const n of use) this.ids.set(n, this.mesh.addGeometry(geos.get(n)!));
    this.mesh.receiveShadow = true; this.mesh.sortObjects = false; this.mesh.frustumCulled = false;
    for (let i = 0; i < CAP && use.length; i++) {
      this.mesh.addInstance(0); this.mesh.setColorAt(i, C.set(0xffffff)); this.mesh.setVisibleAt(i, false);
      this.list.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), axis: new THREE.Vector3(), spin: 0, t: 0, s: 1 });
    }
  }
  burst(kind: ObjKind, x: number, z: number): void {
    const k = KINDS[kind];
    if (!k || !this.list.length) return;
    const [names, n, tint] = k, high = kind === 'crack' ? 1.8 : 0.6;
    for (let j = 0; j < n; j++) {
      const id = this.ids.get(names[j % names.length]);
      if (id === undefined) continue;
      const i = this.next++ % CAP, s = this.list[i], a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 4;
      s.p.set(x + Math.cos(a) * 0.4, high + Math.random() * 0.8, z + Math.sin(a) * 0.4);
      s.v.set(Math.cos(a) * sp, 2 + Math.random() * 4, Math.sin(a) * sp);
      s.q.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      s.axis.set(Math.sin(a), Math.random() - 0.5, -Math.cos(a)).normalize(); s.spin = 6 + Math.random() * 8;
      s.t = LIFE + Math.random() * 0.4; s.s = 0.9 + Math.random() * 0.5;
      this.mesh.setGeometryIdAt(i, id);
      this.mesh.setColorAt(i, tint ? C.setRGB(...tint) : C.set(0xffffff));
      this.mesh.setVisibleAt(i, true);
    }
  }
  update(dt: number): void {
    for (let i = 0; i < this.list.length; i++) {
      const s = this.list[i];
      if (s.t <= 0) continue;
      s.t -= dt;
      if (s.t <= 0) { this.mesh.setVisibleAt(i, false); continue; }
      s.v.y -= 16 * dt;
      s.p.addScaledVector(s.v, dt);
      const down = s.p.y < 0.1;
      if (down) {
        s.p.y = 0.1; s.v.y = s.v.y < -1.5 ? -s.v.y * 0.35 : 0;
        const k = 1 - damp(4, dt); s.v.x *= k; s.v.z *= k; s.spin *= k;
      }
      s.q.premultiply(Q.setFromAxisAngle(s.axis, s.spin * dt));
      // nằm xuống: xoay mặt đang ngửa về phẳng
      if (down && s.spin < 3) { P.set(0, 1, 0).applyQuaternion(s.q); if (P.y < 0) P.negate(); s.q.premultiply(Q.identity().slerp(M_Q.setFromUnitVectors(P, UP), damp(8, dt))); }
      const out = Math.min(1, s.t / SINK);
      this.mesh.setMatrixAt(i, M.compose(P.set(s.p.x, s.p.y - (1 - out) * 0.35, s.p.z), s.q, S.setScalar(s.s * (0.5 + 0.5 * out))));
    }
  }
  dispose(): void { this.mesh.dispose(); this.mesh.removeFromParent(); }
}
const M_Q = new THREE.Quaternion();
