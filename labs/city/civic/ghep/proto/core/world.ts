// Đồ dùng chung của lõi: sổ sự kiện, nguyên nhân, lòng người, quan hệ, vị trí. Không có luật nào ở đây.
import type { Era, Tag, VenueDef } from '../era/era.ts';
import { eraNow, kindNow } from '../civ/era.ts';
import { lv } from '../civ/state.ts';
import type { Act, Help, Household, Memory, Org, Person, Place, Rel, Trait, Why, World } from './types.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS } from './types.ts';
import { clamp } from './hub.ts';
import { unit } from './rand.ts';
import { push } from './queue.ts';
import { still } from './inside.ts';
import { TURN } from './line.ts';
import { stand } from './seat.ts';

/** hằng số đổi được giữa ván: xem civ/era.ts */
export const eraOf = (w: World): Era => eraNow(w);
export const venue = (w: World, kind: string): VenueDef => kindNow(w, kind);

/** loại việc trong hàng đợi */
export const J = { act: 0, trip: 1, bday: 2, org: 3, city: 4, birth: 5, wed: 6, collapse: 7, bleed: 8, found: 9, unit: 10, fire: 11, maim: 12, sick: 13, well: 14, ward: 15, save: 32, pull: 33, free: 16, crash: 17, pass: 18, car: 19, rebuild: 20, leave: 21, homes: 22, bury: 30, contest: 31, meet: 34, carry: 35 } as const;
/** bệnh nặng từ mức này thì phải vào viện */
export const GRAVE = 0.78;
/** luật nào đang gieo số. Mỗi luật một dòng số riêng nên thêm luật mới không xê dịch luật cũ */
let ruleNo = 100;
const rule = () => (ruleNo += 50);
export const R = {
  pick: rule(), dur: rule(), place: rule(), mode: rule(), meet: rule(), chem: rule(), love: rule(), quarrel: rule(), say: rule(), fight: rule(), sex: rule(), baby: rule(), care: rule(), crash: rule(), hurt: rule(), call: rule(), team: rule(), ward: rule(),
  fire: rule(), steal: rule(), law: rule(), org: rule(), hire: rule(), come: rule(), city: rule(), ill: rule(), age: rule(), gen: rule(), name: rule(), skip: rule(), home: rule(), wed: rule(), keys: rule(), work: rule(), trait: rule(), mayor: rule(), mind: rule(), warm: rule(), daily: rule(),
};
export const roll = (w: World, who: number, r: number, salt = 0): number => unit(w.seed, who, r + salt * 4001, w.t);
/** gieo cố định cho một cặp hay một người, không đổi theo thời gian */
export const fixed = (w: World, a: number, b: number, r: number): number => unit(w.seed, a, r, b);
export const later = (w: World, dt: number, k: number, a: number, b = 0): void => push(w.q, w.t + Math.max(0, Math.round(dt)), k, a, b);
export const at = (w: World, t: number, k: number, a: number, b = 0): void => push(w.q, Math.max(w.t, Math.round(t)), k, a, b);

export const age = (w: World, p: Person): number => (w.t - p.born) / YEAR;
export const day = (t: number): number => Math.floor(t / DAY);
export const hour = (t: number): number => (t % DAY) / HOUR;
export const season = (t: number): number => Math.floor(((day(t) % YEAR_DAYS) * 4) / YEAR_DAYS);
export const restDay = (t: number): boolean => day(t) % 6 === 5;
export const night = (t: number): boolean => { const h = hour(t); return h < 5.5 || h > 19.5; };
export const adult = (w: World, p: Person): boolean => age(w, p) >= eraOf(w).law.adult;
/** tuổi nhỏ nhất để có chuyện yêu, làm mai, cưới, có con. Luật của lõi, không thời kỳ nào hạ được, dù thời đó cho đi làm sớm hơn */
export const COURT = 18;
export const living = (p: Person): boolean => p.died < 0 && p.left < 0;
export const hhOf = (w: World, p: Person): Household => w.hhs[p.hh];
export const orgAt = (w: World, pl: Place): Org | null => (pl.org >= 0 ? w.orgs[pl.org] : null);

