// Trí nhớ dài của thành phố. Cuối mỗi năm: làm tròn trạng thái, bỏ sổ cũ không ai còn nhớ, và (tuỳ chọn) chụp ảnh.
// Kéo về một năm đã qua = nạp ảnh gần nhất rồi chạy tiếp: cùng seed nên chi tiết đã bỏ khỏi sổ lại hiện ra y như cũ.
import type { Built, Ev, Incident, Person, Place, Trip, World } from './types.ts';
import { fork, type Plan } from './plan.ts';
import { YEAR } from './types.ts';
import { timetable } from './line.ts';
import { reroute } from './city.ts';
import { decode, encode } from './table.ts';
import { eraOf, living, related } from './world.ts';

const bondOf = (r: { fam: number; aff: number; kind: string }): number => r.fam + Math.abs(r.aff) + (r.kind === 'none' ? 0 : 40);
/** Làm tròn mọi số lẻ về bội của 1/1024. Là một luật của thế giới, chạy đúng cuối năm dù có chụp ảnh hay không, nên ván nạp lại và ván chạy liền không lệch nhau */
export const canon = (w: World): void => {
  const walk = (x: unknown): void => {
    if (x instanceof Map) { for (const v of x.values()) if (typeof v === 'object') walk(v); return; }
    if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) { const v = x[i]; if (typeof v === 'number') { if (!Number.isInteger(v)) x[i] = Math.round(v * 1024) / 1024; } else if (v && typeof v === 'object') walk(v); } return; }
    const o = x as Record<string, unknown>; for (const k in o) { const v = o[k]; if (typeof v === 'number') { if (!Number.isInteger(v)) o[k] = Math.round(v * 1024) / 1024; } else if (v && typeof v === 'object') walk(v); }
  };
  for (const p of w.people) if (living(p) || p.left >= 0) {
    // cả năm không gặp lại, chưa có chuyện gì đáng ghi, lòng cũng chẳng để lại gì, không phải họ hàng thì quên. Tình cảm chỉ cần mịn tới nửa điểm, lần gặp gần nhất tới nửa ngày: ảnh chụp nhẹ đi quá nửa
    for (const [id, r] of p.rel) { if (r.kind === 'none' && r.by < 0 && w.t - r.t > YEAR && Math.abs(r.aff) < 25 && r.spark < 20 && !related(w, p, w.people[id])) { p.rel.delete(id); continue; } r.fam = Math.round(r.fam * 2) / 2; r.aff = Math.round(r.aff * 2) / 2; r.spark = Math.round(r.spark * 2) / 2; r.t -= r.t % 43200; r.t0 = r.by >= 0 ? r.t : r.t0 - (r.t0 % 600); }
    p.elder = p.elder.filter((i) => w.people[i].died < 0); walk(p);
  }
  // mất tròn hai năm thì chỉ còn sáu người thân nhất nhắc tới (đứa con mồ côi được nhận nuôi qua họ). Cắt đúng một lần, ở mốc cố định: cắt dần theo ai còn sống thì ảnh cũ ghép với sử mới sẽ rẽ sang lịch sử khác
  for (const p of w.people) if (p.died >= 0 && p.died < w.t - 2 * YEAR && p.died >= w.t - 3 * YEAR) { const s = [...p.rel].filter(([id]) => living(w.people[id])).sort((a, b) => bondOf(b[1]) - bondOf(a[1]) || a[0] - b[0]).slice(0, 6).sort((a, b) => a[0] - b[0]); p.rel.clear(); for (const [id, r] of s) p.rel.set(id, r); }
  for (const x of [w.hhs, w.orgs, w.cars, w.units, w.trips, w.incs, w.cases, w.town, w.places, w.plans]) walk(x);
  for (; w.mark < w.log.length; w.mark++) if (w.log[w.mark]) walk(w.log[w.mark]); // theo số thứ tự chứ không theo ngày: lần gặp đầu được ghi lùi ngày
};

