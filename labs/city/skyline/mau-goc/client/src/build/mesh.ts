// Bộ gom tam giác của thành phố. Mét, y lên, x đông, z nam. Mỗi đỉnh 32 byte: vị trí, pháp tuyến, màu, toạ độ tường, nhãn.
export type V2 = readonly [number, number];
export type V3 = readonly [number, number, number];
const L = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), memo = new Map<number, V3>();
/** mã hex sang tuyến tính */
export const lin = (h: number): V3 => { let c = memo.get(h); if (!c) memo.set(h, (c = [L(((h >> 16) & 255) / 255), L(((h >> 8) & 255) / 255), L((h & 255) / 255)])); return c; };
export const mul = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** loại mặt, đọc ở paint.ts */
export const K = { plain: 0, wall: 1, shop: 2, roof: 3, glow: 4, beacon: 5, dash: 6, zebra: 7, tile: 8, grass: 9, road: 10, louvre: 11, metal: 12, siding: 13, glass: 14, field: 15, /** tường kính lùi của tiệm: cửa, khung vẽ chỉ hiện khi ở xa */ shopIn: 16, sign: 17, /** ván cầu tàu */ plank: 18, /** kính tiệm, thấy phòng bên trong; uv là mét, y cộng 10 lần số loại tiệm, cửa cộng thêm 100 */ pane: 19 } as const;

