// Bàn phím + chuột (ngón tay không giả làm chuột ở đây), và nguồn thứ hai là điều khiển chạm trong touch.ts.
// Trả về hướng đi theo camera và các lần bấm trong khung.
import { onInterrupt } from '@hub/core/input/interrupt.ts';
import { BTN } from '../../shared/types.ts';
import { aimGain, Pulse, RUN_AT } from './touch-logic.ts';

export class Controls {
  readonly down = new Set<string>(); private hits: string[] = [];
  mx = innerWidth / 2; my = innerHeight / 2; fire = false; wheel = 0; dragX = 0; private rmb = false; onKey: (code: string, e: KeyboardEvent) => void = () => {};
  /** UI đang chiếm chuột/phím */ busy: () => boolean = () => false;
  /** cần ảo, -1..1, y dương = lên */ readonly walk = { x: 0, y: 0 };
  readonly jump = new Pulse(); readonly dash = new Pulse();
  /** đang kéo từ ô kỹ năng để chọn hướng ném (-1..1, y dương = lên); null = theo hướng đang nhìn */ pull: { x: number; y: number } | null = null;
  /** lớp chạm đổ dữ liệu vào đây, gọi đầu mỗi khung */ poll: (dt: number) => void = () => {};
  private zoom = 1; private tap: { x: number; y: number } | null = null; private padFire = false;
  constructor(el: HTMLElement) {
    addEventListener('keydown', (e) => { if (e.repeat) { if (e.code === 'Tab') e.preventDefault(); return; } this.onKey(e.code, e); if (this.busy()) return; if (['Tab', 'Space', 'AltLeft'].includes(e.code)) e.preventDefault(); this.down.add(e.code); this.hits.push(e.code); });
    addEventListener('keyup', (e) => { this.down.delete(e.code); this.onKey('-' + e.code, e); });
    onInterrupt(() => { this.down.clear(); this.fire = this.rmb = this.padFire = false; this.jump.clear(); this.dash.clear(); });
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; if (e.button === 0) { this.fire = true; this.hits.push('LMB'); } if (e.button === 2 || e.button === 1) { this.rmb = true; e.preventDefault(); } });
    addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') return; if (e.button === 0) this.fire = false; if (e.button === 2 || e.button === 1) this.rmb = false; });
    addEventListener('pointercancel', (e) => { if (e.pointerType !== 'touch') this.fire = this.rmb = false; });
    addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; this.mx = e.clientX; this.my = e.clientY; if (this.rmb) this.dragX += e.movementX; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 40); }, { passive: false });
  }
  take(): string[] { const h = this.hits; this.hits = []; return h; }
  takeWheel(): number { const w = this.wheel; this.wheel = 0; return w; }
  takeDrag(): number { const d = this.dragX; this.dragX = 0; return d; }
  move(camYaw: number): { x: number; z: number } {
    const k = (c: string) => (this.down.has(c) ? 1 : 0), r = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), f = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    if (!r && !f) return this.toWorld(this.walk.x, this.walk.y, camYaw);
    const l = Math.hypot(r, f) || 1; return this.toWorld(r / l, f / l, camYaw);
  }
  /** hướng trên màn hình (phải, lên) → hướng trên sàn */
  toWorld(r: number, f: number, camYaw: number): { x: number; z: number } { const s = Math.sin(camYaw), c = Math.cos(camYaw); return { x: r * c - f * s, z: -r * s - f * c }; }
  /** Nút của một bước mô phỏng. Phím Shift gộp chạy và lướt; bằng chạm thì đẩy hết cần chỉ chạy, lướt có nút riêng. */
  buttons(moving: boolean): number {
    const shift = this.down.has('ShiftLeft') || this.down.has('ShiftRight'), jump = this.jump.next(), dash = this.dash.next();
    return (this.down.has('Space') || jump ? BTN.JUMP : 0) | (shift || Math.hypot(this.walk.x, this.walk.y) >= RUN_AT ? BTN.SPRINT : 0) | ((shift && moving) || dash ? BTN.DASH : 0);
  }

  // ───── lớp chạm gọi vào ─────
  /** như gõ một phím */
  press(code: string): void { if (!this.busy()) this.hits.push(code); }
  tapAt(x: number, y: number): void { this.tap = { x, y }; }
  /** Nút bắn. pressed: có lần nhấn mới từ khung trước, kể cả đã nhả rồi: vẫn phải ra một phát. */
  trigger(held: boolean, pressed: boolean): void {
    if (pressed) this.press('LMB');
    if (held || pressed) this.fire = true; else if (this.padFire) this.fire = false;
    this.padFire = held || pressed;
  }
  /** Dời tâm ngắm theo quãng ngón kéo, kẹp trong màn hình. */
  nudgeAim(dx: number, dy: number, dt: number): void {
    const k = aimGain(Math.hypot(dx, dy) / Math.max(dt, 0.008));
    this.mx = Math.min(innerWidth - 8, Math.max(8, this.mx + dx * k)); this.my = Math.min(innerHeight - 8, Math.max(8, this.my + dy * k));
  }
  pinch(k: number): void { this.zoom *= k; }
  takeTap(): { x: number; y: number } | null { const t = this.tap; this.tap = null; return t; }
  takeZoom(): number { const z = this.zoom; this.zoom = 1; return z; }
}
