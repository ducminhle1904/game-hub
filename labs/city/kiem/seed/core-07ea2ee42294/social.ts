// Người với người: quen, mến, ghét, yêu, cưới, phản bội, đồn đại, dạy con. Không có cặp nào được xếp trước:
// hai người chỉ gặp khi cùng ở một nơi, và hợp nhau hay không là số cố định của riêng cặp đó cộng với tính nết.
import type { Person, Place, Rel, World } from './types.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS } from './types.ts';
import { clamp } from './hub.ts';
import { curve } from './rand.ts';
import { KINDS } from './kinds.ts';
import { invite } from './life.ts';
import { brawl } from './crime.ts';
import { moveIn, settleHome, vacant } from './home.ts';
import { mend, propose, warmDay } from './warm.ts';
import { adult, affOf, age, at, close, drunk, emit, eraOf, feel, fixed, gain, hhOf, J, kin, learn, living, O, orChance, promote, R, rel, related, restDay, roll, tagged, usable, worst, worstEv } from './world.ts';

/** hợp tính: -1..1, cố định cho mỗi cặp */
export const chem = (w: World, p: Person, q: Person): number => {
  const a = Math.min(p.id, q.id), b = Math.max(p.id, q.id), u = (fixed(w, a, b, R.chem) + fixed(w, a, b, R.chem + 1)) - 1, T = p.tr, S = q.tr;
  return clamp(u * 0.85 + 0.45 - 0.5 * (Math.abs(T.social - S.social) + Math.abs(T.honest - S.honest) + Math.abs(T.duty - S.duty)) - 0.25 * (T.temper + S.temper - 0.8) + 0.2 * (T.kind + S.kind - 1), -1, 1);
};
/** kết bạn thân: đều đã biết nói chuyện, và trẻ con thì chỉ thân với bạn gần tuổi */
const peers = (w: World, p: Person, q: Person): boolean => { const a = age(w, p), b = age(w, q), lo = Math.min(a, b); return lo >= 4 && (lo >= 18 || Math.abs(a - b) < 5); };
const drawn = (w: World, p: Person, q: Person): boolean => {
  const same = fixed(w, p.id, 7, R.love) < 0.05;
  return (same ? p.sex === q.sex : p.sex !== q.sex) && adult(w, p) && adult(w, q) && Math.abs(p.born - q.born) < (11 + 6 * fixed(w, Math.min(p.id, q.id), Math.max(p.id, q.id), R.love + 2)) * YEAR && !related(w, p, q);
};
const free = (p: Person) => p.spouse < 0 && p.lover < 0;
/** vì sao hai người này có mặt ở chỗ đó hôm ấy: đi làm, đi thăm bệnh, dự lễ... Ghi vào lần gặp đầu để sau này truy được */
const metWhy = (w: World, p: Person, q: Person, r: Rel): number => {
  if (r.by >= 0) return r.by;
  if (r.p0 < 0) return (r.by = 0); // quen nhau từ trước ngày ghi sổ, không có lần gặp nào để kể
  const first = [p.sess, q.sess].flatMap((s) => (s && s.t < r.t0 + 60 && s.at === r.p0 ? s.by : []))[0];
  return (r.by = emit(w, 'met', [p.id, q.id], r.p0, [], first === undefined ? [] : [first], 0, r.a0, r.t0));
};

export const mingle = (w: World, p: Person, pl: Place, h: number): void => {
  if (pl.occ.length < 2 || h < 0.08) return;
  if (pl.kind === 'home') family(w, p, pl);
  if (p.act === 'date') affairSeen(w, pl, p);
  const tries = 1 + (h > 1.5 ? 1 : 0) + (roll(w, p.id, R.meet, 1) < p.tr.social ? 1 : 0), seen: number[] = [];
  for (let i = 0; i < tries; i++) {
    let q: Person | null = null, best = -1;
    for (let k = 0; k < 3; k++) {
      const c = w.people[pl.occ[Math.floor(roll(w, p.id, R.meet, 2 + i * 3 + k) * pl.occ.length)]];
      if (!c || c.id === p.id || c.act === 'sleep' || seen.includes(c.id) || age(w, c) < 3) continue;
      const r = p.rel.get(c.id), s = (r ? 12 + r.fam + r.aff * 0.4 + r.spark : 14) * (0.5 + roll(w, p.id, R.meet, 40 + i * 3 + k));
      if (s > best) { best = s; q = c; }
    }
    if (q) { seen.push(q.id); talk(w, p, q, pl, Math.min(h, 3)); if (!living(p) || p.at !== pl.id || p.hurt) return; }
  }
};

