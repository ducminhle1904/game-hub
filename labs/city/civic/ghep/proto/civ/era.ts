// Thời kỳ lúc này: một bộ số gốc trung cổ, nhân với mọi phát minh, luật và cách chữa đang có hiệu lực, cộng các món đang bật.
// Lõi `sim` vẫn hỏi `eraOf(w)` và `venue(w, kind)` như cũ. Kết quả tính lại được từ World nên không nằm trong bản lưu.
import type { Era, IllDef, RescueDef, VenueDef } from '../era/era.ts';
import type { Help, World } from '../core/types.ts';
import { BUS, CREWS, HIM, HOMES, ILLS, MORTAL, NAMES, RIDES, VENUES, type VenuePiece } from '../content/pieces.ts';
import { has, lv } from './state.ts';

export const BASE = { living: 4.1, dole: 4.5, pension: 11, heal: 18, tax: 0.15, medicine: 0.32, blaze: 0.0001, fertility: 0.77, walk: 2.5, ride: 6, jail: 22 };
/** có đủ thứ món này đòi không. '@mayor' là đang theo kiểu cai trị ấy */
export const meets = (w: World, need: string[]): boolean => need.every((n) => (n[0] === '@' ? w.civ.regime === n.slice(1) : has(w, n)));
const last = <T extends { need: string[] }>(w: World, a: T[]): T => { let b = a[0]; for (const x of a) if (meets(w, x.need)) b = x; return b; };
export const PIECE: Record<string, VenuePiece> = Object.fromEntries(VENUES.map((v) => [v.def.kind, v]));
/** kiểu mới nhất đang có cho mỗi dòng */
export const newest = (w: World, line: string): VenuePiece | null => { let b: VenuePiece | null = null; for (const v of VENUES) if (v.line === line && meets(w, v.need)) b = v; return b; };
export const homeKind = (w: World): (typeof HOMES)[number] => last(w, HOMES);
/** giá chung: hàng rẻ đi nhờ máy móc nhưng công người thì không */
export const priceIndex = (w: World): number => 0.45 + 0.55 * w.civ.P;

