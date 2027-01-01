// Nhịp của thành phố: mỗi ngày tính tiền nhà, tiền ăn, trợ cấp; mỗi mùa đo, học, bầu bán, phát minh, xây; mỗi năm định giá đất, chốt sổ.
import type { Field, Phase } from '../../schema.ts';
import type { Household, Why, World } from '../core/types.ts';
import { DAY, YEAR, YEAR_DAYS } from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { homeless, join, newHouse } from '../core/home.ts';
import { giveCar, jobless } from '../core/money.ts';
import { desks } from '../core/seat.ts';
import { gather } from '../core/warm.ts';
import { adult, affOf, age, close, day, emit, eraOf, feel, gain, hhOf, R, rel, roll, tagged, venue } from '../core/world.ts';
import { INVENTIONS, PROBLEMS } from '../content/index.ts';
import { VENUES } from '../content/pieces.ts';
import { LABELS } from '../../schema.ts';
import { newest, PIECE } from './era.ts';
import { gatherings, giveDaily, put } from './effect.ts';
import { aidOf, baseline, isIn, measure, sev } from './gauge.ts';
import { inventTick } from './invent.ts';
import { appraise, breakGround, buyHome, market, openVenue, rentOf, seekSpace, setPhase, settleSites, vacantSpace, wearScan } from './land.ts';
import { learnTick, upkeepDay } from './learn.ts';
import { politicsTick, taxYear } from './politics.ts';
import { bump, ext, has, lv, relever } from './state.ts';

const KEEP = new Set(PROBLEMS.flatMap((p) => p.from.concat(...p.notice.map((n) => (n.by === 'event' ? n.k : [])))).concat(['born', 'die', 'come', 'back', 'leave', 'reach', 'nounit', 'theft', 'brawl', 'murder', 'crash', 'fire', 'spread', 'maimed', 'strike', 'wrong', 'rally', 'invent', 'outbreak', 'ruin', 'bust', 'improve', 'scandal', 'recall']));
/** đọc phần sổ mới viết thêm từ hôm qua */
const read = (w: World): void => { const c = w.civ; for (; c.cur < w.log.length; c.cur++) { const e = w.log[c.cur]; if (KEEP.has(e.k)) (c.recent[e.k] ??= []).push(e.id); } };
const forgetOld = (w: World): void => { for (const k in w.civ.recent) { const a = w.civ.recent[k], from = w.t - 3 * YEAR; let i = 0; while (i < a.length - 1 && w.log[a[i]].t < from) i++; if (i) a.splice(0, i); } };

