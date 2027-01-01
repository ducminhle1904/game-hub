// Một ngày của một người: tới hạn thì đi làm, đi học; rảnh thì chọn việc đáng nhất theo nhu cầu (needs-based AI kiểu The Sims, nơi chốn tự rao).
// Không ai bị gọi mỗi nhịp: mỗi người chỉ thức dậy trong hàng đợi khi xong một việc hay tới một nơi.
import type { Offer } from '../era/era.ts';
import type { Act, Person, Place, Route, Session, Spot, Trip, Vec, Why, World } from './types.ts';
import { DAY, HOUR, MIN, YEAR_DAYS } from './types.ts';
import { clamp } from './hub.ts';
import { cruise, metres, onFoot, rideM, route } from './city.ts';
import { posIn, toDoor } from './inside.ts';
import { full, nook, nookAt, pairSeats, roomForTwo, sit, standBy } from './seat.ts';
import { atStop, busS, byBus, ride } from './bus.ts';
import { crowded, fareFor, jamGuess, leaves, tollFor } from '../civ/road.ts';
import { bump, ext, lv } from '../civ/state.ts';
import { crashOdds } from './crash.ts';
import { bayOf, keep, leaveCar, parkM } from './park.ts';
import { clockIn, earn, steal } from './money.ts';
import { family, mingle } from './social.ts';
import { catchFrom, layDown } from './health.ts';
import { dash, sparkFire } from './fire.ts';
import { goneAway } from './home.ts';
import { found } from './warm.ts';
import { homeward, smallThing, truant } from './daily.ts';
import {
  adult, affOf, age, at, day, drunk, emit, enterPlace, eraOf, fav, feel, GRAVE, hhOf, hour, J, later, leavePlace, living, orgAt, paceOf, promote, R, restDay, roll, runV, season, settle, tagged, trace, turnS, rideV, usable, venue, walkV, weigh, worst, worstEv,
} from './world.ts';

const near = (w: World) => (a: Place, b: Place) => metres(w.map, a, b);
const HOME: Offer = { act: 'home', give: { fun: 4, company: 3 }, cost: 0, dur: [50, 150], hours: [0, 24] };
const SUPPER: Offer = { act: 'eat', give: { food: 130 }, cost: 0, dur: [25, 45], hours: [0, 24] };
/** chuyện làm người ta thấy trống vắng */
const LONE = new Set(['die', 'leave', 'split', 'divorce', 'refuse', 'exposed']);
/** càng cạn càng cần (đường cong suy giảm của Zubek) */
const urge = (x: number) => 100 / (x + 9);

/** đang trong giờ ngủ thì còn bao nhiêu giây nữa tới giờ dậy, ngoài giờ ngủ thì 0. Người làm ca đêm ngủ ban ngày */
const bedtime = (w: World, p: Person): number => {
  const h = hour(w.t), late = p.org >= 0 && w.orgs[p.org].posts[p.post].shift >= 19 && !restDay(w.t), a = age(w, p), from = late ? 7 : a < 12 ? 19.5 : 21.8, to = late ? 14.5 : a < 12 ? 6.4 : 6.2;
  if (late) return h >= from && h < to ? (to - h) * HOUR : 0;
  return h >= from ? (24 - h + to) * HOUR : h < to ? (to - h) * HOUR : 0;
};

// ---------- hẹn và ca ----------
interface Duty { t: number; end: number; at: number; act: Act; ev: number; d: number }
export const nextDuty = (w: World, p: Person): Duty | null => {
  while (p.appts.length && p.appts[0].end <= w.t + 5 * MIN) p.appts.shift();
  const ap = p.appts[0];
  let best: Duty | null = ap ? { ...ap, d: -1 } : null;
  const take = (x: Duty) => { if (!best || x.t < best.t) best = x; };
  const d0 = day(w.t);
  if (p.org >= 0) {
    const o = w.orgs[p.org], po = o.posts[p.post], v = venue(w, o.kind).posts.find((x) => x.role === po.role)!;
    if (!w.places[o.at].closed && w.places[o.at].shut <= w.t && w.places[o.at].cond > 0.05) for (let d = d0 - 1; d <= d0 + 1; d++) {
      if (d === p.workDay || d === p.skipDay || d % 6 === po.off) continue;
      const s0 = d * DAY + po.shift * HOUR, end = s0 + v.hours * HOUR, s = p.back > s0 && p.back < end ? p.back : s0; // đã nghỉ trưa thì ca bắt đầu lại từ lúc quay về
      if (w.t < end - 1.5 * HOUR) { take({ t: s, end, at: o.at, act: o.strike >= 0 ? 'strike' : 'work', ev: o.strike >= 0 ? o.strikeEv : p.jobEv, d }); break; }
    }
  } else if (age(w, p) >= 1.5 && !adult(w, p)) {
    const s = fav(w, p, age(w, p) < 6 && tagged(w, 'care').length ? 'care' : 'teach', near(w));
    if (s >= 0) for (let d = d0; d <= d0 + 1; d++) {
      if (d === p.workDay || d === p.skipDay || d % 6 === 5) continue;
      const t = d * DAY + 7.75 * HOUR, end = d * DAY + 15.5 * HOUR;
      if (w.t < end - 2 * HOUR) { take({ t, end, at: s, act: 'study', ev: -1, d }); break; }
    }
  }
  return best;
};

