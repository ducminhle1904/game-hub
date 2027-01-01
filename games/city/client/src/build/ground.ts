// Mặt đất của một mảnh: lòng đường, vỉa hè có gờ, nền khu, vạch sơn. Toạ độ thế giới của three.js (x, y lên, z = -y của bản đồ).
// Lòng đường trải rộng xuống dưới vỉa hè, vỉa hè đè lên trên: khỏi phải cắt đa giác ở ngã rẽ.
import { add, dot, left, length, mix, near, norm, offset, sub, trim } from '../map/geo.ts';
import type { Block, CityMap, Edge, Vec } from '../map/types.ts';
import { blob, Geo, lin, mul, rng, uAt, type V3 } from './kit.ts';

export const CURB = 0.14;
/** 0 trung cổ, 1 từ hơi nước trở đi, 2 tương lai */
const PAL = [
  { land: 0x9db552, hill: 0x8aa648, yard: 0xb3a568, core: 0xc2a878, road: 0xb39a78, walk: 0xcdbb98, plaza: 0xc7b592, kerb: 0x9c8d76, water: 0x3f9fb8, quay: 0xa99e8c, park: 0x86ad4c, industry: 0xb0a07c, graveyard: 0x86a058 },
  { land: 0x8ea864, hill: 0x7c9c5c, yard: 0x8fb067, core: 0xbdb8ac, road: 0x726e6b, walk: 0xc3beb3, plaza: 0xd8d0be, kerb: 0xd6d4cd, water: 0x2f7fa8, quay: 0xb3ad9f, park: 0x7ea65a, industry: 0xb2afa4, graveyard: 0x86a566 },
  { land: 0x84cba6, hill: 0x74bf9b, yard: 0x93d6b2, core: 0xc9e2d6, road: 0x8f97b4, walk: 0xeeeef6, plaza: 0xf3eefc, kerb: 0xcfd4ea, water: 0x35bdd0, quay: 0xe6e8f4, park: 0x72cb9b, industry: 0xcfd2e2, graveyard: 0x86cdb0 },
].map((p) => Object.fromEntries(Object.entries(p).map(([k, h]) => [k, lin(h)])) as Record<string, V3>);
/** vạch sơn kiểu Mỹ: vàng giữa hai chiều, trắng cho vạch dừng và vạch sang đường; nắp cống gang, miếng vá quanh nắp. Màu đường, vạch, vỉa hè trùng với bản phố `skyline` */
const YELLOW = lin(0xe8c25a), WHITE = lin(0xeceae2), IRON = lin(0x55524f), PATCH = lin(0x625f5c);
/** màu của ruộng: lúa chín, mạ, rau, đất cày, hoa cải */ const CROP = [[0xcdb06a, 0xa9b45c, 0x8fa050, 0x9c8260, 0xc9b85c], [0xd2bd7c, 0xa3b76a, 0x86a35c, 0xa58c6c, 0xd6c56e], [0xa8d8c0, 0xc9b8ea, 0x8fd0b4, 0xb7c8e6, 0xe6c0d8]].map((l) => l.map(lin));
export const lookOf = (m: CityMap) => (m.phase === 0 ? 0 : m.phase === 4 && m.era === 'future' ? 2 : 1);
export const P = (p: Vec, y: number): V3 => [p[0], y, -p[1]];

