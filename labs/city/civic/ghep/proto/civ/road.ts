// Xe cộ: phố nào đông thì xe qua đó chậm lại, nên ai cũng làm đường của người khác lâu hơn. Đếm theo số hiệu đường trên bản đồ của `art`.
import type { Act, CityMap, Person, Route, World } from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { fixed, hhOf, R } from '../core/world.ts';
import { lv } from './state.ts';

/** số xe một làn chịu được trong nửa giờ thành phố trước khi bắt đầu chậm */
export const LANE = 8;
/** mỗi con đường có mấy làn đang mở. Lưới được nối lại thì `arc` là bảng mới nên đếm lại */
const N = new WeakMap<object, number[]>();
export const lanesOf = (m: CityMap): number[] => { let a = N.get(m.ride.arc); if (!a) { a = []; for (let l = 0; l < m.ride.n; l++) if (m.ride.arc[l].length) a[m.ride.road[l]] = (a[m.ride.road[l]] ?? 0) + 1; N.set(m.ride.arc, a); } return a; };
/** phố chính rộng gấp đôi phố nhỏ thì chịu được gấp đôi: xe vượt nhau được, có chỗ đậu riêng */
const wideOf = (m: CityMap, e: number): number => clamp(m.art.edges[e].road / 6.4, 0.6, 2);
/** đường chứa được bao nhiêu xe so với ngày đầu; giờ vào ca rải ra thì cùng một con đường chịu được nhiều hơn */
const roadCap = (w: World): number => Math.max(0.4, lv(w, 'roadcap') * lv(w, 'shifts'));
/** Tốc độ trung bình của chuyến này khi đường đang đông như lúc này. `add`: chuyến này có góp thêm vào chỗ đông không. `feel` 0..1: bị kẹt ảnh hưởng bao nhiêu, xe cứu thương luồn được */
export const crowded = (w: World, r: Route, v: number, act: Act, add: boolean, feel = 1): number => {
  const m = w.map, g = m.ride, R0 = w.civ.road, L = lanesOf(m), cap = LANE * roadCap(w); let s = 0, d = 0, last = -1;
  for (let i = 0; i < r.seg.length; i += 3) {
    const e = g.road[r.seg[i]], len = r.seg[i + 2] - r.seg[i + 1], f = Math.max(0, (R0.flow[e] ?? 0) * (1 - (w.t - (R0.ft[e] ?? 0)) / 1800)), x = f / ((L[e] ?? 2) * cap * wideOf(m, e)); d += len; s += len * (1 + feel * Math.min(4, 0.8 * x * x * x));
    if (add && e !== last) { R0.flow[e] = f + 1; R0.ft[e] = w.t; R0.cnt[e] = (R0.cnt[e] ?? 0) + 1; } last = e;
  }
  const k = d > 0 ? s / d : 1; if (add && act === 'work') w.civ.n.jam = (w.civ.n.jam ?? 0) + (k - 1 - (w.civ.n.jam ?? 0)) * 0.02; return v / k;
};
/** ai cũng đoán chừng đường đông cỡ nào từ mấy hôm trước, nên kẹt bất thường thì vẫn trễ */
export const jamGuess = (w: World): number => w.civ.n.jam ?? 0;
/** đi trong xóm thì khỏi trả phí vào phố */
const NEAR = 250;
export const tollFor = (w: World, p: Person, r: Route): void => { const f = lv(w, 'toll'); if (f > 0 && r.len > NEAR) { hhOf(w, p).money -= f; w.town.cash += f; w.civ.bud.in.toll += f; } };
export const fareFor = (w: World, p: Person): void => { const f = lv(w, 'fare') * 0.5; if (f > 0) { hhOf(w, p).money -= f; w.town.cash += f; w.civ.bud.in.fees += f; } };
/** phí vào phố, xe công nhanh thì có người để xe ở nhà mà đi. Ai để thì để hẳn, nhà ít tiền bỏ trước */
export const leaves = (w: World, p: Person): boolean => { const x = 0.75 * lv(w, 'toll') + 0.6 * Math.max(0, lv(w, 'walkv') / 1.6 - 1); return x > 0 && fixed(w, p.id, 977, R.keys) < Math.min(0.7, x) * (hhOf(w, p).money < 300 ? 1.25 : 0.85); };
/** xe qua một con đường mấy hôm nay, chia cho số làn */
export const loadOf = (w: World, e: number): number => (w.civ.road.cnt[e] ?? 0) / Math.max(1, lanesOf(w.map)[e] ?? 2);
/** khói xe trước cửa nhà này, 0..1 */
export const fumeAt = (w: World, e: number): number => clamp((loadOf(w, e) - 75) / 300, 0, 1);
