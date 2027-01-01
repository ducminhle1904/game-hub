// Dựng thế giới ngày đầu: bản đồ, nơi chốn, các gia đình đã có họ hàng chằng chịt, người có việc. Sau đó chạy một năm cho lắng rồi mới coi là lịch sử.
import { signFor } from '../content/ten-noi.ts';
import type { EraId } from '../../schema.ts';
import { eraNow, newest } from '../civ/era.ts';
import { sortPeople } from '../civ/gauge.ts';
import { elect, sortBlocs } from '../civ/politics.ts';
import { outfit, settle0, survey } from '../civ/start.ts';
import type { Mode } from '../civ/state.ts';
import { VENUES } from '../content/pieces.ts';
import type { Help, Household, Person, World } from './types.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS } from './types.ts';
import { rng } from './hub.ts';
import { timetable } from './line.ts';
import { metres } from './city.ts';
import type { Plan, Site } from './plan.ts';
import { newQueue, push } from './queue.ts';
import { sit } from './seat.ts';
import { decide } from './life.ts';
import { christen, makePerson, newHouse } from './home.ts';
import { addUnit, foundOrg, giveCar, marry } from './money.ts';
import { addPlace } from './reshape.ts';
import { chem } from './social.ts';
import { age, COURT, enterPlace, emit, grewUp, J, living, R, rel, roll, venue } from './world.ts';

