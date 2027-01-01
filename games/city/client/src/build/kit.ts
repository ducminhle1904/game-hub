// Đồ nghề chung để dựng hình trong Worker: đóng gói lưới, tường có cửa sổ vẽ bằng shader, mái dốc, khối tròn, bậc thi công.
// `_TAG.w`: 0 thường, 1 vạch sơn, 2 đất, 3 đầu đèn đường, 4 vạch sang đường, 5 đèn báo, 6 biển sáng, 7 nhựa đường, 8 bê tông vỉa hè, 9 vạch sơn liền, 10 gạch quảng trường, 11 gạch vỉa hè, 12 nước, 13 lá, 15 gạch quảng trường nhỏ, 20 + k: tường tự vẽ cửa sổ, mỗi tầng k bit; 40 + k: vách kính có nan.
import { Geo, lin, mix, mul, walls, type V3, type Wall } from './geo.ts';

export { Geo, lin, mix, mul, walls, type V3, type Wall };
/** một món đã đóng gói, đúng định dạng của kho hình trên GPU */
export interface Packed { pos: Float32Array<ArrayBuffer>; nor: Int8Array<ArrayBuffer>; col: Uint16Array<ArrayBuffer>; tag: Uint8Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer>; /** x, y, z, bán kính */ ball: [number, number, number, number] }
/** toạ độ dọc tường tính bằng ô cửa, ghi vào kênh alpha của màu */ const BAY = new WeakMap<Geo, Map<number, number>>();
/** ghi toạ độ dọc (tường, vạch sơn) của một đỉnh */ export function uAt(g: Geo, i: number, u: number): void { let t = BAY.get(g); if (!t) BAY.set(g, (t = new Map())); t.set(i, u); }
/** chiều cao tầng theo thứ tự `style` ghi ở 4 bit cao của `_TAG.z`: hiện đại và gạch, trung cổ, tương lai */
export const FLOORS = [3.1, 2.8, 3.2];

