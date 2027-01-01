// Một ngày của một người: tới hạn thì đi làm, đi học; rảnh thì chọn việc đáng nhất theo nhu cầu (needs-based AI kiểu The Sims, nơi chốn tự rao).
// Không ai bị gọi mỗi nhịp: mỗi người chỉ thức dậy trong hàng đợi khi xong một việc hay tới một nơi.
import type { Offer } from '../era/era.ts';
import type { Act, Person, Place, Route, Session, Trip, Why, World } from './types.ts';
import { DAY, HOUR, MIN, YEAR_DAYS } from './types.ts';
import { clamp } from './hub.ts';
import { haul, metres, route } from './city.ts';
import { BASE } from '../civ/era.ts';
import { bump, ext, lv } from '../civ/state.ts';
import { crashOdds } from './crash.ts';
import { clockIn, earn, steal } from './money.ts';
import { family, mingle } from './social.ts';
import { catchFrom, layDown } from './health.ts';
import { sparkFire } from './fire.ts';
import { goneAway } from './home.ts';
import { fixed,
  adult, affOf, age, at, day, drunk, emit, enterPlace, eraOf, fav, feel, hhOf, hour, J, leavePlace, living, orgAt, promote, R, restDay, roll, settle, tagged, trace, usable, venue, weigh, worst, worstEv,
} from './world.ts';

