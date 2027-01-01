// Thành phố đổi hình lúc đang chạy. `civic` quyết định xây gì, phá gì, vì sao; file này áp việc đó vào bản đồ sống rồi lo cho mọi thứ đang trỏ vào chỗ vừa đổi.
// Thứ tự gọi, trong `cityDay`: `vacate` từng toà trong `hits`, mỗi ngày hỏi `ready`, được rồi mới `reshape`. Nhờ vậy không ai đang đứng, ngủ, làm trong một căn nhà biến mất.
import { signFor } from '../content/ten-noi.ts';
import { apply } from '../citygen/grow.ts';
import { standing } from '../citygen/live.ts';
import { slotsOf } from '../citygen/street.ts';
import type { Step } from '../citygen/types.ts';
import { homeless } from './home.ts';
import { mod, since, timetable } from './line.ts';
import { shutDown } from './money.ts';
import { keep, putCar } from './park.ts';
import { shift, wire, type Site } from './plan.ts';
import { metres } from './city.ts';
import type { Place, World } from './types.ts';
import { emit, eraOf, feel, tagged, trace, usable, venue } from './world.ts';

/** `b`: toà vừa khởi công, -1 là không có. Còn lại là số nơi chốn: mới có, vừa mất, vừa xây xong */
export interface Change { b: number; added: number[]; gone: number[]; opened: number[] }

const isHome = (s: Site): boolean => s.kind === 'home' || s.kind === 'flats';
/** sức chứa của một mặt bằng: nhà thì đếm giường, nơi khác đếm chỗ cho khách */
const capOf = (s: Site): number => { const n = (...k: string[]) => k.reduce((x, y) => x + (s.seats[y as 'eat']?.length ?? 0), 0); return isHome(s) ? Math.max(1, n('sleep')) : s.b < 0 ? (s.roomy ?? 400) : s.kind === 'hospital' ? n('heal') : s.kind === 'police' ? 40 : Math.max(8, n('eat', 'drink', 'buy', 'rest', 'pray', 'learn')); };
/** mặt bằng thứ `lot` của bản đồ thành một nơi */
export const addPlace = (w: World, lot: number, kind: string, name: string, cond: number, closed = false): Place => {
  const s = w.map.sites[lot], { kind: site, key: _, seats, ...at } = s, id = w.places.length, pl: Place = { ...at, id, lot, site, kind, seats: seats as Record<string, number[]>, n: id, name, occ: [], due: 0, org: -1, hhs: [], cap: capOf(s), cond, closed, shut: 0, shutEv: -1, ill: 0, fire: -1, car: [], ruinEv: -1, ward: 0, val: 100, own: -2, rent: 6, born: w.t, phase: w.map.art.phase, job: -1, idle: w.t };
  w.places.push(pl); w.map.onEdge[s.road].push(id); return pl;
};
const untag = (w: World, id: number): void => { for (const k in w.byTag) { const i = w.byTag[k].indexOf(id); if (i >= 0) w.byTag[k].splice(i, 1); } };

interface Hit { b: number[]; links: Set<number>; roads: Set<number>; bays: Set<number> }
/** việc này đụng tới: toà nào đang đứng, làn xe và chỗ rẽ nào, phố nào, ô đậu nào dời hay mất */
const reachOf = (w: World, s: Step): Hit => {
  const Z = w.map.art, A = apply(Z, [s]), n = Z.lanes.length, b: number[] = s.op === 'raze' || s.op === 'convert' ? [s.building] : [], links = new Set<number>(), roads = new Set<number>(), bays = new Set<number>(), curb = new Set<number>();
  Z.buildings.forEach((x, i) => { if (standing(x) && !standing(A.buildings[i])) b.push(i); }); A.buildings.forEach((x, i) => { if (x !== Z.buildings[i]) curb.add(A.lots[x.lot].edge); });
  A.lanes.forEach((x, i) => { if (x !== Z.lanes[i] || A.edges[x.edge].cars !== Z.edges[x.edge].cars) { links.add(i); roads.add(x.edge); } }); A.turns.forEach((x, i) => { if (x !== Z.turns[i]) links.add(n + i); });
  A.buses.forEach((x, i) => { if (x !== Z.buses[i]) for (const l of x.lanes) curb.add(A.lanes[l].edge); }); for (const e of [...roads, ...curb]) { const now = new Map(slotsOf(A, e).map((q) => [q.id, q.at])); for (const q of slotsOf(Z, e)) { const p = now.get(q.id); if (!p || p[0] !== q.at[0] || p[1] !== q.at[1]) bays.add(q.id); } }
  return { b, links, roads, bays };
};
/** những toà mà việc này xoá hay bày lại từ đầu: phải dọn hết trước khi làm */
export const hits = (w: World, s: Step): number[] => reachOf(w, s).b;
const inB = (w: World, b: number): Place[] => w.places.filter((p) => p.b === b);
/** toà này là chỗ duy nhất của một loại việc công (bệnh viện, toà thị chính, nhà thờ...). Lõi luôn cần có một chỗ, nên phải mở chỗ mới trước rồi mới được dọn chỗ này */
export const sole = (w: World, b: number): boolean => inB(w, b).some((p) => { const v = p.closed || p.kind === 'home' ? null : venue(w, p.kind); return !!v && (v.income === 'public' || v.income === 'none') && tagged(w, v.tag).every((i) => w.places[i].b === b); });

