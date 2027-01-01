// Đi trong nhà. Mỗi nhà có một cây lối đi, nút 0 là ngưỡng cửa ra đường. Chỗ đứng luôn là "nút nào, lùi mấy mét về phía cửa",
// nên người trong nhà cũng có vị trí thật từng giây như người ngoài phố: lõi, phép kiểm và phần vẽ dùng chung các hàm này.
import type { CityMap, Indoor, Person, Route, Tree, Trip, Vec, World } from './types.ts';
import { pointAt, q16 } from './city.ts';
import { rider } from './line.ts';

/** từ nút `n` đi `x` mét về phía cửa thì đứng ở đâu */
const climb = (T: Tree, n: number, x: number): [n: number, o: number] => { while (n > 0 && x >= T.len[n]) { x -= T.len[n]; n = T.up[n]; } return [n, n ? x : 0]; };
const meet = (T: Tree, a: number, b: number): number => { while (a !== b) if (a > b) a = T.up[a]; else b = T.up[b]; return a; };
/** số mét giữa hai chỗ trong cùng một nhà */
export const span = (T: Tree, n: number, o: number, m: number, q: number): number => {
  if (n === m) return Math.abs(o - q); const c = meet(T, n, m);
  return c === n ? o + T.deep[m] - q - T.deep[n] : c === m ? q + T.deep[n] - o - T.deep[m] : T.deep[n] - o + T.deep[m] - q - 2 * T.deep[c];
};
/** đi được `s` mét trên đường từ (n, o) tới (m, q) */
const walked = (T: Tree, n: number, o: number, m: number, q: number, s: number): [n: number, o: number] => {
  const all = span(T, n, o, m, q); if (s >= all) return [m, q]; if (n === m) return [n, o + (q > o ? s : -s)];
  const c = meet(T, n, m); if (c === n) return s <= o ? [n, o - s] : climb(T, m, q + all - s);
  return c === m || s <= T.deep[n] - o - T.deep[c] ? climb(T, n, o + s) : climb(T, m, q + all - s);
};
export const treeOf = (m: CityMap, s: Indoor): Tree => m.tree[s.b];
/** chỗ đứng lúc `t` */
export const posIn = (m: CityMap, s: Indoor, t: number): [n: number, o: number] => {
  if (t >= s.t1) return [s.m, s.q]; const T = treeOf(m, s);
  const [n, o] = walked(T, s.n, s.o, s.m, s.q, (span(T, s.n, s.o, s.m, s.q) * Math.max(0, t - s.t0)) / (s.t1 - s.t0)); return [n, q16(o)];
};
/** từ chỗ đứng lúc `t` ra tới ngưỡng cửa */
export const toDoor = (m: CityMap, s: Indoor, t: number): number => { const [n, o] = posIn(m, s, t); return treeOf(m, s).deep[n] - o; };
/** đứng yên tại chỗ */
export const still = (b: number, n: number, o: number, t: number): Indoor => ({ b, n, o, m: n, q: o, t0: t, t1: t });
/** từ chỗ đang đứng đi tới (m, q), mỗi giây `v` mét */
export const walkTo = (map: CityMap, s: Indoor, t: number, m: number, q: number, v: number): Indoor => { const [n, o] = posIn(map, s, t); return { b: s.b, n, o, m, q, t0: t, t1: t + Math.round(span(treeOf(map, s), n, o, m, q) / v) }; };

/** Một chuyến đang đi. `out`: từ chỗ ngồi ra cửa. `near`: đang ở ngoài phố, đi thẳng từ `xy` tới đầu lộ trình. Cả nhóm lên đường lúc `t0` */
export interface Way { r: Route; out: Indoor | null; near: { xy: Vec; t0: number; t1: number } | null; t0: number; t1: number; /** `Trip.bus` */ bus: number }
/** chuyến `y` nhìn từ người thứ `k` trong chuyến */
export const wayOf = (y: Trip, k: number): Way => { const [b, n, o, t] = y.ex.slice(k * 4, k * 4 + 4); return { r: y.route, out: b >= 0 ? { b, n, o, m: 0, q: 0, t0: y.tb, t1: t } : null, near: b === -2 ? { xy: [n, o], t0: y.tb, t1: t } : null, t0: y.t0, t1: y.t1, bus: y.bus }; };
/** Chỗ đứng lúc `t`: trong nhà thì là số nhà, nút, lùi mấy mét; ngoài phố thì là toạ độ. Phần vẽ gọi đúng hàm này */
export type Stand = { b: number; n: number; o: number } | { xy: Vec };
export const onWay = (m: CityMap, y: Way, t: number): Stand => {
  if (y.out && t < y.out.t1) { const [n, o] = posIn(m, y.out, t); return { b: y.out.b, n, o }; }
  if (y.near && t < y.near.t1) { const { xy: a, t0, t1 } = y.near, k = Math.max(0, t - t0) / (t1 - t0); return { xy: [a[0] + (y.r.a[0] - a[0]) * k, a[1] + (y.r.a[1] - a[1]) * k] }; }
  if (y.bus >= 0) return { xy: rider(m, y.bus, Math.min(t, y.t1), y.t1, y.r.b) };
  return { xy: pointAt(m, y.r, t <= y.t0 ? 0 : t >= y.t1 ? y.r.len : (y.r.len * (t - y.t0)) / (y.t1 - y.t0)) };
};
/** người này đang đứng ở đâu ngay lúc này */
export const whereIs = (w: World, p: Person): Stand => {
  const u = p.unit >= 0 ? w.units[p.unit] : null, y = w.trips.get(p.trip >= 0 ? p.trip : u ? u.trip : -1);
  if (y) return onWay(w.map, wayOf(y, y.who.indexOf(p.id)), w.t);
  if (p.step) { const [n, o] = posIn(w.map, p.step, w.t); return { b: p.step.b, n, o }; }
  if (p.pos) return { xy: p.pos };
  const s = p.at >= 0 ? w.places[p.at] : w.incs.get(p.scene >= 0 ? p.scene : u!.inc)!; return { xy: [s.x, s.y] };
};
