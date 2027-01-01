// Sinh, già, bệnh, chết.
import type { Person, Place, World } from './types.ts';
import { DAY, HOUR, YEAR } from './types.ts';
import { clamp } from './hub.ts';
import { curve } from './rand.ts';
import { actCut, carry, decide, invite, part, start, summon } from './life.ts';
import { help } from './rescue.ts';
import { join, makePerson, vacateJob } from './home.ts';
import { jobless } from './money.ts';
import { posIn, still } from './inside.ts';
import { sit } from './seat.ts';
import { gather, grad, spared } from './warm.ts';
import { bump, ext, lv } from '../civ/state.ts';
import { passOn } from '../civ/land.ts';
import { giveOnce } from '../civ/effect.ts';
import { adult, affOf, age, at, close, emit, enterPlace, eraOf, feel, gain, grace, GRAVE, hhOf, hour, infectious, J, later, leavePlace, living, O, orChance, R, rel, roll, settle, tagged, trace, usable, venue, wardOf, weigh } from './world.ts';

export const die = (w: World, p: Person, why: [string, number, number][], by: number, note = ''): number => {
  if (!living(p)) return -1;
  const e = emit(w, 'die', [p.id], p.at, why, by >= 0 ? [by] : [], age(w, p), note), kins = close(w, p), hh = hhOf(w, p);
  if (p.at >= 0) leavePlace(w, p);
  if (p.trip >= 0) { const tr = w.trips.get(p.trip); if (tr) { tr.ex = tr.ex.filter((_, i) => tr.who[i >> 2] !== p.id); tr.who = tr.who.filter((i) => i !== p.id); if (tr.to >= 0) w.places[tr.to].due--; } }
  if (p.unit >= 0) { const u = w.units[p.unit]; u.crew = u.crew.filter((i) => i !== p.id); u.load = u.load.filter((i) => i !== p.id); }
  if (p.scene >= 0) { const inc = w.incs.get(p.scene); if (inc) inc.hurt = inc.hurt.filter((i) => i !== p.id); }
  p.died = w.t; p.tok++; p.at = p.trip = p.unit = p.scene = -1; p.step = p.pos = null; p.hurt = p.sick = null; p.preg = null; if (p.mate >= 0) part(w, p); trace(w, 'end', p.id, -1);
  w.alive.splice(w.alive.indexOf(p.id), 1); vacateJob(w, p, e);
  const old = age(w, p) > 74 ? 0.6 : 1;
  for (const q of kins) { const r = rel(w, q, p), near = q.id === p.spouse || p.mom === q.id || p.dad === q.id ? 1.15 : q.mom === p.id || q.dad === p.id ? 0.85 : 0.5; feel(w, q, e, -1, (52 + r.aff * 0.45) * near * old); if (by >= 0) r.by = e; }
  for (const i of [p.spouse, p.lover]) if (i >= 0) { const q = w.people[i]; q.spouse = q.spouse === p.id ? -1 : q.spouse; q.lover = q.lover === p.id ? -1 : q.lover; }
  if (p.affair >= 0) w.people[p.affair].affair = -1;
  p.lover = p.affair = -1;
  // tang lễ sáng hôm sau: người thân đi thật, nên chỗ làm của họ hôm đó thiếu người
  const g = tagged(w, 'grave')[0], t = (Math.floor(w.t / DAY) + 1) * DAY + 9 * HOUR;
  if (g !== undefined) for (const q of kins.slice(0, 24)) invite(q, { t, end: t + 1.6 * HOUR, at: g, act: 'mourn', ev: e });
  if (g !== undefined) at(w, t + 0.9 * HOUR, J.bury, p.id, e);
  hh.who.splice(hh.who.indexOf(p.id), 1);
  if (hh.who.length) { if (hh.money > 0) { hh.money -= 60; ext(w, -60); } orphans(w, hh.id, e); } else {
    const heirs = p.kids.map((k) => w.people[k]).filter((k) => living(k) && k.bound < 0), m = hh.money - 60; ext(w, -60); hh.money = 0; if (!(m > 250 && heirs.length)) w.town.cash += m;
    if (m > 250 && heirs.length) { for (const q of heirs) hhOf(w, q).money += m / heirs.length; emit(w, 'heir', heirs.map((q) => q.id), -1, [], [e], m / heirs.length); }
    const pl = w.places[hh.home].hhs, i = pl.indexOf(hh.id); if (i >= 0) pl.splice(i, 1);
    if (hh.car >= 0) { const c = w.cars[hh.car], q = heirs.find((x) => hhOf(w, x).car < 0); if (q) { c.hh = q.hh; hhOf(w, q).car = c.id; } else { if (c.at >= 0) w.places[c.at].car.splice(w.places[c.at].car.indexOf(c.id), 1); c.at = -1; c.cond = 0; } hh.car = -1; }
  }
  for (const o of w.orgs) if (o.owner === p.id) { const q = kins.find((x) => adult(w, x) && x.org < 0) ?? kins.find((x) => adult(w, x)); o.owner = q ? q.id : -1; }
  if (w.town.mayor === p.id) w.town.mayor = -1;
  passOn(w, p);
  return e;
};
/** nhà chỉ còn trẻ con: họ hàng nhận nuôi, không có thì người tốt bụng quen biết nhận */
const orphans = (w: World, id: number, ev: number): void => {
  const hh = w.hhs[id], left = hh.who.map((i) => w.people[i]);
  if (!left.length || left.some((p) => age(w, p) >= 17)) return;
  const kid = left[0], fam = close(w, kid, false).concat(...[kid.mom, kid.dad].filter((x) => x >= 0).map((x) => close(w, w.people[x], true))).filter((q) => adult(w, q) && q.hh !== id && q.at !== -2);
  const pool = fam.length ? fam : w.alive.map((i) => w.people[i]).filter((q) => adult(w, q) && q.spouse >= 0 && age(w, q) < 60 && hhOf(w, q).money > 0).sort((a, b) => b.tr.kind - a.tr.kind);
  const q = pool.sort((a, b) => b.tr.kind + affOf(b, kid.id) / 100 - a.tr.kind - affOf(a, kid.id) / 100)[0];
  if (!q) return;
  const e = emit(w, 'adopt', [q.id, ...left.map((c) => c.id)], hhOf(w, q).home, [['kind', 1 + q.tr.kind, q.trBy.kind ?? -1]], [ev]);
  for (const c of left) { join(w, c, hhOf(w, q)); const r = rel(w, c, q), s = rel(w, q, c); r.aff = Math.max(r.aff, 35); s.aff = Math.max(s.aff, 45); r.fam = s.fam = Math.max(40, r.fam); r.by = s.by = e; feel(w, c, e, 1, 20); }
};

