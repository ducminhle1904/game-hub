// Cầu sang phần vẽ. Không gửi vị trí từng khung: gửi "ai lên đường lúc nào, theo lộ trình nào, tới lúc nào", bên vẽ tự nội suy bằng `onWay` và `posIn` (`inside.ts`).
// Vì vậy tua nhanh mấy lần thì hình vẫn trơn, và người trên màn hình đúng là người mô phỏng đang tính.
import type { Act, Built, Indoor, Route, Vec, World } from './types.ts';
import { posIn, type Way } from './inside.ts';
import { taps } from './world.ts';
/** mã gói: [loại | số từ << 8, giây, ...] trên Int32Array */
export const M = { go: 1, in: 2, out: 3, act: 4, end: 5, ev: 6, line: 7, car: 8, step: 9 } as const;
/** danh sách việc đóng kín, gói `act` gửi số thứ tự. Thêm việc mới thì thêm vào cuối */
export const ACTS: readonly Act[] = ['home', 'sleep', 'eat', 'work', 'study', 'drink', 'shop', 'stroll', 'pray', 'visit', 'date', 'mourn', 'patient', 'jail', 'strike', 'feast', 'wait', 'stay', 'duty', 'leave', 'save'];
/** mét sang 1/16 mét, đúng bằng độ mịn lõi đang dùng; hai số 16 bit chung một từ */
const dm = (x: number): number => Math.round(x * 16), two = (a: number, b: number): number => (a & 65535) | (b << 16), lo = (x: number): number => x & 65535, hi = (x: number): number => x >>> 16, slo = (x: number): number => (x << 16) >> 16;
/** người xuất phát từ giữa phố (hiện trường va xe): `ex` ghi -2, gói ghi MARK, hai số sau là toạ độ */
const OPEN = -2, MARK = 65535;
export class Feed {
  private buf: number[] = []; words = 0; count: Record<string, number> = {};
  constructor(w: World) {
    let lastTrip = -1;
    taps.set(w, (m) => {
      this.count[m.k] = (this.count[m.k] ?? 0) + 1;
      const o = this.buf, at = o.length; o.push(0, m.t);
      if (m.k === 'go') { // một chuyến đông người chỉ gửi một lần
        if (m.trip === lastTrip) { o.length = at; return; }
        lastTrip = m.trip; const t = w.trips.get(m.trip)!, r = t.route;
        o.push(m.trip, t.t0, t.t1, r.net | (t.mode === 'unit' ? 2 : 0) | ((t.car + 1) << 2), t.mode === 'bus' ? -2 - t.bus : t.unit, two(dm(r.s0), dm(r.s1)), two(dm(r.a[0]), dm(r.a[1])), two(dm(r.b[0]), dm(r.b[1])), t.who.length);
        t.who.forEach((i, k) => { const [b, n, back, out] = t.ex.slice(k * 4, k * 4 + 4); if (b === OPEN) o.push(i, two(MARK, dm(n)), two(dm(back), out - t.tb)); else o.push(i, two(b + 1, n), two(dm(back), out - t.tb)); });
        for (let i = 0; i < r.seg.length; i += 3) o.push(r.seg[i], two(dm(r.seg[i + 1]), dm(r.seg[i + 2])));
      } else if (m.k === 'ev') { const e = w.log[m.p]; o.push(e.id, e.at, e.who.length | (e.by.length << 8), ...e.who, ...e.by); }
      else if (m.k === 'act') {
        const p = w.people[m.p], s = p.step; o.push(m.p, p.te, p.spot, ACTS.indexOf(p.act));
        if (s) { const [n, back] = posIn(w.map, s, m.t); o.push(two(s.b + 1, n), two(dm(back), dm(s.q)), two(s.m, Math.max(0, s.t1 - m.t))); } else { o.push(0, 0, 0); if (p.at >= 0 && p.pos) o.push(two(dm(p.pos[0]), dm(p.pos[1]))); }
      } else if (m.k === 'line' || m.k === 'car') o.push(m.p, m.at, m.trip); // tuyến buýt: trễ mấy giây, dừng từ lúc nào; xe riêng: giữ ô đậu nào, cho chuyến nào
      else if (m.k === 'step') { const s = JSON.stringify(w.steps[m.p].step); o.push(m.p, m.at, s.length); for (let i = 0; i < s.length; i += 2) o.push(two(s.charCodeAt(i), i + 1 < s.length ? s.charCodeAt(i + 1) : 0)); }
      else o.push(m.p, m.at);
      o[at] = M[m.k] | ((o.length - at) << 8);
    });
  }
  /** lấy gói đã gom, chuyển quyền sở hữu qua postMessage */
  take(): Int32Array { const a = Int32Array.from(this.buf); this.words += a.length; this.buf.length = 0; return a; }
}
/** đọc gói `go` bắt đầu ở từ thứ `i`: mỗi người trong chuyến và đường đi của người đó */
export const readGo = (b: Int32Array, i: number): { who: number; way: Way }[] => {
  const end = i + (b[i] >>> 8), n = b[i + 10], r: Route = { net: (b[i + 5] & 1) as 0 | 1, seg: [], s0: lo(b[i + 7]) / 16, s1: hi(b[i + 7]) / 16, len: 0, a: [slo(b[i + 8]) / 16, (b[i + 8] >> 16) / 16], b: [slo(b[i + 9]) / 16, (b[i + 9] >> 16) / 16] };
  r.len = r.s0 + r.s1; for (let j = i + 11 + n * 3; j < end; j += 2) { const x = lo(b[j + 1]) / 16, y = hi(b[j + 1]) / 16; r.seg.push(b[j], x, y); r.len += Math.abs(y - x); }
  return Array.from({ length: n }, (_, k) => { const j = i + 11 + k * 3, h = lo(b[j + 1]), tb = b[i + 1]; return { who: b[j], way: { r, t0: b[i + 3], t1: b[i + 4], bus: b[i + 6] < -1 ? -2 - b[i + 6] : -1, near: h === MARK ? { xy: [(b[j + 1] >> 16) / 16, slo(b[j + 2]) / 16], t0: tb, t1: tb + hi(b[j + 2]) } : null, out: h && h !== MARK ? { b: h - 1, n: hi(b[j + 1]), o: lo(b[j + 2]) / 16, m: 0, q: 0, t0: b[i + 1], t1: b[i + 1] + hi(b[j + 2]) } : null } }; });
};
/** Gói `step`: thành phố vừa đổi hình. Bên vẽ áp đúng việc này lên bản đồ của mình bằng `apply` của `citygen/grow.ts`, trước khi đọc các gói sau nó */
export const readStep = (b: Int32Array, i: number): Built => { const n = b[i + 4]; let s = ''; for (let k = 0; k < n; k++) s += String.fromCharCode((k & 1 ? hi : lo)(b[i + 5 + (k >> 1)])); return { at: b[i + 1], ev: b[i + 3], step: JSON.parse(s) }; };
/** Gói `act` ở công viên, quảng trường dài thêm một từ: chỗ người đó đang đứng. null: không phải ngoài trời */
export const readOpen = (b: Int32Array, i: number): Vec | null => ((b[i] >>> 8) > 9 ? [slo(b[i + 9]) / 16, (b[i + 9] >> 16) / 16] : null);
/** đọc quãng đi trong nhà của gói `act`; null: không ở trong nhà */
export const readIndoor = (b: Int32Array, i: number): Indoor | null => { const h = lo(b[i + 6]), t = b[i + 1]; return h ? { b: h - 1, n: hi(b[i + 6]), o: lo(b[i + 7]) / 16, m: lo(b[i + 8]), q: hi(b[i + 7]) / 16, t0: t, t1: t + hi(b[i + 8]) } : null; };
