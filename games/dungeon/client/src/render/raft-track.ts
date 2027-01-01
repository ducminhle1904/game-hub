// Ba số của bè theo giờ server: nội suy giữa hai gói tin. Chỉ phụ thuộc giờ server nên máy nào cũng ra cùng một quãng sông.
import type { RaftState } from '../../../shared/types.ts';

/** hụt gói thì đi tiếp theo đà tối đa ngần này giây */ const AHEAD = 0.2, KEEP = 12;
export class RaftTrack {
  /** vx, v: tốc độ lệch ngang và trôi, m/giây */ readonly now: RaftState & { vx: number; v: number } = { dist: 0, off: 0, end: 0, vx: 0, v: 0 };
  private list: (RaftState & { t: number })[] = [];
  push(t: number, r: readonly [dist: number, off: number, end: number]): void { this.list.push({ t, dist: r[0], off: r[1], end: r[2] }); if (this.list.length > KEEP) this.list.shift(); }
  clear(): void { this.list.length = 0; this.now.end = this.now.v = this.now.vx = 0; }
  get last(): number | undefined { return this.list.at(-1)?.dist; }
  read(t: number): void {
    const s = this.list, n = this.now;
    if (!s.length) return;
    let i = s.length - 1;
    while (i > 0 && s[i - 1].t > t) i--;
    const b = s[i], a = s[i - 1] ?? b, span = b.t - a.t, k = span > 0 ? Math.max(0, Math.min((t - a.t) / span, 1 + AHEAD / span)) : 1;
    n.dist = a.dist + (b.dist - a.dist) * k; n.off = a.off + (b.off - a.off) * k; n.end = b.end;
    if (n.end) n.dist = Math.min(n.dist, n.end);
    n.v = span > 0 ? (b.dist - a.dist) / span : 0; n.vx = span > 0 ? (b.off - a.off) / span : 0;
  }
}
