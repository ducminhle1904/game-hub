// Đọc bản đồ của `art` thành thứ mô phỏng cần: hai lưới đường, và danh sách mặt bằng có cửa, có chỗ ngồi đứng nằm.
// Đây là chỗ duy nhất biết khuôn dữ liệu của `art`. Đổi bộ sinh bản đồ thì chỉ sửa file này.
import { blockProps } from '../citygen/dress.ts';
import { area, inside, length, near, segGap } from '../citygen/geo.ts';
import { hash, laneOn, standing, turnOn, walkOn } from '../citygen/live.ts';
import { busPath, slots } from '../citygen/street.ts';
import { lotRect } from '../citygen/town.ts';
import type { Block, Building, CityMap as Art, Spot as ArtSpot, Use } from '../citygen/types.ts';
import { commons } from './commons.ts';
import type { Bay, CityMap, Net, Spot, Vec } from './types.ts';
import { gap, kerb, lane, nearOn, pointOn, q16, sweepNet } from './city.ts';

/** mịn đúng bằng `canon` cuối năm, nên ván nạp lại từ bản đồ không lệch với ván chạy liền */
const fine = (x: number): number => Math.round(x * 1024) / 1024;
/** một mặt bằng: cả toà, hoặc một căn trong chung cư */
export interface Site extends Spot { kind: string; b: number; seats: Partial<Record<Use, number[]>>; /** từ cửa tới một chỗ, trung bình */ deep: number; /** ngoài trời: từng chỗ đứng, chỗ ngồi; `roomy` chỗ đầu cách nhau thoáng, phần sau đứng sát hơn, chỉ dùng khi đông */ nooks?: Spot[]; roomy?: number; /** trong nhà: chỗ đứng cho người không có ghế */ stands?: number[] }
export interface Plan { map: CityMap; sites: Site[]; /** số chỗ ngồi đứng nằm của cả bản đồ */ seats: number }

const NOOKS = 400, CROWD = 700, STANDS = 60, ROOM: Record<string, number> = { fountain: 3.1, well: 3.1, holo: 3.1, stall: 2.2, grave: 0.9, bench: 1 };
/** Chỗ đứng, chỗ ngồi ngoài trời của một khu: mỗi ghế băng hai chỗ, rồi bãi trống cách nhau chừng hai mét rưỡi, tránh cây, đài nước, sạp, nhà. Mỗi chỗ có lối vào riêng từ vỉa hè gần nhất nên không ai phải đi xuyên qua giữa khu */
const nooksOf = (A: Art, map: CityMap, b: Block, onW: boolean[], at: Pick<Spot, 'road' | 'rl' | 'ro'>): { nooks: Spot[]; roomy: number } => {
  const C = commons(A, b.id), hits = (p: [number, number], k: number) => C.solids.some((q) => inside(p, q) || near(p, [...q, q[0]]).d < k), big = C.solids.filter((q) => Math.abs(area(q)) > 3), yard = C.beds.find((q) => q.role === 'choi');
  const P = blockProps(A, b.id).filter((o) => o.model !== 'bench' || !hits([...o.at], 0.5)), lots = b.lots.map((i) => A.lots[i]).filter((l) => l.building >= 0 && standing(A.buildings[l.building])).map(lotRect), out: Spot[] = [], X = b.poly.map((p) => p[0]), Y = b.poly.map((p) => p[1]);
  // `poly` của bản đồ chạy theo tim đường: lòng đường, dải đậu xe và vỉa hè phải chừa ra
  const E = A.edges.filter((e) => e.path.some((q) => q[0] > Math.min(...X) - 20 && q[0] < Math.max(...X) + 20 && q[1] > Math.min(...Y) - 20 && q[1] < Math.max(...Y) + 20));
  const add = (x: number, y: number, seat: boolean, room = seat ? 0.6 : 2): void => {
    const p: Vec = [q16(x), q16(y)]; if (!inside([...p], b.poly) || E.some((e) => near([...p], e.path).d < e.road / 2 + e.walk) || out.some((o) => gap(o, { x: p[0], y: p[1] }) < room) || P.some((o) => !(seat && o.model === 'bench') && gap({ x: o.at[0], y: o.at[1] }, { x: p[0], y: p[1] }) < (ROOM[o.model] ?? 1.1))) return;
    if (!seat && (hits([...p], 0.3) || (yard && gap({ x: yard.p[0], y: yard.p[1] }, { x: p[0], y: p[1] }) < yard.R + 0.3))) return; // sân chơi để cho trẻ con
    if (C.rails.some(([a, z]) => near([...p], [a, z]).d < 0.4) || C.lamps.some((l) => gap({ x: l[0], y: l[1] }, { x: p[0], y: p[1] }) < 0.4)) return;
    const k = kerb(map, p[0], p[1], -1, onW); if (k.stub > 22) return; const q = pointOn(map.walk.path[k.wl], k.wo);
    for (let i = 0; i <= 8; i++) { const c: [number, number] = [p[0] + ((q[0] - p[0]) * i) / 8, p[1] + ((q[1] - p[1]) * i) / 8]; if (lots.some((l) => inside(c, l)) || big.some((l) => inside(c, l))) return; }
    if (C.rails.some(([a, z]) => segGap([...p], [q[0], q[1]], a, z) < 0.05)) return; // từ lối đi bước vào không phải trèo rào
    out.push({ ...at, x: p[0], y: p[1], ...k });
  };
  for (const o of P) if (o.model === 'bench') for (const s of [-0.4, 0.4]) add(o.at[0] + s * Math.cos(o.yaw), o.at[1] + s * Math.sin(o.yaw), true);
  const cells: [k: number, x: number, y: number][] = []; for (let x = Math.min(...X), i = 0; x < Math.max(...X); x += 2.6, i++) for (let y = Math.min(...Y), j = 0; y < Math.max(...Y); y += 2.6, j++) { const h = hash(A.seed, b.id, i, j); cells.push([h, x + ((h & 255) / 255 - 0.5), y + (((h >>> 8) & 255) / 255 - 0.5)]); }
  for (const [, x, y] of cells.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2])) { if (out.length >= NOOKS) break; add(x, y, false); }
  const roomy = out.length; for (const s of [[1.3, 0], [0, 1.3], [1.3, 1.3]]) for (const [, x, y] of cells) { if (out.length >= CROWD) break; add(x + s[0], y + s[1], false, 1.1); }
  return { nooks: out, roomy };
};

