// Chuyện đời thường của cả ba thời, loại và câu lấy từ danh mục của `world`. File này nói ba điều, còn đọc ghi trạng thái gì là dữ liệu ở catalog.ts:
//  1. THẺ: mỗi thẻ trạng thái (buồn, nợ, có con nhỏ, tuyết...) đo bằng gì trong thế giới, và do sự kiện nào mà ra.
//  2. CẢNH: ai đang làm gì, ở đâu thì chuyện đó mới xảy ra được. Hai người chỉ có chuyện với nhau khi đang ở cùng một nơi; chuyện đông người thì hẹn trước, tới giờ đếm ai có mặt thật.
//  3. GHI: thẻ ghi và thẻ xoá đổi lòng người, tiền, tay nghề ra sao.
// Không luật nào gọi tên luật khác, và không có nhánh cho thời kỳ: chúng nối nhau qua trạng thái.
import type { Act, Person, Place, Rel, Trait, Trip, Why, World } from './types.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS } from './types.ts';
import { gap, metres } from './city.ts';
import { whereIs } from './inside.ts';
import { CATALOG, type Row } from './catalog.ts';
import { KINDS } from './kinds.ts';
import { go, invite, summon } from './life.ts';
import { comeBack, vacant } from './home.ts';
import { adult, affOf, age, at, causes, close, day, drunk, emit, eraOf, fav, feel, hhOf, hour, J, kin, living, night, orChance, orgAt, promote, R, rel, restDay, roll, season, tagged, venue, weigh, worst } from './world.ts';

const ROW = new Map<string, Row>(CATALOG.map((r) => [r.id, r]));
/** chuyện làm người ta mang ơn, chuyện làm người ta có tiếng */
export const KIND_ACT = new Set(CATALOG.filter((r) => r.ghi.includes('on')).map((r) => r.id));
const FAME = new Set(['hero', 'contest', 'promo', 'mayor', ...CATALOG.filter((r) => r.ghi.includes('nentieng')).map((r) => r.id)]);
const FEAR = new Set(['theft', 'fire', 'spread', 'murder', 'brawl', 'crash', 'storm', 'ruin']), NEW = new Set(['moved', 'come', 'back', 'wed', 'hire', 'open']);
const cash = (w: World, p: Person): number => hhOf(w, p).money;
const mem = (w: World, p: Person, ok: (k: string) => boolean, v = 0, least = 6): number | undefined => { let s = least, e: number | undefined; for (const m of p.mem) if ((!v || m.v === v) && ok(w.log[m.e].k)) { const x = weigh(m, w.t); if (x > s) { s = x; e = m.e; } } return e; };
const live = (w: World, ids: number[]): Person[] => ids.filter((i) => i >= 0).map((i) => w.people[i]).filter(living);
/** ai sống trên con phố này */
const street = (w: World, road: number): Person[] => w.map.onEdge[road].flatMap((i) => w.places[i].hhs.flatMap((h) => w.hhs[h].who)).map((i) => w.people[i]);
const homeOf = (w: World, p: Person): Place => w.places[hhOf(w, p).home];
const next = (w: World, p: Person, q: Person): boolean => p.hh !== q.hh && homeOf(w, p).road === homeOf(w, q).road;
const grand = (w: World, a: Person, b: Person): boolean => [b.mom, b.dad].some((i) => i >= 0 && (w.people[i].mom === a.id || w.people[i].dad === a.id));
const kid = (w: World, p: Person, lo: number, hi: number): boolean => { const a = age(w, p); return a >= lo && a < hi; };
/** chuyện trong ngày của cả thành phố: hội hè */
const feastNow = (w: World): number | undefined => { for (let i = w.log.length - 1; i >= 0 && w.log[i].t > w.t - 1.2 * DAY; i--) if (w.log[i].k === 'feast') return i; return undefined; };

