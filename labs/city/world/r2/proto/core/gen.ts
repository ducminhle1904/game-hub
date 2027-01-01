// Dựng thế giới ngày đầu: bản đồ, nơi chốn, các gia đình đã có họ hàng chằng chịt, người có việc. Sau đó chạy một năm cho lắng rồi mới coi là lịch sử.
import type { Era } from '../era/era.ts';
import type { Help, Person, Place, World } from './types.ts';
import { DAY, HOUR, YEAR } from './types.ts';
import { rng } from './hub.ts';
import { buildMap, lots } from './city.ts';
import { newQueue, push } from './queue.ts';
import { decide } from './life.ts';
import { makePerson, newHouse } from './home.ts';
import { addUnit, foundOrg, giveCar, marry } from './money.ts';
import { chem } from './social.ts';
import { addEra, age, enterPlace, emit, J, living, R, rel, roll, venue } from './world.ts';

export interface Setup { seed: number; era: Era; people: number }
export const create = ({ seed, era, people: N }: Setup): World => {
  addEra(era);
  const u = rng(seed ^ 0x51ed270b), homesN = Math.round((N / 2.55) * 1.14), count = (v: Era['venues'][number]) => Math.max(v.min, Math.round(N / v.per));
  const nVenue = era.venues.reduce((s, v) => s + count(v), 0), spare = 2 + Math.round(N / 250), map = buildMap(seed, homesN + nVenue + spare), spots = lots(map, seed);
  const w: World = {
    v: 1, seed, era: era.id, t: 5 * HOUR, people: [], alive: [], hhs: [], places: [], orgs: [], cars: [], units: [], trips: new Map(), incs: new Map(), cases: [], log: [], map, q: newQueue(), byTag: { home: [], empty: [] }, nTrip: 0, nInc: 0, stat: {},
    town: { cash: 14 * N, tax: era.law.tax, mayor: -1, mayorEv: -1, anger: 0, angerEv: -1, weather: 'clear', weatherEv: -1, outbreak: -1, outbreakEv: -1, market: 1, marketEv: -1, curfew: 0, curfewEv: -1 },
  };
  emit(w, 'start', [], -1, []);
  // nơi chốn: mỗi loại có vị trí ưa thích từ trung tâm (0) ra rìa (1+)
  const place = (kind: string, name: string, i: number, cap: number): number => {
    const s = spots.splice(Math.min(spots.length - 1, Math.max(0, i)), 1)[0], id = w.places.length;
    const p: Place = { id, kind, edge: s.edge, off: s.off, side: s.side, n: id, name, occ: [], org: -1, hhs: [], cap, cond: 0.6 + 0.4 * u(), closed: false, shut: 0, shutEv: -1, ill: 0, fire: -1, car: [], ruinEv: -1 };
    w.places.push(p); map.onEdge[s.edge].push(id); return id;
  };
  const orgs: [number, string][] = [];
  for (const v of era.venues) for (let k = 0, n = count(v); k < n; k++) { const id = place(v.kind, v.names ? v.names[(k + Math.floor(u() * v.names.length)) % v.names.length] : v.name, Math.floor(spots.length * Math.min(0.999, (v.zone / 1.3) * (0.7 + 0.6 * u()))), v.cap); (w.byTag[v.tag] ??= []).push(id); if (v.posts.length) orgs.push([id, v.kind]); }
  for (let k = 0; k < spare; k++) { const id = place(era.venues.find((v) => v.income === 'retail')!.kind, 'mặt bằng trống', Math.floor(spots.length * 0.4 * u()), 40); w.places[id].closed = true; w.byTag.empty.push(id); }
  for (let k = 0; k < homesN; k++) w.byTag.home.push(place('home', `${era.home.names[0]} ${k + 1}`, Math.floor(spots.length * u() * 0.999), era.home.cap));
  // các hộ
  const free = [...w.byTag.home], born = (a: number) => -Math.floor(a * YEAR) - Math.floor(u() * DAY), A = era.law.adult, elders: Person[] = [];
  while (w.people.length < N && free.length > homesN * 0.08) {
    const hh = newHouse(w, free.splice(Math.floor(u() * free.length), 1)[0], 80 + 900 * u() * u()), k = u();
    if (k < 0.16) makePerson(w, u() < 0.5 ? 0 : 1, born(A + 2 + u() * 24), hh);
    else if (k < 0.27) { const p = makePerson(w, u() < 0.55 ? 1 : 0, born(66 + u() * 17), hh); elders.push(p); }
    else {
      const old = k > 0.86, a = old ? 58 + u() * 20 : A + 4 + u() * 32, h = makePerson(w, 0, born(a + 1 + 3 * u()), hh), m = makePerson(w, 1, born(a - 1 - 3 * u()), hh); marry(w, h, m); if (old) elders.push(h, m);
      if (!old) { const n = a > 46 ? Math.floor(u() * 2.4) : Math.floor(u() * 3.6); for (let c = 0; c < n; c++) { const b = Math.max(0.3, Math.min(17, a - A - 5 - c * 3 - 2 * u())); if (b > 0.2) makePerson(w, u() < 0.5 ? 0 : 1, born(b), hh, m.id, h.id); } if (u() < 0.12) { h.spouse = m.spouse = -1; h.left = 0; w.alive.splice(w.alive.indexOf(h.id), 1); hh.who.splice(hh.who.indexOf(h.id), 1); } }
    }
    if (u() < era.ride.own) giveCar(w, hh, hh.home);
  }
  const all = w.people.filter(living);
  // nối họ hàng: người trẻ là con của người già trong thành phố
  for (const p of all) { if (p.mom >= 0 || age(w, p) < A || age(w, p) > 55 || u() > 0.6) continue; const e = elders.filter((x) => { const d = age(w, x) - age(w, p); return d > 19 && d < 40 && x.id !== p.spouse; }); if (!e.length) continue; const x = e[Math.floor(u() * e.length)], y = x.spouse >= 0 ? w.people[x.spouse] : null; for (const g of [x, y]) if (g) { if (g.sex) p.mom = g.id; else p.dad = g.id; g.kids.push(p.id); for (const r of [rel(w, p, g), rel(w, g, p)]) { r.fam = 70; r.aff = 35 + 40 * u(); } } p.name = `${(y && !x.sex ? x : y && !y.sex ? y : x).name.split(' ')[0]} ${p.name.split(' ').slice(1).join(' ')}`; for (const k of p.kids) if (!p.sex) w.people[k].name = `${p.name.split(' ')[0]} ${w.people[k].name.split(' ').slice(1).join(' ')}`; }
  for (const p of all) for (const k of p.kids) for (const j of p.kids) if (k < j) { const a = w.people[k], b = w.people[j]; for (const r of [rel(w, a, b), rel(w, b, a)]) { r.fam = 60; r.aff = 15 + 50 * u(); } }
  for (const p of all) p.exp = Math.max(0, Math.min(20, age(w, p) - A));
  // việc làm
  const idle = all.filter((p) => age(w, p) >= A && age(w, p) < era.law.retire).sort((a, b) => b.edu - a.edu);
  for (const p of all) if (age(w, p) >= era.law.retire) p.retired = true;
  for (const p of idle) p.idleEv = 0; // chưa có việc từ trước ngày ghi sổ
  for (const [id, kind] of orgs) {
    const v = venue(w, kind), o = foundOrg(w, id, kind, -1, 0, v.income === 'public' ? 0 : 900 + 60 * v.posts.reduce((s, d) => s + d.n + ((d.per100 ?? 0) * Math.min(N, v.per)) / 100, 0));
    for (const po of o.posts) { const def = v.posts.find((d) => d.role === po.role)!, i = idle.findIndex((p) => p.edu >= (def.edu ?? 0) && (def.edu || p.edu < 0.62 || u() < 0.3)); if (i < 0) { po.since = 0; continue; } const p = idle.splice(i, 1)[0]; po.who = p.id; p.org = o.id; p.post = o.posts.indexOf(po); p.jobEv = 0; p.idleEv = -1; }
    if (v.income !== 'public' && o.posts.length) { const s = o.posts.filter((x) => x.who >= 0).map((x) => w.people[x.who]); if (s.length) { const b = s.reduce((a, c) => (c.tr.ambition + c.edu > a.tr.ambition + a.edu ? c : a)); o.owner = b.id; w.hhs[b.hh].money += 500; } }
    for (const a of o.posts) for (const b of o.posts) if (a.who >= 0 && b.who > a.who && u() < 0.25) know(w, w.people[a.who], w.people[b.who], u());
  }
  // hàng xóm biết mặt nhau
  for (const e of map.onEdge) { const near = e.flatMap((i) => w.places[i].hhs.flatMap((h) => w.hhs[h].who)).map((i) => w.people[i]).filter((p) => age(w, p) > 7); for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) if (near[i].hh !== near[j].hh && u() < 0.22) know(w, near[i], near[j], u()); }
  for (const h of ['med', 'law', 'fire', 'tow'] as Help[]) { const r = era.rescue[h], b = w.byTag[r.tag]; for (let k = 0, n = Math.max(h === 'fire' ? 2 : 1, Math.round(N / r.per)); k < n; k++) addUnit(w, h, b[k % b.length]); }
  for (const p of all) { enterPlace(w, p, w.hhs[p.hh].home); p.tn = p.ta = w.t - 60; p.act = 'home'; }
  for (const p of all) if (p.at >= 0 && age(w, p) >= 0) decide(w, p);
  push(w.q, DAY + 4 * HOUR, J.city, 0, 0);
  return w;
};
const know = (w: World, a: Person, b: Person, x: number): void => { const c = chem(w, a, b); for (const r of [rel(w, a, b), rel(w, b, a)]) { r.fam = 15 + 40 * x; r.aff = Math.max(-28, Math.min(70, c * 40 + 30 * (roll(w, a.id, R.gen, b.id) - 0.4))); if (r.aff > 46 && r.fam > 35) r.kind = 'friend'; } };
