// Tiền và việc: lương, chợ, cửa hiệu lời lỗ, tuyển người, cắt lương, bãi công, túng thiếu, trộm cắp, ngân sách thành phố.
// Giữ cân bằng bằng hồi tiếp có thật (thiếu người thì người ngoài tới, thất nghiệp lâu thì đi), không có bàn tay vô hình chỉnh số.
import { signFor } from '../content/ten-noi.ts';
import type { Household, Org, Person, Place, Why, World } from './types.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS } from './types.ts';
import { clamp } from './hub.ts';
import { metres } from './city.ts';
import { openCase } from './crime.ts';
import { comeBack, gate, homeless, homes, join, makePerson, newHouse, vacant, vacateJob } from './home.ts';
import { infect } from './health.ts';
import { gather, shop } from './warm.ts';
import { daybreak } from './daily.ts';
import { ignite } from './fire.ts';
import { help, sweep } from './rescue.ts';
import { invite } from './life.ts';
import { desks } from './seat.ts';
import { putCar } from './park.ts';
import { mind } from './social.ts';
import { adult, affOf, age, at, close, day, drunk, emit, eraOf, feel, gain, hhOf, J, later, living, O, Odds, orChance, R, rel, roll, season, tagged, venue, walkV, worstEv } from './world.ts';

const D = new Odds();
/** xong ca: lương về nhà, hàng về xưởng. Xưởng cũ, người mệt thì có ngày gặp tai nạn */
export const earn = (w: World, p: Person, h: number): void => {
  if (p.org < 0) return;
  const o = w.orgs[p.org], v = venue(w, o.kind), def = v.posts.find((x) => x.role === o.posts[p.post].role)!, pay = def.wage * h * o.wageK * (1 + Math.min(0.5, p.exp * 0.04)), T = w.town;
  hhOf(w, p).money += pay * (1 - T.tax); T.cash += pay * T.tax;
  if (v.income === 'public') T.cash -= pay; else o.cash -= pay;
  if (v.income === 'export') o.cash += v.yield! * h * T.market * o.demand * (0.8 + 0.3 * p.edu + Math.min(0.2, p.exp * 0.02)) * (1.08 - p.stress / 400);
  p.exp += h / ((8 * 20 * YEAR_DAYS) / 24); o.today += 1;
  if (o.anger > 0 && o.wageK < 1) o.anger = Math.min(100, o.anger + 0.25 * (1 - o.wageK) * 10 * p.tr.temper);
};
/** nguy cơ tai nạn lao động trong một ca */
const danger = (w: World, p: Person, o: Org, risk: number): Odds => {
  const pl = w.places[o.at], ow = worstEv(p, w.t);
  return D.base(0.00022 * risk).by(p.need.rest < 26 ? 3 : 1, 'tired').by(pl.cond < 0.55 ? 2.4 : 1, 'shabby').by(1 + 8 * drunk(p, w.t), 'drunk', -1).by(1 + Math.max(0, p.stress - 45) / 20, 'upset', ow).by(o.wageK < 0.9 ? 1.6 : 1, 'cheap', o.wageEv).by(p.exp < 0.4 ? 2 : 1, 'green', p.jobEv);
};
/** vào ca: gieo một lần, trúng thì tai nạn rơi vào giữa ca, lúc còn đồng nghiệp chung quanh */
export const clockIn = (w: World, p: Person, secs: number): void => {
  const o = w.orgs[p.org], risk = o && venue(w, o.kind).posts.find((x) => x.role === o.posts[p.post].role)!.risk;
  if (risk && roll(w, p.id, R.work) < danger(w, p, o, risk).p) later(w, secs * (0.1 + 0.8 * roll(w, p.id, R.work, 1)), J.maim, p.id, p.tok);
};
export const maim = (w: World, p: Person): void => {
  const o = w.orgs[p.org], pl = w.places[o.at], why = danger(w, p, o, 1).why(), e = emit(w, 'maimed', [p.id], p.at, orChance(why), [], 0, o.kind); o.anger = Math.min(100, o.anger + 22); o.angerEv = e;
  for (const i of pl.occ) { const r = w.people[i].rel.get(p.id); if (r && r.aff > 30 && i !== p.id) feel(w, w.people[i], e, -1, 14); }
  help(w, 'collapse', e, p.at, [{ p, sev: 0.2 + 0.72 * roll(w, p.id, R.hurt) }]);
};

export const jobless = (w: World, p: Person, k: 'fired' | 'laid' | 'quit', why: Why[], by: number): void => {
  if (p.org < 0) return;
  const o = w.orgs[p.org], boss = o.owner, e = emit(w, k, [p.id], o.at, why, [by]);
  vacateJob(w, p, e);
  if (k === 'quit') return;
  feel(w, p, e, -1, 34 + 10 * p.tr.ambition); hhOf(w, p).lossEv = e;
  if (boss >= 0 && boss !== p.id) { const r = rel(w, p, w.people[boss]); r.aff -= 30; r.by = e; }
  for (const q of o.posts) if (q.who >= 0) { const r = w.people[q.who].rel.get(p.id); if (r && r.aff > 35) { o.anger += 1.5; o.angerEv = e; } }
};

