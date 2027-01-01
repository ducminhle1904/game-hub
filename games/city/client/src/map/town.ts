// Đất, lô, nhà. Dùng chung cho lúc lập thành phố (gen.ts) và lúc thành phố thay đổi (grow.ts).
import { CAP, CIVIC, FILL, FLOOR, ROAD, type Fill, type Site } from './data.ts';
import { add, along, closer, cross, dist, dot, gap, inside, left, length, mid, mix, near, norm, overlap, rect, rng, sub } from './geo.ts';
import { furnish, unitsOf } from './interior.ts';
import { ERA_OF, eraNow, eraOf, hash, own } from './live.ts';
import { lookSeed } from './look.ts';
import type { Block, Building, CityMap, Kind, Lot, Side, Vec, Work, Zone } from './types.ts';

export const cenOf = (b: Block) => mid(b.poly);
export const plazaOf = (m: CityMap) => m.blocks.find((b) => b.zone === 'plaza')!;
export const lotRect = (l: Lot) => rect(l.at, [Math.cos(l.yaw), Math.sin(l.yaw)], l.w, l.d);
const PUBLIC = new Set(Object.values(CIVIC).flat().map((s) => s.kind));
export const civic = (_: CityMap, k: Kind) => PUBLIC.has(k);
export const units = (m: CityMap, b: Building) => unitsOf(eraOf(b), b);
const half = (e: { road: number; walk: number }) => e.road / 2 + e.walk;
const lotsOf = (m: CityMap, b: Block) => b.lots.map((i) => m.lots[i]).filter((l) => !l.gone);
/** mọi đoạn đường chạm khu, kể cả chỉ chạm ở một góc: đường rộng ở đó vẫn ăn vào lô */
const around = (m: CityMap, b: Block) => [...new Set(b.edges.flatMap((e) => [m.edges[e].a, m.edges[e].b]).flatMap((n) => m.nodes[n].edges))];
const ground = (m: CityMap, b: Block, near_: number[], q: Vec[]) => {
  for (let i = 0; i < 4; i++) if (!inside(mix(q[i], q[(i + 2) % 4], 0.004), b.poly) || !inside(mix(q[i], q[(i + 1) % 4], 0.5), b.poly)) return false;
  for (const i of near_) if (closer(q, m.edges[i].path, half(m.edges[i]) - 0.03)) return false; return true;
};
/** nền nhà rộng w, tâm ở mét thứ t của mặt phố: lấy dây cung, lùi thêm chỗ đường cong ăn vào */
const seat = (m: CityMap, s: Side, t: number, w: number) => {
  if (t - w / 2 < -0.01 || t + w / 2 > s.len + 0.01) return null; const p = along(s.pts, t - w / 2), q = along(s.pts, t + w / 2), u = norm(sub(q, p)); let run = 0, sag = 0, ed = s.edge[0];
  for (let i = 0; i < s.edge.length; i++) { const l = dist(s.pts[i], s.pts[i + 1]); if (run <= t) ed = s.edge[i]; if (i && run > t - w / 2 && run < t + w / 2) sag = Math.max(sag, dot(sub(s.pts[i], p), left(u))); run += l; }
  return ed < 0 || m.edges[ed].bridge ? null : { base: add(mix(p, q, 0.5), left(u), half(m.edges[ed]) + sag), u, e: m.edges[ed] };
};
function addLot(m: CityMap, id: number, s: Side, t: number, kind: Kind, w: number, d: number, floors: number, back: number, side: number, near_: number[]) {
  const b = m.blocks[id], D = d + back + (back > 1 ? 1.5 : 0.3), L = w + side * 2, S = seat(m, s, t, L); if (!S) return -1; const q = rect(S.base, S.u, L, D); if (!ground(m, b, near_, q) || lotsOf(m, b).some((l) => overlap(q, lotRect(l)))) return -1;
  const lot = m.lots.length; m.lots.push({ id: lot, block: id, at: S.base, yaw: Math.atan2(S.u[1], S.u[0]), w: L, d: D, edge: S.e.id, building: -1, plan: { kind, w, d, floors, back }, gone: false }); own(m, 'blocks', id).lots.push(lot); return lot;
}
/** Chia lô mọi mặt phố còn trống của khu. Gọi lại sau khi gộp lô thì lấp nốt chỗ thừa. */
export function parcel(m: CityMap, id: number) {
  const b = m.blocks[id], list = FILL[eraNow(m)][b.zone]; if (!list) return []; const r = rng(hash(m.seed, id, 6, b.lots.length)), out: number[] = [], near_ = around(m, b);
  const pick = (L: Fill[]) => { let s = 0; for (const f of L) s += f[1]; let x = r() * s; for (const f of L) if ((x -= f[1]) < 0) return f; return L[0]; };
  const big = (s: Side) => (s.edge.some((e) => e >= 0 && m.edges[e].cls === 'main') ? 40 : 0) + s.len; // cạnh dài và đường lớn lấp trước: góc phố thuộc về đường lớn
  for (const s of [...b.sides].sort((p, q) => big(q) - big(p))) for (let t = 0; t < s.len; ) {
    const [kind, , w0, w1, d, f0, f1, back, side] = pick(list), w = Math.round((w0 + r() * (w1 - w0)) * 2) / 2, fl = f0 + Math.floor(r() * (f1 - f0 + 1)); let l = -1;
    for (const [ww, dd, bb] of [[w, d, back], [w0, d - 1, back * 0.5], [w0, d - 2, 0]]) if ((l = addLot(m, id, s, t + ww / 2 + side, kind, ww, dd, fl, bb, side, near_)) >= 0) { t += ww + side * 2 + 0.01; break; }
    if (l < 0) t += 0.7; else out.push(l);
  }
  return out;
}
/** Mở một khu: mở đường quanh nó, chia lô, hoặc trồng công viên. Lô mới đều trống. */
export function openBlock(m: CityMap, id: number, zone: Zone) {
  const b = own(m, 'blocks', id); b.open = true; b.zone = zone; for (const e of b.edges) if (!m.edges[e].open && !m.edges[e].bridge) own(m, 'edges', e).open = true;
  if (zone === 'park' || zone === 'graveyard' || zone === 'plaza') { hub(m, id); return []; } return parcel(m, id);
}
/** nút giữa quảng trường, công viên, nối ra mọi góc phố của khu */
export function hub(m: CityMap, id: number) {
  const b = m.blocks[id], Q = lotsOf(m, b).map(lotRect); let c = cenOf(b); if (Q.some((q) => inside(c, q))) { let best = -1; const ring = [...b.poly, b.poly[0]], c0 = c; for (let i = 0; i < 60; i++) { const p = mix(c0, along(ring, (i / 60) * length(ring)), 0.4); if (Q.some((q) => inside(p, q))) continue; const g = Math.min(...Q.map((q) => gap(q, [p, p]))); if (g > best) { best = g; c = p; } } }
  const n = m.walkNodes.length, ids = new Set<number>(); m.walkNodes.push({ id: n, at: c, walks: [] }); for (const e of b.edges) for (const w of m.edges[e].walks) for (const x of [m.walks[w].a, m.walks[w].b]) if (inside(m.walkNodes[x].at, b.poly)) ids.add(x);
  for (const q of [...ids].sort((x, y) => x - y)) { const path = [m.walkNodes[q].at, c]; if (Q.some((r) => gap(r, path) < 0.3)) continue; const w = m.walks.length; m.walks.push({ id: w, a: q, b: n, path, len: length(path), kind: b.zone === 'plaza' ? 'plaza' : 'path', edge: -1, node: -1, block: id }); own(m, 'walkNodes', q).walks.push(w); own(m, 'walkNodes', n).walks.push(w); }
  return n;
}
/** cửa ra vỉa hè và chỗ xe dừng; gọi lại khi đường trước nhà đổi bề rộng */
export function door(m: CityMap, id: number) {
  const b = m.buildings[id], e = m.edges[m.lots[b.lot].edge], u: Vec = [Math.cos(b.yaw), Math.sin(b.yaw)], dx = b.kind === 'home' ? -b.w * (b.seed % 2 ? 0.2 : 0.03) : 0, at = add(b.at, u, dx), q0 = near(at, e.path), dd = sub(along(e.path, Math.min(e.len, q0.s + 0.5)), along(e.path, Math.max(0, q0.s - 0.5))), L = cross(dd, sub(at, q0.at)) > 0, w = m.walks[e.walks[L ? 0 : 1]], q = near(at, w.path), lane = m.lanes[e.lanes[L ? 1 : 0]], ln = near(at, lane.path);
  const v = { building: id, at, out: q.at, walk: w.id, s: q.s, lane: lane.id, ls: ln.s }; if (b.doors.length) Object.assign(own(m, 'doors', b.doors[0]), v); else { const n = m.doors.length; m.doors.push({ id: n, ...v }); own(m, 'buildings', id).doors.push(n); }
}
/** Dựng nhà trên lô trống. `bare`: chưa bày nội thất vì số tầng còn chỉnh. */
export function erect(m: CityMap, lot: number, kind: Kind, floors: number, work: Work | null, bare = false) {
  const l = m.lots[lot], p = l.plan, id = m.buildings.length, at = add(l.at, left([Math.cos(l.yaw), Math.sin(l.yaw)]), p.back), seed = lookSeed(m, kind, at, hash(m.seed, lot, m.log.length, 9) % 1e9); m.buildings.push({ id, lot, kind, at, yaw: l.yaw, w: p.w, d: p.d, floors, h: floors * FLOOR[eraNow(m)], phase: m.phase, seed, doors: [], rooms: [], spots: [], items: [], homes: [], nav: [], posts: 0, work, gone: false });
  own(m, 'lots', lot).building = id; if (!bare) { door(m, id); furnish(m, own(m, 'buildings', id)); } return id;
}
/** chỗ cũ trong nhà hết dùng: số hiệu để lại, nhà bỏ khỏi danh sách */
function clear(m: CityMap, b: Building) { for (const s of b.spots) own(m, 'spots', s).gone = true; for (const h of b.homes) own(m, 'homes', h).gone = true; b.rooms = []; b.spots = []; b.items = []; b.homes = []; b.posts = 0; }
export function raze(m: CityMap, id: number) { const b = own(m, 'buildings', id); clear(m, b); b.gone = true; b.work = null; own(m, 'lots', b.lot).building = -1; }
export function raise(m: CityMap, id: number, floors: number) { const b = own(m, 'buildings', id), was = b.floors; b.floors = floors; b.h = floors * FLOOR[eraOf(b)]; b.work = { op: 'raise', stage: 0, floors: was }; furnish(m, b, was); }
export function convert(m: CityMap, id: number, kind: Kind) { const b = own(m, 'buildings', id); clear(m, b); b.kind = kind; b.phase = m.phase; b.h = b.floors * FLOOR[eraNow(m)]; b.work = { op: 'convert', stage: 0, floors: 0 }; door(m, id); furnish(m, b); }

