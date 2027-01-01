// Đất và nhà: lô, công trường, tiền thuê, người bỏ tiền xây, nhà cũ nát, đường và cầu. Bản đồ chỉ đổi qua file này.
import type { Step } from '../../../art/citygen/types.ts';
import type { CityMsg, Site, SiteOp, Stage } from '../../schema.ts';
import type { Household, Org, Person, Place, Why, World } from '../core/types.ts';
import { DAY, YEAR } from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { reroute, xy } from '../core/city.ts';
import { homeless } from '../core/home.ts';
import { foundOrg, jobless } from '../core/money.ts';
import { adult, emit, eraOf, feel, hhOf, J, later, living, R, roll, tagged, venue } from '../core/world.ts';
import { homeKind, PIECE } from './era.ts';
import { artKind, OPEN } from './shape.ts';
import { bump, ext, lv } from './state.ts';

/** bậc tầng → số căn */ export const FLATS = [1, 1, 2, 4, 6, 9, 12, 16];
export const topTier = (w: World): number => clamp(2 + Math.floor(lv(w, 'floors') + 0.01), 1, 7);
/** một ngày lương quy theo năm 12 ngày: nội dung của `world` ghi giá bằng đơn vị này */ export const UNIT = 8.4;
export const taps = new WeakMap<World, (m: CityMsg) => void>();
export const tell = (w: World, m: CityMsg): void => { taps.get(w)?.(m); };
const step = (w: World, ev: number, s: Step): void => tell(w, { at: w.t, ev, step: s });
/** công trường lên giai đoạn: mốc 1 là khởi công, mỗi mốc sau là một `stage`. Một ca làm có thể qua hai mốc, vẫn phát đủ */
const advance = (w: World, s: Site, to: Stage): void => {
  while (s.stage < to) {
    s.stage++; if (s.place < 0 || OPEN[s.kind]) continue; const pl = w.places[s.place], kind = artKind(s.kind, s.tier);
    if (s.stage > 1) step(w, s.ev, { op: 'stage', building: s.place }); else if (s.op === 'build') step(w, s.ev, { op: 'build', lot: pl.lot, kind, floors: s.tier }); else if (s.op === 'raise') step(w, s.ev, { op: 'raise', building: s.place, floors: s.tier }); else if (s.op === 'convert') step(w, s.ev, { op: 'convert', building: s.place, kind }); else step(w, s.ev, { op: 'raze', building: s.place });
  }
};
/** mức cũ nát đổi thì báo. So với lần báo trước, không nằm trong bản lưu: bên vẽ nối vào giữa ván thì được báo lại từ đầu */
const worn = new WeakMap<World, number[]>();
export const wearScan = (w: World): void => { if (!taps.has(w)) return; let L = worn.get(w); if (!L) worn.set(w, (L = [])); for (const p of w.places) { if (p.lot >= 0 && w.civ.lots[p.lot].place !== p.id) continue; const l = p.cond <= 0.05 ? 0 : p.cond < 0.35 ? 1 : p.cond < 0.65 ? 2 : 3; if ((L[p.id] ?? 3) !== l) { L[p.id] = l; tell(w, { k: 'wear', at: w.t, building: p.id, level: l }); } } };
const HOURS = 95, RATE = 7.4, STAGES: [number, Stage][] = [[0.7, 3], [0.35, 2], [0.08, 1]];

