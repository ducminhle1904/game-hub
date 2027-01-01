// Đất và nhà: giá đất, tiền thuê, ai bỏ tiền xây gì ở đâu, công trường, nhà cũ nát, đường và cầu.
// Chọn việc trong những việc `art` cho phép (`options`), áp vào bản đồ qua `reshape` của lõi. Bản đồ chỉ đổi lúc 4 giờ sáng, trong `settleSites` và `setPhase`.
import type { CityMsg, Site } from '../../schema.ts';
import { frontier } from '../citygen/gen.ts';
import { options, type Need, type Option } from '../citygen/grow.ts';
import { eraNow as artEra, nodeOn } from '../citygen/live.ts';
import { fits, wider } from '../citygen/town.ts';
import type { CityMap as Art, Kind, Phase, Step, Zone } from '../citygen/types.ts';
import { signFor } from '../content/ten-noi.ts';
import type { Household, Org, Person, Place, Why, World } from '../core/types.ts';
import { YEAR, YEAR_DAYS } from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { foundOrg, jobless } from '../core/money.ts';
import { hits, ready, reshape, sole, vacate } from '../core/reshape.ts';
import { adult, emit, eraOf, hhOf, J, later, living, R, roll, tagged, venue } from '../core/world.ts';
import { PIECE } from './era.ts';
import { loadOf } from './road.ts';
import { bump, ext, lv } from './state.ts';

/** một ngày lương quy theo năm 12 ngày: nội dung của `world` ghi giá bằng đơn vị này */ export const UNIT = 8.4;
export const taps = new WeakMap<World, (m: CityMsg) => void>();
export const tell = (w: World, m: CityMsg): void => { taps.get(w)?.(m); };
/** mức cũ nát của cả toà đổi thì báo. So với lần báo trước, không nằm trong bản lưu: bên vẽ nối vào giữa ván thì được báo lại từ đầu */
const worn = new WeakMap<World, number[]>();
export const wearScan = (w: World): void => {
  if (!taps.has(w)) return; let L = worn.get(w); if (!L) worn.set(w, (L = [])); const sum: number[] = [], n: number[] = []; for (const p of w.places) if (p.b >= 0) { sum[p.b] = (sum[p.b] ?? 0) + p.cond; n[p.b] = (n[p.b] ?? 0) + 1; }
  sum.forEach((s, b) => { const c = s / n[b], l = c <= 0.05 ? 0 : c < 0.35 ? 1 : c < 0.65 ? 2 : 3; if ((L[b] ?? 3) !== l) { L[b] = l; tell(w, { k: 'wear', at: w.t, building: b, level: l }); } });
};
/** giờ công và tiền cho một căn; mốc công để sang từng giai đoạn */
const HOURS = 95, RATE = 7.4, AT: Record<1 | 2 | 3 | 4, number> = { 1: 0.08, 2: 0.35, 3: 0.7, 4: 1 };
const SHARED = new Set<Site['op']>(['open', 'widen', 'bridge', 'signal', 'calm', 'bus', 'pier']);

// ---------- khu, giá ----------
/** chia thành phố lúc đầy thành ô vuông. Nút đường không bao giờ thêm bớt nên khu của một chỗ không đổi cả đời */
const grids = new WeakMap<World, { g: number; x: number; y: number; w: number; h: number }>();
const gridOf = (w: World) => { let q = grids.get(w); if (!q) { const N = w.map.art.nodes, X = N.map((n) => n.at[0]), Y = N.map((n) => n.at[1]), x = Math.min(...X), y = Math.min(...Y); q = { g: Math.max(2, Math.round(Math.sqrt(N.length / 14))), x, y, w: Math.max(1, Math.max(...X) - x), h: Math.max(1, Math.max(...Y) - y) }; grids.set(w, q); } return q; };
export const wards = (w: World): number => gridOf(w).g ** 2;
export const wardAt = (w: World, x: number, y: number): number => { const q = gridOf(w), f = (v: number) => clamp(Math.floor(v * q.g), 0, q.g - 1); return f((y - q.y) / q.h) * q.g + f((x - q.x) / q.w); };
const far = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
/** giá đất ở một chỗ: gần giữa phố, gần chỗ xanh thì đắt, sát xưởng khói thì rẻ */
export const worth = (w: World): ((x: number, y: number) => number) => {
  const C = w.places[tagged(w, 'hall')[0]], smoky = w.places.filter((p) => !p.closed && p.org >= 0 && (PIECE[p.kind]?.smoke ?? 0) > 0), green = tagged(w, 'green').map((i) => w.places[i]);
  return (x, y) => { const p = { x, y }; let v = 135 - Math.min(70, far(p, C) / 9); for (const s of smoky) if (far(p, s) < 170) v *= 1 - 0.22 * PIECE[s.kind].smoke!; if (green.some((g) => far(p, g) < 160)) v *= 1.12; return Math.round(v); };
};
export const appraise = (w: World): void => { const f = worth(w); for (const p of w.places) if (!p.gone) p.val = f(p.x, p.y); };
/** căn rộng thì đắt hơn; nhà của thành phố cho thuê rẻ */
export const rentOf = (w: World, pl: Pick<Place, 'val' | 'cond' | 'phase' | 'own' | 'cap'>): number => 6 * w.civ.rentK * clamp(lv(w, 'rentup'), 0.62, 1.25) * (pl.val / 100) * (0.55 + 0.45 * pl.cond) * (1 + 0.05 * pl.phase) * (pl.own === -1 ? 0.6 : 1) * clamp(0.6 + 0.1 * pl.cap, 0.7, 1.3);
/** bán được bao nhiêu: mười năm tiền thuê */
export const priceOf = (w: World, pl: Pick<Place, 'val' | 'cond' | 'phase' | 'own' | 'cap'>): number => rentOf(w, { ...pl, cond: 1 }) * 10 * YEAR_DAYS;
/** căn nào người thuê được: nhà nghỉ của người nơi khác không tính */
export const supply = (w: World): { flats: number; free: number; coming: number } => { let flats = 0, free = 0; for (const i of tagged(w, 'home')) { const p = w.places[i]; if (p.closed || p.cond < 0.3) continue; flats++; if (!p.hhs.length) free++; } return { flats, free, coming: w.civ.sites.reduce((s, x) => s + Math.max(0, x.homes), 0) }; };