export interface Spec { block: number; side: number; t: number; k: number; score: number; raze: number[] }
/** Tìm chỗ cho công trình công cộng. Đè lên nhà dân được nhưng trừ điểm theo số căn mất; không đè nhà công cộng khác. */
export function siteOf(m: CityMap, s: Site, R: number): Spec | null {
  const plaza = plazaOf(m), C = cenOf(plaza), same = m.buildings.filter((b) => b.kind === s.kind && !b.gone), smoky = m.blocks.filter((b) => b.zone === 'industry').map(cenOf), smoke = (p: Vec) => (smoky.length ? Math.min(...smoky.map((c) => dist(c, p))) : R); let best: Spec | null = null;
  // viện, trường và xưởng không bao giờ ở sát nhau, dù hết chỗ
  const foul = m.buildings.filter((b) => !b.gone && (s.kind === 'factory' ? b.kind === 'hospital' || b.kind === 'school' : (s.kind === 'hospital' || s.kind === 'school') && b.kind === 'factory')).map((b) => b.at);
  // mặt quảng trường chật thì thu nhỏ nhà trước khi chịu dời đi chỗ khác; không vùng nào vừa thì cho cả vùng khác
  const tries: [front: boolean, loose: boolean, k: number][] = [...(s.plaza ? ([[true, true, 1], [true, true, 0.86], [true, true, 0.72]] as [boolean, boolean, number][]) : []), [false, false, 1], [false, true, 1], [false, true, 0.84]];
  for (const [front, loose, k] of tries) { if (best) break; const w = s.w * k, d = s.d * k, D = d + s.back + (s.back > 1 ? 1.5 : 0.3); for (const b of m.blocks) {
    if (!b.open || b.zone === 'water' || b.zone === 'park' || b.zone === 'graveyard' || (b.zone === 'plaza' && s.kind !== 'hall' && s.kind !== 'market')) continue; const z = s.zone[b.zone] ?? (loose ? 0.05 : 0); if (!z && !(s.plaza && (b.zone === 'plaza' || loose))) continue; const near_ = around(m, b), L = lotsOf(m, b);
    b.sides.forEach((q, qi) => { for (let t = w / 2 + 0.5; t <= q.len - w / 2 - 0.49; t += front ? 1 : 2) {
      const S = seat(m, q, t, w + 1); if (!S) continue; const { base, u, e } = S, onPlaza = plaza.edges.includes(e.id) && b !== plaza; if ((front && !onPlaza) || foul.some((p) => dist(p, base) < 52)) continue; const r = dist(base, C) / R, far = same.length ? Math.min(...same.map((x) => dist(x.at, base))) / R : 1;
      let score = z * 2 + s.main * (e.cls === 'main' ? 1 : 0) - Math.abs(r - s.r) * 2.4 + s.clean * Math.min(1, smoke(base) / R) * 1.6 + Math.min(far, 0.8) * 2 + (s.plaza && onPlaza ? 3 : 0) - Math.abs(t / q.len - 0.5) * 0.4 + (e.cls === 'alley' && s.kind !== 'tavern' ? -1 : 0);
      if (best && score <= best.score) continue; const Q = rect(base, u, w + 1, D); if (!ground(m, b, near_, Q)) continue; const hit = L.filter((l) => overlap(Q, lotRect(l))), old = hit.filter((l) => l.building >= 0).map((l) => m.buildings[l.building]); if (old.some((x) => civic(m, x.kind) || x.work)) continue;
      score -= old.reduce((a, x) => a + 0.12 + 0.3 * units(m, x), 0); if (!best || score > best.score) best = { block: b.id, side: qi, t, k, score, raze: old.map((x) => x.id) };
    } });
  } }
  return best;
}
/** Chỗ gộp lô quanh nhà `id` cho loại `kind`: nền nhà mới vừa đất, không đè nhà công cộng hay nhà đang thi công. */
export function mergeAt(m: CityMap, id: number, f: Fill, floors: number) {
  const x = m.buildings[id], l = m.lots[x.lot], b = m.blocks[l.block], near_ = around(m, b), L = lotsOf(m, b); let side = -1, t = 0, best = 1e9; b.sides.forEach((s, i) => { const q = near(l.at, s.pts); if (q.d < best) { best = q.d; side = i; t = q.s; } }); const s = b.sides[side];
  for (const [w, d, back] of [[f[3], f[4], f[7]], [f[2], f[4], f[7]], [f[2], f[4] - 1, f[7] * 0.4]]) for (const o of [0, w * 0.25, -w * 0.25, w * 0.45, -w * 0.45]) {
    const S = seat(m, s, t + o, w + 1); if (!S) continue; const Q = rect(S.base, S.u, w + 1, d + back + (back > 1 ? 1.5 : 0.3)), hit = L.filter((k) => overlap(Q, lotRect(k))), old = hit.filter((k) => k.building >= 0).map((k) => m.buildings[k.building]); if (hit.length > 5 || old.some((k) => civic(m, k.kind) || k.work) || !ground(m, b, near_, Q)) continue;
    return { step: { op: 'merge', block: b.id, side, t: t + o, kind: f[0], w, d, back, floors } as const, raze: old.map((k) => k.id) };
  } return null;
}
/** Dựng công trình công cộng ở chỗ đã chọn: phá nhà vướng, gộp lô, lấp nốt đất thừa bằng lô mới. */
export function placeCivic(m: CityMap, s: Pick<Site, 'kind' | 'w' | 'd' | 'floors' | 'back'>, p: { block: number; side: number; t: number; k: number }, work: Work | null, bare = false) {
  const b = m.blocks[p.block], near_ = around(m, b), w = s.w * p.k, d = s.d * p.k, S = seat(m, b.sides[p.side], p.t, w + 1)!, Q = rect(S.base, S.u, w + 1, d + s.back + (s.back > 1 ? 1.5 : 0.3)), hit = lotsOf(m, b).filter((l) => overlap(Q, lotRect(l)));
  for (const l of hit) { if (l.building >= 0) raze(m, l.building); own(m, 'lots', l.id).gone = true; } const lot = addLot(m, p.block, b.sides[p.side], p.t, s.kind, w, d, s.floors, s.back, 0.5, near_); if (lot < 0) throw new Error(`không đặt được ${s.kind}`);
  const id = erect(m, lot, s.kind, s.floors, work, bare); if (hit.length) parcel(m, p.block); return id;
}
/** Mở rộng lòng đường: trước hết lên bề rộng của chặng này, đủ rồi thì lên một cấp. Mép ngoài vỉa hè giữ nguyên nên không đụng nhà nào: vỉa hè hẹp lại. */
export const wider = (m: CityMap, id: number) => { const e = m.edges[id], up = e.cls === 'alley' ? 'street' : e.cls === 'street' ? 'main' : null; for (const cls of [e.cls, up] as (typeof e.cls | null)[]) { if (!cls) continue; const [road, , speed] = ROAD[eraNow(m)][cls], walk = (e.road + e.walk * 2 - road) / 2; if (road > e.road + 0.3 && walk >= 1) return { cls, road, walk, speed } as const; } return null; };
/** lô có đủ bề ngang cho loại nhà này không */
export const fits = (m: CityMap, k: Kind, w: number) => w >= (k === 'office' ? 9 : 0) && w >= Math.min(...(k === 'office' ? [9] : []), ...Object.values(FILL[eraNow(m)]).flat().filter((f) => f[0] === k).map((f) => f[2]));
export const capOf = (_: CityMap, b: { kind: Kind; floors: number; phase: Building['phase'] }) => CAP[ERA_OF[b.phase]][b.kind] ?? b.floors;