// ---------- giá ----------
/** giá đất: gần giữa phố, gần chỗ xanh thì đắt, sát xưởng khói thì rẻ. Tính lại mỗi năm */
export const appraise = (w: World): void => {
  const c = w.civ, C = xy(w.map, w.places[tagged(w, 'hall')[0]].edge, w.places[tagged(w, 'hall')[0]].off), smoky = w.places.filter((p) => !p.closed && p.org >= 0 && (PIECE[p.kind]?.smoke ?? 0) > 0).map((p) => ({ ...xy(w.map, p.edge, p.off), k: PIECE[p.kind].smoke! })), green = tagged(w, 'green').map((i) => xy(w.map, w.places[i].edge, w.places[i].off));
  for (const l of c.lots) {
    if (l.state === 'wild') { l.value = 0; continue; }
    const p = xy(w.map, l.edge, l.off), d = (q: { x: number; y: number }) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
    let v = 135 - Math.min(70, d(C) / 9); for (const s of smoky) if (d(s) < 170) v *= 1 - 0.22 * s.k; if (green.some((g) => d(g) < 160)) v *= 1.12;
    l.value = Math.round(v);
  }
};
export const smokeAt = (w: World, pl: Place): boolean => { const p = xy(w.map, pl.edge, pl.off); for (const id of [...tagged(w, 'make')]) { const q = w.places[id]; if ((PIECE[q.kind]?.smoke ?? 0) < 0.6 || q.org < 0) continue; const s = xy(w.map, q.edge, q.off); if ((p.x - s.x) * (p.x - s.x) + (p.y - s.y) * (p.y - s.y) < 170 * 170) return true; } return false; };
export const rentOf = (w: World, pl: Place): number => 6 * w.civ.rentK * clamp(lv(w, 'rentup'), 0.62, 1.25) * ((pl.lot >= 0 ? w.civ.lots[pl.lot].value : 100) / 100) * (0.55 + 0.45 * pl.cond) * (1 + 0.05 * pl.phase);
/** bán được bao nhiêu: mười năm tiền thuê */
export const priceOf = (w: World, pl: Place, tier = pl.tier): number => rentOf(w, { ...pl, cond: 1 }) * FLATS[tier] * 10 * (YEAR / DAY);
export const supply = (w: World): { flats: number; free: number; coming: number } => { let flats = 0, used = 0; for (const i of tagged(w, 'home')) { const p = w.places[i]; if (p.closed || p.cond < 0.3) continue; flats += FLATS[p.tier]; used += Math.min(FLATS[p.tier], p.hhs.length); } let coming = 0; for (const s of w.civ.sites) if (s.kind === 'home') coming += FLATS[s.tier] - (s.op === 'raise' ? FLATS[w.places[s.place].tier] : 0); return { flats, free: flats - used, coming }; };

// ---------- chủ nhà ----------
/** chủ nhà mất: nhà về vợ chồng, con cái, không có thì về thành phố */
export const passOn = (w: World, p: Person, ev: number): void => {
  let heir = -2; for (const i of w.byTag.home) { const pl = w.places[i]; if (pl.own !== p.id) continue; if (heir === -2) heir = [p.spouse, ...p.kids, p.mom, p.dad].find((q) => q >= 0 && living(w.people[q]) && adult(w, w.people[q])) ?? -1; pl.own = heir; if (heir < 0) bump(w, 'nhà về thành phố'); }
};
/** chủ nhà dọn đi: bán lại cho người ngoài */
export const absent = (w: World, p: Person): void => { for (const i of w.byTag.home) if (w.places[i].own === p.id) w.places[i].own = -2; };