/** ăn, ở, trợ cấp, lương hưu, túng thiếu. Tiền nhà đi từ người thuê sang chủ nhà thật */
const households = (w: World): void => {
  const E = eraOf(w), T = w.town, L = E.law, c = w.civ, shops = [...tagged(w, 'shop'), ...tagged(w, 'food')].map((i) => w.orgs[w.places[i].org]).filter((o) => o && !o.dead); let local = 0; const lt = lv(w, 'landtax');
  for (const hh of w.hhs) {
    if (!hh.who.length) continue;
    const kid = 0.5 * lv(w, 'childcost'), n = hh.who.reduce((s, i) => s + (age(w, w.people[i]) < 14 ? kid : 1), 0), bill = E.living * n * lv(w, 'living', -1, -1, hh.id) / lv(w, 'living'), comfy = 45 * bill + 60, over = Math.max(0, hh.money - comfy) * 0.06, car = hh.car >= 0 ? E.living * 0.35 : 0;
    hh.money -= bill + over + car; local += bill * 0.34 + over * 0.45; ext(w, -(bill * 0.66 + over * 0.55 + car)); hh.inc *= 0.9; hh.med *= 11 / 12; hh.levy *= 11 / 12;
    const pl = w.places[hh.home]; if (pl.kind === 'home' && hh.money > -200) { const mine = pl.own >= 0 && w.people[pl.own].hh === hh.id, r = rentOf(w, pl), tax = 0.55 * lt * (pl.val / 100); if (!mine) { const aid = r * aidOf(w, hh); hh.money -= r - aid; if (aid > 0) { T.cash -= aid; c.bud.out.schemes += aid; } if (pl.own >= 0) { const o = hhOf(w, w.people[pl.own]); o.money += r - tax; } else if (pl.own === -1) { T.cash += r - tax; c.bud.in.fees += r - tax; } else ext(w, -r + tax); } else { hh.money -= tax; hh.levy += tax / 12; } T.cash += tax; c.bud.in.landtax += tax; }
    for (const i of hh.who) { const p = w.people[i], a = age(w, p); if (a >= L.retire && p.org < 0) { const x = L.pension * (T.cash < 0 ? 0.6 : 1); hh.money += x; hh.inc += x * 0.1; T.cash -= x; c.bud.out.pension += x; } else if (a >= L.adult && p.org < 0) { const x = L.dole * (T.cash < 0 ? 0.6 : 1); hh.money += x; hh.inc += x * 0.1; T.cash -= x; c.bud.out.dole += x; } }
    if (hh.car < 0 && hh.money > E.ride.price * 1.9 && pl.kind === 'home' && roll(w, hh.id, R.city, 8) < 0.2 * E.ride.own && hh.who.some((i) => age(w, w.people[i]) >= E.ride.age)) { hh.money -= E.ride.price; ext(w, -E.ride.price); giveCar(w, hh, tagged(w, 'tow')[0]); } else if (hh.car >= 0) { const k = w.cars[hh.car]; if (k.at >= 0 && k.trip < 0 && k.scene < 0 && roll(w, hh.id, R.city, 12) < (hh.money < -40 ? 0.05 : 0.0035)) { const at = w.places[k.at].car; at.splice(at.indexOf(k.id), 1); k.at = -1; k.cond = 0; hh.car = -1; if (hh.money < -40) { hh.money += 60; ext(w, 60); } bump(w, 'xe bỏ'); } }
    if (hh.money >= 0) { hh.debtDays = Math.max(0, hh.debtDays - 1); if (hh.money > 200) hh.brokeEv = -1; } else inDebt(w, hh);
    for (const i of hh.who) { const p = w.people[i]; if (hh.leaving < -1 && p.bound < 0 && p.org < 0 && !p.retired && adult(w, p) && age(w, p) < L.retire && w.t - p.idleFrom > 10 * DAY && !hh.who.some((j) => w.people[j].org >= 0) && !p.preg && roll(w, i, R.city, 11) < gain.di * (0.012 + 0.02 * p.tr.ambition + (hh.brokeEv >= 0 ? 0.02 : 0))) hh.leaving = p.idleEv >= 0 ? p.idleEv : hh.brokeEv; }
    // người trẻ độc thân lâu không có việc thì tự đi, dù người nhà vẫn đủ ăn
    const lone = hh.who.length > 1 && hh.leaving < -1 ? hh.who.map((i) => w.people[i]).find((p) => p.at === hh.home && p.bound < 0 && p.org < 0 && p.spouse < 0 && p.lover < 0 && !p.preg && adult(w, p) && age(w, p) < 40 && w.t - p.idleFrom > 10 * DAY && !p.kids.some((k) => w.people[k].hh === hh.id) && roll(w, p.id, R.city, 13) < gain.di * (0.01 + 0.02 * p.tr.ambition)) : undefined;
    if (lone) { const h = newHouse(w, hh.home, 0); join(w, lone, h); h.leaving = Math.max(-1, lone.idleEv); }
  }
  const rich = T.cash - 18 * (c.n.spend ?? 100); if (rich > 0) { const x = rich * 0.05; T.cash -= x; ext(w, -x); c.bud.out.outside += x; } // dư thì cống nạp, trả nợ, mua hàng xa
  if (shops.length) for (const o of shops) o.cash += (local / shops.length) * 0.5; ext(w, -local * (shops.length ? 0.5 : 1));
};
const inDebt = (w: World, hh: Household): void => {
  hh.debtDays++; const head = hh.who.map((i) => w.people[i]).filter((p) => adult(w, p))[0]; if (!head) { ext(w, -hh.money); hh.money = 0; return; }
  if (hh.brokeEv < 0 && hh.debtDays > 2) {
    const A = hh.who.map((i) => w.people[i]), idle = A.find((p) => p.org < 0 && p.idleEv >= 0 && w.log[p.idleEv].k !== 'come'), boozer = A.find((p) => p.addict > 0.5), kids = A.filter((p) => age(w, p) < 15).length, why: Why[] = [];
    if (idle) why.push([w.log[idle.idleEv].k === 'retire' ? 'pension' : 'jobless', 3, idle.idleEv]); if (hh.lossEv >= 0 && w.t - w.log[hh.lossEv].t < 1.5 * YEAR) why.push(['loss', 2.5, hh.lossEv]); if (hh.burden > 0.4) why.push(['rent', 1 + hh.burden * 2, w.log.length > 1 ? w.civ.issues.find((i) => i.prob === 'high-rent' && i.level === 'city' && i.state !== 'closed')?.ev ?? -1 : -1]); if (w.civ.dearth > 0.05) why.push(['dearth', 1 + 3 * w.civ.dearth, w.civ.dearthEv]); if (boozer) why.push(['hooked', 2, boozer.trBy.duty ?? -1]); if (kids > 1) why.push(['mouths', 1 + kids * 0.3, -1]);
    hh.brokeEv = emit(w, 'broke', [head.id, ...hh.who.filter((i) => i !== head.id)].slice(0, 4), hh.home, why.length ? why.sort((a, b) => b[1] - a[1]) : [['pay', 1.5, -1]], [], hh.money); feel(w, head, hh.brokeEv, -1, 26);
    const k = close(w, head).filter((q) => adult(w, q) && q.hh !== hh.id && hhOf(w, q).money > 500 && affOf(q, head.id) > 25).sort((a, b) => b.tr.kind - a.tr.kind)[0];
    if (k && roll(w, k.id, R.city, 9) < 0.15 + 0.7 * k.tr.kind) { const g = Math.min(300, hhOf(w, k).money * 0.3), e = emit(w, 'aid', [k.id, head.id], hh.home, [['kind', 1 + k.tr.kind, k.trBy.kind ?? -1]], [hh.brokeEv], g, 'cash'); hhOf(w, k).money -= g; hh.money += g; const r = rel(w, head, k); r.aff = Math.min(100, r.aff + 22); r.by = e; feel(w, head, e, 1, 22); }
  }
  if (hh.debtDays > 13 && hh.money < -120 && hh.leaving < -1 && w.places[hh.home].kind === 'home' && !(w.places[hh.home].own >= 0 && w.people[w.places[hh.home].own].hh === hh.id) && roll(w, hh.id, R.city, 10) < 0.1) { const e = emit(w, 'evict', hh.who.slice(0, 4), hh.home, [], [hh.brokeEv]); for (const i of hh.who) feel(w, w.people[i], e, -1, 34); hh.debtDays = 0; ext(w, -hh.money); hh.money = 0; homeless(w, hh, e, true); gather(w, hh.id, e); } else if (hh.money < -260) { ext(w, -260 - hh.money); hh.money = -260; }
};