const nudge = (r: Rel, d: number) => { r.aff = clamp(r.aff + d * (d * r.aff > 0 ? 1 - Math.abs(r.aff) / 105 : 1), -100, 100); };
export const talk = (w: World, p: Person, q: Person, pl: Place, h: number): void => {
  const r = rel(w, p, q, p.act, pl.id), s = rel(w, q, p, q.act, pl.id), c = chem(w, p, q), away = (w.t - r.t) / DAY;
  if (away > 1) for (const x of [r, s]) { x.fam = Math.max(0, x.fam - away * 0.25); x.aff *= 1 / (1 + away / 260); x.spark *= 1 / (1 + away / 30); }
  r.t = s.t = w.t;
  const mood = -(p.stress + q.stress) / 90, up = (5 + 3 * h) * (1 - Math.max(r.fam, s.fam) / 108), kinK = related(w, p, q) ? 2.2 : 0;
  r.fam += up; s.fam += up;
  const d = c * 6 + mood + 0.9 + kinK, x = (roll(w, p.id, R.say, q.id) - 0.5) * 7, y = (roll(w, q.id, R.say, p.id) - 0.5) * 7;
  nudge(r, d + x); nudge(s, d + y);
  if (mend(w, p, q, r, s, pl)) return;
  if (quarrel(w, p, q, r, s, pl)) return;
  if (r.kind !== 'friend' && !kinK && p.spouse !== q.id && r.aff > 46 && s.aff > 40 && r.fam > 38 && peers(w, p, q)) {
    const e = emit(w, r.kind === 'foe' ? 'makeup' : 'friend', [p.id, q.id], pl.id, [], [metWhy(w, p, q, r)]);
    r.kind = s.kind = 'friend'; r.by = s.by = e;
  }
  gossip(w, p, q, r); gossip(w, q, p, s);
  if (drawn(w, p, q) && drawn(w, q, p)) romance(w, p, q, r, s, pl, h, c);
};