// ---------- chủ nhà ----------
/** chủ nhà mất: nhà về vợ chồng, con cái, không có thì về thành phố */
export const passOn = (w: World, p: Person): void => {
  let heir = -2; for (const i of w.byTag.home) { const pl = w.places[i]; if (pl.own !== p.id) continue; if (heir === -2) heir = [p.spouse, ...p.kids, p.mom, p.dad].find((q) => q >= 0 && living(w.people[q]) && adult(w, w.people[q])) ?? -1; pl.own = heir; if (heir < 0) bump(w, 'nhà về thành phố'); }
};
/** chủ nhà dọn đi: bán lại cho người ngoài */
export const absent = (w: World, p: Person): void => { for (const i of w.byTag.home) if (w.places[i].own === p.id) w.places[i].own = -2; };
const pay = (w: World, own: number, x: number): void => { if (own >= 0) hhOf(w, w.people[own]).money += x; else if (own === -1) { w.town.cash += x; w.civ.bud.in.fees += x; } else ext(w, -x); };

// ---------- chỗ nào làm được gì ----------
const blockOf = (A: Art, s: Step | null): number => (!s ? -1 : 'block' in s ? s.block : 'lot' in s ? A.lots[s.lot].block : 'building' in s ? A.lots[A.buildings[s.building].lot].block : s.op === 'mark' ? A.marks[s.mark].block : -1);
const edgeOf = (s: Step | null): number => (s && 'edge' in s ? s.edge : -1);
/** khu và đường đang có việc chưa áp vào bản đồ: việc thứ hai ở đó tính trên bản đồ cũ thì sẽ sai */
const busy = (w: World): ((s: Step) => boolean) => { const A = w.map.art, P = w.civ.sites.filter((x) => x.step && (SHARED.has(x.op) || x.stage === 0)), B = new Set(P.map((x) => blockOf(A, x.step))), E = new Set(P.map((x) => edgeOf(x.step))), same = new Set(P.map((x) => JSON.stringify(x.step))); return (s) => { const b = blockOf(A, s), e = edgeOf(s); return (b >= 0 && B.has(b)) || (e >= 0 && E.has(e)) || same.has(JSON.stringify(s)); }; };
/** lô trống dựng được ngay */
export const freeLots = (w: World): Art['lots'] => { const A = w.map.art, no = busy(w); return A.lots.filter((l) => !l.gone && l.building < 0 && A.blocks[l.block].open && A.blocks[l.block].zone !== 'pier' && !no({ op: 'build', lot: l.id, kind: 'home', floors: 1 })); };
/** còn đất để dựng thêm: lô trống, hay ruộng kề phố */
export const roomLeft = (w: World): boolean => freeLots(w).length > 0 || frontier(w.map.art).length > 0;
const ask = (w: World, n: Need): Option[] => { const no = busy(w); return options(w.map.art, n).filter((o) => !no(o.step)); };
const spotOf = (w: World, s: Step): { x: number; y: number } => { const A = w.map.art, b = blockOf(A, s), v = 'lot' in s ? A.lots[s.lot].at : 'building' in s ? A.buildings[s.building].at : s.op === 'mark' ? A.marks[s.mark].at : edgeOf(s) >= 0 ? A.edges[edgeOf(s)].path[0] : null; if (v) return { x: v[0], y: v[1] }; if (b < 0) return w.places[tagged(w, 'hall')[0]]; const P = A.blocks[b].poly; return { x: P.reduce((t, p) => t + p[0], 0) / P.length, y: P.reduce((t, p) => t + p[1], 0) / P.length }; };
/** công trình lớn phải do `art` tìm đất; còn lại là nhà mặt phố, dựng trên lô nào đủ bề ngang */
const BIG = new Set<string>(['hall', 'worship', 'hospital', 'school', 'police', 'fire', 'factory', 'depot', 'inn', 'tavern', 'market']), YARD = new Set<string>(['plaza', 'park', 'graveyard']), FLOORS: Record<string, number> = { office: 4, workshop: 1 };
/** mọi cách có được một chỗ kiểu `site`, chưa nói tiền */
export const waysFor = (w: World, site: string, ward = -1): Option[] => {
  const A = w.map.art, near = (L: Option[]): Option[] => { if (ward < 0) return L; const M = L.filter((o) => { const p = spotOf(w, o.step); return wardAt(w, p.x, p.y) === ward; }); return M.length ? M : L; };
  if (YARD.has(site)) return near(ask(w, { zones: [site as Zone] })); if (site === 'pier') return ask(w, { piers: A.piers.filter((p) => !p.open && p.kind === 'wharf').map((p) => p.id) });
  if (site === 'station' || site === 'stadium') return ask(w, { marks: A.marks.filter((m) => m.sub === site && !m.built && m.phase <= A.phase).map((m) => m.id) });
  if (BIG.has(site)) return near(ask(w, { civic: [site as Kind] })); if (!['shop', 'eatery', 'workshop', 'office'].includes(site)) return [];
  const Z: Partial<Record<Zone, number>> = site === 'workshop' ? { industry: 5, mixed: 1, homes: 0.2, core: 0.2 } : site === 'office' ? { core: 4, mixed: 1 } : { core: 3, mixed: 3, homes: 1, industry: 0.3 };
  const L = freeLots(w).filter((l) => l.plan.sub !== 'row' && fits(A, site as Kind, l.plan.w)).map((l): Option => ({ step: { op: 'build', lot: l.id, kind: site as Kind, floors: FLOORS[site] ?? 2 }, homes: 0, jobs: 1, lose: 0, w: Z[A.blocks[l.block].zone] ?? 0 })).filter((o) => o.w > 0);
  return near(L.length ? L : ask(w, { jobs: 40 }).filter((o) => 'kind' in o.step && o.step.kind === site));
};
/** mặt bằng trống đúng kiểu, đang không ai sửa */
export const vacantSpace = (w: World, site: string): number[] => w.byTag.empty.filter((i) => { const p = w.places[i]; return p.site === site && p.kind !== 'home' && p.closed && p.job < 0 && p.cond > 0.2 && p.fire < 0; });
/** tiền dựng một chỗ, theo bề thế của toà */
const GRAND: Record<string, number> = { hall: 3600, hospital: 3000, station: 3400, stadium: 4200, school: 2600, worship: 2600, factory: 2200, office: 2000, pier: 1800, police: 1500, fire: 1500, depot: 1500, market: 1500, plaza: 900, park: 700, graveyard: 500 };
const SMALL = ['shop', 'eatery', 'workshop', 'office'];
/** Kiếm một chỗ kiểu `site`: mặt bằng trống đúng kiểu (`reuse` là phần lần chịu dùng lại), không thì dựng mới, không nữa thì đổi mặt tiền một toà nhỏ đang bỏ không. null: hết chỗ */
export const seekSpace = (w: World, site: string, ward: number, reuse: number, u: (k: number) => number): { step: Step | null; place: number; cost: number } | null => {
  const V = vacantSpace(w, site), fit = () => ({ step: null, place: V[Math.floor(u(1) * V.length)], cost: 700 }); if (V.length && u(0) < reuse) return fit();
  const L = waysFor(w, site, ward); if (L.length) { const { step } = drawn(L, (x) => x.w, u(2)); return { step, place: -1, cost: step.op === 'open' ? ROAD_COST.street : (GRAND[site] ?? 1000) }; } if (V.length) return fit(); if (!SMALL.includes(site)) return null;
  const A = w.map.art, no = busy(w), X = w.byTag.empty.filter((i) => { const p = w.places[i]; return p.b >= 0 && p.site !== site && SMALL.includes(p.site) && p.kind !== 'home' && p.job < 0 && p.fire < 0 && p.cond > 0.2 && !A.buildings[p.b].work && fits(A, site as Kind, A.lots[A.buildings[p.b].lot].w) && !no({ op: 'convert', building: p.b, kind: site as Kind }); }); if (!X.length) return null;
  const at = X[Math.floor(u(1) * X.length)]; return { step: { op: 'convert', building: w.places[at].b, kind: site as Kind }, place: at, cost: 900 };
};
/** thành phố dựng nhà cho thuê rẻ: chọn đất rẻ trước. Trả về các công trường đã mở, gộp lại đủ `n` căn hay hết chỗ thì thôi */
export const cityHomes = (w: World, n: number, client: number, ev: number, u: (k: number) => number): number[] => {
  const out: number[] = [], f = worth(w); for (let k = 0; k < 8 && n > 0; k++) {
    const O = ask(w, { homes: n }).filter((o) => o.step.op === 'build' && o.homes > 0); if (!O.length) break; let b = O[0], s = Infinity; for (let i = 0; i < 4; i++) { const o = O[Math.floor(u(k * 5 + i) * O.length)], p = spotOf(w, o.step), x = f(p.x, p.y) / (1 + 0.15 * o.homes); if (x < s) { s = x; b = o; } }
    const q = breakGround(w, { step: b.step, kind: 'home', client, own: -1, ev, cost: homeCost(b.homes, 'floors' in b.step ? b.step.floors : 2), homes: b.homes }); if (!q) break; out.push(q.id); n -= b.homes;
  } return out;
};
/** gieo theo trọng số */
export const drawn = <T>(L: T[], k: (x: T) => number, u: number): T => { let r = u * L.reduce((s, x) => s + k(x), 0); for (const x of L) if ((r -= k(x)) < 0) return x; return L[L.length - 1]; };

