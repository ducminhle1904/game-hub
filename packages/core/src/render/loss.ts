// Trình duyệt thu hồi WebGL context: đếm số lần, chờ bao lâu, hạ mức nào, khi nào báo. Thuần, không đụng three hay DOM: `pipeline.ts` đưa sự kiện vào.

/** chờ trình duyệt trả context (giây trang đang hiện) */ const WAIT = 4;
/** mất chừng này lần trong `SPAN` giây là máy không kham nổi: dừng hẳn, đừng để hình chớp tắt mãi */ const MANY = 3, SPAN = 60;

export class LossWatch {
  /** số lần mất từ lúc mở trang */ count = 0;
  /** đang không có context */ lost = false;
  /** mất đi mất lại: không phục hồi nữa, chờ tải lại trang */ stuck = false;
  private waited = 0; private recent: number[] = [];
  /** `now`: giây từ lúc mở trang. Mất lúc trang ẩn (khoá máy, chuyển app) là chuyện thường, không tính vào mất đi mất lại. */
  lose(now: number, hidden: boolean): void {
    this.count++; this.lost = true; this.waited = 0;
    if (!hidden) this.recent = [...this.recent.filter((t) => now - t < SPAN), now];
    if (this.recent.length >= MANY) this.stuck = true;
  }
  restore(): void { this.lost = false; }
  /** Gọi đều khi đang mất. Trang ẩn thì đếm lại từ đầu lúc người chơi quay lại. */
  tick(dt: number, hidden: boolean): void { this.waited = hidden ? 0 : this.waited + dt; }
  /** không chờ thêm nữa: hiện lời báo */
  get failed(): boolean { return this.stuck || (this.lost && this.waited >= WAIT); }
}

/** Trần tạm của mức đồ hoạ sau sự cố. `order`: mọi mức từ nhẹ tới nặng. Không đụng mức người chơi đã lưu. */
export class Ceiling<Q extends string> {
  cap: Q | null; private order: readonly Q[];
  /** `saved`: giá trị đọc từ sessionStorage, không tin được */
  constructor(order: readonly Q[], saved: unknown) { this.order = order; this.cap = order.find((q) => q === saved) ?? null; }
  over(q: Q): boolean { return this.cap !== null && this.order.indexOf(q) > this.order.indexOf(this.cap); }
  /** mức được phép chạy khi game xin `q` */
  fit(q: Q): Q { return this.over(q) ? this.cap! : q; }
  /** mất context khi đang chạy mức `q`: từ nay thấp hơn một bậc, hết bậc thì giữ */
  lower(q: Q): void { this.cap = this.order[Math.max(0, this.order.indexOf(q) - 1)]; }
}