const quarrel = (w: World, p: Person, q: Person, r: Rel, s: Rel, pl: Place): boolean => {
  if (age(w, p) < 13 || age(w, q) < 13 || p.act === 'patient' || q.act === 'patient') return false;
  const dr = Math.max(drunk(p, w.t), drunk(q, w.t)), hot = p.tr.temper >= q.tr.temper ? p : q, sad = p.stress > q.stress ? p : q, bad = -Math.min(r.aff, s.aff);
  O.base(0.0007).tr(hot, 'temper', 0.4 + 2.2 * hot.tr.temper).by(1 + Math.max(0, sad.stress - 30) / 25, 'stress', worstEv(sad, w.t));
  if (bad > 0) O.by(1 + bad / 16, 'foe', r.by); else O.by(1 / (1 - bad / 26), '');
  if (dr > 0.25) O.by(1 + 7 * dr, 'drunk', -2);
  if (w.hhs[p.hh].money < 0 && p.hh === q.hh) O.by(2, 'broke', w.hhs[p.hh].brokeEv);
  if (roll(w, p.id, R.quarrel, q.id) > O.p) return false;
  const raw = O.why().map((x) => (x[2] === -2 ? ([x[0], x[1], promote(w, drunk(p, w.t) > drunk(q, w.t) ? p : q)] as typeof x) : x)), first = r.by >= 0 || r.fam < 25 ? r.by : -1;
  const why = raw.length || first >= 0 ? raw : orChance(raw, chem(w, p, q) < 0 ? 'clash' : 'mood');
  const hit = bad > -20 && roll(w, p.id, R.fight, q.id) < 0.01 + 0.3 * dr * hot.tr.temper + (bad > 40 ? 0.03 : 0) && p.sex === q.sex && Math.max(age(w, p), age(w, q)) < 65 && Math.min(age(w, p), age(w, q)) >= 16;
  if (hit && !p.hurt && !q.hurt) { brawl(w, hot, hot === p ? q : p, pl, why); return true; }
  if (r.fam < 28 && bad < 12 && dr < 0.3) { nudge(r, -10); nudge(s, -10); return true; } // người dưng cãi vặt: không đáng ghi sổ
  // hai người vẫn còn giận từ lần trước: chuyện cũ kéo dài, không phải chuyện mới
  if (r.by >= 0 && w.t - w.log[r.by].t < 12 * DAY && (w.log[r.by].k === 'quarrel' || w.log[r.by].k === 'foe')) { nudge(r, -6); nudge(s, -6); if (r.kind !== 'foe' && r.aff < -32 && s.aff < -22) sour(w, p, q, r, s, pl, r.by); return true; }
  const e = emit(w, 'quarrel', [hot.id, hot === p ? q.id : p.id], pl.id, why, raw.length ? [] : [first]);
  nudge(r, -11 - 8 * hot.tr.temper); nudge(s, -11 - 8 * hot.tr.temper);
  if (r.fam > 30) { feel(w, p, e, -1, 9 + r.fam / 9); feel(w, q, e, -1, 9 + s.fam / 9); }
  r.by = s.by = e;
  if (r.kind !== 'foe' && r.aff < -32 && s.aff < -22) sour(w, p, q, r, s, pl, e);
  if (p.spouse === q.id) for (const k of p.kids) { const c = w.people[k]; if (living(c) && c.at === p.at && age(w, c) < 16) { c.care = (c.care * c.careN + 0.6) / (c.careN + 3); c.careN += 3; if (age(w, c) > 4) feel(w, c, e, -1, 12); } }
  return true;
};

const sour = (w: World, p: Person, q: Person, r: Rel, s: Rel, pl: Place, by: number): void => { const f = emit(w, 'foe', [p.id, q.id], pl.id, [], [by]); r.kind = s.kind = 'foe'; r.by = s.by = f; };

// ---------- tin đồn: chuyện xảy ra với người này tới tai người khác rồi mới thành phản ứng ----------
const gossip = (w: World, p: Person, q: Person, r: Rel): void => {
  if (!p.know.length || age(w, q) < 14 || roll(w, p.id, R.say, 5000 + q.id) > 0.25 + 0.4 * p.tr.social) return;
  for (let i = p.know.length - 1; i >= 0; i--) {
    const e = p.know[i], ev = w.log[e];
    if (w.t - ev.t > 12 * DAY || ev.who.includes(q.id) || q.know.includes(e)) continue;
    const mine = ev.who.includes(p.id);
    if (ev.k === 'affair' && mine) continue; // không ai tự khai
    const tie = ev.who.find((x) => { const k = kin(w, q.id, x); return k !== 'stranger' && k !== ''; });
    if (tie === undefined) continue;
    learn(q, e); hear(w, q, e, tie, p, r); return;
  }
};
const hear = (w: World, q: Person, e: number, tie: number, from: Person, r: Rel): void => {
  const ev = w.log[e], K = KINDS[ev.k];
  if (ev.k === 'affair' && ev.who.includes(q.spouse)) {
    if (from.id !== q.spouse && roll(w, from.id, R.say, 9000) < 0.35 + 0.4 * from.tr.honest + (r.aff > 40 ? 0.2 : 0)) exposed(w, q, e, from); else { from.know.splice(from.know.indexOf(e), 1); q.know.pop(); }
    return;
  }
  const doer = w.people[ev.who[0]], x = q.rel.get(doer.id);
  if (x && KINDS[ev.k].v < 0 && (ev.k === 'brawl' || ev.k === 'theft' || ev.k === 'exposed' || ev.k === 'jailed') && doer.id !== q.id) { nudge(x, -7 - (tie !== doer.id && affOf(q, tie) > 20 ? 14 : 0)); if (x.aff < -20) x.by = e; }
  else if (x && ev.k === 'hero') nudge(x, 14);
  if (affOf(q, tie) > 30 && K.w > 30 && K.v !== 0 && tie !== doer.id) feel(w, q, e, K.v > 0 ? 1 : -1, K.w * 0.25);
};
/** người có mặt biết chuyện */
export const witness = (w: World, pl: Place, e: number, max = 6): number[] => { const s: number[] = []; for (const i of pl.occ) { const q = w.people[i]; if (q.act === 'sleep' || age(w, q) < 10) continue; learn(q, e); s.push(i); if (s.length >= max) break; } return s; };

