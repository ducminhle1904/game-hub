// Đồ bày trong bãi cỏ chung và công viên: đài kèn, sân chơi, hồ, tượng, ghế, bò. Chỉ có chỗ đặt, không hình, không màu.
// Một nguồn cho hai bên: lõi không cho ai đứng lên những món này, phần vẽ bày đúng các món này. Công thức và dãy số ngẫu nhiên lấy từ `common()` ở build/san.ts của `render`.
import { add, along, dist, inside, left, length, near, norm, rect, rng, sub } from '../citygen/geo.ts';
import { hash } from '../citygen/live.ts';
import type { CityMap, Vec } from '../citygen/types.ts';

export type Role = '' | 'bo' | 'ken' | 'tuong' | 'choi' | 'ao' | 'nang';
export interface Commons {
  /** từng khoảnh cỏ giữa các lối đi, rộng trước: có gì, tâm, hướng nhìn từ giữa khu, bán kính phần lát hay mặt nước */ beds: { role: Role; p: Vec; k: number; r: number; R: number; pond?: Vec[] }[];
  /** tên món, hạt, chỗ, xoay, cỡ */ items: [string, number, Vec, number, number][]; /** bò và cây rời */ things: [string, Vec, number, number][]; /** hàng rào: từ đâu tới đâu, hạt */ rails: [Vec, Vec, number][];
  /** chân các món, không ai đứng lên được */ solids: Vec[][]; /** mọi chỗ có thể có đèn lồng dọc lối; phần vẽ bỏ bớt cột nào quá gần đèn khác */ lamps: Vec[];
}
/** vòng lát giữa khu: tâm, bán kính */
export const roundOf = (m: CityMap, id: number): [Vec, number] => { const b = m.blocks[id]; return b.zone === 'plaza' ? [m.walkNodes[m.plaza].at, 7.5] : [b.poly.reduce((s, q) => add(s, q, 1 / b.poly.length), [0, 0] as Vec), 6]; };
const flat = (o: { at: Vec; yaw: number }, w: number, d: number, back = 0): Vec[] => { const u: Vec = [Math.cos(o.yaw), Math.sin(o.yaw)]; return rect(add(o.at, left(u), -back), u, w, d); };
/** phần đất bên trong vỉa hè của khu, góc bo tròn */
export const inner = (m: CityMap, id: number): Vec[] => {
  const S = m.blocks[id].sides.flatMap((s) => s.edge.map((e, i) => ({ e, p: s.pts[i] }))), n = S.length, d = S.map((s, i) => norm(sub(S[(i + 1) % n].p, s.p))), k = S.map((s) => m.edges[s.e].road / 2 + m.edges[s.e].walk);
  const I = S.map(({ p: q }, i): Vec => { const j = (i + n - 1) % n, a = d[j], b = d[i], na = left(a), nb = left(b), den = a[0] * b[1] - a[1] * b[0]; if (Math.abs(den) < 0.12) return add(q, norm(add(na, nb)), (k[i] + k[j]) / 2); const A = add(q, na, k[j]), B = add(q, nb, k[i]); return add(A, a, ((B[0] - A[0]) * b[1] - (B[1] - A[1]) * b[0]) / den); });
  return I.flatMap((q, i) => { const a = sub(I[(i + n - 1) % n], q), b = sub(I[(i + 1) % n], q), la = dist(a, [0, 0]), lb = dist(b, [0, 0]); if ((a[0] * b[0] + a[1] * b[1]) / (la * lb || 1) < -0.9) return [q]; const t = Math.min(1.2, la * 0.4, lb * 0.4), A = add(q, norm(a), t), B = add(q, norm(b), t), mid = (x: Vec, y: Vec, u: number) => add(x, sub(y, x), u); return [0, 0.5, 1].map((u) => mid(mid(A, q, u), mid(q, B, u), u)); });
};
export const commons = (m: CityMap, id: number): Commons => {
  const o: Commons = { beds: [], items: [], things: [], rails: [], solids: [], lamps: [] }, b = m.blocks[id]; if (!b.open || (b.zone !== 'plaza' && b.zone !== 'park')) return o;
  const ph = m.phase, green = b.zone === 'plaza', I = inner(m, id), edge = [...I, I[0]], [c, R0] = roundOf(m, id), r = rng(hash(m.seed, id, 75)), ray = (k: number): Vec => [Math.cos(k), Math.sin(k)];
  const W = b.lots.flatMap((l) => { const B = m.buildings[m.lots[l].building]; return m.lots[l].gone || !B || B.gone ? [] : [flat(B, B.w, B.d)]; }); for (const k of m.marks) if (k.block === id && !k.built) W.push(flat(k, k.w + 2 * k.pad, k.d + 2 * k.pad, k.pad));
  const box = (p: Vec, s: number): Vec[] => [[p[0] - s, p[1] - s], [p[0] + s, p[1] - s], [p[0] + s, p[1] + s], [p[0] - s, p[1] + s]], item = (name: string, seed: number, p: Vec, yaw: number, s: number, k = 1): void => { o.items.push([name, seed, p, yaw, k]); if (s) o.solids.push(box(p, s)); };
  const far = (w: CityMap['walks'][number]): [Vec, Vec] => { const a = w.path[0], z = w.path[w.path.length - 1]; return dist(a, c) > dist(z, c) ? [a, z] : [z, a]; }, paths = m.walks.filter((w) => w.block === id), A = paths.map((w) => { const e = far(w)[0]; return Math.atan2(e[1] - c[1], e[0] - c[0]); }).sort((a, e) => a - e);
  if (A.length < 2) { A.length = 0; for (let i = 0; i < 4; i++) A.push(i * 1.5708 + 0.8); }
  // giữa hai lối đi kề nhau là một khoảnh cỏ; lấy vòng tròn to nhất nằm gọn trong đó
  const beds = A.map((a, i) => { let e = A[(i + 1) % A.length]; if (e <= a) e += 6.28319; const w = e - a, k = (a + e) / 2; let best = 0, p = c; for (let q = R0 + 3; q < 60; q++) { const v = add(c, ray(k), q); if (!inside(v, I)) break; const g = Math.min(near(v, edge).d, q - R0, Math.sin(Math.min(1.57, w / 2)) * q - 1.8, ...W.map((x) => (inside(v, x) ? 0 : near(v, [...x, x[0]]).d))); if (g > best) { best = g; p = v; } } return { p, r: best, k }; }).filter((q) => q.r > 5).sort((a, e) => e.r - a.r);
  const look = (p: Vec) => Math.atan2(c[0] - p[0], -(c[1] - p[1])), seats = (q: { p: Vec; k: number }, d: number, n: number): void => { for (let i = 0; i < n; i++) { const u = ray(q.k + Math.PI + (i - (n - 1) / 2) * 0.75); item('ghe', 0, add(q.p, u, d), Math.atan2(-u[0], u[1]), 0.7); } }, free: typeof beds = [];
  beds.forEach((q, i) => {
    const role: Role = ph === 0 ? 'bo' : i === 0 ? (ph === 4 ? 'ao' : ph === 3 ? 'choi' : 'ken') : i === 1 ? (green ? 'tuong' : ph === 4 ? 'nang' : 'ken') : i === 2 && green ? (ph === 4 ? 'nang' : ph === 3 ? 'ken' : '') : '', bed: Commons['beds'][number] = { role, ...q, R: 0 }; o.beds.push(bed);
    if (role === 'ken') { bed.R = 5.6; item('ken', 0, q.p, look(q.p), 4.2); seats(q, 6.6, 3); }
    else if (role === 'tuong') { bed.R = 4.2; item('tuong', 0, q.p, look(q.p), 2); for (let k = 0; k < 4; k++) item('chau', k, add(q.p, ray(k * 1.5708 + 0.78), 3), 0.78, 0.8); seats(q, 5, 2); }
    else if (role === 'choi') { const R = (bed.R = Math.min(9.5, q.r - 0.6)); item('truot', 0, add(q.p, [R * 0.35, R * 0.2]), look(q.p) + 0.5, 2); item('du', 0, add(q.p, [-R * 0.45, R * 0.3]), look(q.p), 2); item('benh', 0, add(q.p, [0, -R * 0.5]), 0.9, 1.4); item('benh', 0, add(q.p, [2, -R * 0.62]), 1.3, 1.4); seats(q, R + 0.6, 4); item('bantiec', 0, add(q.p, ray(q.k + 1.2), R + 1.4), 0.4, 1.1); }
    else if (role === 'ao') { const R = (bed.R = Math.min(9, q.r - 1.4)), a = (bed.pond = Array.from({ length: 22 }, (_, k): Vec => { const t = (k / 22) * 6.28319; return add(q.p, ray(t), R * (0.82 + 0.16 * Math.sin(t * 2 + 1) + 0.06 * Math.sin(t * 5))); })); o.solids.push(a); a.forEach((p, k) => { if (k % 2 === 0 || r() < 0.4) item('say', k, add(q.p, sub(p, q.p), 1.02), r() * 6, 0, 0.8 + r() * 0.4); }); seats(q, R + 1.8, 3); }
    else if (role === 'nang') { bed.R = 6; for (let k = 0; k < 3; k++) item('nang', k, add(q.p, ray(k * 2.094), 3.2), k, 1.5); } else free.push(q);
  });
  if (ph === 0) {
    let n = 0; for (const q of free) for (let k = 0; k < (green ? 3 : 2); k++, n++) { const a = r() * 6.28, d = r() * q.r * 0.75, p = add(q.p, ray(a), d); o.things.push([`bo${n % 3 === 0 ? 1 : 0}`, p, r() * 6.28, 0.92 + r() * 0.14]); o.solids.push(box(p, 1.5)); }
    const q = free[free.length - 1]; if (q) { item('bom', 0, add(q.p, [2, 1]), 1, 0.9); item('rom', 0, add(q.p, [-1.5, -1]), 0, 1.6); }
    for (let i = 0; i < I.length; i++) { const a = I[i], e = I[(i + 1) % I.length], L = dist(a, e); if (L < 9) continue; const u = norm(sub(e, a)), v = left(u), inn = inside(add(add(a, u, L / 2), v), I) ? 1 : -1, p = (t: number) => add(add(a, u, t), v, inn * 1.1); for (let t = 1.5; t + 6 < L; t += 7.2) { const s = p(t), g = p(Math.min(L - 1, t + 7.2)); if (!paths.some((w) => near([(s[0] + g[0]) / 2, (s[1] + g[1]) / 2], w.path).d < 5)) o.rails.push([s, g, i * 31 + Math.round(t)]); } }
  } else for (const w of paths) { const a = w.path[0], z = w.path[w.path.length - 1], L = dist(a, z), u = norm(sub(z, a)), v = left(u); for (let t = 9; t < L - R0 - 3; t += 11) for (const s of [-1, 1]) if ((Math.floor(t / 11) + (s > 0 ? 1 : 0)) % 2) { const p = add(add(a, u, dist(a, c) > dist(z, c) ? t : L - t), v, s * 2.4); if (!o.solids.some((q) => inside(p, q))) item('ghe', 0, p, Math.atan2(-v[0] * s, v[1] * s), 0.8); } }
  paths.forEach((w, n) => { const L = length(w.path); for (let t = 9 + (n % 3) * 3, k = n; t < L - 7; t += 17, k++) { const u = norm(sub(along(w.path, Math.min(L, t + 0.5)), along(w.path, Math.max(0, t - 0.5)))); o.lamps.push(add(along(w.path, t), left(u), k % 2 ? 2.1 : -2.1)); } });
  return o;
};