// ---------- công trường ----------
export const newPlace = (w: World, lot: number, kind: string, name: string, cap: number, tier: number, own: number): Place => {
  const l = w.civ.lots[lot], id = w.places.length, k = homeKind(w);
  const p: Place = { id, kind, edge: l.edge, off: l.off, side: l.side, n: id, name, occ: [], org: -1, hhs: [], cap, cond: 1, closed: true, shut: 0, shutEv: -1, ill: 0, fire: -1, car: [], ruinEv: -1, tier, born: w.t, phase: kind === 'home' ? k.phase : PIECE[kind]?.phase ?? 0, own, rent: 0, lot, site: -1, idle: w.t };
  w.places.push(p); w.map.onEdge[l.edge].push(id); l.state = 'site'; l.place = id; l.since = w.t; return p;
};
export interface Order { op: SiteOp; lot?: number; place?: number; edge?: number; kind: string; tier?: number; client: number; ev: number; cost?: number; own?: number; quick?: number }
/** mở công trường. Tiền trả dần theo công thợ, nên người trả hết tiền giữa chừng thì công trình đứng lại */
export const breakGround = (w: World, o: Order): Site => {
  const c = w.civ, tier = o.tier ?? 1; let place = o.place ?? -1;
  if (o.op === 'build') place = newPlace(w, o.lot!, o.kind, o.kind === 'home' ? `${eraOf(w).home.names[0]} ${w.places.length}` : nameFor(w, o.kind), o.kind === 'home' ? eraOf(w).home.cap : venue(w, o.kind).cap, tier, o.own ?? (o.client >= 0 ? w.hhs[o.client].who.find((i) => adult(w, w.people[i])) ?? -1 : o.client === -2 ? -2 : -1)).id;
  const flats = o.kind === 'home' ? FLATS[tier] - (o.op === 'raise' ? FLATS[w.places[place].tier] : 0) : 0, base = o.cost ?? (o.op === 'raze' ? 160 : o.kind === 'home' ? flats * HOURS * RATE * (1 - 0.03 * tier) : 1500), cost = base * lv(w, 'buildcost');
  const s: Site = { id: c.nSite++, op: o.op, lot: o.lot ?? (place >= 0 ? w.places[place].lot : -1), edge: o.edge ?? (place >= 0 ? w.places[place].edge : -1), place, kind: o.kind, tier, need: Math.max(20, base / RATE) * (o.quick ?? 1), done: 0, stage: 0, cost, paid: 0, client: o.client, ev: o.ev, t0: w.t };
  c.sites.push(s); if (place >= 0) w.places[place].site = s.id; bump(w, `mở ${o.op}`);
  return s;
};
const nameFor = (w: World, kind: string): string => { const v = venue(w, kind); if (!v.names?.length) return v.name; const used = new Set(w.places.filter((p) => !p.closed).map((p) => p.name)); for (let k = 0; k < v.names.length; k++) { const n = v.names[Math.floor(roll(w, w.places.length, R.name, k) * v.names.length)]; if (!used.has(n)) return n; } return v.names[Math.floor(roll(w, w.places.length, R.name) * v.names.length)]; };
/** ai trả: hộ, thành phố (-1), người ngoài (-2), chỗ làm (-10 - số hiệu) */
const purse = (w: World, client: number): number => (client >= 0 ? (w.hhs[client].who.length ? w.hhs[client].money : 0) : client === -1 ? w.town.cash : client === -2 ? 1e9 : w.orgs[-10 - client].dead ? 0 : w.orgs[-10 - client].cash);
const charge = (w: World, client: number, x: number): void => { if (client >= 0) w.hhs[client].money -= x; else if (client === -1) { w.town.cash -= x; w.civ.bud.out.works += x; } else if (client === -2) ext(w, x); else w.orgs[-10 - client].cash -= x; };
/** một ca của thợ xây đổ vào công trường mở sớm nhất còn tiền */
export const workOn = (w: World, o: Org, h: number): void => {
  let left = h * lv(w, 'buildv'); const c = w.civ;
  for (const s of c.sites) {
    if (left <= 0) break; if (s.done >= s.need) continue;
    const use = Math.min(left, s.need - s.done), fee = (use / s.need) * s.cost; if (purse(w, s.client) < fee + 30) continue;
    charge(w, s.client, fee); s.paid += fee; o.cash += fee * 0.68; ext(w, -fee * 0.32); s.done += use; left -= use;
    const st: Stage = s.done >= s.need ? 4 : STAGES.find(([k]) => s.done >= k * s.need)?.[1] ?? 0; advance(w, s, Math.min(3, st) as Stage);
  }
};
/** việc sửa vặt: tiền tới một đội thợ, phần vật liệu mua ngoài */
export const labour = (w: World, x: number): void => { const t = tagged(w, 'works').map((i) => w.orgs[w.places[i].org]).filter((o) => o && !o.dead); if (t.length) { t[Math.floor(roll(w, t.length, R.org, 31) * t.length)].cash += x * 0.62; ext(w, -x * 0.38); } else ext(w, -x); };

