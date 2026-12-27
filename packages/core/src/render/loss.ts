// Trình duyệt thu hồi WebGL context: đếm số lần, chờ bao lâu, hạ mức nào, khi nào báo. Thuần, không đụng three hay DOM: `pipeline.ts` đưa sự kiện vào.

/** chờ trình duyệt trả context (giây trang đang hiện) */ const WAIT = 4;
/** mất chừng này lần trong `SPAN` giây là máy không kham nổi: dừng hẳn, đừng để hình chớp tắt mãi */ const MANY = 3, SPAN = 60;
/** giây giữa hai lần xem canvas có trống không, lúc thường và lúc đang nghi; trống liền `BLANK` lần thì tin */ const LOOK = 2, LOOK_AGAIN = 0.5, BLANK = 4;

export class LossWatch {
  /** số lần mất từ lúc mở trang */ count = 0;
  /** đang không có context */ lost = false;
  /** mất đi mất lại: không phục hồi nữa, chờ tải lại trang */ stuck = false;
  private waited = 0; private blank = 0; private recent: number[] = [];
  /** `now`: giây từ lúc mở trang. Mất lúc trang ẩn (khoá máy, chuyển app) là chuyện thường, không tính vào mất đi mất lại. Trả false nếu đang mất sẵn: sự kiện tới muộn cho cùng một lần. */
  lose(now: number, hidden: boolean): boolean {
    if (this.lost) return false;
    this.count++; this.lost = true; this.waited = this.blank = 0;
    if (!hidden) this.recent = [...this.recent.filter((t) => now - t < SPAN), now];
    if (this.recent.length >= MANY) this.stuck = true;
    return true;
  }
  /** Alpha của khung vừa vẽ. Trả true khi vừa kết luận là canvas trống dù còn context: không có gì để phục hồi, chỉ còn cách tải lại. */
  drew(alpha: number): boolean {
    this.blank = alpha === 0 ? this.blank + 1 : 0;
    if (this.stuck || this.blank < BLANK) return false;
    this.count++; this.stuck = true;
    return true;
  }
  /** giây tới lần xem canvas kế tiếp */
  get lookIn(): number { return this.blank ? LOOK_AGAIN : LOOK; }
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

/** Bản iOS và trình duyệt theo user agent, máy khác trả rỗng. Từ iOS 26 Safari ghi cứng "iPhone OS 18_…", nên kèm bản trình duyệt để đoán. */
export function iosName(ua: string): string {
  const os = /(?:iPhone OS|CPU OS) (\d+(?:_\d+)*)/.exec(ua)?.[1];
  if (!os) return '';
  const cr = /CriOS\/(\d+)/.exec(ua)?.[1], sf = /Version\/([\d.]+)/.exec(ua)?.[1];
  return `iOS ${os.replaceAll('_', '.')}${cr ? ` Chrome ${cr}` : sf ? ` Safari ${sf}` : ''}`;
}
/** hỏng lúc mở trang: `none` = getContext trả null, `lost` = có context nhưng mất ngay, `alive` = context còn mà three vẫn lỗi */
export type CreateFail = { kind: 'create'; context: 'none' | 'lost' | 'alive'; reason: string };
const CREATE = { none: 'getContext trả null', lost: 'context mất ngay khi tạo', alive: 'có context, lỗi khởi tạo' };
/** mất kiểu gì, giây sự kiện tới trễ; mã lỗi WebGL khi canvas trống */
export type LossCause = { kind: 'event'; late: number } | { kind: 'silent' } | { kind: 'blank'; error: number } | CreateFail;
const causeName = (c: LossCause): string => (c.kind === 'create' ? `không tạo được WebGL · ${CREATE[c.context]}: ${c.reason.trim().slice(0, 45)}` : c.kind === 'silent' ? 'không có sự kiện' : c.kind === 'blank' ? `canvas trống${c.error ? ` lỗi ${c.error}` : ''}` : c.late < 1 ? 'có sự kiện' : `sự kiện trễ ${Math.round(c.late)} giây`);
export interface LossFacts {
  level: string; /** giây từ lúc mở trang */ lostAt: number;
  /** trang ẩn lần cuối lúc nào, null = chưa lần nào */ hiddenAt: number | null;
  cause: LossCause; times: number; gpu: string; /** powerPreference của context */ power: string; ua: string; /** cỡ màn */ screen: string;
}
/** Dòng kỹ thuật của lời báo, vừa hai dòng ở màn 568x320. */
export function lossDetail(f: LossFacts): string {
  // iOS hay thu hồi lúc trang ẩn mà báo sau khi đã quay lại, nên ghi khoảng cách chứ không chỉ đang ẩn hay không
  const away = f.hiddenAt === null ? 'chưa ẩn lần nào' : `ẩn trước đó ${Math.round(f.lostAt - f.hiddenAt)} giây`;
  const what = f.cause.kind === 'create' ? /* chưa chạy mức nào */ [causeName(f.cause), `đã mất ${f.times} lần`] : [`đồ hoạ ${f.level}`, `mất sau ${Math.round(f.lostAt)} giây`, `lần ${f.times}`, causeName(f.cause), away];
  return [...what, f.power !== 'high-performance' && `kiểu ${f.power}`, iosName(f.ua), f.gpu.slice(0, 45), f.screen].filter(Boolean).join(' · ');
}
