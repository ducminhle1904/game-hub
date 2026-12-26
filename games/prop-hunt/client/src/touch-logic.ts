// Phần tính toán của điều khiển chạm: không DOM, test bằng vitest.

/** Nút nhấn đọc theo bước mô phỏng: mỗi lần chạm ra đúng một lần nhấn mới, dù nhấn và nhả gọn trong một khung hình hay chạm hai lần liền. */
export class Pulse {
  held = false; private queued = 0; private last = false;
  down(): void { this.held = true; this.queued = Math.min(2, this.queued + 1); }
  up(): void { this.held = false; }
  clear(): void { this.held = this.last = false; this.queued = 0; }
  /** gọi một lần mỗi bước mô phỏng */
  next(): boolean {
    if (!this.queued) return (this.last = this.held);
    if (this.last) return (this.last = false); // hở một nhịp để server thấy lần nhấn thứ hai
    this.queued--; return (this.last = true);
  }
}

/** Hệ số ngón → tâm ngắm: kéo chậm để chỉnh từng chút, vuốt nhanh thì đi xa. v: px mỗi giây. */
export const aimGain = (v: number): number => 1 + 0.9 * Math.min(1, Math.max(0, v - 120) / 700);

/** Đẩy cần từ mức này (0..1) là chạy nhanh. */
export const RUN_AT = 0.97;
/** Chạm lệch món đồ tối đa chừng này (px) vẫn tính là chạm vào nó. */
export const TAP_REACH = 26;

export interface TapItem {
  i: number; /** px từ điểm chạm tới hình của món, 0 = nằm trong */ gap: number; /** px tới tâm món */ mid: number;
  /** đủ gần nhân vật để biến hình */ near: boolean; /** tia từ điểm chạm trúng thẳng món này */ exact: boolean;
}
/** Xếp các món quanh điểm chạm, món đáng chọn nhất đứng đầu: với tới được trước, rồi trúng thẳng, rồi gần ngón nhất. */
export function rankTaps(list: TapItem[]): TapItem[] {
  return list.filter((q) => q.exact || q.gap <= TAP_REACH)
    .sort((a, b) => +b.near - +a.near || +b.exact - +a.exact || a.gap - b.gap || a.mid - b.mid);
}
