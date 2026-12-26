// Bàn phím + chuột (ngón tay không giả làm chuột ở đây). Trả về hướng đi theo camera và các lần bấm trong khung.
import { onInterrupt } from '@hub/core/input/interrupt.ts';

export class Controls {
  readonly down = new Set<string>(); private hits: string[] = [];
  mx = innerWidth / 2; my = innerHeight / 2; fire = false; wheel = 0; dragX = 0; private rmb = false; onKey: (code: string, e: KeyboardEvent) => void = () => {};
  /** UI đang chiếm chuột/phím */ busy: () => boolean = () => false;
  constructor(el: HTMLElement) {
    addEventListener('keydown', (e) => { if (e.repeat) { if (e.code === 'Tab') e.preventDefault(); return; } this.onKey(e.code, e); if (this.busy()) return; if (['Tab', 'Space', 'AltLeft'].includes(e.code)) e.preventDefault(); this.down.add(e.code); this.hits.push(e.code); });
    addEventListener('keyup', (e) => { this.down.delete(e.code); this.onKey('-' + e.code, e); });
    onInterrupt(() => { this.down.clear(); this.fire = this.rmb = false; });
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
    const l = Math.hypot(r, f) || 1, s = Math.sin(camYaw), c = Math.cos(camYaw); return { x: (r * c - f * s) / l, z: (-r * s - f * c) / l };
  }
}
