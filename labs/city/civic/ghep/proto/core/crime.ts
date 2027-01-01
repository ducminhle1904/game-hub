// Xô xát, trộm cắp, điều tra, tù tội. Công an chỉ biết những gì người chứng kiến kể lại, nên có thể bắt nhầm.
import type { Case, Person, Place, Why, World } from './types.ts';
import { DAY, HOUR } from './types.ts';
import { clamp } from './hub.ts';
import { help } from './rescue.ts';
import { sit } from './seat.ts';
import { die } from './health.ts';
import { decide, start } from './life.ts';
import { jobless } from './money.ts';
import { witness } from './social.ts';
import { lv } from '../civ/state.ts';
import { affOf, age, close, emit, eraOf, feel, hhOf, J, later, living, O, R, rel, roll, settle, trace, venue } from './world.ts';

export const openCase = (w: World, kind: string, ev: number, culprit: number, victim: number, seen: number[], where: number, sev: number, known = false): number => { w.cases.push({ ev, kind, culprit, victim, seen, t: w.t, days: 0, at: where, done: false, jailed: -1, jailEv: -1, sev, known }); return w.cases.length - 1; };

export const brawl = (w: World, a: Person, b: Person, pl: Place, why: Why[]): void => {
  const r = rel(w, a, b, a.act, pl.id), s = rel(w, b, a, b.act, pl.id), rage = clamp(a.tr.temper * 0.6 + (r.aff < 0 ? -r.aff / 160 : 0), 0, 1), u = roll(w, a.id, R.fight, 100);
  const deadly = u < 0.002 + 0.03 * rage * rage * rage, e = emit(w, deadly ? 'murder' : 'brawl', [a.id, b.id], pl.id, why, why.some((x) => x[2] >= 0) ? [] : [r.by], 0, r.fam < 12 ? 'stranger' : '');
  const seen = witness(w, pl, e).filter((i) => i !== a.id && i !== b.id);
  r.aff = Math.min(r.aff - 25, -20); s.aff = Math.min(s.aff - 40, -35); r.by = s.by = e; r.kind = s.kind = 'foe';
  feel(w, b, e, -1, 40); feel(w, a, e, -1, 16);
  if (deadly) { openCase(w, 'murder', e, a.id, b.id, seen, pl.id, 1); for (const q of close(w, b)) { const x = rel(w, q, a); if (seen.length) { x.aff = -90; x.kind = 'foe'; x.by = e; } } die(w, b, [['killed', 5, e]], e, 'murder'); help(w, 'murder', e, pl.id, [], a.id, 'hurt', undefined, { law: 1 }).seen = seen; w.incs.get(w.nInc - 1)!.file = w.cases.length - 1; return; }
  const hurtB = 0.08 + 0.46 * roll(w, b.id, R.hurt, 5) * (0.5 + rage), hurtA = 0.32 * roll(w, a.id, R.hurt, 6) * (0.5 + b.tr.brave);
  if (hurtB > 0.24 || seen.length > 2) { const inc = help(w, 'brawl', e, pl.id, [{ p: b, sev: hurtB > 0.24 ? hurtB : 0 }, { p: a, sev: hurtA > 0.24 ? hurtA : 0 }], a.id, 'hurt', undefined, { law: 1 }); inc.seen = seen; }
};

