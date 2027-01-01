// Mặt đường: làn, lối đi, ô đậu xe, đường xe buýt. Suy từ bản đồ lúc này, không lưu; số hiệu ô đậu cố định vì tính từ đường, bên và thứ tự.
import { CLEAR, ROAD, SLOT, STOP } from './data.ts';
import { add, along, cross, dist, dot, left, length, near, norm, overlap, rect, sub } from './geo.ts';
import type { Bus, CityMap, Edge, Vec } from './types.ts';

/** tim làn cách tim đường */ export const laneOff = (e: Pick<Edge, 'road' | 'park'>) => (e.road / 2 - e.park) / 2;
/** tim lối đi cách tim đường. Không đổi khi mở lòng đường, vì lối đi nằm sát mép lô */ export const footOf = (e: Pick<Edge, 'road' | 'walk' | 'cls'>) => e.road / 2 + e.walk - Math.min(e.walk, ROAD.modern[e.cls][1]) / 2;
/** xe buýt của `render`: dài, rộng, trục trước, trục sau tính từ giữa thân */ export const BUS = { len: 10.7, wide: 2.34, f: 3.29, r: -3.205 };

/** rời trạm: trục trước lách hết dải đậu trong bấy nhiêu mét, đủ gấp để không quẹt xe đậu cách đuôi trạm 4,3 m */ const OUT = 8.5;
/** đi thẳng ít nhất bấy nhiêu mét trước và sau cung rẽ, để đường đi không gãy ở chỗ nối */ const JOIN = 5;

/** Ô đậu xe. `side` 0: bên phải khi đi từ `a` tới `b` của đường. */
export interface Slot { id: number; edge: number; side: 0 | 1; at: Vec; yaw: number; /** nhà có cửa gần nhất, -1 nếu xa quá 20 m */ building: number }
export function slotsOf(m: CityMap, id: number): Slot[] {
  const e = m.edges[id], out: Slot[] = []; if (!e.open || !e.park || e.bridge || !e.cars) return out; const live = new Set(m.buses.filter((b) => b.open).flatMap((b) => b.stops)), doors = m.doors.filter((d) => !m.buildings[d.building].gone && m.lanes[d.lane].edge === id);
  for (const side of [0, 1] as const) {
    const l = m.lanes[e.lanes[side]], off = e.road / 2 - e.park / 2 - laneOff(e), D = doors.filter((d) => d.lane === l.id), S = m.stops.filter((s) => s.lane === l.id && live.has(s.id));
    /** chỗ phố gãy góc trên 7 độ: mũi và đuôi xe dài quét ra dải đậu */ const bend: number[] = []; { let run = 0; for (let i = 1; i + 1 < l.path.length; i++) { run += dist(l.path[i - 1], l.path[i]); if (Math.abs(cross(norm(sub(l.path[i], l.path[i - 1])), norm(sub(l.path[i + 1], l.path[i])))) > 0.12) bend.push(run); } }
    for (let i = 0, s = CLEAR + SLOT / 2; s + SLOT / 2 <= l.len - CLEAR; i++, s += SLOT) {
      // cửa bệnh viện, trạm cứu hoả chừa 12 m; trạm buýt chừa đủ chỗ vào, đỗ, ra
      if (D.some((d) => (m.buildings[d.building].kind === 'hospital' || m.buildings[d.building].kind === 'fire') && Math.abs(d.ls - s) < 6 + SLOT / 2)) continue; if (S.some((q) => s + SLOT / 2 > q.s - STOP[1] / 2 - STOP[0] + 0.01 && s - SLOT / 2 < q.s + STOP[1] / 2 + STOP[2] - 0.01)) continue;
      if (bend.some((v) => Math.abs(v - s) < SLOT / 2 + 4)) continue;
      const d = norm(sub(along(l.path, s + 1.5), along(l.path, s - 1.5))), at = add(along(l.path, s), left(d), -off); let b = -1, best = 20; for (const q of D) { const v = Math.abs(q.ls - s); if (v < best) { best = v; b = q.building; } } out.push({ id: id * 128 + side * 64 + i, edge: id, side, at, yaw: Math.atan2(d[1], d[0]), building: b });
    }
  } return out;
}
export const slots = (m: CityMap) => m.edges.flatMap((e) => slotsOf(m, e.id));

