// Lưới nhỏ nhất cho nhà: chỉ mặt phẳng, màu đỉnh, nhãn. Hệ của three.js: y lên, mặt tiền +z, gốc ở giữa đáy, mét.
export type V3 = readonly [number, number, number];
const L = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const memo = new Map<number, V3>();
/** mã hex sang tuyến tính */
export const lin = (h: number): V3 => { let c = memo.get(h); if (!c) memo.set(h, (c = [L(((h >> 16) & 255) / 255), L(((h >> 8) & 255) / 255), L((h & 255) / 255)])); return c; };
export const mul = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** loại ghi ở `_TAG.w`: 0 thường, 5 đèn nháy của xe công vụ, 6 biển, đèn sáng về đêm. 1 tới 4, 8, 9 là của `render`. */
export const KIND = { plain: 0, beacon: 5, sign: 6 } as const;

/** Một mặt tường: `o` góc dưới trái nhìn từ ngoài, `u` hướng dọc tường, `n` hướng ra ngoài, `len` bề rộng. */
export interface Wall { o: V3; u: V3; n: V3; len: number; side: number }
export class Geo {
  p: number[] = []; n: number[] = []; c: number[] = []; tag: number[] = []; idx: number[] = [];
  get tris() { return this.idx.length / 3; }
  /** bốn góc ngược chiều kim đồng hồ nhìn từ ngoài; `lo` màu hai góc đầu, `hi` màu hai góc sau */
  quad(a: V3, b: V3, c: V3, d: V3, lo: V3, hi: V3 = lo, win = 0, kind = 0) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    const k = this.p.length / 3; for (const [q, col] of [[a, lo], [b, lo], [c, hi], [d, hi]] as const) { this.p.push(...q); this.n.push(x, y, z); this.c.push(...col); this.tag.push(win, 0, 0, kind); } this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a: V3, b: V3, c: V3, col: V3, kind = 0) { const k = this.p.length / 3; this.quad(a, b, c, c, col, col, 0, kind); this.p.length = (k + 3) * 3; this.n.length = (k + 3) * 3; this.c.length = (k + 3) * 3; this.tag.length = (k + 3) * 4; this.idx.length -= 3; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (let i = 0; i < 9; i++) this.n[k * 3 + i] = n[i % 3] / l; }
  /** hộp trong hệ của nhà; `f` chọn mặt: x X y Y z Z (thường = phía âm, hoa = phía dương) */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: V3, f = 'xXYzZ', kind = 0, win = 0) {
    const lo = mul(col, 0.9), top = mul(col, 1.05), P = (i: number, j: number, k: number): V3 => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    if (f.includes('Z')) this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), lo, col, win, kind); if (f.includes('z')) this.quad(P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), lo, col, win, kind);
    if (f.includes('X')) this.quad(P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), lo, col, win, kind); if (f.includes('x')) this.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), lo, col, win, kind);
    if (f.includes('Y')) this.quad(P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0), top, top, win, kind); if (f.includes('y')) this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), lo, lo, win, kind);
  }
  /** mảng phẳng trên tường, nhô ra `out` mét */
  rect(w: Wall, u0: number, u1: number, v0: number, v1: number, out: number, lo: V3, hi: V3 = lo, win = 0, kind = 0) { const q = (u: number, v: number): V3 => [w.o[0] + w.u[0] * u + w.n[0] * out, w.o[1] + v, w.o[2] + w.u[2] * u + w.n[2] * out]; this.quad(q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1), lo, hi, win, kind); }
  /** khối gắn lên tường, từ `o0` tới `o1` mét; `f`: f trước, t trên, b dưới, l trái, r phải, i mặt trong */
  slab(w: Wall, u0: number, u1: number, v0: number, v1: number, o0: number, o1: number, col: V3, f = 'ftlr', kind = 0) {
    const q = (u: number, v: number, o: number): V3 => [w.o[0] + w.u[0] * u + w.n[0] * o, w.o[1] + v, w.o[2] + w.u[2] * u + w.n[2] * o], lo = mul(col, 0.9), top = mul(col, 1.06);
    if (f.includes('f')) this.quad(q(u0, v0, o1), q(u1, v0, o1), q(u1, v1, o1), q(u0, v1, o1), lo, col, 0, kind); if (f.includes('t')) this.quad(q(u0, v1, o1), q(u1, v1, o1), q(u1, v1, o0), q(u0, v1, o0), top, top, 0, kind); if (f.includes('b')) this.quad(q(u0, v0, o0), q(u1, v0, o0), q(u1, v0, o1), q(u0, v0, o1), mul(col, 0.72), mul(col, 0.8));
    if (f.includes('l')) this.quad(q(u0, v0, o0), q(u0, v0, o1), q(u0, v1, o1), q(u0, v1, o0), lo, col, 0, kind); if (f.includes('r')) this.quad(q(u1, v0, o1), q(u1, v0, o0), q(u1, v1, o0), q(u1, v1, o1), lo, col, 0, kind); if (f.includes('i')) this.quad(q(u1, v0, o0), q(u0, v0, o0), q(u0, v1, o0), q(u1, v1, o0), mul(col, 0.7), mul(col, 0.8));
  }
  /** ống đứng `n` cạnh */
  tube(x: number, z: number, y0: number, y1: number, r0: number, r1: number, n: number, col: V3, cap = true, kind = 0) {
    const at = (i: number, r: number, y: number): V3 => { const a = (i / n) * Math.PI * 2; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) { if (r1 > 0.01) this.quad(at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1), mul(col, 0.88), col, 0, kind); else this.tri(at(i, r0, y0), at(i + 1, r0, y0), [x, y1, z], col, kind); if (cap && r1 > 0.01) this.tri([x, y1, z], at(i, r1, y1), at(i + 1, r1, y1), mul(col, 1.06), kind); }
  }
  /** bụi cây: khối tám mặt */
  bush(x: number, y: number, z: number, r: number, col: V3) { const e: V3[] = [[x + r, y, z], [x, y, z + r], [x - r, y, z], [x, y, z - r]]; for (let i = 0; i < 4; i++) { this.tri(e[(i + 1) % 4], e[i], [x, y + r * 0.9, z], mul(col, 1.1)); } for (let i = 0; i < 4; i++) this.tri(e[i], e[(i + 1) % 4], [x, y - r * 0.7, z], mul(col, 0.7)); }
}
export const walls = (w: number, d: number, y = 0): Wall[] => [
  { o: [-w / 2, y, d / 2], u: [1, 0, 0], n: [0, 0, 1], len: w, side: 0 }, { o: [w / 2, y, d / 2], u: [0, 0, -1], n: [1, 0, 0], len: d, side: 1 },
  { o: [w / 2, y, -d / 2], u: [-1, 0, 0], n: [0, 0, -1], len: w, side: 2 }, { o: [-w / 2, y, -d / 2], u: [0, 0, 1], n: [-1, 0, 0], len: d, side: 3 },
];