// ---------- mỗi năm một lần, đúng sinh nhật ----------
export const birthday = (w: World, p: Person): void => {
  if (!living(p)) return;
  later(w, YEAR, J.bday, p.id);
  const a = Math.round(age(w, p)), L = eraOf(w).law;
  if (a === L.school) emit(w, 'school', [p.id], hhOf(w, p).home, [['age', 2, -1]]);
  p.fav = {}; // mỗi năm nghĩ lại quán quen, trường quen
  if (a >= L.adult && !p.big) { p.big = true; grow(w, p); }
  if (a >= L.retire && p.org >= 0 && !p.retired) { const e = emit(w, 'retire', [p.id], w.orgs[p.org].at, [['age', 3, -1]], [], a); vacateJob(w, p, e); p.retired = true; for (const o of w.orgs) if (o.owner === p.id) o.owner = p.kids.find((k) => living(w.people[k]) && adult(w, w.people[k])) ?? p.id; }
  // chia nguy cơ chết trong năm ra một ngày ngẫu nhiên: không để cả lứa chết cùng lúc (bài học "death wave" của Cities: Skylines)
  const k = gain.chet * curve(eraOf(w).mortality, a) * (1 + (100 - p.health) / 60) * (1 + p.stress / 160) * (1 + p.addict);
  if (roll(w, p.id, R.age) < k) later(w, roll(w, p.id, R.age, 1) * YEAR, J.collapse, p.id);
  bump(w, 'tuổi');
  p.health = clamp(p.health + (a < 40 ? 6 : 1.5), 0, a < 60 ? 100 : 160 - a);
};
/** thành người lớn: tuổi thơ nặn lại tính nết. Chuyện nặng nhất trong ký ức thành nguyên nhân của mọi việc sau này bắt nguồn từ tính nết đó */
const grow = (w: World, p: Person): void => {
  const c = p.careN ? p.care : 0.5, scar = p.mem.filter((m) => m.v < 0).sort((x, y) => weigh(y, w.t) - weigh(x, w.t))[0];
  const e = emit(w, 'grown', [p.id], p.at, [['age', 2, -1]], [], c);
  p.exp = 0; p.idleFrom = w.t; p.idleEv = e; grad(w, p, e);
  if (c < 0.5 || (scar && weigh(scar, w.t) > 26)) {
    const s = emit(w, 'shaped', [p.id], p.at, [['neglect', 1 + (0.7 - c) * 2, scar?.e ?? -1]], scar ? [scar.e] : [e], c), k = clamp(0.75 - c, 0.12, 0.5);
    p.tr.honest = clamp(p.tr.honest - k, 0.02, 1); p.tr.temper = clamp(p.tr.temper + k * 0.8, 0, 1); p.tr.duty = clamp(p.tr.duty - k * 0.6, 0.02, 1); p.trBy = { ...p.trBy, honest: s, temper: s, duty: s };
  } else if (c > 0.72) { p.tr.kind = clamp(p.tr.kind + 0.15, 0, 1); p.tr.honest = clamp(p.tr.honest + 0.12, 0, 1); p.trBy = { ...p.trBy, kind: e }; }
};

