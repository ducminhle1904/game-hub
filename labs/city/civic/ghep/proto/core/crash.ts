// Va chạm trên đường. Mỗi chuyến xe mang một xác suất tính từ người lái và trời đất lúc khởi hành;
// tới đúng giây đó thì xem trên đoạn đường ấy đang thật sự có ai.
import type { Person, Trip, World } from './types.ts';
import { clamp } from './hub.ts';
import { gap, q16, spotAt } from './city.ts';
import { whereIs } from './inside.ts';
import { leaveCar } from './park.ts';
import { block, help } from './rescue.ts';
import { witness } from './social.ts';
import { lv } from '../civ/state.ts';
import { age, drunk, emit, eraOf, feel, living, night, O, Odds, orChance, promote, R, roll, settle, trace, wardOf, worst, weigh } from './world.ts';

const C = new Odds();
/** rủi ro nền mỗi km xe chạy */
const PER_KM = 0.0008;
export const crashOdds = (w: World, trip: Trip, p: Person): Odds => {
  const d = drunk(p, w.t), T = w.town, m = worst(p, w.t), sad = m ? weigh(m, w.t) : 0;
  C.base((trip.route.len / 1000) * PER_KM * eraOf(w).ride.risk * wardRisk(w, trip)).by(1 + 150 * d * d, 'drunk', d > 0.15 ? -2 : -1).by(T.weather === 'storm' ? 4 : T.weather === 'snow' ? 2.6 : T.weather === 'rain' ? 1.7 : 1, T.weather, T.weatherEv);
  C.by(night(w.t) ? 1.5 : 1, 'night').by(p.need.rest < 28 ? 2.6 : 1, 'tired', -1).by(1 + sad / 45, 'upset', m?.e ?? -1).tr(p, 'brave', 0.6 + 0.9 * p.tr.brave).by(age(w, p) < 21 ? 1.8 : age(w, p) > 72 ? 2 : 1, 'age').by(w.map.blocked.length ? 1.3 : 1, 'jam', w.map.blocked.length ? [...w.incs.values()].find((x) => x.blocked)?.ev ?? -1 : -1);
  if (C.p > 0.45) C.p = 0.45;
  return C;
};
/** đèn đường, đội dìu người say: việc của từng khu, tính theo khu của nơi xuất phát */
const wardRisk = (w: World, t: Trip): number => { if (t.from < 0) return 1; const k = wardOf(w, t.from); return k < 0 ? 1 : lv(w, 'crash', k) / lv(w, 'crash'); };
export const crash = (w: World, id: number): void => {
  const trip = w.trips.get(id); if (!trip) return;
  const lead = w.people[trip.drive]; if (!living(lead) || lead.trip !== id) return;
  const pos = spotAt(w.map, trip.route, trip.v * (w.t - trip.t0)), dr = drunk(lead, w.t), hit: Trip[] = [];
  for (const o of w.trips.values()) { if (o.id === id || o.mode === 'unit' || o.mode === 'bus' || o.t0 >= w.t) continue; if (gap(spotAt(w.map, o.route, o.v * (w.t - o.t0)), pos) < (o.mode === 'ride' ? 12 : 6)) { hit.push(o); if (hit.length > 1) break; } }
  crashOdds(w, trip, lead);
  const why = O.base(0).why().concat(C.why()).map((x) => (x[2] === -2 ? ([x[0], x[1], promote(w, lead)] as typeof x) : x)), first = why.length || trip.ev < 0 ? [] : [trip.ev];
  const vict: { p: Person; sev: number }[] = [], cars = [trip.car], force = clamp(0.2 + 0.26 * dr + 0.26 * roll(w, lead.id, R.hurt), 0, 1), all: number[] = [lead.id];
  const end = (t: Trip, k: number) => { for (const i of t.who) { const p = w.people[i], s = whereIs(w, p); if (p.trip === t.id && 'xy' in s) p.pos = [q16(s.xy[0]), q16(s.xy[1])]; } leaveCar(w, t); w.trips.delete(t.id); w.places[t.to].due -= t.who.length; for (const i of t.who) { const p = w.people[i]; if (p.trip !== t.id) continue; settle(w, p); p.trip = -1; p.onward = null; p.act = 'wait'; p.tok++; if (i !== lead.id) all.push(i); vict.push({ p, sev: clamp(force * k * (0.3 + 0.95 * roll(w, i, R.hurt, 1) ** 3) * (age(w, p) > 65 ? 1.25 : 1), 0, 1) }); } };
  // phần lớn chỉ xây xát, thỉnh thoảng mới có ca nặng: mũ ba của một số đều cho cái đuôi dài đó
  end(trip, hit.length && hit[0].mode === 'walk' ? 0.25 : hit.length ? 0.8 : 0.95);
  for (const o of hit) { end(o, o.mode === 'walk' ? 1.35 : 0.8); if (o.car >= 0) cars.push(o.car); }
  const worstSev = Math.max(...vict.map((v) => v.sev)), e = emit(w, 'crash', all, -1, first.length ? why : orChance(why), first, worstSev, hit.length ? (hit[0].mode === 'walk' ? 'walker' : 'ride') : 'alone');
  const inc = help(w, 'crash', e, -1, vict, lead.id, 'hurt', pos, { law: 1, tow: 1 });
  inc.cars = cars; for (const v of vict) { v.p.scene = inc.id; trace(w, 'act', v.p.id, -1); }
  for (const c of cars) { const x = w.cars[c]; x.trip = -1; x.at = -1; x.bay = -1; x.scene = inc.id; x.cond = clamp(x.cond - force * (0.4 + 0.6 * roll(w, c, R.hurt)), 0.05, 1); }
  inc.blocked = true; block(w, pos.road, true);
  for (const v of vict) { feel(w, v.p, e, -1, 14 + v.sev * 40); if (v.p.id !== lead.id) { const r = v.p.rel.get(lead.id); if (r) { r.aff -= 30; r.by = e; } } }
  for (const i of w.map.onEdge[pos.road]) if (gap(w.places[i], pos) < 40) witness(w, w.places[i], e, 3);
};