// ---------- đi lại ----------
const canDrive = (w: World, p: Person) => age(w, p) >= eraOf(w).ride.age && p.noDrive <= w.t;
/** xe của nhà đang đậu ngay đây */
const carHere = (w: World, p: Person): number => { const c = hhOf(w, p).car; return c >= 0 && p.at >= 0 && w.cars[c].at === p.at && w.cars[c].cond > 0 ? c : -1; };
/** mỗi người từ chỗ đang đứng đi tới đầu lộ trình `a` (cửa nhà, hay chỗ xe đỗ ở hiện trường) với tốc độ `v`; trả về lúc người cuối cùng tới. Ai tới trước thì đợi */
export const goOut = (w: World, who: Person[], v: number, a: Vec): { ex: number[]; t0: number } => {
  const ex: number[] = []; let t0 = w.t;
  for (const p of who) { const s = p.step, d = p.pos; if (d && !s) { const t = w.t + Math.round(Math.sqrt((d[0] - a[0]) ** 2 + (d[1] - a[1]) ** 2) / v); ex.push(-2, d[0], d[1], t); if (t > t0) t0 = t; p.pos = null; continue; } if (!s) { ex.push(-1, 0, 0, w.t); continue; } const [n, o] = posIn(w.map, s, w.t), t = w.t + Math.round(toDoor(w.map, s, w.t) / v); ex.push(s.b, n, o, t); if (t > t0) t0 = t; p.step = null; }
  return { ex, t0 };
};
export const depart = (w: World, who: Person[], to: number, act: Act, ev: number, mode: 'walk' | 'ride', car = -1, from?: Spot, why: Why[] = [], till?: Spot, then = -1): Trip => {
  const lead = who[0], src = lead.at, A = src >= 0 ? nookAt(w.places[src], lead.pos) : from!, own = Math.max(car, then); if (car >= 0) keep(w, car, to, w.nTrip, act === 'leave');
  const B = till ?? (car >= 0 ? bayOf(w, car) : undefined) ?? nook(w, w.places[to], lead, act), foot = act === 'save' ? runV(w) : Math.min(...who.map((p) => paceOf(w, p))), road = route(w.map, mode === 'ride' ? 1 : 0, A, B), v = mode === 'ride' ? crowded(w, road, cruise(w.map, road, rideV(w), turnS(w)), act, true) : foot;
  if (mode === 'ride') tollFor(w, lead, road);
  const rt: Route = mode === 'ride' ? onFoot(road, v / foot) : road, { ex, t0 } = goOut(w, who, foot, rt.a);
  const id = w.nTrip++, trip: Trip = { id, who: who.map((p) => p.id), mode, car, unit: -1, bus: -1, then, from: src, to, route: rt, v, tb: w.t, t0, t1: t0 + Math.max(5, Math.round(rt.len / v)), ex, act, ev, why, drive: mode === 'ride' ? lead.id : -1 };
  for (const p of who) { settle(w, p); leavePlace(w, p); p.onward = null; p.scene = -1; p.trip = id; if (act === 'work' && src >= 0 && w.places[src].kind !== 'stop') p.out = w.t; p.act = act; p.ta = w.t; p.te = trip.t1; p.tok++; }
  if (own >= 0) { const c = w.cars[own]; if (c.at >= 0) w.places[c.at].car.splice(w.places[c.at].car.indexOf(own), 1); c.at = -1; c.trip = id; }
  w.trips.set(id, trip); w.places[to].due += trip.who.length; for (const i of trip.who) trace(w, 'go', i, to, id);
  at(w, trip.t1, J.trip, id);
  if (mode === 'ride') { const o = crashOdds(w, trip, lead); if (roll(w, lead.id, R.crash) < o.p) at(w, t0 + (rt.s0 + (0.15 + 0.8 * roll(w, lead.id, R.crash, 1)) * (rt.len - rt.s0 - rt.s1)) / v, J.crash, id); }
  return trip;
};
/** trẻ dưới 7 tuổi của nhà đang ở cùng chỗ: phải có người lớn dắt */
export const flock = (w: World, p: Person): Person[] => (adult(w, p) ? hhOf(w, p).who.map((i) => w.people[i]).filter((k) => k.id !== p.id && k.at === p.at && age(w, k) < 7 && k.at >= 0 && !k.hurt && k.act !== 'patient' && k.act !== 'jail') : []);

/** `add`: người đi cùng ngoài bọn trẻ vẫn luôn đi theo */
export const go = (w: World, p: Person, to: number, act: Act, ev = -1, why: Why[] = [], add: Person[] = []): void => {
  if (p.at === to) { start(w, p, act, ev, why); return; }
  const from = w.places[p.at], home = hhOf(w, p).home, away = p.at !== home, party = [p, ...add];
  if (away || act === 'leave' || act === 'stroll' || act === 'pray' || act === 'feast' || (act === 'eat' && to !== home) || act === 'study') for (const k of flock(w, p)) if (party.length < 5 && !add.includes(k)) party.push(k);
  let car = canDrive(w, p) && !(!away && leaves(w, p)) ? carHere(w, p) : -1, mode: 'walk' | 'ride' = 'walk';
  if (car >= 0 && (byCar(w, from, w.places[to], car) || (away && to === home))) {
    mode = 'ride';
    const dr = drunk(p, w.t);
    if (dr > 0.3) { // say: tự lái, để xe lại, hay bạn giữ chìa khoá
      const pal = from.occ.map((i) => w.people[i]).find((q) => q.id !== p.id && affOf(q, p.id) > 25 && drunk(q, w.t) < 0.3 && adult(w, q) && q.act !== 'sleep');
      if (pal && roll(w, pal.id, R.keys, p.id) < 0.25 + 0.6 * pal.tr.kind) {
        mode = 'walk';
        if (dr > 0.62 && roll(w, p.id, R.keys, 3) < 0.25) { const e = emit(w, 'keys', [pal.id, p.id], p.at, [['kind', 1 + pal.tr.kind, pal.trBy.kind ?? -1]], [promote(w, p)]); const r = p.rel.get(pal.id); if (r) r.aff = Math.min(100, r.aff + 10); feel(w, p, e, 1, 14); }
      } else if (roll(w, p.id, R.keys, 1) > 0.25 + 0.55 * (1 - p.tr.duty) + 0.25 * p.tr.brave) mode = 'walk';
    }
  }
  if (mode === 'walk') { car = -1; if (act !== 'leave' && !add.length && age(w, p) >= 9 && byBus(w, party, nookAt(from, p.pos), to, { act, ev, why }, hall(w, p))) { if (act === 'work') fareFor(w, p); return; } }
  const b = car >= 0 ? bayOf(w, car) : undefined; if (b) depart(w, party, to, act, ev, 'walk', -1, undefined, why, b, car); else depart(w, party, to, act, ev, mode, car, undefined, why);
};