export const birth = (w: World, p: Person): void => {
  if (!living(p) || !p.preg) return;
  const { dad, ev } = p.preg, ward = tagged(w, 'heal').find((x) => usable(w, w.places[x]));
  if (ward !== undefined && p.at !== ward && p.at >= 0) { if (p.act !== 'jail' && summon(w, p, ward, 'visit', ev)) { later(w, 40 * 60, J.birth, p.id); return; } } else if (p.at < 0) { later(w, 1200, J.birth, p.id); return; }
  p.preg = null;
  const sex = roll(w, p.id, R.baby) < 0.5 ? 0 : 1, c = makePerson(w, sex, w.t, hhOf(w, p), p.id, dad), e = emit(w, 'born', [c.id, p.id, dad], p.at, [], [ev]);
  enterPlace(w, c, p.at); if (p.step && c.step) { const [n, o] = posIn(w.map, p.step, w.t); c.step = still(p.step.b, n, o, w.t); } start(w, c, 'stay', e, [], 3 * HOUR); if (p.act !== 'jail' && p.act !== 'patient') { actCut(w, p); start(w, p, 'stay', e, [], 3 * HOUR); }
  for (const q of [p, w.people[dad]]) if (living(q)) { feel(w, q, e, 1, 62); if (q.sess && q.sess.act !== 'drink') q.sess = { ...q.sess, t: w.t, by: [e] }; } // buổi nhậu bắt đầu từ trước thì giữ lý do cũ của nó
  const calm = 0.011 * (1.35 - eraOf(w).medicine) * (ward !== undefined && p.at === ward ? 1 : 2.2);
  giveOnce(w, 'birth', [p, w.people[dad]], e);
  if (roll(w, p.id, R.baby, 1) < calm) die(w, p, [['birth', 4, e]], e, 'birth');
  if (p.org >= 0) p.skipDay = Math.floor(w.t / DAY) + 1;
};

/** cơn nguy kịch: người già thường mất trong giấc ngủ, còn lại là đột quỵ và phải trông vào người có mặt */
export const collapse = (w: World, p: Person): void => {
  if (!living(p)) return;
  if (p.at < 0 || p.act === 'patient' || p.hurt) { later(w, HOUR, J.collapse, p.id); return; }
  const a = age(w, p);
  if (a > 70 && (p.act === 'sleep' || roll(w, p.id, R.age, 2) < 0.45)) { die(w, p, [['age', 1 + a / 20, -1]], -1, 'age'); return; }
  if (a < 2) { die(w, p, [['infant', 3, -1]], p.sick?.ev ?? -1, 'infant'); return; }
  const m = p.mem.filter((x) => x.v < 0).sort((x, y) => weigh(y, w.t) - weigh(x, w.t))[0];
  O.base(1).by(1 + a / 40, 'age').by(1 + p.stress / 60, 'stress', m?.e ?? -1).by(1 + p.addict * 2, 'hooked');
  const e = emit(w, 'collapse', [p.id], p.at, orChance(O.why()));
  help(w, 'collapse', e, p.at, [{ p, sev: 0.45 + 0.45 * roll(w, p.id, R.hurt) }], -1, 'stroke');
};