const near = (w: World) => (a: Place, b: Place) => metres(w.map, a, b);
const HOME: Offer = { act: 'home', give: { fun: 4, company: 3 }, cost: 0, dur: [50, 150], hours: [0, 24] };
const SUPPER: Offer = { act: 'eat', give: { food: 130 }, cost: 0, dur: [25, 45], hours: [0, 24] };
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
    if (w.places[o.at].shut <= w.t && w.places[o.at].cond > 0.05) for (let d = d0 - 1; d <= d0 + 1; d++) {
      if (d === p.workDay || d === p.skipDay || d % 6 === po.off) continue;
      const s = d * DAY + po.shift * HOUR, end = s + v.hours * HOUR;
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
export const depart = (w: World, who: Person[], to: number, act: Act, ev: number, mode: 'walk' | 'ride', car = -1, from?: { edge: number; off: number }, why: Why[] = []): Trip => {
  const lead = who[0], src = lead.at, A = src >= 0 ? w.places[src] : from!, B = w.places[to], rt: Route = route(w.map, A.edge, A.off, B.edge, B.off);
  const slow = Math.min(...who.map((p) => (age(w, p) < 6 || age(w, p) > 72 ? 0.8 : 1))), v = mode === 'ride' ? Math.max(0.05, rt.len / Math.max(0.5, haul(w.map, rt, eraOf(w).ride.v, roadCap(w), w.t, true))) : eraOf(w).walk * slow;
  if (mode === 'ride') { const slow = (v > 0 ? eraOf(w).ride.v / v : 1) - 1; if (act === 'work') w.civ.n.jam = (w.civ.n.jam ?? 0) + (slow - (w.civ.n.jam ?? 0)) * 0.02; const f = lv(w, 'toll'); if (f > 0 && rt.nodes.length > 4) { hhOf(w, lead).money -= f; w.town.cash += f; w.civ.bud.in.toll += f; } } else if (act === 'work' && rt.len > 700) { const f = lv(w, 'fare') * 0.5; if (f > 0) { hhOf(w, lead).money -= f; w.town.cash += f; w.civ.bud.in.fees += f; } }
  const id = w.nTrip++, trip: Trip = { id, who: who.map((p) => p.id), mode, car, unit: -1, from: src, to, route: rt, v, t0: w.t, t1: w.t + Math.max(5, Math.round(rt.len / v)), act, ev, why, drive: mode === 'ride' ? lead.id : -1 };
  for (const p of who) { settle(w, p); leavePlace(w, p); p.scene = -1; p.trip = id; p.act = act; p.ta = w.t; p.te = trip.t1; p.tok++; trace(w, 'go', p.id, to, id); }
  if (car >= 0) { const c = w.cars[car]; if (c.at >= 0) w.places[c.at].car.splice(w.places[c.at].car.indexOf(car), 1); c.at = -1; c.trip = id; }
  w.trips.set(id, trip);
  at(w, trip.t1, J.trip, id);
  if (mode === 'ride') { const o = crashOdds(w, trip, lead); if (roll(w, lead.id, R.crash) < o.p) at(w, w.t + (0.15 + 0.8 * roll(w, lead.id, R.crash, 1)) * (trip.t1 - w.t), J.crash, id); }
  return trip;
};
/** trẻ dưới 7 tuổi của nhà đang ở cùng chỗ: phải có người lớn dắt */
const flock = (w: World, p: Person): Person[] => (adult(w, p) ? hhOf(w, p).who.map((i) => w.people[i]).filter((k) => k.id !== p.id && k.at === p.at && age(w, k) < 7 && k.at >= 0 && !k.hurt && k.act !== 'patient' && k.act !== 'jail') : []);

/** phí vào phố, xe công nhanh thì có người để xe ở nhà mà đi. Ai để thì để hẳn, nhà ít tiền bỏ trước */
const leaves = (w: World, p: Person): boolean => { const x = 0.75 * lv(w, 'toll') + 0.6 * Math.max(0, lv(w, 'walkv') / 1.6 - 1); return x > 0 && fixed(w, p.id, 977, R.keys) < Math.min(0.7, x) * (hhOf(w, p).money < 300 ? 1.25 : 0.85); };
export const go = (w: World, p: Person, to: number, act: Act, ev = -1, why: Why[] = []): void => {
  if (p.at === to) { start(w, p, act, ev, why); return; }
  const from = w.places[p.at], home = hhOf(w, p).home, away = p.at !== home, party = [p];
  if (away || act === 'leave' || act === 'stroll' || act === 'pray' || act === 'feast' || (act === 'eat' && to !== home) || act === 'study') for (const k of flock(w, p)) if (party.length < 5) party.push(k);
  let car = canDrive(w, p) && !(!away && leaves(w, p)) ? carHere(w, p) : -1, mode: 'walk' | 'ride' = 'walk';
  const far = metres(w.map, from, w.places[to]);
  if (car >= 0 && (far > 260 || (away && to === home))) {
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
  if (mode === 'walk') car = -1;
  depart(w, party, to, act, ev, mode, car, undefined, why);
};

export const tripEnd = (w: World, id: number): void => {
  const trip = w.trips.get(id);
  if (!trip) return;
  w.trips.delete(id);
  if (trip.car >= 0) { const c = w.cars[trip.car]; c.trip = -1; c.at = trip.to; w.places[trip.to].car.push(c.id); }
  const party = trip.who.map((i) => w.people[i]).filter((p) => p.trip === id), lead = party[0], pl = w.places[trip.to];
  for (const p of party) { settle(w, p); enterPlace(w, p, trip.to); }
  if (trip.act === 'work' && lead) { const x = (trip.t1 - trip.t0) * BASE.walk * w.civ.pace; lead.comm = lead.comm < 0 ? x : 0.75 * lead.comm + 0.25 * x; }
  if (trip.act === 'leave') { goneAway(w, party, trip.ev); return; }
  const ok = pl.fire < 0 && pl.cond > 0.05 && (usable(w, pl) || trip.act === 'home' || trip.act === 'work' || trip.act === 'duty' || trip.act === 'visit' || trip.act === 'mourn');
  for (const p of party) {
    if (!ok) { start(w, p, 'wait', -1, []); continue; } // tới nơi mới biết đóng cửa
    if (trip.act === 'study' && adult(w, p)) { start(w, p, 'wait', trip.ev, []); continue; } // dắt con tới trường rồi đi tiếp
    start(w, p, p === lead ? trip.act : trip.act === 'study' ? 'study' : p.at === hhOf(w, p).home ? 'home' : 'stay', trip.ev, trip.why);
  }
};

// ---------- bắt đầu và xong một việc ----------
const offerOf = (w: World, pl: Place, act: Act): Offer | undefined => (pl.kind === 'home' ? (act === 'eat' ? SUPPER : HOME) : venue(w, pl.kind).offers.find((o) => o.act === act));
export const start = (w: World, p: Person, act: Act, ev: number, why: Why[], secs = 0): void => {
  settle(w, p);
  if (act === 'patient') { layDown(w, p, Math.max(2 * HOUR, (p.sick?.to ?? 0) - w.t)); return; }
  const pl = w.places[p.at], due = nextDuty(w, p), t = w.t;
  let dur = secs;
  if (!dur) {
    const o = offerOf(w, pl, act), u = roll(w, p.id, R.dur);
    if (act === 'work' || act === 'study' || act === 'strike') {
      const x = due && due.at === p.at && due.act === act ? due : null;
      if (x) { p.workDay = x.d; if (t > x.t + 20 * MIN) p.slack += 0.25; dur = Math.max(10 * MIN, x.end - t); } else { act = 'wait'; dur = 5 * MIN; }
    } else if (act === 'sleep') { const b = bedtime(w, p); dur = b ? Math.max(HOUR, b + (u - 0.5) * 1.4 * HOUR) : (1 + u) * HOUR; } else if (act === 'wait') dur = (6 + 12 * u) * MIN;
    else if (act === 'stay') dur = 45 * MIN;
    else if (act === 'duty') dur = 2 * HOUR;
    else if (act === 'mourn') dur = (40 + 40 * u) * MIN;
    else if (act === 'feast') dur = (90 + 150 * u) * MIN;
    else if (act === 'visit') dur = (35 + 70 * u) * MIN;
    else { const [a, b] = (o ?? HOME).dur; dur = (a + (b - a) * u) * MIN; }
    // còn hẹn thì phải đi kịp giờ
    if (due && !(due.at === p.at && due.act === act)) { const leave = due.t - reach(w, p, due.at) - 4 * MIN; if (leave > t && t + dur > leave) dur = Math.max(4 * MIN, leave - t); }
  }
  p.act = act; p.ta = t; p.te = Math.round(t + dur); p.tok++;
  if (act !== 'wait' || !p.sess) {
    const s: Session = act === 'drink' && p.booze && p.booze.at === p.at && t - p.booze.t < 5 * HOUR ? p.booze : { act, t, at: p.at, by: ev >= 0 ? [ev] : [], why, ev: -1, x: 0 };
    p.sess = s; if (act === 'drink') p.booze = s; // giữ qua đường về, vì hậu quả của buổi nhậu thường xảy ra trên đường
  }
  trace(w, 'act', p.id, p.at);
  at(w, p.te, J.act, p.id, p.tok);
  if (act === 'work' && p.org >= 0) clockIn(w, p, dur);
};
const reach = (w: World, p: Person, to: number): number => { const m = metres(w.map, w.places[p.at], w.places[to]); return m > 260 && canDrive(w, p) && carHere(w, p) >= 0 ? (m / eraOf(w).ride.v) * (1 + jamGuess(w)) + 60 : m / eraOf(w).walk; };

export const actEnd = (w: World, p: Person): void => {
  const pl = w.places[p.at], h = (w.t - p.ta) / HOUR, act = p.act, o = offerOf(w, pl, act);
  settle(w, p);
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
    p.drunk = lvl; p.td = w.t; p.stress = Math.max(0, p.stress - 9 * h); if (p.booze) p.booze.x = lvl;
    const was = p.addict; p.addict = clamp(p.addict + lvl * (0.004 + 0.012 * (p.stress / 100)) - 0.001, 0, 1);
    if (was < 0.5 && p.addict >= 0.5) { p.addict = 0.6; const e = emit(w, 'hooked', [p.id], p.at, [['stress', 1 + p.stress / 40, worstEv(p, w.t)]], [], p.addict); p.trBy.duty = e; p.tr.duty *= 0.75; }
  }
  if (act !== 'drink') p.addict = Math.max(0, p.addict - 0.00045);
  if (act !== 'jail' && act !== 'patient') {
    if (act !== 'sleep') mingle(w, p, pl, h); else family(w, p, pl);
    if (pl.ill > 0 && !p.sick) catchFrom(w, p, pl, h);
  }
  if ((act === 'sleep' || act === 'eat') && pl.kind === 'home') sparkFire(w, p, pl, act);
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
  settle(w, p);
  const t = w.t, a = age(w, p), hh = hhOf(w, p), home = hh.home, h = hour(t), here = w.places[p.at], due = nextDuty(w, p);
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
    if (t >= due.t - lead - (kids.length ? 25 * MIN : 0)) {
      if (due.act === 'work' && slackOff(w, p, due.d)) { start(w, p, 'home', -1, []); return; }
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
  const room = due ? (due.t - t) / HOUR : 9, n = p.need, rest = restDay(t), wm = worst(p, t), low = wm ? weigh(wm, t) : 0, rich = clamp(hh.money / (60 * hh.who.length) + 0.4, 0.15, 1.6), wet = w.town.weather !== 'clear';
  const add = (pl: number, act: Act, k: number, ev = -1, why: Why[] = []) => {
    if (pl < 0) return;
    const P = w.places[pl], o = offerOf(w, P, act);
    if (o) { if (h < o.hours[0] || h >= o.hours[1] || !usable(w, P)) return; if (P.kind !== 'home' && P.occ.length >= P.cap) return; }
    const d = pl === p.at ? 0 : metres(w.map, here, P), dh = o ? (o.dur[0] + o.dur[1]) / 120 : 1;
    if (dh * 0.5 + (2 * d) / 4000 > room) return;
    let s = 0;
    if (o) for (const g in o.give) { const x = n[g as 'food']; s += urge(x) - urge(Math.min(100, x + o.give[g as 'food']! * dh)); }
    s = (s * k + (o ? 0 : k)) / (1 + d / 900) / (o && o.cost ? 1 + ((o.cost * (P.org >= 0 ? w.orgs[P.org].priceK : 1)) / 14) * (1 / rich - 0.5) : 1);
    if (s > 0.02) picks.push({ s: s * (0.6 + 0.8 * roll(w, p.id, R.pick, picks.length + 1)), to: pl, act, ev, why });
  };
  add(home, 'home', 0.55 + (hh.who.length > 1 ? 0.25 : 0));
  if (hh.pantry > 0.4) add(home, 'eat', 0.9);
  if (a >= 12 || h < 19) {
    const N = near(w);
    add(fav(w, p, 'food', N), 'eat', 0.8 * rich);
    if (a >= eraOf(w).law.adult && h > 10) {
      const drinkWhy: Why[] = [n.fun <= n.company ? ['bored', Math.round(urge(n.fun)) / 2, -1] : ['lonely', Math.round(urge(n.company)) / 2, -1]];
      let k = (0.35 + 0.8 * p.tr.social) * (h > 17 ? 1.5 : 0.35) * (rest ? 1.3 : 1) * Math.min(1.8, lv(w, 'booze'));
      if (p.stress > 35) { const m = 1 + (p.stress - 35) / 22; k *= m; drinkWhy.unshift(['stress', Math.round(m * 10) / 10, wm?.e ?? -1]); }
      if (p.addict > 0.2) { const m = 1 + 3 * p.addict; k *= m; drinkWhy.unshift(['hooked', Math.round(m * 10) / 10, -1]); }
      if (p.preg || p.sick) k *= 0.05; if (hh.who.some((i) => age(w, w.people[i]) < 7) && p.addict < 0.5) k *= 0.45;
      add(fav(w, p, 'booze', N), 'drink', k, -1, drinkWhy);
    }
    if (!wet && h > 6 && h < 20.5) add(fav(w, p, 'green', N), 'stroll', 0.9 + 0.4 * p.tr.social);
    if (a > 13 && a < 32 && tagged(w, 'club').length && h > 13) add(fav(w, p, 'club', N), 'stroll', 0.9 + 0.5 * p.tr.social);
    if (a > 58 && tagged(w, 'tea').length && h > 7 && h < 18) add(fav(w, p, 'tea', N), 'stroll', 1.1);
    if (a >= 12 && hh.pantry < 1.6 * hh.who.length) add(fav(w, p, 'shop', N), 'shop', 1.2 + (2 - hh.pantry / hh.who.length) * 1.6);
    if (rest && h > 7 && h < 11) add(fav(w, p, 'pray', N), 'pray', 0.5 + 1.2 * p.tr.kind);
    if (low > 30 && wm && w.log[wm.e].k === 'die') { const g = tagged(w, 'grave')[0]; if (g !== undefined && h > 7 && h < 18) add(g, 'mourn', (low / 100) * (rest ? 1.2 : 0.3), wm.e); }
    if (p.lover >= 0 || p.affair >= 0) { const q = w.people[p.affair >= 0 && roll(w, p.id, R.love, 9) < 0.5 ? p.affair : Math.max(p.lover, p.affair)]; if (datable(w, q) && h > 9 && h < 21) add(fav(w, p, h > 16 || wet ? 'food' : 'green', N), 'date', 2.4, p.loveEv); }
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
  if (c.act === 'date') { const q = w.people[p.affair >= 0 && roll(w, p.id, R.love, 9) < 0.5 ? p.affair : Math.max(p.lover, p.affair)]; actCut(w, q); go(w, q, c.to, 'date', q.loveEv); }
  go(w, p, c.to, c.act, c.ev, c.why);
};
/** chỉ dùng khi thử phản chứng: cấm một người làm một việc trong một khoảng, rồi xem chuyện sau đó còn xảy ra không */
let ban: { p: number; act: Act; t0: number; t1: number } | null = null;
export const forbid = (b: typeof ban): void => { ban = b; };

/** đường chứa được bao nhiêu xe so với ngày đầu; giờ vào ca rải ra thì cùng một con đường chịu được nhiều hơn */
export const roadCap = (w: World): number => Math.max(0.4, lv(w, 'roadcap') * lv(w, 'shifts'));
/** ai cũng đoán chừng đường đông cỡ nào từ mấy hôm trước, nên kẹt bất thường thì vẫn trễ */
const jamGuess = (w: World): number => w.civ.n.jam ?? 0;
/** lớp đông quá thì học kém đi */
const crowd = (w: World, pl: Place): number => { const o = orgAt(w, pl); if (!o) return 1; let t = 0; for (const x of o.posts) if (x.who >= 0) t++; const k = pl.occ.length / Math.max(1, t); return k < 26 ? 1 : Math.max(0.45, 26 / k); };
const venueTag = (w: World, id: number) => (w.places[id].kind === 'home' ? 'home' : venue(w, w.places[id].kind).tag);
const coming = (w: World, p: Person, to: number): boolean => hhOf(w, p).who.some((i) => { const q = w.people[i]; return q.id !== p.id && q.trip >= 0 && w.trips.get(q.trip)?.to === to; });
const datable = (w: World, q: Person): boolean => living(q) && q.at >= 0 && !q.hurt && (q.act === 'home' || q.act === 'stroll' || q.act === 'eat') && !q.sick && (nextDuty(w, q)?.t ?? Infinity) > w.t + 2.5 * HOUR;
/** bỏ dở việc đang làm (không được thưởng) */
export const actCut = (w: World, p: Person): void => { settle(w, p); p.tok++; };
/** gọi một người bỏ việc đang làm để tới một nơi */
export const summon = (w: World, p: Person, to: number, act: Act, ev: number): boolean => {
  if (!living(p) || p.at < 0 || p.hurt || p.act === 'patient' || p.act === 'jail' || p.at === to || age(w, p) < 14) return false;
  actCut(w, p); go(w, p, to, act, ev); return true;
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
