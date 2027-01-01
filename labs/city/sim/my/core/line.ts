// Bảng giờ xe buýt. Mỗi tuyến là một vòng kín chạy theo giờ cố định, nên "xe số k đang ở đâu" chỉ là một hàm của đồng hồ: lõi, phép kiểm và phần vẽ dùng chung `busXY`.
import type { Era } from '../era/era.ts';
import type { CityMap, Line, Vec } from './types.ts';
import { pointOn } from './city.ts';

/** mỗi lần rẽ mất thêm chừng này giây thật */
export const TURN = 1.5;
export const mod = (x: number, n: number): number => ((x % n) + n) % n;
/** lập bảng giờ: số giây từng quãng, cả vòng, và số xe để cứ `every` giây thật lại có một chiếc */
export const timetable = (m: CityMap, S: number, e: Era): void => {
  for (const L of m.lines) {
    const b = e.bus!, n = L.at.length; L.stay = Math.round(b.stay * S); L.on = []; L.go = []; let t = 0;
    for (let i = 0; i < n; i++) { L.on.push(t); L.go.push(Math.round((mod(L.at[(i + 1) % n] - L.at[i], L.len) * S) / b.v + L.turn[i] * TURN * S)); t += L.stay + L.go[i]; }
    L.loop = t; L.n = Math.max(1, Math.min(16, Math.ceil(t / (b.every * S))));
  }
};
/** xe `k` tới trạm `i` cách đây bao nhiêu giây */
export const since = (m: CityMap, l: number, k: number, i: number, t: number): number => { const L = m.lines[l]; return mod((m.held[l] >= 0 ? m.held[l] : t) - m.lag[l] + Math.round((k * L.loop) / L.n) - L.on[i], L.loop); };
/** chỗ xe đỗ ở trạm `i` */
export const berth = (L: Line, i: number): Vec => pointOn(L.path, L.at[i]);
/** xe `k` của tuyến `l` đang ở đâu: mép trước, trên đường `busPath` của bản đồ. `stop`: đang đỗ ở trạm nào, -1 là đang chạy */
export const busXY = (m: CityMap, l: number, k: number, t: number): { s: number; stop: number; xy: Vec } => {
  const L = m.lines[l]; let x = since(m, l, k, 0, t), i = L.on.length - 1; while (L.on[i] > x) i--; x -= L.on[i] + L.stay;
  const s = x <= 0 ? L.at[i] : (L.at[i] + (mod(L.at[(i + 1) % L.at.length] - L.at[i], L.len) * x) / L.go[i]) % L.len; return { s, stop: x <= 0 ? i : -1, xy: pointOn(L.path, s) };
};
/** số ghi trong `Trip.bus`: tuyến, xe, xuống trạm nào, mấy giây từ xe vào chỗ đứng ở trạm */
export const code = (l: number, k: number, j: number, off: number): number => l | (k << 4) | (j << 8) | (off << 14);
/** khách của chuyến `c` đang ở đâu lúc `t`. `t1`: lúc đã vào tới trạm `b` */
export const rider = (m: CityMap, c: number, t: number, t1: number, b: Vec): Vec => {
  const l = c & 15, off = c >>> 14, x = t - (t1 - off); if (x < 0) return busXY(m, l, (c >> 4) & 15, t).xy;
  const a = berth(m.lines[l], (c >> 8) & 63), k = off ? Math.min(1, x / off) : 1; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
};
