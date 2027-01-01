// Mặt đất của bản đồ cảng (`cang/`, bộ sinh của `art`): biển, sông, bờ kè, lối dạo ven nước, bến gỗ, mỏm đá, đường có dải đậu, dải cỏ, bãi cỏ chung, đồng ruộng tới chân trời.
// Nước luôn ở bên trái hai đường bờ `lines`, nên kè, dốc, lan can chỉ cần dời sang trái. Nhà và 15 công trình biểu tượng do `skyline` dựng.
import { around, type Quanh } from './quanh.ts';
import { ROAD } from '../cang/data.ts';
import { slotsOf } from '../cang/street.ts';
import type { CityMap, Edge, Pier } from '../cang/types.ts';
import { add, along, area, cross, dist, inside, left, length, mix, near, norm, offset, sub, trim } from '../map/geo.ts';
import type { Block, CityMap as Old, Vec } from '../map/types.ts';
import { CURB, LEVEL, P, arc, farm, frameOf, marks, poly, rim, round, shrink, skirt, slab, strip, walkway, type Owner } from './ground.ts';
import { Geo, blob, lin, mul, rng, uAt, type V3 } from './kit.ts';

/** loại mặt: 7 nhựa, 8 bê tông theo bó vỉa, 9 vạch liền, 14 cỏ, 16 ruộng tới chân trời, 17 ván, 18 đá lát lối dạo */
const FIELD = 16, PLANK = 17, PAVER = 18, GRASS = 14, FAR = 5200;
const C = { yardRoad: lin(0x7d7873), dirt: lin(0xa98f6c), road: lin(0x726e6b), cobble: lin(0x857d74), walk: lin(0xc3beb3), path: lin(0xb9a588), kerb: lin(0xd6d4cd), log: lin(0x8c7356), grass: lin(0x8a9d69), wild: lin(0x929c68), yard: lin(0x8fa26d), brick: lin(0xb08372), stone: lin(0xb7b1a4), quay: lin(0x9d978b), wood: lin(0xa58c6e), pile: lin(0x6b5644), rock: lin(0x8f8c86), sand: lin(0xb9a988), mud: lin(0x5c5a4a), white: lin(0xeceae2), core: lin(0xbab5aa), iron: lin(0x4a4f52), steel: lin(0x7d8a86) };
/** 0 thuộc địa, 1 hơi nước, 2 điện, 3 hiện đại, 4 tương lai */
const roadKind = (m: CityMap, e: Edge): [V3, number] => (m.phase === 0 ? [C.dirt, 2] : m.phase === 1 ? [C.cobble, 19] : [C.road, 7]);
/** lối đi sát mép lô rộng bao nhiêu; phần còn lại tới vỉa là dải cỏ */ export const footWide = (e: Pick<Edge, 'walk' | 'cls'>) => Math.min(e.walk, ROAD.modern[e.cls][1]);

