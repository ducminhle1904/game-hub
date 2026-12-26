// Gói tay cầm và cách đọc nó. Thuần: không DOM. Mọi gói mang trạng thái đầy đủ nên mất gói nào cũng không mất cú bấm.

export const BUTTONS = 12;
const SIZE = 26;

export interface Packet {
  /** 1 = input (điện thoại gửi), 2 = echo (màn hình trả lại) */ kind: 1 | 2;
  /** xin echo */ echo: boolean;
  seq: number; /** giờ điện thoại, ms, có thể tràn */ time: number;
  /** cần đi, -1..1, y dương = lên */ x: number; y: number; /** hướng ngắm */ ax: number; ay: number;
  /** bit i = nút i đang giữ */ held: number;
  /** số lần nhấn mỗi nút, đếm vòng 0..255 */ presses: ArrayLike<number>;
}

const axis = (v: number): number => Math.round(Math.max(-1, Math.min(1, v || 0)) * 127);

export function encode(p: Packet): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(SIZE), v = new DataView(out.buffer);
  v.setUint8(0, p.kind); v.setUint8(1, p.echo ? 1 : 0); v.setUint16(2, p.seq & 0xffff); v.setUint32(4, p.time >>> 0);
  [p.x, p.y, p.ax, p.ay].forEach((a, i) => v.setInt8(8 + i, axis(a)));
  v.setUint16(12, p.held);
  for (let i = 0; i < BUTTONS; i++) out[14 + i] = p.presses[i] & 255;
  return out;
}

export function decode(data: unknown): Packet | null {
  const b = data instanceof ArrayBuffer ? new Uint8Array(data) : data instanceof Uint8Array ? data : null;
  if (!b || b.length !== SIZE || (b[0] !== 1 && b[0] !== 2) || b[1] > 1) return null;
  const v = new DataView(b.buffer, b.byteOffset, SIZE), a = (i: number) => Math.max(-1, v.getInt8(i) / 127);
  return { kind: b[0], echo: b[1] === 1, seq: v.getUint16(2), time: v.getUint32(4), x: a(8), y: a(9), ax: a(10), ay: a(11), held: v.getUint16(12) & 0xfff, presses: b.slice(14) };
}

/** Đường dự phòng đi bằng JSON nên gói đổi sang base64. */
export const toText = (b: Uint8Array): string => btoa(String.fromCharCode(...b));
export function fromText(s: string): Uint8Array | null {
  try { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); } catch { return null; }
}

/** Trạng thái một tay cầm nhìn từ màn hình. */
export class PadView {
  x = 0; y = 0; ax = 0; ay = 0;
  private mask = 0;
  private seq = -1;
  private counts = new Uint8Array(BUTTONS);
  private pending: number[] = new Array(BUTTONS).fill(0);

  feed(p: Packet): void {
    const first = this.seq < 0, d = (p.seq - this.seq) & 0xffff;
    if (p.kind !== 1 || (!first && (d === 0 || d >= 0x8000))) return; // trùng hoặc cũ hơn
    this.seq = p.seq;
    this.x = p.x; this.y = p.y; this.ax = p.ax; this.ay = p.ay; this.mask = p.held;
    for (let i = 0; i < BUTTONS; i++) {
      const n = (p.presses[i] - this.counts[i]) & 255;
      this.counts[i] = p.presses[i];
      if (!first) this.pending[i] += n > 8 ? 1 : n; // hiệu lớn bất thường: coi là một cú
    }
  }
  held(i: number): boolean { return (this.mask & (1 << i)) !== 0; }
  /** true đúng một lần cho mỗi cú nhấn */
  takePress(i: number): boolean { if (!(this.pending[i] > 0)) return false; this.pending[i]--; return true; }
  /** Nhả hết (mất liên lạc). Giữ mốc đếm nên không sinh cú nhấn ma; ax, ay giữ để còn đọc hướng ngắm lúc nhả. */
  clear(): void { this.x = this.y = this.mask = 0; this.pending.fill(0); }
  /** Kết nối mới: gói kế tiếp chỉ lấy mốc. */
  reset(): void { this.clear(); this.ax = this.ay = 0; this.seq = -1; }
}

/** Quyết định lúc điện thoại gửi gói. Giờ tính bằng ms. */
export class Pace {
  /** đang đi đường dự phòng */ relay = false;
  private last = -Infinity;
  private dirty = false;
  private urgent = false;
  private repeats = 0;
  private echoed = -Infinity;

  /** Gói này có xin echo không. Đường dự phòng chỉ khoảng 1 lần/giây: echo do màn hình gửi lên cũng tính vào hạn mức. */
  echo(seq: number, now: number): boolean {
    if (!this.relay) return seq % 5 === 0;
    if (now - this.echoed < 990) return false;
    this.echoed = now;
    return true;
  }

  /** Trạng thái đổi; button = nhấn hay nhả nút, gửi ngay không chờ. */
  change(button = false): void { this.dirty = true; if (button) this.urgent = true; }
  /** còn bao nhiêu ms thì gửi gói kế, 0 = ngay */
  wait(now: number): number {
    if (this.urgent) return 0;
    const gap = this.dirty ? (this.relay ? 50 : 1000 / 120) : this.relay ? 1000 : this.repeats ? 16 : 50;
    return Math.max(0, this.last + gap - now);
  }
  sent(now: number): void {
    // đường thẳng không đảm bảo tới: lặp thêm 3 gói sau lần đổi cuối
    if (this.dirty) this.repeats = 3; else if (this.repeats) this.repeats--;
    this.dirty = this.urgent = false;
    this.last = now;
  }
}