// ---------- yêu ----------
const romance = (w: World, p: Person, q: Person, r: Rel, s: Rel, pl: Place, h: number, c: number): void => {
  const a = Math.min(p.id, q.id), b = Math.max(p.id, q.id), pull = fixed(w, a, b, R.love + 1) * 1.5 - 0.62 + c * 0.5, pair = p.spouse === q.id || p.lover === q.id;
  for (const [me, x] of [[p, r], [q, s]] as const) {
    const tied = !free(me) && !pair && me.affair < 0, hold = tied ? 0.7 * (1.15 - me.tr.duty) * (affOf(me, Math.max(me.spouse, me.lover)) > 40 ? 0.6 : 1) : 1;
    x.spark = clamp(x.spark + (pull > 0 && x.aff > -8 ? pull * (4 + 3 * h) * hold * gain.yeu : -Math.abs(pull) * 5 - 1) * (1 - x.spark / 110) + (pair ? (x.aff - x.spark) * 0.05 : 0), 0, 100);
  }
  if (pair) { bond(w, p, q, r, s, pl); return; }
  if (free(p) && free(q)) {
    const [lead, x, y] = r.spark >= s.spark ? [p, r, s] : [q, s, r], other = lead === p ? q : p;
    if (x.spark < 34 || x.fam < 14) return;
    const last = x.by >= 0 ? w.log[x.by] : null; if (last && (last.k === 'split' || last.k === 'refuse' || last.k === 'divorce') && (w.t - last.t < YEAR || x.spark < 60)) return; // đã đổ vỡ một lần thì phải lâu và sâu hơn mới thử lại
    if (roll(w, lead.id, R.love, other.id) > (0.1 + 0.35 * lead.tr.brave) * gain.yeu) return;
    if (y.spark > 22 && y.aff > 12 && x.aff > 5) {
      const e = emit(w, 'date', [lead.id, other.id], pl.id, lead.tr.brave > 0.6 ? [['brave', 1.5, lead.trBy.brave ?? -1]] : [], [metWhy(w, p, q, r)]);
      p.lover = q.id; q.lover = p.id; p.loveEv = q.loveEv = e; r.by = s.by = e; feel(w, p, e, 1, 38); feel(w, q, e, 1, 38);
    } else {
      const e = emit(w, 'refuse', [other.id, lead.id], pl.id, [], [metWhy(w, p, q, r)]);
      x.spark = 0; x.by = e; nudge(x, -12); feel(w, lead, e, -1, 26);
    }
    return;
  }
  // một bên đã có đôi: ngoại tình cần rung động thật, hôn nhân nguội và ít trung thực
  if (p.affair >= 0 || q.affair >= 0 || pl.kind === 'home' || r.spark < 42 || s.spark < 36 || r.aff < 14 || s.aff < 14) return;
  const cheat = p.spouse >= 0 ? p : q.spouse >= 0 ? q : null;
  if (!cheat) return;
  const other = cheat === p ? q : p, cold = affOf(cheat, cheat.spouse);
  O.base(0.06).tr(cheat, 'honest', 2 * (1.1 - cheat.tr.honest)).by(cold > 45 ? 0.12 : 1 + (45 - cold) / 25, 'cold', cheat.rel.get(cheat.spouse)?.by ?? -1).by(1 + 2 * drunk(cheat, w.t), 'drunk', -2);
  if (roll(w, cheat.id, R.love, other.id + 1) > O.p) return;
  const why = O.why().map((x) => (x[2] === -2 ? ([x[0], x[1], promote(w, cheat)] as typeof x) : x));
  const e = emit(w, 'affair', [cheat.id, other.id], pl.id, why, [metWhy(w, p, q, r)]);
  cheat.affair = other.id; other.affair = cheat.id; cheat.affairEv = other.affairEv = e; r.by = s.by = e;
  learn(cheat, e); learn(other, e);
};
const affairSeen = (w: World, pl: Place, p: Person): void => {
  if (p.affair < 0 || w.people[p.affair].at !== p.at) return;
  for (const i of pl.occ) { const q = w.people[i]; if (i === p.id || i === p.affair || q.act === 'sleep') continue; if (q.spouse === p.id || q.spouse === p.affair) { exposed(w, q, p.affairEv, null); return; } if (roll(w, q.id, R.say, p.id) < 0.12) learn(q, p.affairEv); }
};
const endAffair = (w: World, p: Person): void => { const o = p.affair; if (o >= 0) { w.people[o].affair = -1; p.affair = -1; } };
const exposed = (w: World, v: Person, e: number, from: Person | null): void => {
  const ev = w.log[e], cheat = w.people[ev.who.find((x) => x === v.spouse)!], other = w.people[ev.who.find((x) => x !== v.spouse)!];
  if (!living(cheat)) return;
  const x = emit(w, 'exposed', [cheat.id, v.id, other.id], v.at, from ? [['told', 2, from.know.includes(e) ? e : -1]] : [], [e], 0, from ? `told:${from.id}` : 'seen');
  endAffair(w, cheat);
  const r = rel(w, v, cheat), s = rel(w, v, other);
  r.aff = Math.min(r.aff, r.aff * 0.4 - 38); r.by = x; s.aff = Math.min(s.aff, -45); s.by = x; s.kind = rel(w, other, v).kind = 'foe';
  feel(w, v, x, -1, 75); feel(w, cheat, x, -1, 30);
  if (living(other) && !other.hurt && v.at >= 0 && other.at === v.at && roll(w, v.id, R.fight) < v.tr.temper) { brawl(w, v, other, w.places[v.at], [['jealous', 6, x]]); if (!living(v) || v.hurt) return; }
  if (roll(w, v.id, R.love, 5) < 0.2 + 0.5 * v.tr.kind - 0.3 * v.tr.temper) { const f = emit(w, 'forgive', [v.id, cheat.id], v.at, [['kind', 1 + v.tr.kind, v.trBy.kind ?? -1]], [x]); r.aff += 45; r.by = f; feel(w, cheat, f, 1, 40); } else if (eraOf(w).law.divorce) divorce(w, v, cheat, [], x);
};

