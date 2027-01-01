// Đọc bản đồ của `art` thành thứ mô phỏng cần: hai lưới đường, và danh sách mặt bằng có cửa, có chỗ ngồi đứng nằm.
// Đây là chỗ duy nhất biết khuôn dữ liệu của `art`. Đổi bộ sinh bản đồ thì chỉ sửa file này.
import { blockProps } from '../citygen/dress.ts';
import { area, inside, length, near, segGap } from '../citygen/geo.ts';
import { apply } from '../citygen/grow.ts';
import { hash, laneOn, spotOn, standing, turnOn, walkOn } from '../citygen/live.ts';
import { busPath, slotsOf } from '../citygen/street.ts';
import { lotRect } from '../citygen/town.ts';
import type { Block, Building, Bus, CityMap as Art, Spot as ArtSpot, Step, Use } from '../citygen/types.ts';
import { commons } from './commons.ts';
import type { Bay, CityMap, Line, Net, Spot, Tree, Vec } from './types.ts';
import { gap, kerb, lane, nearOn, pointOn, q16, sweepNet } from './city.ts';

/** mịn đúng bằng `canon` cuối năm, nên ván nạp lại từ bản đồ không lệch với ván chạy liền */
const fine = (x: number): number => Math.round(x * 1024) / 1024;
/** một mặt bằng: cả toà, hoặc một căn trong chung cư */
export interface Site extends Spot { kind: string; /** là gì trên bản đồ, không đổi cả đời: h căn hộ, b cả toà, k khu, p bến, s trạm buýt, g cổng */ key: string; b: number; /** đã phá, hoặc căn hộ mất đi khi cả toà đổi việc */ gone?: true; seats: Partial<Record<Use, number[]>>; /** từ cửa tới một chỗ, trung bình */ deep: number; /** ngoài trời: từng chỗ đứng, chỗ ngồi; `roomy` chỗ đầu cách nhau thoáng, phần sau đứng sát hơn, chỉ dùng khi đông */ nooks?: Spot[]; roomy?: number; /** trong nhà: chỗ đứng cho người không có ghế */ stands?: number[] }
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
export const wire = (map: CityMap): void => {
  const A = map.art, fresh = (g: Net): Net => ({ ...g, arc: Array.from({ length: g.n }, () => []), dist: new Float64Array(g.n * g.n), next: new Int32Array(g.n * g.n) }), walk = (map.walk = fresh(map.walk)), ride = (map.ride = fresh(map.ride)), L = ride.n;
  A.walks.forEach((w, i) => { if (!walkOn(A, w)) return; walk.arc[w.a].push([w.b, walk.len[i], i]); walk.arc[w.b].push([w.a, walk.len[i], i]); });
  A.turns.forEach((t, i) => { if (turnOn(A, t)) ride.arc[t.from].push([t.to, ride.len[L + i] + ride.len[t.to], L + i]); });
  sweepNet(walk, new Set()); sweepNet(ride, new Set(map.blocked));
};
const NONE = new Float64Array(0), net = (n: number, lane: boolean, path: Vec[][], len: number[], road: number[], a: number[], b: number[], bend: number[] = []): Net => ({ n, lane, bend, path, len: len.map(q16), road, a, b, arc: [], dist: NONE, next: new Int32Array(0) });
const walkNet = (A: Art): Net => { const W = A.walks; return net(A.walkNodes.length, false, W.map((w) => w.path as Vec[]), W.map((w) => w.len), W.map((w) => w.edge), W.map((w) => w.a), W.map((w) => w.b)); };
const rideNet = (A: Art): Net => net(A.lanes.length, true, [...A.lanes.map((l) => l.path as Vec[]), ...A.turns.map((t) => t.path as Vec[])], [...A.lanes.map((l) => l.len), ...A.turns.map((t) => t.len)], [...A.lanes.map((l) => l.edge), ...A.turns.map((t) => A.lanes[t.from].edge)], [...A.lanes.map((l) => l.id), ...A.turns.map((t) => t.from)], [...A.lanes.map((l) => l.id), ...A.turns.map((t) => t.to)], [...A.lanes.map(() => 0), ...A.turns.map((t) => (t.side === 'straight' ? 0 : t.side === 'back' ? 2 : 1))]);
const treeOf = (b: Building): Tree => { const deep: number[] = []; b.nav.forEach((n, i) => deep.push(i ? deep[n.up] + n.len : 0)); return { up: b.nav.map((n) => n.up), len: b.nav.map((n) => n.len), deep }; };