/** cắt tai: đa giác đơn, ngược chiều kim đồng hồ */
export function ears(p: readonly Vec[]): number[] {
  const idx = p.map((_, i) => i), out: number[] = [], cr = (a: Vec, b: Vec, c: Vec) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let guard = 0; idx.length > 3 && guard < 4000; guard++) { let cut = -1; for (let i = 0; i < idx.length && cut < 0; i++) { const a = p[idx[(i + idx.length - 1) % idx.length]], b = p[idx[i]], c = p[idx[(i + 1) % idx.length]]; if (cr(a, b, c) <= 1e-9) continue; if (idx.some((k) => { const q = p[k]; return q !== a && q !== b && q !== c && !(q[0] === a[0] && q[1] === a[1]) && !(q[0] === c[0] && q[1] === c[1]) && cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0; })) continue; cut = i; } if (cut < 0) cut = 0; out.push(idx[(cut + idx.length - 1) % idx.length], idx[cut], idx[(cut + 1) % idx.length]); idx.splice(cut, 1); }
  out.push(idx[0], idx[1], idx[2]); return out;
}
export function poly(g: Geo, p: readonly Vec[], y: number, c: V3, kind: number): void { const b = g.p.length / 3; for (const q of p) { g.p.push(q[0], y, -q[1]); g.n.push(0, 1, 0); g.c.push(...c); g.tag.push(0, 0, 0, kind); } for (const i of ears(p)) g.idx.push(b + i); }
/** dải phẳng giữa hai đường song song; `per`: ghi quãng dọc đường vào kênh alpha, mỗi `per` mét một nhịp */
export function strip(g: Geo, l: readonly Vec[], r: readonly Vec[], y: number, c: V3, kind: number, per = 0): void { let s = 0; for (let i = 0; i + 1 < l.length; i++) { const k = g.p.length / 3, n = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); g.quad(P(r[i], y), P(r[i + 1], y), P(l[i + 1], y), P(l[i], y), c, c, 0, kind); if (per) { uAt(g, k, s / per); uAt(g, k + 1, (s + n) / per); uAt(g, k + 2, (s + n) / per); uAt(g, k + 3, s / per); } s += n; } }
/** mặt đứng dưới một đường, nhìn từ bên trái (`flip`: bên phải) */
export function skirt(g: Geo, p: readonly Vec[], y0: number, y1: number, c: V3, flip = false): void { for (let i = 0; i + 1 < p.length; i++) { const [a, b] = flip ? [p[i], p[i + 1]] : [p[i + 1], p[i]]; g.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1), mul(c, 0.85), c); } }

/** thu đa giác vào, mỗi cạnh một quãng */
export function shrink(p: readonly Vec[], k: readonly number[]): Vec[] {
  const n = p.length, d = p.map((q, i) => norm(sub(p[(i + 1) % n], q)));
  return p.map((q, i) => { const j = (i + n - 1) % n, a = d[j], b = d[i], na: Vec = [-a[1], a[0]], nb: Vec = [-b[1], b[0]], den = a[0] * b[1] - a[1] * b[0]; if (Math.abs(den) < 0.12) return add(q, norm(add(na, nb)), (k[i] + k[j]) / 2); const A = add(q, na, k[j]), B = add(q, nb, k[i]), t = ((B[0] - A[0]) * b[1] - (B[1] - A[1]) * b[0]) / den; return add(A, a, t); });
}
/** góc thứ `i` bo tròn thành n + 1 điểm; gần thẳng thì giữ một điểm */
export function arc(p: readonly Vec[], i: number, r: number, n: number): Vec[] {
  const q = p[i], a = sub(p[(i + p.length - 1) % p.length], q), b = sub(p[(i + 1) % p.length], q), la = Math.hypot(...a), lb = Math.hypot(...b), cos = (a[0] * b[0] + a[1] * b[1]) / (la * lb || 1); if (cos < -0.9) return [q]; const t = Math.min(r, la * 0.4, lb * 0.4), A = add(q, norm(a), t), B = add(q, norm(b), t); return Array.from({ length: n + 1 }, (_, k) => { const u = k / n; return mix(mix(A, q, u), mix(q, B, u), u); });
}
export const round = (p: readonly Vec[], r: number, n: number): Vec[] => p.flatMap((_, i) => arc(p, i, r, n));
/** Bê tông vỉa hè, ô 1,5 m thẳng hàng với bó vỉa: hướng ghi ở `_tag.x` (nửa vòng chia 255 nấc), quãng cách bó vỉa ghi ở kênh alpha. `u`: hướng dọc vỉa, `o`: một điểm trên mép bó vỉa */
export function slab(g: Geo, p: readonly Vec[], y: number, c: V3, u: Vec, o: Vec): void {
  const b = g.p.length / 3, a = Math.atan2(-u[1], u[0]), q = ((a % Math.PI) + Math.PI) % Math.PI, n = left(u); poly(g, p, y, c, 8); p.forEach((v, i) => { g.tag[(b + i) * 4] = Math.round((q / Math.PI) * 254) + 1; uAt(g, b + i, Math.abs(dot(sub(v, o), n))); });
}
/** vỉa hè chạy dọc một đường: mỗi đoạn một tấm */
export function walkway(g: Geo, kerb: readonly Vec[], far: readonly Vec[], y: number, c: V3): void { for (let i = 0; i + 1 < kerb.length; i++) { const q = [kerb[i], kerb[i + 1], far[i + 1], far[i]], [a, b, d] = q, cw = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0; slab(g, cw ? q.reverse() : q, y, c, norm(sub(kerb[i + 1], kerb[i])), kerb[i]); } }
/** các đoạn viền của khu kèm đường nằm dưới nó */
export const rim = (b: Block) => b.sides.flatMap((s) => s.edge.map((e, i) => ({ e, p: s.pts[i], q: s.pts[i + 1] })));
/** bên trái, bên phải của đường đã có khu mở lo vỉa hè chưa */
function covered(m: CityMap, e: Edge): [boolean, boolean] { const out: [boolean, boolean] = [false, false], a = m.nodes[e.a].at; for (const b of m.blocks) { if (!b.open || b.zone === 'water' || !b.edges.includes(e.id)) continue; const s = rim(b).filter((o) => o.e === e.id); if (!s.length) continue; const first = s[0].p, last = s[s.length - 1].q, fwd = Math.hypot(first[0] - a[0], first[1] - a[1]) < Math.hypot(last[0] - a[0], last[1] - a[1]); out[fwd ? 0 : 1] = true; } return out; }