// ---------- 1. THẺ ----------
/** số hiệu sự kiện đã sinh ra trạng thái; -1: có mà không do sự kiện nào; -2: do buổi nhậu đang dở; undefined: không có */
type Tag = (w: World, p: Person, q: Person | null, pl: Place) => number | undefined;
const yes = (b: boolean, e = -1): number | undefined => (b ? e : undefined);
const TAGS: Record<string, Tag> = {
  buon: (w, p) => { const m = worst(p, w.t); return m && weigh(m, w.t) > 12 ? m.e : undefined; },
  vui: (w, p) => mem(w, p, () => true, 1, 10),
  say: (w, p) => yes(drunk(p, w.t) > 0.35 && p.booze !== null, -2),
  met: (w, p) => yes(p.need.rest < 34 || p.stress > 52, worst(p, w.t)?.e ?? -1),
  quen: (_w, p, q) => { if (!q) return -1; const r = p.rel.get(q.id); return r && r.fam > 12 ? r.by : undefined; },
  than: (_w, p, q) => { if (!q) return -1; const r = p.rel.get(q.id); return r && (r.kind === 'friend' || r.aff > 38) ? r.by : undefined; },
  on: (w, p, q) => { if (!q) return mem(w, p, (k) => KIND_ACT.has(k), 1); const r = p.rel.get(q.id)?.by ?? -1, s = q.rel.get(p.id)?.by ?? -1; return [r, s].find((e) => e >= 0 && KIND_ACT.has(w.log[e].k)); },
  bimat: (w, p, q) => { const e = q ? p.rel.get(q.id)?.by ?? -1 : -1; return e >= 0 && ROW.get(w.log[e].k)?.ghi.includes('bimat') ? e : undefined; },
  yeu: (_w, p) => (p.lover >= 0 ? p.loveEv : p.crush >= 0 ? p.rel.get(p.crush)?.by ?? -1 : undefined),
  doi: (_w, p) => yes(p.lover >= 0, p.loveEv),
  cuoi: (w, p) => mem(w, p, (k) => k === 'wed', 1),
  con: (w, p) => yes(!adult(w, p) || hhOf(w, p).who.some((i) => kid(w, w.people[i], 0, 14))),
  gia: (w, p) => yes(hhOf(w, p).who.some((i) => age(w, w.people[i]) > 62)),
  no: (w, p) => yes(hhOf(w, p).brokeEv >= 0 || cash(w, p) < 0, hhOf(w, p).brokeEv),
  du: (w, p) => yes(cash(w, p) > 380),
  om: (w, p, q) => { for (const x of q ? [q, p] : [p]) for (const i of hhOf(w, x).who) { const y = w.people[i], e = y.hurt?.ev ?? y.sick?.ev; if (e !== undefined && i !== p.id) return e; } return undefined; },
  mat: (w, p) => mem(w, p, (k) => k === 'die', -1),
  matnha: (w, p) => mem(w, p, (k) => k === 'evict' || k === 'ruin' || k === 'fire', -1),
  mocoi: (w, p) => yes(age(w, p) < 40 && [p.mom, p.dad].every((i) => i >= 0 && w.people[i].died >= 0)),
  so: (w, p) => mem(w, p, (k) => FEAR.has(k), -1) ?? p.know.find((e) => FEAR.has(w.log[e].k) && w.t - w.log[e].t < 6 * DAY),
  thatnghiep: (w, p) => yes(p.org < 0 && !p.retired && adult(w, p), p.idleEv),
  nentieng: (w, p) => mem(w, p, (k) => FAME.has(k), 1),
  thang: (w, p) => mem(w, p, (k) => k === 'won' || k === 'contest', 1),
  moi: (w, p) => mem(w, p, (k) => NEW.has(k), 1, 3) ?? yes(p.jobEv >= 0 && w.t - w.log[p.jobEv].t < YEAR / 2, p.jobEv),
  tainghe: (_w, p) => yes(p.exp > 10),
  hocgioi: (w, p) => mem(w, p, (k) => ROW.get(k)?.ghi.includes('hocgioi') ?? false, 1) ?? yes(p.edu > 0.62),
  hocdong: (w, _p, _q, pl) => yes(pl.occ.length > 0.7 * pl.cap && venue(w, pl.kind)?.tag === 'teach'),
  dongdoi: (_w, p) => { let n = 0; for (const r of p.rel.values()) if (r.kind === 'friend') n++; return yes(n > 2); },
  thucung: (w, p) => yes(hhOf(w, p).pet >= 0, hhOf(w, p).pet),
  xa: (w, p) => mem(w, p, (k) => k === 'leave', -1) ?? yes([p.mom, p.dad, ...p.kids].some((i) => i >= 0 && w.people[i].left >= 0 && w.people[i].died < 0)),
  dong: (_w, _p, _q, pl) => yes(pl.occ.length > Math.min(14, 0.5 * pl.cap)),
  vang: (_w, _p, _q, pl) => yes(pl.occ.length < 4),
  khan: (w) => yes(w.town.market < 0.96, w.town.marketEv), dat: (w) => yes(w.town.market < 0.96, w.town.marketEv),
  re: (w) => yes(w.town.market > 1.04, w.town.marketEv), viecnhieu: (w) => yes(w.town.market > 1.04, w.town.marketEv),
  quydu: (w) => yes(w.town.cash > 20 * w.alive.length),
  doanket: (w) => yes(w.town.bondEv >= 0 && w.t - w.log[w.town.bondEv].t < YEAR, w.town.bondEv),
  batman: (w) => yes(w.town.anger > 15 && w.town.angerEv >= 0, w.town.angerEv),
  tuyet: (w) => yes(w.town.weather === 'snow'), nong: (w) => yes(season(w.t) === 1 && w.town.weather === 'clear'),
  le: (w) => feastNow(w), chatcho: (w) => yes(vacant(w) < 0),
  itcon: (w) => yes(w.alive.filter((i) => age(w, w.people[i]) < 15).length < 0.17 * w.alive.length),
};
const MULT = 1.7, CAP = 6;
/** Đọc thẻ của một loại. null: thiếu trạng thái phải có. `m`: dễ xảy ra gấp mấy lần; `by`: sự kiện của thẻ phải có, thẻ làm dễ hơn thì vào `why` */
const read = (w: World, r: Row, p: Person, q: Person | null, pl: Place, skip: readonly string[] = []): { m: number; why: Why[]; by: number[] } | null => {
  let m = 1; const why: Why[] = [], by: number[] = [];
  for (const k of r.can) { if (skip.includes(k)) continue; const e = TAGS[k](w, p, q, pl); if (e === undefined) return null; if (e >= 0) by.push(e); }
  if (r.mot.length && !skip.includes(r.mot[0])) { let any = false; for (const k of r.mot) { const e = TAGS[k](w, p, q, pl); if (e !== undefined) { any = true; why.push([k, MULT, e]); } } if (!any) return null; }
  for (const k of r.de) { const e = TAGS[k]?.(w, p, q, pl); if (e !== undefined) { m *= MULT; why.push([k, MULT, e]); } }
  return { m: Math.min(m, CAP), why, by };
};
/** thời kỳ có, hay chưa có, thứ mà loại này cần; và đang đúng mùa */
const fitsEra = (w: World, r: Row): boolean => (!r.khi || r.khi.every((k) => eraOf(w).has.includes(k.replace('!', '')) !== (k[0] === '!'))) && (!r.mua || r.mua.includes(season(w.t)));

// ---------- 3. GHI ----------
const SOFT = new Set(['met', 'friend', ...CATALOG.map((r) => r.id)]); SOFT.delete('so-no-cho'); // nợ chưa trả thì không chuyện nào che đi được
/** nguyên nhân mới nhất của một quan hệ. Không đè lên chuyện nặng (thù, chia tay, cưới): các luật khác còn đọc nó */
const mark = (w: World, r: Rel, e: number): void => { if (r.by < 0 || SOFT.has(w.log[r.by].k)) r.by = e; };
const warm = (w: World, a: Person, b: Person, e: number, aff: number, fam: number): void => { const r = rel(w, a, b); r.aff = Math.min(100, r.aff + aff); r.fam = Math.min(100, r.fam + fam); r.t = w.t; mark(w, r, e); };
/** nỗi buồn, nỗi sợ nhẹ đi */
const ease = (w: World, p: Person, ok: (k: string) => boolean): void => { for (const m of p.mem) if (m.v < 0 && ok(w.log[m.e].k)) m.w *= 0.65; p.stress = Math.max(0, p.stress - 8); };
/** Ghi sổ rồi ghi trạng thái. `who[0]`, `who[1]` là {0}, {1} của câu kể. `owe`: người mang ơn đứng thứ mấy trong `who` */
const tell = (w: World, r: Row, who: number[], where: number, why: Why[], by: number[], x = 0, owe = 1): number => {
  const P = live(w, who), a = P[0], full = why.map((y) => (y[2] === -2 ? ([y[0], y[1], promote(w, a)] as Why) : y)), e = emit(w, r.id, who.slice(0, 8), where, causes(full, ...by).length ? full : orChance(full), by, x), W = KINDS[r.id].w, has = (k: string) => r.ghi.includes(k), pair = r.cast.length > 1;
  P.forEach((p, i) => { if (r.v > 0.3) feel(w, p, e, 1, W * (i < Math.max(1, r.cast.length) ? 0.8 : 0.4)); });
  if (has('than') || has('quen') || has('doanket')) { const G = P.slice(0, 7), d = has('than') ? 10 : 5; for (const p of G) for (const q of G) if (p !== q) warm(w, p, q, e, d, d); }
  if (has('on') && P.length > 1) { const o = P[owe] ?? P[1]; for (const p of owe && pair ? P.slice(0, 1) : P.filter((y) => y !== o).slice(0, 6)) warm(w, o, p, e, 14, 6); }
  if (has('gian') && P[1] && affOf(P[1], a.id) < 40 && roll(w, P[1].id, R.daily, 71) < 0.45 * P[1].tr.temper) { const s = rel(w, P[1], a); s.aff = Math.max(-100, s.aff - 16); mark(w, s, e); }
  if (has('nentieng')) for (const i of w.places[Math.max(0, homeOf(w, a).id)].occ.concat(where >= 0 ? w.places[where].occ : [])) if (i !== a.id) { const s = w.people[i].rel.get(a.id); if (s) s.aff = Math.min(100, s.aff + 6); }
  if (has('tainghe')) { if (adult(w, a)) a.exp += 1; a.edu = Math.min(1, a.edu + 0.04); }
  if (has('bimat') && P[1]) for (const [p, q] of [[a, P[1]], [P[1], a]]) mark(w, rel(w, p, q), e);
  if (has('thucung')) hhOf(w, a).pet = e;
  if (has('doanket')) { w.town.bondEv = e; w.town.anger = Math.max(0, w.town.anger - 6); }
  if (r.xoa.includes('buon')) ease(w, a, () => true);
  if (r.xoa.includes('so')) for (const p of P) ease(w, p, (k) => FEAR.has(k));
  return e;
};
const pay = (w: World, from: Person, to: Person, x: number): void => { hhOf(w, from).money -= x; const h = hhOf(w, to); h.money += x; if (h.brokeEv >= 0 && h.money > 60) h.brokeEv = -1; };