// ── đường bờ ──
export interface Shore { /** hai đường bờ liền một mạch, nước luôn ở bên trái: bờ biển phía bắc rồi ngược sông; xuôi sông rồi bờ biển phía nam */ lines: [Vec[], Vec[]]; land: [Vec[], Vec[]]; sea: Vec[]; river: Vec[] }
const kept = new WeakMap<object, Shore>();
export function shoreOf(m: CityMap): Shore {
  const was = kept.get(m.water); if (was) return was; let coast = m.water[1].slice(1, -1).map((p) => [p[0], p[1]] as Vec); if (coast[0][1] < coast[coast.length - 1][1]) coast.reverse(); const far = (p: Vec, y: number): Vec => [p[0] + 260, y]; coast = [far(coast[0], FAR), ...coast, far(coast[coast.length - 1], -FAR)];
  const W = m.water[0], h = W.length / 2, B = [W.slice(0, h), W.slice(h).reverse()].map((b) => [...b]), u = norm(add(norm(sub(B[0][h - 1], B[0][h - 3])), norm(sub(B[1][h - 1], B[1][h - 3])))), up = (b: Vec[]) => { const e = b[b.length - 1], out = [...b]; for (let i = 1; i <= 12; i++) { const s = (i / 12) ** 1.6 * FAR; out.push(add(add(e, u, s), left(u), Math.sin(i * 1.7) * Math.min(120, s * 0.09))); } return out; };
  const meet = (b: Vec[]) => { for (let j = 0; j + 1 < b.length; j++) for (let i = 0; i + 1 < coast.length; i++) { const p = b[j], q = b[j + 1], a = coast[i], c = coast[i + 1], d = sub(q, p), e = sub(c, a), k = cross(d, e); if (Math.abs(k) < 1e-9) continue; const o = sub(a, p), s = cross(o, e) / k, t = cross(o, d) / k; if (s >= 0 && s <= 1 && t >= 0 && t <= 1) return { i, j, p: add(p, d, s) }; } throw new Error('Sông không cắt bờ biển'); };
  const [b0, b1] = B.map(up), x0 = meet(b0), x1 = meet(b1), north = x0.p[1] > x1.p[1] ? { b: b0, x: x0 } : { b: b1, x: x1 }, south = x0.p[1] > x1.p[1] ? { b: b1, x: x1 } : { b: b0, x: x0 };
  const N = [...coast.slice(0, north.x.i + 1), north.x.p, ...north.b.slice(north.x.j + 1)], S = [...south.b.slice(south.x.j + 1).reverse(), south.x.p, ...coast.slice(south.x.i + 1)], ccw = (p: Vec[]) => (area(p) < 0 ? [...p].reverse() : p);
  const s: Shore = { lines: [N, S], land: [ccw([...N, [N[N.length - 1][0], FAR]]), ccw([...S, [S[0][0], -FAR]])], sea: ccw([...coast, [FAR, -FAR], [FAR, FAR]]), river: ccw([north.x.p, ...north.b.slice(north.x.j + 1), ...south.b.slice(south.x.j + 1).reverse(), south.x.p, ...coast.slice(north.x.i + 1, south.x.i + 1).reverse()]) }; kept.set(m.water, s); return s;
}

// ── mặt nước của phố: đường chạy sát bờ ──
interface Front { e: Edge; /** đi theo chiều có nước ở bên trái */ p: Vec[]; a: number; b: number; /** nửa lòng đường, tới mép lối đi, tới mép kè */ h: number; w: number; d: number; sea: boolean }
const fronts = new WeakMap<object, Map<number, Front>>();
export function frontsOf(m: CityMap): Map<number, Front> {
  const was = fronts.get(m.edges); if (was) return was; const out = new Map<number, Front>(), { lines } = shoreOf(m), coastX = Math.min(...m.shore.map((q) => q[0])) - 20;
  for (const e of m.edges) {
    if (!e.open || e.bridge) continue; const P0 = e.path, l = lines.find((q) => [0, 0.5, 1].every((t) => near(along(P0, t * e.len), q).d < e.road / 2 + e.walk + (m.phase === 0 ? 3.5 : 5.2))); if (!l) continue; const mid = along(P0, e.len / 2), k = near(mid, l), q = along(l, k.s), u = norm(sub(along(P0, e.len / 2 + 0.5), along(P0, e.len / 2 - 0.5))), fwd = cross(u, sub(q, mid)) > 0, sea = mid[0] > coastX && P0.every((v) => v[0] > coastX - 12);
    const h = e.road / 2, w = h + e.walk; out.set(e.id, { e, p: fwd ? [...P0] : [...P0].reverse(), a: fwd ? e.a : e.b, b: fwd ? e.b : e.a, h, w, d: w + (m.phase === 0 ? 1.7 : sea ? 7.6 : 3.4), sea });
  } fronts.set(m.edges, out); return out;
}
/** nút này có cây cầu đang mở đâm ra nước: bỏ trống bấy nhiêu mét */
const mouth = (m: CityMap, n: number) => Math.max(0, ...m.nodes[n].edges.map((i) => m.edges[i]).filter((e) => e.open && e.bridge).map((e) => e.road / 2 + e.walk));
/** đường song song cách tim đường `of(f)` mét, hai đầu nối khít với đoạn kè bên cạnh */
function run(m: CityMap, f: Front, of: (f: Front) => number): Vec[] {
  const F = frontsOf(m), c0 = mouth(m, f.a), c1 = mouth(m, f.b), p = c0 || c1 ? trim(f.p, c0, c1) : f.p, L = offset(p, of(f)), n = p.length, next = (node: number, start: boolean) => m.nodes[node].edges.map((i) => F.get(i)).find((g) => g && g !== f && (start ? g.b === node : g.a === node));
  const joint = (A: Vec, u: Vec, da: number, B: Vec, v: Vec, db: number): Vec => { const a = add(A, left(u), da), b = add(B, left(v), db), k = cross(u, v); if (Math.abs(k) < 0.1) return mix(a, b, 0.5); return add(a, u, cross(sub(b, a), v) / k); };
  if (!c0) { const g = next(f.a, true); if (g) L[0] = joint(g.p[g.p.length - 1], norm(sub(g.p[g.p.length - 1], g.p[g.p.length - 2])), of(g), p[0], norm(sub(p[1], p[0])), of(f)); } if (!c1) { const g = next(f.b, false); if (g) L[n - 1] = joint(p[n - 1], norm(sub(p[n - 1], p[n - 2])), of(f), g.p[0], norm(sub(g.p[1], g.p[0])), of(g)); } return L;
}
const joined = (m: CityMap, f: Front, node: number) => mouth(m, node) === 0 && m.nodes[node].edges.some((i) => { const g = frontsOf(m).get(i); return g && g !== f && (g.a === node || g.b === node); });
/** hàng đồ đặt trên lối dạo của một đoạn kè: điểm cách mép nước `k` mét, bước `step`, kèm hướng ra nước */
export function walkSpots(m: CityMap, id: number, k: number, step: number, from = 4): { at: Vec; out: Vec }[] { const f = frontsOf(m).get(id); if (!f) return []; const l = run(m, f, (g) => g.d - k), L = length(l), o: { at: Vec; out: Vec }[] = []; for (let s = from; s < L - 3; s += step) { const at = along(l, s), u = norm(sub(along(l, Math.min(L, s + 0.5)), along(l, Math.max(0, s - 0.5)))); if (!m.piers.some((q) => q.open && q.path.length > 1 && near(at, q.path.length > 1 ? [add(q.path[0], norm(sub(q.path[0], q.path[1])), 9), ...q.path] : q.path).d < q.w / 2 + 0.6)) o.push({ at, out: left(u) }); } return o; }