/** mỗi ngày xét từng vụ còn mở */
export const inquire = (w: World): void => {
  const law = w.orgs.find((o) => !o.dead && venue(w, o.kind).tag === 'law'), staff = law ? law.posts.filter((p) => p.who >= 0).length / law.posts.length : 0;
  if (law && law.strike >= 0) return;
  for (let i = 0; i < w.cases.length; i++) {
    const c = w.cases[i];
    if (c.done && c.jailed < 0) continue;
    if (w.t - c.t > 60 * DAY) { c.done = true; if (c.jailed >= 0 && w.people[c.jailed].jailTo < w.t) c.jailed = -1; continue; }
    const cul = w.people[c.culprit];
    // người vô tội đang ngồi tù: thủ phạm cắn rứt mà ra nhận
    if (c.jailed >= 0 && c.jailed !== c.culprit) {
      const inn = w.people[c.jailed];
      if (living(cul) && living(inn) && inn.act === 'jail' && roll(w, i, R.law, 5) < 0.02 + 0.09 * cul.tr.honest + (affOf(cul, inn.id) > 20 ? 0.05 : 0)) {
        const e = emit(w, 'confess', [cul.id], cul.at, [['honest', 1 + cul.tr.honest, cul.trBy.honest ?? -1]], [c.jailEv]), f = emit(w, 'clear', [inn.id], inn.at, [], [e], (w.t - w.log[c.jailEv].t) / DAY);
        feel(w, inn, f, 1, 70); hhOf(w, inn).money += 120; w.town.cash -= 120; inn.jailTo = w.t; inn.jailEv = f; later(w, 60, J.free, inn.id); c.jailed = -1; c.known = true; c.done = false; const r = rel(w, inn, cul); r.aff = -50; r.by = f; warrant(w, i, cul.id, e);
      }
      continue;
    }
    if (c.done) continue;
    c.days++;
    if (!living(cul)) { c.done = true; continue; }
    if (cul.act === 'jail') continue;
    if (c.known) { warrant(w, i, cul.id, c.ev); continue; }
    const talk = c.seen.filter((s) => living(w.people[s]) && affOf(w.people[s], cul.id) < 45);
    O.base(0.05 * staff * Math.min(3, lv(w, 'catch'))).by(1 + 2.4 * Math.min(talk.length, 4), 'seen').by(c.kind === 'murder' ? 1.8 : 1, 'grave');
    if (roll(w, i, R.law) < O.p) { c.known = true; warrant(w, i, cul.id, c.ev); continue; }
    // không nhân chứng: nghi kẻ thù của nạn nhân
    if (c.days > 2 && !talk.length && c.victim >= 0 && roll(w, i, R.law, 1) < 0.1 * staff) {
      const v = w.people[c.victim]; let foe = -1, lo = -28; for (const [id, r] of v.rel) if (id !== c.culprit && r.aff < lo && living(w.people[id]) && age(w, w.people[id]) > 17) { lo = r.aff; foe = id; }
      if (foe >= 0) { warrant(w, i, foe, v.rel.get(foe)!.by); continue; }
    }
    if (c.days > 9) { c.done = true; if (c.victim >= 0 && living(w.people[c.victim])) { const e = emit(w, 'cold', [c.victim], c.at, [], [c.ev], c.days); feel(w, w.people[c.victim], e, -1, 16); } }
  }
};
/** lệnh bắt: công an phải tới tận nơi người đó đang ở */
const warrant = (w: World, i: number, who: number, by: number): void => {
  const p = w.people[who]; if (!living(p) || p.at < 0 || p.act === 'patient' || p.act === 'jail' || p.hurt || [...w.incs.values()].some((x) => x.kind === 'arrest' && x.by === who)) return;
  const inc = help(w, 'arrest', by, p.at, [], who, 'hurt', undefined, { law: 1 }); inc.file = i; inc.found = w.t;
};
/** lần đầu mà nhẹ: trộm thì trả lại và làm công một buổi, say lái xe chỉ hại mình thì nộp phạt và cấm lái. Tù chỉ dành cho lần sau và việc nặng */
const atone = (w: World, p: Person, c: Case): void => {
  const loot = c.kind === 'theft' ? w.log[c.ev].x : 80, v = c.victim >= 0 && living(w.people[c.victim]) ? w.people[c.victim] : null, hh = hhOf(w, p); p.rap++; c.done = true;
  hh.money -= loot; if (v) hhOf(w, v).money += loot;
  const e = emit(w, 'atone', v ? [p.id, v.id] : [p.id], p.at, [], [c.ev], loot, c.kind); feel(w, p, e, -1, 14); hh.lossEv = e; if (c.kind === 'crash') p.noDrive = w.t + 30 * DAY;
  if (v) { const r = rel(w, v, p); r.aff = Math.min(100, r.aff + 14); r.by = e; }
  settle(w, p); p.act = 'wait'; p.tok++; start(w, p, 'stay', e, [], 3 * HOUR);
};
export const jail = (w: World, p: Person, file: number): void => {
  const c: Case | undefined = w.cases[file], E = eraOf(w), dead = c ? c.kind === 'crash' && w.log[c.ev].who.some((i) => i !== p.id && w.people[i].died >= w.log[c.ev].t && w.people[i].died < w.t + DAY) : false;
  const guilty = !c || c.culprit === p.id, sev = c ? clamp(c.sev + (dead ? 0.5 : 0), 0, 1) : 0.2, days = Math.max(0.4, E.law.jail * sev * sev * (0.7 + 0.6 * roll(w, p.id, R.law, 7)));
  if (guilty && c && !p.rap && (c.kind === 'theft' || (c.kind === 'crash' && w.log[c.ev].who.every((i) => i === p.id)))) { atone(w, p, c); return; }
  if (guilty) p.rap++;
  const by = c ? c.ev : -1, foeBy = !guilty && c!.victim >= 0 ? w.people[c!.victim].rel.get(p.id)?.by ?? -1 : -1;
  const e = emit(w, guilty ? 'jailed' : 'wrong', guilty ? [p.id] : [p.id, c!.victim], p.at, foeBy >= 0 ? [['foe', 3, foeBy]] : [], [by], days, c?.kind ?? '');
  p.act = 'jail'; p.jailEv = e; p.ta = w.t; p.jailTo = w.t + Math.round(days * DAY); p.te = p.jailTo; p.tok++; sit(w, p); trace(w, 'act', p.id, p.at);
  if (c) { c.jailed = p.id; c.jailEv = e; c.done = guilty; if (c.kind === 'crash') p.noDrive = w.t + 30 * DAY; }
  later(w, p.jailTo - w.t, J.free, p.id);
  feel(w, p, e, -1, guilty ? 20 + 40 * sev : 78); hhOf(w, p).lossEv = e; hhOf(w, p).money -= 30 + 60 * sev; w.town.cash += 30 + 60 * sev; w.civ.bud.in.fees += 30 + 60 * sev;
  for (const q of close(w, p, false)) { feel(w, q, e, -1, 18 + 30 * sev); const r = rel(w, q, p); r.aff -= guilty ? 10 + 14 * sev : 0; if (guilty) r.by = e; }
  if (days > 2 && p.org >= 0) jobless(w, p, 'fired', [['jail', 4, e]], e);
};
export const release = (w: World, p: Person): void => {
  if (!living(p) || p.act !== 'jail' || w.t < p.jailTo) return;
  settle(w, p);
  const c = w.cases.find((x) => x.jailed === p.id), days = (w.t - p.ta) / DAY, by = p.jailEv;
  if (c) c.jailed = -1;
  if (days > 1.5) emit(w, 'freed', [p.id], p.at, [], [by], days);
  p.act = 'wait'; p.ta = w.t - 60; p.tok++; decide(w, p);
};
