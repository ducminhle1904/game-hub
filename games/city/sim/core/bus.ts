// Khách đi buýt. Một lượt là ba chuyến nối nhau: đi bộ ra trạm, đứng đợi thật ở trạm, ngồi đúng chiếc xe đó tới trạm kia, rồi đi bộ tiếp.
// Phố trên tuyến bị chặn thì cả tuyến dừng tại chỗ, khách xuống đi bộ; phố thông thì xe chạy tiếp từ đúng chỗ đang đứng. Giờ xe ở line.ts.
import type { CityMap, Person, Place, Spot, Trip, World } from './types.ts';
import { MIN } from './types.ts';
import { kerb, metres, q16 } from './city.ts';
import { onWay, wayOf } from './inside.ts';
import { berth, code, mod, since } from './line.ts';
import { depart, flock, go, goOut, start } from './life.ts';
import { age, at, J, leavePlace, paceOf, settle, tagged, trace, walkV } from './world.ts';

/** mặt bằng trạm trên bản đồ là nơi số mấy */
const STOPS = new WeakMap<World, Map<number, number>>();
const stopAt = (w: World, site: number): Place => { let s = STOPS.get(w); if (!s) STOPS.set(w, (s = new Map(tagged(w, 'stop').map((i) => [w.places[i].lot, i])))); return w.places[s.get(site)!]; };
/** chuyến xe sớm nhất còn kịp lên ở trạm `i` nếu `t` mới tới trạm và cần `need` giây để bước lên */
const next = (m: CityMap, l: number, i: number, t: number, need: number): { k: number; t: number } => {
  const L = m.lines[l]; let best = { k: 0, t: Infinity }; for (let k = 0; k < L.n; k++) { const x = since(m, l, k, i, t), a = x + need <= L.stay ? t - x : t - x + L.loop; if (a < best.t) best = { k, t: a }; } return best;
};
/** đi bộ dưới 200 mét thì khỏi đợi xe; một xe chở nhiều nhất 30 người */
const FAR = 200, SEATS = 30;
/** ngại đi bộ tới đâu: bình thường thì buýt phải nhanh hơn một phần tư mới đáng đợi; mưa tuyết, già yếu hay còn nhỏ, mệt thì lâu hơn đi bộ một chút vẫn đi */
const shy = (w: World, p: Person): number => (w.town.weather === 'clear' ? 0.75 : 1) * (age(w, p) > 65 || age(w, p) < 10 ? 1.3 : 1) * (p.need.rest < 30 ? 1.2 : 1);
interface Hop { l: number; i: number; j: number }
/** lên trạm nào, xuống trạm nào thì tới sớm nhất. `wait(l, i, giây tới trạm)`: số giây tới lúc xe đón */
const hop = (w: World, A: Spot, B: Spot, v: number, k: number, wait: (l: number, i: number, s: number) => number): { h: Hop | null; s: number } => {
  const m = w.map, d = metres(m, A, B); let s = (k * d) / v, h: Hop | null = null; if (d < FAR || !m.lines.length) return { h, s: d / v };
  m.lines.forEach((L, l) => {
    if (m.held[l] >= 0) return; const P = L.sites.map((x) => stopAt(w, x)), out = P.map((p) => metres(m, p, B) / v);
    P.forEach((p, i) => { const a = metres(m, A, p) / v; if (a >= s) return; const up = wait(l, i, a); if (up >= s) return; out.forEach((o, j) => { if (j === i) return; const x = up + mod(L.on[j] - L.on[i], L.loop) + o; if (x < s) { s = x; h = { l, i, j }; } }); });
  });
  return { h, s };
};
/** số giây phải chừa để đi từ nơi này tới nơi kia khi không có xe: đi bộ, hay đi buýt mà gặp lúc đợi lâu nhất. Bảng giờ không đổi nên nhớ lại được */
const LONGEST = new WeakMap<World, Map<number, number>>();
export const busS = (w: World, p: Person, a: Place, b: Place): number => {
  const m = w.map, v = walkV(w), f = shy(w, p); if (!m.lines.length || m.held.some((x) => x >= 0)) return metres(m, a, b) / v; let c = LONGEST.get(w); if (!c) LONGEST.set(w, (c = new Map())); const key = (a.id * 65536 + b.id) * 256 + Math.round(f * 100), old = c.get(key); if (old !== undefined) return old;
  const { s } = hop(w, a, b, v, f, (l, _i, x) => x + m.lines[l].loop / m.lines[l].n); c.set(key, s); return s;
};
/** đáng đi buýt thì cả nhóm lên đường ra trạm */
export const byBus = (w: World, who: Person[], from: Spot, to: number, trip: Pick<Trip, 'act' | 'ev' | 'why'>, hall: number): boolean => {
  if (!w.map.lines.length) return false; const p = who[0], v = Math.min(...who.map((q) => paceOf(w, q))), { h } = hop(w, from, w.places[to], v, shy(w, p), (l, i, s) => next(w.map, l, i, w.t + hall / v + s, 0.6 * w.map.lines[l].stay).t - w.t);
  if (!h) return false; depart(w, who, stopAt(w, w.map.lines[h.l].sites[h.i]).id, trip.act, trip.ev, 'walk', -1, undefined, trip.why); p.onward = { to, act: trip.act, ev: trip.ev, why: trip.why, l: h.l, i: h.i, j: h.j }; return true;
};
/** Đang đứng ở trạm: xe tới thì lên, chưa tới thì đợi, tuyến đã ngừng thì đi bộ. Trả về false khi không còn đợi xe */
export const ride = (w: World, p: Person): boolean => {
  const o = p.onward, m = w.map; if (!o) return false; const L = m.lines[o.l], pl = stopAt(w, L.sites[o.i]);
  if (p.at !== pl.id || m.held[o.l] >= 0) { p.onward = null; if (p.at !== pl.id) return false; go(w, p, o.to, o.act, o.ev, o.why); return true; }
  const who = [p, ...flock(w, p)].slice(0, 5), v = Math.min(...who.map((q) => paceOf(w, q))), a = berth(L, o.i), need = Math.max(...who.map((q) => { const s = q.pos ?? [pl.x, pl.y]; return Math.round(Math.sqrt((s[0] - a[0]) ** 2 + (s[1] - a[1]) ** 2) / v); })); let b = next(m, o.l, o.i, w.t, need);
  if (b.t <= w.t) { let n = who.length; for (const t of w.trips.values()) if (t.mode === 'bus' && (t.bus & 255) === (o.l | (b.k << 4))) n += t.who.length; if (n > SEATS) b = next(m, o.l, o.i, w.t, L.stay + 1); } // xe chật: đợi chiếc sau
  if (b.t > w.t) { start(w, p, 'wait', o.ev, o.why, b.t - w.t); for (const k of who.slice(1)) if (k.te < b.t) start(w, k, 'stay', -1, [], b.t - w.t + 5 * MIN); return true; }
  const end = stopAt(w, L.sites[o.j]), e = berth(L, o.j), s1 = q16(Math.sqrt((e[0] - end.x) ** 2 + (e[1] - end.y) ** 2)), off = Math.round(s1 / v), t1 = b.t + mod(L.on[o.j] - L.on[o.i], L.loop) + off, seg: number[] = [], n = L.lanes.length, g = m.ride.len;
  for (let x = L.lane[o.i], first = true; ; x = (x + 1) % n, first = false) { const last = x === L.lane[o.j] && (!first || pl.ro < end.ro); seg.push(L.lanes[x], first ? pl.ro : 0, last ? end.ro : g[L.lanes[x]]); if (last) break; seg.push(L.turns[x], 0, g[L.turns[x]]); }
  let len = s1; for (let x = 0; x < seg.length; x += 3) len += seg[x + 2] - seg[x + 1];
  for (const q of who) q.pos ??= [pl.x, pl.y]; const { ex, t0 } = goOut(w, who, v, a), id = w.nTrip++;
  const trip: Trip = { id, who: who.map((q) => q.id), mode: 'bus', car: -1, unit: -1, then: -1, bus: code(o.l, b.k, o.j, off), from: pl.id, to: end.id, route: { net: 1, seg, s0: 0, s1, len, a, b: [end.x, end.y] }, v: len / (t1 - t0), tb: w.t, t0, t1, ex, act: o.act, ev: o.ev, why: o.why, drive: -1 };
  for (const q of who) { settle(w, q); leavePlace(w, q); q.trip = id; q.act = o.act; q.ta = w.t; q.te = t1; q.tok++; }
  w.trips.set(id, trip); end.due += who.length; for (const q of who) trace(w, 'go', q.id, end.id, id); at(w, t1, J.trip, id); return true;
};
/** một chuyến vừa kết ở trạm: ra tới trạm thì đợi xe, xuống xe thì đi bộ tiếp */
export const atStop = (w: World, trip: Trip, party: Person[]): void => {
  const p = party[0], o = p.onward; if (trip.mode === 'bus' || !o) { p.onward = null; if (o) go(w, p, o.to, o.act, o.ev, o.why); } else ride(w, p);
  for (const q of party) if (q.at === trip.to && q.trip < 0 && q.te <= w.t) start(w, q, q === p ? 'wait' : 'stay', -1, []);
};
/** phố vừa bị chặn hay vừa thông: tuyến nào qua đó thì dừng hay chạy tiếp từ đúng chỗ đang đứng */
export const holdLines = (w: World): void => w.map.lines.forEach((L, l) => {
  const m = w.map, shut = L.roads.some((r) => m.blocked.includes(r)); if (shut === m.held[l] >= 0) return;
  if (!shut) { m.lag[l] += w.t - m.held[l]; m.held[l] = -1; trace(w, 'line', l, m.lag[l], -1); return; }
  const off = [...w.trips.values()].filter((t) => t.mode === 'bus' && (t.bus & 15) === l && w.t < t.t1 - (t.bus >>> 14)), xy = off.map((t) => t.who.map((_, k) => onWay(m, wayOf(t, k), w.t)));
  m.held[l] = w.t; trace(w, 'line', l, m.lag[l], w.t);
  off.forEach((t, n) => {
    w.trips.delete(t.id); w.places[t.to].due -= t.who.length; const who = t.who.map((i) => w.people[i]).filter((p, k) => { const s = xy[n][k]; if (p.trip !== t.id || !('xy' in s)) return false; p.pos = [q16(s.xy[0]), q16(s.xy[1])]; p.trip = -1; return true; }), p = who[0]; if (!p) return;
    const o = p.onward, [x, y] = p.pos!, rl = t.route.seg[0], to = o ? o.to : t.to; depart(w, who, to, t.act, t.ev, 'walk', -1, { road: m.ride.road[rl], x, y, rl, ro: t.route.seg[1], ...kerb(m, x, y) }, t.why);
  });
});
