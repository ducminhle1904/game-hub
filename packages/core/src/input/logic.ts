// Phần tính toán của lớp cảm ứng: không DOM, không giờ hệ thống, để test bằng vitest. Trang game dùng mode.ts, touch.ts, phone.ts.

export type InputMode = 'touch' | 'mouse';
export interface Vec { x: number; y: number }

/** Ngón nhích dưới mức này (px) vẫn là chạm, chưa phải kéo. */
export const TAP_SLOP = 10;
/** Giữ lâu hơn mức này (ms) thì không còn là chạm nhanh. */
export const TAP_MS = 280;
/** Sau lần chạm cuối chừng này (ms), sự kiện chuột bị coi là do trình duyệt giả ra. */
export const GHOST_MS = 800;

/** Độ lệch ngón (px) → vector -1..1, x dương = phải, y dương = lên. Trong vùng chết trả 0, ra khỏi đó tăng dần từ 0. */
export function stickVec(dx: number, dy: number, radius: number, dead: number, out: Vec = { x: 0, y: 0 }): Vec {
  const d = Math.hypot(dx, dy) / radius;
  const k = d <= dead ? 0 : Math.min(1, (d - dead) / (1 - dead)) / d / radius;
  out.x = k && dx * k; out.y = k && -dy * k;
  return out;
}

export type ModeSignal =
  | { kind: 'touch'; t: number }
  | { kind: 'mouse'; t: number; /** toạ độ màn hình và độ dịch của sự kiện */ x: number; y: number; dx: number; dy: number; press: boolean }
  | { kind: 'key'; /** đang gõ vào ô chữ: có thể là bàn phím ảo */ typing: boolean };

/** Đang dùng cảm ứng hay chuột, theo thao tác gần nhất. */
export class ModeTracker {
  private touched = -Infinity; private at: Vec | null = null;
  constructor(public mode: InputMode) {}
  /** trả true khi chế độ vừa đổi */
  feed(s: ModeSignal): boolean {
    let next = this.mode;
    if (s.kind === 'touch') { this.touched = s.t; next = 'touch'; }
    else if (s.kind === 'key') { if (!s.typing) next = 'mouse'; }
    else if (s.t - this.touched >= GHOST_MS) {
      // Trình duyệt cũng bắn pointermove khi trang đổi hình dưới con trỏ đứng yên: phải dịch thật mới tính
      const moved = !!(s.dx || s.dy) || (!!this.at && (this.at.x !== s.x || this.at.y !== s.y));
      this.at = { x: s.x, y: s.y };
      if (moved || s.press) next = 'mouse';
    }
    const changed = next !== this.mode; this.mode = next;
    return changed;
  }
}

/** Cửa sổ có đang dọc không. Đang gõ chữ thì bàn phím ảo làm méo cỡ cửa sổ, nên theo hướng máy, không biết hướng máy thì giữ kết luận cũ. */
export function isPortrait(w: number, h: number, typing: boolean, device: boolean | null, before: boolean): boolean {
  return typing ? device ?? before : h > w;
}

interface Finger { id: number; x: number; y: number; x0: number; y0: number; t0: number; /** đã đi quá TAP_SLOP */ moved: boolean; /** từng có ngón khác cùng lúc */ multi: boolean }
export interface DragDelta { /** px kéo từ lần lấy trước, y dương = xuống */ dx: number; dy: number; /** xoay hai ngón (radian, dương = theo chiều kim đồng hồ) */ twist: number; /** tỉ lệ chụm hai ngón: > 1 = xoè ra, 1 = không đổi */ pinch: number }

/** Theo dõi một vùng kéo: cộng dồn độ dịch giữa hai lần `take`, tách chạm nhanh khỏi kéo, hai ngón thì xoay và chụm. */
export class DragTracker {
  private readonly fingers: Finger[] = [];
  private dx = 0; private dy = 0; private twist = 0; private pinch = 1;
  private readonly out: DragDelta = { dx: 0, dy: 0, twist: 0, pinch: 1 };
  /** số ngón đang đặt */ get count(): number { return this.fingers.length; }
  /** trả false khi đã đủ hai ngón: ngón thứ ba bị bỏ qua */
  down(id: number, x: number, y: number, t: number): boolean {
    if (this.fingers.length >= 2) return false;
    this.fingers.push({ id, x, y, x0: x, y0: y, t0: t, moved: false, multi: false });
    if (this.fingers.length === 2) for (const f of this.fingers) f.multi = true;
    return true;
  }
  move(id: number, x: number, y: number): void {
    const f = this.fingers.find((q) => q.id === id); if (!f) return;
    const o = this.fingers.find((q) => q.id !== id);
    if (o) {
      const ax = f.x - o.x, ay = f.y - o.y, bx = x - o.x, by = y - o.y, a = Math.hypot(ax, ay), b = Math.hypot(bx, by);
      if (a > 1 && b > 1) { this.pinch *= b / a; this.twist += Math.atan2(ax * by - ay * bx, ax * bx + ay * by); }
      // tâm hai ngón dịch một nửa quãng của ngón đang đi
      this.dx += (x - f.x) / 2; this.dy += (y - f.y) / 2; f.moved = true;
    } else if (f.moved) { this.dx += x - f.x; this.dy += y - f.y; }
    // Bỏ quãng đầu: chạm nhanh không làm rung góc nhìn, và lúc bắt đầu kéo không bị giật
    else if (Math.hypot(x - f.x0, y - f.y0) > TAP_SLOP) f.moved = true;
    f.x = x; f.y = y;
  }
  /** trả true nếu ngón vừa nhấc là một cú chạm nhanh */
  up(id: number, t: number): boolean {
    const i = this.fingers.findIndex((q) => q.id === id); if (i < 0) return false;
    const [f] = this.fingers.splice(i, 1);
    return !f.moved && !f.multi && t - f.t0 <= TAP_MS;
  }
  /** Bỏ ngón (hoặc mọi ngón) mà không tính là chạm. Độ dịch chưa lấy cũng bỏ khi không còn ngón nào. */
  cancel(id?: number): void {
    if (id === undefined) this.fingers.length = 0;
    else { const i = this.fingers.findIndex((q) => q.id === id); if (i >= 0) this.fingers.splice(i, 1); }
    if (!this.fingers.length) this.take();
  }
  /** Lấy phần cộng dồn rồi về 0. Trả về cùng một object mỗi lần, đừng giữ lại. */
  take(): DragDelta {
    const o = this.out; o.dx = this.dx; o.dy = this.dy; o.twist = this.twist; o.pinch = this.pinch;
    this.dx = this.dy = this.twist = 0; this.pinch = 1;
    return o;
  }
}