// ---------- đường ----------
/** đoạn đông xe nhất mà còn nới ra được */
export const jammed = (w: World): number => { const A = w.map.art, no = busy(w); let b = -1, s = 3; for (const e of A.edges) { const x = loadOf(w, e.id) / e.road; if (e.open && e.cars && x > s / 6.4 && wider(A, e.id) && !no({ op: 'widen', edge: e.id })) { s = x * 6.4; b = e.id; } } return b; };
export const bridgeSite = (w: World): number => { const A = w.map.art, no = busy(w); let b = -1, s = -1; for (const e of A.edges) { if (!e.bridge || e.open || A.marks.some((m) => m.sub === 'bridge' && m.edge === e.id) || no({ op: 'bridge', edge: e.id }) || !(nodeOn(A, e.a) && nodeOn(A, e.b))) continue; const k = roll(w, e.id, R.org, 33); if (k > s) { s = k; b = e.id; } } return b; };
export const roadStep = (w: World, op: 'widen' | 'bridge' | 'street' | 'bus' | 'calm'): Step | null => {
  const A = w.map.art; switch (op) {
    case 'widen': { const e = jammed(w); return e < 0 ? null : { op, edge: e }; } case 'bridge': { const e = bridgeSite(w); return e < 0 ? null : { op, edge: e }; }
    case 'street': return nextBlock(w, 'homes'); case 'bus': { const r = A.buses.find((x) => !x.open); return r && A.phase >= 2 && !w.civ.sites.some((x) => x.op === 'bus') ? { op, route: r.id } : null; }
    case 'calm': { const E = A.edges.filter((e) => e.open && e.cars).sort((a, b) => loadOf(w, b.id) - loadOf(w, a.id) || a.id - b.id).slice(0, 6).map((e) => e.id); return ask(w, { busy: E }).find((o) => o.step.op === 'calm')?.step ?? null; }
  }
};
/** mở khu đất kề phố nào: gần giữa thành phố trước */
const nextBlock = (w: World, zone: Zone): Step | null => { const O = ask(w, { zones: [zone] }).filter((o) => o.step.op === 'open'); return O.length ? O[Math.floor(roll(w, w.steps.length, R.org, 34) * Math.min(O.length, 3))].step : null; };
export const ROAD_COST = { widen: 1500, bridge: 3400, street: 2200, bus: 2400, calm: 500 } as const;