/** cửa một toà. Phố cấm xe thì xe chỉ tới được làn gần nhất còn chạy */
const frontOf = (map: CityMap, b: Building, onL: boolean[]): Spot => {
  const A = map.art, d = A.doors[b.doors[0]], { walk, ride } = map, x = fine(d.at[0]), y = fine(d.at[1]), car = onL[d.lane] ? { rl: d.lane, ro: Math.min(ride.len[d.lane], Math.max(0, q16(d.ls))) } : lane(map, x, y, onL);
  return { road: A.lanes[d.lane].edge, x, y, wl: d.walk, wo: Math.min(walk.len[d.walk], q16(d.s)), stub: q16(Math.sqrt((d.at[0] - d.out[0]) ** 2 + (d.at[1] - d.out[1]) ** 2)), rl: car.rl, ro: car.ro };
};
/** Mỗi căn hộ là một nơi riêng, chung cửa ra đường với cả toà, kể cả căn nằm trên tiệm; tiệm chỉ giữ những chỗ không thuộc căn nào. Tầng đang thi công chưa có chỗ nào dùng được */
const unitsIn = (map: CityMap, b: Building, onL: boolean[]): Site[] => {
  const A = map.art, spot = frontOf(map, b, onL), out: Site[] = [];
  const put = (all: readonly number[], kind: string, key: string): void => { const seats = all.filter((q) => spotOn(A, A.spots[q])), cur: Site = { kind, key, b: b.id, seats: {}, deep: q16(seats.reduce((s, q) => s + A.spots[q].walk, 0) / Math.max(1, seats.length)), stands: standsOf(A, b, seats), ...spot }; for (const q of seats) (cur.seats[A.spots[q].use] ??= []).push(q); if (kind !== 'home' && kind !== 'flats') pairUp(A, map, seats); out.push(cur); };
  for (const h of b.homes) put(A.homes[h].spots, b.kind === 'home' ? 'home' : 'flats', `h${h}`);
  if (b.kind !== 'home' && b.kind !== 'flats') put(b.spots.filter((q) => A.spots[q].home < 0), b.kind, `b${b.id}`);
  return out;
};
/** chỗ không có nhà: công viên, quảng trường, nghĩa trang, bến tàu, đường ra khỏi thành phố */
const openAt = (map: CityMap, kind: string, key: string, at: Vec, onW: boolean[], onL: boolean[], b?: Block): Site => { const k = kerb(map, at[0], at[1], -1, onW), l = lane(map, at[0], at[1], onL); return { kind, key, b: -1, seats: {}, deep: 0, x: fine(at[0]), y: fine(at[1]), ...l, ...k, ...(b && nooksOf(map.art, map, b, onW, l)) }; };
const YARD = new Set(['park', 'graveyard', 'plaza']);
const yardOf = (map: CityMap, b: Block, onW: boolean[], onL: boolean[]): Site => openAt(map, b.zone, `k${b.id}`, b.poly.reduce<[number, number]>((s, p) => [s[0] + p[0] / b.poly.length, s[1] + p[1] / b.poly.length], [0, 0]), onW, onL, b);
const baysOn = (map: CityMap, edge: number, onW: boolean[]): Bay[] => { const A = map.art, { ride } = map; return slotsOf(A, edge).map((s) => { const rl = A.edges[s.edge].lanes[s.side], x = q16(s.at[0]), y = q16(s.at[1]); return { id: s.id, road: s.edge, x, y, yaw: s.yaw, ...kerb(map, x, y, s.edge, onW), rl, ro: Math.min(ride.len[rl], q16(nearOn(ride.path[rl], s.at[0], s.at[1])[1])) }; }); };
/** trạm buýt là một nơi thật: người đợi đứng thành hàng dọc vỉa hè, lùi vào trong một chút */
const stopSite = (map: CityMap, i: number): Site => {
  const A = map.art, { walk, ride } = map, s = A.stops[i], g = walk.path[s.walk], at: Spot = { road: A.lanes[s.lane].edge, x: fine(s.at[0]), y: fine(s.at[1]), wl: s.walk, wo: Math.min(walk.len[s.walk], q16(s.ws)), stub: 0, rl: s.lane, ro: Math.min(ride.len[s.lane], q16(s.s)) }, c = pointOn(ride.path[s.lane], at.ro), d = gap({ x: c[0], y: c[1] }, at) || 1, nooks: Spot[] = [];
  for (let k = 0; k < 16; k++) { const wo = q16(at.wo + (k % 2 ? 1 : -1) * 0.75 * Math.ceil(k / 2)); if (wo < 0 || wo > walk.len[s.walk]) continue; const q = pointOn(g, wo); nooks.push({ ...at, x: q16(q[0] + ((at.x - c[0]) / d) * 0.5), y: q16(q[1] + ((at.y - c[1]) / d) * 0.5), wo, stub: 0.5 }); }
  return { kind: 'stop', key: `s${i}`, b: -1, seats: {}, deep: 0, ...at, nooks };
};
const lineOf = (map: CityMap, b: Bus): Line => {
  const A = map.art, { ride, sites } = map, L = ride.n, p = busPath(A, b), path = p.path.map((q): Vec => [fine(q[0]), fine(q[1])]), n = b.lanes.length, lane = b.lanes.flatMap((l, i) => (b.stops.some((s) => A.stops[s].lane === l) ? [i] : [])), turn = lane.map((x, i) => { let t = 0; for (let k = x; k !== lane[(i + 1) % lane.length]; k = (k + 1) % n) t += ride.bend[L + b.turns[k]]; return t; });
  return { bus: b.id, path, len: q16(length(path as [number, number][])), at: p.at.map(q16), sites: lane.map((x) => { const key = `s${b.stops.find((s) => A.stops[s].lane === b.lanes[x])!}`; return sites.findIndex((s) => s.key === key); }), lanes: [...b.lanes], turns: b.turns.map((t) => L + t), lane, turn, roads: [...new Set(b.lanes.map((l) => A.lanes[l].edge))], on: [], go: [], stay: 0, loop: 1, n: 1 };
};
export const plan = (A: Art): Plan => {
  const sites: Site[] = [], map: CityMap = { era: A.era, seed: A.seed, art: A, sites, walk: walkNet(A), ride: rideNet(A), blocked: [], onEdge: A.edges.map(() => []), tree: A.buildings.map(treeOf), node: A.spots.map((s) => s.nav), beside: A.spots.map(() => []), bays: new Map(), lines: [], lag: [], held: [] }, onW = A.walks.map((w) => walkOn(A, w)), onL = A.lanes.map((l) => laneOn(A, l)); wire(map);
  for (const b of A.buildings) if (standing(b)) sites.push(...unitsIn(map, b, onL));
  for (const b of A.blocks) if (b.open && YARD.has(b.zone)) sites.push(yardOf(map, b, onW, onL));
  for (const p of A.piers) if (p.open && p.kind === 'wharf') sites.push(openAt(map, 'pier', `p${p.id}`, p.path[0], onW, onL));
  for (const e of A.edges) for (const b of baysOn(map, e.id, onW)) map.bays.set(b.id, b);
  for (const b of A.buses) if (b.open) for (const i of b.stops) if (!sites.some((s) => s.key === `s${i}`)) sites.push(stopSite(map, i));
  for (const b of A.buses) if (b.open) { map.lines.push(lineOf(map, b)); map.lag.push(0); map.held.push(-1); }
  for (const n of A.nodes) if (n.gate && n.edges.some((e) => A.edges[e].open)) sites.push(openAt(map, 'gate', `g${n.id}`, n.at, onW, onL));
  return { map, sites, seats: A.spots.length };
};