/** tốc độ ghi trong thời kỳ là mét mỗi giây THẬT ở nhịp 1x; chia cho S thành mét mỗi giây thành phố */
export const walkV = (w: World): number => eraOf(w).walk / w.S;
/** trẻ nhỏ và người già đi chậm hơn */
export const paceOf = (w: World, p: Person): number => walkV(w) * (age(w, p) < 6 || age(w, p) > 72 ? 0.8 : 1);
/** đội cứu hộ và người chạy cháy thì chạy, không đi */
export const runV = (w: World): number => 1.8 * walkV(w);
export const rideV = (w: World): number => eraOf(w).ride.v / w.S;
export const unitV = (w: World, h: Help): number => eraOf(w).rescue[h].v / w.S;
/** mỗi lần rẽ mất thêm chừng một giây rưỡi thật */
export const turnS = (w: World): number => TURN * w.S;
/** Xe cứu hộ đi một chuyến thường mất chừng 30 giây thật, tức 30·S giây thành phố. Mọi thời hạn chạy đua với xe (giờ chết, "trễ", lửa lớn) nới theo số này */
export const grace = (w: World): number => (30 * w.S) / 60;

// ---------- dây nối cho người ngoài nghe, không ảnh hưởng gì tới lịch sử ----------
export type Trace = { /** `line`: tuyến `p` trễ `at` giây, dừng từ `trip`; `car`: xe `p` giữ ô `at` cho chuyến `trip`; `step`: việc thứ `p` trong `steps`, do sự kiện `at` */ k: 'in' | 'out' | 'go' | 'ev' | 'act' | 'end' | 'line' | 'car' | 'step'; t: number; p: number; at: number; trip: number };
export const taps = new WeakMap<World, (m: Trace) => void>();
export const trace = (w: World, k: Trace['k'], p: number, where: number, trip = -1): void => { const f = taps.get(w); if (f) f({ k, t: w.t, p, at: where, trip }); };

/** bộ nhớ đệm của một ván, tự bỏ khi bản đồ đổi. Chỉ để nhớ thứ tính lại được từ bản đồ */
export const kept = <T>() => { const C = new WeakMap<World, { art: unknown; m: Map<number, T> }>(); return (w: World): Map<number, T> => { let c = C.get(w); if (!c || c.art !== w.map.art) C.set(w, (c = { art: w.map.art, m: new Map() })); return c.m; }; };

// ---------- xác suất có tên ----------
/** Núm thử độ nhạy, chỉ `check/gain.ts` vặn; ván thật luôn là 1. nen: mọi xác suất nền; yeu: rung động, ngỏ lời, cưới; sinh; chet: chết theo tuổi; viec: hãng mở thêm chỗ, mở hiệu mới, nhảy việc; cho: mối hàng và chợ đời lên xuống; di, den: rời và tới thành phố */
export const gain = { nen: 1, yeu: 1, sinh: 1, chet: 1, viec: 1, cho: 1, di: 1, den: 1 };
/** Gom từng hệ số đẩy một khả năng lên. Cùng một dòng code vừa tính xác suất vừa ghi vì sao, nên lời giải thích không thể lệch với luật. */
export class Odds {
  p = 0; private tag: string[] = []; private m: number[] = []; private e: number[] = []; private n = 0;
  base(p: number): this { this.p = p * gain.nen; this.n = 0; return this; }
  by(mult: number, tag: string, ev = -1): this { this.p *= mult; if (mult > 1.15 && this.n < 14) { this.tag[this.n] = tag; this.m[this.n] = mult; this.e[this.n++] = ev; } return this; }
  /** tính nết: nếu do chuyện đời nào nặn ra thì nguyên nhân là chuyện đó */
  tr(p: Person, k: Trait, mult: number): this { return this.by(mult, k, p.trBy[k] ?? -1); }
  why(): Why[] { const o: Why[] = []; for (let i = 0; i < this.n; i++) o.push([this.tag[i], Math.round(this.m[i] * 10) / 10, this.e[i]]); return o.sort((a, b) => b[1] - a[1]).slice(0, 5); }
}
/** không hệ số nào đẩy lên rõ rệt: chuyện xảy ra vì rủi ro nền. Ghi thẳng ra như vậy, đừng bịa lý do */
export const orChance = (why: Why[], tag = 'chance'): Why[] => (why.length ? why : [[tag, 1, -1]]);
export const O = new Odds();
export const causes = (why: Why[], ...first: number[]): number[] => { const s: number[] = []; for (const e of first) if (e >= 0 && !s.includes(e)) s.push(e); for (const [, , e] of why) if (e >= 0 && !s.includes(e)) s.push(e); return s.slice(0, 4); };