export const tripEnd = (w: World, id: number): void => {
  const trip = w.trips.get(id);
  if (!trip) return;
  w.trips.delete(id); w.places[trip.to].due -= trip.who.length;
  if (trip.car >= 0) { const c = w.cars[trip.car]; c.trip = -1; c.at = trip.to; w.places[trip.to].car.push(c.id); }
  const party = trip.who.map((i) => w.people[i]).filter((p) => p.trip === id), lead = party[0], pl = w.places[trip.to];
  const b = w.map.bays.get(w.cars[Math.max(trip.car, trip.then)]?.bay); // ra tới xe thì lái đi, đậu xe xong thì đi bộ vào
  if (!lead) { leaveCar(w, trip); return; } // qua đời dọc đường
  if (b) { const car = canDrive(w, lead) ? trip.then : -1; if (car < 0) leaveCar(w, trip); for (const p of party) { p.trip = -1; p.pos = [b.x, b.y]; } depart(w, party, trip.to, trip.act, trip.ev, car >= 0 ? 'ride' : 'walk', car, b, trip.why); return; }
  for (const p of party) { settle(w, p); enterPlace(w, p, trip.to); if (pl.nooks?.length) standBy(w, pl, p, trip.route.b); }
  if (pl.kind === 'stop') { atStop(w, trip, party); return; }
  if (trip.act === 'work' && lead.out >= 0) { const x = (w.t - lead.out) * walkV(w); lead.comm = lead.comm < 0 ? x : 0.75 * lead.comm + 0.25 * x; lead.out = -1; }
  if (trip.act === 'leave' && adult(w, lead)) { goneAway(w, party, trip.ev); return; }
  if (trip.act === 'save') { dash(w, lead, pl); return; }
  const ok = trip.act !== 'leave' && pl.fire < 0 && pl.cond > 0.05 && (usable(w, pl) || trip.act === 'home' || trip.act === 'work' || trip.act === 'duty' || trip.act === 'visit' || trip.act === 'mourn');
  for (const p of party) {
    if (p.at !== trip.to || (p !== lead && p.mate === lead.id)) continue; // tới chỗ hẹn thì `meet` lo cho cả hai; quán kín thì cả nhóm đã lên đường sang chỗ khác
    if (!ok) { start(w, p, 'wait', -1, []); continue; } // tới nơi mới biết đóng cửa
    if (trip.act === 'study' && adult(w, p)) { start(w, p, 'wait', trip.ev, []); continue; } // dắt con tới trường rồi đi tiếp
    start(w, p, p === lead ? trip.act : tooIll(w, p) && venueTag(w, trip.to) === 'heal' ? 'patient' : trip.act === 'study' ? 'study' : p.at === hhOf(w, p).home ? 'home' : 'stay', trip.ev, trip.why);
  }
  if (ok) homeward(w, lead, trip);
};

/** quán gần nhất còn chỗ, không có thì công viên nếu trời đẹp */
const nearLunch = (w: World, p: Person, pl: Place, rich: boolean, wet: boolean): [to: number, d: number] => {
  let to = -1, d = 90; for (const tag of rich ? (['food', 'green'] as const) : (['green'] as const)) { if (tag === 'green' && (wet || to >= 0)) continue; for (const i of tagged(w, tag)) { const q = w.places[i], m = metres(w.map, pl, q) + 25 * roll(w, p.id, R.place, i); if (m < d && usable(w, q) && !full(q)) { d = m; to = i; } } }
  return [to, d];
};
/** Ca ban ngày thì giữa trưa ra ngoài: có tiền thì tới quán gần chỗ làm, không thì đem cơm ra công viên. Người phục vụ, người trực thì ăn tại chỗ. Trả về số giây làm tới lúc nghỉ, 0: không ra ngoài */
const lunch = (w: World, p: Person, x: Duty, u: number): number => {
  const pl = w.places[x.at], v = venue(w, pl.kind), noon = x.d * DAY + (11.3 + 1.2 * u) * HOUR; if (v.income === 'retail' || !v.rest || p.back > x.t || x.t > x.d * DAY + 9.5 * HOUR || x.end < noon + 2.5 * HOUR || w.t > noon - HOUR || p.appts.length > 2) return 0;
  const wet = w.town.weather !== 'clear', rich = hhOf(w, p).money > 60 * hhOf(w, p).who.length, r = roll(w, p.id, R.pick, 91); if (r > (wet ? 0.3 : 0.7) + 0.2 * p.tr.social) return 0;
  const [to, d] = nearLunch(w, p, pl, rich, wet); if (to < 0) return 0;
  const go = Math.round((d + pl.deep + w.places[to].deep) / walkV(w)), off = noon + go; p.back = Math.round(off + 35 * MIN + go);
  invite(p, { t: off, end: off + 35 * MIN, at: to, act: venue(w, w.places[to].kind).tag === 'food' ? 'eat' : 'stroll', ev: -1 }); return Math.max(10 * MIN, Math.round(noon - 4 * MIN - w.t));
};