const untag = (w: World, pl: Place): void => { for (const k in w.byTag) { const i = w.byTag[k].indexOf(pl.id); if (i >= 0) w.byTag[k].splice(i, 1); } };
const shell = (pl: Place): void => { pl.closed = false; pl.cond = 1; pl.site = -1; };
export const settleSites = (w: World): void => {
  const c = w.civ;
  for (const s of [...c.sites]) {
    if (s.done >= s.need) { c.sites.splice(c.sites.indexOf(s), 1); finish(w, s); continue; }
    // hết tiền giữa chừng quá hai năm: thành phố dọn đi, hay người ngoài mua lại làm tiếp
    if (w.t - s.t0 > 2 * YEAR && purse(w, s.client) < 60 && s.op !== 'bridge' && s.op !== 'widen' && s.op !== 'street') {
      const e = emit(w, 'stall', s.client >= 0 ? w.hhs[s.client].who.slice(0, 1) : [], s.place, [['debt', 2, s.client >= 0 ? w.hhs[s.client].brokeEv : -1]], [s.ev], (100 * s.done) / s.need, s.kind); bump(w, 'công trình dở dang'); s.t0 = w.t; s.ev = e;
      // nhà đang nâng, đang đổi, đang phá dở thì phải có người làm nốt; nhà mới dựng dở thì có khi dọn đi
      if (s.op !== 'build' || roll(w, s.id, R.org, 32) < 0.5) s.client = -2; else { c.sites.splice(c.sites.indexOf(s), 1); const pl = w.places[s.place]; pl.site = -1; if (s.stage > 0 && !OPEN[s.kind]) { step(w, e, { op: 'raze', building: pl.id }); for (let k = 0; k < 3; k++) step(w, e, { op: 'stage', building: pl.id }); } vanish(w, pl); }
    }
  }
};
const vanish = (w: World, pl: Place): void => { untag(w, pl); pl.closed = true; pl.cond = 0; const e = w.map.onEdge[pl.edge], i = e.indexOf(pl.id); if (i >= 0) e.splice(i, 1); const l = w.civ.lots[pl.lot]; l.state = 'empty'; l.place = -1; l.since = w.t; };
const finish = (w: World, s: Site): void => {
  const pl = s.place >= 0 ? w.places[s.place] : null, who = s.client >= 0 ? w.hhs[s.client].who.slice(0, 1) : [], yrs = (w.t - s.t0) / YEAR; bump(w, `xong ${s.op}`);
  if (s.op === 'widen' || s.op === 'bridge' || s.op === 'street') {
    emit(w, 'road', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, [], [s.ev], yrs, s.op); if (s.op === 'widen') w.map.lanes[s.edge]++; else { w.map.open[s.edge] = true; if (s.op === 'street') openStreet(w, s.edge); w.map.dist.fill(Infinity); reroute(w.map); }
    step(w, s.ev, s.op === 'street' ? { op: 'open', block: s.edge, zone: 'homes' } : { op: s.op, edge: s.edge }); return;
  }
  if (!pl) return; advance(w, s, 4); if (OPEN[s.kind]) step(w, s.ev, { op: 'open', block: pl.edge, zone: OPEN[s.kind] });
  if (s.op === 'raze') { emit(w, 'razed', [], pl.id, [], [s.ev], (w.t - pl.born) / YEAR, pl.kind); pl.site = -1; clear(w, pl, s.ev); vanish(w, pl); return; }
  if (s.op === 'build') {
    shell(pl); w.civ.lots[pl.lot].state = 'used'; const e = emit(w, 'built', who, pl.id, [], [s.ev], yrs, s.kind);
    if (s.kind === 'home') w.byTag.home.push(pl.id); else openVenue(w, pl, s.kind, s.client >= 0 ? who[0] ?? -1 : -1, e);
  } else if (s.op === 'raise') { pl.tier = s.tier; pl.phase = homeKind(w).phase; shell(pl); emit(w, 'raised', who, pl.id, [], [s.ev], s.tier, s.kind); } else if (s.op === 'convert') { pl.site = -1; convert(w, pl, s.kind, s.ev); }
};
/** người đang ở, đang đứng trong nhà sắp phá phải ra */
const clear = (w: World, pl: Place, ev: number): void => { for (const h of [...pl.hhs]) { const hh = w.hhs[h]; for (const i of hh.who) feel(w, w.people[i], ev, -1, 26); homeless(w, hh, ev); } };
export const openVenue = (w: World, pl: Place, kind: string, owner: number, ev: number): Org => {
  const v = venue(w, kind); if (artKind(pl.kind, pl.tier) !== artKind(kind, pl.tier)) { step(w, ev, { op: 'convert', building: pl.id, kind: artKind(kind, pl.tier) }); for (let k = 0; k < 3; k++) step(w, ev, { op: 'stage', building: pl.id }); } // dọn vào mặt bằng trống: sửa sang trong ngày
  untag(w, pl); pl.kind = kind; pl.closed = false; pl.cond = 1; pl.cap = v.cap; pl.phase = PIECE[kind].phase; if (pl.name === 'mặt bằng trống' || !v.names?.includes(pl.name)) pl.name = nameFor(w, kind); (w.byTag[v.tag] ??= []).push(pl.id);
  const cash = v.income === 'public' || v.income === 'none' ? 0 : 500; if (cash && owner >= 0) { const h = hhOf(w, w.people[owner]), own = clamp(h.money * 0.5, 0, cash); h.money -= own; ext(w, cash - own); } else if (cash) ext(w, cash);
  return foundOrg(w, pl.id, kind, owner, ev, cash);
};
/** đổi kiểu tại chỗ: người cũ giữ việc nếu hợp, không hợp thì mất việc vì món mới */
export const convert = (w: World, pl: Place, kind: string, ev: number): void => {
  const o = pl.org >= 0 ? w.orgs[pl.org] : null, v = venue(w, kind), was = pl.kind, e = emit(w, 'converted', o && o.owner >= 0 ? [o.owner] : [], pl.id, [], [ev], 0, `${was}>${kind}`); bump(w, 'đổi kiểu');
  untag(w, pl); pl.kind = kind; pl.cap = v.cap; pl.cond = 1; pl.phase = PIECE[kind].phase; pl.name = nameFor(w, kind); (w.byTag[v.tag] ??= []).push(pl.id); if (!o) return;
  o.kind = kind; const old = o.posts.filter((x) => x.who >= 0).map((x) => w.people[x.who]).sort((a, b) => (b.id === o.owner ? 9 : b.exp) - (a.id === o.owner ? 9 : a.exp)), posts: Org['posts'] = [], n = w.alive.length;
  for (const d of v.posts) { const m = d.n + (d.per100 ? Math.round((Math.min(n, v.per) / 100) * d.per100) : 0); for (let i = 0; i < m; i++) posts.push({ role: d.role, wage: d.wage, shift: d.shifts[i % d.shifts.length], off: v.rest ? 5 : (posts.length * 5) % 6, who: -1, ev: e, since: w.t }); }
  const out: Person[] = []; for (const p of old) { const i = posts.findIndex((x) => x.who < 0 && p.edu >= (v.posts.find((d) => d.role === x.role)!.edu ?? 0)); if (i < 0) { out.push(p); continue; } posts[i].who = p.id; p.post = i; }
  const keep = o.posts; o.posts = posts.concat(keep.filter((x) => out.some((p) => p.id === x.who))); for (const p of out) p.post = o.posts.findIndex((x) => x.who === p.id); for (const p of out) jobless(w, p, 'laid', [['machine', 3, e]], e); o.posts = o.posts.slice(0, posts.length);
  for (const i of [...pl.occ]) { const p = w.people[i]; if (p.act === 'work' && p.org !== o.id) { p.tok++; later(w, 60, J.act, i, p.tok); } }
};

