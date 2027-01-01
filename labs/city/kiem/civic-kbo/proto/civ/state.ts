// Trạng thái của thành phố tự học. Dữ liệu trần, nằm trong World nên lưu, nạp, chép đều theo World.
// Phạm vi viết bằng chuỗi ngắn: 'c' cả thành phố, 'w3' khu 3, 'o12' nơi làm số 12, 'h40' hộ số 40.
import type { Belief, Budget, Effect, GaugeId, Issue, Level, LeverId, Lot, Site, Stance } from '../../schema.ts';
import type { World } from '../core/types.ts';

/** off: không ai chữa gì. blind: có chữa nhưng bốc đại, không nhớ kết quả. learn: vòng học đầy đủ */
export type Mode = 'off' | 'blind' | 'learn';
/** một tác dụng đang chạy lên một hằng số. `src`: 'a12' việc số 12, 't:steam' phát minh, 'l:vote' luật có sẵn. `k` 0..1: mới có hiệu lực bao nhiêu phần */
export interface Mod { src: string; ev: number; scope: string; lever: LeverId; mul: number; add: number; k: number; at: number; side: boolean }
/** một việc đang làm hay đã làm để chữa một vấn đề */
export interface Action {
  id: number; rem: string; issue: number; prob: string; scope: string; ev: number; t: number; /** lúc có hiệu lực */ at: number; paid: number; on: boolean; /** hiệu lực thật rút được: hệ số của `vary` */ luck: number;
  posts: [number, number][]; units: number[]; sites: number[]; before: number; peers: number; due: number; done: boolean;
}
export interface Tech { ev: number; t: number; by: number; at: number; /** phần những người dùng được đang dùng thật */ share: number; users: number[]; /** thành phố còn chưa đủ tiền mua */ wait: boolean; /** món mới thay nó đã chiếm bao nhiêu */ faded: number; /** đời thứ mấy: món cũ còn được cải tiến mãi, mỗi đời thêm ít hơn đời trước */ gen: number }
export interface Project { inv: string; who: number; ev: number; t: number; tries: number; spent: number; helped: boolean }
export interface Head { /** kỳ thứ mấy liên tiếp */ terms: number; who: number; since: number; ev: number; bloc: number; stance: Stance; /** hứa chữa gì */ vow: string; vowEv: number }
export interface Gather { act: number; who: string; every: number; at: number }
export interface Give { act: number; to: string; amount: number; when: 'day' | 'birth' | 'wed' | 'once' }
export interface Row { t: number; [k: string]: number }
type Tab = Partial<Record<LeverId, number>>;
export interface Lev { c: Tab; w: Record<number, Tab>; o: Record<number, Tab>; h: Record<number, Tab> }
export interface Civic {
  mode: Mode; cap: number; pace: number; rev: number; start: string;
  mods: Mod[]; /** hằng số đã nhân sẵn: cả thành phố, từng khu, từng nơi làm, từng hộ */ lev: Lev;
  tech: Record<string, Tech>; proj: Project[]; laws: Record<string, { ev: number; t: number; act: number }>; on: Record<string, { ev: number; t: number }>;
  issues: Issue[]; nIssue: number; acts: Action[]; bel: Record<string, Record<string, Belief>>; /** tới lúc nào mới được nghĩ lại cách này */ cool: Record<string, number>; uses: Record<string, number>;
  lots: Lot[]; sites: Site[]; nSite: number; wards: number; /** giá thuê chung, giá hàng chung và mức người ta đã quen, năng suất thế giới */ rentK: number; P: number; Pold: number; Y: number; /** sức mua của bên ngoài: bao nhiêu chỗ làm hàng xuất thì vừa; hệ số giá xuất hôm nay; mốc lúc lập */ reach: number; pull: number; reach0: number; dearth: number; dearthEv: number;
  gathers: Gather[]; gives: Give[]; hours: Record<string, { open: number; close: number; act: number }>;
  /** sự kiện gần đây theo loại (số hiệu), đọc sổ tới đâu */ recent: Record<string, number[]>; cur: number;
  /** số đo mùa này theo phạm vi, và lịch sử số đo của cả thành phố */ g: Record<string, Partial<Record<GaugeId, number>>>; /** nhà nào sát xưởng khói */ smoky: Record<number, number>; hist: Row[]; /** mức độ trung bình của mọi phạm vi cùng cấp, theo mùa: để so với người không làm gì */ base: Record<string, number[]>;
  /** tiền vào ra khỏi thành phố */ ext: { in: number; out: number }; bud: Budget; pot: number;
  head: Head | null; regime: string; vote: number; appr: number; heat: number; heatEv: number; blocs: number[]; coins: number[]; graft: number;
  idx: number; label: number; fields: number[]; sickAvg: number; n: Record<string, number>;
}
export type { Belief, Effect, GaugeId, Issue, Level, LeverId };