// ---------- bắt đầu và xong một việc ----------
const offerOf = (w: World, pl: Place, act: Act): Offer | undefined => (pl.kind === 'home' ? (act === 'eat' ? SUPPER : HOME) : venue(w, pl.kind).offers.find((o) => o.act === act));
export const start = (w: World, p: Person, act: Act, ev: number, why: Why[], secs = 0): void => {
  settle(w, p);
  if (act === 'date' && !secs) { meet(w, p, ev, why); return; }
  if (p.mate >= 0 && act !== 'date' && act !== 'wait') part(w, p);
  if (act === 'patient') { layDown(w, p, Math.max(2 * HOUR, (p.sick?.to ?? 0) - w.t)); return; }
  const pl = w.places[p.at], due = nextDuty(w, p), t = w.t;
  let dur = secs, fixed = false; // `fixed`: hết giờ là hết, đi tới chỗ lâu thì mất phần đó
  if (!dur) {
    const o = offerOf(w, pl, act), u = roll(w, p.id, R.dur);
    if (act === 'work' || act === 'study' || act === 'strike') {
      const x = due && due.at === p.at && due.act === act ? due : null;
      if (x) { const out = act === 'work' ? lunch(w, p, x, u) : 0; if (!out) p.workDay = x.d; if (t > x.t + 20 * MIN) p.slack += 0.25; dur = out || Math.max(10 * MIN, x.end - t); fixed = true; } else { act = 'wait'; dur = 5 * MIN; }
    } else if (act === 'sleep') { fixed = true; const b = bedtime(w, p); dur = b ? Math.max(HOUR, b + (u - 0.5) * 1.4 * HOUR) : (1 + u) * HOUR; } else if (act === 'wait') dur = (6 + 12 * u) * MIN;
    else if (act === 'stay') dur = 45 * MIN;
    else if (act === 'duty') dur = 2 * HOUR;
    else if (act === 'mourn') dur = (40 + 40 * u) * MIN;
    else if (act === 'feast') dur = (90 + 150 * u) * MIN;
    else if (act === 'visit') dur = (35 + 70 * u) * MIN;
    else { const [a, b] = (o ?? HOME).dur; dur = (a + (b - a) * u) * MIN * (act === 'stroll' && p.org < 0 && season(t) < 3 ? 1.5 : 1); } // người rảnh, trẻ con chơi lâu hơn, trừ mùa đông
  }
  p.act = act; const walk = sit(w, p); if (!fixed) dur += walk;
  if (!secs) { // còn hẹn thì phải đi kịp giờ
    if (due && !(due.at === p.at && due.act === act)) { const leave = leaveBy(w, p); if (t + dur > leave) dur = Math.max(4 * MIN, leave - t); }
  }
  p.ta = t; p.te = Math.round(t + dur); p.tok++;
  if (act !== 'wait' || !p.sess) {
    const s: Session = act === 'drink' && p.booze && p.booze.at === p.at && t - p.booze.t < 5 * HOUR ? p.booze : { act, t, at: p.at, by: ev >= 0 ? [ev] : [], why, ev: -1, x: 0 };
    p.sess = s; if (act === 'drink') p.booze = s; // giữ qua đường về, vì hậu quả của buổi nhậu thường xảy ra trên đường
  }
  trace(w, 'act', p.id, p.at);
  at(w, p.te, J.act, p.id, p.tok);
  if (act === 'work' && p.org >= 0) clockIn(w, p, dur);
};
/** phải rời đây lúc nào để kịp hẹn kế tiếp */
const leaveBy = (w: World, p: Person): number => { const due = nextDuty(w, p); return due ? due.t - reach(w, p, due.at) - 4 * MIN : Infinity; };
/** ước số giây xe chạy, kể cả chậm lại ở ngã rẽ */
const driveS = (w: World, a: Place, b: Place): number => ((1.15 * rideM(w.map, a, b)) / rideV(w)) * (1 + jamGuess(w));
/** có xe thì lấy xe khi đi bộ xa hơn 110 mét, trừ khi tính cả ra chỗ đậu mà vẫn chậm hơn đi bộ (đường một chiều có khi phải vòng) */
const byCar = (w: World, a: Place, b: Place, car: number): boolean => { const m = metres(w.map, a, b); return m > 110 && carS(w, a, b, car) < (1.1 * m) / walkV(w); };
/** lái xe, cộng đi bộ ra xe và từ xe vào cửa */
const carS = (w: World, a: Place, b: Place, car: number): number => { const s = bayOf(w, car); return driveS(w, a, b) + ((s ? metres(w.map, a, s) : 0) + parkM(w, b)) / walkV(w); };
/** số giây từ chỗ ngồi này tới chỗ ngồi kia, tính cả hai quãng trong nhà */
const reach = (w: World, p: Person, to: number): number => { const a = w.places[p.at], b = w.places[to]; if (a === b) return 0; const car = canDrive(w, p) ? carHere(w, p) : -1; return (hall(w, p) + b.deep) / walkV(w) + (car >= 0 && byCar(w, a, b, car) ? carS(w, a, b, car) : busS(w, p, a, b)); };
/** từ chỗ ngồi hiện tại ra cửa, mét */
const hall = (w: World, p: Person): number => (p.step ? w.map.tree[p.step.b].deep[p.step.m] - p.step.q : 0);

/** một người về thì buổi hẹn tan, người kia cũng thôi ngồi lại */
export const part = (w: World, p: Person): void => { const q = w.people[p.mate]; p.mate = -1; if (q?.mate !== p.id) return; q.mate = -1; if (q.act === 'date' && q.at >= 0 && q.te > w.t) { q.te = Math.round(w.t); at(w, q.te, J.act, q.id, ++q.tok); } };
/** Tới chỗ hẹn. Người kia còn trên đường thì giữ bàn rồi đợi, đủ hai người mới là hẹn hò; không tới được thì thôi */
const meet = (w: World, p: Person, ev: number, why: Why[]): void => {
  const q = w.people[p.mate], pl = w.places[p.at], here = q?.at === p.at;
  if (!q || q.mate !== p.id || (!here && bound(w, q) !== p.at)) { part(w, p); start(w, p, 'wait', ev, []); return; }
  const a0 = p.pos, b0 = q.pos; if (here && a0 && b0 && pl.nooks?.length) { const s = nook(w, pl, p, 'date'), far = (x: number, y: number) => Math.sqrt((x - b0[0]) ** 2 + (y - b0[1]) ** 2); if (far(s.x, s.y) + 1 < far(a0[0], a0[1])) { start(w, q, 'wait', q.loveEv, why, HOUR); depart(w, [p], pl.id, 'date', ev, 'walk', -1, undefined, why); return; } } // cùng công viên mà mỗi người một góc: đi lại chỗ người kia
  if (!pairSeats(w, pl, p, here ? q : null) && here && !pl.nooks) { let to = table(w, p); if (to < 0 && w.town.weather === 'clear') to = fav(w, p, 'green', near(w)); if (to >= 0 && to !== p.at) { go(w, p, to, 'date', ev, why, [q, ...flock(w, q)]); return; } } // kín bàn thì rủ nhau sang chỗ khác
  if (!here) { start(w, p, 'wait', ev, why, HOUR); return; }
  const [a, b] = (offerOf(w, pl, 'date') ?? HOME).dur, secs = Math.max(4 * MIN, Math.min((a + (b - a) * roll(w, p.id, R.dur)) * MIN, leaveBy(w, p) - w.t, leaveBy(w, q) - w.t));
  start(w, q, 'date', q.loveEv, why, secs); start(w, p, 'date', ev, why, secs);
};