/** hai người đang là một đôi gặp nhau: gắn thêm, hay nhạt đi */
const bond = (w: World, p: Person, q: Person, r: Rel, s: Rel, pl: Place): void => {
  if (p.spouse === q.id) {
    if (Math.max(r.aff, s.aff) < -12 && eraOf(w).law.divorce && roll(w, p.id, R.wed, 1) < 0.05) divorce(w, r.aff < s.aff ? p : q, r.aff < s.aff ? q : p, [['cold', 2, r.by]], r.by);
    return;
  }
  const since = (w.t - w.log[p.loveEv].t) / DAY;
  if (r.aff < 2 || s.aff < 2 || r.spark < 9 || s.spark < 9) {
    const e = emit(w, 'split', [r.aff < s.aff ? p.id : q.id, r.aff < s.aff ? q.id : p.id], pl.id, [], [r.by, p.loveEv]);
    p.lover = q.lover = -1; r.by = s.by = e; r.spark *= 0.3; s.spark *= 0.3; feel(w, p, e, -1, 34); feel(w, q, e, -1, 34); return;
  }
  if (since < YEAR_DAYS * 0.3 || r.aff < 42 || s.aff < 42 || p.appts.some((x) => x.ev === p.loveEv)) return;
  O.base((1.2 * gain.yeu) / YEAR_DAYS).by(1 + since / (1.7 * YEAR_DAYS), '').by(p.preg || q.preg ? 4 : 1, 'preg', p.preg?.ev ?? q.preg?.ev ?? -1).by(hhOf(w, p).money + hhOf(w, q).money > 250 ? 1 : 0.3, '');
  if (roll(w, p.id, R.wed) > O.p) return;
  // hẹn cưới vào ngày nghỉ kế tiếp, mời người thân hai bên
  let d = Math.floor(w.t / DAY) + 2; while (d % 6 !== 5) d++;
  const spot = tagged(w, 'pray').find((x) => usable(w, w.places[x])) ?? tagged(w, 'hall')[0], t = d * DAY + 10 * HOUR;
  const guests = [...new Set([...close(w, p), ...close(w, q)])].slice(0, 26);
  const ask = propose(w, p, q, p.loveEv); if (ask !== p.loveEv) p.loveEv = q.loveEv = ask;
  for (const g of [p, q, ...guests]) invite(g, { t, end: t + 3 * HOUR, at: spot, act: 'feast', ev: p.loveEv });
  at(w, t + 0.6 * HOUR, J.wed, p.id, q.id);
};
export const wed = (w: World, p: Person, q: Person): void => {
  if (!living(p) || !living(q) || p.lover !== q.id || p.at < 0 || p.at !== q.at) return;
  const r = rel(w, p, q), s = rel(w, q, p), pl = w.places[p.at], preg = p.preg ?? q.preg;
  const e = emit(w, 'wed', [p.id, q.id], p.at, preg ? [['preg', 4, preg.ev]] : [], [p.loveEv], (w.t - w.log[p.loveEv].t) / DAY, String(pl.occ.length - 2));
  p.lover = q.lover = -1; p.spouse = q.id; q.spouse = p.id; r.by = s.by = e;
  hhOf(w, p).money -= 90; hhOf(w, q).money -= 90;
  for (const x of [p, q]) feel(w, x, e, 1, 80);
  for (const x of close(w, p, false).concat(close(w, q, false))) if (x.id !== p.id && x.id !== q.id) feel(w, x, e, 1, 25);
  witness(w, pl, e, 12);
  moveIn(w, p, q, e);
};
export const divorce = (w: World, a: Person, b: Person, why: [string, number, number][], by: number): void => {
  const e = emit(w, 'divorce', [a.id, b.id], a.at, why, [by]);
  a.spouse = b.spouse = -1; const r = rel(w, a, b), s = rel(w, b, a); r.by = s.by = e; r.spark = s.spark = 0;
  feel(w, a, e, -1, 48); feel(w, b, e, -1, 58);
  for (const k of a.kids) { const c = w.people[k]; if (living(c) && c.hh === a.hh && age(w, c) < 18) feel(w, c, e, -1, 60 - age(w, c)); }
  const half = hhOf(w, b).money > 0 ? hhOf(w, b).money * 0.4 : 0;
  hhOf(w, b).money -= half; settleHome(w, b, e, half);
};