function quay(g: Geo, m: CityMap, f: Front): void {
  const old = m.phase === 0, kerb = run(m, f, (q) => q.h), lot = run(m, f, (q) => q.w), edge = run(m, f, (q) => q.d), F = footWide(f.e), col = old ? C.path : C.walk;
  walkway(g, kerb, lot, CURB, col); if (f.w - f.h - F > 0.45) { const a = run(m, f, (q) => q.h + 0.22), b = run(m, f, (q) => q.w - footWide(q.e)); strip(g, b, a, CURB + 0.012, C.grass, GRASS); } skirt(g, kerb, 0, CURB, old ? C.log : C.kerb, true); if (!old) strip(g, run(m, f, (q) => q.h + 0.2), kerb, CURB + 0.007, C.kerb, 0);
  if (old) { strip(g, edge, lot, CURB, C.wood, PLANK, 0); skirt(g, edge, LEVEL - 0.7, CURB, C.pile); }
  else {
    let from = lot; if (f.sea) { from = run(m, f, (q) => q.w + (q.sea ? 3.6 : 0)); strip(g, from, lot, CURB + 0.012, C.grass, GRASS); } strip(g, edge, from, CURB, mul(C.stone, 1.06), PAVER);
    strip(g, edge, run(m, f, (q) => q.d - 0.42), CURB + 0.02, mul(C.kerb, 0.96), 0); skirt(g, edge, LEVEL - 0.7, LEVEL + 0.35, mul(C.quay, 0.5)); skirt(g, edge, LEVEL + 0.35, CURB + 0.02, C.quay);
  }
  // hai đầu cụt (chỗ bờ còn hoang, hai bên miệng cầu): bịt mặt đứng
  for (const [n, i] of [[f.a, 0], [f.b, kerb.length - 1]] as const) if (!joined(m, f, n)) { const cap = i ? [kerb[i], lot[i], edge[i]] : [edge[0], lot[0], kerb[0]]; skirt(g, cap, LEVEL - 0.7, CURB, old ? C.pile : C.quay, true); }
}
/** nửa đường phía không có khu nào mở lo: ven ruộng */
function shoulder(g: Geo, m: CityMap, e: Edge, s: number): void { const h = e.road / 2, w = h + e.walk, F = footWide(e), a = offset(e.path, s * h), z = offset(e.path, s * w), old = m.phase === 0; walkway(g, a, z, CURB, old ? C.path : C.walk); if (e.walk - F > 0.45) { const q = offset(e.path, s * (w - F)), k = offset(e.path, s * (h + 0.22)); if (s > 0) strip(g, q, k, CURB + 0.012, C.grass, GRASS); else strip(g, k, q, CURB + 0.012, C.grass, GRASS); } skirt(g, a, 0, CURB, old ? C.log : C.kerb, s > 0); skirt(g, z, -0.1, CURB, old ? C.path : C.kerb, s < 0); }
function bridge(g: Geo, m: CityMap, e: Edge): void {
  const hung = m.marks.some((k) => k.sub === 'bridge' && k.built && k.edge === e.id); // cầu treo: tháp, cáp, dầm do `skyline` dựng, ở đây chỉ còn mặt cầu
  const h = e.road / 2, w = h + e.walk, old = e.walk < 1.6, L = e.len, col = old ? C.wood : C.steel; strip(g, offset(e.path, h), offset(e.path, -h), 0, old ? C.wood : C.road, old ? PLANK : 7); if (!old && m.phase > 1) marks(g, m as unknown as Old, (m as unknown as Old).edges[e.id]);
  for (const s of [1, -1]) {
    const a = offset(e.path, s * h), z = offset(e.path, s * w), r = offset(e.path, s * (w - 0.14)); if (old) strip(g, ...(s > 0 ? [z, a] : [a, z]) as [Vec[], Vec[]], CURB, mul(C.wood, 1.06), PLANK); else walkway(g, a, z, CURB, C.walk); skirt(g, a, 0, CURB, old ? C.pile : C.kerb, s > 0); skirt(g, z, hung ? -0.6 : -1, CURB, old ? C.pile : col, s < 0);
    const bar = (s0: number, s1: number, y0: number, y1: number, t: number) => { const p = along(r, s0), q = along(r, s1), n = mul3(left(norm(sub(q, p))), t); g.quad(P(sub(q, n), y0), P(sub(p, n), y0), P(sub(p, n), y1), P(sub(q, n), y1), mul(col, 0.9), col); g.quad(P(add(p, n), y0), P(add(q, n), y0), P(add(q, n), y1), P(add(p, n), y1), mul(col, 0.9), col); g.quad(P(sub(p, n), y1), P(sub(q, n), y1), P(add(q, n), y1), P(add(p, n), y1), mul(col, 1.1)); };
    bar(0, L, CURB + 0.98, CURB + 1.1, 0.07); bar(0, L, CURB + 0.5, CURB + 0.56, 0.04); for (let t = 0.3; t < L; t += old ? 2.4 : 3.2) bar(t - 0.07, t + 0.07, CURB, CURB + 1, 0.07);
    if (!old && !hung) for (let t = 0; t + 8 <= L + 0.1; t += L / Math.round(L / 9)) { const T = L / Math.round(L / 9), y = (k: number) => CURB + 1 + 2.6 * Math.sin((Math.PI * k) / L); /* vòm thép hai bên lòng cầu */ const p0 = along(r, t), p1 = along(r, Math.min(L, t + T)), n = mul3(left(norm(sub(p1, p0))), 0.16); g.quad(P(add(p0, n), y(t)), P(add(p1, n), y(t + T)), P(add(p1, n), y(t + T) + 0.34), P(add(p0, n), y(t) + 0.34), col); g.quad(P(sub(p1, n), y(t + T)), P(sub(p0, n), y(t)), P(sub(p0, n), y(t) + 0.34), P(sub(p1, n), y(t + T) + 0.34), col); g.quad(P(sub(p0, n), y(t) + 0.34), P(add(p0, n), y(t) + 0.34), P(add(p1, n), y(t + T) + 0.34), P(sub(p1, n), y(t + T) + 0.34), mul(col, 1.12)); bar(t - 0.09, t + 0.09, CURB, y(t), 0.09); }
  }
  if (hung) return; // trụ dưới nước
  const step = old ? 6 : 15, n = Math.max(1, Math.round(L / step) - 1); for (let i = 1; i <= n; i++) { const c = along(e.path, (L * i) / (n + 1)), u = norm(sub(e.path[e.path.length - 1], e.path[0])), v = left(u), box = (a: number, b: number, t: number, y0: number, y1: number, k: V3) => { const q = [add(add(c, v, a), u, -t), add(add(c, v, a), u, t), add(add(c, v, b), u, t), add(add(c, v, b), u, -t)]; skirt(g, area(q) > 0 ? [...q, q[0]] : [...q.reverse(), q[0]], y0, y1, k, true); }; if (old) for (const s of [-w + 0.4, 0, w - 0.4]) box(s - 0.2, s + 0.2, 0.2, LEVEL - 1.2, -0.2, C.pile); else box(-w + 0.6, w - 0.6, 0.8, LEVEL - 1.2, -0.6, C.quay); }
}
const mul3 = (v: Vec, k: number): Vec => [v[0] * k, v[1] * k];

