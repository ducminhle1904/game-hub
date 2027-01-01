// THÍ NGHIỆM, không giao: cùng giao diện với ../geo.ts nhưng mọi khối đều dựng bằng hàm của core. Để đo xem core/geometry.ts gánh được bộ dựng nhà không.
// Hộp, tấm gắn tường: core `box` + `place`. Ống: `cyl`. Bụi: `blob`. Mặt nghiêng, mảng tường: BufferGeometry + `paint`. Cuối cùng `merge`.
import * as THREE from 'three';
import { blob, box, cyl, merge, paint, place } from '@hub/core/render/geometry.ts';
import { rng } from '@hub/core/math.ts';
import { KIND, lin, mix, mul, walls, type V3, type Wall } from '../geo.ts';
export { KIND, lin, mix, mul, walls, type V3, type Wall };
const hex = (c: V3) => new THREE.Color(Math.min(1, c[0]), Math.min(1, c[1]), Math.min(1, c[2])).getHex(), mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], none = () => 0.5;
export class Geo {
  parts: { g: THREE.BufferGeometry; win: number; kind: number }[] = []; count = 0; private done: THREE.BufferGeometry | null = null;
  private add(g: THREE.BufferGeometry, win = 0, kind = 0) { this.parts.push({ g, win, kind }); this.count += g.attributes.position.count / 3; this.done = null; }
  get tris() { return this.count; }
  quad(a: V3, b: V3, c: V3, d: V3, lo: V3, hi: V3 = lo, win = 0, kind = 0) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); this.add(paint(g, hex(mid(lo, hi))), win, kind); }
  tri(a: V3, b: V3, c: V3, col: V3, kind = 0) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); this.add(paint(g, hex(col)), 0, kind); }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: V3, _f = 'xXYzZ', kind = 0, win = 0) { this.add(place(box(x1 - x0, y1 - y0, z1 - z0, hex(col), 0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), win, kind); }
  rect(w: Wall, u0: number, u1: number, v0: number, v1: number, out: number, lo: V3, hi: V3 = lo, win = 0, kind = 0) { const q = (u: number, v: number): V3 => [w.o[0] + w.u[0] * u + w.n[0] * out, w.o[1] + v, w.o[2] + w.u[2] * u + w.n[2] * out]; this.quad(q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1), lo, hi, win, kind); }
  slab(w: Wall, u0: number, u1: number, v0: number, v1: number, o0: number, o1: number, col: V3, _f = 'ftlr', kind = 0) { const u = (u0 + u1) / 2, o = (o0 + o1) / 2; this.add(place(box(u1 - u0, v1 - v0, Math.abs(o1 - o0), hex(col), 0), w.o[0] + w.u[0] * u + w.n[0] * o, w.o[1] + (v0 + v1) / 2, w.o[2] + w.u[2] * u + w.n[2] * o, Math.atan2(w.n[0], w.n[2])), 0, kind); }
  tube(x: number, z: number, y0: number, y1: number, r0: number, r1: number, n: number, col: V3, cap = true, kind = 0) { this.add(place(cyl(Math.max(0, r1), r0, y1 - y0, n, hex(col), 0, !cap), x, (y0 + y1) / 2, z), 0, kind); }
  bush(x: number, y: number, z: number, r: number, col: V3) { this.add(place(blob(r, 0, hex(col), none, 0, 0), x, y, z)); }
  /** gộp lại đúng như người gọi phải làm trước khi đưa lên GPU, kèm `_TAG` */
  finish(): THREE.BufferGeometry { if (this.done) return this.done; if (!this.parts.length) return (this.done = new THREE.BufferGeometry()); for (const p of this.parts) { const n = p.g.attributes.position.count, t = new Float32Array(n * 4); for (let i = 0; i < n; i++) { t[i * 4] = p.win; t[i * 4 + 3] = p.kind; } p.g.setAttribute('_TAG', new THREE.BufferAttribute(t, 4)); } return (this.done = merge(this.parts.map((p) => p.g))); }
  get p() { return Array.from(this.finish().attributes.position?.array ?? []); } get n() { return Array.from(this.finish().attributes.normal?.array ?? []); } get c() { return Array.from(this.finish().attributes.color?.array ?? []); } get tag() { return Array.from(this.finish().attributes._TAG?.array ?? []); } get idx() { return Array.from({ length: this.count * 3 }, (_, i) => i); }
}
export { rng };