// ---------- nhà ----------
const FERT: [number, number][] = [[17, 0], [20, 1], [30, 1], [36, 0.6], [41, 0.2], [45, 0]];
export const family = (w: World, p: Person, pl: Place): void => {
  if (p.at !== hhOf(w, p).home) return;
  const a = age(w, p);
  if (a >= 14) for (const k of pl.occ) { // chăm con: người lớn có mặt, tỉnh táo và nhẹ đầu thì tốt
    const c = w.people[k], ca = age(w, c); if (ca >= 16 || c.hh !== p.hh || k === p.id) continue;
    const g = clamp(0.62 + affOf(p, k) / 300 - p.stress / 190 - drunk(p, w.t) * 0.6 + 0.2 * p.tr.kind + (hhOf(w, p).money < 0 ? -0.12 : 0), 0, 1);
    c.care = (c.care * Math.min(c.careN, 160) + g) / (Math.min(c.careN, 160) + 1); c.careN++;
  }
  if (p.act !== 'sleep' || p.sex !== 1 || p.preg) return;
  const m = p.spouse >= 0 ? p.spouse : p.lover; if (m < 0) return;
  const q = w.people[m]; if (q.at !== p.at && !(p.lover >= 0 && roll(w, p.id, R.sex, 1) < 0.35)) return;
  if (q.sex === p.sex || w.t < 0) return;
  const kids = p.kids.filter((k) => living(w.people[k])).length, love = affOf(p, m);
  const k = gain.sinh * eraOf(w).fertility * curve(FERT, a) * [1, 0.95, 0.5, 0.22, 0.1, 0.04][Math.min(kids, 5)] * (love > 10 ? 1 : 0.35) * (p.spouse >= 0 ? 1 : 0.16) * (hhOf(w, p).money < 0 ? 0.6 : 1);
  if (roll(w, p.id, R.sex) > k / YEAR_DAYS) return;
  const hh = hhOf(w, p); if (hh.who.length >= w.places[hh.home].cap && roll(w, p.id, R.sex, 2) < 0.5 && vacant(w) < 0) return; // nhà đã đủ người mà cả thành phố hết căn trống: nhiều đôi hoãn có con
  const e = emit(w, 'preg', [p.id, m], p.at, [], [p.spouse >= 0 ? p.rel.get(m)?.by ?? -1 : p.loveEv]);
  p.preg = { t: w.t + Math.round(0.75 * YEAR), dad: m, ev: e }; at(w, p.preg.t, J.birth, p.id); feel(w, p, e, p.spouse >= 0 ? 1 : -1, 22); feel(w, q, e, p.spouse >= 0 ? 1 : -1, 20);
};