const ADD: Partial<Record<LeverId, true>> = { fare: true, toll: true, health: true, floors: true };
/** giá trị của một hằng số vặn được ở một phạm vi: cả thành phố nhân với khu, chỗ làm, hộ */
export const lv = (w: World, id: LeverId, ward = -1, org = -1, hh = -1): number => {
  const L = w.civ.lev; let x = L.c[id] ?? (ADD[id] ? 0 : 1);
  if (ward >= 0) { const y = L.w[ward]?.[id]; if (y !== undefined) x = ADD[id] ? x + y : x * y; }
  if (org >= 0) { const y = L.o[org]?.[id]; if (y !== undefined) x = ADD[id] ? x + y : x * y; }
  if (hh >= 0) { const y = L.h[hh]?.[id]; if (y !== undefined) x = ADD[id] ? x + y : x * y; }
  return x;
};
/** một phát minh mới một phần người dùng thì chỉ có một phần tác dụng; món đời sau chiếm chỗ thì tác dụng rút dần */
export const strength = (w: World, m: Mod): number => {
  if (w.t < m.at) return 0;
  if (m.src.startsWith('t:')) { const T = w.civ.tech[m.src.slice(2)]; return T ? T.share * (1 - T.faded) * (m.side ? 1 : 1 + 0.22 * Math.log2(T.gen)) : 0; }
  return m.k;
};
/** tính lại bảng hằng số từ danh sách tác dụng. Gọi khi có gì đổi, và mỗi mùa một lần */
export const relever = (w: World): void => {
  const c = w.civ, L: Lev = { c: {}, w: {}, o: {}, h: {} };
  for (const m of c.mods) { const k = strength(w, m); if (k <= 0) continue; const o = m.scope === 'c' ? L.c : (L[m.scope[0] as 'w'][Number(m.scope.slice(1))] ??= {}); o[m.lever] = ADD[m.lever] ? (o[m.lever] ?? 0) + m.add * k : (o[m.lever] ?? 1) * (1 + (m.mul - 1) * k); }
  c.lev = L; c.rev++;
};
/** tiền qua cổng thành: dương là vào, âm là ra. Mọi chỗ tiền sinh ra hay mất đi đều phải ghi, để kiểm được sổ */
export const ext = (w: World, x: number): void => { if (x > 0) w.civ.ext.in += x; else w.civ.ext.out -= x; };
export const bump = (w: World, k: string, x = 1): void => { w.civ.n[k] = (w.civ.n[k] ?? 0) + x; };
export const has = (w: World, id: string): boolean => (w.civ.tech[id]?.share ?? 0) > 0.05 || id in w.civ.laws;
/** tổng tiền trong thành phố, để soi sổ */
export const wealth = (w: World): number => w.hhs.reduce((s, h) => s + h.money, 0) + w.orgs.reduce((s, o) => s + o.cash, 0) + w.town.cash + w.civ.pot;
export const newCivic = (mode: Mode, start: string, cap: number, pace: number): Civic => ({
  mode, cap, pace, rev: 0, start, mods: [], lev: { c: {}, w: {}, o: {}, h: {} }, tech: {}, proj: [], laws: {}, on: {}, issues: [], nIssue: 0, acts: [], bel: {}, cool: {}, uses: {}, lots: [], sites: [], nSite: 0, wards: 0, rentK: 1, P: 1, Pold: 1, Y: 1, reach: 0, pull: 1, reach0: 0, dearth: 0, dearthEv: -1, gathers: [], gives: [], hours: {},
  recent: {}, cur: 0, g: {}, smoky: {}, hist: [], base: {}, ext: { in: 0, out: 0 }, bud: { in: { wagetax: 0, landtax: 0, fees: 0, toll: 0, grant: 0 }, out: { wages: 0, dole: 0, pension: 0, works: 0, schemes: 0, graft: 0, outside: 0 }, years: [] }, pot: 0,
  head: null, regime: 'heir', vote: 0, appr: 50, heat: 0, heatEv: -1, blocs: [], coins: [], graft: 0, idx: 0, label: 0, fields: [], sickAvg: 0, n: { costly: 1, spend: 100, jam: 0 },
});

/** gỡ mọi tác dụng của một nguồn */
export const dropped = (w: World, src: string): void => { w.civ.mods = w.civ.mods.filter((m) => m.src !== src); };