/** Chỗ đứng trong nhà cho người không có ghế: rải dọc lối đi dẫn tới các ghế của nơi này, cách nhau và cách ghế ít nhất nửa mét, cách cửa hơn một mét, không đứng trên thang */
const TABLE = new Set<Use>(['eat', 'drink', 'rest']);
/** ghế nào cạnh ghế nào: hai người hẹn nhau ngồi vào đó */
const pairUp = (A: Art, map: CityMap, seats: readonly number[]): void => {
  const S = seats.map((q) => A.spots[q]).filter((s) => TABLE.has(s.use)), far = (a: ArtSpot, b: ArtSpot) => Math.sqrt((a.at[0] - b.at[0]) ** 2 + (a.at[1] - b.at[1]) ** 2) + 9 * Math.abs(a.at[2] - b.at[2]);
  for (const s of S) map.beside[s.id] = S.filter((x) => x !== s && far(x, s) <= 2).sort((a, b) => far(a, s) - far(b, s) || a.id - b.id).map((x) => x.id);
};
const standsOf = (A: Art, b: Building, seats: readonly number[]): number[] => {
  const N = b.nav, deep: number[] = [], used: (readonly number[])[] = seats.map((q) => N[A.spots[q].nav].at), out: [deep: number, n: number, o: number][] = [], seen = new Set<number>(); N.forEach((n, i) => deep.push(i ? deep[n.up] + n.len : 0));
  const clear = (x: number, y: number, z: number, r: number) => !used.some((s) => Math.abs(s[2] - z) < 1 && (s[0] - x) ** 2 + (s[1] - y) ** 2 < r * r);
  for (const q of seats) { const z = N[A.spots[q].nav].at[2]; for (let n = A.spots[q].nav; n > 0 && !seen.has(n) && Math.abs(N[N[n].up].at[2] - z) < 0.05; n = N[n].up) { seen.add(n); const a = N[n], u = N[a.up];
    for (let o = 0.5; o < a.len + 0.25 && out.length < STANDS; o += 0.5) { const k = q16(Math.min(o, a.len)), f = a.len ? k / a.len : 0, x = a.at[0] + (u.at[0] - a.at[0]) * f, y = a.at[1] + (u.at[1] - a.at[1]) * f; if (deep[n] - k < 1.1 || k >= q16(a.len) || !clear(x, y, z, 0.5)) continue; used.push([x, y, z]); out.push([deep[n] - k, n, k]); } } }
  return out.sort((p, q) => p[0] - q[0] || p[1] - q[1]).flatMap(([, n, o]) => [n, o]);
};