// ---------- sổ sự kiện ----------
export const kin = (w: World, a: number, b: number): string => {
  if (a < 0 || b < 0) return '';
  if (a === b) return '=';
  const p = w.people[a], q = w.people[b];
  if (p.spouse === b) return 'spouse'; if (p.lover === b || p.affair === b) return 'lover';
  if (p.mom === b || p.dad === b) return 'parent'; if (q.mom === a || q.dad === a) return 'child';
  if ((p.mom >= 0 && p.mom === q.mom) || (p.dad >= 0 && p.dad === q.dad)) return 'sibling';
  if (p.hh === q.hh) return 'house';
  const r = p.rel.get(b);
  if (r?.kind === 'friend') return 'friend'; if (r?.kind === 'foe') return 'foe';
  if (p.org >= 0 && p.org === q.org) return 'mate';
  return r && r.fam > 12 ? 'known' : 'stranger';
};
export const emit = (w: World, k: string, who: number[], where: number, why: Why[], first: number[] = [], x = 0, n = '', t = w.t): number => {
  const id = w.log.length, by = causes(why, ...first), main = by.length ? w.log[by[0]] : null;
  w.log.push({ id, t, k, who, at: where, by, why, x: Math.round(x * 100) / 100, n, kin: main ? kin(w, main.who[0] ?? -1, who[0] ?? -1) : '' });
  if (t >= 0) w.stat[k] = (w.stat[k] ?? 0) + 1; // chuyện trước ngày mở sổ thì không tính
  trace(w, 'ev', id, where);
  return id;
};
/** ghi sổ trễ: buổi nhậu bình thường không vào sổ, chỉ khi nó dẫn tới chuyện thì mới được chép lại đúng giờ nó diễn ra */
export const promote = (w: World, p: Person): number => {
  const s = p.booze;
  if (!s) return -1;
  if (s.ev < 0) s.ev = emit(w, 'drink', [p.id], s.at, s.why, s.by, s.x, '', s.t);
  return s.ev;
};

// ---------- lòng người ----------
/** ký ức nhạt tuyến tính: nặng 100 thì sáu năm, nặng 10 thì nửa năm */
export const weigh = (m: Memory, t: number): number => m.w * Math.max(0, 1 - (t - m.t) / (m.w * 0.06 * YEAR + 1));
export const worst = (p: Person, t: number): Memory | null => { let b: Memory | null = null, s = 8; for (const m of p.mem) if (m.v < 0) { const x = weigh(m, t); if (x > s) { s = x; b = m; } } return b; };
export const worstEv = (p: Person, t: number): number => worst(p, t)?.e ?? -1;
export const feel = (w: World, p: Person, e: number, v: 1 | -1, amount: number): void => {
  if (!living(p) || amount < 2 || age(w, p) < 3) return;
  const a = clamp(amount, 0, 100);
  settle(w, p);
  p.stress = clamp(p.stress + (v < 0 ? a * 0.55 : -a * 0.4), 0, 100);
  p.mem.push({ e, v, w: a, t: w.t });
  if (p.mem.length > 8) { let k = 0, lo = Infinity; p.mem.forEach((m, i) => { const x = weigh(m, w.t); if (x < lo) { lo = x; k = i; } }); p.mem.splice(k, 1); }
};
export const drunk = (p: Person, t: number): number => Math.max(0, p.drunk - (0.13 * (t - p.td)) / HOUR);
/** đưa nhu cầu và căng thẳng tới giờ này. Giảm tuyến tính nên tính lúc nào cũng ra như nhau, không cần nhịp */
export const settle = (w: World, p: Person): void => {
  const h = (w.t - p.tn) / HOUR;
  if (h <= 0) return;
  const n = p.need, awake = p.act === 'sleep' || p.act === 'patient' ? 0.35 : 1;
  n.food = Math.max(0, n.food - 6 * h * (0.4 + 0.6 * awake)); if (p.act !== 'sleep') n.rest = Math.max(0, n.rest - 5.2 * h * awake);
  n.company = Math.max(0, n.company - (1 + 2 * p.tr.social) * h * awake); n.fun = Math.max(0, n.fun - 2.4 * h * awake);
  let load = 0; for (const m of p.mem) { const x = weigh(m, w.t); load += m.v < 0 ? x : -x * 0.5; }
  const hh = w.hhs[p.hh], calm = lv(w, 'calm', wardOf(w, hh.home), p.org, p.hh), base = clamp((6 + 14 * p.tr.temper + load * 0.4 + (hh.money < 0 ? 14 : 0)) * (1.6 - 0.6 * Math.min(1.8, calm)), 0, 92);
  p.stress += (base - p.stress) * (h / (h + 30));
  p.tn = w.t;
};