/** Đứng trên một chân. Dòng nghề nào chiếm phần lớn chỗ làm hàng bán đi thì cả phố sống nhờ nó. Lâu không ai nghĩ ra gì mới thì nơi khác học được, làm rẻ hơn, và đơn hàng đi mất trong một mùa. Hai điều ấy đều do thành phố tự để xảy ra. Có món mới thì khách quay lại dần */
const basket = (w: World, ex: World['orgs'], jobs: number): void => {
  const c = w.civ, by = new Map<string, number>(); for (const o of ex) { const l = PIECE[o.kind]?.line ?? o.kind; by.set(l, (by.get(l) ?? 0) + o.posts.length); } const top = [...by].sort((a, b) => b[1] - a[1])[0]; if (!top || jobs < 60) return;
  const fresh = Math.max(c.recent.invent?.at(-1) ?? 0, c.recent.improve?.at(-1) ?? 0), stale = (w.t - (w.log[fresh]?.t ?? 0)) / YEAR, conc = top[1] / jobs; c.n.stale = stale; c.n.conc = conc;
  if ((c.n.owed ?? 0) > 0.01 && fresh > (c.recent.bust?.at(-1) ?? 0) && fresh !== c.n.paid) { const x = c.n.owed * 0.22; c.reach0 *= 1 + x; c.n.owed -= x; c.n.paid = fresh; bump(w, 'khách quay lại'); }
  if (c.idx < 0.6 || (c.n.owed ?? 0) > 0.25 || roll(w, -9, R.org, 300) > 0.09 * clamp((conc - 0.5) / 0.3, 0, 1) * clamp((stale - 4) / 10, 0, 1)) return;
  const L = ex.filter((o) => (PIECE[o.kind]?.line ?? o.kind) === top[0]).sort((a, b) => b.posts.length - a.posts.length), lead = L[0], cut = 0.45 + 0.25 * roll(w, -9, R.org, 301), e = emit(w, 'bust', lead.owner >= 0 ? [lead.owner] : [], lead.at, [['onebasket', 1 + 3 * conc, lead.ev], ['stale', 1 + stale / 10, fresh || -1]], [lead.ev], Math.round(100 * conc), top[0]);
  c.reach0 *= 1 - cut; c.reach *= 1 - cut; c.n.owed = cut / (1 - cut); for (const o of L) { o.demand = 0.5; o.demandEv = e; } bump(w, 'mất nghề chính');
};
/** ai mở chỗ làm ăn mới, thành phố dựng thêm chỗ công, chỗ cũ thêm người. Lõi: người thấy có lời thì làm */
const enterprise = (w: World): void => {
  const c = w.civ, N = w.alive.length, ex = w.orgs.filter((o) => !o.dead && venue(w, o.kind).income === 'export'), jobs = ex.reduce((s, o) => s + o.posts.length, 0);
  // bên ngoài mua được bao nhiêu: lớn dần theo tay nghề, đường sá và tiếng tăm của thành phố
  const G = Math.sqrt(clamp(lv(w, 'yield'), 0.5, 9)) * Math.sqrt(Math.sqrt(clamp(lv(w, 'come'), 0.5, 3))), cap = (0.42 * c.cap); if (!c.reach0) { const idle = w.alive.filter((i) => isIn(w.people[i], 'jobless')).length; c.reach = jobs + 0.8 * idle; c.reach0 = c.reach / G; } c.reach0 *= 1.001; c.reach += (Math.min(cap, c.reach0 * G * (0.92 + 0.08 * w.town.market)) - c.reach) * 0.035; c.pull = clamp((c.reach / Math.max(1, jobs)) * (w.town.market > 0 ? 1 : 1), 0.6, 1.22);
  c.Y += (Math.max(c.Y, lv(w, 'yield')) - c.Y) * 0.012; // nơi khác cũng học theo, lợi thế mòn dần
  basket(w, ex, jobs);
  const pending = c.sites.filter((s) => s.kind !== 'home' && s.op === 'build').length, u = (k: number) => roll(w, -8, R.org, 260 + k), rich = (need: number) => w.alive.map((i) => w.people[i]).filter((p) => adult(w, p) && age(w, p) < 62 && p.tr.ambition > 0.4 && hhOf(w, p).money > need && !w.orgs.some((o) => !o.dead && o.owner === p.id)).sort((a, b) => b.tr.ambition * 400 + hhOf(w, b).money * 0.3 - a.tr.ambition * 400 - hhOf(w, a).money * 0.3)[Math.floor(u(1) * 3)];
  const open = (line: string, why: Why[], by: number[]): boolean => {
    const v = newest(w, line); if (!v || pending > 4) return false; const p = rich(260), empty = vacantSpace(w, v.def.site); if (!p && !has(w, 'rail')) { bump(w, 'thiếu người mở tiệm'); return false; }
    if (p) why.unshift(['ambition', 1 + p.tr.ambition, p.trBy.ambition ?? -1]);
    if (empty.length) { const at = empty[Math.floor(u(2) * empty.length)]; w.places[at].name = 'mặt bằng trống'; const e = emit(w, 'open', p ? [p.id] : [], at, why, by, 0, v.def.kind); openVenue(w, w.places[at], v.def.kind, p ? p.id : -1, e); return true; }
    const q = seekSpace(w, v.def.site, -1, 0, (k) => u(30 + k)); if (!q) { bump(w, 'hết đất mở tiệm'); return false; } const city = q.step?.op === 'open', e = emit(w, 'site', p ? [p.id] : [], -1, why, by, 0, q.step?.op === 'convert' ? 'convert' : 'build');
    return !!breakGround(w, { ...q, kind: v.def.kind, client: city ? -1 : p && hhOf(w, p).money > q.cost * 0.9 ? p.hh : -2, ev: e, ...(p && !city ? { own: p.id } : {}) });
  };
  if (jobs < c.reach * 0.97 && N < c.cap * 0.98 && w.civ.sites.filter((s) => s.op === 'build' && s.kind !== 'home').length < 3) {
    const grow = ex.filter((o) => o.cash > 900 && o.posts.length < 1.6 * desks(w.places[o.at]) && o.bad === 0 && o.strike < 0).sort((a, b) => b.cash - a.cash)[0];
    if (grow && u(4) < 0.6) { const d = venue(w, grow.kind).posts[0], k = Math.max(1, Math.min(Math.round(c.reach - jobs), Math.ceil(grow.posts.length * 0.14))); const ev = grow.demandEv >= 0 && grow.demand > 1 ? grow.demandEv : c.recent.invent?.at(-1) ?? grow.ev; for (let i = 0; i < k; i++) grow.posts.push({ role: d.role, wage: d.wage, shift: d.shifts[i % d.shifts.length], off: 5, who: -1, ev, since: w.t }); grow.cash -= 60 * k; ext(w, -60 * k); bump(w, 'chỗ làm thêm', k); }
    else { const lines = [...new Set(VENUES.filter((v) => v.def.income === 'export').map((v) => v.line))].filter((l) => newest(w, l)); open(lines[Math.floor(u(5) * lines.length)], [['boom', w.town.market > 1.04 ? 1.5 : 1, w.town.market > 1.04 ? w.town.marketEv : -1]], [c.recent.invent?.at(-1) ?? -1]); }
  }
  if (jobs > c.reach * 1.12) { const o = ex.filter((x) => x.cash < 500 && x.posts.length > 6).sort((a, b) => a.cash - b.cash)[0]; if (o) { const i = o.posts.findIndex((x) => x.who < 0); if (i >= 0) { o.posts.splice(i, 1); for (const q of o.posts) if (q.who >= 0) w.people[q.who].post = o.posts.indexOf(q); } } }
  // buôn bán và việc công theo số dân
  for (const line of ['shop', 'food', 'booze', 'build']) { const v = newest(w, line)!, have = w.orgs.filter((o) => !o.dead && venue(w, o.kind).tag === v.def.tag).length + c.sites.filter((s) => s.op === 'build' && s.kind !== 'home' && venue(w, s.kind)?.tag === v.def.tag).length, per = line === 'build' ? 420 : v.def.per; if (have < Math.max(1, N / per - 0.35) && u(line.length + 6) < 0.6) open(line, [], [c.recent.come?.at(-1) ?? c.recent.born?.at(-1) ?? -1]); }
  for (const line of ['heal', 'law', 'fire', 'tow', 'teach', 'green', 'park', 'pray', 'grave', 'hall', 'gate']) { const v = newest(w, line)!, have = (w.byTag[v.def.tag] ?? []).length + c.sites.filter((s) => s.kind !== 'home' && VENUES.find((q) => q.def.kind === s.kind)?.line === line).length, per = v.def.per * (line === 'teach' || line === 'heal' ? 1.7 : 1.4); if (have < Math.max(1, Math.floor(N / per)) && w.town.cash > 1600 && u(line.length + 20) < 0.35) { const e = emit(w, 'site', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, [['crowd', 2, -1]], [c.recent.come?.at(-1) ?? c.recent.born?.at(-1) ?? -1], 0, 'build'); put(w, v.def.tag, 'c', e); } }
  // thợ xây theo việc: công trình xếp hàng thì tuyển thêm, hết việc thì bỏ bớt chỗ trống rồi cho nghỉ dần
  const gangs = w.orgs.filter((o) => !o.dead && venue(w, o.kind).income === 'build'), queue = c.sites.reduce((s, x) => s + x.need - x.done, 0) / lv(w, 'buildv') / 60; for (const o of gangs) {
    const d = venue(w, o.kind).posts[0], want = clamp(Math.round(queue / gangs.length), 5, 26), n = o.posts.length; if (want > n + 1 && o.cash > 100) { for (let i = 0; i < Math.min(4, want - n); i++) o.posts.push({ role: d.role, wage: d.wage, shift: d.shifts[0], off: 5, who: -1, ev: c.sites.at(-1)?.ev ?? o.ev, since: w.t }); }
    else if (want < n - 2) { const i = o.posts.findLastIndex((x) => x.who < 0); if (i >= 0) { o.posts.splice(i, 1); for (let k = 0; k < o.posts.length; k++) if (o.posts[k].who >= 0) w.people[o.posts[k].who].post = k; } else if (o.cash < 400) { const p = o.posts.filter((x) => x.who >= 0 && x.who !== o.owner).map((x) => w.people[x.who]).sort((a, b) => a.exp - b.exp)[0]; if (p) jobless(w, p, 'laid', [['nowork', 2, -1]], o.ev); } }
  }
  for (const o of w.orgs) { // chỗ công và tiệm thêm người theo số dân
    if (o.dead) continue; const v = venue(w, o.kind); if (v.income === 'export' || v.income === 'none' || v.income === 'build' || roll(w, o.id, R.org, 290) > 0.3) continue; const same = Math.max(1, (w.byTag[v.tag] ?? []).length), n = Math.min(N / same, v.per * 1.6);
    for (const d of v.posts) if (d.per100) { const want = d.n + Math.round((n / 100) * d.per100), now = o.posts.filter((x) => x.role === d.role).length; if (now < want && (v.income === 'public' ? w.town.cash > 1200 : o.cash > 200)) o.posts.push({ role: d.role, wage: d.wage, shift: d.shifts[now % d.shifts.length], off: v.rest ? 5 : (o.posts.length * 5) % 6, who: -1, ev: c.recent.come?.at(-1) ?? o.ev, since: w.t }); }
  }
};
/** nhãn thời kỳ: suy ra từ thứ người ta đang dùng thật, mỗi lĩnh vực một bậc */
export const FIELDS: Field[] = ['power', 'move', 'craft', 'food', 'health', 'home', 'word', 'rule'];
export const labelOf = (w: World, quiet = false): void => {
  const c = w.civ; c.fields = FIELDS.map((f) => { let lvl = 0; for (let ph = 0 as Phase; ph <= 4; ph++) { const A = INVENTIONS.filter((x) => x.field === f && x.phase === ph && x.from.length); if (!A.length) continue; const s = A.reduce((t, x) => t + (c.tech[x.id]?.share ?? 0), 0) / A.length; if (s >= 0.3) lvl = Math.max(lvl, ph - 1 + Math.min(1, s * 1.7)); } return Math.max(0, lvl); });
  c.idx = c.fields.reduce((a, b) => a + b, 0) / FIELDS.length; let k = 0; LABELS.forEach((l, i) => { if (c.idx >= l.from - (i <= c.label ? 0.25 : 0)) k = i; }); if (k !== c.label) { const up = k > c.label; c.label = k; if (!quiet) { emit(w, up ? 'era' : 'label', [], -1, [], [c.recent.invent?.at(-1) ?? -1], Math.round(100 * c.idx), LABELS[k].name); setPhase(w, k as Phase, w.log.length - 1); bump(w, 'đổi nhãn'); } }
};
/** tiền nuôi các chính sách không bay đi: phần lớn là công của người làm việc vặt cho thành phố, ưu tiên người thất nghiệp rồi tới người nghèo */
const hire = (w: World): void => {
  const c = w.civ, wage = 16 * (0.45 + 0.55 * c.P); if (c.pot < wage) return; const A = w.alive.map((i) => w.people[i]).filter((p) => isIn(p, 'jobless') || (isIn(p, 'poor') && p.org >= 0)); if (!A.length) return;
  const n = Math.min(Math.floor(c.pot / wage), A.length), from = Math.floor(roll(w, -10, R.city, 310) * A.length); for (let k = 0; k < n; k++) { const h = hhOf(w, A[(from + k) % A.length]); h.money += wage; h.inc += wage * 0.1; c.pot -= wage; } bump(w, 'công vặt', n);
};
const prices = (w: World): void => {
  const c = w.civ, u = roll(w, -9, R.city, 300), farm = lv(w, 'goods'); c.dearth *= 0.72; if (c.dearth < 0.02) c.dearth = 0;
  if (Math.floor((day(w.t) % YEAR_DAYS) / (YEAR_DAYS / 4)) === 2 && u < 0.11 * clamp(1.15 - c.idx * 0.28, 0.2, 1)) { c.dearth = 0.18 + 0.4 * roll(w, -9, R.city, 301); c.dearthEv = emit(w, 'dearth', [], -1, []); if ((w.byTag.store ?? []).length) { c.dearth *= 0.45; } }
  const raw = clamp(farm, 0.22, 2) * (1 + c.dearth); c.P += (raw - c.P) * 0.5; c.Pold += (c.P - c.Pold) * 0.05;
};
const yearEnd = (w: World): void => {
  const c = w.civ, y = Math.round(w.t / YEAR), b = c.bud, sum = (o: Record<string, number>) => Object.values(o).reduce((a, x) => a + x, 0); b.years.push({ y, in: sum(b.in), out: sum(b.out), cash: w.town.cash }); for (const k in b.in) b.in[k as 'fees'] = 0; for (const k in b.out) b.out[k as 'dole'] = 0; appraise(w); taxYear(w); for (const o of w.orgs) { o.quits *= 0.5; o.hurts = 0; }
  const S: Record<string, number> = {}; for (const p of PROBLEMS) if (p.levels.includes('city')) S[p.id] = Math.round(1000 * sev(p, c.g.c?.[p.gauge])) / 1000; const H = new Set<number>(); let flats = 0, tiers = 0; for (const i of w.byTag.home) { const pl = w.places[i]; if (pl.closed) continue; flats++; if (!H.has(pl.b)) { H.add(pl.b); tiers += w.map.art.buildings[pl.b].floors; } } const homes = H.size;
  c.hist.push({ t: w.t, y, pop: w.alive.length, ids: w.people.length, homes, flats, tier: tiers / Math.max(1, homes), orgs: w.orgs.filter((o) => !o.dead).length, cars: w.cars.filter((x) => x.cond > 0).length, tech: Object.keys(c.tech).length, idx: c.idx, cash: w.town.cash, tax: w.town.tax, rent: c.rentK, P: c.P, appr: c.appr, heat: c.heat, reach: c.reach, jam: c.n.jam, grudge: c.g.c?.grudge ?? 0, laws: Object.keys(c.laws).length, ...Object.fromEntries(Object.entries(S).map(([k, v]) => [`s:${k}`, v])) });
};
/** thành phố chạm trần: nhà không xây thêm được nên tiền nhà lên, người mới không vào được. Không có gì bị xoá, chỉ thôi lớn */
export const civDay = (w: World): void => {
  const c = w.civ, d = day(w.t); read(w); const cash0 = w.town.cash; households(w); giveDaily(w); upkeepDay(w); hire(w); gatherings(w); settleSites(w); wearScan(w); c.road.cnt.forEach((x, i) => { c.road.cnt[i] = x * 0.8; });
  c.n.spendA = (c.n.spendA ?? 0) + Math.max(0, cash0 - w.town.cash); if (d % (YEAR_DAYS / 4) !== 0) return;
  const S = c.bud.out, yd = Math.max(1, d % YEAR_DAYS || YEAR_DAYS); c.n.spend = Math.max(40, (S.wages + S.dole + S.pension + S.schemes) / yd); forgetOld(w); prices(w); c.n.crowd = clamp((1 - w.alive.length / c.cap) / 0.06, 0, 1); /* sát trần thì thôi muốn thêm con: phanh cứng duy nhất của dân số */ relever(w); measure(w); baseline(w); for (const p of PROBLEMS) if (p.levels.includes('city')) c.n[`sev ${p.id}`] = sev(p, c.g.c?.[p.gauge]);
  market(w); enterprise(w); politicsTick(w); learnTick(w); inventTick(w); labelOf(w); for (const h of w.hhs) if (h.who.length && h.money > 500) buyHome(w, h); if (d % YEAR_DAYS === 0) yearEnd(w); relever(w);
};