// ---------- công trường ----------
export interface Order { step: Step | null; kind: string; client: number; ev: number; cost: number; place?: number; own?: number; homes?: number }
/** Mở công trường. Tiền trả dần theo công thợ, nên người trả hết tiền giữa chừng thì công trình đứng lại. null: chỗ này là chỗ duy nhất của một việc công, chưa phá được */
export const breakGround = (w: World, o: Order): Site | null => {
  const c = w.civ, H = o.step && !SHARED.has(o.step.op as 'open') ? hits(w, o.step) : []; if (H.some((b) => sole(w, b))) { bump(w, 'vướng chỗ duy nhất'); return null; }
  const s: Site = { id: c.nSite++, op: o.step ? (o.step.op as Site['op']) : 'fit', step: o.step, kind: o.kind, place: o.place ?? -1, b: -1, own: o.own ?? (o.client >= 0 ? w.hhs[o.client].who.find((i) => adult(w, w.people[i])) ?? -2 : o.client === -1 ? -1 : -2), homes: o.homes ?? 0, need: Math.max(20, o.cost / RATE), done: 0, stage: 0, cost: o.cost * lv(w, 'buildcost'), paid: 0, client: o.client, ev: o.ev, t0: w.t, clear: -1 };
  const B = new Set([...H, ...(o.step?.op === 'raise' ? [o.step.building] : [])]); for (const p of w.places) if (!p.gone && (p.id === s.place || B.has(p.b))) p.job = s.id; c.sites.push(s); bump(w, `mở ${s.op}`); return s;
};
/** ai trả: hộ, thành phố (-1), người ngoài (-2), chỗ làm (-10 - số hiệu) */
const purse = (w: World, client: number): number => (client >= 0 ? (w.hhs[client].who.length ? w.hhs[client].money : 0) : client === -1 ? w.town.cash : client === -2 ? 1e9 : w.orgs[-10 - client].dead ? 0 : w.orgs[-10 - client].cash);
const charge = (w: World, client: number, x: number): void => { if (client >= 0) w.hhs[client].money -= x; else if (client === -1) { w.town.cash -= x; w.civ.bud.out.works += x; } else if (client === -2) ext(w, x); else w.orgs[-10 - client].cash -= x; };
/** một ca của thợ xây đổ vào công trường mở sớm nhất còn tiền. Chưa dọn xong chỗ thì thợ chỉ cắm mốc rồi đi làm chỗ khác */
export const workOn = (w: World, o: Org, h: number): void => {
  let left = h * lv(w, 'buildv'); const c = w.civ;
  for (const s of c.sites) {
    if (left <= 0) break; const top = s.need * (s.step && !SHARED.has(s.op) && s.stage === 0 ? AT[1] : 1); if (s.done >= top) continue;
    const use = Math.min(left, top - s.done), fee = (use / s.need) * s.cost; if (purse(w, s.client) < fee + 30) continue;
    charge(w, s.client, fee); s.paid += fee; o.cash += fee * 0.68; ext(w, -fee * 0.32); s.done += use; left -= use;
  }
};
/** việc sửa vặt: tiền tới một đội thợ, phần vật liệu mua ngoài */
export const labour = (w: World, x: number): void => { const t = tagged(w, 'works').map((i) => w.orgs[w.places[i].org]).filter((o) => o && !o.dead); if (t.length) { t[Math.floor(roll(w, t.length, R.org, 31) * t.length)].cash += x * 0.62; ext(w, -x * 0.38); } else ext(w, -x); };
const close = (w: World, s: Site): void => { w.civ.sites.splice(w.civ.sites.indexOf(s), 1); for (const p of w.places) if (p.job === s.id) p.job = -1; };