/** ngày một lần cho mỗi người lớn: chuyện trong lòng tích lại rồi vỡ ra */
export const mind = (w: World, p: Person): void => {
  const m = worst(p, w.t);
  if (p.stress > 82 && m && w.log[m.e].k !== 'low' && roll(w, p.id, R.mind) < 0.05) { const e = emit(w, 'low', [p.id], p.at, [['stress', 3, m.e]]); feel(w, p, e, -1, 45); p.trBy.duty = p.trBy.social = e; p.tr.duty *= 0.85; p.tr.social *= 0.85; }
  if (p.addict > 0.5 && p.stress < 34 && roll(w, p.id, R.mind, 1) < 0.02 + 0.05 * p.tr.duty) {
    const good = p.mem.filter((x) => x.v > 0).sort((x, y) => y.w - x.w)[0];
    const e = emit(w, 'sober', [p.id], p.at, good ? [['hope', 2, good.e]] : [['duty', 1.5, -1]], [], 0); p.addict = 0.12; p.tr.duty = Math.min(1, p.tr.duty * 1.25); feel(w, p, e, 1, 35);
  }
  // cha mẹ, con cái, bạn thân đang nằm viện thì tới thăm
  if (p.appts.length < 3 && p.at >= 0) for (const q of close(w, p)) if (q.act === 'patient' && q.at >= 0 && age(w, p) >= 14 && roll(w, p.id, R.mind, 10 + q.id) < 0.5) { const t = Math.floor(w.t / DAY) * DAY + (17.5 + 2 * roll(w, p.id, R.mind, 2)) * HOUR; if (t > w.t) invite(p, { t, end: t + HOUR, at: q.at, act: 'visit', ev: q.hurt?.ev ?? q.sick?.ev ?? -1 }); break; }
  if (restDay(w.t) && p.lover >= 0 && p.at >= 0 && w.people[p.lover].spouse >= 0) p.lover = -1;
  warmDay(w, p);
};