/** bến gỗ, cầu tàu, đê đá, đảo đá */
function pier(g: Geo, m: CityMap, p: Pier): void {
  const wood = p.kind === 'wharf' || p.kind === 'long', r = rng(p.id * 71 + 5), u = norm(sub(p.path[p.path.length - 1], p.path[0])), top = CURB + 0.05;
  const deck = (q: readonly Vec[], y: number, c: V3, kind: number) => { const b = g.p.length / 3, a = area(q) > 0 ? q : [...q].reverse(); poly(g, a, y, c, kind); if (kind === PLANK) { const t = Math.atan2(-u[1], u[0]), k = ((t % Math.PI) + Math.PI) % Math.PI; for (let i = b; i < g.p.length / 3; i++) g.tag[i * 4] = Math.round((k / Math.PI) * 254) + 1; } };
  if (wood) {
    if (!p.open) return; for (const q of p.parts) { const a = area(q) > 0 ? q : [...q].reverse(), ring = [...a, a[0]]; deck(a, top, C.wood, PLANK); skirt(g, ring, top - 0.42, top, mul(C.pile, 1.15), true); const L = length(ring), n = Math.round(L / 4.2); for (let i = 0; i < n; i++) { const c = along(ring, (L * i) / n); if (inside(c, shoreOf(m).land[0]) || inside(c, shoreOf(m).land[1])) continue; const R = 0.17, hi = top + (i % 3 ? -0.3 : 0.55 + r() * 0.3), s = 5, o = Array.from({ length: s + 1 }, (_, k) => add(c, [Math.cos((k / s) * 6.2832), Math.sin((k / s) * 6.2832)], R)); skirt(g, o, LEVEL - 1, hi, C.pile, true); if (hi > top) poly(g, o.slice(0, s), hi, mul(C.pile, 1.3), 0); } }
    return;
  }
  const road = p.parts[0], isle = p.parts[1]; if (p.open) { deck(road, top, p.kind === 'mole' ? C.stone : C.rock, p.kind === 'mole' ? PAVER : 2); const a = area(road) > 0 ? road : [...road].reverse(), foot = shrink(a, a.map(() => -1.7)); a.forEach((q, i) => { const j = (i + 1) % a.length; g.quad(P(foot[i], LEVEL - 0.8), P(foot[j], LEVEL - 0.8), P(a[j], top), P(q, top), mul(C.rock, 0.62), C.rock); }); }
  // đảo: vành đá thoải, mặt cỏ; đảo tượng có sân đá ở giữa
  const a = area(isle) > 0 ? isle : [...isle].reverse(), foot = shrink(a, a.map((_, i) => -3.6 - (i % 3) * 0.7)), rimIn = shrink(a, a.map(() => 1.4)), y1 = CURB; a.forEach((q, i) => { const j = (i + 1) % a.length; g.quad(P(foot[i], LEVEL - 0.9), P(foot[j], LEVEL - 0.9), P(a[j], y1 - 0.5), P(q, y1 - 0.5), mul(C.rock, 0.6), mul(C.rock, 0.95)); g.quad(P(q, y1 - 0.5), P(a[j], y1 - 0.5), P(rimIn[j], y1), P(rimIn[i], y1), C.rock, mul(C.rock, 1.12)); }); deck(rimIn, y1, C.grass, GRASS);
  if (p.kind === 'mole') { const c = a.reduce((s, q) => add(s, q, 1 / a.length), [0, 0] as Vec), disc = Array.from({ length: 20 }, (_, i) => add(c, [Math.cos(i * 0.31416), Math.sin(i * 0.31416)], 16.5)); if (p.open) deck(disc, y1 + 0.02, C.stone, PAVER); }
}