/** áp một việc vào bản đồ, báo cho phần vẽ. Nơi mới thuộc về người trả tiền */
const put = (w: World, step: Step, ev: number, s: Site | null): number[] => {
  const d = reshape(w, step, ev), f = d.added.length ? worth(w) : null; for (const i of d.added) { const p = w.places[i]; p.ward = wardAt(w, p.x, p.y); p.val = f!(p.x, p.y); p.own = s ? s.own : -1; p.job = s && p.closed && p.b >= 0 ? s.id : -1; }
  if (s && d.b >= 0) s.b = d.b; tell(w, { at: w.t, ev, step }); return d.opened;
};
/** thành phố sang chặng mới: nhà dựng từ nay theo kiểu mới */
export const setPhase = (w: World, phase: Phase, ev: number): void => { if (phase <= w.map.art.phase) return; put(w, { op: 'phase', phase }, ev, null); w.era = artEra(w.map.art); };
/** mua lại nhà sắp phá: chủ cũ được trả tiền, người thuê thì phải đi */
const buyOut = (w: World, s: Site, B: number[]): void => { for (const p of w.places) if (B.includes(p.b) && p.kind === 'home' && p.own !== s.own) { const x = priceOf(w, p) * 0.9 * p.cond; charge(w, s.client, x); pay(w, p.own, x); p.own = s.own; } };
/** mỗi ngày: công trường nào tới mốc thì dọn chỗ, khởi công, lên giai đoạn, xong */
export const settleSites = (w: World): void => {
  for (const s of [...w.civ.sites]) {
    if (!s.step) { if (s.done >= s.need) { close(w, s); finish(w, s, []); } else stalled(w, s); continue; }
    if (SHARED.has(s.op)) { if (s.done < s.need) stalled(w, s); else if (ready(w, s.step)) { put(w, s.step, s.ev, s); close(w, s); finish(w, s, []); } continue; }
    if (s.stage === 0) {
      if (s.done < AT[1] * s.need - 1e-6) { stalled(w, s); continue; } const H = hits(w, s.step); if (H.some((b) => sole(w, b))) { bump(w, 'vướng chỗ duy nhất'); close(w, s); continue; }
      if (s.clear < 0) { s.clear = w.t; if (s.op !== 'convert' && s.op !== 'raze') buyOut(w, s, H); } for (const b of H) vacate(w, b, s.ev, s.op === 'convert');
      if (!ready(w, s.step)) { if (w.t - s.clear > YEAR) bump(w, 'dọn mãi không xong'); continue; } put(w, s.step, s.ev, s); s.stage = 1; if ('building' in s.step) s.b = s.step.building; continue;
    }
    if (s.done < AT[(s.stage + 1) as 2] * s.need - 1e-6) { stalled(w, s); continue; } const step: Step = { op: 'stage', building: s.b }; if (!ready(w, step)) continue; const open = put(w, step, s.ev, s); s.stage++; if (s.stage === 4) { close(w, s); finish(w, s, open); }
  }
};
/** hết tiền giữa chừng quá hai năm: nhà chưa khởi công thì thôi, đã khởi công thì người ngoài mua lại làm tiếp */
const stalled = (w: World, s: Site): void => {
  if (w.t - s.t0 <= 2 * YEAR || purse(w, s.client) >= 60 || SHARED.has(s.op)) return; const e = emit(w, 'stall', s.client >= 0 ? w.hhs[s.client].who.slice(0, 1) : [], s.place, [['debt', 2, s.client >= 0 ? w.hhs[s.client].brokeEv : -1]], [s.ev], (100 * s.done) / s.need, s.kind); bump(w, 'công trình dở dang'); s.t0 = w.t; s.ev = e;
  if (s.stage === 0 && s.clear < 0) close(w, s); else { for (const p of w.places) if (p.job === s.id && p.own === s.own) p.own = -2; s.client = s.own = -2; }
};
const mainOf = (w: World, open: number[]): Place | undefined => open.map((i) => w.places[i]).find((p) => p.kind !== 'home');
const finish = (w: World, s: Site, open: number[]): void => {
  const who = s.client >= 0 ? w.hhs[s.client].who.slice(0, 1) : [], yrs = (w.t - s.t0) / YEAR, boss = w.town.mayor >= 0 ? [w.town.mayor] : []; bump(w, `xong ${s.op}`); w.civ.rev++;
  if (SHARED.has(s.op)) { emit(w, 'road', boss, -1, [], [s.ev], yrs, s.op === 'open' ? 'street' : s.op); if (s.op === 'open' && s.kind) onward(w, s); return; }
  if (!s.step) { const pl = w.places[s.place]; if (pl.org >= 0) convert(w, pl, s.kind, s.ev); else if (!pl.gone) openVenue(w, pl, s.kind, s.own, emit(w, 'built', who, pl.id, [], [s.ev], yrs, s.kind)); return; }
  const first = mainOf(w, open) ?? w.places[open[0] ?? w.places.findIndex((p) => p.b === s.b)], at = first?.id ?? -1; for (const i of open) { const p = w.places[i]; p.phase = w.map.art.phase; p.cond = 1; p.idle = w.t; p.rent = rentOf(w, p); }
  if (s.op === 'raze') { emit(w, 'razed', [], s.place, [], [s.ev], yrs, s.kind || 'home'); return; }
  if (s.op === 'raise') { for (const p of w.places) if (p.b === s.b && !p.gone) p.cond = 1; emit(w, 'raised', who, at, [], [s.ev], w.map.art.buildings[s.b].floors, s.kind); return; }
  if (s.op === 'convert') { const pl = mainOf(w, open); if (!pl) return; if (pl.org >= 0) convert(w, pl, s.kind, s.ev); else openVenue(w, pl, s.kind, s.own, emit(w, 'built', who, pl.id, [], [s.ev], yrs, s.kind)); return; }
  const e = emit(w, 'built', who, at, [], [s.ev], yrs, s.kind || (w.map.art.buildings[s.b]?.sub ?? '')), pl = mainOf(w, open); if (pl && s.kind && s.kind !== 'home') openVenue(w, pl, s.kind, s.own, e);
};
/** mở phố mới là để có đất dựng một chỗ: đất đã có thì dựng luôn, việc cũ theo dõi cả công trường mới */
const onward = (w: World, s: Site): void => {
  const q = seekSpace(w, venue(w, s.kind).site, -1, 0, (k) => roll(w, s.id, R.org, 340 + k)), e = w.log.length - 1; if (!q || q.step?.op === 'open') return;
  const n = breakGround(w, { ...q, kind: s.kind, client: s.client, own: s.own, ev: e }); if (n) for (const a of w.civ.acts) if (a.sites.includes(s.id)) a.sites.push(n.id);
};
/** tên biển hiệu theo thời của món, tránh trùng với nơi đang có */
const nameFor = (w: World, kind: string): string => { const v = venue(w, kind), ph = PIECE[kind]?.phase ?? 0, used = new Set(w.places.filter((p) => !p.closed).map((p) => p.name)), s = signFor(ph < 2 ? 'medieval' : ph < 4 ? 'modern' : 'future', PIECE[kind]?.sign ?? kind, w.places.length, w.seed, used); if (s) return s; if (!v.names?.length) return v.name; for (let k = 0; k < v.names.length; k++) { const n = v.names[Math.floor(roll(w, w.places.length, R.name, k) * v.names.length)]; if (!used.has(n)) return n; } return v.names[Math.floor(roll(w, w.places.length, R.name) * v.names.length)]; };
const untag = (w: World, pl: Place): void => { for (const k in w.byTag) { const i = w.byTag[k].indexOf(pl.id); if (i >= 0) w.byTag[k].splice(i, 1); } };
const sign = (w: World, pl: Place, kind: string): void => { const v = venue(w, kind); untag(w, pl); pl.kind = kind; pl.closed = false; pl.cond = 1; pl.phase = PIECE[kind].phase; pl.name = nameFor(w, kind); (w.byTag[v.tag] ??= []).push(pl.id); };
/** mở cửa ở một mặt bằng trống */
export const openVenue = (w: World, pl: Place, kind: string, owner: number, ev: number): Org => {
  sign(w, pl, kind); pl.shut = 0; pl.job = -1; const v = venue(w, kind), cash = v.income === 'public' || v.income === 'none' ? 0 : 500; if (cash && owner >= 0) { const h = hhOf(w, w.people[owner]), own = clamp(h.money * 0.5, 0, cash); h.money -= own; ext(w, cash - own); } else if (cash) ext(w, cash);
  return foundOrg(w, pl.id, kind, owner >= 0 ? owner : -1, ev, cash);
};
/** đổi kiểu tại chỗ: người cũ giữ việc nếu hợp, không hợp thì mất việc vì món mới */
export const convert = (w: World, pl: Place, kind: string, ev: number): void => {
  const o = pl.org >= 0 ? w.orgs[pl.org] : null, v = venue(w, kind), was = pl.kind, e = emit(w, 'converted', o && o.owner >= 0 ? [o.owner] : [], pl.id, [], [ev], 0, `${was}>${kind}`); bump(w, 'đổi kiểu'); sign(w, pl, kind); if (!o) return;
  o.kind = kind; const old = o.posts.filter((x) => x.who >= 0).map((x) => w.people[x.who]).sort((a, b) => (b.id === o.owner ? 9 : b.exp) - (a.id === o.owner ? 9 : a.exp)), posts: Org['posts'] = [], n = w.alive.length;
  for (const d of v.posts) { const m = d.n + (d.per100 ? Math.round((Math.min(n, v.per) / 100) * d.per100) : 0); for (let i = 0; i < m; i++) posts.push({ role: d.role, wage: d.wage, shift: d.shifts[i % d.shifts.length], off: v.rest ? 5 : (posts.length * 5) % 6, who: -1, ev: e, since: w.t }); }
  const out: Person[] = []; for (const p of old) { const i = posts.findIndex((x) => x.who < 0 && p.edu >= (v.posts.find((d) => d.role === x.role)!.edu ?? 0)); if (i < 0) { out.push(p); continue; } posts[i].who = p.id; p.post = i; }
  const keep = o.posts; o.posts = posts.concat(keep.filter((x) => out.some((p) => p.id === x.who))); for (const p of out) p.post = o.posts.findIndex((x) => x.who === p.id); for (const p of out) jobless(w, p, 'laid', [['machine', 3, e]], e); o.posts = o.posts.slice(0, posts.length);
  for (const i of [...pl.occ]) { const p = w.people[i]; if (p.act === 'work' && p.org !== o.id) { p.tok++; later(w, 60, J.act, i, p.tok); } }
};

