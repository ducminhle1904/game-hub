// Hộ và nhà: dọn về ở chung, ra riêng, mất nhà, tới thành phố, rời thành phố. Người tới và đi đều qua cổng thành, không hiện ra từ hư không.
import type { Household, Person, Traits, World } from './types.ts';
import { YEAR } from './types.ts';
import { bell, unit } from './rand.ts';
import { metres } from './city.ts';
import { absent } from '../civ/land.ts';
import { ext } from '../civ/state.ts';
import { decide, start } from './life.ts';
import { adult, affOf, age, close, emit, enterPlace, eraOf, feel, hhOf, J, later, leavePlace, living, R, rel, roll, tagged } from './world.ts';

/** còn một căn trống. Căn sắp phá, sắp bày lại (`job`) thì thôi */
export const vacant = (w: World, nearTo = -1): number => {
  let best = -1, s = Infinity;
  for (const id of w.byTag.home) { const pl = w.places[id]; if (pl.hhs.length || pl.closed || pl.job >= 0 || pl.cond < 0.3 || pl.fire >= 0) continue; const d = (nearTo >= 0 ? metres(w.map, pl, w.places[nearTo]) : 0) + 150 * roll(w, id, R.home); if (d < s) { s = d; best = id; } }
  return best;
};
export const newHouse = (w: World, home: number, money: number): Household => { const h: Household = { id: w.hhs.length, home, who: [], money, pantry: 2, brokeEv: -1, lossEv: -1, car: -1, debtDays: 0, leaving: -2, pet: -1, inc: 20, burden: 0.2, med: 0, levy: 0, since: w.t }; w.hhs.push(h); w.places[home].hhs.push(h.id); return h; };
export const rehome = (w: World, hh: Household, home: number): void => { const o = w.places[hh.home].hhs, i = o.indexOf(hh.id); if (i >= 0) o.splice(i, 1); hh.home = home; w.places[home].hhs.push(hh.id); for (const i of hh.who) w.people[i].fav = {}; };
/** rút một người khỏi hộ cũ (mang theo phần tiền của mình) và cho vào hộ khác */
export const join = (w: World, p: Person, to: Household): void => {
  const from = hhOf(w, p); if (from.id === to.id) return;
  const share = from.money > 0 ? from.money / from.who.length : from.who.length === 1 ? from.money : 0;
  from.who.splice(from.who.indexOf(p.id), 1); from.money -= share; to.money += share; to.who.push(p.id); p.hh = to.id; p.fav = {};
  if (!from.who.length) { if (from.car >= 0 && to.car < 0) { to.car = from.car; w.cars[from.car].hh = to.id; from.car = -1; } emptyOut(w, from); }
};
export const emptyOut = (w: World, hh: Household): void => { const l = w.places[hh.home].hhs, i = l.indexOf(hh.id); if (i >= 0) l.splice(i, 1); if (hh.car >= 0) { const c = w.cars[hh.car]; if (c.at >= 0) w.places[c.at].car.splice(w.places[c.at].car.indexOf(c.id), 1); c.at = -1; c.cond = 0; hh.car = -1; } };
/** con nhỏ sống cùng người này */
const brood = (w: World, p: Person): Person[] => p.kids.map((k) => w.people[k]).filter((c) => living(c) && c.hh === p.hh && !adult(w, c));