/** sự kiện mà người, hộ, chỗ làm, vụ việc đang sống còn trỏ tới. Bỏ sót một cái là lịch sử sẽ lệch, nên dò theo tên trường chứ không kê tay */
const REF = /^(ev|by|trBy|jobEv|idleEv|loveEv|affairEv|jailEv|brokeEv|lossEv|leaving|wageEv|strikeEv|angerEv|demandEv|shutEv|ruinEv|callEv|lateEv|weatherEv|outbreakEv|marketEv|taxEv|curfewEv|mayorEv|bondEv|pet|know|e)$/;
const refs = (w: World, from: number): Set<number> => {
  const s = new Set<number>(), add = (v: unknown): void => { if (typeof v === 'number') { if (v >= 0) s.add(v); } else if (Array.isArray(v)) v.forEach(add); else if (v && typeof v === 'object') Object.values(v).forEach(add); };
  const walk = (x: unknown): void => { if (x instanceof Map) { for (const v of x.values()) walk(v); return; } if (Array.isArray(x)) { for (const v of x) if (v && typeof v === 'object') walk(v); return; } for (const k in x as object) { const v = (x as Record<string, unknown>)[k]; if (REF.test(k)) add(v); else if (k === 'why') { for (const y of v as [string, number, number][]) add(y[2]); } else if (v && typeof v === 'object') walk(v); } };
  for (const p of w.people) if (p.died < 0 || p.died >= from) walk(p); // người mới mất còn được nhắc tới (dựng bia, giỗ) cho tới khi `strip`
  for (const x of [w.hhs.filter((h) => h.who.length), w.orgs.filter((o) => !o.dead), w.trips, w.incs, w.cases, w.town, w.places, w.plans]) walk(x);
  return s;
};
/** gia phả và sử của thành phố: giữ mãi */
const FOREVER = new Set(['start', 'born', 'die', 'wed', 'divorce', 'adopt', 'come', 'back', 'leave', 'mayor', 'open', 'close', 'outbreak', 'ruin', 'unit', 'heir']);
export interface Memo { /** số hiệu sự kiện giữ mãi */ keep: Set<number>; /** mắt xích đã dò tới gốc */ done: Set<number>; /** số chuyện hay nhất mỗi năm được giữ trọn chuỗi nguyên nhân */ top: number; /** giữ nguyên sổ của bấy nhiêu năm gần nhất */ fresh: number }
export const memo = (top = 12, fresh = 2): Memo => ({ keep: new Set(), done: new Set(), top, fresh });
/** cả chuỗi nguyên nhân chính tới gốc, cộng nguyên nhân phụ liền kề của từng mắt */
const roots = (w: World, id: number, into: Set<number>, done: Set<number>): void => { for (let e: Ev | undefined = w.log[id]; e && !done.has(e.id); e = e.by.length ? w.log[e.by[0]] : undefined) { done.add(e.id); into.add(e.id); for (const b of e.by) if (w.log[b]) into.add(b); } };
/** cắt sổ. `best`: chuyện đáng nhớ nhất của năm vừa qua do bộ chọn chuyện đưa */
export const trim = (w: World, m: Memo, best: number[]): void => {
  for (const id of best) roots(w, id, m.keep, m.done);
  const from = w.t - m.fresh * YEAR, live = new Set<number>(), seen = new Set<number>(); for (const id of refs(w, from)) if (w.log[id]) roots(w, id, live, seen);
  for (let i = 0; i < w.log.length; i++) { const e = w.log[i]; if (e && e.t >= from) roots(w, i, live, seen); } // chuyện vừa xảy ra có thể thành mốc lớn năm sau, nên gốc của nó phải còn
  for (let i = 0; i < w.log.length; i++) { const e = w.log[i]; if (!e) continue; if (FOREVER.has(e.k)) m.keep.add(i); if (e.t < from && !m.keep.has(i) && !live.has(i)) (w.log as (Ev | undefined)[])[i] = undefined; }
  // người đã mất: còn tên, họ hàng, nghề; quên những gì không ai hỏi tới nữa
  for (const p of w.people) if (p.died >= 0 && p.died < from) strip(p);
};
const strip = (p: Person): void => { p.mem = []; p.know = []; p.appts = []; p.sess = p.booze = null; p.fav = {}; p.immune = []; p.elder = []; };