// ---------- đường ----------
const openStreet = (w: World, edge: number): void => { const m = w.map, E = m.edges[edge]; for (const n of [E.a, E.b]) for (const e of m.adj[n]) { const o = m.edges[e], q = o.a === n ? o.b : o.a; if (!m.open[e] && !m.wet[e] && m.adj[q].some((x) => m.open[x] && x !== e)) m.open[e] = true; } for (const l of w.civ.lots) if (l.state === 'wild' && m.open[l.edge]) { l.state = 'empty'; l.since = w.t; } };
/** đoạn đông nhất so với sức chứa: đếm xe cả ngày hôm qua */
export const jammed = (w: World): number => { let b = -1, s = 3; w.map.edges.forEach((_, e) => { const x = w.map.cnt[e] / (w.map.lanes[e] * w.map.lanes[e]); if (w.map.open[e] && x > s && w.map.lanes[e] < 4 && !w.civ.sites.some((q) => q.edge === e && q.op === 'widen')) { s = x; b = e; } }); return b; };
export const bridgeSite = (w: World): number => { const m = w.map, live = (n: number) => m.adj[n].some((e) => m.open[e]); let b = -1, s = -1; m.edges.forEach((E, e) => { if (!m.wet[e] || m.open[e] || !live(E.a) || w.civ.sites.some((x) => x.edge === e)) return; const k = (live(E.b) ? 1 : 0.4) + 0.5 * roll(w, e, R.org, 33); if (k > s) { s = k; b = e; } }); return b; };
export const streetSite = (w: World): number => { const m = w.map, live = (n: number) => m.adj[n].some((e) => m.open[e]), C = m.nodes[Math.floor(m.nodes.length / 2)]; let b = -1, s = Infinity; m.edges.forEach((E, e) => { if (m.open[e] || m.wet[e] || live(E.a) === live(E.b) && !(live(E.a) && live(E.b)) || w.civ.sites.some((x) => x.edge === e)) return; const n = m.nodes[live(E.a) ? E.b : E.a], d = Math.sqrt((n.x - C.x) * (n.x - C.x) + (n.y - C.y) * (n.y - C.y)) * (0.8 + 0.4 * roll(w, e, R.org, 34)); if (d < s) { s = d; b = e; } }); return b; };
export const freeLots = (w: World): number[] => { const o: number[] = []; for (const l of w.civ.lots) if (l.state === 'empty') o.push(l.id); return o; };

