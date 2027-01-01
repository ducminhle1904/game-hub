// Cây: ba loài lá rộng và một loài vân sam. Mỗi loài sáu bậc xa gần cho hè, sáu cho đông (cành trơ). Cao chừng 7 m.
// Kênh thứ tư của màu là nhãn cho shader: 0 vỏ cây, 0,5 cục lá (mép răng cưa bằng shader), 1 lá dựng bằng tam giác.
import { rng } from '@hub/core/math.ts';
import { Mesh, lin, mix, mul, type V3 } from './mesh.ts';
import { rod } from './street.ts';

const PHI = (1 + Math.sqrt(5)) / 2, ICO: V3[] = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]], FACE = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
/** cục lá méo: pháp tuyến nghiêng về phía tâm tán nên cả tán đọc thành một khối */
export function clump(g: Mesh, at: V3, r: V3, fine: boolean, col: V3, k: () => number, heart: V3, tag = 0): void {
  const L = Math.hypot(1, PHI), pts: V3[] = ICO.map((p) => [p[0] / L, p[1] / L, p[2] / L]), faces: number[][] = []; const mid = new Map<string, number>(), half = (a: number, b: number) => { const key = a < b ? `${a},${b}` : `${b},${a}`; let i = mid.get(key); if (i === undefined) { const p: V3 = [pts[a][0] + pts[b][0], pts[a][1] + pts[b][1], pts[a][2] + pts[b][2]], l = Math.hypot(...p); mid.set(key, (i = pts.push([p[0] / l, p[1] / l, p[2] / l]) - 1)); } return i; };
  for (const [a, b, c] of FACE) if (fine) { const x = half(a, b), y = half(b, c), z = half(c, a); faces.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); } else faces.push([a, b, c]);
  const id = pts.map((p) => { const j = 0.84 + k() * 0.3, q: V3 = [at[0] + p[0] * r[0] * j, at[1] + p[1] * r[1] * j, at[2] + p[2] * r[2] * j], n: V3 = [p[0] * 0.6 + (q[0] - heart[0]) * 0.25, p[1] * 0.6 + (q[1] - heart[1]) * 0.25, p[2] * 0.6 + (q[2] - heart[2]) * 0.25], l = Math.hypot(...n) || 1; return g.vert(q, [n[0] / l, n[1] / l, n[2] / l], mul(col, (0.72 + 0.34 * (p[1] * 0.5 + 0.5)) * (0.94 + k() * 0.12)), 0, 0, 0, tag); });
  for (const f of faces) g.i.push(id[f[0]], id[f[1]], id[f[2]]);
}
const BARK = lin(0x6d5a4a), unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** thân và cành; `deep` là số lần rẽ nhánh */
function limbs(g: Mesh, k: () => number, wide: number, tall: number, deep: number, sides: number): void {
  const fork = 2.5 * tall, c = BARK; rod(g, [0, 0, 0], [0.03, 0.35, 0], 0.27, 0.17, sides + 2, mul(c, 0.8)); rod(g, [0.03, 0.35, 0], [0.06, fork, 0.03], 0.17, 0.12, sides + 2, c); rod(g, [0.06, fork, 0.03], [0, 5.9 * tall, 0], 0.11, 0.02, sides, c);
  const grow = (a: V3, dir: V3, len: number, r: number, n: number) => { const b: V3 = [a[0] + dir[0] * len, a[1] + dir[1] * len, a[2] + dir[2] * len]; rod(g, a, b, r, r * 0.55, Math.max(3, sides - (deep - n)), mul(c, 0.9 + k() * 0.2)); if (n <= 0) return; for (let i = 0; i < 3; i++) { const t = 0.45 + i * 0.27, s: V3 = [a[0] + dir[0] * len * t, a[1] + dir[1] * len * t, a[2] + dir[2] * len * t]; grow(s, unit([dir[0] + (k() - 0.5) * 1.3, dir[1] * 0.75 + 0.35 + k() * 0.2, dir[2] + (k() - 0.5) * 1.3]), len * (0.62 - i * 0.06), r * 0.5, n - 1); } };
  for (let i = 0; i < 6; i++) { const a = i * 2.4 + k() * 0.5, y = fork + (i / 6) * 1.7 * tall, w = (1 - i * 0.09) * wide; grow([0.05, y, 0.02], unit([Math.cos(a) * w, 0.72 * tall, Math.sin(a) * w]), 1.75, 0.075, deep); }
}
interface Puff { at: V3; r: V3; tint: number }
/** các cụm của tán: ba tầng, xô lệch nên viền tán lồi lõm. `vase`: xoè ở trên như cây du */
function crown(k: () => number, wide: number, tall: number, vase: boolean): Puff[] {
  const out: Puff[] = []; for (const [n, y, R, e] of [[6, 3.35, vase ? 1.0 : 1.5, 0.86], [6, 4.5, vase ? 1.65 : 1.45, 1], [4, vase ? 5.35 : 5.75, vase ? 1.15 : 0.72, 0.94]]) { const a0 = k() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + ((i + (k() - 0.5) * 0.7) / n) * 6.2832, d = R * (0.74 + k() * 0.5) * wide, z = e * (0.74 + k() * 0.46); out.push({ at: [Math.cos(a) * d, (y + (k() - 0.5) * 0.75) * tall, Math.sin(a) * d], r: [z * wide, z * 0.76, z * wide], tint: 0.84 + k() * 0.3 + (y - 4.5) * 0.06 }); } } return out;
}
/** bụi nhỏ trong chậu: lõi sẫm và lá thoi quanh nó */
export function tuft(g: Mesh, at: V3, r: number, n: number, big: number, C: V3, k: () => number): void {
  clump(g, at, [r * 0.72, r * 0.72, r * 0.72], false, mul(C, 0.45), k, at); for (let i = 0; i < n; i++) { const y = k() * 1.7 - 0.7, a = k() * 6.2832, s = Math.sqrt(Math.max(0, 1 - y * y)), d: V3 = [Math.cos(a) * s, y, Math.sin(a) * s], e = r * (0.74 + k() * 0.4), q: V3 = [at[0] + d[0] * e, at[1] + d[1] * e, at[2] + d[2] * e], w = a + (k() - 0.5) * 1.6, L: V3 = [Math.cos(w) * big, big * (0.2 + k() * 0.7), Math.sin(w) * big], R: V3 = [-Math.sin(w) * big * 0.42, 0, Math.cos(w) * big * 0.42], c = mul(C, 0.7 + 0.35 * (y * 0.5 + 0.5) + k() * 0.3), v = (u: number, f: number) => g.vert([q[0] + L[0] * u + R[0] * f, q[1] + L[1] * u, q[2] + L[2] * u + R[2] * f], unit([d[0], d[1] + 0.35, d[2]]), c, 0, 0, 0), A = v(0, 0), B = v(0.5, 1), D = v(1.1, 0), E = v(0.5, -1); g.i.push(A, E, D, A, D, B, A, D, E, A, B, D); }
}
/** tán lá thật: lá thoi nhọn mọc quanh từng cụm, lõi sẫm bên trong để không nhìn xuyên */
function leaves(g: Mesh, k: () => number, C: V3, puffs: Puff[], wide: number, tall: number, N: number, big: number, cores: number, fat: number): void {
  const heart: V3 = [0, 4.5 * tall, 0]; clump(g, heart, [1.2 * wide, 1.35 * tall, 1.2 * wide], false, mul(C, 0.42), k, heart, 1); for (let q = 0; q < cores; q++) { const p = puffs[Math.floor((q * puffs.length) / cores)]; clump(g, p.at, [p.r[0] * fat, p.r[1] * fat, p.r[2] * fat], false, mul(C, (fat > 0.8 ? 0.72 : 0.5) * p.tint), k, heart, fat > 0.8 ? 0.5 : 1); }
  for (let i = 0; i < N; i++) {
    const p = puffs[i % puffs.length], th = k() * 6.2832, y = k() * 2 - 1, s = Math.sqrt(1 - y * y), d: V3 = [Math.cos(th) * s, y, Math.sin(th) * s], e = 0.74 + k() * 0.36, q: V3 = [p.at[0] + d[0] * p.r[0] * e, p.at[1] + d[1] * p.r[1] * e, p.at[2] + d[2] * p.r[2] * e], o = unit([(q[0] - heart[0]) / wide, (q[1] - heart[1]) / tall, (q[2] - heart[2]) / wide]), away = Math.hypot((q[0] - heart[0]) / wide, (q[1] - heart[1]) / tall, (q[2] - heart[2]) / wide); if (away < 1) continue;
    const n = unit([o[0] * 0.55 + d[0] * 0.5 + (k() - 0.5) * 0.9, o[1] * 0.55 + d[1] * 0.5 + 0.25 + (k() - 0.5) * 0.6, o[2] * 0.55 + d[2] * 0.5 + (k() - 0.5) * 0.9]), t0: V3 = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], t = unit([n[1] * t0[2] - n[2] * t0[1], n[2] * t0[0] - n[0] * t0[2], n[0] * t0[1] - n[1] * t0[0]]), b: V3 = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], w = k() * 6.2832, cs = Math.cos(w), sn = Math.sin(w), L: V3 = [t[0] * cs + b[0] * sn, t[1] * cs + b[1] * sn, t[2] * cs + b[2] * sn], R: V3 = [b[0] * cs - t[0] * sn, b[1] * cs - t[1] * sn, b[2] * cs - t[2] * sn], l = big * (0.75 + k() * 0.5), h = l * 0.58, m = unit([o[0] + n[0] * 0.35, o[1] + n[1] * 0.35, o[2] + n[2] * 0.35]), col = mul(mix(C, [C[0] * 1.25, C[1] * 1.08, C[2] * 0.7], k() * 0.6), p.tint * (0.78 + 0.3 * k()) * (0.72 + 0.34 * Math.min(1, Math.max(0, (away - 1) * 0.7)) + 0.16 * o[1]));
    const v = (u: number, f: number, sag: number) => g.vert([q[0] + L[0] * u + R[0] * f - n[0] * sag, q[1] + L[1] * u + R[1] * f - n[1] * sag, q[2] + L[2] * u + R[2] * f - n[2] * sag], m, col, 0, 0, 0, 1), A = v(-l, 0, 0.03), B = v(-l * 0.1, h, 0), D = v(l, 0, 0.05), E = v(-l * 0.1, -h, 0); g.i.push(A, E, D, A, D, B);
  }
}
/** vân sam: tầng cành xoè, mỗi cành một thoi rủ; `n` cành một tầng */
function spruce(g: Mesh, k: () => number, tiers: number, n: number): void {
  const C = lin(0x4f7560); rod(g, [0, 0, 0], [0, 7.4, 0], 0.17, 0.03, 5, mul(BARK, 0.85)); for (let t = 0; t < tiers; t++) { const u = t / (tiers - 1), R = 2.15 * (1 - u) ** 0.85 + 0.22, y = 0.95 + u * 6.35, drop = R * 0.34; for (let i = 0; i < n; i++) { const a = ((i + (t % 2) * 0.5) / n) * 6.2832 + (k() - 0.5) * 0.25, r = R * (0.86 + k() * 0.26), h = (Math.PI / n) * 1.25, col = mul(C, 0.72 + 0.4 * u + (k() - 0.5) * 0.2), at = (w: number, d: number, e: number): V3 => [Math.sin(a + w) * d, y + e, Math.cos(a + w) * d], nrm = (w: number, up: number) => unit([Math.sin(a + w), up, Math.cos(a + w)]); const p = g.vert(at(0, 0.05, 0.42), nrm(0, 1.6), mul(col, 0.62), 0, 0, 0, 1), q = g.vert(at(-h, r * 0.62, -drop * 0.55), nrm(-h * 2, 0.9), col, 0, 0, 0, 1), s = g.vert(at(0, r, -drop), nrm(0, 0.8), mul(col, 1.18), 0, 0, 0, 1), v = g.vert(at(h, r * 0.62, -drop * 0.55), nrm(h * 2, 0.9), col, 0, 0, 0, 1), mid = g.vert(at(0, r * 0.6, -drop * 0.3), nrm(0, 1.3), mul(col, 1.05), 0, 0, 0, 1); g.i.push(p, q, mid, q, s, mid, s, v, mid, v, p, mid); } }
}
export interface Tree { /** từ gần tới xa */ summer: Mesh[]; winter: Mesh[] }
export const SPRUCE = 3;
export function treeSet(): Tree[] {
  const list: Tree[] = [[0x7f9c62, 1.12, 1], [0x8fa566, 1.3, 0.96], [0x6f9064, 0.84, 1.22]].map(([hex, wide, tall], i) => {
    const C = lin(hex), puffs = crown(rng(40 + i * 7), wide, tall, i === 1), leafy = (N: number, big: number, deep: number, cores: number, fat: number) => { const g = new Mesh(), k = rng(150 + i); if (deep < 0) g.tube(0, 0, 0, 3.2 * tall, 0.2, 0.13, 4, BARK, false); else limbs(g, k, wide, tall, deep, deep ? 5 : 3); leaves(g, k, C, puffs, wide, tall, N, big, cores, fat); return g; };
    const far = new Mesh(), k = rng(80 + i), top = i === 1 ? 1.25 : 0.85; far.tube(0, 0, 0, 3, 0.2, 0.2, 3, BARK, false); clump(far, [0, 4 * tall, 0], [2.05 * wide * (i === 1 ? 0.9 : 1), 1.35 * tall, 2.05 * wide], false, mul(C, 0.9), k, [0, 4.4 * tall, 0], 0.5); clump(far, [0.3 * wide, 5.3 * tall, -0.2], [1.6 * wide * top, 1.25 * tall, 1.6 * wide * top], false, mul(C, 1.02), k, [0, 4.4 * tall, 0], 0.5);
    const dot = new Mesh(); clump(dot, [0, 4.4 * tall, 0], [2.15 * wide, 2.1 * tall, 2.15 * wide], false, mul(C, 0.97), rng(60 + i), [0, 4.2 * tall, 0], 0.5);
    const bare = (deep: number, sides: number) => { const g = new Mesh(); limbs(g, rng(220 + i), wide, tall, deep, sides); return g; }; return { summer: [leafy(6800, 0.13, 2, 16, 0.6), leafy(2500, 0.215, 1, 16, 0.62), leafy(820, 0.37, 0, 16, 0.7), leafy(170, 0.72, -1, 8, 0.95), far, dot], winter: [bare(3, 5), bare(2, 4), bare(1, 4), bare(1, 3), bare(0, 3), bare(0, 3)] };
  });
  const s = [[17, 15], [14, 12], [9, 9], [6, 7], [4, 5], [3, 4]].map(([t, n], i) => { const g = new Mesh(); spruce(g, rng(300 + i), t, n); return g; }); list.push({ summer: s, winter: s }); return list;
}
