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
  /** dòng số của toà nhà đang dựng (bảng ở paint.ts) */ row = 0; /** quãng đỉnh cần `chia` biết trước: 1 gắn liền với tường (cửa sổ cong), 2 cánh cửa ra phố */ dau: [from: number, to: number, ma: 1 | 2][] = []; danh(from: number, ma: 1 | 2): void { this.dau.push([from, this.p.length / 3, ma]); }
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
    if (cap && r1 > 0.01) { const t = this.vert([x, y1, z], [0, 1, 0], mul(col, 1.05), 0, 0, kind, flood[1]); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; this.vert([x + Math.sin(a) * r1, y1, z + Math.cos(a) * r1], [0, 1, 0], mul(col, 1.05), 0, 0, kind, flood[1]); } for (let i = 0; i < n; i++) this.i.push(t, t + 1 + i, t + 2 + i); }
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
export interface Packed { pos: Float32Array<ArrayBuffer>; nor: Int8Array<ArrayBuffer>; /** màu; kênh thứ tư là toạ độ dọc tường, số ô cửa / 256. Biển ảnh và kính tiệm cất toạ độ ảnh vào rgb */ col: Uint16Array<ArrayBuffer>; /** dòng bảng mặt tiền; đèn hắt ban đêm (4 bit trên) và bức tường chứa mảnh (4 bit dưới, xem `chia`); đáy của mảnh; loại mặt */ tag: Uint8Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer>; /** x, y, z, bán kính */ ball: [number, number, number, number] }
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
      tag[j] = m.t[i * 2]; tag[j + 1] = Math.round(Math.min(1, m.c[c + 3]) * 15) << 4; tag[j + 3] = kind;
    }
    for (const [a, b, ma] of m.dau) for (let i = a; i < b; i++) tag[(v + i) * 4 + 2] = ma;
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
/** nấc 5 cm chứa độ cao y; shader (`CUT` ở paint.ts) tính đúng phép này nên mọi đỉnh của một mảnh suy ra cùng một đáy, không đỉnh nào lạc khỏi mảnh */ export const NAC = (y: number, k = 20): number => Math.floor(Math.fround(y) * k + 0.513);
let goc = new Int32Array(0), day = new Float32Array(0), dinh = new Float32Array(0), ben = new Uint8Array(0), ngoai = new Float32Array(0), xa = new Float32Array(0);
/** Cho mỗi đỉnh biết đáy của mảnh rời chứa nó (`tag.z` = 1 + số khoảng 5 cm từ đáy lên, 0 là chưa chia, hoặc mảnh cao quá 12,6 m: loại này luôn hạ theo chỗ cắt, mặt đứng của nó dẹt thành nét nên không thấy) và mảnh nằm trên tường nào (bit 0 trước, 1 phải, 2 sau, 3 trái; đủ bốn bit là mảnh phải biến mất khi mở mái; 5, tức vừa trước vừa sau, là đồ thấp đứng trên đất hẳn ngoài tường như chậu cây, không bao giờ cắt; 11 là cánh cửa ra phố, mở tầng trệt nhìn từ phía trước thì biến mất để lộ lối vào; 10, vừa trái vừa phải, là mảnh giữa nhà cao quá 12,6 m như chóp tháp, tính theo nấc 50 cm). `rong`: vỏ phòng lúc mở mái có tường riêng, thân chỉ giữ bệ và bậc thềm. Mở mái dựa vào đây để cả mảnh cùng hạ hay cùng biến mất, không kéo lệch đỉnh nào. */
export function chia(p: Packed, w: number, d: number, rim = 0.6, rong = false): Packed {
  const { pos, nor, tag, idx } = p, n = pos.length / 3, W = w / 2 - rim, D = d / 2 - rim; if (goc.length < n) { goc = new Int32Array(n * 2); day = new Float32Array(n * 2); dinh = new Float32Array(n * 2); ben = new Uint8Array(n * 2); ngoai = new Float32Array(n * 2); xa = new Float32Array(n * 2); }
  const top = (i: number) => { while (goc[i] !== i) i = goc[i] = goc[goc[i]]; return i; }; for (let i = 0; i < n; i++) { goc[i] = i; day[i] = 1e9; dinh[i] = -1e9; ben[i] = 15; ngoai[i] = 1e9; xa[i] = -1e9; }
  for (let i = 0; i < idx.length; i += 3) { const a = top(idx[i]), b = top(idx[i + 1]), c = top(idx[i + 2]), m = Math.min(a, b, c); goc[a] = goc[b] = goc[c] = m; }
  const cao = new Set<number>(), gan = new Set<number>(), canh = new Set<number>(); for (let i = 0; i < n; i++) { const t = top(i), ma = tag[i * 4 + 2]; if (ma === 1) gan.add(t); else if (ma === 2) canh.add(t); const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (y < day[t]) day[t] = y; if (y > dinh[t]) dinh[t] = y; const o = Math.max(Math.abs(x) - w / 2, Math.abs(z) - d / 2); if (o < ngoai[t]) ngoai[t] = o; if (o > xa[t]) xa[t] = o; if (rong && y > 0.9) cao.add(t); ben[t] &= (z > D ? 1 : 0) | (x > W ? 2 : 0) | (z < -D ? 4 : 0) | (x < -W ? 8 : 0); }
  // đồ ngoài tường chỉ được giữ khi đứng trên đất, hay chồng lên món đã được giữ; nan, biển, đèn treo lưng chừng thì cắt theo tường
  const tren: number[] = []; for (let i = 0; i < n; i++) if (goc[i] === i && ngoai[i] > 0.005 && xa[i] > 0.28 && dinh[i] < 2 && !gan.has(i) && !canh.has(i) && !cao.has(i)) tren.push(i);
  const giu = new Set<number>(); if (tren.length) { const o = new Map(tren.map((t) => [t, [1e9, -1e9, 1e9, -1e9]])); for (let i = 0; i < n; i++) { const q = o.get(top(i)); if (q) { const x = pos[i * 3], z = pos[i * 3 + 2]; q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); q[2] = Math.min(q[2], z); q[3] = Math.max(q[3], z); } } tren.sort((a, b) => day[a] - day[b]); for (const t of tren) { const a = o.get(t)!; if (day[t] < 0.3) { giu.add(t); continue; } for (const u of giu) { const b = o.get(u)!; if (dinh[u] > day[t] - 0.08 && a[0] < b[1] + 0.03 && a[1] > b[0] - 0.03 && a[2] < b[3] + 0.03 && a[3] > b[2] - 0.03) { giu.add(t); break; } } } }
  for (let i = 0; i < n; i++) { const t = top(i), j = i * 4; tag[j + 1] = (tag[j + 1] & 240) | (cao.has(t) ? 15 : canh.has(t) ? 11 : giu.has(t) ? 5 : ben[t]); const cao_ = NAC(dinh[t]) - NAC(day[t]); if (cao_ < 254) tag[j + 2] = 1 + NAC(pos[i * 3 + 1]) - NAC(day[t]); else if ((tag[j + 1] & 15) === 0 && dinh[t] - day[t] < 120) { tag[j + 1] |= 10; tag[j + 2] = 1 + NAC(pos[i * 3 + 1], 2) - NAC(day[t], 2); } else tag[j + 2] = 0; }
  // tấm ngang phủ gần hết nền (mặt bệ móng, mái bằng): mở mái mà để lại là che mất sàn và chân người; công trình có phòng thì cả bệ tháp chuông ở một góc, và cả mặt úp vì nó đổ bóng xuống sàn
  const lon = rong ? 0.22 : 0.7;
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; if ((rong ? Math.abs(nor[a * 4 + 1]) : nor[a * 4 + 1]) < 110) continue; const X = [pos[a * 3], pos[b * 3], pos[c * 3]], Z = [pos[a * 3 + 2], pos[b * 3 + 2], pos[c * 3 + 2]]; if (Math.max(...X) - Math.min(...X) > w * lon && Math.max(...Z) - Math.min(...Z) > d * lon) for (const v of [a, b, c]) tag[v * 4 + 1] |= 15; }
  if (rong) { // mảnh thấp nằm lọt trong lòng nhà (hông bệ tháp, hông móng thụt vào) thì ẩn cả mảnh
    const o = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const t = top(i), x = pos[i * 3], z = pos[i * 3 + 2], q = o.get(t); if (!q) o.set(t, [x, x, z, z]); else { q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); q[2] = Math.min(q[2], z); q[3] = Math.max(q[3], z); } }
    for (let i = 0; i < n; i++) { const t = top(i), q = o.get(t)!; if (dinh[t] < 1.5 && Math.abs(q[0] + q[1]) < w - 1 && Math.abs(q[2] + q[3]) < d - 1 && (q[1] - q[0] < w * 0.7 || q[3] - q[2] < d * 0.7)) tag[i * 4 + 1] |= 15; } }
  return p;
}