export const actEnd = (w: World, p: Person): void => {
  const pl = w.places[p.at], act = p.act, paid = act === 'work' || act === 'duty' || act === 'study', h = Math.max(0, w.t - (paid || !p.step ? p.ta : Math.max(p.ta, p.step.t1))) / HOUR, o = offerOf(w, pl, act); // tới chỗ rồi mới tính giờ ăn, giờ chơi
  settle(w, p);
  if (p.mate >= 0 && !p.onward) part(w, p);
  const n = p.need;
  if (act === 'sleep') n.rest = Math.min(100, n.rest + 12.5 * h);
  else if (o) for (const k in o.give) n[k as 'food'] = Math.min(100, n[k as 'food'] + o.give[k as 'food']! * h);
  if (act === 'date' && pl.org >= 0) pay2(w, p, pl, 8);
  if (o && o.cost > 0 && h > 0.1) { pay2(w, p, pl, o.cost * (act === 'drink' ? Math.max(1, h) : 1)); }
  if (act === 'eat' && pl.kind === 'home') { n.food = Math.max(n.food, 85); hhOf(w, p).pantry = Math.max(0, hhOf(w, p).pantry - 0.45); }
  if (act === 'shop') hhOf(w, p).pantry += 4.5 * hhOf(w, p).who.length;
  if (act === 'work' || act === 'duty') { n.food = Math.max(n.food, 55); n.company = Math.min(100, n.company + 4 * h); earn(w, p, h); if (!living(p) || p.at < 0 || p.hurt) return; }
  if (act === 'study') { n.food = Math.max(n.food, 60); n.company = Math.min(100, n.company + 8 * h); n.fun = Math.min(100, n.fun + 3 * h); p.edu = clamp(p.edu + ((0.0021 * 24) / YEAR_DAYS) * Math.min(1.9, lv(w, 'learn', -1, pl.org)) * crowd(w, pl) * (0.4 + p.tr.duty) * (1.2 - p.stress / 130), 0, 1); }
  if (act === 'visit' || act === 'feast' || act === 'date' || act === 'stay') { n.company = Math.min(100, n.company + 22 * h); n.fun = Math.min(100, n.fun + (act === 'visit' ? 6 : 18) * h); }
  if (o?.booze && h > 0.2) {
    bump(w, 'uống');
    const lvl = clamp(drunk(p, p.ta) + (o.booze * h * (0.5 + p.addict + p.stress / 160)) / (p.sex ? 1.15 : 1), 0, 1);
    p.drunk = lvl; p.td = w.t; p.stress = Math.max(0, p.stress - 9 * h); if (p.booze) p.booze.x = lvl; if (lvl > 0.45) found(w, p, () => promote(w, p));
    const was = p.addict; p.addict = clamp(p.addict + lvl * (0.004 + 0.012 * (p.stress / 100)) - 0.001, 0, 1);
    if (was < 0.5 && p.addict >= 0.5) { p.addict = 0.6; const e = emit(w, 'hooked', [p.id], p.at, [['stress', 1 + p.stress / 40, worstEv(p, w.t)]], [], p.addict); p.trBy.duty = e; p.tr.duty *= 0.75; }
  }
  if (act !== 'drink') p.addict = Math.max(0, p.addict - 0.00045);
  if (act !== 'jail' && act !== 'patient') {
    if (act !== 'sleep') mingle(w, p, pl, h); else family(w, p, pl);
    if (pl.ill > 0 && !p.sick) catchFrom(w, p, pl, h);
  }
  if ((act === 'sleep' || act === 'eat') && pl.kind === 'home') sparkFire(w, p, pl, act);
  if (living(p) && p.at === pl.id && !p.hurt && p.act === act && act !== 'jail' && act !== 'patient') smallThing(w, p, pl, act);
  if (living(p) && p.at >= 0 && !p.hurt && p.act === act && p.ta < w.t) decide(w, p);
};
const pay2 = (w: World, p: Person, pl: Place, amount: number): void => {
  const o = orgAt(w, pl), v = venue(w, pl.kind); if (o && v.income === 'retail') amount *= o.priceK;
  hhOf(w, p).money -= amount;
  if (o && v.income === 'retail') { const c = amount * Math.min(0.95, (v.costK ?? 0.5) / o.priceK); o.cash += amount - c; ext(w, -c); o.today += 1; } else { w.town.cash += amount; w.civ.bud.in.fees += amount; }
};