// ---------- 2a. CẢNH: xảy ra ngay lúc hai người nói chuyện, hay lúc một người vừa xong việc ----------
interface Scene {
  id: string; /** xác suất mỗi lần đúng cảnh, chưa nhân thẻ và tính nết. Đo bằng _tools/do-canh.ts */ k: number; tr?: Trait; owe?: number; /** thẻ mà `who` đã tự xét */ skip?: readonly string[];
  who: (w: World, p: Person, q: Person, pl: Place) => (Person | undefined)[] | null; by?: (w: World, a: Person, b: Person, pl: Place) => number; x?: (w: World, a: Person, b: Person) => number; then?: (w: World, e: number, a: Person, b: Person, pl: Place) => void;
}
const staff = (w: World, pl: Place, p: Person): boolean => p.act === 'work' && p.org >= 0 && w.orgs[p.org].at === pl.id;
const buyer = (p: Person): boolean => p.act === 'shop' || p.act === 'eat' || p.act === 'drink';
const pupil = (w: World, p: Person): boolean => p.act === 'study' && !adult(w, p);
const fresh = (w: World, a: Person, b: Person, id: string): boolean => { const e = a.rel.get(b.id)?.by ?? -1; return e < 0 || w.log[e].k !== id || w.t - w.log[e].t > 2 * YEAR; };
/** ai đang đi bộ ngang trước cửa nhà này */
const passer = (w: World, pl: Place): Person | undefined => street(w, pl.road).find((q) => { if (q.trip < 0 || !adult(w, q) || w.trips.get(q.trip)!.mode !== 'walk') return false; const s = whereIs(w, q); return 'xy' in s && gap({ x: s.xy[0], y: s.xy[1] }, pl) < 45; });
/** món nợ a còn thiếu b: được giúp tiền, được cho mua chịu */
const debt = (w: World, a: Person, b: Person): number => { const e = a.rel.get(b.id)?.by ?? -1, L = e >= 0 ? w.log[e] : null; return L && L.who[0] === b.id && L.x > 0 && ((L.k === 'aid' && L.n === 'cash') || L.k === 'so-no-cho') ? e : -1; };
const CHAT: Record<string, Scene[]> = {}, DONE: Record<string, Scene[]> = {};
const chat = (keys: string, s: Scene) => { for (const k of keys.split(' ')) (CHAT[k] ??= []).push(s); }, done = (keys: string, s: Scene) => { for (const k of keys.split(' ')) (DONE[k] ??= []).push(s); };