export class Mesh {
  p: number[] = []; n: number[] = []; c: number[] = []; w: number[] = []; t: number[] = []; i: number[] = [];
  /** dòng số của toà nhà đang dựng (bảng ở paint.ts) */ row = 0;
  get tris() { return this.i.length / 3; }
  /** `flood`: đèn hắt ban đêm, 0..1 */
  vert(p: V3, n: V3, c: V3, u: number, v: number, kind: number, flood = 0): number {
    const k = this.p.length / 3; this.p.push(...p); this.n.push(...n); this.c.push(c[0], c[1], c[2], flood); this.w.push(u, v); this.t.push(this.row, kind, 0, 0); return k;
  }
  /** a b c d ngược chiều kim đồng hồ nhìn từ ngoài; `lo` màu a b, `hi` màu c d */
  quad(a: V3, b: V3, c: V3, d: V3, lo: V3, hi: V3 = lo, kind: number = K.plain, uv: readonly number[] = [0, 0, 1, 0, 1, 1, 0, 1], flood: V2 = [0, 0]): void {
    const u: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v: V3 = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = Math.hypot(x, y, z) || 1, n: V3 = [x / l, y / l, z / l];
    const k = this.vert(a, n, lo, uv[0], uv[1], kind, flood[0]); this.vert(b, n, lo, uv[2], uv[3], kind, flood[0]); this.vert(c, n, hi, uv[4], uv[5], kind, flood[1]); this.vert(d, n, hi, uv[6], uv[7], kind, flood[1]); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(a: V3, b: V3, c: V3, col: V3, kind: number = K.plain, flood = 0): void {
    const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = Math.hypot(x, y, z) || 1, n: V3 = [x / l, y / l, z / l];
    const k = this.vert(a, n, col, 0, 0, kind, flood); this.vert(b, n, col, 1, 0, kind, flood); this.vert(c, n, col, 0, 1, kind, flood); this.i.push(k, k + 1, k + 2);
  }
  /** `f` chọn mặt: x X y Y z Z (thường = phía âm, hoa = phía dương) */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: V3, f = 'xXYzZ', kind: number = K.plain, flood: V2 = [0, 0]): void {
    const lo = mul(col, 0.9), q = (i: number, j: number, k: number): V3 => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    if (f.includes('Z')) this.quad(q(0, 0, 1), q(1, 0, 1), q(1, 1, 1), q(0, 1, 1), lo, col, kind, undefined, flood);
    if (f.includes('z')) this.quad(q(1, 0, 0), q(0, 0, 0), q(0, 1, 0), q(1, 1, 0), lo, col, kind, undefined, flood);
    if (f.includes('X')) this.quad(q(1, 0, 1), q(1, 0, 0), q(1, 1, 0), q(1, 1, 1), lo, col, kind, undefined, flood);
    if (f.includes('x')) this.quad(q(0, 0, 0), q(0, 0, 1), q(0, 1, 1), q(0, 1, 0), lo, col, kind, undefined, flood);
    if (f.includes('Y')) this.quad(q(0, 1, 1), q(1, 1, 1), q(1, 1, 0), q(0, 1, 0), mul(col, 1.05), mul(col, 1.05), kind, undefined, [flood[1], flood[1]]);
    if (f.includes('y')) this.quad(q(0, 0, 0), q(1, 0, 0), q(1, 0, 1), q(0, 0, 1), mul(col, 0.7), mul(col, 0.7), kind);
  }
  /** ống đứng hay hình nón, thành mượt */
  tube(x: number, z: number, y0: number, y1: number, r0: number, r1: number, n: number, col: V3, cap = true, kind: number = K.plain, flood: V2 = [0, 0]): void {
    const s = Math.atan2(r0 - r1, y1 - y0), k = this.p.length / 3, ny = Math.sin(s), nr = Math.cos(s);
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, X = Math.sin(a), Z = Math.cos(a), m: V3 = [X * nr, ny, Z * nr]; this.vert([x + X * r0, y0, z + Z * r0], m, mul(col, 0.9), i, 0, kind, flood[0]); this.vert([x + X * r1, y1, z + Z * r1], m, col, i, 1, kind, flood[1]); }
    for (let i = 0; i < n; i++) { const a = k + i * 2; this.i.push(a, a + 2, a + 3); if (r1 > 0.001) this.i.push(a, a + 3, a + 1); }
    if (cap && r1 > 0.01) { const t = this.vert([x, y1, z], [0, 1, 0], mul(col, 1.05), 0, 0, kind); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; this.vert([x + Math.sin(a) * r1, y1, z + Math.cos(a) * r1], [0, 1, 0], mul(col, 1.05), 0, 0, kind); } for (let i = 0; i < n; i++) this.i.push(t, t + 1 + i, t + 2 + i); }
  }
  /** đa giác phẳng ngửa lên, quạt từ tâm nên hình khuyết góc cũng được; điểm đi theo thứ tự của `rect` */
  deck(poly: readonly V2[], y: number | ((p: V2) => number), col: V3, kind: number = K.roof): void {
    const at = (p: V2) => (typeof y === 'number' ? y : y(p)), m: V2 = [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length], n = poly.length;
    const k = this.vert([m[0], at(m), m[1]], [0, 1, 0], col, m[0], m[1], kind); poly.forEach((p) => this.vert([p[0], at(p), p[1]], [0, 1, 0], col, p[0], p[1], kind)); for (let i = 0; i < n; i++) this.i.push(k, k + 1 + i, k + 1 + ((i + 1) % n));
  }
  /** chép vào `to`, xoay quanh trục đứng rồi dời */
  into(to: Mesh, x: number, z: number, yaw = 0, y = 0): void {
    const b = to.p.length / 3, c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < this.p.length; i += 3) { to.p.push(c * this.p[i] + s * this.p[i + 2] + x, this.p[i + 1] + y, c * this.p[i + 2] - s * this.p[i] + z); to.n.push(c * this.n[i] + s * this.n[i + 2], this.n[i + 1], c * this.n[i + 2] - s * this.n[i]); }
    for (const v of this.c) to.c.push(v); for (const v of this.w) to.w.push(v); for (const v of this.t) to.t.push(v); for (const v of this.i) to.i.push(v + b);
  }
}
/** chữ nhật theo thứ tự nam đông bắc tây: cạnh thứ nhất là mặt tiền +z */
export const rect = (w: number, d: number, x = 0, z = 0): V2[] => [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]];
/** chữ nhật vát góc `c`; `n` > 1 thì góc tròn n đoạn */
export function cut(w: number, d: number, c: number, n = 1, x = 0, z = 0): V2[] {
  const out: V2[] = [], O: [number, number, number][] = [[1, 1, 0], [1, -1, 1], [-1, -1, 2], [-1, 1, 3]];
  for (const [sx, sz, q] of O) for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2; out.push([x + sx * (w / 2 - c) + Math.sin(a) * c, z + sz * (d / 2 - c) + Math.cos(a) * c]); }
  return out;
}
/** hình chữ thập: bốn góc khuyết vuông cạnh `c`, dáng art deco */
export const notch = (w: number, d: number, c: number): V2[] => { const x = w / 2, z = d / 2; return [[-x + c, z], [x - c, z], [x - c, z - c], [x, z - c], [x, -z + c], [x - c, -z + c], [x - c, -z], [-x + c, -z], [-x + c, -z + c], [-x, -z + c], [-x, z - c], [-x + c, z - c]]; };