export const moveIn = (w: World, p: Person, q: Person, ev: number): void => {
  const own = (x: Person) => w.places[hhOf(w, x).home].kind === 'home' && hhOf(w, x).who.every((i) => { const y = w.people[i]; return y.id === x.id || (!adult(w, y) && x.kids.includes(i)); });
  if (p.hh === q.hh || p.bound >= 0 || q.bound >= 0) return; // người bị giữ làm nô lệ không được tự chọn chỗ ở
  const host = own(p) && (!own(q) || hhOf(w, p).who.length >= hhOf(w, q).who.length) ? p : own(q) ? q : null;
  if (host) { const g = host === p ? q : p; for (const c of [g, ...brood(w, g)]) join(w, c, hhOf(w, host)); return; }
  const v = vacant(w, hhOf(w, p).home);
  if (v >= 0) { const h = newHouse(w, v, 0), all = [p, q, ...brood(w, p), ...brood(w, q)]; for (const c of all) join(w, c, h); emit(w, 'moved', [p.id, q.id], v, [], [ev]); return; }
  const [a, b] = hhOf(w, p).who.length <= hhOf(w, q).who.length ? [p, q] : [q, p]; for (const c of [b, ...brood(w, b)]) join(w, c, hhOf(w, a)); // hết nhà trống: ở chung với cha mẹ
};
/** cần chỗ ở mới: nhà trống, không thì về cha mẹ hay anh em, không nữa thì nhà tạm */
export const settleHome = (w: World, p: Person, ev: number, money = 0): void => {
  const v = vacant(w, hhOf(w, p).home);
  if (v >= 0) { const h = newHouse(w, v, 0); join(w, p, h); h.money += money; return; }
  const k = close(w, p, false).find((x) => x.hh !== p.hh && adult(w, x) && x.id !== p.spouse && x.id !== p.lover && w.places[hhOf(w, x).home].kind === 'home');
  if (k) { join(w, p, hhOf(w, k)); hhOf(w, p).money += money; feel(w, p, ev, -1, 8); return; }
  const h = newHouse(w, tagged(w, 'hall')[0], 0); join(w, p, h); h.money += money;
};
/** cả hộ mất nhà */
export const homeless = (w: World, hh: Household, ev: number, broke = false): void => {
  const v = broke ? -1 : vacant(w, hh.home);
  if (v >= 0) { rehome(w, hh, v); return; }
  const head = hh.who.map((i) => w.people[i]).find((x) => adult(w, x));
  const k = head && close(w, head).find((x) => x.hh !== hh.id && affOf(x, head.id) > 15 && w.places[hhOf(w, x).home].kind === 'home' && hhOf(w, x).who.length + hh.who.length <= 8);
  if (head && k) { const e = emit(w, 'aid', [k.id, head.id], hhOf(w, k).home, [['kind', 1 + k.tr.kind, k.trBy.kind ?? -1]], [ev], hh.who.length, 'roof'); for (const i of [...hh.who]) join(w, w.people[i], hhOf(w, k)); rel(w, head, k).aff = Math.min(100, affOf(head, k.id) + 25); rel(w, head, k).by = e; return; }
  rehome(w, hh, tagged(w, 'hall')[0]);
};

// ---------- tới và đi ----------
export const vacateJob = (w: World, p: Person, ev: number): void => { if (p.org < 0) return; const po = w.orgs[p.org].posts[p.post]; po.who = -1; po.ev = ev; po.since = w.t; p.org = p.post = -1; p.jobEv = -1; p.idleFrom = w.t; p.idleEv = ev; };
/** tên gọi hằng ngày: chữ đầu. Họ: chữ cuối */
export const callName = (p: Person): string => p.name.slice(0, p.name.indexOf(' '));
const surname = (p: Person): string => p.name.slice(p.name.lastIndexOf(' ') + 1);
/** Đặt tên. Họ theo cha, không có cha thì theo mẹ, không có cả hai thì bốc gốc gác theo tỉ lệ của thời này. Gốc gác chỉ quyết định cái tên.
 *  Tránh trùng tên gọi với người nhà, ông bà, cô chú và bạn thân của cha mẹ: người xem chỉ thấy tên gọi, trùng là lẫn */