const cache = new WeakMap<World, { rev: number; era: Era; kinds: Map<string, VenueDef> }>();
const compose = (w: World): { rev: number; era: Era; kinds: Map<string, VenueDef> } => {
  const c = w.civ, health = Math.min(1.3, lv(w, 'health')), PI = priceIndex(w), ride = last(w, RIDES), Y = lv(w, 'yield') / c.Y, risk = lv(w, 'risk'), names = [...NAMES].reverse().find((n) => c.idx >= n.from) ?? NAMES[0];
  const kinds = new Map<string, VenueDef>();
  for (const v of VENUES) {
    const d = v.def, h = c.hours[d.tag];
    kinds.set(d.kind, { ...d, ...(d.yield ? { yield: d.yield * Y } : {}), ...(d.costK ? { costK: Math.min(0.8, (d.costK * c.P) / PI) } : {}), offers: d.offers.map((o) => ({ ...o, cost: o.cost * PI, hours: h && o.hours[1] - o.hours[0] < 24 ? [Math.max(o.hours[0], h.open), Math.min(o.hours[1], h.close)] : o.hours, ...(o.booze ? { booze: o.booze } : {}) })), posts: d.posts.map((p) => ({ ...p, ...(p.risk ? { risk: p.risk * risk } : {}) })) });
  }
  const rescue = {} as Record<Help, RescueDef>, tag: Record<Help, 'heal' | 'law' | 'fire' | 'tow'> = { med: 'heal', law: 'law', fire: 'fire', tow: 'tow' };
  for (const h of ['med', 'law', 'fire', 'tow'] as Help[]) { const r = last(w, CREWS[h]); rescue[h] = { tag: tag[h], role: '', unit: r.unit, v: Math.min(26, r.v * lv(w, 'rescuev')), per: r.per, ready: r.ready / Math.min(2, lv(w, 'rescuev')), crew: r.crew, seats: r.seats, ...(r.foot ? { foot: r.foot } : {}) }; }
  const spread = lv(w, 'spread'), ills: IllDef[] = ILLS.map((x) => ({ ...x.ill, spread: x.ill.spread * (0.12 + 0.88 * Math.min(1.5, spread)), kill: x.ill.kill * (1 - 0.45 * Math.min(1, health)), perYear: meets(w, x.need) && !(x.until && has(w, x.until)) ? x.ill.perYear * (x.ill.immune ? 0.3 + 0.7 * Math.min(1, spread) : 1) : 0 }));
  const mortality = MORTAL.map(([a, m, n]): [number, number] => [a, health <= 1 ? m + (n - m) * Math.max(0, health) : n * (1 - 0.6 * (health - 1))]);
  const divorce = has(w, 'divorce') && !has(w, 'no-divorce'), school = has(w, 'no-child-work'), pen = has(w, 'pension-law'), old = has(w, 'telephone');
  const era: Era = {
    id: 'civ', name: '', year: 0, ride: { name: ride.name, verb: ride.verb, v: Math.min(18, BASE.ride * lv(w, 'ridev')), own: Math.min(0.85, ride.own * Math.min(1.7, 0.6 + 0.4 * lv(w, 'own'))), price: ride.price * PI, risk: ride.risk * lv(w, 'crash'), age: ride.age },
    bus: BUS, ...(HIM ? { him: HIM } : {}), walk: /* chân người không nhanh lên mãi; xe buýt đã chạy thật trên bản đồ */ Math.min(3.2, BASE.walk * Math.sqrt(Math.sqrt(lv(w, 'walkv')))), call: old ? 'phone' : 'run', venues: [...kinds.values()], home: { name: 'nhà', cap: c.idx > 2.4 ? 5 : 7, names: ['nhà số'] }, rescue, ills,
    law: { adult: school ? 18 : 15, wed: school ? 19 : 18, match: 1 + 4 * Math.max(0, 1 - c.idx / 2.7), retire: pen ? 63 : 60, school: 7, divorce, jail: BASE.jail, heal: BASE.heal * lv(w, 'healfee'), dole: BASE.dole * lv(w, 'dole'), pension: BASE.pension * lv(w, 'pension') * (pen ? 1.35 : 1), tax: w.town.tax },
    has: Object.keys(c.tech).filter((k) => c.tech[k].share > 0.05), medicine: Math.min(0.96, BASE.medicine * lv(w, 'medicine')), living: BASE.living * PI * lv(w, 'living'), blaze: BASE.blaze * lv(w, 'blaze'), mortality,
    fertility: BASE.fertility * (c.n.crowd ?? 1) * lv(w, 'fert') * (1 - 0.3 * Math.min(1, health)), feast: { name: c.idx > 2.4 ? 'hội đèn đầu thu' : 'hội mùa gặt', day: 14 }, names: names.names,
    words: { drinkdrive: ride.id === 'horse' ? 'say rượu mà vẫn cưỡi ngựa' : 'say rượu mà vẫn lái xe', crash: ride.id === 'horse' ? 'ngựa húc người' : 'tai nạn xe hơi', call: old ? 'gọi cấp cứu' : 'chạy đi gọi người cứu', jail: 'nhà giam', money: 'đồng', carry: rescue.med.unit },
  };
  return { rev: c.rev, era, kinds };
};
const now = (w: World) => { let x = cache.get(w); if (!x || x.rev !== w.civ.rev) cache.set(w, (x = compose(w))); return x; };
export const eraNow = (w: World): Era => now(w).era;
export const kindNow = (w: World, kind: string): VenueDef => now(w).kinds.get(kind)!;
/** kiểu nơi này đóng đội nào, và chỗ làm nào ở đó là người của đội */
export const crewRole = (w: World, kind: string, h: Help): string => { const p = kindNow(w, kind).posts; return h === 'med' ? (p.find((x) => x.role.includes('cứu') || x.role.includes('cáng') || x.role.includes('trông máy')) ?? p[p.length - 1]).role : p[0].role; };
