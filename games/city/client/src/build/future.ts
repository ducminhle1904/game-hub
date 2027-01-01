// Nhà tương lai: khối tròn xếp tầng, vành kính, mái vòm, vườn treo. BẢN TẠM theo dáng của art/tools/bld.py.
import { blob, CIV, Geo, lin, mul, rng, traits, type Shape, type V3 } from './kit.ts';

const FH = 3.2, SHELL = [0xf4f4fa, 0xdcd2f2, 0xd5ecec, 0xf6e2dc].map(lin), ACC = [0xf29ac0, 0x35c8c0, 0x8a6be0, 0xffb45a, 0x6cb8f0, 0x9be07a].map(lin), GLASS = lin(0x3fb6c4), DEEP = lin(0x1f6f96), LEAF = [0x4fc09a, 0x7ad3a0, 0xf29ac0].map(lin);
/** vòng siêu elip: `p` = 2 tròn, to hơn thì vuông vức hơn */
const ring = (n: number, a: number, b: number, p: number, x = 0, z = 0) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t); return [x + a * Math.sign(s) * Math.abs(s) ** (2 / p), z + b * Math.sign(c) * Math.abs(c) ** (2 / p)] as const; });
type Ring = ReturnType<typeof ring>;
function band(g: Geo, A: Ring, y0: number, B: Ring, y1: number, lo: V3, hi: V3, win: ((z: number) => number) | null = null, kind = 0, every = 1): void { const n = A.length; for (let i = 0; i < n; i += every) { const j = (i + every) % n; g.quad([A[i][0], y0, A[i][1]], [A[j][0], y0, A[j][1]], [B[j][0], y1, B[j][1]], [B[i][0], y1, B[i][1]], lo, hi, win ? win((A[i][1] + A[j][1]) / 2) : 0, kind); } }
function cap(g: Geo, A: Ring, y: number, c: V3, kind = 0): void { const k = g.p.length / 3; for (const q of A) { g.p.push(q[0], y, q[1]); g.n.push(0, 1, 0); g.c.push(...c); g.tag.push(0, 0, 0, kind); } for (let i = 1; i + 1 < A.length; i++) g.idx.push(k, k + i, k + i + 1); }
export function build(s: Shape, floors: number, lod: number): Geo {
  const g = new Geo(), { w, d, seed, kind } = s, r = rng(seed), [form, shell, accent] = traits(seed), civ = CIV[kind], pub = ['hospital', 'school', 'police', 'fire', 'hall', 'worship', 'factory', 'market', 'depot', 'inn'].includes(kind), sh = SHELL[shell], acc = pub ? civ : ACC[accent], n = [20, 12, 8, 6, 6][lod], p = [2, 3.2, 2.4, 5, 2, 3][form], H = floors * FH, A = w / 2 - 0.4, B = d / 2 - 0.4;
  const taper = form === 1 ? 0.5 : form === 4 ? 0.3 : 0, low = pub && floors < 4, at = (f: number, k = 1) => { const t = 1 - taper * (f / Math.max(1, floors)), wob = form === 2 ? 0.07 * Math.sin(f * 1.3) : 0; return ring(n, A * (t + wob) * k, B * (t - wob) * k, low ? 3 : p); };
  if (lod > 2) { for (let k = 0, m = taper ? 2 : 1; k < m; k++) { const f0 = (floors * k) / m, f1 = (floors * (k + 1)) / m; band(g, at(f0), f0 * FH, at(f1), f1 * FH, mul(DEEP, 1.2), mul(GLASS, 0.95), lod === 3 ? (z) => 1 + 2 * Math.min(floors - 1, Math.floor(f0)) + (z < 0 ? 1 : 0) : null); } cap(g, at(floors, 1.06), H + 0.1, low ? civ : sh); if (low && lod === 3) blob(g, 0, H, 0, A * 0.55, 2.4, civ, 0); return g; }
  for (let f = 0; f < floors; f++) {
    const y = f * FH, R = at(f), T = at(f + 0.8), S = at(f, 1.09); band(g, R, y + 0.35, T, y + FH - 0.05, DEEP, GLASS, (z) => 1 + 2 * f + (z < 0 ? 1 : 0));
    if (lod < 2 || f % 2 === 0) { band(g, S, y - 0.02, S, y + 0.35, sh, sh); cap(g, S, y + 0.35, mul(sh, 1.02)); } if (!lod && f) band(g, S, y + 0.35, S, y + 0.44, acc, acc, null, 6); if (lod < 2 && f) { const q = lod ? 2 : 5; for (let i = 0; i < q; i++) { const t = S[Math.floor(r() * S.length)]; blob(g, t[0] * 0.98, y + 0.6, t[1] * 0.98, 0.42, 0.36, LEAF[Math.floor(r() * 3)]); } }
    if (!lod) for (let i = 0; i < n; i += 4) { const a = R[i], b = T[i], k = 0.06; g.quad([a[0] - k, y + 0.35, a[1]], [a[0] + k, y + 0.35, a[1]], [b[0] + k, y + FH, b[1]], [b[0] - k, y + FH, b[1]], sh); }
  }
  const top = at(floors, 1.12), o = at(floors, 0.5); band(g, top, H - 0.05, top, H + 0.3, sh, sh); cap(g, top, H + 0.3, low ? civ : sh);
  if (low) { const m = lod ? 2 : 4, R = Math.min(A, B) * 0.8; for (let i = 0; i < m; i++) { const a0 = (i / m) * 1.571, a1 = ((i + 1) / m) * 1.571; band(g, ring(n, R * Math.cos(a0), R * Math.cos(a0), 2), H + 0.3 + R * 0.7 * Math.sin(a0), ring(n, Math.max(0.02, R * Math.cos(a1)), Math.max(0.02, R * Math.cos(a1)), 2), H + 0.3 + R * 0.7 * Math.sin(a1), mul(civ, 0.95), mul(civ, 1.08)); } }
  else if (form % 2) { band(g, o, H + 0.3, at(floors, 0.36), H + 2.4, acc, acc); cap(g, at(floors, 0.4), H + 2.4, sh); if (lod < 2) for (let i = 0; i < 5; i++) blob(g, Math.sin(i * 1.26) * A * (1 - taper) * 0.8, H + 0.7, Math.cos(i * 1.26) * B * (1 - taper) * 0.8, 0.6, 0.5, LEAF[i % 3]); } else { g.tube(0, 0, H + 0.3, H + 1, A * (1 - taper) * 0.55, A * (1 - taper) * 0.4, n, acc); g.tube(0, 0, H + 1, H + 6, 0.8, 0.02, lod ? 5 : 10, sh); }
  if (pub) for (const [a, b, e, f] of [[-0.25, 0.25, 0, 1.8], [-0.9, 0.9, 0.65, 1.15]]) g.box(a, b, FH * 1.1 + e, FH * 1.1 + f, B * 1.05, B * 1.05 + 0.12, SHELL[0], 'Zz', 6);
  if (lod < 2) { g.box(-1, 1, 0.1, 2.6, B * 0.95, B + 0.12, acc, 'xXYZ'); g.box(-0.75, 0.75, 0.1, 2.35, B + 0.12, B + 0.15, GLASS, 'Z', 0, 1); }
  return g;
}