/** `at`: x, z, góc quay của món trong thế giới; `house` ghi vào mọi đỉnh để đọc đèn, độ cao đang mọc, đang ẩn */
export function pack(g: Geo, at: [x: number, z: number, yaw: number] = [0, 0, 0], house = -1, style = 0): Packed {
  const n = g.p.length / 3, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), tag = new Uint8Array(n * 4), c = Math.cos(at[2]), s = Math.sin(at[2]), u = BAY.get(g), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
  const k = house >= 0 ? house : 0xfff;
  for (let i = 0; i < n; i++) {
    const x = g.p[i * 3], y = g.p[i * 3 + 1], z = g.p[i * 3 + 2], p = [c * x + s * z + at[0], y, c * z - s * x + at[1]], nx = g.n[i * 3], nz = g.n[i * 3 + 2]; pos.set(p, i * 3); for (let a = 0; a < 3; a++) { if (p[a] < lo[a]) lo[a] = p[a]; if (p[a] > hi[a]) hi[a] = p[a]; }
    nor[i * 4] = Math.round((c * nx + s * nz) * 127); nor[i * 4 + 1] = Math.round(g.n[i * 3 + 1] * 127); nor[i * 4 + 2] = Math.round((c * nz - s * nx) * 127);
    for (let a = 0; a < 3; a++) col[i * 4 + a] = Math.round(Math.min(1, Math.max(0, g.c[i * 3 + a])) * 65535); col[i * 4 + 3] = Math.round(((u?.get(i) ?? 64) / 64) * 65535);
    tag[i * 4] = g.tag[i * 4]; tag[i * 4 + 1] = k & 255; tag[i * 4 + 2] = (k >> 8) | (style << 4); tag[i * 4 + 3] = g.tag[i * 4 + 3];
  }
  const m = lo.map((v, a) => (v + hi[a]) / 2); return { pos, nor, col, tag, idx: Uint32Array.from(g.idx), ball: n ? [m[0], m[1], m[2], Math.hypot(hi[0] - m[0], hi[1] - m[1], hi[2] - m[2])] : [0, 0, 0, 0] };
}
/** chép `g` vào `to`, xoay và dời */
export function put(to: Geo, g: Geo, x: number, y: number, z: number, yaw = 0, k = 1): void {
  const b = to.p.length / 3, c = Math.cos(yaw), s = Math.sin(yaw), u = BAY.get(g); if (u) { let t = BAY.get(to); if (!t) BAY.set(to, (t = new Map())); for (const [i, v] of u) t.set(b + i, v); }
  for (let i = 0; i < g.p.length; i += 3) { const px = g.p[i] * k, pz = g.p[i + 2] * k, nx = g.n[i], nz = g.n[i + 2]; to.p.push(c * px + s * pz + x, g.p[i + 1] * k + y, c * pz - s * px + z); to.n.push(c * nx + s * nz, g.n[i + 1], c * nz - s * nx); }
  for (const v of g.c) to.c.push(v); for (const v of g.tag) to.tag.push(v); for (const v of g.idx) to.idx.push(v + b);
}
/** Mảng tường mà cửa sổ do shader vẽ: hai tam giác thay cho cả hàng cửa. `u0..u1` mét dọc tường, `bays` số ô cửa của cả bức; `base` bit của tầng trệt, `per` số bit mỗi tầng; `solid`: kính liền dải. */
export function glazed(g: Geo, w: Wall, u0: number, u1: number, v0: number, v1: number, lo: V3, hi: V3, bays: number, base: number, per: number, solid = false, out = 0): void {
  const i = g.p.length / 3; if (solid) bays = Math.max(2, Math.round(w.len / 1.55)); g.rect(w, u0, u1, v0, v1, out, lo, hi, 1 + base, (solid ? 40 : 20) + per); let t = BAY.get(g); if (!t) BAY.set(g, (t = new Map())); const a = (u0 / w.len) * bays, b = (u1 / w.len) * bays; t.set(i, a); t.set(i + 1, b); t.set(i + 2, b); t.set(i + 3, a);
}
/** bốn bức tường cửa sổ vẽ bằng shader, chia mảng đúng chỗ đổi căn: trái phải khi `n` = 2, phòng trước phòng sau ở hông */
export function glazedBox(g: Geo, w: number, d: number, y0: number, y1: number, lo: V3, hi: V3, step: number, n = 1, solid = false, front = true, out = 0): void {
  for (const F of walls(w, d)) {
    if (!front && F.side === 0) { g.rect(F, 0, F.len, y0, y1, 0, lo, hi); continue; } const bays = Math.max(2, Math.round(F.len / step)), per = 2 * n, cut = (a: number, b: number, base: number) => { if (b - a > 0.05) glazed(g, F, a, b, y0, y1, lo, hi, bays, base, per, solid, out); };
    if (F.side === 0) { if (n > 1) { cut(0, w / 2, 0); cut(w / 2, w, 2); } else cut(0, w, 0); } else if (F.side === 2) { if (n > 1) { cut(0, w / 2, 3); cut(w / 2, w, 1); } else cut(0, w, 1); }
    else { const s = n > 1 && F.side === 1 ? 2 : 0, back = Math.min(d, 3.6); if (F.side === 1) { cut(0, d - back, s); cut(d - back, d, s + 1); } else { cut(0, back, s + 1); cut(back, d, s); } }
  }
}
/** khối tròn 20 mặt, `sub` = 1 thì 80 mặt, pháp tuyến mượt */
const ICO = (() => { const t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => p.map((q) => q / Math.hypot(1, t))), f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const v1 = v.map((p) => [...p]), f1: number[][] = [], mid = new Map<string, number>(), at = (a: number, b: number) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!mid.has(k)) { const p = v[a].map((q, i) => (q + v[b][i]) / 2), l = Math.hypot(...p); mid.set(k, v1.length); v1.push(p.map((q) => q / l)); } return mid.get(k)!; }; for (const [a, b, c] of f) { const x = at(a, b), y = at(b, c), z = at(c, a); f1.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); } return [{ v, f }, { v: v1, f: f1 }]; })();
export function blob(g: Geo, x: number, y: number, z: number, rx: number, ry: number, col: V3, sub = 0, jag: ((i: number) => number) | null = null, kind = 0): void {
  const { v, f } = ICO[sub], b = g.p.length / 3; v.forEach((p, i) => { const j = jag ? jag(i) : 1, k = 0.82 + 0.22 * (p[1] * 0.5 + 0.5); g.p.push(x + p[0] * rx * j, y + p[1] * ry * j, z + p[2] * rx * j); g.n.push(p[0], p[1], p[2]); g.c.push(col[0] * k, col[1] * k, col[2] * k); g.tag.push(0, 0, 0, kind); }); for (const t of f) g.idx.push(b + t[0], b + t[1], b + t[2]);
}
/** Mái dốc hai bên. `axis` x: nóc chạy ngang mặt tiền. `over` mái đua. `steps`: số bậc ngói thấy được. Kèm tường hồi. */
export function gable(g: Geo, x0: number, x1: number, z0: number, z1: number, y: number, rise: number, roof: V3, wall: V3 | null, axis: 'x' | 'z' = 'x', over = 0.5, steps = 1, thick = 0.16, both = true): void {
  const P = (a: number, h: number, b: number): V3 => (axis === 'x' ? [b, h, a] : [a, h, b]), [a0, a1, b0, b1] = axis === 'x' ? [z0, z1, x0, x1] : [x0, x1, z0, z1], m = (a0 + a1) / 2, H = a1 - m, s = rise / H, q = (a: V3, b: V3, c: V3, d: V3, lo: V3, hi: V3 = lo) => (axis === 'x' ? g.quad(b, a, d, c, lo, hi) : g.quad(a, b, c, d, lo, hi));
  for (const k of [1, -1]) {
    if (!both && k < 0 && axis === 'x' && steps > 1) { /* lưng nhà: mái phẳng một mảng */ }
    const n = k > 0 || both ? steps : 1; for (let i = 0; i < n; i++) { const t0 = (H + over) * (1 - i / n), t1 = (H + over) * (1 - (i + 1) / n), lift = n > 1 ? 0.07 : 0, h0 = y + rise - s * t0 + thick, h1 = y + rise - s * t1 + thick + lift, c = mul(roof, 0.94 + 0.06 * ((i * 7) % 3)), A = P(m + k * t0, h0 + lift, b0 - over), B = P(m + k * t0, h0 + lift, b1 + over), C = P(m + k * t1, h1, b1 + over), D = P(m + k * t1, h1, b0 - over); if (k > 0) q(B, A, D, C, mul(c, 0.94), c); else q(A, B, C, D, mul(c, 0.94), c); if (n > 1 && i) { const A2 = P(m + k * t0, h0 - 0.05, b0 - over), B2 = P(m + k * t0, h0 - 0.05, b1 + over); if (k > 0) q(B2, A2, A, B, mul(roof, 0.6)); else q(A2, B2, B, A, mul(roof, 0.6)); } }
    // diềm mái
    const e = m + k * (H + over), h = y - s * over + thick; const A = P(e, h - thick, b0 - over), B = P(e, h - thick, b1 + over), C = P(e, h + (steps > 1 ? 0.07 : 0), b1 + over), D = P(e, h + (steps > 1 ? 0.07 : 0), b0 - over); if (k > 0) q(B, A, D, C, mul(roof, 0.66)); else q(A, B, C, D, mul(roof, 0.66));
    for (const [b, o] of [[b0 - over, -1], [b1 + over, 1]] as const) { const E = P(e, h - thick, b), F = P(e, h, b), T = P(m, y + rise + thick, b), S = P(m, y + rise, b), flip = (k > 0) !== (o > 0); if (flip) q(E, F, T, S, mul(roof, 0.72)); else q(S, T, F, E, mul(roof, 0.72)); }
  }
  if (wall) for (const [b, o] of [[b0, -1], [b1, 1]] as const) { const A = P(a0, y, b), B = P(a1, y, b), T = P(m, y + rise, b); if ((o > 0) === (axis === 'z')) g.tri(A, B, T, wall); else g.tri(B, A, T, wall); }
}
/** nắp mái phẳng có gờ */
export function parapet(g: Geo, w: number, d: number, y: number, h: number, deck: V3, wall: V3, cap: V3, lod: number): void {
  const P = (x: number, z: number, v: number): V3 => [x, v, z], x = w / 2, z = d / 2, c = 0.24, o = 0.1; if (lod > 2) { g.quad(P(-x, z, y + h), P(x, z, y + h), P(x, -z, y + h), P(-x, -z, y + h), deck); return; }
  g.quad(P(-x + c, z - c, y + 0.06), P(x - c, z - c, y + 0.06), P(x - c, -z + c, y + 0.06), P(-x + c, -z + c, y + 0.06), deck); const R = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  R.forEach(([a, b], i) => { const [e, f] = R[(i + 1) % 4], O = (p: number, q: number, v: number) => P(p * (x + o), q * (z + o), v), I = (p: number, q: number, v: number) => P(p * (x - c), q * (z - c), v); g.quad(O(a, b, y + h), O(e, f, y + h), I(e, f, y + h), I(a, b, y + h), mul(cap, 1.04)); if (lod < 2) { g.quad(O(a, b, y + h - 0.18), O(e, f, y + h - 0.18), O(e, f, y + h), O(a, b, y + h), mul(cap, 0.92), cap); g.quad(I(e, f, y + 0.06), I(a, b, y + 0.06), I(a, b, y + h), I(e, f, y + h), mul(wall, 0.72), mul(wall, 0.9)); } });
}
/** mái hiên sọc */
export function awning(g: Geo, F: Wall, u: number, w: number, v: number, col: V3, depth: number, lod: number, alt: V3 = lin(0xfbf8f0)): void {
  let n = lod > 1 ? 1 : Math.max(3, Math.round(w / (lod ? 1.1 : 0.62))); n += 1 - (n % 2); const at = (a: number, h: number, o: number): V3 => [F.o[0] + F.u[0] * a + F.n[0] * o, h, F.o[2] + F.u[2] * a + F.n[2] * o];
  for (let i = 0; i < n; i++) { const a = u - w / 2 + (w * i) / n, b = u - w / 2 + (w * (i + 1)) / n, c = i % 2 ? alt : col, dy = depth * 0.42; g.quad(at(a, v - dy, depth), at(b, v - dy, depth), at(b, v, 0.05), at(a, v, 0.05), c, mul(c, 1.05)); if (lod < 2) g.quad(at(a, v - dy - 0.32, depth), at(b, v - dy - 0.32, depth), at(b, v - dy, depth), at(a, v - dy, depth), mul(c, 0.86)); if (!lod) g.quad(at(b, v - dy, depth), at(a, v - dy, depth), at(a, v, 0.05), at(b, v, 0.05), mul(c, 0.55)); }
}
/** Thi công cho mọi loại nhà: móng, khung, giàn giáo, gạch vụn. Dựa theo `yard`, `frame`, `scaffold`, `rubble` trong house.ts của `art`. */
export function site(g: Geo, w: number, d: number, floors: number, fh: number, op: 'build' | 'raise' | 'convert' | 'raze', stage: number, done: number, lod: number, wall: V3, k: () => number): void {
  const PLANK = lin(0xa9845a), SLAB = lin(0xb9b6ae), DIRT = lin(0x9a7a56), pole = lin(0xe0a030), F = walls(w, d);
  const yard = () => { const x = w / 2 + 0.4, z = d / 2 + 0.4; g.box(-x, x, 0, 0.12, -z, z, DIRT, 'xXYzZ'); if (lod > 1) return; g.box(-x * 0.86, x * 0.86, 0.12, 0.34, -z * 0.82, z * 0.82, SLAB, 'xXYzZ'); for (let i = 0; i < 3; i++) g.box(-x + 0.4 + i * 1.3, -x + 1.4 + i * 1.3, 0.12, 0.7 + (i % 2) * 0.3, z - 1, z - 0.2, [lin(0xb4694a), PLANK, SLAB][i], 'xXYzZ'); g.tube(x * 0.55, z * 0.55, 0.12, 1.3, 1.3, 0, 5, DIRT); };
  const frame = (a: number, b: number) => { const x = w / 2, z = d / 2, nx = lod ? 2 : Math.max(3, Math.round(w / 4)), nz = lod ? 2 : 3; for (let f = a; f < b; f++) g.box(-x, x, (f + 1) * fh - 0.24, (f + 1) * fh, -z, z, SLAB, lod > 1 ? 'YZ' : 'xXYyzZ'); if (lod < 3) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (i && i < nx - 1 && j && j < nz - 1) continue; const px = -x + 0.25 + ((w - 0.5) * i) / (nx - 1), pz = -z + 0.25 + ((d - 0.5) * j) / (nz - 1); g.box(px - 0.18, px + 0.18, a * fh, b * fh - 0.24, pz - 0.18, pz + 0.18, mul(SLAB, 0.92), 'xXzZ'); } };
  const scaffold = (a: number, b: number) => { if (lod > 1) return; for (const q of F.filter((o) => o.side < 2 || !lod)) { const m = Math.max(2, Math.round(q.len / 4)); for (let i = 0; i <= m; i++) { const u = (q.len * i) / m; g.slab(q, u - 0.05, u + 0.05, a * fh, b * fh + 0.9, 1, 1.1, pole, lod ? 'f' : 'flr'); } for (let f = Math.max(1, a); f <= b; f++) g.slab(q, 0, q.len, f * fh - 0.1, f * fh, 0.35, 1.1, PLANK, 'ft'); } };
  if (op === 'raze') { if (stage === 0) scaffold(0, floors); if (stage === 1) scaffold(0, done); if (stage === 2) { yard(); for (let i = 0; i < (lod ? 4 : 16); i++) { const x = (k() - 0.5) * w * 0.8, z = (k() - 0.5) * d * 0.8, a = 0.6 + k() * 1.5, c = [wall, SLAB, lin(0xa9654c), DIRT][i % 4]; if (i % 3 === 2) g.box(x - a, x + a, 0.1, 0.35 + k() * 0.7, z - 0.25, z + 0.25, c, 'xXYzZ'); else g.tube(x, z, 0.1, 0.5 + k() * 1.3, a, a * (0.3 + k() * 0.5), 3 + (i % 3), c); } } return; }
  if (op === 'convert') { scaffold(0, Math.min(2, floors)); return; }
  if (!done) yard(); if (stage === 0 && !done) return; if (stage === 1) frame(done, floors); if (stage === 2) { for (const q of F) { g.rect(q, 0, q.len, done * fh, floors * fh, 0, mix(lin(0xb98a6c), SLAB, 0.3), mix(lin(0xb98a6c), SLAB, 0.45)); if (lod < 2) for (let f = done; f < floors; f++) for (let i = 0; i < 2; i++) g.rect(q, q.len * (0.18 + i * 0.4), q.len * (0.42 + i * 0.4), f * fh + 0.95, f * fh + 2.3, 0.02, lin(0x23262f)); } g.box(-w / 2, w / 2, floors * fh - 0.05, floors * fh, -d / 2, d / 2, SLAB, 'Y'); } scaffold(done, stage ? floors : done);
}
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** màu việc công, giống nhau mọi thời: bảng CIV của `art` */
/** bớt gắt: mái cả mảng một màu nên cùng một số hex trông tươi hơn hẳn trên tường */ const calm = (c: V3): V3 => { const l = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; return mix(c, [l * 1.15 + 0.03, l * 1.15 + 0.03, l * 1.15 + 0.03], 0.34); };
export const CIV: Record<string, V3> = Object.fromEntries(Object.entries({ hospital: 0x17a98f, school: 0xf5c32c, police: 0x2f62d6, fire: 0xdd3b2c, hall: 0x8757c7, worship: 0xf6c445, factory: 0xf08030, market: 0xe86a86, tavern: 0xa2467a, inn: 0xb768c9, depot: 0x6f7f92, eatery: 0xf0913f, shop: 0x3f9c8c, office: 0x5d86b5, workshop: 0xb0763f, home: 0x7a9c5a, flats: 0x7a9c5a, farm: 0x7a9c5a }).map(([k, h]) => [k, calm(lin(h))]));
/** bốn nét dáng nằm sẵn trong hạt giống, đúng thứ tự citygen/look.ts */
export const traits = (s: number) => [s % 6, Math.floor(s / 6) % 4, Math.floor(s / 24) % 6, Math.floor(s / 144) % 4] as const;
export interface Shape { kind: string; w: number; d: number; floors: number; seed: number; work: { op: 'build' | 'raise' | 'convert' | 'raze'; stage: 0 | 1 | 2; floors: number } | null; phase: number }
export const LIMIT = [1500, 600, 400, 60, 60];