// ---------- chọn việc ----------
interface Pick { s: number; to: number; act: Act; ev: number; why: Why[] }
const picks: Pick[] = [];
export const decide = (w: World, p: Person): void => {
  if (p.act === 'patient' || p.act === 'jail') return;
  settle(w, p); if (p.onward && ride(w, p)) return;
  const t = w.t, vw = walkV(w), a = age(w, p), hh = hhOf(w, p), home = hh.home, h = hour(t), here = w.places[p.at], due = nextDuty(w, p);
  // trẻ nhỏ ở ngoài thì chờ người lớn; quá tối mà không ai đón thì cô giáo dắt về, và nó nhớ
  if (a < 7 && p.at !== home) {
    const grown = here.occ.some((i) => { const q = w.people[i]; return q.hh === p.hh && adult(w, q); });
    if (h < 18.5 && h > 6) { start(w, p, grown ? 'stay' : 'wait', -1, [], (grown ? 20 : 12) * MIN); return; }
    if (!grown) forgotten(w, p);
    const maid = here.occ.map((i) => w.people[i]).find((q) => adult(w, q) && q.act !== 'sleep' && q.act !== 'patient');
    if (!maid && h < 21) { start(w, p, 'wait', -1, [], 15 * MIN); return; }
    depart(w, [p], home, 'home', -1, 'walk'); return;
  }
  if (due) {
    const lead = reach(w, p, due.at) + 6 * MIN, kids = due.act === 'work' && here.id === home ? flock(w, p).filter((k) => { const d = nextDuty(w, k); return d?.act === 'study' && d.t - t < 2.2 * HOUR && d.end - t > 3 * HOUR; }) : [];
    const via = kids.length ? nextDuty(w, kids[0])!.at : -1, lead2 = via >= 0 ? Math.max(lead, reach(w, p, via) + (metres(w.map, w.places[via], w.places[due.at]) + w.places[due.at].deep) / vw + 10 * MIN) : lead;
    if (t >= due.t - lead2) {
      if (due.act === 'work' && slackOff(w, p, due.d)) { start(w, p, 'home', -1, []); return; }
      if (due.act === 'study' && a >= 10 && truant(w, p, due.d)) return;
      if (due.act === 'eat' && due.ev < 0 && due.at !== p.at && full(w.places[due.at])) { // quán đã hẹn trưa nay kín chỗ: sang chỗ khác, không còn chỗ nào thì ăn tại nơi làm
        const [to] = nearLunch(w, p, here, true, w.town.weather !== 'clear'), ap = p.appts[0]; if (to < 0) { p.appts.shift(); p.back = 0; decide(w, p); return; }
        ap.at = to; ap.act = venueTag(w, to) === 'food' ? 'eat' : 'stroll'; go(w, p, to, ap.act, -1); return;
      }
      if (kids.length) { const s = nextDuty(w, kids[0])!; go(w, p, s.at, 'study', due.ev); return; }
      if (a < 7) { // cần người dắt: ai lớn trong nhà đang rảnh thì đi
        const g = here.occ.map((i) => w.people[i]).find((q) => q.hh === p.hh && adult(w, q) && q.act !== 'sleep' && q.act !== 'patient' && !q.hurt && (!nextDuty(w, q) || nextDuty(w, q)!.t > t + 1.2 * HOUR));
        if (g) { actCut(w, g); go(w, g, due.at, 'study', -1); if (p.trip < 0) start(w, p, 'home', -1, [], 15 * MIN); return; } // nhà đông con, một người không dắt hết: đứa ở lại chờ người khác
        if (t < due.t + 1.5 * HOUR) { start(w, p, 'home', -1, [], 15 * MIN); return; }
        p.skipDay = due.d; start(w, p, 'home', -1, []); return;
      }
      go(w, p, due.at, due.act, due.ev); return;
    }
  }
  if (a < 7) { start(w, p, h > 19.5 || h < 6 || p.need.rest < 30 ? 'sleep' : p.need.food < 50 ? 'eat' : 'home', -1, []); return; }
  // có con đang chờ ở trường thì đón
  if (adult(w, p) && h > 15.4 && h < 20 && drunk(p, t) < 0.4) for (const i of hh.who) { const k = w.people[i]; if (age(w, k) < 7 && k.at >= 0 && k.at !== home && k.at !== p.at && k.act === 'wait' && (venueTag(w, k.at) === 'teach' || venueTag(w, k.at) === 'care') && !coming(w, p, k.at)) { go(w, p, k.at, 'wait', -1); return; } }
  if (p.at !== home && flock(w, p).length && here.kind !== 'home') { go(w, p, home, 'home'); return; }
  if (p.need.rest < 9 || (bedtime(w, p) > HOUR && p.need.rest < 45 + 25 * roll(w, p.id, R.pick, 90))) { go(w, p, home, 'sleep'); return; }

  if (hh.car >= 0 && h > 7 && h < 21 && canDrive(w, p) && drunk(p, t) < 0.2) { // xe còn nằm ở quán đêm qua hay ở chỗ sửa: đi bộ tới lấy
    const c = w.cars[hh.car]; if (c.at >= 0 && c.at !== home && c.at !== p.at && c.cond > 0.3 && usable(w, w.places[c.at]) && !hh.who.some((i) => w.people[i].at === c.at) && !coming(w, p, c.at) && (!due || due.t - t > 1.5 * HOUR)) { go(w, p, c.at, 'wait'); return; }
  }
  if (hh.leaving > -2 && p.at === home && h > 6 && h < 17) { const g = tagged(w, 'gate')[0]; go(w, p, g, 'leave', hh.leaving); return; }
  picks.length = 0;
  const room = due ? (due.t - t) / HOUR : 9, n = p.need, rest = restDay(t), wm = worst(p, t), low = wm ? weigh(wm, t) : 0, out = hall(w, p), rich = clamp(hh.money / (60 * hh.who.length) + 0.4, 0.15, 1.6), wet = w.town.weather !== 'clear';
  const add = (pl: number, act: Act, k: number, ev = -1, why: Why[] = []) => {
    if (pl < 0) return;
    const P = w.places[pl], o = offerOf(w, P, act);
    if (o) { if (h < o.hours[0] || h >= o.hours[1] || !usable(w, P)) return; if (full(P)) return; }
    const th = pl === p.at ? 0 : (out + metres(w.map, here, P) + P.deep) / vw / HOUR, dh = o ? (o.dur[0] + o.dur[1]) / 120 : 1; // giờ đi bộ tới đó
    if (dh * 0.5 + 2 * th > room) return;
    let s = 0;
    if (o) for (const g in o.give) { const x = n[g as 'food']; s += urge(x) - urge(Math.min(100, x + o.give[g as 'food']! * dh)); }
    s = (s * k + (o ? 0 : k)) / (1 + (2.4 * th) / (dh + 0.5)) / (o && o.cost ? 1 + ((o.cost * (P.org >= 0 ? w.orgs[P.org].priceK : 1)) / 14) * (1 / rich - 0.5) : 1);
    if (s > 0.02) picks.push({ s: s * (0.6 + 0.8 * roll(w, p.id, R.pick, picks.length + 1)), to: pl, act, ev, why });
  };
  add(home, 'home', 0.55 + (hh.who.length > 1 ? 0.25 : 0));
  if (hh.pantry > 0.4) add(home, 'eat', 0.9);
  if (a >= 12 || h < 19) {
    const N = near(w), free = p.org < 0 && a >= eraOf(w).law.adult;
    if (n.food < 68) add(fav(w, p, 'food', N), 'eat', rich); // còn no thì không ra quán
    if (a >= eraOf(w).law.adult && h > 10) {
      const drinkWhy: Why[] = [n.fun <= n.company ? ['bored', Math.round(urge(n.fun)) / 2, -1] : ['lonely', Math.round(urge(n.company)) / 2, wm && LONE.has(w.log[wm.e].k) ? wm.e : -1]];
      let k = (0.3 + 0.7 * p.tr.social) * (h > 17 ? 1.5 : 0.35) * (rest ? 1.3 : 1) * Math.min(1.8, lv(w, 'booze'));
      const push = (tag: string, m: number, ev: number) => { k *= m; if (m > 1.15) drinkWhy.unshift([tag, Math.round(m * 10) / 10, ev]); };
      if (p.stress > 35) push('stress', 1 + (p.stress - 35) / 22, wm?.e ?? -1); else if (wm) push('upset', 1 + low / 50, wm.e); // chuyện buồn chưa nguôi: tìm tới quán
      if (p.org < 0 && !p.retired && p.idleEv > 0) push(w.log[p.idleEv].k === 'grown' ? 'nojob' : 'jobless', 1.4, p.idleEv); // 0 là chưa có việc từ trước ngày ghi sổ
      if (p.addict > 0.2) { const e = p.trBy.duty ?? -1; push('hooked', 1 + 3 * p.addict, e >= 0 && w.log[e].k === 'hooked' ? e : -1); }
      if (p.preg || p.sick) k *= 0.05; if (hh.who.some((i) => age(w, w.people[i]) < 7) && p.addict < 0.5) k *= 0.45;
      add(fav(w, p, 'booze', N), 'drink', k, -1, drinkWhy);
    }
    if (!wet && h > 6 && h < 20.5) add(lawn(w, p), 'stroll', (0.9 + 0.4 * p.tr.social) * (free && h > 9 && h < 17 ? 2 : 1)); // không vướng ca, vướng lớp thì ban ngày hay ra ngoài
    if (a > 13 && a < 32 && tagged(w, 'club').length && h > 13) add(fav(w, p, 'club', N), 'stroll', 0.9 + 0.5 * p.tr.social);
    if (a > 58 && tagged(w, 'tea').length && h > 7 && h < 18) add(fav(w, p, 'tea', N), 'stroll', 1.1);
    if (a >= 12 && hh.pantry < 1.6 * hh.who.length) add(fav(w, p, 'shop', N), 'shop', 1.2 + (2 - hh.pantry / hh.who.length) * 1.6);
    if (rest && h > 7 && h < 11) add(fav(w, p, 'pray', N), 'pray', 0.5 + 1.2 * p.tr.kind);
    if (low > 30 && wm && w.log[wm.e].k === 'die') { const g = tagged(w, 'grave')[0]; if (g !== undefined && h > 7 && h < 18) add(g, 'mourn', (low / 100) * (rest ? 1.2 : 0.3), wm.e); }
    if (p.lover >= 0 || p.affair >= 0) { const q = sweet(w, p); if (datable(w, q) && h > 9 && h < 21) add(h > 16 || wet ? table(w, p) : fav(w, p, 'green', N), 'date', 2.4, p.loveEv); }
    if (p.crush >= 0 && h > 9 && h < 21) { const q = w.people[p.crush], c = q.at >= 0 ? w.places[q.at] : null; if (c && q.act !== 'sleep' && q.act !== 'jail') { if (q.at === hhOf(w, q).home) add(q.at, 'visit', 14, p.rel.get(q.id)?.by ?? -1); else { const o = c.kind === 'home' ? undefined : venue(w, c.kind).offers[0]; if (o && o.act !== 'drink') add(q.at, o.act, 2.2, p.rel.get(q.id)?.by ?? -1); } } } // hay kiếm cớ tới chỗ người mình để ý
    if (n.company < 55 && h > 9 && h < 21) for (const [id, r] of p.rel) if (r.aff > 30 && r.fam > 20 && id !== p.spouse && roll(w, p.id, R.mode, id) < 0.25) { const q = w.people[id]; if (living(q) && q.hh !== p.hh && q.at === hhOf(w, q).home && q.act !== 'sleep' && q.act !== 'jail') { add(q.at, 'visit', urge(n.company) * 0.5, r.by); break; } }
  }
  if (p.sick && p.sick.sev > 0.35 && a > 6) { picks.length = 0; picks.push({ s: 1, to: home, act: n.food < 40 && p.at === home ? 'eat' : 'sleep', ev: p.sick.ev, why: [] }); }
  if (steal(w, p, here)) return;
  if (!picks.length) picks.push({ s: 1, to: home, act: 'home', ev: -1, why: [] });
  // lấy ba việc đáng nhất rồi chọn theo bình phương điểm: đoán được phần lớn, không cứng như máy
  picks.sort((x, y) => y.s - x.s); if (picks.length > 3) picks.length = 3;
  let sum = 0; for (const x of picks) sum += x.s * x.s;
  let u = roll(w, p.id, R.pick) * sum, c = picks[0];
  for (const x of picks) { u -= x.s * x.s; if (u <= 0) { c = x; break; } }
  if (ban && ban.p === p.id && ban.act === c.act && t >= ban.t0 && t <= ban.t1) c = { s: 1, to: home, act: 'home', ev: -1, why: [] };
  if (c.act === 'date') { const q = sweet(w, p), last = p.at !== c.to; actCut(w, q); p.mate = q.id; q.mate = p.id; if (q.at === c.to && last) { go(w, p, c.to, 'date', c.ev, c.why); go(w, q, c.to, 'date', q.loveEv); return; } if (q.at !== c.to) go(w, q, c.to, 'date', q.loveEv); } // ai còn phải đi thì lên đường trước, người ở sẵn đó mới biết là sẽ có người tới
  go(w, p, c.to, c.act, c.ev, c.why);
};
/** chỉ dùng khi thử phản chứng: cấm một người làm một việc trong một khoảng, rồi xem chuyện sau đó còn xảy ra không */
let ban: { p: number; act: Act; t0: number; t1: number } | null = null;
export const forbid = (b: typeof ban): void => { ban = b; };