chat('home booze green food', { id: 'tam-su', k: 0.14, tr: 'social', who: (w, a, b) => (a.rel.get(b.id)?.kind === 'friend' && age(w, a) > 15 && age(w, b) > 15 && hour(w.t) > 16 && fresh(w, a, b, 'tam-su') ? [a, b] : null) });
chat('home', { id: 'le-nha-ben', k: 0.039, tr: 'social', who: (w, a, b, pl) => (restDay(w.t) && hhOf(w, a).home === pl.id && a.hh !== b.hh && (b.act === 'visit' || b.act === 'feast') && adult(w, a) && adult(w, b) && kin(w, a.id, b.id) !== 'lover' && !close(w, a, false).includes(b) ? [a, b] : null) });
chat('home green pray', { id: 'ong-ba-ke', k: 0.6, who: (w, a, b) => (grand(w, a, b) && kid(w, b, 4, 13) ? [a, b] : null) });
chat('home', { id: 'cong-thuc-ba', k: 0.066, who: (w, a, b) => (grand(w, a, b) && kid(w, b, 10, 24) && age(w, a) > 54 ? [a, b] : null), then: (_w, _e, _a, b) => { b.exp += 0.5; } });
chat('home', { id: 'buoc-lon', k: 0.0062, who: (w, a, b) => ((a.mom === b.id || a.dad === b.id) && kid(w, a, 5, 10) ? [a, b] : null) });
chat('home', { id: 'dat-ten', k: 0.056, who: (w, a, b) => (a.spouse === b.id && a.kids.some((i) => w.t - w.people[i].born < 2 * DAY) ? [a, b] : null), by: (w, a) => mem(w, a, (k) => k === 'born', 1) ?? -1 });
chat('home green', { id: 'do-dau', k: 0.041, tr: 'kind', skip: ['con'], who: (w, a, b) => { const m = [b.mom, b.dad].find((i) => i >= 0 && living(w.people[i]) && a.rel.get(i)?.kind === 'friend'); return m !== undefined && kid(w, b, 3, 12) && age(w, a) > 22 && a.hh !== b.hh && fresh(w, b, a, 'do-dau') ? [a, b] : null; }, by: (w, a, b) => a.rel.get([b.mom, b.dad].find((i) => i >= 0 && a.rel.get(i)?.kind === 'friend') ?? -1)?.by ?? -1 });
chat('home green', { id: 'thang-ba-nam', k: 0.005, owe: 0, who: (w, a, b) => (next(w, a, b) && adult(w, a) && adult(w, b) ? [a, b] : null) });
chat('home green food', { id: 'anh-em-gop-von', k: 0.0072, tr: 'ambition', who: (w, a, b) => (kin(w, a.id, b.id) === 'sibling' && a.hh !== b.hh && adult(w, a) && adult(w, b) && age(w, a) < 58 && cash(w, a) > 220 && cash(w, b) > 180 && a.tr.ambition > b.tr.ambition ? [a, b] : null), x: () => 150, then: (w, e, a, b) => { pay(w, b, a, 150); a.tr.ambition = Math.min(1, a.tr.ambition + 0.15); a.trBy.ambition = e; } }); // tiền dồn về một người đủ gan mở tiệm: luật mở tiệm sẽ đọc thấy
chat('home shop food green booze pray work', { id: 'tra-no', k: 0.6, tr: 'honest', skip: ['no'], who: (w, a, b) => { const e = debt(w, a, b); return e >= 0 && cash(w, a) > w.log[e].x + 160 ? [a, b] : null; }, by: debt, x: (w, a, b) => w.log[debt(w, a, b)].x, then: (w, e, a, b) => pay(w, a, b, w.log[e].x) });
chat('work', { id: 'tro-dua-xuong', k: 0.00094, tr: 'social', who: (w, a, b) => (a.org === b.org && age(w, a) < 55 ? [a, b] : null) });
chat('work', { id: 'doi-ca-giup', k: 0.0099, tr: 'kind', who: (w, a, b) => (a.org === b.org && a.te <= w.t && b.te > w.t + HOUR && w.orgs[a.org].posts[a.post].role === w.orgs[b.org].posts[b.post].role && b.unit < 0 && hhOf(w, b).home !== b.at && (TAGS.con(w, b, null, w.places[b.at]) !== undefined || TAGS.om(w, b, null, w.places[b.at]) !== undefined) ? [a, b] : null), then: (w, e, a, b, pl) => { invite(a, { t: w.t, end: Math.min(b.te, w.t + 3 * HOUR), at: pl.id, act: 'duty', ev: e }); summon(w, b, hhOf(w, b).home, 'home', e); } });
chat('study', { id: 'cuoi-trong-lop', k: 0.015, tr: 'social', who: (w, a, b) => (kid(w, a, 6, 19) && kid(w, b, 6, 19) && Math.abs(a.born - b.born) < 3 * YEAR ? [a, b] : null) });
chat('study', { id: 'la-thu-gio-hoc', k: 0.031, tr: 'brave', who: (w, a, b) => (kid(w, a, 12, 19) && kid(w, b, 12, 19) && Math.abs(a.born - b.born) <= 2 * YEAR && kid(w, a, 12, 18) === kid(w, b, 12, 18) && a.sex !== b.sex && kin(w, a.id, b.id) !== 'sibling' && affOf(a, b.id) > 5 && fresh(w, a, b, 'la-thu-gio-hoc') ? [a, b] : null), then: (w, e, a, b) => { warm(w, a, b, e, 14, 8); warm(w, b, a, e, 10, 8); } });
chat('study', { id: 'dung-ra-che', k: 0.029, tr: 'brave', skip: ['so', 'con'], who: (w, a, b) => (kid(w, a, 7, 19) && kid(w, b, 6, 19) && a.tr.brave > 0.45 && b.tr.brave < 0.5 && b.stress > 15 && affOf(a, b.id) > -5 ? [a, b] : null), by: (w, _a, b) => worst(b, w.t)?.e ?? -1, then: (w, _e, _a, b) => ease(w, b, () => true) });
chat('shop food booze', { id: 'khach-quen', k: 0.037, who: (w, a, b, pl) => { const r = a.rel.get(b.id); return staff(w, pl, b) && buyer(a) && adult(w, a) && r !== undefined && r.fam > 24 && r.aff > 5 && fresh(w, a, b, 'khach-quen') ? [a, b] : null; } });
chat('shop', { id: 'mon-cuoi', k: 0.055, who: (w, a, b) => (a.act === 'shop' && b.act === 'shop' && a.hh !== b.hh ? [a, b] : null) });
chat('shop', { id: 'mac-ca', k: 0.093, tr: 'social', who: (w, a, b, pl) => (a.act === 'shop' && staff(w, pl, b) ? [a, b] : null) });
chat('shop food', { id: 'so-no-cho', k: 0.53, tr: 'kind', skip: ['quen'], who: (w, a, b, pl) => (staff(w, pl, a) && buyer(b) && adult(w, b) && cash(w, b) < 45 && (b.rel.get(a.id)?.fam ?? 0) > 10 && affOf(a, b.id) > -5 && debt(w, b, a) < 0 ? [a, b] : null), by: (w, a, b) => (hhOf(w, b).brokeEv >= 0 ? hhOf(w, b).brokeEv : a.rel.get(b.id)?.by ?? -1), x: () => 40, then: (w, _e, _a, b, pl) => { const o = orgAt(w, pl); if (o) o.cash -= 40; hhOf(w, b).money += 40; } });
chat('shop green food', { id: 'xach-do-giup', k: 0.0036, tr: 'kind', skip: ['gia'], who: (w, a, b) => (kid(w, a, 12, 50) && age(w, b) > 63 && a.hh !== b.hh && kin(w, a.id, b.id) !== 'child' ? [a, b] : null) });
chat('green home', { id: 'choi-co', k: 0.0004, who: (w, a, b, pl) => (adult(w, a) && adult(w, b) && a.hh !== b.hh && a.spouse !== b.id && hour(w.t) > 9 && (pl.kind === 'home' || w.town.weather === 'clear') ? [a, b] : null) });
// dắt con tới trường, gặp lại người từng dạy mình: trường mình từng học, và người đó đã đứng lớp từ hồi ấy
chat('teach', { id: 'tro-cu-ve', k: 0.6, skip: ['on'], who: (w, a, b, pl) => (adult(w, a) && a.act !== 'work' && staff(w, pl, b) && a.careN > 60 && b.jobEv >= 0 && w.log[b.jobEv].t < a.born + 16 * YEAR && b.born < a.born - 12 * YEAR && fresh(w, a, b, 'tro-cu-ve') ? [a, b] : null), by: (_w, _a, b) => b.jobEv });