/** nối lại hai lưới theo những đường đang mở. `art` tính sẵn mọi đường của thành phố lúc đầy rồi mở dần, nên số hiệu làn, vỉa hè, chỗ rẽ không bao giờ đổi và lộ trình đang đi vẫn đúng */
export const wire = (A: Art, map: CityMap): void => {
  const { walk, ride } = map, L = ride.n; for (const g of [walk, ride]) g.arc = Array.from({ length: g.n }, () => []);
  A.walks.forEach((w, i) => { if (!walkOn(A, w)) return; walk.arc[w.a].push([w.b, walk.len[i], i]); walk.arc[w.b].push([w.a, walk.len[i], i]); });
  A.turns.forEach((t, i) => { if (turnOn(A, t)) ride.arc[t.from].push([t.to, ride.len[L + i] + ride.len[t.to], L + i]); });
  sweepNet(walk, new Set()); sweepNet(ride, new Set(map.blocked));
};
export const plan = (A: Art): Plan => {
  const L = A.lanes.length, W = A.walks, net = (n: number, isLane: boolean, path: Vec[][], len: number[], road: number[], a: number[], b: number[], bend: number[] = []): Net => ({ n, lane: isLane, bend, path, len: len.map(q16), road, a, b, arc: Array.from({ length: n }, () => []), dist: new Float64Array(n * n), next: new Int32Array(n * n) });
  const walk = net(A.walkNodes.length, false, W.map((w) => w.path as Vec[]), W.map((w) => w.len), W.map((w) => w.edge), W.map((w) => w.a), W.map((w) => w.b));
  const ride = net(L, true, [...A.lanes.map((l) => l.path as Vec[]), ...A.turns.map((t) => t.path as Vec[])], [...A.lanes.map((l) => l.len), ...A.turns.map((t) => t.len)], [...A.lanes.map((l) => l.edge), ...A.turns.map((t) => A.lanes[t.from].edge)], [...A.lanes.map((l) => l.id), ...A.turns.map((t) => t.from)], [...A.lanes.map((l) => l.id), ...A.turns.map((t) => t.to)], [...A.lanes.map(() => 0), ...A.turns.map((t) => (t.side === 'straight' ? 0 : t.side === 'back' ? 2 : 1))]);
  const map: CityMap = { era: A.era, seed: A.seed, walk, ride, blocked: [], onEdge: A.edges.map(() => []), tree: A.buildings.map((b) => { const deep: number[] = []; b.nav.forEach((n, i) => deep.push(i ? deep[n.up] + n.len : 0)); return { up: b.nav.map((n) => n.up), len: b.nav.map((n) => n.len), deep }; }), node: A.spots.map((s) => s.nav), beside: A.spots.map(() => []), bays: new Map(), lines: [], lag: [], held: [] }, sites: Site[] = [], onW = A.walks.map((w) => walkOn(A, w)), onL = A.lanes.map((l) => laneOn(A, l)); wire(A, map);
  const free = (kind: string, at: Vec, b?: Block) => { const k = kerb(map, at[0], at[1], -1, onW), l = lane(map, at[0], at[1], onL); sites.push({ kind, b: -1, seats: {}, deep: 0, x: fine(at[0]), y: fine(at[1]), ...l, ...k, ...(b && nooksOf(A, map, b, onW, l)) }); };
  for (const b of A.buildings) {
    if (!standing(b)) continue;
    const d = A.doors[b.doors[0]], len = ride.len[d.lane], spot: Spot = { road: A.lanes[d.lane].edge, x: fine(d.at[0]), y: fine(d.at[1]), wl: d.walk, wo: Math.min(walk.len[d.walk], q16(d.s)), stub: q16(Math.sqrt((d.at[0] - d.out[0]) ** 2 + (d.at[1] - d.out[1]) ** 2)), rl: d.lane, ro: Math.min(len, Math.max(0, q16(d.ls))) };
    const put = (seats: readonly number[], kind: string) => { const cur: Site = { kind, b: b.id, seats: {}, deep: q16(seats.reduce((s, q) => s + A.spots[q].walk, 0) / Math.max(1, seats.length)), stands: standsOf(A, b, seats), ...spot }; for (const q of seats) (cur.seats[A.spots[q].use] ??= []).push(q); if (kind !== 'home' && kind !== 'flats') pairUp(A, map, seats); sites.push(cur); };
    // mỗi căn hộ là một nơi riêng, chung cửa ra đường với cả toà, kể cả căn nằm trên tiệm; tiệm chỉ giữ những chỗ không thuộc căn nào
    for (const h of b.homes) put(A.homes[h].spots, b.kind === 'home' ? 'home' : 'flats');
    if (b.kind !== 'home' && b.kind !== 'flats') put(b.spots.filter((q) => A.spots[q].home < 0), b.kind);
  }
  // chỗ không có nhà: công viên, quảng trường, nghĩa trang, bến tàu, đường ra khỏi thành phố
  for (const b of A.blocks) if (b.open && (b.zone === 'park' || b.zone === 'graveyard' || b.zone === 'plaza')) { const c = b.poly.reduce<[number, number]>((s, p) => [s[0] + p[0] / b.poly.length, s[1] + p[1] / b.poly.length], [0, 0]); free(b.zone, c, b); }
  for (const p of A.piers) if (p.open && p.kind === 'wharf') free('pier', p.path[0]);
  for (const s of slots(A)) { const rl = A.edges[s.edge].lanes[s.side], x = q16(s.at[0]), y = q16(s.at[1]), b: Bay = { id: s.id, road: s.edge, x, y, yaw: s.yaw, ...kerb(map, x, y, s.edge, onW), rl, ro: Math.min(ride.len[rl], q16(nearOn(ride.path[rl], s.at[0], s.at[1])[1])) }; map.bays.set(b.id, b); }
  // trạm buýt là một nơi thật: người đợi đứng thành hàng dọc vỉa hè, lùi vào trong một chút
  const stops = new Map<number, number>(); for (const b of A.buses) if (b.open) for (const i of b.stops) if (!stops.has(i)) {
    const s = A.stops[i], g = walk.path[s.walk], at: Spot = { road: A.lanes[s.lane].edge, x: fine(s.at[0]), y: fine(s.at[1]), wl: s.walk, wo: Math.min(walk.len[s.walk], q16(s.ws)), stub: 0, rl: s.lane, ro: Math.min(ride.len[s.lane], q16(s.s)) }, c = pointOn(ride.path[s.lane], at.ro), d = gap({ x: c[0], y: c[1] }, at) || 1, nooks: Spot[] = [];
    for (let k = 0; k < 16; k++) { const wo = q16(at.wo + (k % 2 ? 1 : -1) * 0.75 * Math.ceil(k / 2)); if (wo < 0 || wo > walk.len[s.walk]) continue; const q = pointOn(g, wo); nooks.push({ ...at, x: q16(q[0] + ((at.x - c[0]) / d) * 0.5), y: q16(q[1] + ((at.y - c[1]) / d) * 0.5), wo, stub: 0.5 }); }
    stops.set(i, sites.length); sites.push({ kind: 'stop', b: -1, seats: {}, deep: 0, ...at, nooks });
  }
  for (const b of A.buses) if (b.open) {
    const p = busPath(A, b), path = p.path.map((q): Vec => [fine(q[0]), fine(q[1])]), n = b.lanes.length, lane = b.lanes.flatMap((l, i) => (b.stops.some((s) => A.stops[s].lane === l) ? [i] : [])), turn = lane.map((x, i) => { let t = 0; for (let k = x; k !== lane[(i + 1) % lane.length]; k = (k + 1) % n) t += ride.bend[L + b.turns[k]]; return t; });
    map.lines.push({ path, len: q16(length(path as [number, number][])), at: p.at.map(q16), sites: lane.map((x) => stops.get(b.stops.find((s) => A.stops[s].lane === b.lanes[x])!)!), lanes: [...b.lanes], turns: b.turns.map((t) => L + t), lane, turn, roads: [...new Set(b.lanes.map((l) => A.lanes[l].edge))], on: [], go: [], stay: 0, loop: 1, n: 1 }); map.lag.push(0); map.held.push(-1);
  }
  for (const n of A.nodes) if (n.gate && n.edges.some((e) => A.edges[e].open)) free('gate', n.at);
  return { map, sites, seats: A.spots.length };
};