/** lớp đông quá thì học kém đi */
const crowd = (w: World, pl: Place): number => { const o = orgAt(w, pl); if (!o) return 1; let t = 0; for (const x of o.posts) if (x.who >= 0) t++; const k = pl.occ.length / Math.max(1, t); return k < 26 ? 1 : Math.max(0.45, 26 / k); };
const venueTag = (w: World, id: number) => (w.places[id].kind === 'home' ? 'home' : venue(w, w.places[id].kind).tag);
/** đang trên đường tới đâu, tính cả lúc đợi buýt; -1: không đi đâu */
const bound = (w: World, p: Person): number => p.onward?.to ?? w.trips.get(p.trip)?.to ?? -1;
const coming = (w: World, p: Person, to: number): boolean => hhOf(w, p).who.some((i) => { const q = w.people[i]; return q.id !== p.id && bound(w, q) === to; });
/** chỗ dạo quen; đông quá thì sang chỗ gần nhất còn thoáng */
const lawn = (w: World, p: Person): number => { const g = fav(w, p, 'green', near(w)); if (g < 0 || !full(w.places[g])) return g; let b = -1, d = Infinity; for (const i of tagged(w, 'green')) { const q = w.places[i], m = metres(w.map, w.places[p.at], q); if (m < d && usable(w, q) && !full(q)) { d = m; b = i; } } return b; };
/** quán quen còn bàn cho hai người; không thì quán gần nhất còn bàn. -1: tối nay đâu cũng kín */
const table = (w: World, p: Person): number => { const g = fav(w, p, 'food', near(w)); if (g >= 0 && roomForTwo(w, w.places[g])) return g; let b = -1, d = Infinity; for (const i of tagged(w, 'food')) { const q = w.places[i], m = metres(w.map, w.places[p.at], q); if (m < d && usable(w, q) && roomForTwo(w, q)) { d = m; b = i; } } return b; };
/** hẹn với ai: có tình riêng thì nửa số lần là người ấy */
const sweet = (w: World, p: Person): Person => w.people[p.affair >= 0 && roll(w, p.id, R.love, 9) < 0.5 ? p.affair : Math.max(p.lover, p.affair)];
const datable = (w: World, q: Person): boolean => living(q) && q.at >= 0 && !q.hurt && (q.act === 'home' || q.act === 'stroll' || q.act === 'eat') && !q.sick && (nextDuty(w, q)?.t ?? Infinity) > w.t + 2.5 * HOUR;
/** bỏ dở việc đang làm (không được thưởng) */
export const actCut = (w: World, p: Person): void => { settle(w, p); if (p.mate >= 0) part(w, p); p.tok++; p.onward = null; };
/** gọi một người bỏ việc đang làm để tới một nơi */
export const summon = (w: World, p: Person, to: number, act: Act, ev: number): boolean => {
  if (!living(p) || p.at < 0 || p.hurt || p.act === 'patient' || p.act === 'jail' || p.at === to || age(w, p) < 14) return false;
  actCut(w, p); go(w, p, to, act, ev); return true;
};
/** trẻ dưới 14 tuổi bệnh nặng: không tự đi viện được */
const tooIll = (w: World, p: Person): boolean => p.sick !== null && p.sick.on && p.sick.sev > GRAVE && age(w, p) < 14;
/** Người lớn trong nhà bế đứa trẻ bệnh nặng tới nơi chữa. Không ai lớn ở cạnh thì gọi một người về, lát nữa thử lại; cả nhà không còn ai đi được thì thôi */
export const carry = (w: World, k: Person, ev: number): void => {
  const s = tagged(w, 'heal')[0]; if (s === undefined || !living(k) || k.sick?.ev !== ev || !tooIll(w, k) || k.act === 'patient') return;
  const all = hhOf(w, k).who.map((i) => w.people[i]).filter((q) => adult(w, q) && !q.hurt && q.act !== 'patient' && q.act !== 'jail'), here = k.at >= 0 && !k.hurt ? all.find((q) => q.at === k.at) : undefined;
  if (k.at === s) { start(w, k, 'patient', ev, []); return; }
  if (here) { actCut(w, k); actCut(w, here); go(w, here, s, 'visit', ev, [], [k]); return; }
  if (k.at >= 0 && all.length && !all.some((q) => bound(w, q) === k.at)) for (const q of all) if (summon(w, q, k.at, 'visit', ev)) break;
  if (all.length && w.t < k.sick.to - 4 * HOUR) later(w, 30 * MIN, J.carry, k.id, ev);
};
export const invite = (p: Person, x: { t: number; end: number; at: number; act: Act; ev: number }): void => { if (p.appts.length < 4 && !p.appts.some((a) => a.t < x.end && x.t < a.end)) { p.appts.push(x); p.appts.sort((a, b) => a.t - b.t); } };