/** Dọn một toà: khoá cửa, hộ đang ở dọn đi, chỗ làm đóng, hẹn ở đó bỏ, đội cứu hộ về trạm khác. Người đang ở trong làm nốt việc đang làm rồi tự ra. Gọi lại mỗi ngày tới khi `ready`.
 *  `stay`: chỗ làm chỉ nghỉ tạm, giữ nguyên thợ, xây xong tự mở lại; dùng cho `convert` */
export const vacate = (w: World, b: number, ev: number, stay = false): void => {
  if (sole(w, b)) throw new Error(`toà ${b} là chỗ duy nhất của loại này, chưa dọn được`);
  const P = inB(w, b), ids = new Set(P.map((p) => p.id)), orgs = P.filter((p) => p.org >= 0).map((p) => p.org), lost = new Set(P.flatMap((p) => p.hhs));
  // khoá hết mọi cửa trước, để không hộ nào dọn từ căn này sang căn kia của cùng một toà
  for (const u of w.units) if (ids.has(u.base) && u.state !== 'back') { const t = tagged(w, eraOf(w).rescue[u.help].tag).find((i) => !ids.has(i) && !w.places[i].closed); if (t !== undefined) u.base = t; }
  if (!stay) for (const o of orgs) shutDown(w, w.orgs[o], [], [ev]);
  for (const pl of P) { if (!pl.closed || pl.hhs.length) pl.shutEv = ev; pl.closed = true; untag(w, pl.id); }
  for (const h of lost) { const hh = w.hhs[h], who = hh.who.map((i) => w.people[i]), e = emit(w, 'evict', hh.who.slice(0, 4), hh.home, [], [ev], who.length, 'raze'); for (const p of who) feel(w, p, e, -1, 24); homeless(w, hh, e); }
  for (const i of w.alive) { const p = w.people[i]; if (p.appts.some((a) => ids.has(a.at))) p.appts = p.appts.filter((a) => !ids.has(a.at)); }
  w.plans = w.plans.filter((g) => !ids.has(g.at));
};
/** toà này đã vắng hẳn: không ai ở, không ai đang tới hay đang bước ra, không vụ việc nào còn mở */
export const isClear = (w: World, b: number): boolean => {
  const P = inB(w, b), ids = new Set(P.map((p) => p.id));
  if (P.some((p) => !p.closed || p.occ.length || p.due || p.hhs.length || p.fire >= 0)) return false;
  if (w.units.some((u) => ids.has(u.base)) || [...w.incs.values()].some((i) => ids.has(i.at))) return false;
  for (const t of w.trips.values()) if ((w.t < t.t0 && t.ex.some((x, k) => k % 4 === 0 && x === b)) || (t.then >= 0 && ids.has(t.from))) return false;
  return !w.alive.some((i) => { const p = w.people[i]; return p.step?.b === b || (p.onward && ids.has(p.onward.to)); });
};
/** Làm được ngay chưa: mọi toà phải dọn đã vắng; không xe nào đang chạy, không vụ nào còn người trên đoạn đường sắp dời hay sắp cấm; không ai đang lái tới hay đi bộ ra một ô đậu sắp mất */
export const ready = (w: World, s: Step): boolean => {
  const { b, links, roads, bays } = reachOf(w, s); if (!b.every((x) => isClear(w, x)) || (bays.size && w.cars.some((c) => c.trip >= 0 && bays.has(c.bay)))) return false; if (!links.size) return true;
  if ([...w.incs.values()].some((i) => i.at < 0 && roads.has(i.road))) return false;
  for (const t of w.trips.values()) { if (!t.route.net) continue; if (t.mode === 'bus') { const L = w.map.lines[t.bus & 15]; if ([...L.lanes, ...L.turns].some((x) => links.has(x))) return false; } for (let i = 0; i < t.route.seg.length; i += 3) if (links.has(t.route.seg[i])) return false; }
  return true;
};

