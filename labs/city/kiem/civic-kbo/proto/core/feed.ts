// Cầu sang phần vẽ. Không gửi vị trí từng khung: gửi "ai lên đường lúc nào, theo lộ trình nào, nhanh bao nhiêu", bên vẽ tự nội suy bằng `along`.
// Vì vậy tua nhanh mấy lần thì hình vẫn trơn, và người trên màn hình đúng là người mô phỏng đang tính.
import type { World } from './types.ts';
import { taps } from './world.ts';
/** mã gói: [loại | số từ << 8, giây, ...] trên Int32Array */
export const M = { go: 1, in: 2, out: 3, act: 4, end: 5, ev: 6 } as const;
export class Feed {
  private buf: number[] = []; words = 0; count: Record<string, number> = {};
  constructor(w: World) {
    let lastTrip = -1;
    taps.set(w, (m) => {
      this.count[m.k] = (this.count[m.k] ?? 0) + 1;
      const o = this.buf, at = o.length; o.push(0, m.t);
      if (m.k === 'go') { // một chuyến đông người chỉ gửi một lần
        if (m.trip === lastTrip) { o.length = at; return; }
        lastTrip = m.trip; const t = w.trips.get(m.trip); if (!t) { o.push(m.p, m.trip); } else { const r = t.route; o.push(m.trip, t.t0, t.t1, (t.mode === 'walk' ? 0 : t.mode === 'ride' ? 1 : 2) | ((t.car + 1) << 2), t.unit, (r.e0 << 16) | r.o0, (r.e1 << 16) | r.o1, t.who.length, ...t.who); for (let i = 0; i < r.nodes.length; i += 2) o.push((r.nodes[i] << 16) | (r.nodes[i + 1] ?? 0xffff)); }
      } else if (m.k === 'ev') { const e = w.log[m.p]; o.push(e.id, e.at, e.who.length | (e.by.length << 8), ...e.who, ...e.by); } else if (m.k === 'act') { o.push(m.p, w.people[m.p].te); } else o.push(m.p, m.at);
      o[at] = M[m.k] | ((o.length - at) << 8);
    });
  }
  /** lấy gói đã gom, chuyển quyền sở hữu qua postMessage */
  take(): Int32Array { const a = Int32Array.from(this.buf); this.words += a.length; this.buf.length = 0; return a; }
}