// ---------- mỗi mùa: ai xây gì ở đâu ----------
export const market = (w: World): void => {
  const c = w.civ, S = supply(w), v = S.free / Math.max(1, S.flats); // chủ nhà nhìn số căn trống mà ra giá
  // căn trống đẩy giá, nhưng người thuê cạn tiền thì chủ không nâng được nữa, đông người cạn quá thì phải hạ
  let n = 0, out = 0; for (const h of w.hhs) if (h.who.length && w.places[h.home].kind === 'home') { n++; if (h.money < 0) out++; }
  c.rentK = clamp(c.rentK * (1 + clamp(Math.max(Math.min(0.035, (0.07 - v) * 0.55), -0.012 - 0.12 * Math.max(0, lv(w, 'landtax') - 1)) - 0.14 * Math.max(0, out / Math.max(1, n) - 0.14), -0.05 - 0.1 * Math.max(0, lv(w, 'landtax') - 1), 0.035)), 0.5, 4);
  for (const i of w.byTag.home) { const pl = w.places[i]; pl.rent = rentOf(w, pl); if (pl.hhs.length) pl.idle = w.t; }
  develop(w, S); expand(w, v); upkeep(w, v);
};
/** hết lô trống mà nhà vẫn thiếu: thành phố kẻ thêm phố ra đất hoang, hết đất bên này thì mới nhìn sang bên kia sông */
const expand = (w: World, v: number): void => {
  const c = w.civ; if (v > 0.1 || freeLots(w).length > 2 + w.alive.length / 150 || c.sites.some((s) => s.op === 'open' || s.op === 'bridge') || w.town.cash < 3200) return;
  const A = w.map.art, lack = !freeLots(w).some((l) => A.blocks[l.block].zone === 'industry') && roll(w, w.steps.length, R.org, 35) < 0.3, step = nextBlock(w, lack ? 'industry' : roll(w, w.steps.length, R.org, 36) < 0.35 ? 'mixed' : 'homes') ?? roadStep(w, 'bridge'); if (!step) { bump(w, 'hết đất hoang'); return; }
  const op = step.op === 'open' ? 'street' : 'bridge', e = emit(w, 'site', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, [['noland', 2, c.issues.find((i) => i.level === 'city' && i.state !== 'closed' && (i.prob === 'no-roof' || i.prob === 'high-rent'))?.ev ?? -1]], [c.recent.come?.at(-1) ?? c.recent.born?.at(-1) ?? -1], 0, op); breakGround(w, { step, kind: '', client: -1, ev: e, cost: ROAD_COST[op] });
};
/** tiền xây bấy nhiêu căn, chồng tầng càng cao thì mỗi căn càng rẻ */
export const homeCost = (n: number, floors: number): number => n * HOURS * RATE * (1 - 0.03 * Math.min(10, floors));
/** người có tiền tính: tiền thuê mười năm có bù được tiền xây không. Lời thì chọn trong vài chỗ, chỗ lời hơn dễ được chọn hơn */
const develop = (w: World, S: { flats: number; free: number; coming: number }): void => {
  const c = w.civ, want = Math.ceil(S.flats * 0.075) + 1 - S.free - S.coming; if (want <= 0) return; let left = Math.min(want, 2 + Math.round(w.alive.length / 90)); const A = w.map.art, u = (k: number) => roll(w, k, R.org, 40), f = worth(w), top = 2 + Math.floor(lv(w, 'floors') + 0.01);
  // nhà nghỉ của người nơi khác: giá thuê lên thì chủ mở khoá cho thuê
  for (const i of [...w.byTag.empty]) { const p = w.places[i]; if (left <= 0) break; if (p.kind !== 'home' || p.job >= 0 || p.fire >= 0 || roll(w, i, R.org, 41) > 0.25) continue; untag(w, p); p.closed = false; p.idle = w.t; p.name = `${eraOf(w).home.names[0]} ${p.id + 1}`; p.rent = rentOf(w, p); w.byTag.home.push(i); left--; bump(w, 'mở nhà nghỉ'); }
  for (let n = 0; n < 6 && left > 0; n++) {
    const O = ask(w, { homes: left }).filter((o) => o.homes > 0 && o.step.op !== 'open' && !('floors' in o.step && o.step.floors > top)).map((o) => {
      const p = spotOf(w, o.step), val = f(p.x, p.y), all = o.homes + o.lose, fl = 'floors' in o.step ? o.step.floors : 2, lost = o.lose * priceOf(w, { val, cond: 1, phase: A.phase, own: -2, cap: 4 }) * 0.8, cost = homeCost(all, fl) * (o.step.op === 'raise' ? 1.12 : 1);
      return { ...o, cost, lost, gain: (rentOf(w, { val, cond: 1, phase: A.phase, own: -2, cap: 4 }) * all * 10 * YEAR_DAYS) / (cost * lv(w, 'buildcost') + lost) };
    }).filter((o) => o.gain > 1.05); if (!O.length) return;
    const pick = drawn(O, (o) => (o.gain - 1) * o.w, u(6 * n)), b = pick.step.op === 'raise' ? pick.step.building : -1, flat = b >= 0 ? w.places.find((p) => p.b === b && p.kind === 'home') : undefined, owner = flat ? flat.own : -9, need = pick.cost * lv(w, 'buildcost') + pick.lost;
    if (owner === -1) continue; const boss = owner >= 0 ? w.people[owner] : richest(w, need * 0.45, u(6 * n + 1)), out = (c.tech.rail?.share ?? 0) > 0.5 && u(6 * n + 2) < 0.35; if (!boss && !out && owner !== -2) { bump(w, 'thiếu người bỏ vốn'); continue; } const able = !!boss && hhOf(w, boss).money >= need * 0.3; if (boss && !able && !out) continue;
    const client = boss && able && owner !== -2 ? hhOf(w, boss).id : -2, why: Why[] = [['rent', Math.round(pick.gain * 10) / 10, c.recent.come?.at(-1) ?? -1]]; if (boss && client >= 0) why.push(['ambition', 1 + boss.tr.ambition, boss.trBy.ambition ?? -1]);
    const e = emit(w, 'site', client >= 0 ? [boss!.id] : [], flat?.id ?? -1, why, [], pick.homes, b >= 0 ? 'raise' : 'build'); if (breakGround(w, { step: pick.step, kind: 'home', client, ev: e, cost: pick.cost, homes: pick.homes, ...(client >= 0 ? { own: boss!.id } : {}) })) left -= pick.homes;
  }
};
const richest = (w: World, need: number, u: number): Person | null => { const a: Person[] = []; for (const h of w.hhs) if (h.who.length && h.money > need) { const p = h.who.map((i) => w.people[i]).find((x) => adult(w, x)); if (p) a.push(p); } if (!a.length) return null; a.sort((x, y) => hhOf(w, y).money * (0.4 + y.tr.ambition) - hhOf(w, x).money * (0.4 + x.tr.ambition)); return a[Math.floor(u * Math.min(a.length, 6))]; };
/** nhà cũ đi mỗi năm một ít. Chủ còn tiền và còn thấy lời thì sửa; cả toà bỏ trống lâu mà nát thì phá */
const upkeep = (w: World, v: number): void => {
  const k = lv(w, 'decay'), cap = lv(w, 'rentup') < 0.9, cost = 70 * lv(w, 'buildcost'), dead = new Map<number, boolean>();
  for (const i of [...w.byTag.home]) {
    const pl = w.places[i]; if (pl.closed || pl.job >= 0) { dead.set(pl.b, false); continue; } pl.cond = Math.max(0.08, pl.cond - 0.0062 * k * (pl.hhs.length ? 1 : 1.9)); const u = roll(w, i, R.org, 36);
    dead.set(pl.b, dead.get(pl.b) !== false && !pl.hhs.length && !pl.occ.length && w.t - pl.idle > 3 * YEAR && (pl.cond < 0.35 || v > 0.13)); if (pl.cond > 0.55) continue; const own = pl.own >= 0 ? hhOf(w, w.people[pl.own]) : null;
    if (pl.hhs.length && u < (cap ? 0.05 : 0.3) && (own ? own.money > cost * 1.5 : pl.own === -1 ? w.town.cash > 2000 : true)) { if (own) own.money -= cost; else if (pl.own === -1) { w.town.cash -= cost; w.civ.bud.out.works += cost; } else ext(w, cost); labour(w, cost); pl.cond = 0.92; bump(w, 'sửa nhà'); }
  }
  let n = w.civ.sites.filter((s) => s.op === 'raze').length; for (const [b, yes] of dead) {
    if (!yes || n >= 4 || b < 0 || w.map.art.buildings[b].work || roll(w, b, R.org, 37) > 0.35 || w.places.some((p) => p.b === b && p.kind !== 'home' && !p.gone)) continue; const pl = w.places.find((p) => p.b === b && p.kind === 'home')!, step: Step = { op: 'raze', building: b }; if (busy(w)(step)) continue; n++;
    const e = emit(w, 'site', [], pl.id, [['empty', 2, w.civ.recent.leave?.at(-1) ?? w.civ.recent.die?.at(-1) ?? -1]], [], 0, 'raze'), own = pl.own >= 0 ? hhOf(w, w.people[pl.own]) : null; breakGround(w, { step, kind: 'home', place: pl.id, client: own && own.money > 300 ? own.id : pl.own === -2 ? -2 : -1, ev: e, cost: 160 });
  }
};
/** người thuê đủ tiền thì mua luôn căn đang ở */
export const buyHome = (w: World, hh: Household): void => {
  const pl = w.places[hh.home]; if (pl.kind !== 'home' || (pl.own >= 0 && w.people[pl.own].hh === hh.id)) return; const cost = priceOf(w, pl); if (hh.money < cost * 1.25 || roll(w, hh.id, R.org, 38) > 0.12) return;
  const head = hh.who.find((i) => adult(w, w.people[i])); if (head === undefined) return; hh.money -= cost; pay(w, pl.own, cost); pl.own = head; bump(w, 'mua nhà');
};