// ---------- mỗi mùa: ai xây gì ở đâu ----------
export const market = (w: World): void => {
  const c = w.civ, S = supply(w), v = S.free / Math.max(1, S.flats); // chủ nhà nhìn số căn trống mà ra giá
  // căn trống đẩy giá, nhưng người thuê cạn tiền thì chủ không nâng được nữa, đông người cạn quá thì phải hạ
  let n = 0, out = 0; for (const h of w.hhs) if (h.who.length && w.places[h.home].kind === 'home') { n++; if (h.money < 0) out++; }
  c.rentK = clamp(c.rentK * (1 + clamp(Math.min(0.035, (0.07 - v) * 0.55) - 0.29 * Math.max(0, out / Math.max(1, n) - 0.14), -0.05, 0.035)), 0.5, 4);
  for (const i of w.byTag.home) { const pl = w.places[i]; pl.rent = rentOf(w, pl); if (pl.hhs.length) pl.idle = w.t; }
  develop(w, S); expand(w, v); upkeep(w, v);
};
/** hết lô trống mà nhà vẫn thiếu: thành phố kẻ thêm phố ra đất hoang, hết đất bên này thì mới nhìn sang bên kia sông */
const expand = (w: World, v: number): void => {
  const c = w.civ; if (v > 0.1 || freeLots(w).length > 2 + w.alive.length / 150 || c.sites.some((s) => s.op === 'street' || s.op === 'bridge') || w.town.cash < 3200) return;
  let op: 'street' | 'bridge' = 'street', edge = streetSite(w); if (edge < 0) { op = 'bridge'; edge = bridgeSite(w); } if (edge < 0) { bump(w, 'hết đất hoang'); return; }
  const e = emit(w, 'site', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, [['noland', 2, c.issues.find((i) => i.level === 'city' && i.state !== 'closed' && (i.prob === 'no-roof' || i.prob === 'high-rent'))?.ev ?? -1]], [c.recent.come?.at(-1) ?? c.recent.born?.at(-1) ?? -1], 0, op); breakGround(w, { op, edge, kind: op, client: -1, ev: e, cost: op === 'street' ? 2200 : 3400 });
};
/** người có tiền tính: tiền thuê mười năm có bù được tiền xây không. Lời thì chọn trong vài chỗ, chỗ lời hơn dễ được chọn hơn */
const develop = (w: World, S: { flats: number; free: number; coming: number }): void => {
  const c = w.civ, want = Math.ceil(S.flats * 0.075) + 1 - S.free - S.coming; if (want <= 0) return;
  let left = Math.min(want, 2 + Math.round(w.alive.length / 90)); const top = topTier(w), lots = freeLots(w), kind = homeKind(w);
  for (let n = 0; n < 6 && left > 0; n++) {
    const opts: { lot: number; place: number; tier: number; gain: number; cost: number }[] = [], u = (k: number) => roll(w, n, R.org, 40 + k), fake = (lot: number): Place => ({ cond: 1, lot, tier: 1, phase: kind.phase }) as Place;
    for (let k = 0; k < 5 && lots.length; k++) { const lot = lots[Math.floor(u(k) * lots.length)], dear = c.lots[lot].value / 100, t = clamp(1 + Math.floor(u(k + 6) * top * Math.min(1.1, dear * 0.8)), 1, top), cost = FLATS[t] * HOURS * RATE * (1 - 0.03 * t) * lv(w, 'buildcost'); opts.push({ lot, place: -1, tier: t, cost, gain: priceOf(w, fake(lot), t) / cost }); }
    for (let k = 0; k < 5; k++) { const H = w.byTag.home, pl = w.places[H[Math.floor(u(k + 12) * H.length)]]; if (!pl || pl.closed || pl.site >= 0 || pl.fire >= 0 || pl.tier >= top) continue; const t = Math.min(top, pl.tier + 1 + (u(k + 18) < 0.4 ? 1 : 0)), more = FLATS[t] - FLATS[pl.tier], cost = more * HOURS * RATE * 1.12 * lv(w, 'buildcost'); opts.push({ lot: pl.lot, place: pl.id, tier: t, cost, gain: (rentOf(w, { ...pl, cond: 1, phase: kind.phase }) * more * 120) / cost }); }
    const good = opts.filter((o) => o.gain > 1.05); if (!good.length) return; let sum = 0; for (const o of good) sum += o.gain - 1; let r = u(30) * sum, pick = good[0]; for (const o of good) { r -= o.gain - 1; if (r <= 0) { pick = o; break; } }
    const owner = pick.place >= 0 ? w.places[pick.place].own : -9, boss = owner >= 0 ? w.people[owner] : richest(w, pick.cost * 0.45, u(31)), out = has2(w) && u(32) < 0.35;
    if (pick.place >= 0 && owner === -1) continue; if (!boss && !out && owner !== -2) { bump(w, 'thiếu người bỏ vốn'); continue; } if (boss && hhOf(w, boss).money < pick.cost * 0.3 && !out) continue;
    const client = boss && !(out && hhOf(w, boss).money < pick.cost * 0.3) ? hhOf(w, boss).id : -2, why: Why[] = [['rent', Math.round(pick.gain * 10) / 10, c.recent.come?.at(-1) ?? -1]];
    if (boss && client >= 0) why.push(['ambition', 1 + boss.tr.ambition, boss.trBy.ambition ?? -1]);
    const e = emit(w, 'site', client >= 0 ? [boss!.id] : [], pick.place, why, [], FLATS[pick.tier], pick.place >= 0 ? 'raise' : 'build');
    breakGround(w, { op: pick.place >= 0 ? 'raise' : 'build', lot: pick.lot, ...(pick.place >= 0 ? { place: pick.place } : {}), kind: 'home', tier: pick.tier, client, ev: e }); left -= FLATS[pick.tier] - (pick.place >= 0 ? FLATS[w.places[pick.place].tier] : 0); if (pick.place < 0) lots.splice(lots.indexOf(pick.lot), 1);
  }
};
const has2 = (w: World): boolean => w.map.edges.length > 0 && (w.civ.tech.rail?.share ?? 0) > 0.5;
const richest = (w: World, need: number, u: number): Person | null => { const a: Person[] = []; for (const h of w.hhs) if (h.who.length && h.money > need) { const p = h.who.map((i) => w.people[i]).find((x) => adult(w, x)); if (p) a.push(p); } if (!a.length) return null; a.sort((x, y) => hhOf(w, y).money * (0.4 + y.tr.ambition) - hhOf(w, x).money * (0.4 + x.tr.ambition)); return a[Math.floor(u * Math.min(a.length, 6))]; };
/** nhà cũ đi mỗi năm một ít. Chủ còn tiền và còn thấy lời thì sửa; bỏ trống lâu mà nát thì phá */
const upkeep = (w: World, v: number): void => {
  const k = lv(w, 'decay'), cap = lv(w, 'rentup') < 0.9; let razing = w.civ.sites.filter((s) => s.op === 'raze').length;
  for (const i of [...w.byTag.home]) {
    const pl = w.places[i]; if (pl.closed || pl.site >= 0) continue; pl.cond = Math.max(0.08, pl.cond - 0.0062 * k * (pl.hhs.length ? 1 : 1.9)); if (pl.cond > 0.55) continue;
    const own = pl.own >= 0 ? hhOf(w, w.people[pl.own]) : null, cost = 70 * FLATS[pl.tier] * lv(w, 'buildcost'), u = roll(w, i, R.org, 36);
    if (pl.hhs.length && u < (cap ? 0.05 : 0.3) && (own ? own.money > cost * 1.5 : pl.own === -1 ? w.town.cash > 2000 : true)) { if (own) own.money -= cost; else if (pl.own === -1) { w.town.cash -= cost; w.civ.bud.out.works += cost; } else ext(w, cost); labour(w, cost); pl.cond = 0.92; bump(w, 'sửa nhà'); continue; }
    if (!pl.hhs.length && !pl.occ.length && w.t - pl.idle > 3 * YEAR && (pl.cond < 0.35 || v > 0.13) && razing < 4 && u < 0.35) { razing++; const e = emit(w, 'site', [], i, [['empty', 2, w.civ.recent.leave?.at(-1) ?? w.civ.recent.die?.at(-1) ?? -1]], [], 0, 'raze'); breakGround(w, { op: 'raze', place: i, kind: 'home', client: pl.own >= 0 && own!.money > 300 ? own!.id : pl.own === -2 ? -2 : -1, ev: e }); pl.closed = true; }
  }
};
/** người thuê đủ tiền thì mua luôn căn nhà một gian đang ở */
export const buyHome = (w: World, hh: Household): void => {
  const pl = w.places[hh.home]; if (pl.kind !== 'home' || pl.tier > 1 || pl.own >= 0 && w.people[pl.own].hh === hh.id) return; const cost = priceOf(w, pl); if (hh.money < cost * 1.25 || roll(w, hh.id, R.org, 37) > 0.12) return;
  const head = hh.who.find((i) => adult(w, w.people[i])); if (head === undefined) return; hh.money -= cost; if (pl.own >= 0) hhOf(w, w.people[pl.own]).money += cost; else if (pl.own === -1) { w.town.cash += cost; w.civ.bud.in.fees += cost; } else ext(w, -cost); pl.own = head; bump(w, 'mua nhà');
};