/** túng quá hoá liều. Chỉ xét khi đang ở nơi có thể lấy được gì, nên luôn có nơi chốn, có người có thể nhìn thấy */
export const steal = (w: World, p: Person, pl: Place): boolean => {
  const hh = hhOf(w, p), a = age(w, p); if (a < 13 || p.tr.honest > 0.62 || pl.kind === 'home' && hh.home === pl.id) return false;
  const broke = hh.brokeEv >= 0;
  O.base(0.00007).tr(p, 'honest', 4 * (0.7 - p.tr.honest)).by(broke ? 7 : 1, 'broke', hh.brokeEv).by(1 + 4 * p.addict, 'hooked').by(1 + p.stress / 70, 'stress', worstEv(p, w.t)).by(pl.occ.length < 4 ? 1.8 : 1, 'empty');
  if (roll(w, p.id, R.steal) > O.p) return false;
  const o = pl.org >= 0 ? w.orgs[pl.org] : null, vic = pl.occ.map((i) => w.people[i]).filter((q) => q.id !== p.id && adult(w, q) && hhOf(w, q).money > 60 && q.hh !== p.hh)[0];
  const pot = o && o.cash > 300 ? o.cash * 0.12 : vic ? hhOf(w, vic).money * 0.25 : 0; if (pot < 15) return false;
  const loot = Math.min(400, pot), why = orChance(O.why(), 'greed'), fromShop = o && o.cash > 300, v = fromShop ? o.owner : vic!.id;
  if (v === p.id) return false;
  if (fromShop) o.cash -= loot; else { hhOf(w, vic!).money -= loot; hhOf(w, vic!).lossEv = w.log.length; }
  hh.money += loot;
  const e = emit(w, 'theft', [p.id, v].filter((x) => x >= 0), pl.id, why, [], loot, fromShop ? 'till' : 'purse'), seen: number[] = [];
  for (const i of pl.occ) { const q = w.people[i]; if (i !== p.id && q.act !== 'sleep' && age(w, q) > 9 && roll(w, i, R.steal, p.id) < 0.14) seen.push(i); }
  openCase(w, 'theft', e, p.id, v, seen, pl.id, clamp(loot / 500, 0.15, 0.6));
  if (v >= 0) feel(w, w.people[v], e, -1, 18 + loot / 20);
  return false;
};

