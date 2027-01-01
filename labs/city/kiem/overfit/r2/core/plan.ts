// Đọc bản đồ của `art` thành thứ mô phỏng cần: hai lưới đường, và danh sách mặt bằng có cửa, có chỗ ngồi đứng nằm.
// Đây là chỗ duy nhất biết khuôn dữ liệu của `art`. Đổi bộ sinh bản đồ thì chỉ sửa file này.
import { laneOn, standing, turnOn, walkOn } from '../citygen/live.ts';
import type { CityMap as Art, Use } from '../citygen/types.ts';
import type { CityMap, Net, Spot, Vec } from './types.ts';
import { kerb, lane, q16, sweepNet } from './city.ts';

/** mịn đúng bằng `canon` cuối năm, nên ván nạp lại từ bản đồ không lệch với ván chạy liền */
const fine = (x: number): number => Math.round(x * 1024) / 1024;
/** một mặt bằng: cả toà, hoặc một căn trong chung cư */
export interface Site extends Spot { kind: string; b: number; seats: Partial<Record<Use, number[]>>; /** từ cửa tới một chỗ, trung bình */ deep: number }
export interface Plan { map: CityMap; sites: Site[]; /** số chỗ ngồi đứng nằm của cả bản đồ */ seats: number }

/** nối lại hai lưới theo những đường đang mở. `art` tính sẵn mọi đường của thành phố lúc đầy rồi mở dần, nên số hiệu làn, vỉa hè, chỗ rẽ không bao giờ đổi và lộ trình đang đi vẫn đúng */
export const wire = (A: Art, map: CityMap): void => {
  const { walk, ride } = map, L = ride.n; for (const g of [walk, ride]) g.arc = Array.from({ length: g.n }, () => []);
  A.walks.forEach((w, i) => { if (!walkOn(A, w)) return; walk.arc[w.a].push([w.b, walk.len[i], i]); walk.arc[w.b].push([w.a, walk.len[i], i]); });
  A.turns.forEach((t, i) => { if (turnOn(A, t)) ride.arc[t.from].push([t.to, ride.len[L + i] + ride.len[t.to], L + i]); });
  sweepNet(walk, new Set()); sweepNet(ride, new Set(map.blocked));
};
export const plan = (A: Art): Plan => {
  const L = A.lanes.length, W = A.walks, net = (n: number, isLane: boolean, path: Vec[][], len: number[], road: number[], a: number[], b: number[]): Net => ({ n, lane: isLane, path, len: len.map(q16), road, a, b, arc: Array.from({ length: n }, () => []), dist: new Float64Array(n * n), next: new Int32Array(n * n) });
  const walk = net(A.walkNodes.length, false, W.map((w) => w.path as Vec[]), W.map((w) => w.len), W.map((w) => w.edge), W.map((w) => w.a), W.map((w) => w.b));
  const ride = net(L, true, [...A.lanes.map((l) => l.path as Vec[]), ...A.turns.map((t) => t.path as Vec[])], [...A.lanes.map((l) => l.len), ...A.turns.map((t) => t.len)], [...A.lanes.map((l) => l.edge), ...A.turns.map((t) => A.lanes[t.from].edge)], [...A.lanes.map((l) => l.id), ...A.turns.map((t) => t.from)], [...A.lanes.map((l) => l.id), ...A.turns.map((t) => t.to)]);
  const map: CityMap = { era: A.era, seed: A.seed, walk, ride, blocked: [], onEdge: A.edges.map(() => []), tree: A.buildings.map((b) => { const deep: number[] = []; b.nav.forEach((n, i) => deep.push(i ? deep[n.up] + n.len : 0)); return { up: b.nav.map((n) => n.up), len: b.nav.map((n) => n.len), deep }; }), node: A.spots.map((s) => s.nav) }, sites: Site[] = [], onW = A.walks.map((w) => walkOn(A, w)), onL = A.lanes.map((l) => laneOn(A, l)); wire(A, map);
  const free = (kind: string, at: Vec) => { const k = kerb(map, at[0], at[1], -1, onW), l = lane(map, at[0], at[1], onL); sites.push({ kind, b: -1, seats: {}, deep: 0, x: fine(at[0]), y: fine(at[1]), ...l, ...k }); };
  for (const b of A.buildings) {
    if (!standing(b)) continue;
    const d = A.doors[b.doors[0]], len = ride.len[d.lane], spot: Spot = { road: A.lanes[d.lane].edge, x: fine(d.at[0]), y: fine(d.at[1]), wl: d.walk, wo: Math.min(walk.len[d.walk], q16(d.s)), stub: q16(Math.sqrt((d.at[0] - d.out[0]) ** 2 + (d.at[1] - d.out[1]) ** 2)), rl: d.lane, ro: Math.min(len, Math.max(0, q16(d.ls))) };
    const put = (seats: readonly number[], kind: string) => { const cur: Site = { kind, b: b.id, seats: {}, deep: q16(seats.reduce((s, q) => s + A.spots[q].walk, 0) / Math.max(1, seats.length)), ...spot }; for (const q of seats) (cur.seats[A.spots[q].use] ??= []).push(q); sites.push(cur); };
    // mỗi căn hộ là một nơi riêng, chung cửa ra đường với cả toà, kể cả căn nằm trên tiệm; tiệm chỉ giữ những chỗ không thuộc căn nào
    for (const h of b.homes) put(A.homes[h].spots, b.kind === 'home' ? 'home' : 'flats');
    if (b.kind !== 'home' && b.kind !== 'flats') put(b.spots.filter((q) => A.spots[q].home < 0), b.kind);
  }
  // chỗ không có nhà: công viên, quảng trường, nghĩa trang, cổng thành
  for (const b of A.blocks) if (b.open && (b.zone === 'park' || b.zone === 'graveyard' || b.zone === 'plaza')) { const c = b.poly.reduce<[number, number]>((s, p) => [s[0] + p[0] / b.poly.length, s[1] + p[1] / b.poly.length], [0, 0]); free(b.zone, c); }
  for (const n of A.nodes) if (n.gate && n.edges.some((e) => A.edges[e].open)) free('gate', n.at);
  return { map, sites, seats: A.spots.length };
};