// ---------- bệnh lây ----------
export const infect = (w: World, p: Person, ill: number, by: number, first: number): void => {
  if (p.sick || !living(p) || p.immune.includes(ill)) return;
  const d = eraOf(w).ills[ill], u = (k: number) => roll(w, p.id, R.ill, k), hatch = (d.hatch[0] + (d.hatch[1] - d.hatch[0]) * u(1)) * DAY, days = (d.days[0] + (d.days[1] - d.days[0]) * u(2)) * DAY;
  const sev = clamp((0.25 + 0.6 * u(3)) * (age(w, p) > 65 || age(w, p) < 3 ? 1.35 : 1) * (1.5 - p.health / 200), 0, 1), e = emit(w, 'ill', [p.id], p.at, [], by >= 0 ? [first, by] : [first], sev, d.id);
  p.sick = { ill, ev: e, from: w.t + Math.round(hatch * 0.7), to: w.t + Math.round(hatch + days * 0.8), sev, on: false };
  at(w, p.sick.from, J.sick, p.id, e); later(w, hatch + days, J.well, p.id, e);
};
/** khu đã khơi rãnh, xưởng đã lắp ống khói: phần của riêng nơi này */
const local = (w: World, pl: Place): number => { const k = wardOf(w, pl.id); return Math.min(1.5, lv(w, 'spread', k, pl.org) / Math.max(0.01, lv(w, 'spread'))); };
export const catchFrom = (w: World, p: Person, pl: Place, h: number): void => {
  for (const i of pl.occ) {
    const q = w.people[i]; if (q === p || !infectious(q)) continue;
    const d = eraOf(w).ills[q.sick!.ill];
    if (roll(w, p.id, R.ill, 20 + i) < d.spread * local(w, pl) * Math.min(h, 4) * (pl.occ.length > 14 ? 14 / pl.occ.length : 1) * (q.hh === p.hh ? 1.6 : 1) * (w.town.curfew > w.t ? 0.5 : 1)) { infect(w, p, q.sick!.ill, -1, q.sick!.ev); return; }
  }
};
/** bắt đầu lây: từ giờ nơi người này ở có mầm bệnh */
export const turnSick = (w: World, p: Person, ev: number): void => {
  if (!living(p) || p.sick?.ev !== ev) return;
  p.sick.on = true; if (p.at >= 0) w.places[p.at].ill++;
  p.stress = Math.min(100, p.stress + 8);
  later(w, p.sick.to - w.t, J.sick, p.id, -ev - 1);
  if (p.sick.sev > GRAVE && p.act !== 'jail' && p.act !== 'patient') { const s = tagged(w, 'heal')[0]; if (age(w, p) < 14) carry(w, p, ev); else if (s !== undefined && p.at >= 0) { if (p.at === s) bed(w, p, p.sick.to - w.t); else summon(w, p, s, 'patient', ev); } }
};
export const unSick = (w: World, p: Person, ev: number): void => { const s = p.sick; if (!living(p) || !s || s.ev !== ev || !s.on) return; s.on = false; if (p.at >= 0) w.places[p.at].ill--; };
export const well = (w: World, p: Person, ev: number): void => {
  if (!living(p) || p.sick?.ev !== ev) return;
  const s = p.sick, d = eraOf(w).ills[s.ill], a = age(w, p), cared = p.act === 'patient' && p.at >= 0; // còn đang trên đường tới viện thì chưa ai chữa
  O.base(d.kill * s.sev * 1.6).by(a > 65 ? 1 + (a - 60) / 7 : (a < 3 ? 2 : 0.7) * (a < 15 ? (d.kid ?? 1) : 1), 'age').by(cared ? 1 - 0.7 * eraOf(w).medicine : 1.3, 'uncared', full(w)).by(1 + (100 - p.health) / 50, 'weak');
  const dead = roll(w, p.id, R.ill, 9) < O.p, why = O.why();
  p.sick = null; p.immune.push(s.ill);
  if (dead) { die(w, p, why, ev, 'ill'); return; }
  p.health = clamp(p.health - 7 * s.sev, 5, 100);
  if (cared && !p.hurt) discharge(w, p);
};