/** khu này lát bê tông thay vì trải cỏ */ export const paved = (m: Pick<CityMap, 'phase'>, b: { zone: string; rank: number }) => m.phase > 0 && (b.zone === 'core' || b.zone === 'industry' || b.rank >= 0) && !['plaza', 'park', 'graveyard'].includes(b.zone);
/** vòng lát giữa bãi cỏ chung, công viên */ export const roundOf = (m: CityMap, b: CityMap['blocks'][number]): [Vec, number] => [b.zone === 'plaza' ? m.walkNodes[m.plaza].at : b.poly.reduce((s, q) => add(s, q, 1 / b.poly.length), [0, 0] as Vec), b.zone === 'plaza' ? 7.5 : 6];
/** cho mặt nạ cỏ: đúng những chỗ `groundCang` trải cỏ */
export const lawnOf = (m: CityMap) => ({ grows: (b: Block) => (paved(m, b as never) ? 0 : ({ park: 255, plaza: 255, graveyard: 170, homes: 200, mixed: 200 } as Record<string, number>)[b.zone] ?? 0), path: (b: Block) => ((b.zone as string) === 'plaza' ? 1.6 : 1.2), discs: m.blocks.filter((b) => b.open && (b.zone === 'plaza' || b.zone === 'park')).map((b) => { const [c, r] = roundOf(m, b); return [c, r + 0.15] as [Vec, number]; }) });