/** hôm nay có trốn việc không: tính một lần mỗi ca */
const slackOff = (w: World, p: Person, d: number): boolean => {
  if (p.sick && p.sick.sev > 0.3) { p.skipDay = d; return true; }
  if (roll(w, p.id, R.skip) >= 0.012 * (1 + p.stress / 25) * (1.7 - 1.4 * p.tr.duty) * (1 + 5 * drunk(p, w.t)) * (1 + 2 * p.addict)) return false;
  p.skipDay = d; p.slack += 1; return true;
};
/** bị bỏ quên: ai lớn trong nhà đang say thì đó là nguyên nhân */
const forgotten = (w: World, p: Person): void => {
  const who = hhOf(w, p).who.map((i) => w.people[i]).filter((q) => adult(w, q)), tipsy = (q: Person) => q.booze !== null && w.t - q.booze.t < 9 * HOUR, g = who.find(tipsy) ?? who[0];
  p.care = (p.care * p.careN + 0.1 * 4) / (p.careN + 4); p.careN += 4;
  if (!g || roll(w, p.id, R.care) > 0.5) return;
  const s = tipsy(g) ? promote(w, g) : worstEv(g, w.t), e = emit(w, 'left', [p.id, g.id], p.at, s >= 0 ? [['away', 2, s]] : [['duty', 2, g.trBy.duty ?? -1]]);
  feel(w, p, e, -1, 30); const r = p.rel.get(g.id); if (r) { r.aff -= 12; r.by = e; }
};