export const christen = (w: World, id: number, sex: 0 | 1, hh: Household, M: Person | null, D: Person | null): string => {
  const N = eraOf(w).names, u = (k: number, n = 0) => unit(w.seed, id, R.name + k, n), par = D ?? M, own = par ? surname(par) : '', near = new Set<string>(), say = (i: number) => { if (i !== id) near.add(callName(w.people[i])); };
  hh.who.forEach(say); for (const x of [M, D]) if (x) { say(x.id); for (const i of [x.mom, x.dad, ...x.kids]) if (i >= 0) { say(i); w.people[i].kids.forEach(say); } for (const [i, r] of x.rel) if (r.kind === 'friend') say(i); }
  let x = 100 * u(0); const G = N.kin?.find((g) => (par ? g.last.includes(own) : (x -= g.w) < 0)), A = (par && N.common && u(3) < 0.6 ? N.common : (G ?? N).first)[sex], L = (G ?? N).last;
  let given = A[Math.floor(u(2) * A.length)]; for (let k = 1; k < 25 && near.has(given); k++) given = A[Math.floor(u(2, k) * A.length)];
  return `${given} ${own || L[Math.floor(u(1) * L.length)]}`;
};
export const makePerson = (w: World, sex: 0 | 1, born: number, hh: Household, mom = -1, dad = -1): Person => {
  const id = w.people.length, g = (k: number) => bell(w.seed, id, R.trait + k, 0), M = mom >= 0 ? w.people[mom] : null, D = dad >= 0 ? w.people[dad] : null;
  const tr = {} as Traits;
  (['temper', 'social', 'duty', 'brave', 'kind', 'honest', 'ambition'] as const).forEach((k, i) => { const own = 0.5 + (g(i) - 0.5) * 1.75; tr[k] = Math.min(1, Math.max(0.02, M && D ? 0.55 * own + 0.45 * (g(i + 10) < 0.5 ? M.tr[k] : D.tr[k]) : own)); });
  const p: Person = {
    id, name: christen(w, id, sex, hh, M, D), sex, born, died: -1, left: -1, mom, dad, kids: [], spouse: -1, lover: -1, affair: -1, affairEv: -1, loveEv: -1, crush: -1, hh: hh.id, tr, trBy: {},
    need: { food: 70, rest: 40 + 40 * g(20), company: 60, fun: 60 }, tn: w.t, stress: 15, health: 100, drunk: 0, td: w.t, addict: 0.18 * g(21) * g(22) * 2, org: -1, post: -1, edu: 0.2 + 0.6 * g(23), exp: 0, jobEv: -1, slack: 0, idleFrom: w.t, idleEv: -1, retired: false, rap: 0, bound: M ? M.bound : -1,
    at: -1, trip: -1, unit: -1, scene: -1, act: 'home', ta: w.t, te: w.t, slot: -1, spot: -1, elder: [], mate: -1, onward: null, step: null, pos: null, tok: 0, sess: null, booze: null, workDay: -9, skipDay: -9, back: -1, hurt: null, sick: null, immune: [], jailTo: 0, jailEv: -1, noDrive: 0, appts: [], rel: new Map(), mem: [], know: [], fav: {}, care: 0.6, careN: 0, preg: null, bloc: -1, comm: -1, out: -1, g: 0, big: (w.t - born) / YEAR >= eraOf(w).law.adult,
  };
  w.people.push(p); w.alive.push(id); hh.who.push(id);
  for (const x of [M, D]) if (x) { x.kids.push(id); for (const o of [rel(w, x, p), rel(w, p, x)]) { o.fam = 60; o.aff = 55; o.t = w.t; } }
  const step = YEAR; let n = Math.ceil((w.t - born) / step); if (n < 1) n = 1; later(w, born + n * step - w.t, J.bday, id);
  return p;
};
export const goneAway = (w: World, party: Person[], ev: number): void => {
  const lead = party[0], hh = hhOf(w, lead), e = emit(w, 'leave', party.map((p) => p.id), lead.at, [], [ev]);
  for (const p of party) {
    leavePlace(w, p); p.left = w.t; p.tok++; vacateJob(w, p, e); w.alive.splice(w.alive.indexOf(p.id), 1); trace(w, p);
    if (p.lover >= 0) { const q = w.people[p.lover]; q.lover = -1; p.lover = -1; if (living(q)) feel(w, q, e, -1, 30); }
    if (p.affair >= 0) { w.people[p.affair].affair = -1; p.affair = -1; }
    for (const q of close(w, p)) if (q.hh !== p.hh) feel(w, q, e, -1, 14 + affOf(q, p.id) / 6);
    hh.who.splice(hh.who.indexOf(p.id), 1);
  }
  if (!hh.who.length) { ext(w, -hh.money); hh.money = 0; emptyOut(w, hh); }
  for (const p of party) absent(w, p);
};
const trace = (_w: World, p: Person) => { p.preg = null; p.sick = null; p.appts = []; };
/** một người từng rời đi quay lại cùng vợ chồng và con nhỏ, mang theo ký ức và quan hệ cũ */
export const comeBack = (w: World, p: Person, home: number, by: number): void => {
  const gone = (i: number) => i >= 0 && w.people[i].left >= 0 && w.people[i].died < 0, hh = newHouse(w, home, 120); ext(w, 120);
  const all = [p.id, p.spouse, ...p.kids.filter((k) => !adult(w, w.people[k]))].filter(gone).map((i) => w.people[i]);
  for (const x of all) {
    x.left = -1; x.hh = hh.id; hh.who.push(x.id); w.alive.push(x.id); x.fav = {}; x.tn = w.t; x.td = w.t; x.drunk = 0; x.stress = 20; x.need = { food: 60, rest: 70, company: 40, fun: 50 }; x.idleFrom = w.t;
    const n = Math.floor((w.t - x.born) / YEAR) + 1; later(w, x.born + n * YEAR - w.t, J.bday, x.id);
  }
  const left = w.log.findLastIndex((e) => e && e.k === 'leave' && e.who.includes(p.id)), e = emit(w, 'back', all.map((x) => x.id), tagged(w, 'gate')[0], [], [by, left < 0 && by < 0 ? 0 : left]); // đi từ trước ngày ghi sổ thì gốc là ngày mở sổ
  for (const x of all) if (x.idleEv < 0) x.idleEv = e;
  gate(w, all, e);
};
/** đặt người mới tới ở cổng thành rồi cho họ tự đi về nhà */
export const gate = (w: World, ps: Person[], ev: number): void => { const g = tagged(w, 'gate')[0]; for (const p of ps) { enterPlace(w, p, g); p.sess = null; p.act = 'wait'; p.ta = w.t - 60; } for (const p of ps) if (p.at === g) { if (age(w, p) < 7) start(w, p, 'wait', ev, [], 600); else decide(w, p); } };
/** nhà tạm và nhà chật: mỗi ngày tìm chỗ tốt hơn */
export const homes = (w: World): void => {
  for (const hh of w.hhs) {
    if (!hh.who.length || hh.leaving > -2) continue;
    const pl = w.places[hh.home], crowd = pl.kind === 'home' && hh.who.length > pl.cap;
    if (pl.kind !== 'home' && hh.money > 25) { const v = vacant(w); if (v >= 0) rehome(w, hh, v); continue; }
    // hai người lớn chung nhà mà thành kẻ thù thì một người phải dọn đi
    const A = hh.who.map((i) => w.people[i]).filter((p) => adult(w, p));
    const out = A.length > 1 ? A.find((p) => p.org >= 0 && A.some((q) => q !== p && q.spouse !== p.id && p.rel.get(q.id)?.kind === 'foe' && (q.id === p.mom || q.id === p.dad || age(w, q) > age(w, p)))) : undefined;
    if (out && out.at >= 0 && roll(w, out.id, R.home, 1) < 0.25) {
      const q = A.find((x) => x !== out && out.rel.get(x.id)?.kind === 'foe')!, v = vacant(w, hh.home);
      if (v >= 0) { const h = newHouse(w, v, 0), m = out.spouse >= 0 && w.people[out.spouse].hh === hh.id ? [w.people[out.spouse]] : [], kids = brood(w, out); for (const c of [out, ...m, ...kids]) join(w, c, h); emit(w, 'moved', [out.id, ...m.map((x) => x.id)], v, [['foe', 3, out.rel.get(q.id)!.by]], [], 0, 'row'); continue; }
    }
    // đôi vợ chồng còn ở chung với người lớn khác thì ra riêng khi có căn trống và có tiền
    const d = A.find((p) => p.sex === 1 && p.spouse >= 0 && w.people[p.spouse].hh === hh.id && p.at >= 0 && (p.org >= 0 || w.people[p.spouse].org >= 0) && A.some((q) => q.id !== p.spouse && !p.kids.includes(q.id) && q.id !== p.id));
    if (d && hh.money > 80 && roll(w, d.id, R.home, 2) < 0.06) { const v = vacant(w, hh.home); if (v >= 0) { const h = newHouse(w, v, 0), m = w.people[d.spouse], kids = brood(w, d); for (const c of [d, m, ...kids]) join(w, c, h); emit(w, 'moved', [d.id, m.id], v, [['ambition', 1 + d.tr.ambition, d.trBy.ambition ?? -1]], [], 0, 'nest'); continue; } }
    // người lớn có việc mà còn ở với cha mẹ thì ra riêng khi có tiền
    for (const i of hh.who) { const p = w.people[i]; if (age(w, p) > 21 && p.org >= 0 && p.spouse < 0 && (p.mom >= 0 || p.dad >= 0) && hh.who.some((j) => j === p.mom || j === p.dad) && !brood(w, p).length && hh.money > 80 && roll(w, i, R.home) < (crowd ? 0.2 : 0.03) * (0.6 + p.tr.ambition)) { const v = vacant(w, w.orgs[p.org].at); if (v >= 0) { const h = newHouse(w, v, 0); join(w, p, h); emit(w, 'moved', [p.id], v, [['ambition', 1 + p.tr.ambition, p.trBy.ambition ?? -1]], [p.jobEv]); } break; } }
  }
};