// quay lại đúng chỗ mình từng mua chịu, nay có tiền
done('shop/shop food/eat', { id: 'tra-no', k: 0.6, tr: 'honest', skip: ['no'], who: (w, a, _q, pl) => { const b = pl.occ.map((i) => w.people[i]).find((q) => staff(w, pl, q) && debt(w, a, q) >= 0); return b && cash(w, a) > w.log[debt(w, a, b)].x + 60 ? [a, b] : null; }, by: debt, x: (w, a, b) => w.log[debt(w, a, b)].x, then: (w, e, a, b, pl) => { const o = orgAt(w, pl); hhOf(w, a).money -= w.log[e].x; if (o) o.cash += w.log[e].x; } });
done('home/eat', { id: 'nau-chay', k: 0.0024, who: (w, a) => (kid(w, a, 16, 32) && !hhOf(w, a).who.some((i) => age(w, w.people[i]) > age(w, a) + 14) ? [a, ...live(w, [a.spouse])] : null) });
done('home/home', { id: 'nuoi-thu', k: 0.0002, tr: 'kind', who: (w, a) => (age(w, a) > 9 && hhOf(w, a).pet < 0 && cash(w, a) > 40 ? [a] : null) });
done('home/home', { id: 'trong-cay', k: 0.0011, who: (w, a) => (adult(w, a) && (season(w.t) === 0 || season(w.t) === 2) && w.town.weather === 'clear' && !night(w.t) ? [a] : null) });
done('home/home', { id: 'ngoi-hien', k: 0.017, tr: 'social', who: (w, a, _q, pl) => { if (!adult(w, a) || season(w.t) === 3 || w.town.weather !== 'clear' || hour(w.t) < 15.5 || hour(w.t) > 21) return null; const b = passer(w, pl); return b && b.hh !== a.hh ? [a, b] : null; } });
done('home/home', { id: 'tre-khoi-nghiep', k: 0.023, tr: 'ambition', who: (w, a, _q, pl) => { if (!kid(w, a, 7, 14) || w.town.weather !== 'clear' || night(w.t)) return null; const b = passer(w, pl); return b && b.hh !== a.hh ? [a, b] : null; }, then: (w, _e, a, b) => pay(w, b, a, 4) });
done('home/home', { id: 'thu-cung-lac', k: 0.0044, owe: 0, who: (w, a, _q, pl) => { if (hhOf(w, a).pet < 0 || age(w, a) < 8 || night(w.t)) return null; const b = passer(w, pl); return b && b.hh !== a.hh ? [a, b] : null; } });
done('home/home', { id: 'thu-cho-nguoi-xa', k: 0.01, skip: ['xa'], who: (w, a) => { if (!adult(w, a)) return null; for (const [i, r] of a.rel) { const q = w.people[i]; if (q.left >= 0 && q.died < 0 && (r.aff > 28 || q.id === a.mom || q.id === a.dad || a.kids.includes(i)) && w.t - q.left > 0.3 * YEAR) return [a, q]; } return null; }, by: (w, a, b) => mem(w, a, (k) => k === 'leave', -1) ?? a.rel.get(b.id)?.by ?? -1 });
done('green/stroll', { id: 'cau-ca', k: 0.00087, who: (w, a) => (age(w, a) > 11 && w.town.weather === 'clear' && season(w.t) !== 3 ? [a] : null) });
done('shop/shop', { id: 'an-thu', k: 0.0082, who: (w, a) => (age(w, a) > 11 ? [a] : null) });
done('shop/stay food/stay', { id: 'em-be-duoi-ban', k: 0.0044, who: (w, a) => (kid(w, a, 3, 8) ? [a] : null) });
done('food/eat booze/drink', { id: 'quan-dong', k: 0.6, who: (w, _a, _q, pl) => { if (pl.occ.length < Math.min(12, 0.4 * pl.cap)) return null; const s = pl.occ.map((i) => w.people[i]).find((x) => staff(w, pl, x)); return s ? [s] : null; }, x: (w, a) => w.places[a.at].occ.length, then: (w, _e, _a, _b, pl) => { const o = orgAt(w, pl); if (o) o.cash += 30; } });
done('teach/study', { id: 'hoc-gioi', k: 0.0058, tr: 'duty', skip: ['con'], who: (w, a) => (kid(w, a, 8, 19) && a.edu > 0.25 + (age(w, a) - 6) * 0.03 ? [a] : null), then: (w, e, a) => { for (const p of live(w, [a.mom, a.dad])) feel(w, p, e, 1, 16); } });
done('teach/study', { id: 'hoc-bong', k: 0.012, tr: 'duty', who: (w, a) => (kid(w, a, 13, 19) && w.town.cash > 500 && cash(w, a) < 600 ? [a] : null), x: () => 120, then: (w, _e, a) => { w.town.cash -= 120; hhOf(w, a).money += 120; a.edu = Math.min(1, a.edu + 0.05); } });
done('teach/study', { id: 'kich-truong', k: 0.0033, tr: 'social', who: (w, a, _q, pl) => (kid(w, a, 7, 19) ? [a, ...mates(w, a, pl, 5)] : null) });
done('teach/study', { id: 'ban-banh-gay-quy', k: 0.0038, tr: 'duty', skip: ['con'], who: (w, a) => (kid(w, a, 8, 19) ? [a] : null) });
// tan học kéo nhau ra quán: hẹn thật, nên cả bọn đi thật
done('teach/study', { id: 'tan-truong', k: 0.12, tr: 'social', skip: ['con'], who: (w, a, _q, pl) => { if (hour(w.t) < 14 || !kid(w, a, 9, 19)) return null; const g = mates(w, a, pl, 4).filter((q) => age(w, q) > 8 && !q.appts.length); return g.length > 1 ? [a, ...g] : null; }, then: (w, e, a) => { const s = fav(w, a, 'food', (x, y) => metres(w.map, x, y)); if (s >= 0) for (const i of w.log[e].who) invite(w.people[i], { t: w.t + 60, end: w.t + 1.6 * HOUR, at: s, act: 'eat', ev: e }); } });
done('work', { id: 'bua-trua-chung', k: 0.012, tr: 'social', who: (w, a, _q, pl) => { const g = pl.occ.map((i) => w.people[i]).filter((q) => q !== a && q.org === a.org && q.act === 'work').slice(0, 5); return g.length > 2 ? [a, ...g] : null; } });
done('work', { id: 'thanh-tho-gioi', k: 0.029, tr: 'duty', who: (_w, a) => (a.exp > 9 && a.exp < 11.5 && a.slack < 1 ? [a] : null) });
/** đơn hàng lớn còn mới: để lâu quá thì không ai còn thưởng vì nó */
const busy = (w: World, o: { demand: number; demandEv: number }): boolean => o.demand > 1 && w.t - w.log[o.demandEv].t < 1.5 * YEAR;
done('work', { id: 'thuong-mua', k: 0.0051, skip: ['dong'], who: (w, a) => { const o = w.orgs[a.org]; return season(w.t) > 1 && o.owner !== a.id && o.cash > 900 && (busy(w, o) || w.town.market > 1) ? [a, ...live(w, o.posts.map((x) => x.who)).filter((q) => q !== a).slice(0, 5)] : null; }, by: (w, a) => { const o = w.orgs[a.org]; return busy(w, o) ? o.demandEv : w.town.marketEv; }, x: () => 40, then: (w, e, a) => { for (const i of w.log[e].who) { w.orgs[a.org].cash -= 40; hhOf(w, w.people[i]).money += 40; } } });
// mỗi sáng, từng người lớn
done('day', { id: 'gop-hui', k: 0.015, owe: 0, skip: ['quen'], who: (w, a) => { if (hhOf(w, a).brokeEv < 0 || cash(w, a) > 60) return null; const g = giver(w, a); return g.length > 3 ? [a, ...g] : null; }, by: (w, a) => hhOf(w, a).brokeEv, x: (w, a) => 14 * giver(w, a).length, then: (w, _e, a) => { for (const q of giver(w, a)) pay(w, q, a, 14); } });
done('day', { id: 'gui-tien-ve', k: 0.0096, tr: 'kind', who: (w, a) => { if (cash(w, a) < 420) return null; const b = live(w, [a.mom, a.dad, ...a.kids, ...sibs(w, a)]).find((q) => q.hh !== a.hh && adult(w, q) && cash(w, q) < 70 && affOf(a, q.id) > 0); return b ? [a, b] : null; }, by: (w, _a, b) => hhOf(w, b).brokeEv, x: () => 80, then: (w, _e, a, b) => pay(w, a, b, 80) });
done('back', { id: 'hat-ve-khuya', k: 0.0088, tr: 'social', who: (w, a, _q, pl) => { if (!night(w.t) || drunk(a, w.t) < 0.25) return null; const b = street(w, pl.road).find((q) => q.hh !== a.hh && age(w, q) > 13 && q.act !== 'sleep' && (q.trip >= 0 || q.at === hhOf(w, q).home)); return b ? [a, b] : null; } });

const mates = (w: World, a: Person, pl: Place, n: number): Person[] => pl.occ.map((i) => w.people[i]).filter((q) => q !== a && pupil(w, q) && affOf(a, q.id) > 0 && Math.abs(q.born - a.born) < 4 * YEAR).sort((x, y) => affOf(a, y.id) - affOf(a, x.id) || x.id - y.id).slice(0, n);
const sibs = (w: World, p: Person): number[] => [...new Set([p.mom, p.dad].filter((i) => i >= 0).flatMap((i) => w.people[i].kids))].filter((i) => i !== p.id);
const giver = (w: World, a: Person): Person[] => { const s: Person[] = []; for (const [i, r] of a.rel) { const q = w.people[i]; if (r.fam > 10 && living(q) && q.hh !== a.hh && adult(w, q) && cash(w, q) > 120 && affOf(q, a.id) > 5 && !s.some((y) => y.hh === q.hh)) s.push(q); if (s.length > 7) break; } return s; };

