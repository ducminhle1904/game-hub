// Đo thành phố: mỗi mùa một lần, đếm từ những người thật đang sống, không có số nào do ai đặt ra. Vấn đề chỉ đọc qua đây.
import type { GaugeId, Group, Level, LeverId, Problem } from '../../schema.ts';
import type { Household, Org, Person, World } from '../core/types.ts';
import { DAY, YEAR} from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { adult, age, eraOf, hhOf, living, venue, wardOf } from '../core/world.ts';
import { AT, PROB } from '../content/index.ts';
import { rentOf, supply } from './land.ts';
import { birthRate, smokeOf } from './root.ts';
import { lv } from './state.ts';

/** nội dung ghi tiền bằng ngày thường, còn năm của bản thử chỉ có 12 ngày: một ngày ở đây tính bằng chừng ba ngày rưỡi */
export const THIN = 3.4;
/** quỹ chung thì khác: người giữ sổ để dành 6 tới 10 ngày chi (politics.ts), nên chỉ kêu cạn khi dưới 5,5 ngày */
const THIN_CITY = 11;
export const GROUPS: Group[] = ['renter', 'owner', 'landlord', 'worker', 'boss', 'official', 'jobless', 'parent', 'young', 'single', 'elder', 'pupil', 'driver', 'walker', 'devout', 'drinker', 'newcomer', 'poor', 'rich', 'learned', 'all'];
const BIT = Object.fromEntries(GROUPS.map((g, i) => [g, 1 << i])) as Record<Group, number>;
export const isIn = (p: Person, g: Group): boolean => (p.g & BIT[g]) !== 0;
/** thành phố trả thay bao nhiêu phần tiền nhà của hộ này: chỉ nhà thu nhập thấp mới được */
export const aidOf = (w: World, h: Household): number => (h.inc < 0.7 * (w.civ.n.midinc ?? 0) ? clamp(lv(w, 'aid'), 0, 0.7) : 0);
/** ai thuộc nhóm nào: tính lại mỗi mùa từ hoàn cảnh thật */
export const sortPeople = (w: World): void => {
  const c = w.civ, L = eraOf(w).law, homes = new Map<number, number>(), H = w.hhs.filter((h) => h.who.length), per = H.map((h) => h.money / h.who.length).sort((a, b) => a - b), lo = Math.max(0, 0.3 * (per[Math.floor(per.length / 2)] ?? 0)), hi = Math.max(60, per[Math.floor(per.length * 0.88)] ?? 0), old = c.hist.length > 4 ? c.hist[c.hist.length - 4].ids : Infinity, boss = new Set(w.orgs.filter((o) => !o.dead).map((o) => o.owner));
  for (const i of w.byTag.home) { const o = w.places[i].own; if (o >= 0) homes.set(o, (homes.get(o) ?? 0) + 1); }
  for (const h of H) { const pl = w.places[h.home], mine = pl.own >= 0 && w.people[pl.own].hh === h.id; h.burden = mine || pl.kind !== 'home' ? 0.05 : clamp((rentOf(w, pl) * (1 - aidOf(w, h))) / Math.max(4, h.inc), 0, 1.5); }
  const inc = H.map((h) => h.inc).sort((a, b) => a - b), S = supply(w); c.n.midinc = inc[Math.floor(inc.length / 2)] ?? 30; c.n.vacant = S.free / Math.max(1, S.flats);
  for (const i of w.alive) {
    const p = w.people[i], a = age(w, p), h = hhOf(w, p), ad = a >= L.adult, own = w.places[h.home].own, mine = own >= 0 && w.people[own].hh === h.id, m = h.money / h.who.length; let g = BIT.all;
    if (a >= 7 && !ad) g |= BIT.pupil;
    if (ad) {
      g |= mine ? BIT.owner : BIT.renter; if ((homes.get(i) ?? 0) > (own === i ? 1 : 0)) g |= BIT.landlord;
      if (p.org >= 0) { g |= boss.has(i) ? BIT.boss : BIT.worker; if (venue(w, w.orgs[p.org].kind).income === 'public') g |= BIT.official; } else if (a < L.retire && !p.retired) g |= BIT.jobless;
      if (p.kids.some((k) => living(w.people[k]) && w.people[k].hh === p.hh && age(w, w.people[k]) < 15)) g |= BIT.parent;
      if (a < 30) g |= BIT.young; if (p.spouse < 0) g |= BIT.single; if (a >= L.retire) g |= BIT.elder; g |= h.car >= 0 ? BIT.driver : BIT.walker;
      if (p.tr.duty * 0.6 + a / 160 > 0.62) g |= BIT.devout; if (p.addict > 0.32) g |= BIT.drinker; if (p.mom < 0 && p.dad < 0 && i >= old) g |= BIT.newcomer; if (m < lo || h.money < 0) g |= BIT.poor; if (m > hi) g |= BIT.rich; if (p.edu > 0.64) g |= BIT.learned;
    }
    p.g = g;
  }
};
/** cấp của một nơi làm việc trong vòng học */
export const levelOf = (w: World, o: Org): Level => { const v = venue(w, o.kind); return v.tag === 'teach' ? 'school' : v.income === 'retail' ? 'market' : 'work'; };
/** già, ở một mình, và cả tháng nay không còn mấy ai thân lui tới */
export const lonely = (w: World, p: Person): boolean => { if (hhOf(w, p).who.length > 1) return false; let n = 0; for (const [i, r] of p.rel) if (r.aff > 22 && living(w.people[i]) && ++n >= 4) return false; return true; };
/** sự kiện loại này trong `years` năm qua, ở phạm vi này */
export const lately = (w: World, ks: string[], years: number, scope = 'c'): number[] => {
  const o: number[] = [], from = w.t - years * YEAR, k0 = scope[0], n = Number(scope.slice(1));
  for (const k of ks) { const a = w.civ.recent[k]; if (!a) continue; for (let i = a.length - 1; i >= 0; i--) { const e = w.log[a[i]]; if (e.t < from) break; if (k0 === 'c' || (k0 === 'w' && e.at >= 0 && wardOf(w, e.at) === n) || (k0 === 'o' && e.at === w.orgs[n].at) || (k0 === 'h' && e.who.some((x) => w.people[x].hh === n))) o.push(e.id); } }
  return o.sort((a, b) => a - b);
};
type G = Partial<Record<GaugeId, number>>;
/** Mỗi năm một thành phố nhỏ chỉ có chừng mười đứa trẻ, nên đếm suông thì nhảy loạn. Người giữ sổ cộng thêm phần ước từ sổ hộ: bao nhiêu đôi đang có thể có con. Số này là phần của ước thành thật, đo ở check/goc-thu.ts */
const SEEN = 1.33;
/** số đo nào đếm được riêng từng khu mà còn đủ người để tin, và hằng số nào vặn riêng được trong một khu */
export const WARDLY: { gauges: Set<GaugeId>; levers: Set<LeverId> } = { gauges: new Set<GaugeId>(['crime', 'crashes', 'fires', 'alone', 'smoke', 'sick', 'grudge']), levers: new Set<LeverId>(['theft', 'crash', 'blaze', 'meet', 'calm', 'spread', 'soot', 'fume', 'risk', 'yield', 'living', 'fert', 'childcost', 'learn']) };
export const measure = (w: World): void => {
  const c = w.civ, E = eraOf(w), y = Math.min(2, Math.max(0.25, w.t / YEAR)), out: Record<string, G> = {}; sortPeople(w); c.n.costly = clamp(0.6 + 0.4 * c.idx / 2, 0.6, 1.5);
  const P = w.alive.map((i) => w.people[i]), wards: Person[][] = Array.from({ length: c.wards }, () => []); for (const p of P) { const k = wardOf(w, hhOf(w, p).home); if (k >= 0) wards[k].push(p); }
  const evs = (ks: string[], s: string) => lately(w, ks, y, s).length / y, share = (a: Person[], f: (p: Person) => boolean) => { let n = 0; for (const p of a) if (f(p)) n++; return n / Math.max(1, a.length); };
  const folk = (a: Person[], s: string, g: G): void => {
    const n = Math.max(1, a.length), H = [...new Set(a.map((p) => p.hh))].map((i) => w.hhs[i]), able = a.filter((p) => (isIn(p, 'worker') || isIn(p, 'boss') || isIn(p, 'jobless'))), ride = a.filter((p) => p.org >= 0 && p.comm >= 0), old = a.filter((p) => isIn(p, 'elder')), ten = H.filter((h) => h.burden > 0.06), own = H.filter((h) => h.levy > 0.01);
    const far = ride.map((p) => p.comm).sort((x, y) => x - y); g.commute = Math.max(far[Math.floor(far.length * 0.75)] ?? 0, s === 'c' ? PROB['slow-roads'].ok * (1 + (c.n.jam ?? 0)) : 0); /* một phần tư đi lâu nhất lâu tới đâu; hoặc xe chạy chậm hơn lúc vắng bao nhiêu lần (jam 1 là lâu gấp đôi) */ g.rent = ten.reduce((x, h) => x + Math.min(1, h.burden), 0) / Math.max(1, ten.length) * Math.min(1, ten.length / Math.max(1, H.length) + 0.4);
    g.roof = H.filter((h) => w.places[h.home].kind !== 'home' || h.who.length > w.places[h.home].cap).length / Math.max(1, H.length); g.taxload = own.reduce((x, h) => x + Math.min(0.5, h.levy / Math.max(4, h.inc)), 0) / Math.max(1, own.length); g.bill = H.reduce((x, h) => x + Math.min(0.6, h.med / Math.max(4, h.inc)), 0) / Math.max(1, H.length); g.jobless = able.filter((p) => isIn(p, 'jobless') && w.t - p.idleFrom > 4 * DAY).length / Math.max(1, able.length);
    g.crime = (100 * evs(['theft', 'brawl', 'murder'], s)) / n; g.crashes = (100 * evs(['crash'], s)) / n; g.fires = (100 * evs(['fire', 'spread'], s)) / n; g.alone = old.filter((p) => lonely(w, p)).length / Math.max(6, old.length); g.smoke = a.reduce((x, p) => x + Math.min(1, (c.smoky[hhOf(w, p).home] ?? 0) + (c.fumy[hhOf(w, p).home] ?? 0)), 0) / n;
  };
  c.smoky = {}; c.fumy = {}; for (const i of w.byTag.home) if (w.places[i].hhs.length) { const x = smokeOf(w, i, wardOf(w, i)); if (x.works > 0.01) c.smoky[i] = x.works; if (x.cars > 0.01) c.fumy[i] = x.cars; }
  let seat = 0; for (const i of w.byTag.care ?? []) seat += w.orgs[w.places[i].org]?.posts.filter((x) => x.who >= 0).length ?? 0; c.n.care = clamp((10 * seat) / Math.max(1, P.filter((p) => age(w, p) < 6).length), 0, 1);
  const C: G = {}; folk(P, 'c', C); out.c = C; wards.forEach((a, k) => { if (a.length < 25) return; const g: G = (out[`w${k}`] = {}); folk(a, `w${k}`, g); g.sick = share(a, (p) => !!p.sick?.on) ; g.grudge = a.reduce((s, p) => s + p.stress, 0) / a.length; });
  const fert = P.filter((p) => p.sex === 1 && age(w, p) >= 18 && age(w, p) < 42).length; C.births = ((evs(['born'], 'c') + 2 * SEEN * P.reduce((s, p) => s + (p.sex === 1 ? birthRate(w, p) : 0), 0)) / 3 / Math.max(1, fert)) * 24;
  const reach = lately(w, ['reach'], 1), miss = lately(w, ['nounit'], 1).length; C.rescue = (reach.reduce((s, e) => s + Math.min(60, w.log[e].x), 0) + miss * 45) / Math.max(1, reach.length + miss);
  C.deaths = (1000 * lately(w, ['die'], y).filter((e) => w.log[e].x < 60).length) / y / P.length; C.sick = c.sickAvg / 2; C.grudge = P.reduce((s, p) => s + (isIn(p, 'worker') || isIn(p, 'jobless') || isIn(p, 'elder') || isIn(p, 'boss') ? p.stress : 0), 0) / Math.max(1, P.filter((p) => isIn(p, 'worker') || isIn(p, 'jobless') || isIn(p, 'elder') || isIn(p, 'boss')).length);
  C.purse = (THIN_CITY * w.town.cash) / Math.max(20, c.n.spend ?? 100); C.dear = c.P / Math.max(0.05, c.Pold);
  let seats = 0, open = 0; const kids = P.filter((p) => isIn(p, 'pupil')).length; let teach = 0;
  for (const o of w.orgs) {
    if (o.dead) continue; const g: G = (out[`o${o.id}`] = {}), l = levelOf(w, o), n = o.posts.length; let full = 0, anger = 0, ill = 0, far = 0, fn = 0; if (!n) continue;
    for (const x of o.posts) if (x.who >= 0) { const p = w.people[x.who]; full++; anger += p.stress; if (p.sick) ill++; if (p.comm >= 0) { far += p.comm; fn++; } } seats += n; open += o.posts.filter((x) => x.who < 0 && w.t - x.since > DAY).length;
    g.hands = o.posts.filter((x) => x.who < 0 && w.t - x.since > 2 * DAY).length / n; g.grudge = clamp((anger / Math.max(1, full)) * 0.6 + o.anger * 0.7, 0, 100); g.sick = ill / Math.max(1, full); g.maim = (100 * lately(w, ['maimed'], y, `o${o.id}`).length) / y / n; g.quits = o.quits / n / 1.5; g.commute = far / Math.max(1, fn);
    if (l === 'school') { teach += full; const mine = P.filter((p) => isIn(p, 'pupil') && p.fav.teach === o.at); g.pupils = mine.length / Math.max(1, full); g.sick = mine.filter((p) => p.sick).length / Math.max(1, mine.length); g.quits = mine.reduce((s, p) => s + (p.stress > 58 ? 0.35 : 0) + (hhOf(w, p).money < -20 ? 0.35 : 0), 0) / Math.max(1, mine.length); }
    if (l === 'market') g.custom = o.sold / Math.max(6, n * 9);
  }
  C.hands = open / Math.max(1, seats); C.pupils = kids / Math.max(1, teach);
  const H = w.hhs.filter((h) => h.who.length), prop = new Map<number, number>(); let flats = 0, bad = 0; for (const i of w.byTag.home) { const pl = w.places[i]; if (pl.closed) continue; flats++; if (pl.cond < 0.4 || (!pl.hhs.length && w.t - pl.idle > 2 * YEAR)) bad++; if (pl.own >= 0) prop.set(w.people[pl.own].hh, (prop.get(w.people[pl.own].hh) ?? 0) + 400); }
  C.ruins = bad / Math.max(1, flats); const M = H.map((h) => Math.max(0, h.money) + (prop.get(h.id) ?? 0)).sort((a, b) => b - a), sum = M.reduce((a, b) => a + b, 0); C.gap = M.slice(0, Math.ceil(M.length / 10)).reduce((a, b) => a + b, 0) / Math.max(1, sum);
  for (const h of H) {
    const g: G = (out[`h${h.id}`] = {}), A = h.who.map((i) => w.people[i]), pl = w.places[h.home], wife = A.find((p) => p.sex === 1 && p.spouse >= 0 && w.people[p.spouse].hh === h.id), a = wife ? age(w, wife) : 99, far = A.filter((p) => p.org >= 0 && p.comm >= 0);
    g.rent = h.burden; g.bill = h.med / Math.max(4, h.inc); g.taxload = h.levy / Math.max(4, h.inc); g.purse = (THIN * h.money) / Math.max(3, E.living * A.length + rentOf(w, pl)); g.roof = pl.kind !== 'home' ? 1 : clamp((A.length / pl.cap - 0.4) * 0.8 + (A.reduce((s, p) => s + p.stress, 0) / A.length > 52 ? 0.25 : 0), 0, 1); g.commute = far.length ? Math.max(...far.map((p) => p.comm)) : 0;
    if (!wife || a > 42 || a < 19 || wife.preg || wife.kids.length) h.since = w.t; g.childless = (w.t - h.since) / YEAR;
  }
  c.g = out;
};
/** mức độ của một vấn đề từ số đo: 0 ổn, 1 rất tệ */
export const sev = (p: Problem, x: number | undefined): number => (x === undefined || !Number.isFinite(x) ? 0 : clamp((x - p.ok) / (p.bad - p.ok), 0, 1));
/** người này có đang tự mình khổ vì chuyện đó không, và vì sự kiện nào trong đời họ. -2 là không khổ */
export const pain = (w: World, p: Person, prob: Problem): number => {
  const h = hhOf(w, p), G = w.civ.g, ad = adult(w, p), mem = (): number => { let b = -2, s = 8; for (const m of p.mem) { const e = w.log[m.e]; if (m.v < 0 && prob.from.includes(e.k)) { const x = m.w * Math.max(0, 1 - (w.t - m.t) / (m.w * 0.06 * YEAR + 1)); if (x > s) { s = x; b = m.e; } } } return b; };
  switch (prob.gauge) {
    case 'commute': return p.org >= 0 && (p.comm > prob.ok * 1.35 || ((w.civ.n.jam ?? 0) > 0.4 && isIn(p, 'driver'))) ? Math.max(-1, p.jobEv) : -2;
    case 'rent': return ad && h.burden > prob.ok * 1.25 ? Math.max(-1, h.brokeEv) : -2;
    case 'bill': return ad && h.med > prob.ok * 1.5 * Math.max(4, h.inc) ? Math.max(-1, h.lossEv, h.brokeEv) : -2;
    case 'taxload': return ad && h.levy > prob.ok * 1.25 * Math.max(4, h.inc) ? Math.max(-1, h.brokeEv) : -2;
    case 'roof': return w.places[h.home].kind !== 'home' || h.who.length > w.places[h.home].cap ? Math.max(-1, h.brokeEv, h.lossEv) : -2;
    case 'jobless': return isIn(p, 'jobless') && w.t - p.idleFrom > 4 * DAY ? Math.max(-1, p.idleEv) : -2;
    case 'hands': return isIn(p, 'boss') && p.org >= 0 && (G[`o${p.org}`]?.hands ?? 0) > 0.12 ? -1 : -2;
    case 'dear': return ad && (isIn(p, 'poor') || h.money < 60) && (w.civ.g.c?.dear ?? 1) > 1.04 ? Math.max(-1, w.civ.dearthEv, h.brokeEv) : -2;
    case 'sick': return p.sick ? p.sick.ev : mem();
    case 'pupils': return isIn(p, 'parent') || isIn(p, 'pupil') ? ((w.civ.g.c?.pupils ?? 0) > prob.ok ? -1 : -2) : -2;
    case 'purse': return -2;
    case 'grudge': return p.stress > 58 ? mem() === -2 ? -1 : mem() : -2;
    case 'gap': return isIn(p, 'poor') ? Math.max(-1, h.brokeEv) : -2;
    case 'smoke': return Math.max(w.civ.smoky[h.home] ?? 0, w.civ.fumy[h.home] ?? 0) > 0.25 ? -1 : -2;
    case 'alone': return isIn(p, 'elder') && lonely(w, p) ? (mem() === -2 ? -1 : mem()) : -2;
    default: return mem();
  }
};
/** người của một phạm vi */
export const folkOf = (w: World, scope: string): Person[] => {
  const n = Number(scope.slice(1)); if (scope === 'c') return w.alive.map((i) => w.people[i]); if (scope[0] === 'h') return w.hhs[n].who.map((i) => w.people[i]);
  if (scope[0] === 'w') return w.alive.map((i) => w.people[i]).filter((p) => wardOf(w, hhOf(w, p).home) === n);
  const o = w.orgs[n], s = o.posts.filter((x) => x.who >= 0).map((x) => w.people[x.who]); return venue(w, o.kind).tag === 'teach' ? s.concat(w.alive.map((i) => w.people[i]).filter((p) => isIn(p, 'pupil') && p.fav.teach === o.at)) : s;
};
/** mọi phạm vi của một cấp đang có số đo */
export const scopesOf = (w: World, l: Level): string[] => { if (l === 'city') return ['c']; if (l === 'person') return []; const o: string[] = []; for (const k in w.civ.g) if (l === 'ward' ? k[0] === 'w' : l === 'kin' ? k[0] === 'h' : k[0] === 'o' && levelOf(w, w.orgs[Number(k.slice(1))]) === l) o.push(k); return o; };
/** trung bình mức độ của mọi phạm vi cùng cấp, để so với người không làm gì */
export const baseline = (w: World): void => { for (const k of scopesOf(w, 'ward')) for (const p of AT.city) if (WARDLY.gauges.has(p.gauge)) { const a = (w.civ.wt[`${k}|${p.id}`] ??= []); a.push(Math.round(1000 * sev(p, w.civ.g[k][p.gauge])) / 1000); if (a.length > 8) a.shift(); } for (const l of ['kin', 'school', 'market', 'work', 'ward', 'city'] as Level[]) { const S = scopesOf(w, l); for (const p of AT[l]) { let s = 0; for (const k of S) s += sev(p, w.civ.g[k][p.gauge]); const a = (w.civ.base[`${l}|${p.id}`] ??= []); a.push(Math.round((1000 * s) / Math.max(1, S.length)) / 1000); if (a.length > 40) a.shift(); } } };
export type { Household }; 