// ---------- cửa hiệu, xưởng, cơ quan: mỗi ngày một lần ----------
const fits = (w: World, p: Person, need: number): boolean => { const a = age(w, p), L = eraOf(w).law; return p.bound < 0 && a >= L.adult && a < L.retire && p.edu >= need && p.act !== 'jail' && p.act !== 'patient' && !p.hurt && p.health > 25; };
export const orgDay = (w: World, o: Org): void => {
  if (o.dead) return;
  later(w, DAY, J.org, o.id);
  const v = venue(w, o.kind), pl = w.places[o.at], T = w.town; if (pl.closed) return; // nghỉ tạm trong lúc sửa nhà: không bán, không trả lương, không đuổi ai
  pl.cond = Math.max(0.2, pl.cond - 0.002);
  if (o.anger > 0) o.anger = Math.max(0, o.anger - 0.9);
  // trễ và vắng
  for (const po of o.posts) if (po.who >= 0) { const p = w.people[po.who]; if (p.slack > 3.4 && o.strike < 0) { const s = p.addict > 0.45 ? 'hooked' : 'stress'; p.slack = 0; jobless(w, p, 'fired', [[s, 2, s === 'hooked' ? p.trBy.duty ?? -1 : worstEv(p, w.t)]], -1); } else p.slack = Math.max(0, p.slack - 0.09); }
  if (v.income === 'export' || v.income === 'retail') business(w, o, pl); else if (v.income === 'public' && pl.cond < 0.5 && T.cash > 2500) { pl.cond = 1; T.cash -= 600; }
  if (!o.dead && o.strike < 0) for (let i = 0; i < o.posts.length; i++) if (o.posts[i].who < 0) recruit(w, o, i);
  shop(w, o);
  if (o.strike >= 0) strikeDay(w, o); else if (o.anger > 46 && v.income === 'export') tryStrike(w, o);
};
const staff = (w: World, o: Org): Person[] => o.posts.filter((x) => x.who >= 0).map((x) => w.people[x.who]);
const business = (w: World, o: Org, pl: Place): void => {
  const v = venue(w, o.kind), n = o.posts.length, bill = o.posts.reduce((s, x) => s + (x.who >= 0 ? x.wage : 0), 0) * 8 * o.wageK, boss = o.owner >= 0 && living(w.people[o.owner]) ? w.people[o.owner] : null;
  o.cash -= 6 + 2.2 * n; o.today = 0;
  if (o.demand !== 1) { o.demand += (1 - o.demand) * 0.03; if (Math.abs(o.demand - 1) < 0.03) o.demand = 1; }
  if (v.income === 'export' && roll(w, o.id, R.org) < 0.011 * gain.cho) { const up = roll(w, o.id, R.org, 1) < 0.5; o.demand = up ? 1.35 : 0.62; o.demandEv = emit(w, up ? 'order' : 'lost', boss ? [boss.id] : [], o.at, up ? [] : [['market', 2, w.town.market < 1 ? w.town.marketEv : -1]], [], o.demand, o.kind); }
  const cap = bill * 12 + 500;
  if (o.cash > cap) { const take = (o.cash - cap) * 0.12; o.cash -= take; w.town.cash += take * 0.3; if (boss) hhOf(w, boss).money += take * 0.6; if (pl.cond < 0.6) { pl.cond = 1; o.cash -= 300; } if (o.wageK < 1 && roll(w, o.id, R.org, 2) < 0.1) { o.wageK = Math.min(1.1, o.wageK + 0.12); o.wageEv = emit(w, 'raise', staff(w, o).slice(0, 1).map((p) => p.id), o.at, [], [o.demandEv >= 0 && o.demand > 1 ? o.demandEv : o.strikeEv, o.wageEv], o.wageK, o.kind); o.anger *= 0.4; } }
  if (o.cash >= 0) { o.bad = Math.max(0, o.bad - 1); if (v.income === 'export') resize(w, o, pl, bill); return; }
  o.bad++;
  const why: Why[] = []; if (w.town.market < 1) why.push(['slump', 2, w.town.marketEv]); if (o.demand < 0.95) why.push(['lost', 2.5, o.demandEv]); if (w.places[o.at].shut > w.t - 6 * DAY && w.places[o.at].shutEv >= 0) why.push(['shut', 3, w.places[o.at].shutEv]); if (o.strikeEv >= 0 && w.t - w.log[o.strikeEv].t < YEAR) why.push(['strike', 2, o.strikeEv]);
  if (o.bad === 4 && o.wageK > 0.75 && n > 2) { o.wageK -= 0.15; const s = staff(w, o); o.wageEv = emit(w, 'cut', (boss ? [boss] : s.slice(0, 1)).map((p) => p.id), o.at, why.length ? why : [['debt', 2, -1]], [], o.wageK, o.kind); o.anger = Math.min(100, o.anger + 34); o.angerEv = o.wageEv; } else if (o.bad === 10 && n > 5) {
    const s = staff(w, o).filter((p) => p.id !== o.owner).sort((a, b) => a.exp - b.exp).slice(0, Math.ceil(n * 0.25)); const by = o.wageEv; for (const p of s) jobless(w, p, 'laid', why, by); o.anger = Math.min(100, o.anger + 12); o.cash += bill * 2;
  } else if (o.bad > 20) shutDown(w, o, why);
};
/** Hãng đang lời, kín chỗ, mà ngoài phố nhiều người hợp nghề còn tìm việc: nhận thêm, tới khi hết chỗ đứng thật trong nhà. Chỗ mở thêm mà cả năm không ai nhận thì bỏ */
const resize = (w: World, o: Org, pl: Place, bill: number): void => {
  const v = venue(w, o.kind), def = v.posts[0], base = v.posts.reduce((s, d) => s + d.n, 0), last = o.posts[o.posts.length - 1];
  if (o.posts.length > base && last.who < 0 && w.t - last.since > YEAR) { o.posts.pop(); return; }
  if (o.demand < 0.95 || o.cash < bill * 6 || o.posts.some((x) => x.who < 0) || roll(w, o.id, R.org, 7) > 0.1 * gain.viec) return;
  const idle = w.alive.map((i) => w.people[i]).filter((p) => p.org < 0 && !p.retired && fits(w, p, def.edu ?? 0)), room = desks(pl), add: number[] = [];
  if (idle.length < w.alive.length * 0.04) return;
  for (let k = Math.ceil(def.n * 0.1); k > 0; k--) { const sh = def.shifts[(o.posts.length + add.length) % def.shifts.length]; if (o.posts.filter((x) => x.shift === sh).length + add.filter((x) => x === sh).length < room) add.push(sh); }
  if (!add.length) return;
  const e = emit(w, 'grow', o.owner >= 0 && living(w.people[o.owner]) ? [o.owner] : [], o.at, [['hands', 1 + (10 * idle.length) / w.alive.length, idle[0].idleEv]], [o.demand > 1 ? o.demandEv : -1], add.length, o.kind);
  for (const shift of add) o.posts.push({ role: def.role, wage: def.wage, shift, off: v.rest ? 5 : (o.posts.length * 5) % 6, who: -1, ev: e, since: w.t });
};
export const shutDown = (w: World, o: Org, why: Why[], by: number[] = []): void => {
  const boss = o.owner >= 0 && living(w.people[o.owner]) ? w.people[o.owner] : null, e = emit(w, 'close', boss ? [boss.id] : [], o.at, why.length || by.length ? why : [['debt', 2, o.wageEv]], by, 0, o.kind);
  o.dead = true; w.places[o.at].closed = true; w.places[o.at].org = -1; for (const p of staff(w, o)) jobless(w, p, 'laid', [], e);
  if (boss) { feel(w, boss, e, -1, 50); hhOf(w, boss).money -= 80; hhOf(w, boss).lossEv = e; }
  const l = w.byTag[venue(w, o.kind).tag], k = l.indexOf(o.at); if (k >= 0) l.splice(k, 1); (w.byTag.empty ??= []).push(o.at);
  for (const i of [...w.places[o.at].occ]) { const p = w.people[i]; if (p.act !== 'sleep' && p.at === o.at) { p.tok++; later(w, 60, J.act, i, p.tok); } }
};
const recruit = (w: World, o: Org, i: number): void => {
  const po = o.posts[i], v = venue(w, o.kind), def = v.posts.find((x) => x.role === po.role)!, need = def.edu ?? 0, T = w.town;
  if (v.income === 'public' ? T.cash < -4000 && T.cash < T.was : o.bad > 2) return; // nợ mà nợ còn phình ra thì thành phố ngừng tuyển
  let best: Person | null = null, s = -1;
  for (const id of w.alive) {
    const p = w.people[id];
    if (p.org >= 0) { // người đang có việc mà lương kém hơn hẳn thì nhảy việc
      if (w.log.length < 1 || p.tr.ambition < 0.55 || w.orgs[p.org].owner === id || roll(w, id, R.hire, o.id) > 0.004 * gain.viec) continue;
      const cur = w.orgs[p.org]; if (def.wage * o.wageK < venue(w, cur.kind).posts.find((x) => x.role === cur.posts[p.post].role)!.wage * cur.wageK * 1.15) continue;
    } else if (p.retired || (w.t - p.idleFrom < 0.5 * DAY)) continue;
    if (!fits(w, p, need) || (p.preg && p.org < 0) || (p.sex === 1 && p.org < 0 && p.kids.some((k) => age(w, w.people[k]) < 1 && living(w.people[k])))) continue;
    const known = o.owner >= 0 ? affOf(p, o.owner) : 0, x = 0.4 + p.edu * 0.5 + Math.min(0.5, p.exp * 0.03) + known / 120 + roll(w, id, R.hire, 1 + o.id) * 0.8 - (known < -20 ? 0.6 : 0) - metres(w.map, w.places[hhOf(w, p).home], w.places[o.at]) / walkV(w) / (3 * HOUR); // xa ba tiếng đi bộ thì mất trọn một điểm
    if (x > s) { s = x; best = p; }
  }
  if (best && s > 0.45) { take(w, best, o, i); return; }
  if (w.t - po.since < DAY || roll(w, o.id, R.come, i) > 0.45 * gain.den) return;
  newcomer(w, o, i);
};
const take = (w: World, p: Person, o: Org, i: number): void => {
  const po = o.posts[i], boss = o.owner, pull = boss >= 0 && affOf(p, boss) > 40;
  if (p.org >= 0) jobless(w, p, 'quit', [['ambition', 1 + p.tr.ambition, p.trBy.ambition ?? -1]], po.ev);
  po.who = p.id; p.org = o.id; p.post = i; p.slack = 0; p.workDay = p.skipDay = -9; if (day(w.t) >= 0) p.skipDay = day(w.t);
  p.jobEv = emit(w, 'hire', [p.id], o.at, pull ? [['knows', 1.6, p.rel.get(boss)?.by ?? -1]] : [], [po.ev, p.idleEv], 0, po.role);
  feel(w, p, p.jobEv, 1, 24); p.idleEv = -1;
};
/** không ai trong thành phố nhận được việc này: người cũ quay lại, hoặc gia đình mới dọn tới */
const newcomer = (w: World, o: Org, i: number): void => {
  const home = vacant(w, o.at); if (home < 0) return;
  const po = o.posts[i], def = venue(w, o.kind).posts.find((x) => x.role === po.role)!, u = (k: number) => roll(w, o.id, R.come, 10 + i * 7 + k);
  if (u(0) < 0.3) { const old = w.people.find((p) => p.left >= 0 && p.died < 0 && w.t - p.left > 0.5 * YEAR && age(w, p) >= 18 && age(w, p) < 55 && p.edu >= (def.edu ?? 0) && roll(w, p.id, R.come) < 0.2); if (old) { comeBack(w, old, home, po.ev); if (living(old) && old.org < 0 && po.who < 0) take(w, old, o, i); return; } }
  const hh = newHouse(w, home, 60 + 140 * u(1)), a = 19 + 24 * u(2) * u(3) + 4 * u(4), p = makePerson(w, u(5) < 0.5 ? 0 : 1, w.t - a * YEAR, hh); p.edu = Math.max(p.edu, (def.edu ?? 0) + 0.05); p.exp = Math.max(0, a - 22) * 0.6;
  const all = [p];
  if (a > 23 && u(6) < 0.5) { const q = makePerson(w, p.sex ? 0 : 1, w.t - (a - 3 + 6 * u(7)) * YEAR, hh); marry(w, p, q); all.push(q); const m = p.sex ? p : q, d = p.sex ? q : p, n = Math.floor(3 * u(8)); for (let k = 0; k < n; k++) { const b = a - 21 - k * 3 - 2 * u(9 + k); if (b > 0.5) all.push(makePerson(w, u(12 + k) < 0.5 ? 0 : 1, w.t - Math.min(b, 16) * YEAR, hh, m.id, d.id)); } }
  if (roll(w, hh.id, R.come, 30) < eraOf(w).ride.own * 0.7) giveCar(w, hh, tagged(w, 'gate')[0]);
  const e = emit(w, 'come', all.map((x) => x.id), tagged(w, 'gate')[0], [], [po.ev], all.length, po.role);
  for (const x of all) { x.idleEv = e; const r = x.spouse >= 0 ? x.rel.get(x.spouse) : undefined; if (r) r.by = e; }
  gate(w, all, e); if (living(p) && po.who < 0) take(w, p, o, i);
};
export const marry = (w: World, p: Person, q: Person, by = 0): void => { p.spouse = q.id; q.spouse = p.id; for (const [a, b] of [[p, q], [q, p]]) { const r = rel(w, a, b); r.fam = 80; r.aff = 35 + 50 * roll(w, a.id, R.gen, 3); r.spark = 30 + 40 * roll(w, a.id, R.gen, 4); r.by = by; } };
export const giveCar = (w: World, hh: Household, where: number): void => { const id = w.cars.length; w.cars.push({ id, hh: hh.id, at: where, trip: -1, scene: -1, cond: 0.6 + 0.4 * roll(w, id, R.gen, 9), bay: -1 }); hh.car = id; putCar(w, id, where); };

