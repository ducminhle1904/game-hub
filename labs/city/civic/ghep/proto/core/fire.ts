// Cháy: ngọn lửa lớn dần từng hai phút, đội cứu hoả ghìm lại. Tới sớm thì cháy sém, tới muộn thì mất nhà và lan sang nhà bên.
import type { Act, Incident, Person, Place, Unit, World } from './types.ts';
import { DAY, HOUR, MIN } from './types.ts';
import { gap, metres } from './city.ts';
import { posIn, still, walkTo } from './inside.ts';
import { actCut, depart, start } from './life.ts';
import { gather, together } from './warm.ts';
import { back, help, letGo, listHurt, settleScene, wound } from './rescue.ts';
import { die } from './health.ts';
import { homeless } from './home.ts';
import { ext, lv } from '../civ/state.ts';
import { adult, age, at, drunk, emit, eraOf, feel, grace, hhOf, J, later, leavePlace, living, O, orChance, promote, R, roll, runV, season, settle, trace, walkV, wardOf, worstEv } from './world.ts';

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
/** nhịp lớn của ngọn lửa: hai phút, cộng phần nới để xe chữa cháy còn cơ hội tới kịp trên màn hình */
const beat = (w: World): number => Math.round((2 + grace(w) / 10) * MIN);
export const ignite = (w: World, pl: Place, why: [string, number, number][], by: number[], who = -1, kind: 'fire' | 'spread' = 'fire'): void => {
  if (pl.fire >= 0 || pl.cond <= 0.05) return;
  const e = emit(w, kind, who >= 0 ? [who] : pl.hhs.flatMap((h) => w.hhs[h].who).slice(0, 4), pl.id, why, by, 0, pl.kind);
  const inc = help(w, 'fire', e, pl.id, [], -1, 'hurt', undefined, { fire: 2, law: 1 });
  inc.size = 0.06; pl.fire = inc.id;
  flee(w, pl, inc, 0); later(w, beat(w), J.fire, inc.id);
};
/** rời chỗ, chạy ra cửa: từ giờ thuộc về hiện trường, nhưng còn đang ở trong nhà tới khi ra tới cửa */
const runOut = (w: World, p: Person, inc: Incident, v = runV(w)): void => { settle(w, p); leavePlace(w, p); if (p.step) p.step = walkTo(w.map, p.step, w.t, 0, 0, v); p.scene = inc.id; p.act = 'wait'; p.tok++; trace(w, 'act', p.id, inc.at); };
/** ai thức thì chạy ra đường; ai ngủ, say hay còn nhỏ thì kẹt lại, mỗi lượt có cơ may tỉnh vì khói */
const flee = (w: World, pl: Place, inc: Incident, step: number): void => {
  const grown = pl.occ.some((i) => { const q = w.people[i]; return adult(w, q) && q.act !== 'sleep' && q.act !== 'save' && !q.hurt; });
  for (const i of [...pl.occ]) {
    const p = w.people[i]; if (p.act === 'save') continue; const stuck = p.act === 'sleep' || p.act === 'patient' || drunk(p, w.t) > 0.55 || (age(w, p) < 7 && !grown) || (p.hurt !== null);
    if (stuck && (p.hurt || roll(w, i, R.fire, 5 + step) > 0.2 + (step > 2 ? 0.12 : 0) - drunk(p, w.t) * 0.2)) { if (inc.size > 0.45) wound(w, p, Math.min(0.95, inc.size * (0.6 + 0.6 * roll(w, i, R.hurt))), inc.ev); continue; }
    runOut(w, p, inc);
    const sev = inc.size * 0.5 * roll(w, i, R.hurt, 2); if (sev > 0.15) { wound(w, p, sev, inc.ev); if (p.hurt && listHurt(w, inc, i)) inc.want.med = 1; }
    feel(w, p, inc.ev, -1, 24);
  }
};
export const burn = (w: World, inc: Incident): void => {
  if (inc.size <= 0) return;
  const pl = w.places[inc.at], team = w.units.filter((u) => u.inc === inc.id && u.help === 'fire' && u.state === 'work').length, step = Math.round((w.t - inc.t) / beat(w));
  inc.size += inc.size * 0.27 - team * 0.13; flee(w, pl, inc, step);
  if (step === 2 || step === 4) hero(w, inc, pl);
  if (inc.size <= 0.01) { inc.size = 0; putOut(w, inc, pl, step); return; }
  pl.cond = Math.max(0.06, pl.cond - inc.size * 0.05);
  const burnt = new Set<number>(); if (inc.size > 0.7) for (let x = inc.ev; x >= 0 && (w.log[x]?.k === 'fire' || w.log[x]?.k === 'spread'); x = w.log[x].by[0] ?? -1) burnt.add(w.log[x].at); // lửa không quay lại căn vừa truyền nó sang
  if (inc.size > 0.7) for (const i of w.map.onEdge[inc.road]) { const q = w.places[i]; if (!burnt.has(i) && gap(q, pl) < 17 && q.fire < 0 && q.cond > 0.05 && roll(w, i, R.fire, step) < (q.b === pl.b ? 0.02 : 0.04)) ignite(w, q, [], [inc.ev, inc.lateEv], -1, 'spread'); }
  if (inc.size >= 1 && step > 5) { inc.size = 0; ruin(w, inc, pl); return; }
  later(w, beat(w), J.fire, inc.id);
};
/** còn kẹt trong nhà, chưa ai tới kéo */
const trapped = (w: World, pl: Place): Person[] => pl.occ.map((i) => w.people[i]).filter((p) => living(p) && p.act !== 'save');
/** Hàng xóm lao vào: gan, tốt bụng, đang thức, ở gần. Phải chạy thật từ nhà mình tới, nên có khi tới nơi thì đã muộn. Có thể trả giá */
const hero = (w: World, inc: Incident, pl: Place): void => {
  const v = trapped(w, pl)[0]; if (!v || w.units.some((u) => u.inc === inc.id && u.help === 'fire' && u.state === 'work')) return;
  let best: Person | null = null, s = 0.5;
  for (const i of w.map.onEdge[inc.road]) if (metres(w.map, w.places[i], pl) < 90) for (const j of w.places[i].occ) { const q = w.people[j]; if (q.at === pl.id || q.act === 'sleep' || q.act === 'patient' || q.act === 'jail' || q.act === 'save' || !adult(w, q) || q.hurt || age(w, q) > 62) continue; const k = q.tr.brave * 0.6 + q.tr.kind * 0.4 + (q.rel.get(v.id)?.aff ?? 0) / 200; if (k > s) { s = k; best = q; } }
  if (!best || roll(w, best.id, R.fire, 40) > s) return;
  actCut(w, best); depart(w, [best], pl.id, 'save', inc.ev, 'walk');
};
/** tới cửa nhà đang cháy: chạy tới người còn kẹt gần nhất. Lửa đã tắt hay đã ra hết thì thôi */
export const dash = (w: World, h: Person, pl: Place): void => {
  const v = trapped(w, pl).filter((q) => q.id !== h.id)[0];
  if (pl.fire < 0 || !v || !v.step || !h.step) { start(w, h, 'wait', -1, []); return; }
  const [n, o] = posIn(w.map, v.step, w.t); h.step = walkTo(w.map, h.step, w.t, n, o, runV(w)); h.act = 'save'; h.ta = w.t; h.te = h.step.t1; h.tok++; h.sess = null; trace(w, 'act', h.id, pl.id); at(w, h.te, J.save, h.id, h.tok);
};
/** tới bên người bị kẹt: dìu nhau ra */
export const save = (w: World, h: Person, tok: number): void => {
  if (h.tok !== tok || !living(h) || h.act !== 'save' || h.at < 0) return;
  const pl = w.places[h.at], inc = pl.fire >= 0 ? w.incs.get(pl.fire) : undefined; if (!inc) { start(w, h, 'stay', -1, []); return; }
  const here = h.step!, v = trapped(w, pl).find((q) => { if (!q.step) return false; const [n, o] = posIn(w.map, q.step, w.t); return n === here.m && o === here.q; });
  if (!v) { if (trapped(w, pl).length) dash(w, h, pl); else runOut(w, h, inc); return; } // người đó vừa tự chạy ra
  const foe = h.rel.get(v.id)?.kind === 'foe', e = emit(w, 'hero', [h.id, v.id], pl.id, [['brave', 1 + h.tr.brave, h.trBy.brave ?? -1]], [inc.ev], (w.t - inc.t) / MIN, foe ? 'foe' : '');
  for (const p of [h, v]) runOut(w, p, inc, walkV(w)); if (v.hurt && listHurt(w, inc, v.id)) inc.want.med = Math.max(inc.want.med ?? 0, 1);
  const r = v.rel.get(h.id) ?? null; if (r) { r.aff = Math.min(100, Math.max(r.aff, 0) + 50); r.by = e; r.kind = 'friend'; } feel(w, h, e, 1, 40);
  const sev = inc.size * roll(w, h.id, R.hurt, 4); if (sev > 0.15) { wound(w, h, sev, e); if (h.hurt && listHurt(w, inc, h.id)) inc.want.med = Math.max(inc.want.med ?? 0, 1); }
};
/** Lính cứu hoả chạy vào tận chỗ từng người, dìu ra, còn người thì vào lại. Mỗi lính một người mỗi lượt */
export const rescueTrapped = (w: World, inc: Incident, u: Unit): void => {
  if (inc.size <= 0) { back(w, u, inc); return; }
  const T = trapped(w, w.places[inc.at]).filter((p) => p.step); let t = w.t;
  u.crew.forEach((i, k) => { const p = w.people[i], v = T[k]; if (!v) return; const [n, o] = posIn(w.map, v.step!, w.t); p.step = walkTo(w.map, p.step ?? still(v.step!.b, 0, 0, w.t), w.t, n, o, runV(w)); t = Math.max(t, p.step.t1); trace(w, 'act', i, inc.at); });
  if (T.length) at(w, t, J.pull, u.id, inc.id);
};
export const pull = (w: World, u: Unit, id: number): void => {
  const inc = w.incs.get(id); if (!inc || u.inc !== id || u.state !== 'work') return; let t = w.t;
  const T = trapped(w, w.places[inc.at]).filter((p) => p.step);
  for (const i of u.crew) {
    const c = w.people[i], s = c.step; if (!s) continue;
    const v = T.find((p) => { const [n, o] = posIn(w.map, p.step!, w.t); return n === s.m && o === s.q; }); if (!v && s.m === 0) continue; // lượt này không có việc, vẫn đứng ở cửa
    c.step = walkTo(w.map, s, w.t, 0, 0, walkV(w)); t = Math.max(t, c.step.t1); trace(w, 'act', i, inc.at);
    if (!v) continue; T.splice(T.indexOf(v), 1); runOut(w, v, inc, walkV(w)); if (v.hurt && listHurt(w, inc, v.id)) inc.want.med = Math.ceil(inc.hurt.length / eraOf(w).rescue.med.seats);
    const e = emit(w, 'saved', [v.id, i], inc.at, [], [inc.ev], (w.t - inc.t) / MIN); feel(w, v, e, 1, 25); const r = v.rel.get(i); if (r) { r.aff = Math.min(100, r.aff + 25); r.by = e; }
  }
  if (T.length && inc.size > 0) at(w, t + 20, J.pull, u.id, -1 - id); // 20 giây giao người rồi quay vào
};
const recall = (w: World, inc: Incident): void => { for (const u of w.units) if (u.inc === inc.id && u.help === 'fire' && u.state === 'work') back(w, u, inc); };
const putOut = (w: World, inc: Incident, pl: Place, step: number): void => { pl.fire = -1; for (const i of pl.occ) { const p = w.people[i]; if (p.hurt && p.act !== 'patient' && listHurt(w, inc, i)) inc.want.med = (inc.sent.med ?? 0) + 1; } emit(w, 'out', [], pl.id, [], [inc.ev], (w.t - inc.t) / MIN, pl.kind); recall(w, inc); letGo(w, inc); settleScene(w, inc); };
const ruin = (w: World, inc: Incident, pl: Place): void => {
  pl.fire = -1; pl.cond = 0;
  const e = emit(w, 'ruin', pl.hhs.flatMap((h) => w.hhs[h].who).slice(0, 6), pl.id, inc.lateEv >= 0 ? [['late', 2, inc.lateEv]] : [], [inc.ev], (w.t - inc.t) / MIN, pl.kind); pl.ruinEv = e;
  for (const i of [...pl.occ]) { const p = w.people[i]; die(w, p, p.act === 'save' ? [['brave', 1 + p.tr.brave, p.trBy.brave ?? -1]] : [['trapped', 4, inc.lateEv]], inc.ev, 'fire'); }
  for (const h of [...pl.hhs]) { const hh = w.hhs[h]; const lost = Math.max(0, hh.money) * 0.55 + 60; hh.money -= lost; ext(w, -lost); hh.lossEv = e; for (const i of hh.who) feel(w, w.people[i], e, -1, 58); homeless(w, hh, e); gather(w, hh.id, e); }
  for (const c of [...pl.car]) { w.cars[c].cond = 0; }
  recall(w, inc); letGo(w, inc); settleScene(w, inc);
  later(w, (7 + 7 * roll(w, pl.id, R.fire)) * DAY, J.rebuild, pl.id);
};
export const rebuild = (w: World, pl: Place): void => { if (pl.gone) return; /* chưa kịp dựng lại thì nhà đã bị phá */ pl.cond = 1; if (together(w, pl, pl.ruinEv)) return; if (pl.kind !== 'home') emit(w, 'rebuilt', [], pl.id, [], [pl.ruinEv], 0, pl.kind); };