/** một việc làm đổi những gì, theo số thứ tự trong `map.sites`. `roads`: phải nối lại lưới đường. `lines`: tuyến buýt đổi đường, phải lập lại bảng giờ */
export interface Shift { added: number[]; changed: number[]; gone: number[]; roads: boolean; lines: boolean }
const fresh = (now: readonly unknown[], was: readonly unknown[]): number[] => { const o: number[] = []; now.forEach((x, i) => { if (x !== was[i]) o.push(i); }); return o; };
/** Áp một việc của `art` rồi đọc lại đúng những gì vừa đổi. Không sửa mảng cũ, nên ai giữ bản đồ trước đó vẫn đọc đúng bản cũ. Lưới đường nối lại sau bằng `wire`, để phát lại cả trăm việc chỉ phải nối một lần */
export const shift = (map: CityMap, step: Step): Shift => {
  const Z = map.art, A = (map.art = apply(Z, [step])), d: Shift = { added: [], changed: [], gone: [], roads: false, lines: false }, edges = fresh(A.edges, Z.edges), lanes = fresh(A.lanes, Z.lanes), turns = fresh(A.turns, Z.turns), n = map.ride.n;
  const sites = (map.sites = map.sites.slice()), put = (s: Site, i: number): void => { if (i < 0) d.added.push(sites.push(s) - 1); else { sites[i] = s; d.changed.push(i); } }, find = (key: string): number => sites.findIndex((s) => s.key === key);
  if (fresh(A.walks, Z.walks).length || A.walkNodes.length !== Z.walkNodes.length) { map.walk = walkNet(A); d.roads = true; }
  if (lanes.length || turns.length) { const path = map.ride.path.slice(), len = map.ride.len.slice(); for (const i of lanes) { path[i] = A.lanes[i].path as Vec[]; len[i] = q16(A.lanes[i].len); } for (const i of turns) { path[n + i] = A.turns[i].path as Vec[]; len[n + i] = q16(A.turns[i].len); } map.ride = { ...map.ride, path, len }; }
  if (edges.length || lanes.length || turns.length) d.roads = true;
  const onW = A.walks.map((w) => walkOn(A, w)), onL = A.lanes.map((l) => laneOn(A, l)), cars = new Set(edges.filter((e) => A.edges[e].cars !== Z.edges[e].cars)); if (onW.some((x, i) => x !== (i < Z.walks.length && walkOn(Z, Z.walks[i])))) d.roads = true; // lối trong một khu mở cùng khu, dù không đường nào đổi
  // toà nhà: tự nó đổi, cửa nó đổi, hay phố trước cửa vừa cho hay vừa cấm xe
  const B = new Set(fresh(A.buildings, Z.buildings)); for (const i of fresh(A.doors, Z.doors)) B.add(A.doors[i].building); if (cars.size || edges.length) for (const b of A.buildings) if (standing(b) && (cars.has(A.lots[b.lot].edge) || !onL[A.doors[b.doors[0]].lane])) B.add(b.id); // phố trước cửa cấm xe thì xe đỗ ở làn gần nhất, làn ấy cũng có thể vừa đổi
  if (B.size) {
    const tree = (map.tree = map.tree.slice()), node = (map.node = map.node.slice()), beside = (map.beside = map.beside.slice()); while (node.length < A.spots.length) { node.push(-1); beside.push([]); }
    for (const id of [...B].sort((a, b) => a - b)) {
      const b = A.buildings[id], had = new Set<number>(); sites.forEach((s, i) => { if (s.b === id) had.add(i); }); tree[id] = treeOf(b); for (const q of b.spots) node[q] = A.spots[q].nav;
      if (standing(b)) for (const s of unitsIn(map, b, onL)) { const i = find(s.key); had.delete(i); put(s, i); }
      for (const i of had) { const { nooks: _n, roomy: _r, ...s } = sites[i]; sites[i] = { ...s, b: -1, seats: {}, stands: [], deep: 0, gone: true }; d.gone.push(i); }
    }
  }
  // sang chặng mới thì đồ bày trong công viên đổi kiểu, nên chỗ đứng cũng đổi
  for (const i of A.phase !== Z.phase ? A.blocks.keys() : fresh(A.blocks, Z.blocks)) { const b = A.blocks[i]; if (b.open && YARD.has(b.zone)) put(yardOf(map, b, onW, onL), find(`k${i}`)); }
  for (const i of fresh(A.piers, Z.piers)) { const p = A.piers[i]; if (p.open && p.kind === 'wharf' && find(`p${i}`) < 0) put(openAt(map, 'pier', `p${i}`, p.path[0], onW, onL), -1); }
  const buses = fresh(A.buses, Z.buses).map((i) => A.buses[i]).filter((b) => b.open), park = new Set([...edges, ...lanes.map((l) => A.lanes[l].edge), ...[...B].map((b) => A.lots[A.buildings[b].lot].edge), ...buses.flatMap((b) => b.lanes.map((l) => A.lanes[l].edge))]);
  if (park.size) { const bays = (map.bays = new Map([...map.bays].filter(([, b]) => !park.has(b.road)))); for (const e of [...park].sort((a, b) => a - b)) for (const b of baysOn(map, e, onW)) bays.set(b.id, b); }
  for (const b of buses) for (const i of b.stops) if (find(`s${i}`) < 0) put(stopSite(map, i), -1);
  // tuyến giữ nguyên số thứ tự theo ngày mở, vì khách đang đi ghi số đó
  const hit = new Set([...lanes, ...turns.map((t) => n + t)]), fixed = new Set(buses.map((b) => b.id)), old = new Set(map.lines.map((l) => l.bus)), redo = (l: Line) => fixed.has(l.bus) || l.lanes.some((x) => hit.has(x)) || l.turns.some((x) => hit.has(x));
  if (map.lines.some(redo) || buses.some((b) => !old.has(b.id))) { d.lines = true; map.lines = map.lines.map((l) => (redo(l) ? lineOf(map, A.buses[l.bus]) : l)); for (const b of buses) if (!old.has(b.id)) { map.lines.push(lineOf(map, b)); map.lag = [...map.lag, 0]; map.held = [...map.held, -1]; } }
  // công viên, bến, cổng: làn xe gần nhất vừa bị cấm thì tìm làn khác
  if (cars.size) sites.forEach((s, i) => { if (s.b >= 0 || s.gone || s.kind === 'stop' || onL[s.rl]) return; const k = Number(s.key.slice(1)); put(s.key[0] === 'k' ? yardOf(map, A.blocks[k], onW, onL) : openAt(map, s.kind, s.key, s.key[0] === 'p' ? A.piers[k].path[0] : A.nodes[k].at, onW, onL), i); });
  for (const g of A.nodes) if (edges.length && g.gate && find(`g${g.id}`) < 0 && g.edges.some((e) => A.edges[e].open)) put(openAt(map, 'gate', `g${g.id}`, g.at, onW, onL), -1);
  return d;
};
/** bản đồ riêng của một ván: đổi nó không đụng tới bản gốc. `steps`: các việc đã làm từ ngày mở ván */
export const fork = (P: Plan, steps: readonly Step[] = []): CityMap => { const M = P.map, map: CityMap = { ...M, blocked: [...M.blocked], onEdge: M.onEdge.map((x) => [...x]), lines: M.lines.map((l) => ({ ...l })), lag: [...M.lag], held: [...M.held] }; let roads = false; for (const s of steps) if (shift(map, s).roads) roads = true; if (roads) wire(map); return map; };