/** Áp một việc, lúc đã `ready`. `ev`: sự kiện gây ra nó, để hỏi được "vì sao có ngôi nhà này" */
export const reshape = (w: World, step: Step, ev: number): Change => {
  if (!ready(w, step)) throw new Error(`chưa dọn xong mà đã ${step.op}`);
  if (step.op === 'bus' && !eraOf(w).bus) throw new Error('thời này chưa có luật xe buýt (`Era.bus`)');
  const m = w.map, Z = m.art, E = eraOf(w), bus = m.lines.map((L, l) => { const x = since(m, l, 0, 0, w.t); let i = L.on.length - 1; while (L.on[i] > x) i--; return { i, k: (x - L.on[i]) / (L.stay + L.go[i]) }; });
  const d = shift(m, step), A = m.art, at = new Map(w.places.map((p) => [p.lot, p])), out: Change = { b: A.buildings.length > Z.buildings.length ? A.buildings.length - 1 : -1, added: [], gone: [], opened: [] };
  w.steps.push({ at: w.t, ev, step }); trace(w, 'step', w.steps.length - 1, ev); if (d.roads) wire(m); while (w.seat.length < A.spots.length) w.seat.push(-1);
  // bảng giờ mới, nhưng xe buýt đầu tiên của mỗi tuyến vẫn ở đúng quãng nó đang chạy
  if (d.lines) { timetable(m, w.S, E); bus.forEach(({ i, k }, l) => { const L = m.lines[l]; m.lag[l] = mod((m.held[l] >= 0 ? m.held[l] : w.t) - Math.round(L.on[i] + k * (L.stay + L.go[i])), L.loop); trace(w, 'line', l, m.lag[l], m.held[l]); }); }
  for (const i of d.added) {
    const s = m.sites[i], v = E.venues.find((x) => x.site === s.kind), home = isHome(s), free = s.b < 0 && v?.income === 'none'; if (!v && !home) continue; // thời này chưa có việc gì cho loại mặt bằng ấy
    const pl = addPlace(w, i, home ? 'home' : v?.kind ?? s.kind, home ? `${E.home.names[0]} ${w.places.length + 1}` : free ? signFor(w.era, v.kind, w.places.length, w.seed, new Set(w.places.map((p) => p.name))) ?? v.name : 'mặt bằng trống', 1, !free); out.added.push(pl.id);
    if (s.b < 0) (w.byTag[free ? v.tag : 'empty'] ??= []).push(pl.id); // công viên, trạm buýt: có là dùng được ngay
  }
  for (const i of d.changed) { const pl = at.get(i); if (!pl) continue; const { kind, key: _, seats, ...x } = m.sites[i]; if (x.road !== pl.road) { const e = m.onEdge[pl.road]; e.splice(e.indexOf(pl.id), 1); m.onEdge[x.road].push(pl.id); } Object.assign(pl, x, { site: kind, seats, cap: capOf(m.sites[i]) }); }
  for (const i of d.gone) {
    const pl = at.get(i); if (!pl) continue; const e = m.onEdge[pl.road]; untag(w, pl.id); e.splice(e.indexOf(pl.id), 1); const { kind: _, key: _k, ...x } = m.sites[i]; Object.assign(pl, x, { closed: true, cap: 0, cond: 0 }); out.gone.push(pl.id);
    // xe đậu ngoài phố thì vẫn nằm đó, tính là đang để nhờ nơi gần nhất, chủ xe đi bộ tới lấy; xe trong sân thì đẩy về nhà mới
    for (const c of pl.car.splice(0)) { const x = w.cars[c], bay = m.bays.get(x.bay), by = bay && m.onEdge[bay.road].map((q) => w.places[q]).filter((q) => q.kind !== 'home' && q.kind !== 'stop' && usable(w, q) && metres(m, q, bay) < 90).sort((a, z) => metres(m, a, bay) - metres(m, z, bay) || a.id - z.id)[0]; if (by) { x.at = by.id; by.car.push(c); } else putCar(w, c, w.hhs[x.hh].home); }
  }
  // xây xong: chỗ nào chưa nằm trong sổ nào là chỗ mới, hoặc chỗ làm nghỉ tạm chờ mở lại
  for (const b of A.buildings) if (b !== Z.buildings[b.id] && standing(b) && !b.work && Z.buildings[b.id]?.work) for (const pl of inB(w, b.id)) {
    if (Object.values(w.byTag).some((l) => l.includes(pl.id))) continue; out.opened.push(pl.id); const tag = pl.kind === 'home' ? 'home' : pl.org >= 0 ? venue(w, pl.kind).tag : 'empty'; if (tag !== 'empty') pl.closed = false; (w.byTag[tag] ??= []).push(pl.id);
  }
  // ô đậu vừa dời hay vừa mất thì chủ xe tìm ô khác
  for (const c of w.cars) if (c.cond > 0 && c.bay >= 0 && c.at >= 0 && !m.bays.has(c.bay)) keep(w, c.id, c.at);
  return out;
};
