// Bàn phím và chuột. Chuột phải ngắm, chuột trái bắn; con trỏ bị khoá khi đang chơi.
import { onInterrupt } from '@hub/core/input/interrupt.ts';
import { btnBits, moveDir } from './ui/keys.ts';

export class Controls {
  private readonly down = new Set<string>();
  /** cú nhấn chưa được đọc: nhấn rồi nhả giữa hai tick vẫn tính */
  private readonly hits = new Set<string>();
  private readonly merged = new Set<string>();
  private readonly delta = { dx: 0, dy: 0 };
  private readonly dir = { mx: 0, mz: 0 };
  private dx = 0; private dy = 0;
  /** UI đang chiếm chuột, phím */ busy: () => boolean = () => false;
  /** Esc hoặc mất khoá con trỏ trong lúc chơi */ onPause: () => void = () => {};
  /** phím 1..4: dùng TOOLS[i] */ onTool: (i: number) => void = () => {};
  /** Tab hoặc B: mở ba lô */ onBag: () => void = () => {};
  /** Enter lúc đang chơi (màn mở đầu); lúc chiếu phim UI tự nhận */ onSkip: () => void = () => {};

  constructor(private readonly canvas: HTMLElement) {
    addEventListener('keydown', (e) => {
      // UI vừa dùng phím này để đóng bảng
      if (e.defaultPrevented || this.busy()) return;
      if (e.code === 'Escape') { if (!e.repeat) this.onPause(); return; }
      if (e.code === 'Space') e.preventDefault();
      const tool = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      if (e.code === 'Tab' || e.code === 'KeyB') { e.preventDefault(); if (!e.repeat) this.onBag(); }
      else if (e.code === 'Enter') { if (!e.repeat) this.onSkip(); }
      else if (tool >= 0) { if (!e.repeat) this.onTool(tool); }
      else if (!e.repeat) this.press(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    canvas.addEventListener('mousedown', (e) => {
      if (this.busy()) return;
      // cú bấm để lấy lại con trỏ không tính là bắn
      if (document.pointerLockElement !== canvas) return this.lock();
      if (e.button === 0) this.press('MouseL');
      if (e.button === 2) this.press('MouseR');
    });
    addEventListener('mouseup', (e) => this.down.delete(e.button === 2 ? 'MouseR' : 'MouseL'));
    addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) { this.dx += e.movementX; this.dy += e.movementY; } });
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === canvas) return;
      this.release();
      if (!this.busy()) this.onPause();
    });
    onInterrupt(() => this.release());
  }
  private press(code: string) { this.down.add(code); this.hits.add(code); }
  release() { this.down.clear(); this.hits.clear(); this.dx = this.dy = 0; }
  /** xin khoá con trỏ; gọi trong một thao tác của người chơi */
  lock() {
    // Chrome từ chối nếu vừa thoát khoá xong: bấm lại vào canvas là được
    try { void (this.canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch(() => {}); } catch { /* không hỗ trợ */ }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  /** chuyển động chuột cộng dồn từ lần đọc trước, cho Rig.look */
  look(): { dx: number; dy: number } { this.delta.dx = this.dx; this.delta.dy = this.dy; this.dx = this.dy = 0; return this.delta; }
  buttons(): number {
    if (this.busy()) { this.hits.clear(); return 0; }
    this.merged.clear();
    for (const k of this.down) this.merged.add(k);
    for (const k of this.hits) this.merged.add(k);
    this.hits.clear();
    return btnBits(this.merged);
  }
  move(yaw: number): { mx: number; mz: number } {
    const d = moveDir(this.down, yaw, this.dir);
    if (this.busy()) d.mx = d.mz = 0;
    return d;
  }
}
