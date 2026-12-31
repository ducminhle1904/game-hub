// Toán nhỏ dùng chung giữa các game. Thuần: không three.js, không DOM.
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** phần đường còn lại đi được trong dt giây khi bám đích theo hàm mũ (không phụ thuộc nhịp khung) */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-dt * rate);
/** đưa góc về (-π, π] */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/**
 * Lò xo kéo `x` về 0, tính theo nghiệm đúng nên 30 hay 144 khung/giây ra cùng một đường. Đụng vào thì cộng thẳng vào `x` (lệch ngay) hoặc `v` (lấy đà).
 * `hz`: số nhịp mỗi giây. `z`: độ tắt, 0,3 là nảy vài lần, 0,9 là về gần như thẳng; phải nhỏ hơn 1.
 */
export class Spring {
  x = 0; v = 0;
  private a: number; private b: number;
  constructor(hz: number, z: number) { const w = 2 * Math.PI * hz; this.a = z * w; this.b = w * Math.sqrt(1 - z * z); }
  get still(): boolean { return this.x === 0 && this.v === 0; }
  step(dt: number): void {
    if (this.still) return;
    const { a, b, x, v } = this, e = Math.exp(-a * dt), c = Math.cos(b * dt) * e, s = (Math.sin(b * dt) / b) * e;
    this.x = x * c + (v + a * x) * s; this.v = v * c - (a * v + (a * a + b * b) * x) * s;
    if (Math.abs(this.x) < 1e-5 && Math.abs(this.v) < 1e-3) this.x = this.v = 0;
  }
}