/** Đường đi của trục trước xe buýt, một vòng kín, kể cả tạt vào trạm và lách ra trước khi rẽ phải. `at[i]`: mét thứ mấy trên đường ấy thì dừng ở trạm thứ i của tuyến. */
export function busPath(m: CityMap, bus: Bus): { path: Vec[]; at: number[] } {
  const n = bus.lanes.length, stops = bus.stops.map((i) => m.stops[i]), ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); }, seg: Vec[][] = [], halt: (Vec | null)[] = [];
  bus.lanes.forEach((id, i) => {
    const l = m.lanes[id], e = m.edges[l.edge], before = m.turns[bus.turns[(i + n - 1) % n]].side, after = m.turns[bus.turns[i]].side, swing = Math.max(0, laneOff(e) - BUS.wide / 2 - 0.1), dock = e.road / 2 - laneOff(e) - BUS.wide / 2 - 0.3, stop = stops.find((q) => q.lane === id), sf = stop ? stop.s + BUS.f : 0, P: Vec[] = [];
    const g = (s: number) => (before === 'right' ? swing * (1 - ease((s - JOIN) / (stop ? 8 : 14))) : 0) + (after === 'right' ? swing * ease((s - l.len + 14 + JOIN) / 14) : 0) - (stop ? dock * ease((s - stop.s + 16.35) / 13) * (1 - ease((s - sf) / OUT)) : 0);
    const N = Math.max(2, Math.ceil(l.len)); for (let j = 0; j <= N; j++) { const s = (l.len * j) / N, p = along(l.path, s), d = norm(sub(along(l.path, Math.min(l.len, s + 0.4)), along(l.path, Math.max(0, s - 0.4)))); P.push(add(p, left(d), g(s))); } seg.push(P); if (stop) halt[i] = P[Math.round((sf / l.len) * N)] ?? null;
  });
  const arcs: Vec[][] = [];
  for (let i = 0; i < n; i++) {
    const A = seg[i], B = seg[(i + 1) % n], u = norm(sub(A[A.length - 1], A[A.length - 2])), v = norm(sub(B[1], B[0])), s = cross(u, v), f = dot(u, v), a = A[A.length - 1], b = B[0]; if (Math.abs(s) < 0.2 && f > 0) { arcs.push([]); continue; }
    const X = add(a, u, cross(sub(b, a), v) / s), ang = Math.atan2(Math.abs(s), f), r = s < 0 ? 9 : Math.min(15, Math.max(9, (Math.max(dist(a, X), dist(b, X)) + 3) / Math.tan(ang / 2))), t = r * Math.tan(ang / 2); while (A.length > 2 && dot(sub(X, A[A.length - 1]), u) < t) A.pop(); while (B.length > 2 && dot(sub(B[0], X), v) < t) B.shift();
    const side = s > 0 ? 1 : -1, C = add(add(X, u, -t), left(u), side * r), q: Vec[] = []; for (let j = 0; j <= 12; j++) { const w = (ang * j) / 12, c = Math.cos(w), z = Math.sin(w) * side, e = add([0, 0], left(u), -side); q.push(add(C, [e[0] * c - e[1] * z, e[0] * z + e[1] * c], r)); } arcs.push(q);
  }
  const path: Vec[] = []; for (let i = 0; i < n; i++) path.push(...seg[i], ...arcs[i]); path.push(path[0]); return { path, at: bus.lanes.flatMap((_, i) => (halt[i] ? [near(halt[i]!, path).s] : [])) };
}
/** Cho xe chạy hết tuyến, trục sau bị trục trước kéo theo. `curb`: bánh và sườn chờm ra ngoài lòng đường nhiều nhất bao nhiêu mét (bo vỉa 2,6 m); `cars`: chạm bao nhiêu xe đang đậu; `steer`: bẻ lái gấp nhất, độ (buýt chịu được 45 tới 50); `worst`: mét thứ mấy thì lỗi, để dò. */
export function busSweep(m: CityMap, bus: Bus, bo = 2.6) {
  const { path, at } = busPath(m, bus), L = length(path), E = [...new Set(bus.lanes.map((l) => m.lanes[l].edge))].flatMap((e) => [m.edges[e].a, m.edges[e].b]).flatMap((n) => m.nodes[n].edges), edges = [...new Set(E)].map((e) => m.edges[e]).filter((e) => e.open), cars = edges.flatMap((e) => slotsOf(m, e.id)).map((s) => { const u: Vec = [Math.cos(s.yaw), Math.sin(s.yaw)]; return { at: s.at, q: rect(add(s.at, left(u), -0.95), u, 5.4, 1.9) }; });
  const nodes = [...new Set(edges.flatMap((e) => [e.a, e.b]))].map((n) => m.nodes[n]); let close = edges, last: Vec = [1e9, 0]; const out = (p: Vec) => {
    let best = Infinity; for (const e of close) { const d = near(p, e.path).d - e.road / 2; if (d < best) best = d; if (best <= 0) return 0; }
    // góc phố bo tròn: phần lõm thêm vào góc
    for (const n of nodes) { if (dist(n.at, p) > 26) continue; const S = n.edges.map((i) => m.edges[i]).filter((e) => e.open).map((e) => ({ e, u: e.a === n.id ? norm(sub(e.path[1], e.path[0])) : norm(sub(e.path[e.path.length - 2], e.path[e.path.length - 1])) })); for (let i = 0; i < S.length; i++) for (let j = 0; j < S.length; j++) { if (i === j) continue; const a = S[i], b = S[j], s = cross(a.u, b.u), c = dot(a.u, b.u); if (s < 0.2) continue; const k = a.e.road / 2 + bo, q = b.e.road / 2 + bo, C = add(add(n.at, a.u, (q + k * c) / s), left(a.u), k), da = cross(a.u, sub(p, n.at)), db = -cross(b.u, sub(p, n.at)); if (da > 0 && da < k && db > 0 && db < q) best = Math.min(best, Math.max(0, bo - dist(p, C))); } } return best;
  };
  const base = BUS.f - BUS.r, F = (s: number) => along(path, ((s % L) + L) % L); let worst = 0, rear = F(-base), curb = 0, hit = 0, steer = 0; const struck = new Set<number>();
  for (let s = 0.25; s < L + 40; s += 0.25) { const f = F(s), d = norm(sub(f, rear)); rear = add(f, d, -base); if (s < 40) continue; { const v = norm(sub(F(s + 0.4), F(s - 0.4))); steer = Math.max(steer, Math.abs(Math.atan2(cross(d, v), dot(d, v)))); } if (dist(last, f) > 6) { last = f; close = edges.filter((e) => near(f, e.path).d < 24); } const n = left(d), P = (z: number, x: number) => add(add(rear, d, z - BUS.r), n, x); for (const z of [BUS.r, 0, BUS.f]) for (const x of [-BUS.wide / 2, BUS.wide / 2]) { const o = out(P(z, x)); if (o > curb) { curb = o; worst = s; } } const body = rect(P(0, -BUS.wide / 2), d, BUS.len, BUS.wide), c = P(0, 0); cars.forEach((q, i) => { if (!struck.has(i) && dist(q.at, c) < 9 && overlap(body, q.q, 0.05)) { struck.add(i); hit++; worst = s; } }); }
  return { curb, cars: hit, len: L, at, worst: worst % L, steer: (steer * 180) / Math.PI };
}