/** mặt đất của một khu cùng những đường nó nhận */
export function groundCang(m: CityMap, id: number, own: Owner): Geo {
  const g = new Geo(), old = m.phase === 0, b = m.blocks[id], O = m as unknown as Old, B = b as unknown as Block, r = rng(id * 97 + 11), F = frontsOf(m);
  for (const i of own.edges) {
    const e = m.edges[i]; if (!e.open) continue; if (e.bridge) { bridge(g, m, e); continue; } const h = e.road / 2, w = h + e.walk, [col, kind] = roadKind(m, e), f = F.get(i); strip(g, offset(e.path, w - 0.05), offset(e.path, -w + 0.05), 0, col, kind); if (!old && kind === 7) marks(g, O, O.edges[i]);
    if (e.park && m.phase > 1) { let last: Vec | null = null; const n = e.road / 2; for (const s of slotsOf(m, i)) { const u: Vec = [Math.cos(s.yaw), Math.sin(s.yaw)], v = mul3(left(u), 1); for (const t of [-3.2, 3.2]) { const c = add(s.at, u, t); if (last && dist(c, last) < 0.4) continue; last = c; const a = add(c, v, 1.1), z = add(c, v, -1.05), k = mul3(u, 0.055), T = mul3(u, 0.42); g.quad(P(sub(z, k), 0.013), P(add(z, k), 0.013), P(add(a, k), 0.013), P(sub(a, k), 0.013), C.white, C.white, 0, 9); g.quad(P(sub(sub(a, T), mul3(v, 0.05)), 0.013), P(sub(add(a, T), mul3(v, 0.05)), 0.013), P(add(add(a, T), mul3(v, 0.05)), 0.013), P(add(sub(a, T), mul3(v, 0.05)), 0.013), C.white, C.white, 0, 9); } } void n; }
    if (f) quay(g, m, f); const wet = f ? (f.p[0] === e.path[0] ? 0 : 1) : -1, side = m.blocks.filter((q) => q.open && q.zone !== 'water' && q.zone !== 'pier' && q.edges.includes(i)), cov = [false, false]; for (const q of side) { const S = rim(q as unknown as Block).filter((s) => s.e === i); if (S.length) cov[dist(S[0].p, e.path[0]) < dist(S[S.length - 1].q, e.path[0]) ? 0 : 1] = true; } for (const s of [0, 1]) if (!cov[s] && s !== wet) shoulder(g, m, e, s ? -1 : 1);
  }
  for (const i of own.nodes) { const E = m.nodes[i].edges.map((k) => m.edges[k]).filter((e) => e.open); if (!E.length) continue; const big = E.reduce((a, e) => (e.road > a.road ? e : a)), [col, kind] = roadKind(m, big), R = Math.max(...E.map((e) => e.road / 2 + Math.min(e.walk, 3))) * (E.length > 1 ? 1.04 : 0.8), n = 14; poly(g, Array.from({ length: n }, (_, k) => add(m.nodes[i].at, [Math.cos((k / n) * 6.2832), Math.sin((k / n) * 6.2832)], R)), -0.006, col, kind); }
  if (m.phase > 1) for (const w of m.walks) if (w.kind === 'cross' && own.edges.includes(w.edge) && m.edges[w.edge].open && m.edges[w.edge].cls !== 'alley' && m.nodes[w.node].edges.filter((k) => m.edges[k].open).length > 2) { const e = m.edges[w.edge], a = w.path[0], z = w.path[w.path.length - 1], l = dist(a, z), u = norm(sub(z, a)), n = mul3(left(u), 1.35), t = Math.max(0.3, (l - e.road) / 2 + 0.25), A = add(a, u, t), Z = add(z, u, -t); strip(g, [add(A, n), add(Z, n)], [sub(A, n), sub(Z, n)], 0.02, C.white, 4, 1); }
  if (b.zone === 'pier') { for (const p of m.piers) if (p.block === id) pier(g, m, p); return g; } if (!b.open && b.zone === 'field') { const from = g.c.length; farm(g, O, B, 1, r); for (let i = from; i < g.c.length; i += 3) { const l = (g.c[i] + g.c[i + 1] + g.c[i + 2]) / 3, k = [0.62, 0.62, 0.5]; for (let q = 0; q < 3; q++) g.c[i + q] = (g.c[i + q] * 0.72 + l * 0.28) * k[q]; } /* cùng tông với ruộng xa */ return g; } if (!b.open || b.zone === 'water') return g;
  // vỉa hè quanh khu: bê tông tới mép lô, dải cỏ sát vỉa
  const S = rim(B), n = S.length, pts = S.map((s) => s.p), { out, I } = frameOf(O, B), col = old ? C.path : C.walk, inn = shrink(pts, S.map((s) => m.edges[s.e].road / 2 + m.edges[s.e].walk + 0.9)), K = out.map((_, i) => arc(out, i, 2.6, 4)), ring = round(out, 2.6, 4), kerb = old ? C.log : C.kerb;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; slab(g, [...K[i].slice(K[i].length >> 1), ...K[j].slice(0, (K[j].length >> 1) + 1), inn[j], inn[i]], CURB, col, norm(sub(out[j], out[i])), out[i]); }
  skirt(g, [...ring, ring[0]], 0, CURB, kerb, true); const lip = round(shrink(out, out.map(() => 0.2)), 2.5, 4); strip(g, [...lip, lip[0]], [...ring, ring[0]], CURB + 0.006, kerb, 0);
  { const v0 = shrink(pts, S.map((s) => m.edges[s.e].road / 2 + 0.24)), v1 = shrink(pts, S.map((s) => m.edges[s.e].road / 2 + m.edges[s.e].walk - footWide(m.edges[s.e]))); for (let i = 0; i < n; i++) { const e = m.edges[S[i].e], j = (i + 1) % n; if (e.walk - footWide(e) < 0.45) continue; const bent = (k: number) => { const a = norm(sub(out[k], out[(k + n - 1) % n])), c = norm(sub(out[(k + 1) % n], out[k])); return cross(a, c) > 0.35 ? 5.2 : 0; }, L = dist(v0[i], v0[j]), a = bent(i), z = bent(j); if (L < a + z + 3) continue; const at = (p: Vec[], s: number) => mix(p[i], p[j], s / L); strip(g, [at(v1, a), at(v1, L - z)], [at(v0, a), at(v0, L - z)], CURB + 0.012, C.grass, GRASS); } }
  const z = b.zone, hard = paved(m, b), k = 0.97 + r() * 0.06; poly(g, I, CURB + 0.014, mul(hard ? (z === 'industry' ? C.yardRoad : C.core) : z === 'plaza' || z === 'park' ? C.grass : z === 'graveyard' ? C.wild : C.yard, k), hard ? (z === 'industry' ? 7 : 2) : GRASS);
  const pathCol = old ? C.path : C.brick, kind = old ? 2 : PAVER; for (const w of m.walks) if (w.block === id) strip(g, offset(w.path, z === 'plaza' ? 1.45 : 1.05), offset(w.path, z === 'plaza' ? -1.45 : -1.05), CURB + 0.022, pathCol, kind);
  if (z === 'plaza' || z === 'park') { const [c, R] = roundOf(m, b); poly(g, Array.from({ length: 24 }, (_, i) => add(c, [Math.cos(i * 0.2618), Math.sin(i * 0.2618)], R)), CURB + 0.026, pathCol, kind); }
  for (const l of b.lots) { const h = m.lots[l].building; if (m.lots[l].gone || h < 0 || m.buildings[h].gone) continue; for (const d of m.buildings[h].doors) { const D = m.doors[d], q = dist(D.out, D.at); if (q > 1.2) walkway(g, offset([D.at, D.out], -0.75), offset([D.at, D.out], 0.75), CURB + 0.024, old ? C.path : C.walk); } }
  return g;
}

