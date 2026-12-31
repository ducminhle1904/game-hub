// Bàn phím và chuột. Chuột trái, phải là chiêu; giữ chuột giữa hoặc Z, C để xoay camera.
export class Controls {
  readonly down = new Set<string>(); private hits: string[] = [];
  mx = innerWidth / 2; my = innerHeight / 2; lmb = false; rmb = false;
  private mmb = false; private wheel = 0; private drag = 0;
  onKey: (code: string, up: boolean, e: KeyboardEvent) => void = () => {};
  /** UI đang chiếm chuột, phím */ busy: () => boolean = () => false;
  constructor(el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.onKey(e.code, false, e);
      if (this.busy()) return;
      if (['Tab', 'Space', 'AltLeft'].includes(e.code)) e.preventDefault();
      this.down.add(e.code); this.hits.push(e.code);
    });
    addEventListener('keyup', (e) => { this.down.delete(e.code); this.onKey(e.code, true, e); });
    addEventListener('blur', () => { this.down.clear(); this.lmb = this.rmb = this.mmb = false; });
    el.addEventListener('pointerdown', (e) => {
      if (e.button === 0) { this.lmb = true; this.hits.push('MouseL'); }
      if (e.button === 2) { this.rmb = true; this.hits.push('MouseR'); }
      if (e.button === 1) { this.mmb = true; e.preventDefault(); }
    });
    addEventListener('pointerup', (e) => { if (e.button === 0) this.lmb = false; if (e.button === 2) this.rmb = false; if (e.button === 1) this.mmb = false; });
    addEventListener('pointermove', (e) => { this.mx = e.clientX; this.my = e.clientY; if (this.mmb) this.drag += e.movementX; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    // Kéo chuột trên ảnh hay chữ bôi đen là trình duyệt kéo-thả, rồi gửi pointercancel thay cho pointerup.
    addEventListener('dragstart', (e) => e.preventDefault());
    addEventListener('pointercancel', () => { this.lmb = this.rmb = this.mmb = false; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 40); }, { passive: false });
  }
  take(): string[] { const h = this.hits; this.hits = []; return h; }
  takeWheel(): number { const w = this.wheel; this.wheel = 0; return w; }
  takeDrag(): number { const d = this.drag; this.drag = 0; return d; }
  /** hướng đi trên sàn theo góc camera */
  move(camYaw: number): { x: number; z: number } {
    const k = (c: string) => (this.down.has(c) ? 1 : 0), r = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), f = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    const l = Math.hypot(r, f) || 1, s = Math.sin(camYaw), c = Math.cos(camYaw);
    return { x: (r * c - f * s) / l, z: (-r * s - f * c) / l };
  }
}