/** Mỗi lần chỉ xét một cảnh trong những cảnh có thể có ở đây, xác suất nhân bù lại: gần như mọi lần chỉ tốn một lần gieo số */
const attempt = (w: World, L: Scene[] | undefined, p: Person, q: Person | null, pl: Place): void => {
  if (!L) return; const u = roll(w, p.id, R.daily, q ? q.id + 1 : 0) * L.length, i = Math.floor(u), s = L[i], left = (u - i) / L.length; if (left >= s.k * CAP * 1.5) return;
  const r = ROW.get(s.id)!; if (!fitsEra(w, r)) return;
  const v = s.who(w, p, q!, pl) ?? (q ? s.who(w, q, p, pl) : null); if (!v) return;
  const [a, b] = v as Person[], d = read(w, r, a, b ?? null, pl, s.skip); if (!d) return;
  const t = s.tr ? 0.5 + a.tr[s.tr] : 1; if (left >= s.k * d.m * t || mem(w, a, (k) => k === r.id, 0, 0) !== undefined) return;
  if (s.tr && t > 1.15) d.why.push([s.tr, Math.round(t * 10) / 10, a.trBy[s.tr] ?? -1]);
  const by = s.by?.(w, a, b, pl) ?? -1, x = s.x?.(w, a, b) ?? 0, e = tell(w, r, v.map((y) => y!.id), pl.id, d.why, [by, ...d.by], x, s.owe); s.then?.(w, e, a, b, pl);
};
const tagOf = (w: World, pl: Place): string => (pl.kind === 'home' ? 'home' : venue(w, pl.kind).tag);
/** hai người vừa trò chuyện xong */
export const smallTalk = (w: World, p: Person, q: Person, pl: Place): void => attempt(w, CHAT[staff(w, pl, p) && staff(w, pl, q) ? 'work' : pupil(w, p) && pupil(w, q) ? 'study' : tagOf(w, pl)], p, q, pl);
/** một người vừa xong một việc */
export const smallThing = (w: World, p: Person, pl: Place, act: Act): void => attempt(w, DONE[staff(w, pl, p) ? 'work' : `${tagOf(w, pl)}/${act}`], p, null, pl);
/** đi nhậu về tới nhà */
export const homeward = (w: World, p: Person, trip: Trip): void => { if (trip.from >= 0 && trip.mode === 'walk' && p.at === hhOf(w, p).home && tagOf(w, w.places[trip.from]) === 'booze') attempt(w, DONE.back, p, null, w.places[p.at]); };
export const smallMorning = (w: World, p: Person): void => {
  if (p.at < 0 || p.act === 'jail' || p.act === 'patient') return; attempt(w, DONE.day, p, null, w.places[p.at]);
  // ngày nghỉ thì có nhà đưa con về thăm ông bà
  if (restDay(w.t) && p.appts.length < 2) { const o = live(w, [p.mom, p.dad]).find((q) => q.hh !== p.hh && q.at >= 0 && homeOf(w, q).kind === 'home'); if (o && roll(w, p.id, R.daily, 7) < 0.1 + 0.25 * p.tr.kind) { const t = (day(w.t) * 24 + 10.5) * HOUR; for (const x of [p, ...live(w, p.kids).filter((k) => k.hh === p.hh && kid(w, k, 7, 18))]) invite(x, { t, end: t + 2.5 * HOUR, at: homeOf(w, o).id, act: 'visit', ev: -1 }); } }
  // khá lên rồi thì tối nay mang tiền sang trả người từng giúp
  if (cash(w, p) > 300 && !p.appts.length && roll(w, p.id, R.daily, 6) < 0.1) for (const i of p.rel.keys()) { const q = w.people[i], e = debt(w, p, q); if (e >= 0 && living(q) && q.hh !== p.hh && w.log[e].k === 'aid') { const t = day(w.t) * DAY + 18.2 * HOUR; for (const x of [p, q]) invite(x, { t, end: t + HOUR, at: hhOf(w, q).home, act: 'visit', ev: e }); break; } }
};
/** tới giờ học mà rẽ đi chỗ khác. Trả về true nếu đã đi */
export const truant = (w: World, p: Person, d: number): boolean => {
  const r = ROW.get('tron-hoc')!, c = read(w, r, p, null, w.places[p.at], ['con'])!, g = fav(w, p, 'green', (x, y) => metres(w.map, x, y)); if (g < 0 || g === p.at || w.town.weather !== 'clear' || roll(w, p.id, R.daily, 5) > 0.006 * c.m * (1.5 - p.tr.duty)) return false;
  p.skipDay = d; go(w, p, g, 'stroll', tell(w, r, [p.id], p.at, c.why, c.by)); return true;
};