/** `plan`: bản đồ. `S`: một giây thật ở nhịp 1x là mấy giây thành phố */
export interface Setup { seed: number; /** thời lúc lập thành phố; từ đó về sau thời do phát minh quyết */ start: EraId; people: number; plan: Plan; S: number; mode?: Mode; /** trần dân số của ván */ cap?: number }
export const create = ({ seed, start, people: N, plan: { map, sites, seats }, S, mode = 'learn', cap = Math.min(3000, N * 4) }: Setup): World => {
  const civ = outfit(start, mode, cap), bare = { civ, town: { tax: 0.15 } } as unknown as World; settle0(bare); const era = eraNow(bare); civ.rev++; timetable(map, S, era);
  // mỗi dòng nghề chỉ mở kiểu mới nhất đang có
  const kinds = [...new Set(VENUES.filter((v) => !v.only).map((v) => v.line))].flatMap((l) => { const v = newest(bare, l); return v ? [era.venues.find((d) => d.kind === v.def.kind)!] : []; });
  const u = rng(seed ^ 0x51ed270b), count = (v: (typeof kinds)[number]) => Math.max(v.min, Math.round(N / v.per));
  const w: World = {
    v: 1, civ, seed, era: start, t: 5 * HOUR, S, people: [], alive: [], hhs: [], places: [], orgs: [], cars: [], units: [], trips: new Map(), incs: new Map(), cases: [], log: [], mark: 0, map, q: newQueue(), byTag: { home: [], empty: [] }, nTrip: 0, nInc: 0, yearEnd: YEAR, stat: {}, seat: Array<number>(seats).fill(-1), plans: [], steps: [],
    town: { cash: 26 * N, was: 26 * N, tax: 0.15, taxEv: -1, mayor: -1, mayorEv: -1, anger: 0, angerEv: -1, weather: 'clear', weatherEv: -1, outbreak: -1, outbreakEv: -1, market: 1, marketEv: -1, curfew: 0, curfewEv: -1, bondEv: -1 },
  };
  emit(w, 'start', [], -1, []);
  // nơi chốn: mỗi mặt bằng trên bản đồ thành một nơi. Loại nào cần bao nhiêu thì mở bấy nhiêu, rải đều; phần còn lại là mặt bằng trống
  const place = (s: Site, kind: string, name: string): number => addPlace(w, sites.indexOf(s), kind, name, 0.6 + 0.4 * u()).id;
  const used = new Set<string>(), orgs: [number, string][] = [], left = new Map<string, Site[]>(); for (const s of sites) { const l = left.get(s.kind) ?? []; l.splice(Math.floor(u() * (l.length + 1)), 0, s); left.set(s.kind, l); }
  // mấy nghề chung một kiểu mặt bằng thì nghề nào cũng được phần ít nhất của mình trước
  for (const least of [true, false]) for (const v of kinds) { const l = left.get(v.site) ?? [], n = count(v); for (let k = least ? 0 : v.min; k < (least ? Math.min(n, v.min) : n) && l.length; k++) { const id = place(l.pop()!, v.kind, (v.names ? (u(), signFor(start, v.kind, k, seed, used) ?? v.names[k % v.names.length]) : signFor(start, v.kind, k, seed, used)) ?? v.name); (w.byTag[v.tag] ??= []).push(id); if (v.posts.length) orgs.push([id, v.kind]); } }
  // Nhà ở bán ra vừa đủ cho số hộ lúc lập thành phố cộng một phần ba để dành. Bản đồ nhỏ dựng dư nhà: phần dư, rải đều, là nhà nghỉ của người nơi khác, khoá cửa quanh năm
  const roofs = ['home', 'flats'].flatMap((k) => left.get(k) ?? []), away = Math.max(0, roofs.length - Math.ceil(0.55 * N)) / roofs.length; left.delete('home'); left.delete('flats');
  roofs.forEach((s, i) => { const shut = Math.floor((i + 1) * away) > Math.floor(i * away), id = place(s, 'home', shut ? 'nhà nghỉ' : `${era.home.names[0]} ${w.byTag.home.length + 1}`); w.places[id].closed = shut; w.byTag[shut ? 'empty' : 'home'].push(id); });
  for (const [k, l] of left) { const g = kinds.find((x) => x.site === k && x.income === 'none'); if (g) for (const s of l.splice(0)) (w.byTag[g.tag] ??= []).push(place(s, g.kind, signFor(start, g.kind, w.places.length, seed, used) ?? g.name)); /* công viên, quảng trường, bến: có trên bản đồ là dùng được */ const v = kinds.find((x) => x.site === k && x.income !== 'none'); if (v && v.income !== 'public') for (const s of l) { const id = place(s, v.kind, 'mặt bằng trống'); w.places[id].closed = true; w.byTag.empty.push(id); } }
  const homesN = w.byTag.home.length;
  // các hộ
  const free = [...w.byTag.home].sort((a, b) => w.places[a].cap - w.places[b].cap || a - b), born = (a: number) => -Math.floor(a * YEAR) - Math.floor(u() * DAY), A = era.law.adult, C = Math.max(COURT, A), elders: Person[] = [];
  const pairs: { h: Person; m: Person; hh: Household; a: number; old: boolean; kids: number }[] = []; let heads = w.people.length;
  while (heads < N && free.length > homesN * 0.08) {
    const k = u(), few = k < 0.27 || k > 0.86, hh = newHouse(w, free.splice(Math.floor((few ? 0.5 * u() : 0.35 + 0.65 * u()) * free.length), 1)[0], 80 + 900 * u() * u()); // một hai người thì căn nhỏ
    if (k < 0.16) { makePerson(w, u() < 0.5 ? 0 : 1, born(A + 2 + u() * 24), hh); heads++; }
    else if (k < 0.27) { elders.push(makePerson(w, u() < 0.55 ? 1 : 0, born(66 + u() * 17), hh)); heads++; }
    else {
      const old = k > 0.86, a = old ? 58 + u() * 20 : C + 4 + u() * 32, h = makePerson(w, 0, born(a + 1 + 3 * u()), hh), m = makePerson(w, 1, born(a - 1 - 3 * u()), hh), kids = old ? 0 : a > 46 ? Math.floor(u() * 2.4) : Math.floor(u() * 3.6);
      pairs.push({ h, m, hh, a, old, kids }); heads += 2 + kids;
    }
    if (u() < era.ride.own) giveCar(w, hh, hh.home);
  }
  // cưới nhau nhiều năm mà còn ở với nhau thì phải hợp tính: đổi vợ giữa hai nhà cùng lứa khi cả hai đôi cùng hợp hơn. Ghép bừa thì ba năm đầu ly dị hàng loạt
  for (const x of pairs) { let best: typeof x | null = null, top = Math.min(0.25, chem(w, x.h, x.m)); if (top >= 0.25) continue;
    for (const y of pairs) { if (y === x || Math.abs(y.a - x.a) > 5) continue; const c = Math.min(chem(w, x.h, y.m), chem(w, y.h, x.m), 0.25); if (c > top && c >= Math.min(0.25, chem(w, y.h, y.m))) { top = c; best = y; } }
    if (best) { const m = x.m; x.m = best.m; best.m = m; for (const z of [x, best]) { z.m.hh = z.hh.id; z.hh.who = [z.h.id, z.m.id]; } } }
  for (const { h, m, hh, old, kids } of pairs) {
    marry(w, h, m); if (old) { elders.push(h, m); continue; }
    const young = Math.min(age(w, h), age(w, m)); // tuổi thật sau khi đã đổi đôi, không phải tuổi lúc bốc
    for (let c = 0; c < kids; c++) { const b = Math.max(0.3, Math.min(17, young - C - 2.5 - c * 3 - 2 * u())); if (young - b < C + 1.6) break; makePerson(w, u() < 0.5 ? 0 : 1, born(b), hh, m.id, h.id); }
    if (u() < 0.12) { h.spouse = m.spouse = -1; h.left = 0; w.alive.splice(w.alive.indexOf(h.id), 1); hh.who.splice(hh.who.indexOf(h.id), 1); }
  }
  const all = w.people.filter(living);
  // nối họ hàng: người trẻ là con của người già trong thành phố
  for (const p of all) { if (p.mom >= 0 || age(w, p) < A || age(w, p) > 55 || u() > 0.6) continue; const e = elders.filter((x) => { const d = age(w, x) - age(w, p); return d > 19 && d < 40 && x.id !== p.spouse && (x.spouse < 0 || age(w, w.people[x.spouse]) - age(w, p) > 19); }); if (!e.length) continue; const x = e[Math.floor(u() * e.length)], y = x.spouse >= 0 ? w.people[x.spouse] : null; for (const g of [x, y]) if (g) { if (g.sex) p.mom = g.id; else p.dad = g.id; g.kids.push(p.id); for (const r of [rel(w, p, g), rel(w, g, p)]) { r.fam = 70; r.aff = 35 + 40 * u(); } } const who = (i: number) => (i >= 0 ? w.people[i] : null), name = (q: Person) => { q.name = christen(w, q.id, q.sex, w.hhs[q.hh], who(q.mom), who(q.dad)); }; name(p); if (!p.sex) for (const k of p.kids) name(w.people[k]); }
  // đôi nào có sẵn cũng có gốc: gặp nhau ở đâu, cưới năm nào. Gặp và cưới khi cả hai đã đủ tuổi, trước khi con đầu lòng ra đời
  for (const { h, m } of pairs) if (h.spouse === m.id) {
    const kids = [...h.kids, ...m.kids].map((k) => age(w, w.people[k])), hi = Math.min(age(w, h), age(w, m)) - C, lo = Math.min(hi, kids.length ? Math.max(...kids) + 0.8 : 0.3), y = lo + 0.8 * u() * Math.max(0, Math.min(kids.length ? 3 : 40, hi - 0.7 - lo)), ago = (x: number) => w.t - Math.round(x * YEAR);
    const [tag, act] = ([['green', 'stroll'], ['food', 'eat'], ['shop', 'shop'], ['pray', 'pray']] as const)[Math.floor(4 * u())], at = w.byTag[tag] ?? [], x = Math.min(hi, y + 0.6 + 3 * u()), met = emit(w, 'met', [h.id, m.id], at.length ? at[Math.floor(u() * at.length)] : -1, [], [], 0, act, ago(x));
    const e = emit(w, 'wed', [h.id, m.id], (w.byTag.pray ?? w.byTag.hall ?? [-1])[0], [], [met], (x - y) * YEAR_DAYS, String(Math.floor(15 + 40 * u())), ago(y)); rel(w, h, m).by = rel(w, m, h).by = e;
  }
  for (const p of all) for (const k of p.kids) for (const j of p.kids) if (k < j) { const a = w.people[k], b = w.people[j]; for (const r of [rel(w, a, b), rel(w, b, a)]) { r.fam = 60; r.aff = 15 + 50 * u(); } }
  for (const p of all) p.exp = Math.max(0, Math.min(20, age(w, p) - A));
  // việc làm
  const idle = all.filter((p) => age(w, p) >= A && age(w, p) < era.law.retire).sort((a, b) => b.edu - a.edu);
  for (const p of all) if (age(w, p) >= era.law.retire) p.retired = true;
  for (const p of idle) p.idleEv = 0; // chưa có việc từ trước ngày ghi sổ
  const closest = (need: number, at: number): number => { let b = -1, s = Infinity; idle.forEach((p, i) => { if (p.edu < need) return; const x = metres(map, w.places[w.hhs[p.hh].home], w.places[at]) + 120 * u() + (need ? 0 : 260 * Math.max(0, p.edu - 0.5)); if (x < s) { s = x; b = i; } }); return b; };
  for (const [id, kind] of orgs.sort((a, b) => (venue(w, b[1]).posts[0].edu ?? 0) - (venue(w, a[1]).posts[0].edu ?? 0) || a[0] - b[0])) {
    const v = venue(w, kind), o = foundOrg(w, id, kind, -1, 0, v.income === 'public' ? 0 : 900 + 60 * v.posts.reduce((s, d) => s + d.n + ((d.per100 ?? 0) * Math.min(N, v.per)) / 100, 0));
    for (const po of o.posts) { const def = v.posts.find((d) => d.role === po.role)!, i = closest(def.edu ?? 0, id); if (i < 0) { po.since = 0; continue; } const p = idle.splice(i, 1)[0]; po.who = p.id; p.org = o.id; p.post = o.posts.indexOf(po); p.jobEv = 0; p.idleEv = -1; }
    if (v.income !== 'public' && o.posts.length) { const s = o.posts.filter((x) => x.who >= 0).map((x) => w.people[x.who]); if (s.length) { const b = s.reduce((a, c) => (c.tr.ambition + c.edu > a.tr.ambition + a.edu ? c : a)); o.owner = b.id; w.hhs[b.hh].money += 500; } }
    for (const a of o.posts) for (const b of o.posts) if (a.who >= 0 && b.who > a.who && u() < 0.25) know(w, w.people[a.who], w.people[b.who], u());
  }
  // hàng xóm biết mặt nhau
  for (const e of map.onEdge) { const near = e.flatMap((i) => w.places[i].hhs.flatMap((h) => w.hhs[h].who)).map((i) => w.people[i]).filter((p) => age(w, p) > 7); for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) if (near[i].hh !== near[j].hh && u() < 0.22) know(w, near[i], near[j], u()); }
  for (const h of ['med', 'law', 'fire', 'tow'] as Help[]) { const r = era.rescue[h], b = w.byTag[r.tag]; for (let k = 0, n = Math.max(h === 'fire' ? 2 : 1, Math.round(N / r.per)); k < n; k++) addUnit(w, h, b[k % b.length]); }
  for (const p of all) { enterPlace(w, p, w.hhs[p.hh].home); p.tn = p.ta = w.t - 60; p.act = 'home'; sit(w, p); if (p.step) p.step.t1 = p.step.t0; }
  for (const p of all) if (p.at >= 0 && age(w, p) >= 0) decide(w, p);
  survey(w); sortPeople(w); sortBlocs(w); elect(w, -1, []);
  push(w.q, DAY + 4 * HOUR, J.city, 0, 0);
  return w;
};
const know = (w: World, a: Person, b: Person, x: number): void => { const c = chem(w, a, b); if (a.spouse !== b.id) grewUp(a, b, -Infinity); /* quen từ trước ngày mở sổ, không rõ từ bao giờ: coi như từ nhỏ */ for (const r of [rel(w, a, b), rel(w, b, a)]) { r.fam = 15 + 40 * x; r.aff = Math.max(-28, Math.min(70, c * 40 + 30 * (roll(w, a.id, R.gen, b.id) - 0.4))); if (r.aff > 46 && r.fam > 35) r.kind = 'friend'; } };