/** Ảnh chụp: người còn sống, nhà, việc, hàng đợi, và phần sổ chưa nằm trong sử. Bản đồ không chụp, sinh lại từ seed và danh sách việc đã xây */
export const frame = (w: World, m: Memo): Uint8Array => encode({ ...w, trips: [...w.trips.values()], incs: [...w.incs.values()], people: w.people.filter((p) => p.died < 0 || p.died >= w.t - m.fresh * YEAR), nPeople: w.people.length, log: w.log.filter((e) => e && !m.keep.has(e.id)), nLog: w.log.length, map: { blocked: w.map.blocked, onEdge: w.map.onEdge, lag: w.map.lag, held: w.map.held }, places: w.places.map(({ road: _1, x: _2, y: _3, wl: _4, wo: _5, stub: _6, rl: _7, ro: _8, seats: _9, deep: _10, nooks: _11, stands: _12, ...p }) => p), seat: w.seat.flatMap((p, i) => (p >= 0 ? [i, p] : [])), nSeat: w.seat.length, steps: w.steps.map((s) => JSON.stringify(s)) });
/** Sử: gia phả người đã mất và các mốc lớn. Chỉ dày thêm, dùng chung cho mọi ảnh chụp */
export const annals = (w: World, m: Memo): Uint8Array => encode({ people: w.people.filter((p) => p.died >= 0).map(({ id, name, sex, born, died, mom, dad, kids, spouse, hh, tr, exp, edu, left, rel }) => ({ id, name, sex, born, died, mom, dad, kids, spouse, hh, tr, exp, edu, left, rel })), log: [...m.keep].sort((a, b) => a - b).map((i) => w.log[i]).filter(Boolean) });
/** dựng lại thế giới của một năm cũ từ ảnh năm đó và sử của hiện tại */
export const revive = (f: Uint8Array, a: Uint8Array, plan: Plan): World => {
  const o = decode(f) as unknown as World & { nPeople: number; nLog: number; nSeat: number; steps: unknown; trips: unknown; incs: unknown }, h = decode(a) as unknown as { people: Person[]; log: Ev[] }, blank = o.people[0];
  const people: Person[] = new Array(o.nPeople), log: Ev[] = new Array(o.nLog);
  for (const p of h.people) if (p.id < o.nPeople) people[p.id] = { ...blank, ...{ lover: -1, affair: -1, org: -1, post: -1, at: -1, trip: -1, unit: -1, scene: -1, spot: -1, step: null, pos: null, mem: [], know: [], appts: [], sess: null, booze: null, hurt: null, sick: null, preg: null, fav: {}, trBy: {}, immune: [] }, ...p, kids: p.kids.filter((k) => k < o.nPeople) };
  for (const p of o.people) people[p.id] = p; for (const e of h.log) if (e.id < o.nLog) log[e.id] = e; for (const e of o.log) log[e.id] = e;
  const steps = (o.steps as unknown as string[]).map((s) => JSON.parse(s) as Built), base = fork(plan, steps.map((s) => s.step)), map = { ...base, ...(o.map as object) } as World['map'], { nPeople: _a, nLog: _b, nSeat, ...rest } = o, seat = Array<number>(nSeat).fill(-1); reroute(map); timetable(map, rest.S, eraOf(rest as unknown as World));
  for (let i = 0; i < o.seat.length; i += 2) seat[o.seat[i]] = o.seat[i + 1];
  const places = o.places.map((p) => { const { kind: _k, key: _y, ...s } = base.sites[p.lot]; return { ...p, ...s } as Place; });
  for (const p of o.people) if (p.sess && p.booze && p.sess.act === 'drink' && p.sess.t === p.booze.t && p.sess.at === p.booze.at) p.sess = p.booze;
  return { ...rest, steps, people, log, map, places, seat, trips: new Map((o.trips as unknown as Trip[]).map((t) => [t.id, t])), incs: new Map((o.incs as unknown as Incident[]).map((t) => [t.id, t])) } as World;
};