// ---------- bãi công ----------
const tryStrike = (w: World, o: Org): void => {
  const s = staff(w, o).filter((p) => p.id !== o.owner); if (s.length < 5) return;
  const lead = s.reduce((a, b) => (a.tr.brave + a.tr.ambition + a.tr.social > b.tr.brave + b.tr.ambition + b.tr.social ? a : b)), k = (o.anger - 40) / 90 + lead.tr.brave * 0.12;
  if (lead.tr.brave < 0.4 || roll(w, o.id, R.org, 5) > k * 0.3) return;
  o.strike = w.t; o.strikeEv = emit(w, 'strike', [lead.id, ...(o.owner >= 0 ? [o.owner] : [])], o.at, [['anger', 1 + o.anger / 30, o.angerEv], ['brave', 1 + lead.tr.brave, lead.trBy.brave ?? -1]], [], s.length, o.kind);
};
const strikeDay = (w: World, o: Org): void => {
  const s = staff(w, o), days = (w.t - o.strike) / DAY, poor = s.filter((p) => hhOf(w, p).money < 20).length / Math.max(1, s.length), lead = w.people[w.log[o.strikeEv].who[0]];
  o.cash -= 40 + 10 * s.length;
  const win = 0.05 + (o.cash < 1500 ? 0.12 : 0) + o.anger / 700 + (o.demand > 1 ? 0.12 : 0), lose = 0.02 + poor * 0.35 + days / 90;
  const u = roll(w, o.id, R.org, 6);
  if (u < win) { o.strike = -1; o.wageK = Math.min(1.15, o.wageK + 0.2); o.anger = 4; o.wageEv = emit(w, 'won', [lead.id], o.at, o.demand > 1 ? [['order', 2, o.demandEv]] : [], [o.strikeEv], days, o.kind); for (const p of s) feel(w, p, o.wageEv, 1, 26); } else if (u < win + lose) {
    o.strike = -1; o.anger = 26; const e = emit(w, 'broken', [lead.id], o.at, poor > 0.2 ? [['broke', 1 + poor * 3, -1]] : [], [o.strikeEv], days, o.kind); o.angerEv = e; for (const p of s) feel(w, p, e, -1, 16); if (living(lead) && lead.org === o.id) jobless(w, lead, 'fired', [], e);
  }
};