// ---------- 2b. HẸN: chuyện đông người. Sáng ra có người đứng ra hẹn, tới giờ ai tới thật mới tính ----------
export interface Gathering { id: string; at: number; t: number; who: number[]; /** mấy người đầu nhất định phải có mặt */ lead: number; need: number; by: number }
const near = (w: World, pl: Place, n: number, ok: (p: Person) => boolean): Person[] => w.alive.map((i) => w.people[i]).filter((p) => ok(p) && gap(homeOf(w, p), pl) < 160).sort((a, b) => gap(homeOf(w, a), pl) - gap(homeOf(w, b), pl) || a.id - b.id).slice(0, n);
/** hẹn mọi người tới `pl` lúc `h` giờ ngày `d`. `ask`: chỉ mời mấy người đầu, những người sau vốn đã ở đó */
const plan = (w: World, id: string, pl: number, d: number, h: number, stay: number, act: Act, who: Person[], lead: number, need: number, by: number, ask = who.length): void => {
  const t = d * DAY + h * HOUR; if (pl === undefined || pl < 0 || t < w.t || who.length < need || !fitsEra(w, ROW.get(id)!) || w.plans.some((g) => g.id === id && g.at === pl)) return;
  for (const p of who.slice(0, ask)) invite(p, { t, end: t + stay * HOUR, at: pl, act, ev: by }); w.plans.push({ id, at: pl, t: t + 0.7 * HOUR, who: who.map((p) => p.id), lead, need, by }); at(w, t + 0.7 * HOUR, J.meet, 0);
};
const THEN: Record<string, (w: World, e: number, P: Person[], pl: Place) => void> = {
  'lop-toi': (_w, _e, P) => { for (const p of P) p.edu = Math.min(1, p.edu + 0.05); }, 'vuon-chung': (_w, _e, _P, pl) => { pl.cond = 1; },
  'bat-tay': (w, e, [a, b]) => { for (const [p, q] of [[a, b], [b, a]]) { const r = rel(w, p, q); r.kind = 'none'; r.aff = Math.max(r.aff, 16); r.by = e; } },
};
/** tới giờ hẹn: đếm người có mặt. Thiếu người thì thôi, không có chuyện gì */
export const gathered = (w: World): void => {
  for (const g of w.plans.filter((x) => x.t <= w.t)) {
    w.plans.splice(w.plans.indexOf(g), 1); const pl = w.places[g.at], P = live(w, g.who).filter((p) => p.at === g.at && p.act !== 'sleep' && p.act !== 'patient' && p.act !== 'jail'), r = ROW.get(g.id)!;
    if (P.length < g.need || g.who.slice(0, g.lead).some((i, k) => P[k]?.id !== i) || (g.id === 'nha-hoang' && pl.hhs.length)) continue;
    const c = read(w, r, P[0], P[1] ?? null, pl, [...r.can, ...r.mot])!, e = tell(w, r, P.map((p) => p.id), g.at, c.why, [g.by], P.length); THEN[g.id]?.(w, e, P, pl);
  }
};
/** ngày nghỉ gần nhất, tính cả hôm nay */
const restNext = (w: World): number => { const d = day(w.t); return d + ((11 - (d % 6)) % 6); };
const pickOne = (w: World, salt: number, ok: (p: Person) => boolean): Person | undefined => { const n = w.alive.length, s = Math.floor(roll(w, -5, R.daily, salt) * n); for (let k = 0; k < n; k++) { const p = w.people[w.alive[(s + k) % n]]; if (p.at >= 0 && p.act !== 'jail' && p.act !== 'patient' && !p.hurt && ok(p)) return p; } return undefined; };
const clan = (w: World, p: Person): Person[] => { const near1 = [p.spouse, p.mom, p.dad, ...p.kids, ...sibs(w, p)], all = new Set(near1); for (const i of near1) if (i >= 0) { const q = w.people[i]; all.add(q.spouse); for (const k of q.kids) all.add(k); } all.delete(p.id); return live(w, [...all]).filter((q) => age(w, q) > 6); };
/** chủ nhà đang vui vì chuyện gì; không có thì vì phố đang đoàn kết */
/** đám cháy gần nhất mà đội cứu hoả đã dập, trong một năm trở lại */
const lastFire = (w: World): number => { for (let i = w.log.length - 1; i >= 0 && w.log[i]?.t > w.t - YEAR; i--) if (w.log[i].k === 'out' || w.log[i].k === 'saved') return i; return -1; };
const joy = (w: World, p: Person): number => TAGS.vui(w, p, null, homeOf(w, p)) ?? TAGS.doanket(w, p, null, homeOf(w, p)) ?? -1;
/** bao nhiêu người biết hay còn nhớ chuyện này */
const talk = (w: World, e: number): number => w.alive.filter((i) => w.people[i].know.includes(e) || w.people[i].mem.some((m) => m.e === e)).length;
/** chuyện có thể được hẹn mỗi sáng. Nhịp lấy thẳng từ danh mục (số lần mỗi năm cho 1.000 dân), nhân với số lần hẹn thì mới một lần thành (đo bằng _tools/do-canh.ts) */
const TRY: Record<string, number> = { 'com-ca-ngo': 1.8, 'hop-mat-ho': 3.5, 'bua-banh-cuu-hoa': 1.5, 'lop-toi': 1.4, 'vuon-chung': 2.3, 'nha-hoang': 1.6, 'hai-nha-gap': 3, 'bat-tay': 3, 'dung-bia': 3, 'doan-tu': 2 };
const HOST: Record<string, (w: World) => void> = {
  'com-ca-ngo': (w) => { const h = pickOne(w, 1, (p) => adult(w, p) && homeOf(w, p).kind === 'home'); if (h && season(w.t) !== 3) plan(w, 'com-ca-ngo', homeOf(w, h).id, restNext(w), 17, 3, 'feast', [h, ...street(w, homeOf(w, h).road).filter((q) => q !== h && age(w, q) > 6).slice(0, 28)], 1, 7, joy(w, h)); },
  'hop-mat-ho': (w) => { const h = pickOne(w, 2, (p) => age(w, p) > 45 && homeOf(w, p).kind === 'home' && clan(w, p).filter((q) => q.hh !== p.hh).length > 3); if (h) plan(w, 'hop-mat-ho', homeOf(w, h).id, restNext(w), 11, 3, 'feast', [h, ...clan(w, h).slice(0, 24)], 1, 5, TAGS.mat(w, h, null, homeOf(w, h)) ?? TAGS.vui(w, h, null, homeOf(w, h)) ?? -1); },
  'bua-banh-cuu-hoa': (w) => { const f = tagged(w, 'fire')[0], g = near(w, w.places[f], 22, (p) => age(w, p) > 6 && p.at >= 0); if (g.length) plan(w, 'bua-banh-cuu-hoa', f, restNext(w), 8, 1.6, 'feast', g, 0, 6, lastFire(w)); },
  'lop-toi': (w) => { const g = w.alive.map((i) => w.people[i]).filter((p) => p.at >= 0 && adult(w, p) && age(w, p) < 62 && !p.retired && (p.org < 0 || TAGS.mocoi(w, p, null, homeOf(w, p)) !== undefined) && p.edu < 0.6).sort((a, b) => a.edu - b.edu || a.id - b.id).slice(0, 10); if (g.length && !restDay(w.t)) plan(w, 'lop-toi', tagged(w, 'teach')[0], day(w.t), 19, 1.8, 'visit', g, 0, 3, g[0].idleEv); },
  'vuon-chung': (w) => { const lots = (w.byTag.empty ?? []).filter((i) => w.places[i].cond > 0.1), l = lots[Math.floor(roll(w, -5, R.daily, 3) * lots.length)]; if (l === undefined || season(w.t) > 1) return; const g = near(w, w.places[l], 14, (p) => adult(w, p) && age(w, p) < 74 && p.at >= 0); if (g.length) plan(w, 'vuon-chung', l, restNext(w), 8.5, 2, 'visit', g, 0, 4, joy(w, g[0])); },
  'nha-hoang': (w) => { const v = w.byTag.home.filter((i) => !w.places[i].hhs.length && !w.places[i].closed && w.places[i].cond > 0.3), l = v[Math.floor(roll(w, -5, R.daily, 4) * v.length)]; if (l !== undefined) plan(w, 'nha-hoang', l, day(w.t), 16.2, 2, 'visit', near(w, w.places[l], 8, (p) => kid(w, p, 8, 16) && p.at >= 0), 0, 3, -1); },
  'hai-nha-gap': (w) => { const a = pickOne(w, 5, (p) => p.lover >= 0 && p.spouse < 0 && adult(w, p) && w.t - w.log[p.loveEv].t > 2 * DAY && mem(w, p, (k) => k === 'hai-nha-gap') === undefined && live(w, [p.mom, p.dad]).length > 0); if (!a) return; const b = w.people[a.lover], old = live(w, [a.mom, a.dad, b.mom, b.dad]); plan(w, 'hai-nha-gap', homeOf(w, old[0]).id, restNext(w), 12, 2, 'visit', [a, b, ...old], 2, 3, a.loveEv); },
  // người nhà đi xa đã lâu, trong này có người nhớ và còn nhà trống: về hẳn. Hôm sau hai bên mới gặp nhau, xem REACT
  'doan-tu': (w) => { let far: Person | undefined; const a = pickOne(w, 6, (p) => adult(w, p) && (far = [p.mom, p.dad, ...p.kids, ...sibs(w, p)].filter((i) => i >= 0).map((i) => w.people[i]).find((q) => q.left >= 0 && q.died < 0 && w.t - q.left > YEAR && adult(w, q) && age(w, q) < 76)) !== undefined), v = a ? vacant(w, homeOf(w, a).id) : -1; if (a && far && v >= 0) comeBack(w, far, v, a.rel.get(far.id)?.by ?? TAGS.xa(w, a, null, homeOf(w, a)) ?? -1); },
  // hai người từng đứng hai phe: tranh ghế, hay bãi công
  'bat-tay': (w) => { for (let i = w.log.length - 1; i >= 0 && w.log[i]?.t > w.t - 2 * YEAR; i--) { const L = w.log[i], s = L.k === 'mayor' ? L.who : L.k === 'won' || L.k === 'broken' ? w.log[L.by[0]].who : [], [a, b] = live(w, s.slice(0, 2)); if (b && a.at >= 0 && b.at >= 0 && a.rel.get(b.id)?.by !== i && fresh(w, a, b, 'bat-tay')) { plan(w, 'bat-tay', tagged(w, 'hall')[0], day(w.t), 17.5, 1, 'visit', [a, b], 2, 2, i); return; } } },
  // người đã mất mà còn được nhắc: từng cứu người, từng đứng đầu thành phố
  'dung-bia': (w) => { for (const p of w.people) if (p.died >= 0 && p.died < w.t - 0.4 * YEAR && p.died > w.t - 1.9 * YEAR) { const f = mem(w, p, (k) => FAME.has(k), 1, 0); if (f === undefined) continue; const d = w.log.findIndex((e) => e && e.k === 'die' && e.who[0] === p.id); if (d >= 0 && !w.log.some((e) => e && e.k === 'dung-bia' && e.who[0] === p.id)) { w.town.bondEv = emit(w, 'dung-bia', [p.id], tagged(w, 'green')[0], [['nentieng', MULT, f]], [d]); return; } } },
};
/** chuyện hôm qua kéo theo chuyện hôm nay */
const REACT = (w: World, L: World['log'][number]): void => {
  const u = (k: number) => roll(w, L.id, R.daily, 20 + k), a = w.people[L.who[0]], d = day(w.t); if (!a || !living(a)) return;
  if (L.k === 'retire' && L.at >= 0 && w.places[L.at].org >= 0) plan(w, 'tiec-nghi-huu', L.at, restDay(w.t) ? d + 1 : d, 11, 1.5, 'visit', [a, ...live(w, w.orgs[w.places[L.at].org].posts.map((x) => x.who))], 1, 3, L.id, 1);
  if ((L.k === 'moved' || L.k === 'come') && adult(w, a) && u(0) < 0.8) { const b = street(w, homeOf(w, a).road).filter((q) => q.hh !== a.hh && adult(w, q) && q.at >= 0).sort((x, y) => y.tr.kind - x.tr.kind)[0]; if (b) plan(w, 'nha-moi-ve-ngo', homeOf(w, a).id, d, 18.3, 1, 'visit', [a, b], 2, 2, L.id); }
  if (L.k === 'back') { const b = live(w, [a.mom, a.dad, ...a.kids, ...sibs(w, a), ...[...a.rel].filter(([, r]) => r.aff > 30).map(([i]) => i)]).find((q) => q.hh !== a.hh && q.at >= 0 && age(w, q) > 8); if (b) plan(w, 'doan-tu', homeOf(w, a).id, d, 17.6, 1.5, 'visit', [a, b], 2, 2, L.id); }
  if ((L.k === 'theft' || L.k === 'murder' || L.k === 'fire') && L.at >= 0 && u(1) < 0.7) plan(w, 'tuan-dem', tagged(w, 'law')[0], d, 20.4, 1.2, 'visit', near(w, w.places[L.at], 4, (p) => adult(w, p) && age(w, p) < 66 && p.tr.brave > 0.45 && p.at >= 0), 2, 2, L.id);
};
/** gọi mỗi sáng, sau khi đã biết trời hôm nay thế nào */
export const daybreak = (w: World): void => {
  const n = w.alive.length / 1000, d = day(w.t);
  Object.keys(HOST).forEach((id, i) => { const r = ROW.get(id)!; if (roll(w, -6, R.daily, i) < (r.nhip * n * TRY[id] * (r.mua ? 4 / r.mua.length : 1)) / YEAR_DAYS) HOST[id](w); });
  for (let i = w.log.length - 1; i >= 0 && w.log[i].t > w.t - DAY; i--) REACT(w, w.log[i]);
  // đèn phố theo chuyện mà cả thành phố đang bàn, không theo chuyện riêng trong một nhà
  if (fitsEra(w, ROW.get('den-doi-mau')!) && roll(w, -6, R.daily, 30) < 0.3) { let big = -1, most = 0.03 * w.alive.length; for (let i = w.log.length - 1; i >= 0 && w.log[i].t > w.t - DAY; i--) { const K = KINDS[w.log[i].k], n = Math.abs(K.v) * K.w > 40 ? talk(w, i) : 0; if (n > most) { most = n; big = i; } } if (big >= 0) w.town.bondEv = emit(w, 'den-doi-mau', [], -1, [], [big]); }
  for (const i of w.alive) { const p = w.people[i], a = age(w, p); if (a >= 80 && a < 80 + 1 / YEAR_DAYS && p.at >= 0) plan(w, 'tiec-bat-ngo', homeOf(w, p).id, d, 17.8, 2.5, 'feast', [p, ...clan(w, p).slice(0, 16)], 1, 4, joy(w, p)); }
  if (d % YEAR_DAYS === YEAR_DAYS - 2 && roll(w, -6, R.daily, 31) < 0.8) { let s = 12, p: Person | null = null, e = -1; for (const i of w.alive) for (const m of w.people[i].mem) if (m.v > 0 && FAME.has(w.log[m.e].k) && w.log[m.e].who[0] === i && weigh(m, w.t) > s && w.people[i].at >= 0) { s = weigh(m, w.t); p = w.people[i]; e = m.e; } if (p) plan(w, 'nguoi-cua-nam', tagged(w, 'hall')[0], d, 18.5, 1.5, 'visit', [p, ...live(w, [...p.rel].filter(([, r]) => r.aff > 8).map(([i]) => i)).filter((q) => adult(w, q) && q.at >= 0).slice(0, 14)], 1, 4, e); }
  if (w.town.weather !== 'snow' || !fitsEra(w, ROW.get('xuc-tuyet-ho')!)) return;
  // tuyết: trường nghỉ, và có người sang xúc hộ nhà bên
  if (!restDay(w.t) && roll(w, -6, R.daily, 32) < 0.7) { const K = w.alive.map((i) => w.people[i]).filter((p) => !adult(w, p)), g = tagged(w, 'green')[0]; for (const p of K) p.skipDay = d; plan(w, 'nghi-vi-tuyet', g, d, 9.5, 2, 'stroll', near(w, w.places[g], 10, (p) => kid(w, p, 7, 16) && p.at >= 0), 0, 3, -1); }
  for (let k = 0; k < Math.ceil(w.alive.length / 250); k++) { const a = pickOne(w, 40 + k, (p) => kid(w, p, 16, 62) && p.tr.kind > 0.5), b = a && street(w, homeOf(w, a).road).find((q) => q.hh !== a.hh && age(w, q) > 60 && q.at === hhOf(w, q).home); if (a && b) plan(w, 'xuc-tuyet-ho', b.at, d, 7, 0.8, 'visit', [a, b], 2, 2, a.rel.get(b.id)?.by ?? -1); }
};
