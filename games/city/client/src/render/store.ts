// Kho hình: một `BatchedMesh`, một lệnh vẽ cho cả thành phố. Mỗi hình nằm trong một ngăn đã xin sẵn; thay một mảnh chỉ tải đúng ngăn đó lên GPU.
// Chỉ dùng API công khai của three: `addGeometry` xin ngăn, `setGeometryAt` thay ruột, `setVisibleAt` chọn hình, `onBeforeRender` và `onBeforeShadow` để lượt bóng vẽ bậc khác lượt chính.
import * as THREE from 'three';
import type { Packed } from '../build/kit.ts';

export interface Part { slot: Slot; tris: number }
interface Slot { geo: number; inst: number; v: number; i: number }
const EMPTY: Part = { slot: { geo: -1, inst: -1, v: 0, i: 0 }, tris: 0 }, /** chừa thêm để bản sau to hơn chút vẫn vừa ngăn cũ */ ROOM = 1.12, up = (n: number, k: number) => Math.ceil(n / k) * k;
type Before = THREE.BatchedMesh['onBeforeRender']; type Shadow = THREE.BatchedMesh['onBeforeShadow'];

export class Store extends THREE.BatchedMesh {
  /** hình của lượt chính, hình của lượt bóng */ show: Part[] = []; cast: Part[] = []; stats = { /** ngăn đã xin trên GPU */ bytes: 0, tris: 0, slots: 0, reused: 0, fails: 0 };
  private free: Slot[] = []; private all: Slot[] = []; private seen = new Uint8Array(0); private now = new Uint8Array(0); private leftV: number; private leftI: number;
  constructor(maxV: number, maxI: number, maxSlots: number, m: THREE.Material) {
    super(maxSlots, maxV, maxI, m); this.leftV = maxV; this.leftI = maxI; this.seen = new Uint8Array(maxSlots); this.now = new Uint8Array(maxSlots); this.sortObjects = this.frustumCulled = false; this.perObjectFrustumCulled = true;
  }
  /** chép một hình vào kho; null: hết chỗ */
  put(p: Packed): Part | null {
    const nv = p.pos.length / 3, ni = p.idx.length; if (!ni) return EMPTY;
    // ngăn trống vừa nhất, miễn không phí quá nửa
    const fit = (waste: number) => { let best = -1, w = waste; for (let k = 0; k < this.free.length; k++) { const s = this.free[k]; if (s.v < nv || s.i < ni) continue; const q = Math.max(s.v / nv, s.i / ni); if (q < w) { w = q; best = k; } } return best; };
    let k = fit(1.6), s: Slot | null = null; const v = up(nv * ROOM, 64), i = up(ni * ROOM, 192), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(p.col, 4, true)); g.setAttribute('_tag', new THREE.BufferAttribute(p.tag, 4)); g.setIndex(new THREE.BufferAttribute(p.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.ball[0], p.ball[1], p.ball[2]), p.ball[3]);
    if (k < 0 && v <= this.leftV && i <= this.leftI && this.all.length < this.seen.length) { const geo = this.addGeometry(g, v, i), inst = this.addInstance(geo); this.setVisibleAt(inst, false); this.leftV -= v; this.leftI -= i; s = { geo, inst, v, i }; this.all.push(s); this.stats.slots++; this.stats.bytes += v * 28 + i * 4; }
    else { if (k < 0) k = fit(1e9); if (k < 0) { this.stats.fails++; return null; } [s] = this.free.splice(k, 1); this.setGeometryAt(s.geo, g); this.stats.reused++; }
    return { slot: s, tris: ni / 3 };
  }
  drop(p: Part): void { if (p.slot.geo >= 0) this.free.push(p.slot); }
  private pick(list: readonly Part[]): number { const { now, seen } = this; let t = 0; now.fill(0); for (const p of list) if (p.slot.inst >= 0) { now[p.slot.inst] = 1; t += p.tris; } for (const s of this.all) if (now[s.inst] !== seen[s.inst]) { seen[s.inst] = now[s.inst]; this.setVisibleAt(s.inst, now[s.inst] === 1); } return t; }
  override onBeforeRender: Before = (...a) => { this.stats.tris = this.pick(this.show); THREE.BatchedMesh.prototype.onBeforeRender.apply(this, a); };
  override onBeforeShadow: Shadow = (...a) => { this.pick(this.cast); THREE.BatchedMesh.prototype.onBeforeShadow.apply(this, a); };
}