// ---------- quan hệ ----------
/** Hai người quen nhau lúc `since`: người trẻ chưa đủ 18 mà người kia hơn trên 3 tuổi thì ghi lại. Cách nhau từ 17 tuổi thì `drawn` đã loại sẵn */
export const grewUp = (p: Person, q: Person, since: number): void => { const [y, o] = p.born > q.born ? [p, q] : [q, p], gap = (y.born - o.born) / YEAR; if (gap > 3 && gap < 17 && (since - y.born) / YEAR < COURT && !y.elder.includes(o.id)) y.elder.push(o.id); };
export const rel = (w: World, p: Person, q: Person, act: Act = 'home', where = -1): Rel => {
  let r = p.rel.get(q.id);
  if (!r) {
    r = { fam: 0, aff: 0, spark: 0, t: w.t, t0: w.t, p0: where, a0: act, by: -1, kind: 'none' };
    p.rel.set(q.id, r); grewUp(p, q, w.t);
    if (p.rel.size > 64) forget(w, p, q.id);
  }
  return r;
};
/** nhớ tối đa chừng 64 người: đầy thì quên một lượt những kẻ nhạt nhất, còn 44. Không bao giờ quên người nhà */
const forget = (w: World, p: Person, keep: number): void => {
  const own = (id: number) => id === keep || id === p.spouse || id === p.lover || id === p.affair || id === p.mom || id === p.dad || p.kids.includes(id);
  const s = [...p.rel].filter(([id]) => !own(id)).map(([id, x]) => ({ id, s: x.fam + Math.abs(x.aff) + x.spark + (x.kind === 'none' ? 0 : 40) - (w.t - x.t) / DAY })).sort((a, b) => a.s - b.s || a.id - b.id);
  for (const x of s.slice(0, p.rel.size - 44)) p.rel.delete(x.id);
};
export const affOf = (p: Person, q: number): number => p.rel.get(q)?.aff ?? 0;
export const related = (w: World, p: Person, q: Person): boolean => { const k = kin(w, p.id, q.id); return k === 'parent' || k === 'child' || k === 'sibling' || (p.hh === q.hh && k !== 'spouse' && k !== 'lover'); };
/** người thân thiết: vợ chồng, người yêu, cha mẹ, con, bạn thân */
export const close = (w: World, p: Person, friends = true): Person[] => {
  const s = new Set<number>([p.spouse, p.lover, p.mom, p.dad, ...p.kids]);
  if (friends) for (const [id, r] of p.rel) if (r.kind === 'friend' && r.aff > 35) s.add(id);
  s.delete(-1); s.delete(p.id);
  return [...s].map((i) => w.people[i]).filter(living);
};
export const learn = (p: Person, e: number): boolean => { if (p.know.includes(e)) return false; p.know.push(e); if (p.know.length > 12) p.know.shift(); return true; };

// ---------- vị trí ----------
export const leavePlace = (w: World, p: Person): void => {
  if (p.at < 0) return;
  const pl = w.places[p.at], last = pl.occ.pop()!;
  if (last !== p.id) { pl.occ[p.slot] = last; w.people[last].slot = p.slot; }
  if (infectious(p)) pl.ill--;
  trace(w, 'out', p.id, p.at);
  stand(w, p); p.at = -1; p.slot = -1;
};
export const enterPlace = (w: World, p: Person, id: number): void => {
  const pl = w.places[id];
  p.at = id; p.slot = pl.occ.length; pl.occ.push(p.id); p.trip = p.unit = p.scene = -1;
  if (infectious(p)) pl.ill++;
  p.step = pl.b >= 0 ? still(pl.b, 0, 0, w.t) : null; p.pos = null; // vừa qua ngưỡng cửa
  trace(w, 'in', p.id, id);
};
export const infectious = (p: Person): boolean => p.sick !== null && p.sick.on;
export const tagged = (w: World, tag: Tag): number[] => w.byTag[tag] ?? [];
/** nơi quen của mỗi người theo thẻ: gần nhà thì hay tới, nhưng mỗi người một gu. Gặp lại nhau nhiều lần là nhờ vậy */
export const fav = (w: World, p: Person, tag: Tag, near: (a: Place, b: Place) => number): number => {
  const k = p.fav[tag];
  if (k !== undefined && k >= 0 && usable(w, w.places[k])) return k;
  const from = w.places[Math.max(0, hhOf(w, p).home)];
  let best = -1, s = -1;
  for (const id of tagged(w, tag)) { const pl = w.places[id]; if (!usable(w, pl)) continue; const x = (0.3 + fixed(w, p.id, id, R.place)) / (1 + near(from, pl) / 70) ** 2 / (pl.org >= 0 ? w.orgs[pl.org].priceK : 1); if (x > s) { s = x; best = id; } }
  p.fav[tag] = best;
  return best;
};
/** nơi này thuộc khu nào */
export const wardOf = (w: World, place: number): number => w.places[place].ward;
export const usable = (w: World, pl: Place): boolean => !pl.closed && pl.shut <= w.t && pl.cond > 0.05 && pl.fire < 0;
