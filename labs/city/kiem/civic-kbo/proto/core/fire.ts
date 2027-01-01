// Cháy: ngọn lửa lớn dần từng hai phút, đội cứu hoả ghìm lại. Tới sớm thì cháy sém, tới muộn thì mất nhà và lan sang nhà bên.
import type { Act, Incident, Person, Place, Unit, World } from './types.ts';
import { DAY, HOUR, MIN } from './types.ts';
import { back, help, letGo, settleScene, wound } from './rescue.ts';
import { die } from './health.ts';
import { homeless } from './home.ts';
import { ext, lv } from '../civ/state.ts';
import { adult, age, drunk, emit, eraOf, feel, hhOf, J, later, leavePlace, living, O, orChance, promote, R, roll, season, settle, trace, wardOf, worstEv } from './world.ts';

/** đội chuyền xô của ngõ, mái của riêng nhà này */
const localRisk = (w: World, pl: Place): number => { const k = wardOf(w, pl.id); return k < 0 ? 1 : lv(w, 'blaze', k) / Math.max(0.01, lv(w, 'blaze')); };
/** nấu ăn, đi ngủ: những lúc hay cháy nhà */
export const sparkFire = (w: World, p: Person, pl: Place, act: Act): void => {
  if (pl.fire >= 0 || age(w, p) < 5) return;
  const d = drunk(p, w.t), kid = !adult(w, p) && age(w, p) < 13 && !pl.occ.some((i) => adult(w, w.people[i])), away = kid ? hhOf(w, p).who.map((i) => w.people[i]).find((q) => adult(w, q) && q.booze && w.t - q.booze.t < 6 * HOUR) : undefined;
  O.base((eraOf(w).blaze / 2) * localRisk(w, pl)).by(1 + 26 * d, 'drunk', d > 0.1 ? -2 : -1).by(pl.cond < 0.5 ? 2 : 1, 'shabby').by(season(w.t) === 3 ? 1.7 : 1, 'winter').by(kid ? 7 : 1, 'alone', away ? -3 : -1).by(p.need.rest < 25 ? 2 : 1, 'tired').by(1 + Math.max(0, p.stress - 50) / 25, 'upset', worstEv(p, w.t));
  if (roll(w, p.id, R.fire) > O.p) return;
  const why = O.why().map((x) => (x[2] === -2 ? ([x[0], x[1], promote(w, p)] as typeof x) : x[2] === -3 ? ([x[0], x[1], promote(w, away!)] as typeof x) : x));
  // người tỉnh táo có mặt thường dập được ngay từ đầu
  if (act === 'eat' && d < 0.4 && !kid && roll(w, p.id, R.fire, 1) < 0.7) { pl.cond = Math.max(0.1, pl.cond - 0.03); return; }
  ignite(w, pl, orChance(why), [], p.id);
};
export const ignite = (w: World, pl: Place, why: [string, number, number][], by: number[], who = -1, kind: 'fire' | 'spread' = 'fire'): void => {
  if (pl.fire >= 0 || pl.cond <= 0.05) return;
  const e = emit(w, kind, who >= 0 ? [who] : pl.hhs.flatMap((h) => w.hhs[h].who).slice(0, 4), pl.id, why, by, 0, pl.kind);
  const inc = help(w, 'fire', e, pl.id, [], -1, 'hurt', undefined, { fire: 2, law: 1 });
  inc.size = 0.06; pl.fire = inc.id;
  flee(w, pl, inc, 0); later(w, 2 * MIN, J.fire, inc.id);
};
/** ai thức thì chạy ra đường; ai ngủ, say hay còn nhỏ thì kẹt lại, mỗi lượt có cơ may tỉnh vì khói */
const flee = (w: World, pl: Place, inc: Incident, step: number): void => {
  const grown = pl.occ.some((i) => { const q = w.people[i]; return adult(w, q) && q.act !== 'sleep' && !q.hurt; });
  for (const i of [...pl.occ]) {
    const p = w.people[i], stuck = p.act === 'sleep' || p.act === 'patient' || drunk(p, w.t) > 0.55 || (age(w, p) < 7 && !grown) || (p.hurt !== null);
    if (stuck && (p.hurt || roll(w, i, R.fire, 5 + step) > 0.2 + (step > 2 ? 0.12 : 0) - drunk(p, w.t) * 0.2)) { if (inc.size > 0.45) wound(w, p, Math.min(0.95, inc.size * (0.6 + 0.6 * roll(w, i, R.hurt))), inc.ev); continue; }
    settle(w, p); leavePlace(w, p); p.scene = inc.id; p.act = 'wait'; p.tok++; trace(w, 'act', i, -1);
    const sev = inc.size * 0.5 * roll(w, i, R.hurt, 2); if (sev > 0.15) { wound(w, p, sev, inc.ev); if (p.hurt) inc.hurt.push(i); inc.want.med = 1; }
    feel(w, p, inc.ev, -1, 24);
  }
};
export const burn = (w: World, inc: Incident): void => {
  if (inc.size <= 0) return;
  const pl = w.places[inc.at], team = w.units.filter((u) => u.inc === inc.id && u.help === 'fire' && u.state === 'work').length, step = Math.round((w.t - inc.t) / (2 * MIN));
  inc.size += inc.size * 0.27 - team * 0.13; flee(w, pl, inc, step);
  if (step === 2 || step === 4) hero(w, inc, pl);
  if (inc.size <= 0.01) { inc.size = 0; putOut(w, inc, pl, step); return; }
  pl.cond = Math.max(0.06, pl.cond - inc.size * 0.05);
  if (inc.size > 0.7) for (const i of w.map.onEdge[inc.edge]) { const q = w.places[i]; if (q !== pl && Math.abs(q.off - pl.off) < 32 && q.side === pl.side && q.fire < 0 && q.cond > 0.05 && roll(w, i, R.fire, step) < 0.05) ignite(w, q, [], [inc.ev, inc.lateEv], -1, 'spread'); }
  if (inc.size >= 1 && step > 5) { inc.size = 0; ruin(w, inc, pl); return; }
  later(w, 2 * MIN, J.fire, inc.id);
};
/** hàng xóm lao vào: gan, tốt bụng, đang thức, ở sát bên. Có thể trả giá */
const hero = (w: World, inc: Incident, pl: Place): void => {
  const v = pl.occ.map((i) => w.people[i]).find((p) => living(p)); if (!v || w.units.some((u) => u.inc === inc.id && u.help === 'fire' && u.state === 'work')) return;
  let best: Person | null = null, s = 0.5;
  for (const i of w.map.onEdge[inc.edge]) if (Math.abs(w.places[i].off - pl.off) < 70) for (const j of w.places[i].occ) { const q = w.people[j]; if (q.at === pl.id || q.act === 'sleep' || q.act === 'patient' || q.act === 'jail' || !adult(w, q) || q.hurt || age(w, q) > 62) continue; const k = q.tr.brave * 0.6 + q.tr.kind * 0.4 + (q.rel.get(v.id)?.aff ?? 0) / 200; if (k > s) { s = k; best = q; } }
  if (!best || roll(w, best.id, R.fire, 40) > s) return;
  const h = best, foe = h.rel.get(v.id)?.kind === 'foe', e = emit(w, 'hero', [h.id, v.id], pl.id, [['brave', 1 + h.tr.brave, h.trBy.brave ?? -1]], [inc.ev], 0, foe ? 'foe' : '');
  settle(w, h); leavePlace(w, h); h.scene = inc.id; h.act = 'wait'; h.tok++; settle(w, v); leavePlace(w, v); v.scene = inc.id; v.act = 'wait'; v.tok++; if (v.hurt) { inc.hurt.push(v.id); inc.want.med = 1; }
  const r = v.rel.get(h.id) ?? null; if (r) { r.aff = Math.min(100, Math.max(r.aff, 0) + 50); r.by = e; r.kind = 'friend'; } feel(w, h, e, 1, 40);
  const sev = inc.size * roll(w, h.id, R.hurt, 4); if (sev > 0.15) { wound(w, h, sev, e); if (h.hurt) inc.hurt.push(h.id); inc.want.med = 1; }
};
/** lính cứu hoả vào lôi người ra */
export const rescueTrapped = (w: World, inc: Incident, u: Unit): void => {
  if (inc.size <= 0) { back(w, u, inc); return; }
  const pl = w.places[inc.at];
  for (const i of [...pl.occ]) { const p = w.people[i]; settle(w, p); leavePlace(w, p); p.scene = inc.id; p.act = 'wait'; p.tok++; if (p.hurt) { inc.hurt.push(i); inc.want.med = Math.ceil(inc.hurt.length / eraOf(w).rescue.med.seats); } const e = emit(w, 'saved', [i, u.crew[0]], pl.id, [], [inc.ev], (w.t - inc.t) / MIN); feel(w, p, e, 1, 25); const r = p.rel.get(u.crew[0]); if (r) { r.aff = Math.min(100, r.aff + 25); r.by = e; } }
};
const recall = (w: World, inc: Incident): void => { for (const u of w.units) if (u.inc === inc.id && u.help === 'fire' && u.state === 'work') back(w, u, inc); };
const putOut = (w: World, inc: Incident, pl: Place, step: number): void => { pl.fire = -1; for (const i of pl.occ) { const p = w.people[i]; if (p.hurt && p.act !== 'patient' && !inc.hurt.includes(i)) { inc.hurt.push(i); inc.want.med = (inc.sent.med ?? 0) + 1; } } emit(w, 'out', [], pl.id, [], [inc.ev], step * 2, pl.kind); recall(w, inc); letGo(w, inc); settleScene(w, inc); };
const ruin = (w: World, inc: Incident, pl: Place): void => {
  pl.fire = -1; pl.cond = 0;
  const e = emit(w, 'ruin', pl.hhs.flatMap((h) => w.hhs[h].who).slice(0, 6), pl.id, inc.lateEv >= 0 ? [['late', 2, inc.lateEv]] : [], [inc.ev], (w.t - inc.t) / MIN, pl.kind); pl.ruinEv = e;
  for (const i of [...pl.occ]) die(w, w.people[i], [['trapped', 4, inc.lateEv]], inc.ev, 'fire');
  for (const h of [...pl.hhs]) { const hh = w.hhs[h]; const lost = Math.max(0, hh.money) * 0.55 + 60; hh.money -= lost; ext(w, -lost); hh.lossEv = e; for (const i of hh.who) feel(w, w.people[i], e, -1, 58); homeless(w, hh, e); }
  for (const c of [...pl.car]) { w.cars[c].cond = 0; }
  recall(w, inc); letGo(w, inc); settleScene(w, inc);
  later(w, (7 + 7 * roll(w, pl.id, R.fire)) * DAY, J.rebuild, pl.id);
};
export const rebuild = (w: World, pl: Place): void => { pl.cond = 1; if (pl.kind !== 'home') emit(w, 'rebuilt', [], pl.id, [], [pl.ruinEv], 0, pl.kind); };