/** viền lòng đường và nền bên trong vỉa hè của một khu */
export function frameOf(m: CityMap, b: Block): { out: Vec[]; I: Vec[] } { const S = rim(b), pts = S.map((s) => s.p), inn = shrink(pts, S.map((s) => m.edges[s.e].road / 2 + m.edges[s.e].walk)); return { out: shrink(pts, S.map((s) => m.edges[s.e].road / 2)), I: round(inn, 1.2, 2) }; }
/** cắt một mảnh ruộng theo ranh khu (khu gần như lồi nên cắt theo từng cạnh là đủ) */
function clip(s: Vec[], q: readonly Vec[]): Vec[] { for (let i = 0; i < q.length && s.length; i++) { const a = q[i], b = q[(i + 1) % q.length], side = (p: Vec) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), out: Vec[] = []; s.forEach((p, k) => { const n = s[(k + 1) % s.length], d0 = side(p), d1 = side(n); if (d0 >= 0) out.push(p); if (d0 >= 0 !== d1 >= 0) out.push(mix(p, n, d0 / (d0 - d1))); }); s = out; } return s; }
/** khu chưa mở là đồng ruộng: chia thửa kín khu, mỗi thửa một thứ cây, có luống, bờ cây, chừa vài thửa làm bãi cỏ */
export function farm(g: Geo, m: CityMap, b: Block, st: number, r: () => number, /** nghe từng luống: hai đầu, đã lùi vào trong */ row_?: (a: Vec, b: Vec) => void): void {
  const p = b.poly, n = p.length, S = rim(b), q = shrink(S.map((s) => s.p), S.map((s) => (m.edges[s.e].open ? m.edges[s.e].road / 2 + m.edges[s.e].walk + 1.6 : 1.4))), c = p.reduce((a, o) => add(a, o, 1 / n), [0, 0] as Vec); let u: Vec = [1, 0], best = 0; p.forEach((o, i) => { const d = sub(p[(i + 1) % n], o), l = Math.hypot(...d); if (l > best) { best = l; u = norm(d); } });
  if (r() < 0.5) u = left(u); const v = left(u), W = 24 + r() * 10, D = 11 + r() * 6, R = Math.max(...p.map((o) => Math.hypot(...sub(o, c)))), area = (o: Vec[]) => Math.abs(o.reduce((a, e, i) => { const f = o[(i + 1) % o.length]; return a + e[0] * f[1] - e[1] * f[0]; }, 0)) / 2;
  for (let i = -Math.ceil(R / W); i <= R / W; i++) for (let j = -Math.ceil(R / D); j <= R / D; j++) {
    const o = add(add(c, u, (i + (j % 2 ? 0.4 : 0)) * W), v, j * D), a = W / 2 - 0.7, h = D / 2 - 0.7, at = (s: number, t: number) => add(add(o, u, s), v, t), roll = r(), hue = CROP[st][Math.floor(r() * 5)], bed = clip([at(-a, -h), at(a, -h), at(a, h), at(-a, h)], q); if (bed.length < 3 || area(bed) < 40 || roll < 0.16) continue; poly(g, bed, -0.01, mul(hue, 0.74), 2);
    const k = 6; for (let e = 0; e < k; e++) { const t0 = -h + (2 * h * e) / k, t1 = -h + (2 * h * (e + 0.74)) / k, row = clip([at(-a, t0), at(a, t0), at(a, t1), at(-a, t1)], q); if (row.length > 2) poly(g, row, 0.02, mul(hue, 0.92 + 0.12 * (e % 2)), 2); if (row_ && row.length > 2) { const s = row.map((z) => (z[0] - o[0]) * u[0] + (z[1] - o[1]) * u[1]), lo = Math.min(...s) + 1.6, hi = Math.max(...s) - 1.6; if (hi > lo) row_(at(lo, (t0 + t1) / 2), at(hi, (t0 + t1) / 2)); } }
    if (roll > 0.5) { const s = h + 0.7, line = clip([at(-a, s - 0.4), at(a, s - 0.4), at(a, s + 0.4), at(-a, s + 0.4)], q), y = 0.75 + r() * 0.5, e = mul(lin(st === 2 ? 0x5fb893 : 0x5f8a48), 0.9 + r() * 0.2); if (line.length > 2 && area(line) > 5) { poly(g, line, y, mul(e, 1.1), 13); skirt(g, [...line, line[0]], -0.03, y, mul(e, 0.8), true); } }
  }
}
/** chỗ mọc cỏ nhìn từ trên: 0 trụi, 255 rậm. Trừ nhà, lối đi, vỉa hè */
export function lawnMask(m: CityMap, size: number, span: number, /** bản đồ cảng tự nói khu nào trải cỏ, và lối đi rộng bao nhiêu */ of?: { grows: (b: Block) => number; path: (b: Block) => number; discs: [Vec, number][]; /** sân, tô lần lượt sau cùng */ yards?: (id: number) => readonly [Vec[], number][] }): Uint8Array<ArrayBuffer> {
  const a = new Uint8Array(size * size), X = (v: number) => (v / span + 0.5) * size;
  const fill = (p: readonly Vec[], v: number) => { const q = p.map((o) => [X(o[0]), X(-o[1])]), y0 = Math.max(0, Math.ceil(Math.min(...q.map((o) => o[1])) - 0.5)), y1 = Math.min(size - 1, Math.floor(Math.max(...q.map((o) => o[1])) - 0.5)); for (let y = y0; y <= y1; y++) { const c = y + 0.5, xs: number[] = []; q.forEach((s, i) => { const t = q[(i + 1) % q.length]; if ((s[1] <= c) !== (t[1] <= c)) xs.push(s[0] + ((c - s[1]) / (t[1] - s[1])) * (t[0] - s[0])); }); xs.sort((s, t) => s - t); for (let i = 0; i + 1 < xs.length; i += 2) a.fill(v, y * size + Math.max(0, Math.ceil(xs[i] - 0.5)), y * size + Math.min(size, Math.floor(xs[i + 1] - 0.5) + 1)); } };
  const thick = (p: readonly Vec[], w: number) => { for (let i = 0; i + 1 < p.length; i++) { const n = left(norm(sub(p[i + 1], p[i]))); fill([add(p[i], n, w), add(p[i], n, -w), add(p[i + 1], n, -w), add(p[i + 1], n, w)], 0); } };
  for (const b of m.blocks) { const v = !b.open ? 0 : of ? of.grows(b) : ({ park: 255, graveyard: 170, homes: 200, mixed: 200 } as Record<string, number>)[b.zone] ?? 0; if (!v) continue; fill(frameOf(m, b).I, v); for (const w of m.walks) if (w.block === b.id) thick(w.path, of ? of.path(b) : 1.3); for (const l of b.lots) { const h = m.lots[l].building; if (m.lots[l].gone || h < 0 || m.buildings[h].gone) continue; const B = m.buildings[h], c = Math.cos(B.yaw), s = Math.sin(B.yaw), at = (x: number, y: number): Vec => [B.at[0] + c * x - s * y, B.at[1] + s * x + c * y], e = 0.6; fill([at(-B.w / 2 - e, -e), at(B.w / 2 + e, -e), at(B.w / 2 + e, B.d + e), at(-B.w / 2 - e, B.d + e)], 0); for (const d of B.doors) thick([m.doors[d].at, m.doors[d].out], 1.05); } }
  if (of?.yards) for (const b of m.blocks) if (b.open) for (const [q, v] of of.yards(b.id)) fill(q, v);
  for (const [c, r] of of?.discs ?? []) fill(Array.from({ length: 20 }, (_, i) => add(c, [Math.cos(i * 0.31416), Math.sin(i * 0.31416)], r)), 0);
  return a;
}
/** Vạch và nắp trên một đường kiểu Mỹ: vạch vàng đôi liền giữa hai chiều, vạch dừng trắng trước vạch sang đường, nắp cống giữa làn, miệng thu nước sát bó vỉa. Vạch dừng lại trước ngã rẽ, không chạy xuyên qua. */
export function marks(g: Geo, m: CityMap, e: Edge): void {
  if (e.cls === 'alley' || !e.cars) return; const L = length(e.path), h = e.road / 2, lane = h - (e.park ?? 0), r = rng(e.id * 53 + 7), clear = [e.a, e.b].map((n, end) => {
    if (m.nodes[n].edges.filter((k) => m.edges[k].open).length < 3) return 0; const w = m.walks.find((o) => o.kind === 'cross' && o.edge === e.id && o.node === n); if (!w) return h + 3; const p = w.path, s = near(mix(p[0], p[p.length - 1], 0.5), e.path).s; return (end ? L - s : s) + 1.25; });
  if (L - clear[0] - clear[1] < 5) return; const gap = (i: number) => (clear[i] ? clear[i] + 1.3 : 0), mid = trim(e.path, gap(0), gap(1)); for (const k of [0.13, -0.13]) strip(g, offset(mid, k + 0.055), offset(mid, k - 0.055), 0.014, YELLOW, 9);
  for (const end of [0, 1]) if (clear[end]) { const a = clear[end] + 0.75, p = end ? trim(e.path, L - a - 0.42, a) : trim(e.path, a, L - a - 0.42), s = end ? -1 : 1, x = offset(p, s * 0.3), y = offset(p, s * (lane - 0.12)); if (s > 0) strip(g, y, x, 0.014, WHITE, 9); else strip(g, x, y, 0.014, WHITE, 9); for (const q of [1, -1]) { const d = clear[end] + 2.6, o = end ? trim(e.path, L - d - 0.7, d) : trim(e.path, d, L - d - 0.7), i = offset(o, q * (h - 0.08)), j = offset(o, q * (h - 0.36)); if (q > 0) strip(g, i, j, 0.012, IRON, 0); else strip(g, j, i, 0.012, IRON, 0); } }
  for (let s = clear[0] + 9 + r() * 14; s < L - clear[1] - 6; s += 30 + r() * 26) { const p = trim(e.path, s, L - s - 0.1), c = offset(p, (r() < 0.5 ? 1 : -1) * (lane / 2 + (r() - 0.5) * 0.7))[0], disc = (R: number, y: number, col: V3, k: number) => poly(g, Array.from({ length: 10 }, (_, i) => add(c, [Math.cos(i * 0.6283), Math.sin(i * 0.6283)], R)), y, col, k); disc(0.52, 0.008, PATCH, 7); disc(0.34, 0.014, IRON, 0); }
}
export interface Owner { edges: number[]; nodes: number[] }
/** mỗi đường, mỗi nút thuộc đúng một khu: khu có số nhỏ nhất chạm nó */
export function owners(m: CityMap): Owner[] {
  const o: Owner[] = m.blocks.map(() => ({ edges: [], nodes: [] })), e = new Set<number>(), n = new Set<number>();
  for (const b of m.blocks) for (const i of b.edges) { if (!e.has(i)) { e.add(i); o[b.id].edges.push(i); } for (const k of [m.edges[i].a, m.edges[i].b]) if (!n.has(k)) { n.add(k); o[b.id].nodes.push(k); } }
  return o;
}
export function ground(m: CityMap, id: number, own: Owner): Geo {
  const g = new Geo(), st = lookOf(m), c = PAL[st], b = m.blocks[id], r = rng(id * 97 + 11);
  for (const i of own.edges) {
    const e = m.edges[i]; if (!e.open) continue; const h = e.road / 2, w = h + e.walk, [L, R] = covered(m, e);
    strip(g, offset(e.path, w - 0.05), offset(e.path, -w + 0.05), 0, c.road, st === 1 ? 7 : 2); if (st === 1) marks(g, m, e); else if (st && e.cls !== 'alley' && e.cars) strip(g, offset(e.path, 0.085), offset(e.path, -0.085), 0.014, lin(0xf6f1e2), 1, 3.6);
    for (const s of [1, -1]) { if ((s > 0 ? L : R) && !e.bridge) continue; const a = offset(e.path, s * h), z = offset(e.path, s * w); if (st === 1) walkway(g, a, z, CURB, c.walk); else if (s > 0) strip(g, z, a, CURB, c.walk, 11); else strip(g, a, z, CURB, c.walk, 11); skirt(g, a, 0, CURB, c.kerb, s > 0); skirt(g, z, e.bridge ? -0.7 : -0.1, CURB, c.kerb, s < 0);
      if (e.bridge) { const q = offset(e.path, s * (w - 0.12)), rail = [lin(0x9c6a42), lin(0x5f6b7d), lin(0xf4f4fa)][st]; for (let k = 0; k + 1 < q.length; k++) { const u = norm(sub(q[k + 1], q[k])), l = Math.hypot(...sub(q[k + 1], q[k])), n: Vec = [-u[1] * 0.09, u[0] * 0.09], bar = (s0: number, s1: number, y0: number, y1: number) => { const A = add(add(q[k], u, s0), n), B = add(add(q[k], u, s1), n), C = add(add(q[k], u, s1), n, -1), D = add(add(q[k], u, s0), n, -1); g.quad(P(B, y0), P(A, y0), P(A, y1), P(B, y1), rail); g.quad(P(D, y0), P(C, y0), P(C, y1), P(D, y1), rail); g.quad(P(D, y1), P(C, y1), P(B, y1), P(A, y1), mul(rail, 1.1)); }; bar(0, l, CURB + 0.78, CURB + 0.95); for (let t = 0.4; t < l; t += 2.2) bar(t - 0.08, t + 0.08, CURB, CURB + 0.8); } } }
  }
  for (const i of own.nodes) { const E = m.nodes[i].edges.map((k) => m.edges[k]).filter((e) => e.open); if (!E.length) continue; const R = Math.max(...E.map((e) => e.road / 2 + e.walk)) * (E.length > 1 ? 1.05 : 0.8), n = 10; poly(g, Array.from({ length: n }, (_, k) => add(m.nodes[i].at, [Math.cos((k / n) * 6.2832), Math.sin((k / n) * 6.2832)], R)), -0.006, c.road, st === 1 ? 7 : 2); }
  if (st) for (const w of m.walks) if (w.kind === 'cross' && own.edges.includes(w.edge) && m.edges[w.edge].open && m.edges[w.edge].cls !== 'alley' && m.nodes[w.node].edges.filter((k) => m.edges[k].open).length > 2) { const e = m.edges[w.edge], a = w.path[0], z = w.path[w.path.length - 1], l = Math.hypot(...sub(z, a)), u = norm(sub(z, a)), n: Vec = [-u[1] * 1.25, u[0] * 1.25], t = Math.max(0.3, (l - e.road) / 2 + 0.25), A = add(a, u, t), B = add(z, u, -t); strip(g, [add(A, n), add(B, n)], [add(A, n, -1), add(B, n, -1)], 0.02, st === 1 ? WHITE : lin(0xf6f1e2), 4, 1); }
  if (!b.open && b.zone === 'field') farm(g, m, b, st, r); if (!b.open || b.zone === 'water') return g;
  const { out, I } = frameOf(m, b), O = round(out, 2.6, st === 1 ? 4 : 3), k = 0.97 + r() * 0.06;
  if (st === 1) { const S = rim(b), n = S.length, inn = shrink(S.map((s) => s.p), S.map((s) => m.edges[s.e].road / 2 + m.edges[s.e].walk + 0.9)), C = out.map((_, i) => arc(out, i, 2.6, 4)); /* mỗi mặt phố một dải, hai dải gặp nhau ở phân giác góc */ for (let i = 0; i < n; i++) { const j = (i + 1) % n; slab(g, [...C[i].slice(C[i].length >> 1), ...C[j].slice(0, (C[j].length >> 1) + 1), inn[j], inn[i]], CURB, c.walk, norm(sub(out[j], out[i])), out[i]); } } else poly(g, O, CURB, c.walk, 11); const ring = [...O, O[0]]; skirt(g, ring, 0, CURB, c.kerb, true); const lip = round(shrink(out, out.map(() => 0.2)), 2.5, 3); strip(g, [...lip, lip[0]], ring, CURB + 0.006, c.kerb, 0);
  const z = b.zone, col = z === 'plaza' ? c.plaza : z === 'core' ? c.core : z === 'homes' || z === 'mixed' ? c.yard : c[z] ?? c.land; if (z === 'core' && st === 1) { let u: Vec = [1, 0], o = I[0], best = 0; I.forEach((p, i) => { const d = sub(I[(i + 1) % I.length], p), l = Math.hypot(...d); if (l > best) { best = l; u = norm(d); o = p; } }); slab(g, I, CURB + 0.014, mul(col, k), u, o); } else poly(g, I, CURB + 0.014, mul(col, k), z === 'plaza' ? (st === 1 ? 15 : 10) : z === 'core' && st ? 11 : z === 'industry' ? 2 : 14);
  // lối trong công viên, nghĩa địa; lối từ cửa nhà ra vỉa hè
  for (const w of m.walks) if (w.block === id && z !== 'plaza') strip(g, offset(w.path, 1), offset(w.path, -1), CURB + 0.022, mul(c.walk, 0.96), 2);
  for (const l of b.lots) { const B = m.lots[l].building; if (m.lots[l].gone || B < 0 || m.buildings[B].gone) continue; for (const d of m.buildings[B].doors) { const D = m.doors[d], q = Math.hypot(...sub(D.out, D.at)); if (q > 1.2) { const P = offset([D.at, D.out], 0.75), Q = offset([D.at, D.out], -0.75); if (st === 1) walkway(g, Q, P, CURB + 0.024, c.walk); else strip(g, P, Q, CURB + 0.024, c.walk, 11); } } }
  return g;
}
/** Phần không bao giờ đổi: đồng cỏ khoét theo sông, mặt nước, kè, đồi, ruộng, đường ra chân trời, rừng ngoài rìa. */
export function backdrop(m: CityMap, treeAt: (x: number, z: number, k: number, i: number) => void): { land: Geo; water: Geo } {
  const g = new Geo(), river = new Geo(), st = lookOf(m), c = PAL[st], far = 1600, H = m.half, r = rng(8), wet = m.water.map((w) => w.map((q) => [...q] as unknown as Vec));
  // hai đầu sông kéo dài ra tới sương
  if (m.era !== 'future') for (const w of wet) { const n = w.length, h = n / 2; for (const [i, j] of [[0, 1], [n - 1, n - 2], [h - 1, h - 2], [h, h + 1]]) w[i] = add(w[i], norm(sub(w[i], w[j])), 700); }
  let land: Vec[] = [[-far, -far], [far, -far], [far, far], [-far, far]];
  for (const w of wet) { const a = w.reduce((s, p, i) => { const q = w[(i + 1) % w.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0), hole = a > 0 ? [...w].reverse() : w; let bi = 0, bj = 0, best = 1e18; land.forEach((p, i) => hole.forEach((q, j) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < best) { best = d; bi = i; bj = j; } })); land = [...land.slice(0, bi + 1), ...hole.slice(bj), ...hole.slice(0, bj + 1), ...land.slice(bi)]; poly(river, a > 0 ? w : hole.slice().reverse(), LEVEL, c.water, 12); const edge = [...hole, hole[0]]; skirt(g, edge, LEVEL - 0.3, LEVEL + 0.32, mul(c.quay, 0.5), true); skirt(g, edge, LEVEL + 0.32, -0.03, c.quay, true); }
  poly(g, land, -0.03, c.land, 14);
  const seg = (p: Vec, path: readonly Vec[]) => { let d = 1e9; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = sub(path[i + 1], a), t = Math.min(1, Math.max(0, ((p[0] - a[0]) * b[0] + (p[1] - a[1]) * b[1]) / (b[0] ** 2 + b[1] ** 2 || 1))); d = Math.min(d, Math.hypot(p[0] - a[0] - b[0] * t, p[1] - a[1] - b[1] * t)); } return d; };
  const roads = m.exits.map((x) => { const n = x.path.length, p = [...x.path, add(x.path[n - 1], norm(sub(x.path[n - 1], x.path[n - 2])), 900)]; strip(g, offset(p, 3.6), offset(p, -3.6), -0.02, c.walk, 2); strip(g, offset(p, 2.8), offset(p, -2.8), -0.012, c.road, 2); return p; }), clear = (p: Vec, k: number) => roads.every((q) => seg(p, q) > k) && wet.every((w) => seg(p, [...w, w[0]]) > k);
  for (let i = 0; i < 60; i++) { const a = r() * 6.283, d = H + 60 + r() * 420, p: Vec = [d * Math.cos(a), d * Math.sin(a)], s = 26 + r() * 50; if (clear(p, s * 1.1)) blob(g, p[0], -s * 0.12, -p[1], s * 1.2, s * (0.16 + (0.22 * (d - H)) / 480), mul(c.hill, 0.88 + r() * 0.16), 1, null, 14); }
  for (let i = 0; i < 110; i++) { const a = r() * 6.283, d = H + 6 + r() * 170, p: Vec = [d * Math.cos(a), d * Math.sin(a)], w = 9 + r() * 7, h = 6 + r() * 4, q = r() * 3; if (!clear(p, 20)) continue; const u: Vec = [Math.cos(q), Math.sin(q)], v: Vec = [-u[1], u[0]], col = CROP[st][Math.floor(r() * 5)], n = 5; for (let k = 0; k < n; k++) { const t0 = -h + (2 * h * k) / n, t1 = -h + (2 * h * (k + 0.72)) / n; poly(g, [add(add(p, u, -w), v, t0), add(add(p, u, w), v, t0), add(add(p, u, w), v, t1), add(add(p, u, -w), v, t1)], 0.02, mul(col, 0.94 + 0.12 * (k % 2)), 2); } }
  for (let i = 0; i < 1200; i++) { const a = r() * 6.283, d = H + 8 + 300 * r() ** 1.5, p: Vec = [d * Math.cos(a), d * Math.sin(a)]; if (Math.sin(a * 5 + d * 0.03) + (r() - 0.5) * 1.2 > 0.1 && clear(p, 7)) treeAt(p[0], -p[1], 0.95 + r() * 0.6, i); }
  void length; return { land: g, water: river };
}
/** mặt nước thấp hơn bờ */ export const LEVEL = -1.5;
export const LAND = PAL;