/** Phần không đổi: đất hai bờ, dốc bờ, ruộng tới chân trời, dải đồi, đường ra khỏi thành phố; mặt nước để riêng */
export function backdropCang(m: CityMap, put: (kind: string, at: Vec, y: number, yaw: number, k: number) => void): { land: Geo; water: Geo; quanh: Quanh } {
  const g = new Geo(), water = new Geo(), s = shoreOf(m), r = rng(8), H = m.half; poly(water, s.sea, LEVEL, [1, 1, 1], 0); poly(water, s.river, LEVEL, [1, 1, 1], 0);
  // dốc bờ: cỏ, cát sỏi rồi chìm xuống nước; chỗ thành phố xây kè thì kè che mất
  for (const l of s.lines) {
    const L = length(l), pts: Vec[] = []; let near0 = 0; for (let t = 0; t < L; ) { const p = along(l, t); pts.push(p); const d = Math.hypot(...p); t += d < H + 120 ? 7 : d < 1400 ? 60 : 500; } pts.push(l[l.length - 1]); const jig = pts.map((p) => (Math.hypot(...p) < H + 120 ? (r() - 0.5) * 0.9 : 0)), at = (k: number) => { const o = offset(pts, k); return o.map((p, i) => mix(p, pts[i], jig[i] / Math.max(1, k) / 2)); }, a = at(-0.4), b = at(1.5), c = at(2.7), d = at(6);
    const under = [...frontsOf(m).values()].map((f) => [f.p, f.d, length(f.p)] as const), hid = (p: Vec) => under.some(([w, k, l]) => { const q = near(p, w); return q.d < k + 0.2 && q.s > 0.5 && q.s < l - 0.5; }); for (let i = 0; i + 1 < pts.length; i++) { if (hid(pts[i]) && hid(pts[i + 1])) continue; g.quad(P(b[i + 1], -0.42), P(b[i], -0.42), P(a[i], -0.02), P(a[i + 1], -0.02), mul(C.sand, 0.92), C.wild); g.quad(P(c[i + 1], LEVEL + 0.1), P(c[i], LEVEL + 0.1), P(b[i], -0.42), P(b[i + 1], -0.42), mul(C.rock, 0.8), mul(C.sand, 0.92)); g.quad(P(d[i + 1], LEVEL - 1.6), P(d[i], LEVEL - 1.6), P(c[i], LEVEL + 0.1), P(c[i + 1], LEVEL + 0.1), C.mud, mul(C.rock, 0.62)); }
    const F = frontsOf(m), wall = [...F.values()].map((f) => f.p); for (let t = 0; t < L; t += 4.5) { const p = along(l, t); near0 = Math.hypot(...p); if (near0 > H + 420) { t += 40; continue; } if (r() < 0.36) continue; const u = norm(sub(along(l, Math.min(L, t + 1)), p)), q = add(p, left(u), 1.6 + r() * 3.2); if (wall.some((w) => near(q, w).d < 15)) continue; put('rock', q, LEVEL + 0.1 + r() * 0.3, r() * 6.28, 0.5 + r() * 1.1); }
  }
  for (const p of m.piers) if (p.kind === 'rock' || p.kind === 'mole') { const a = p.parts[1], ring = [...a, a[0]], L = length(ring), c = a.reduce((x, q) => add(x, q, 1 / a.length), [0, 0] as Vec); for (let t = 0; t < L; t += 2.3) { const q = along(ring, t), o = norm(sub(q, c)); if (p.open && near(q, p.path).d < p.w / 2 + 1.4) continue; put('rock', add(q, o, 0.8 + r() * 3.4), LEVEL + 0.35 + r() * 0.5, r() * 6.28, 0.7 + r() * 1.3); } }
  const roads = m.exits.map((x) => { const q = x.path.length, u = norm(sub(x.path[q - 1], x.path[q - 2])), p: Vec[] = [...x.path]; for (let i = 1; i <= 10; i++) { const s_ = (i / 10) ** 1.5 * 5000; p.push(add(add(x.path[q - 1], u, s_), left(u), Math.sin(i * 1.3) * Math.min(90, s_ * 0.1))); } const e = m.nodes[x.node].edges.map((i) => m.edges[i]).find((o) => o.open), w = e ? e.road / 2 : 3.2; strip(g, offset(p, w + 1.1), offset(p, -w - 1.1), -0.018, mul(C.wild, 0.92), GRASS); strip(g, offset(p, w), offset(p, -w), -0.008, m.phase ? C.road : C.dirt, m.phase ? 7 : 2); return { p, w }; });
  void uAt; return { land: g, water, quanh: around(m, roads, g, put) };
}
