// Chép từ games/city-nha/client/src/build/mesh.ts của skyline: bộ gom tam giác cho cây, đồ phố.
// Bộ gom tam giác, và cách đóng gói 28 byte một đỉnh đúng dạng `Packed` mà kho hình của `render` nhận. Mét, y lên, x đông, z nam; nhà: mặt tiền +z, gốc giữa đáy.
export type V2 = readonly [number, number];
export type V3 = readonly [number, number, number];
const L = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), memo = new Map<number, V3>();
/** mã hex sang tuyến tính */
export const lin = (h: number): V3 => { let c = memo.get(h); if (!c) memo.set(h, (c = [L(((h >> 16) & 255) / 255), L(((h >> 8) & 255) / 255), L((h & 255) / 255)])); return c; };
export const mul = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** loại mặt, đọc ở paint.ts */
/** từ 60 trở lên để không đụng số loại sẵn có của `render` (kit.ts) */
export const K = { plain: 0, /** tường có cửa sổ vẽ bằng shader; toạ độ ngang tính bằng ô cửa */ wall: 61, roof: 63, glow: 64, beacon: 65, dash: 66, zebra: 67, tile: 68, grass: 69, road: 70, louvre: 71, metal: 72, /** tường ván có cửa sổ */ siding: 73, glass: 74, field: 75, /** ván ốp, ngói gỗ không có cửa sổ */ board: 76, sign: 77, /** ván sàn */ plank: 78, /** kính tiệm, thấy phòng bên trong; uv là mét, y cộng 10 lần số loại tiệm, cửa cộng thêm 100 */ pane: 79, /** gạch xây không có cửa sổ */ brick: 80, /** đá phiến, ngói: hàng lợp ngang */ shingle: 81, /** đá khối có cửa sổ */ stone: 82, /** vữa, bê tông, tấm ốp có cửa sổ */ smooth: 83 } as const;
/** các loại tường có cửa sổ: toạ độ ngang tính bằng ô cửa */ const WALLS: ReadonlySet<number> = new Set([K.wall, K.siding, K.stone, K.smooth, K.dash, K.zebra]);

export class Mesh {
  p: number[] = []; n: number[] = []; c: number[] = []; w: number[] = []; t: number[] = []; i: number[] = [];
  /** dòng số của toà nhà đang dựng (bảng ở paint.ts) */ row = 0;
  get tris() { return this.i.length / 3; }
  /** `flood`: đèn hắt ban đêm, 0..1 */
  vert(p: V3, n: V3, c: V3, u: number, v: number, kind: number, flood = 0): number {
    const k = this.p.length / 3; this.p.push(...p); this.n.push(...n); this.c.push(c[0], c[1], c[2], flood); this.w.push(u, v); this.t.push(this.row, kind); return k;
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

/** một món đã đóng gói, đúng định dạng kho hình trên GPU của `render` */
export interface Packed { pos: Float32Array<ArrayBuffer>; nor: Int8Array<ArrayBuffer>; /** màu; kênh thứ tư là toạ độ dọc tường, số ô cửa / 256. Biển ảnh và kính tiệm cất toạ độ ảnh vào rgb */ col: Uint16Array<ArrayBuffer>; /** dòng bảng mặt tiền, đèn hắt ban đêm, chừa trống, loại mặt */ tag: Uint8Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer>; /** x, y, z, bán kính */ ball: [number, number, number, number] }
/** một món trong kho chi tiết, đặt lên nhà: dời, xoay, kéo ngang, nhuộm */
export interface Place { s: Packed; x: number; y: number; z: number; yaw: number; sx: number; sy: number; tint: V3 | null }
const U16 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 65535 : Math.round(v * 65535));
/** Gộp mấy lưới vừa dựng với các món trong kho thành một hình. Chép mảng thay vì đẩy từng số nên nhà nhiều chi tiết vẫn nhanh */
export function pack(ms: readonly Mesh[], kit: readonly Place[] = []): Packed {
  let n = 0, q = 0; for (const m of ms) { n += m.p.length / 3; q += m.i.length; } for (const k of kit) { n += k.s.pos.length / 3; q += k.s.idx.length; }
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), tag = new Uint8Array(n * 4), idx = new Uint32Array(q); let v = 0, w = 0;
  for (const m of ms) {
    const k = m.p.length / 3; pos.set(m.p, v * 3);
    for (let i = 0; i < k; i++) {
      const j = (v + i) * 4, h = i * 3, c = i * 4, kind = m.t[i * 2 + 1], a = m.w[i * 2], b = m.w[i * 2 + 1]; nor[j] = m.n[h] * 127; nor[j + 1] = m.n[h + 1] * 127; nor[j + 2] = m.n[h + 2] * 127;
      if (kind === K.sign) { col[j] = U16(a); col[j + 1] = U16(b); col[j + 2] = col[j + 3] = 65535; } else if (kind === K.pane) { const y = b % 10; col[j] = U16((a + 8) / 16); col[j + 1] = U16(y / 10); col[j + 2] = U16(Math.round((b - y) / 10) / 32); col[j + 3] = 65535; }
      else { col[j] = U16(m.c[c]); col[j + 1] = U16(m.c[c + 1]); col[j + 2] = U16(m.c[c + 2]); col[j + 3] = WALLS.has(kind) ? U16(a / 256) : 0; }
      tag[j] = m.t[i * 2]; tag[j + 1] = Math.min(1, m.c[c + 3]) * 255; tag[j + 3] = kind;
    }
    for (let i = 0; i < m.i.length; i++) idx[w + i] = m.i[i] + v; v += k; w += m.i.length;
  }
  for (const o of kit) {
    const { s } = o, c = Math.cos(o.yaw), e = Math.sin(o.yaw), k = s.pos.length / 3, T = o.tint; col.set(s.col, v * 4); tag.set(s.tag, v * 4); nor.set(s.nor, v * 4);
    for (let i = 0, d = v * 3, g = v * 4; i < k; i++, d += 3, g += 4) {
      const x = s.pos[i * 3] * o.sx, z = s.pos[i * 3 + 2]; pos[d] = c * x + e * z + o.x; pos[d + 1] = s.pos[i * 3 + 1] * o.sy + o.y; pos[d + 2] = c * z - e * x + o.z;
      if (o.yaw) { const nx = s.nor[i * 4], nz = s.nor[i * 4 + 2]; nor[g] = c * nx + e * nz; nor[g + 2] = c * nz - e * nx; }
      if (T && tag[g + 3] !== K.sign && tag[g + 3] !== K.pane && tag[g + 3] !== K.glow) { col[g] = Math.min(65535, col[g] * T[0]); col[g + 1] = Math.min(65535, col[g + 1] * T[1]); col[g + 2] = Math.min(65535, col[g + 2] * T[2]); }
    }
    for (let i = 0; i < s.idx.length; i++) idx[w + i] = s.idx[i] + v; v += k; w += s.idx.length;
  }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return { pos, nor, col, tag, idx, ball: n ? [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2] : [0, 0, 0, 0] };
}
