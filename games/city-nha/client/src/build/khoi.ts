// Khối cơ bản của một ngôi nhà: gờ mái, mái bằng, mái dốc các kiểu, ống khói, bồn nước, đồ trên mái, thanh, quả tròn. Hệ của nhà: mặt tiền +z.
import { K, Mesh, lin, mul, rect, type V2, type V3 } from './mesh.ts';

export const mid = (p: readonly V2[]): V2 => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
/** nở đa giác lồi ra `o` mét theo pháp tuyến cạnh; góc vuông thì đúng cả hai phía */
export function grow(p: readonly V2[], o: number): V2[] {
  const n = p.length; return p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], N = (u: V2, v: V2): V2 => { const x = v[0] - u[0], z = v[1] - u[1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; }, e = N(a, q), f = N(q, b), k = 1 + e[0] * f[0] + e[1] * f[1], s = o / Math.max(0.4, k); return [q[0] + (e[0] + f[0]) * s, q[1] + (e[1] + f[1]) * s]; });
}
/** vành quanh đa giác từ y tới y + h, nhô `o`; có mặt dưới, `lid` thì có mặt trên */
export function band(g: Mesh, poly: readonly V2[], y: number, h: number, o: number, c: V3, lid = true, kind: number = K.plain): void {
  const out = grow(poly, o), n = poly.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = out[i], b = out[j], p = poly[i], q = poly[j]; g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], mul(c, 0.93), c, kind); g.quad([p[0], y, p[1]], [q[0], y, q[1]], [b[0], y, b[1]], [a[0], y, a[1]], mul(c, 0.6), mul(c, 0.7)); if (lid) g.quad([a[0], y + h, a[1]], [b[0], y + h, b[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]], mul(c, 1.06)); }
}
/** mái bằng có tường chắn cao `h`, dày `t` */
export function flat(g: Mesh, poly: readonly V2[], y: number, wall: V3, deck: V3, h = 0.7, cap: V3 = mul(wall, 1.12), kind: number = K.plain, t = 0.26): void {
  const n = poly.length, inn = grow(poly, -t); for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = poly[i], b = poly[j], p = inn[i], q = inn[j]; g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], wall, wall, kind); g.quad([a[0], y + h, a[1]], [b[0], y + h, b[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]], cap); g.quad([q[0], y + 0.05, q[1]], [p[0], y + 0.05, p[1]], [p[0], y + h, p[1]], [q[0], y + h, q[1]], mul(wall, 0.6), mul(wall, 0.8)); } g.deck(inn, y + 0.05, deck);
}
const EDGE: V3 = [0.75, 0.74, 0.7];
export interface Pitch { w: number; d: number; y: number; h: number; x?: number; z?: number; /** nóc chạy theo x (mặc định) hay z */ turn?: boolean; over?: number; roof: V3; wall: V3; /** loại mặt tường hồi */ skin?: number; trim?: V3; row?: number; /** hai bậc dốc kiểu Hà Lan */ gambrel?: boolean }
/** mái dốc hai bên, có diềm trắng và tường hồi */
export function gable(g: Mesh, o: Pitch): void {
  const m = new Mesh(), V = o.over ?? 0.4, W = o.w / 2 + V, D = o.d / 2, T = o.trim ?? EDGE, skin = o.skin ?? K.plain, prof: V2[] = o.gambrel ? [[D + V * 0.7, -V * 0.9], [D * 0.62, o.h * 0.68], [0, o.h]] : [[D + V, (-o.h / D) * V], [0, o.h]]; m.row = o.row ?? 0;
  for (const s of [1, -1]) for (let i = 0; i < prof.length - 1; i++) {
    const [z0, y0] = prof[i], [z1, y1] = prof[i + 1], a: V3 = [-s * W, o.y + y0, s * z0], b: V3 = [s * W, o.y + y0, s * z0], c: V3 = [s * W, o.y + y1, s * z1], d: V3 = [-s * W, o.y + y1, s * z1]; m.quad(a, b, c, d, mul(o.roof, 0.92), o.roof, K.shingle);
    if (!i) { m.quad([a[0], a[1] - 0.18, a[2]], [b[0], b[1] - 0.18, b[2]], b, a, T); m.quad([b[0], b[1] - 0.18, b[2]], [a[0], a[1] - 0.18, a[2]], [a[0], o.y - 0.1, s * D], [b[0], o.y - 0.1, s * D], mul(T, 0.7)); }
    for (const e of [1, -1]) { const u = (e * o.w) / 2, v = e * W, t = 0.06, A: V3 = [u, o.y + y0 - t, s * z0], B: V3 = [v, o.y + y0 - t, s * z0], C: V3 = [v, o.y + y1 - t, s * z1], E: V3 = [u, o.y + y1 - t, s * z1]; if (e * s > 0) m.quad(E, C, B, A, mul(T, 0.62), mul(T, 0.7)); else m.quad(C, E, A, B, mul(T, 0.62), mul(T, 0.7)); } // mặt dưới của phần mái đua: đứng dưới phố nhìn lên không thấy trời qua khe
    for (const e of [1, -1]) { const X = e * W, p: V3 = [X, o.y + y0, s * z0], q: V3 = [X, o.y + y1, s * z1], P: V3 = [X, p[1] - 0.2, p[2]], Q: V3 = [X, q[1] - 0.2, q[2]]; if (e * s > 0) m.quad(P, Q, q, p, T); else m.quad(Q, P, p, q, T); }
  }
  for (const e of [1, -1]) { const X = (e * o.w) / 2, L = prof.slice(1).map(([z, y]) => [z, y] as V2), pts: V2[] = [[D, 0], ...L, ...L.slice(0, -1).reverse().map(([z, y]) => [-z, y] as V2), [-D, 0]]; for (let i = 1; i < pts.length - 1; i++) { const A: V3 = [X, o.y, D], B: V3 = [X, o.y + pts[i + 1][1], pts[i + 1][0]], C: V3 = [X, o.y + pts[i][1] - (i < 2 && !o.gambrel ? 0 : 0), pts[i][0]]; if (e > 0) m.tri(A, B, C, o.wall, skin); else m.tri(A, C, B, o.wall, skin); } }
  m.into(g, o.x ?? 0, o.z ?? 0, o.turn ? Math.PI / 2 : 0);
}
/** mái bốn phía; nóc dài `ridge` theo x */
export function hip(g: Mesh, w: number, d: number, y: number, h: number, roof: V3, over = 0.45, ridge = Math.max(0, w - d), trim: V3 = EDGE, x = 0, z = 0): void {
  const W = w / 2 + over, D = d / 2 + over, e = y - (h / (d / 2)) * over * 0.6, R = ridge / 2, A: V3[] = [[x - W, e, z + D], [x + W, e, z + D], [x + W, e, z - D], [x - W, e, z - D]], L: V3 = [x - R, y + h, z], Q: V3 = [x + R, y + h, z], lo = mul(roof, 0.92);
  g.quad(A[0], A[1], Q, L, lo, roof, K.shingle); g.quad(A[2], A[3], L, Q, lo, roof, K.shingle); g.tri(A[1], A[2], Q, roof, K.shingle); g.tri(A[3], A[0], L, roof, K.shingle);
  A.forEach((a, i) => { const b = A[(i + 1) % 4]; g.quad([a[0], e - 0.2, a[2]], [b[0], e - 0.2, b[2]], b, a, trim); }); g.quad([x - W, e - 0.2, z - D], [x + W, e - 0.2, z - D], [x + W, e - 0.2, z + D], [x - W, e - 0.2, z + D], mul(trim, 0.6));
}
/** mái chắn bốn phía dốc đứng rồi bằng (mansard) từ y lên h; `front`: chỉ phía trước và sau dốc */
export function mansard(g: Mesh, w: number, d: number, y: number, h: number, roof: V3, deck: V3, party = false): void {
  const W = w / 2, D = d / 2, k = 0.75, P = rect(w, d), Q = P.map(([x, z]) => [party ? x : x - Math.sign(x) * k, z - Math.sign(z) * k] as V2); P.forEach((a, i) => { const j = (i + 1) % 4, b = P[j], p = Q[i], q = Q[j]; g.quad([a[0], y, a[1]], [b[0], y, b[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]], mul(roof, 0.9), roof, party && i % 2 ? K.brick : K.shingle); }); g.deck(Q, y + h, deck); void W; void D;
}
/** ống khói gạch có mũ */
export function chimney(g: Mesh, x: number, z: number, y0: number, y1: number, w = 0.7, d = 0.7, c: V3 = lin(0x8f5a48)): void { g.box(x - w / 2, x + w / 2, y0, y1, z - d / 2, z + d / 2, c, 'xXzZ', K.brick); g.box(x - w / 2 - 0.07, x + w / 2 + 0.07, y1, y1 + 0.16, z - d / 2 - 0.07, z + d / 2 + 0.07, lin(0xb9b0a2), 'xXYyzZ'); const n = Math.max(1, Math.round(w / 0.6)); for (let i = 0; i < n; i++) g.tube(x - w / 2 + (w * (i + 0.5)) / n, z, y1 + 0.16, y1 + 0.55, 0.13, 0.11, 7, lin(0xa4644a)); }
/** bồn nước gỗ trên bốn chân: dấu hiệu của mái nhà Mỹ cũ */
export function tank(g: Mesh, x: number, z: number, y: number, k = 1): void {
  const W = lin(0x9a7350), I = lin(0x4b4d55), r = 1.5 * k; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(x + a * r * 0.62 - 0.09, x + a * r * 0.62 + 0.09, y, y + 2.1 * k, z + b * r * 0.62 - 0.09, z + b * r * 0.62 + 0.09, I, 'xXzZ');
  g.box(x - r * 0.8, x + r * 0.8, y + 2 * k, y + 2.2 * k, z - r * 0.8, z + r * 0.8, I, 'xXyzZ'); g.tube(x, z, y + 2.2 * k, y + 5 * k, r, r * 0.95, 10, W, false); g.tube(x, z, y + 5 * k, y + 6.1 * k, r * 1.08, 0.02, 10, lin(0x6d5a4c), false);
}
/** máy lạnh trên mái */
export function unitAC(g: Mesh, x: number, z: number, y: number, s: number, i: number): void { g.box(x - s, x + s, y, y + 0.7 + s * 0.4, z - s * 0.7, z + s * 0.7, [lin(0xb9bcc0), lin(0x8d9299), lin(0xd4d2cb)][i % 3], 'xXYzZ', i % 2 ? K.louvre : K.plain); if (i % 2) g.tube(x, z, y + 0.7 + s * 0.4, y + 0.95 + s * 0.4, s * 0.5, s * 0.5, 9, lin(0x74797f)); }
export const beacon = (g: Mesh, x: number, y: number, z: number): void => g.box(x - 0.35, x + 0.35, y, y + 0.7, z - 0.35, z + 0.35, [0.5, 0.05, 0.04], 'xXYzZ', K.beacon);
export const pick = <T,>(k: () => number, a: readonly T[]): T => a[Math.floor(k() * a.length)];