// ---------- cả thành phố, mỗi sáng sớm ----------
export const cityDay = (w: World): void => {
  later(w, DAY, J.city, 0);
  const E = eraOf(w), T = w.town, d = day(w.t), u = (k: number) => roll(w, -1, R.city, k);
  // thời tiết
  const s = season(w.t), wet = [0.2, 0.32, 0.26, 0.24][s], x = u(0); T.weather = x < wet * 0.16 ? 'storm' : x < wet ? (s === 3 ? 'snow' : 'rain') : 'clear'; T.weatherEv = -1;
  if (T.weather === 'storm') { T.weatherEv = emit(w, 'storm', [], -1, []); for (const pl of w.places) if (pl.cond > 0.1 && roll(w, pl.id, R.city, 1) < 0.02) { pl.cond = Math.max(0.12, pl.cond - 0.3); if (roll(w, pl.id, R.city, 2) < 0.06 && pl.occ.length) ignite(w, pl, [['storm', 4, T.weatherEv]], []); } }
  // chợ đời lên xuống
  T.market += (1 - T.market) * 0.03;
  if (u(3) < gain.cho / 90) { const up = u(4) < 0.5; T.market = up ? 1.22 : 0.78; T.marketEv = emit(w, up ? 'boom' : 'slump', [], -1, []); } else if (Math.abs(T.market - 1) < 0.02) T.market = 1;
  if (d % YEAR_DAYS === Math.floor((E.feast.day * YEAR_DAYS) / 24)) { const t = d * DAY + 17 * HOUR, spot = tagged(w, 'green')[0], e = emit(w, 'feast', [], spot, [], [], 0, '', w.t); for (const i of w.alive) { const p = w.people[i]; if (age(w, p) >= 7 && roll(w, i, R.city, 5) < 0.35 + 0.4 * p.tr.social) invite(p, { t: t + 5400 * roll(w, i, R.city, 6), end: t + 4 * HOUR, at: spot, act: 'feast', ev: e }); } at(w, t + 2.2 * HOUR, J.contest, e); }
  budget(w); disease(w, u(7)); council(w, d); homes(w); daybreak(w);
  for (const i of [...w.alive]) { const p = w.people[i]; if (living(p) && adult(w, p)) mind(w, p); }
  venues(w); sweep(w);
  if (w.cases.length > 400 && w.cases.slice(0, 200).every((c) => c.done && c.jailed < 0) && !w.incs.size) w.cases.splice(0, 200);
};
/** nết để dành của người lớn trong nhà, 0..1. Nhà kỷ luật giữ phòng thân tới hai tháng chi phí và chỉ tiêu dè phần dư; nhà vung tay thì có bao nhiêu hết bấy nhiêu. Giàu nghèo cách nhau một phần từ đây, một phần từ lương và lời của hiệu */
const thrift = (w: World, hh: Household): number => { let s = 0, n = 0; for (const i of hh.who) { const p = w.people[i]; if (adult(w, p)) { s += p.tr.duty; n++; } } return n ? s / n : 0; };
const budget = (w: World): void => {
  const E = eraOf(w), T = w.town, L = E.law;
  T.cash += w.alive.length * E.living * 0.3 - Math.max(0, T.cash - 40 * w.alive.length) * 0.05; // thuế nhà đất và trợ cấp từ trên; dư nhiều thì chi ra ngoài
  for (const hh of w.hhs) {
    if (!hh.who.length) continue;
    const n = hh.who.reduce((s, i) => s + (age(w, w.people[i]) < 14 ? 0.5 : 1), 0), bill = E.living * n, k = thrift(w, hh), comfy = (4 + 60 * k * k) * bill;
    hh.money -= bill + Math.max(0, hh.money - comfy) * (0.1 - 0.085 * k) + (hh.car >= 0 ? E.living * 0.4 : 0);
    for (const i of hh.who) { const p = w.people[i], a = age(w, p); if (a >= L.retire && p.org < 0) { hh.money += L.pension; T.cash -= L.pension * 0.5; } else if (a >= L.adult && p.org < 0) { hh.money += L.dole; T.cash -= L.dole; } }
    if (hh.car < 0 && hh.money > E.ride.price * 1.8 && w.places[hh.home].kind === 'home' && roll(w, hh.id, R.city, 8) < 0.12 && hh.who.some((i) => age(w, w.people[i]) >= E.ride.age)) { hh.money -= E.ride.price; giveCar(w, hh, tagged(w, 'tow')[0]); }
    if (hh.money >= 0) { hh.debtDays = Math.max(0, hh.debtDays - 1); if (hh.money > 200) hh.brokeEv = -1; }
    else {
      hh.debtDays++;
      const head = hh.who.map((i) => w.people[i]).filter((p) => adult(w, p))[0]; if (!head) { hh.money = 0; continue; }
      if (hh.brokeEv < 0 && hh.debtDays > 2) {
        const idle = hh.who.map((i) => w.people[i]).find((p) => p.org < 0 && p.idleEv >= 0 && w.log[p.idleEv].k !== 'come'), boozer = hh.who.map((i) => w.people[i]).find((p) => p.addict > 0.5), kids = hh.who.filter((i) => age(w, w.people[i]) < 15).length;
        const why: Why[] = []; if (idle) why.push([w.log[idle.idleEv].k === 'retire' ? 'pension' : 'jobless', 3, idle.idleEv]); if (hh.lossEv >= 0 && w.t - w.log[hh.lossEv].t < 1.5 * YEAR) why.push(['loss', 2.5, hh.lossEv]); if (boozer) why.push(['hooked', 2, boozer.trBy.duty ?? -1]); if (kids > 1) why.push(['mouths', 1 + kids * 0.3, -1]); if (T.tax > L.tax + 0.03) why.push(['tax', 1 + 5 * (T.tax - L.tax), T.taxEv]);
        hh.brokeEv = emit(w, 'broke', [head.id, ...hh.who.filter((i) => i !== head.id)].slice(0, 4), hh.home, why.length ? why : [['pay', 1.5, -1]], [], hh.money); feel(w, head, hh.brokeEv, -1, 26);
        const k = close(w, head).filter((q) => adult(w, q) && q.hh !== hh.id && hhOf(w, q).money > 500 && affOf(q, head.id) > 25).sort((a, b) => b.tr.kind - a.tr.kind)[0];
        if (k && roll(w, k.id, R.city, 9) < 0.15 + 0.7 * k.tr.kind) { const g = Math.min(300, hhOf(w, k).money * 0.3), e = emit(w, 'aid', [k.id, head.id], hh.home, [['kind', 1 + k.tr.kind, k.trBy.kind ?? -1]], [hh.brokeEv], g, 'cash'); hhOf(w, k).money -= g; hh.money += g; const r = rel(w, head, k); r.aff = Math.min(100, r.aff + 22); r.by = e; feel(w, head, e, 1, 22); }
      }
      if (hh.debtDays > 13 && hh.money < -120 && hh.leaving < -1 && w.places[hh.home].kind === 'home' && roll(w, hh.id, R.city, 10) < 0.1) {
        const e = emit(w, 'evict', hh.who.slice(0, 4), hh.home, [], [hh.brokeEv]); for (const i of hh.who) feel(w, w.people[i], e, -1, 34); hh.debtDays = 0; hh.money = 0;
        homeless(w, hh, e, true); gather(w, hh.id, e);
      }
    }
    // thất nghiệp dài thì đi nơi khác
    for (const i of hh.who) { const p = w.people[i]; if (hh.leaving < -1 && p.bound < 0 && p.org < 0 && !p.retired && adult(w, p) && age(w, p) < L.retire && w.t - p.idleFrom > 10 * DAY && !hh.who.some((j) => w.people[j].org >= 0) && !p.preg && roll(w, i, R.city, 11) < gain.di * (0.012 + 0.02 * p.tr.ambition + (hh.brokeEv >= 0 ? 0.02 : 0))) hh.leaving = p.idleEv >= 0 ? p.idleEv : hh.brokeEv; }
    // người trẻ độc thân lâu không có việc thì tự đi, dù người nhà vẫn đủ ăn. Đông dân hơn số chỗ làm thì nhiều người đi hơn
    const kid = hh.who.length > 1 && hh.leaving < -1 ? hh.who.map((i) => w.people[i]).find((p) => p.at === hh.home && p.bound < 0 && p.org < 0 && p.spouse < 0 && p.lover < 0 && !p.preg && adult(w, p) && age(w, p) < 40 && w.t - p.idleFrom > 10 * DAY && !p.kids.some((k) => w.people[k].hh === hh.id) && roll(w, p.id, R.city, 12) < gain.di * (0.01 + 0.02 * p.tr.ambition)) : undefined;
    if (kid) { const h = newHouse(w, hh.home, 0); join(w, kid, h); h.leaving = Math.max(-1, kid.idleEv); }
  }
};
const disease = (w: World, u: number): void => {
  const E = eraOf(w), T = w.town; let sick = 0, last = -1; for (const i of w.alive) { const s = w.people[i].sick; if (s && !E.ills[s.ill].own) { sick++; if (s.ev > last) last = s.ev; } }
  const share = sick / w.alive.length;
  E.ills.forEach((d, i) => { if (roll(w, -2, R.ill, i) < (d.perYear / YEAR_DAYS) * (d.season < 0 || d.season === season(w.t) ? 1 : 0.15)) { const p = w.people[w.alive[Math.floor(roll(w, -3, R.ill, i) * w.alive.length)]]; if (!p.sick && !p.immune.includes(i)) infect(w, p, i, -1, emit(w, 'plague', [p.id], p.at, [], [], 0, d.id)); } });
  if (T.outbreak < 0 && share > 0.045 && sick > 8) {
    T.outbreak = w.t; T.outbreakEv = emit(w, 'outbreak', last >= 0 ? [w.log[last].who[0]] : [], -1, [], [last], sick, E.ills[w.people[w.log[last].who[0]].sick?.ill ?? 0].id);
    const m = T.mayor >= 0 ? w.people[T.mayor] : null;
    if (m ? m.tr.duty + m.tr.kind > 0.85 : u < 0.5) { const e = emit(w, 'shut', m ? [m.id] : [], -1, m ? [['duty', 1 + m.tr.duty, m.trBy.duty ?? -1]] : [], [T.outbreakEv]); for (const t of ['booze', 'teach', 'pray', 'food'] as const) for (const i of tagged(w, t)) { w.places[i].shut = w.t + 9 * DAY; w.places[i].shutEv = e; } T.curfew = w.t + 9 * DAY; T.curfewEv = e; }
  } else if (T.outbreak >= 0 && share < 0.012) { emit(w, 'reopen', [], -1, [], [T.curfew > w.t ? T.curfewEv : T.outbreakEv], (w.t - T.outbreak) / DAY); T.outbreak = -1; for (const pl of w.places) if (pl.shut > w.t) pl.shut = w.t; T.curfew = 0; }
  // miễn dịch với bệnh theo mùa chỉ giữ được một năm
  if (day(w.t) % YEAR_DAYS === 0) for (const i of w.alive) w.people[i].immune = w.people[i].immune.filter((k) => E.ills[k].immune);
};
const council = (w: World, d: number): void => {
  const T = w.town, E = eraOf(w);
  // cái chết vì cứu hộ tới trễ làm dân giận; đủ giận và đủ tiền thì thêm một đội
  for (let i = w.log.length - 1; i >= 0 && w.log[i].t > w.t - DAY; i--) { const e = w.log[i]; if ((e.k === 'die' && (e.n === 'late' || e.n === 'fire')) || e.k === 'ruin') { T.anger += e.k === 'die' ? 22 : 10; T.angerEv = e.id; } }
  T.anger = Math.max(0, T.anger - 0.7);
  if (T.anger > 42 && T.cash > 4000 && T.angerEv >= 0) { const ev = w.log[T.angerEv], h = ev.n === 'late' ? 'med' : 'fire', r = E.rescue[h], mine = w.units.filter((x) => x.help === h).length; if (mine < 2 + Math.ceil(w.alive.length / r.per)) { const base = tagged(w, r.tag)[0]; T.cash -= 1500; T.anger = 0; addUnit(w, h, base); const o = w.orgs[w.places[base].org], def = venue(w, o.kind).posts.find((x) => x.role === r.role)!, e = emit(w, 'unit', T.mayor >= 0 ? [T.mayor] : [], base, [], [T.angerEv], mine + 1, h); for (const sh of def.shifts) o.posts.push({ role: def.role, wage: def.wage, shift: sh, off: o.posts.length % 6, who: -1, ev: e, since: w.t }); } }
  if (d % YEAR_DAYS === 1) fiscal(w);
  if (d % (4 * YEAR_DAYS) === Math.floor((40 * YEAR_DAYS) / 24) || T.mayor < 0) {
    const pool = w.alive.map((i) => w.people[i]).filter((p) => age(w, p) > 30 && age(w, p) < 72 && p.tr.ambition > 0.5 && p.act !== 'jail'); if (!pool.length) return;
    const score = (p: Person) => { let s = p.tr.ambition * 20 + p.tr.social * 20 + p.edu * 15; for (const [, r] of p.rel) s += r.aff > 20 ? 1.4 : r.aff < -20 ? -2 : 0; return p.id === T.mayor ? s + 14 - T.anger : s; };
    const m = pool.reduce((a, b) => (score(a) + 8 * roll(w, a.id, R.mayor) > score(b) + 8 * roll(w, b.id, R.mayor) ? a : b));
    if (m.id !== T.mayor) { const old = T.mayor; T.mayor = m.id; T.mayorEv = emit(w, 'mayor', old >= 0 ? [m.id, old] : [m.id], tagged(w, 'hall')[0], T.anger > 12 && T.angerEv >= 0 ? [['anger', 2, T.angerEv]] : [['ambition', 1 + m.tr.ambition, m.trBy.ambition ?? -1]]); feel(w, m, T.mayorEv, 1, 40); }
  }
};
/** Mỗi năm họp thu chi một lần: đang nợ mà năm qua còn hụt thì tăng thuế, hết nợ và có dư thì trả dần về mức cũ */
const fiscal = (w: World): void => {
  const T = w.town, base = eraOf(w).law.tax, flow = T.cash - T.was, up = T.cash < 0 && flow < 0; T.was = T.cash;
  const to = up ? Math.min(base + 0.15, T.tax + 0.02) : T.cash > 0 && flow > 0 ? Math.max(base, T.tax - 0.02) : T.tax; if (Math.abs(to - T.tax) < 0.001) return;
  T.tax = to; T.taxEv = emit(w, 'tax', T.mayor >= 0 ? [T.mayor] : [], tagged(w, 'hall')[0], [[up ? 'debt' : 'surplus', 2, -1]], up ? [] : [T.taxEv], to * 100, up ? 'up' : 'down');
};
export const addUnit = (w: World, help: World['units'][number]['help'], base: number): void => { w.units.push({ id: w.units.length, help, base, crew: [], state: 'idle', inc: -1, trip: -1, load: [], car: -1 }); };
/** nơi mua bán thiếu so với số dân thì có người mở mới ở mặt bằng trống */
const venues = (w: World): void => {
  const lots = w.byTag.empty ?? []; if (!lots.length || roll(w, -4, R.org) > 0.12 * gain.viec) return;
  const idle = w.alive.map((i) => w.people[i]).filter((p) => adult(w, p) && p.org < 0 && !p.retired).length;
  for (const v of eraOf(w).venues) {
    if (v.income !== 'retail' && v.income !== 'export') continue;
    const want = v.income === 'export' ? (idle > w.alive.length * 0.06 ? 99 : 0) : Math.max(v.min, Math.round(w.alive.length / v.per)), have = tagged(w, v.tag).filter((i) => w.places[i].kind === v.kind).length;
    if (have >= want) continue;
    const rich = w.alive.map((i) => w.people[i]).filter((p) => adult(w, p) && age(w, p) < 60 && p.tr.ambition > 0.45 && hhOf(w, p).money > 450 && !w.orgs.some((o) => !o.dead && o.owner === p.id)).sort((a, b) => b.tr.ambition - a.tr.ambition)[0];
    if (!rich) return;
    const at = lots.find((i) => w.places[i].cond > 0.3 && w.places[i].site === v.site); if (at === undefined) continue; lots.splice(lots.indexOf(at), 1);
    const pl = w.places[at]; hhOf(w, rich).money -= 300; pl.kind = v.kind; pl.closed = false; pl.cond = 1; pl.name = signFor(w.era, v.kind, Math.floor(roll(w, at, R.name) * 1e6), w.seed, new Set(w.places.filter((x) => !x.closed && x.id !== at).map((x) => x.name))) ?? v.name; (w.byTag[v.tag] ??= []).push(at);
    const boom = w.town.market > 1.04 ? w.town.marketEv : -1; const e = emit(w, 'open', [rich.id], at, [['ambition', 1 + rich.tr.ambition, rich.trBy.ambition ?? -1], ['boom', boom >= 0 ? 1.5 : 1, boom]], [rich.idleEv], 0, v.kind);
    foundOrg(w, at, v.kind, rich.id, e, 500); return;
  }
};
export const foundOrg = (w: World, at: number, kind: string, owner: number, ev: number, cash: number): Org => {
  const v = venue(w, kind), o: Org = { id: w.orgs.length, at, kind, cash, owner, posts: [], wageK: 1, wageEv: -1, bad: 0, strike: -1, strikeEv: -1, ev, dead: false, anger: 0, angerEv: -1, today: 0, demand: 1, demandEv: -1 };
  for (const d of v.posts) { const n = d.n + (d.per100 ? Math.round((Math.min(w.alive.length, v.per) / 100) * d.per100) : 0); for (let i = 0; i < n; i++) o.posts.push({ role: d.role, wage: d.wage, shift: d.shifts[i % d.shifts.length], off: v.rest ? 5 : (o.posts.length * 5) % 6, who: -1, ev, since: w.t - 2 * DAY }); }
  if (owner >= 0 && w.people[owner].org < 0 && o.posts.length) { const p = w.people[owner]; o.posts[0].who = owner; p.org = o.id; p.post = 0; p.jobEv = ev; p.idleEv = -1; }
  w.orgs.push(o); w.places[at].org = o.id; later(w, 3 * HOUR + (o.id * 97) % 3600, J.org, o.id);
  return o;
};