// ---------- bệnh viện ----------
const beds = (w: World, pl: Place): number => { let n = 0; for (const i of pl.occ) if (w.people[i].act === 'patient') n++; return n; };
/** viện hết giường thì vì đợt bệnh nào */
const full = (w: World): number => { const h = tagged(w, 'heal')[0]; return h !== undefined && w.town.outbreak >= 0 && beds(w, w.places[h]) >= w.places[h].cap * 0.5 ? w.town.outbreakEv : -1; };
const bed = (w: World, p: Person, secs: number): void => { actCut(w, p); p.act = 'patient'; p.ta = w.t; p.te = w.t + secs; p.sess = { act: 'patient', t: w.t, at: p.at, by: [p.hurt?.ev ?? p.sick?.ev ?? -1].filter((x) => x >= 0), why: [], ev: -1, x: 0 }; sit(w, p); trace(w, 'act', p.id, p.at); later(w, secs, J.ward, p.id, p.tok); };
export const layDown = bed;
/** vào viện sau tai nạn: sống hay chết tuỳ nặng nhẹ, tới sớm hay muộn, có thầy thuốc trực không, còn giường không */
export const admit = (w: World, p: Person, mins: number, callEv: number, lateWhy: [string, number, number][]): void => {
  const h = p.hurt!, pl = w.places[p.at], doc = pl.occ.some((i) => { const q = w.people[i]; return q.org === pl.org && q.act === 'work' && w.orgs[q.org].posts[q.post].role === venue(w, pl.kind).posts[0].role; });
  const gone = w.orgs[pl.org].posts.find((x) => x.who < 0 && x.role === venue(w, pl.kind).posts[0].role), n = beds(w, pl), a = age(w, p);
  O.base(0.62 * h.sev * h.sev * (1.25 - eraOf(w).medicine)).by(1 + Math.max(0, mins - 8 - 1.5 * grace(w)) / (26 + 2 * grace(w)), 'late', lateWhy[0]?.[2] ?? -1).by(doc ? 1 : 2.4, 'nodoc', gone?.ev ?? -1).by(n >= pl.cap ? 1.8 : 1, 'full', w.town.outbreakEv).by(a > 65 ? 1.6 : 1, 'age').by(1 + (100 - p.health) / 90, 'weak');
  const dead = roll(w, p.id, R.ward) < O.p, why = O.why(), e = h.sev > 0.3 ? emit(w, 'admit', [p.id], p.at, [], [h.ev, callEv], mins) : h.ev;
  const fee = eraOf(w).law.heal * (1 + 3 * h.sev); hhOf(w, p).money -= fee; hhOf(w, p).med += fee / 12; w.town.cash += fee; w.civ.bud.in.fees += fee; if (eraOf(w).law.heal * (1 + 3 * h.sev) > 60) hhOf(w, p).lossEv = e;
  h.die = dead ? w.t + Math.round((0.6 + 7 * roll(w, p.id, R.ward, 1)) * HOUR) : -1;
  bed(w, p, dead ? h.die - w.t : (0.3 + 4.5 * h.sev * h.sev) * DAY);
  h.why = dead ? why : [];
  for (const q of close(w, p, false)) if (h.sev > 0.3 && (hour(w.t) > 6 || q.id === p.spouse || age(w, p) < 16)) summon(w, q, p.at, 'visit', e);
};
export const wardEnd = (w: World, p: Person): void => {
  settle(w, p);
  if (p.hurt) {
    const h = p.hurt;
    if (h.die >= 0) { die(w, p, h.why, h.ev, 'ward'); return; }
    p.health = clamp(p.health - 30 * h.sev, 5, 100); p.hurt = null;
    if (h.sev > 0.66 && roll(w, p.id, R.ward, 2) < 0.4) { const e = emit(w, 'cripple', [p.id], p.at, [], [h.ev], h.sev); p.health = Math.min(p.health, 52); feel(w, p, e, -1, 60); hhOf(w, p).lossEv = e; gather(w, p.hh, e); if (p.org >= 0 && roll(w, p.id, R.ward, 3) < 0.5) jobless(w, p, 'fired', [['cripple', 3, e]], e); } else if (h.sev > 0.35) { const e = emit(w, 'heal', [p.id], p.at, [], [h.ev], (w.t - h.t) / DAY); feel(w, p, e, 1, 20); spared(w, p, h.ev, h.sev); }
    if (p.sick) { bed(w, p, Math.max(HOUR, p.sick.to - w.t)); return; }
  }
  discharge(w, p);
};
const discharge = (w: World, p: Person): void => { p.act = 'wait'; p.tok++; p.ta = w.t - 60; decide(w, p); };
