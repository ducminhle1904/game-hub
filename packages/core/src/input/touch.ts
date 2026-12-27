// Điều khiển ảo: cần, vùng kéo, nút giữ. Mỗi món giữ pointerId riêng nên nhiều ngón chạy độc lập.
// Chỉ hiện khi đang cảm ứng và lớp được bật (hoặc `always`: trang chỉ có tay cầm). Vị trí, cỡ, hình do CSS của từng game đặt qua `cls`.
import { DragTracker, stickVec, type DragDelta, type Vec } from './logic.ts';
import { onInterrupt } from './interrupt.ts';
import { isTouch, onInputMode } from './mode.ts';
import { el, type Kid } from '../ui/dom.ts';

export interface Stick {
  /** vùng nhận ngón */ readonly el: HTMLElement;
  /** -1..1, x dương = phải, y dương = lên; luôn là cùng một object */ readonly v: Readonly<Vec>;
  readonly active: boolean;
}
export interface DragArea {
  readonly el: HTMLElement;
  /** số ngón đang đặt trong vùng, 0..2 */ readonly count: number;
  /** độ dịch từ lần gọi trước; gọi mỗi khung, đừng giữ lại object trả về */ take(): DragDelta;
}
export interface HoldButton {
  readonly el: HTMLElement;
  readonly held: boolean;
  /** true đúng một lần cho mỗi lần nhấn, kể cả khi nhấn rồi nhả giữa hai khung */ takePress(): boolean;
  /** độ lệch từ chỗ đặt ngón (px, y dương = xuống), chỉ chạy khi `drag: true`; đưa vào `stickVec` nếu cần hướng */ readonly pull: Readonly<Vec>;
  /** kéo ngay trên nút: độ dịch từ lần gọi trước, chỉ chạy khi `drag: true` */ take(): DragDelta;
}
export interface TouchLayer {
  readonly root: HTMLElement;
  /** Cần ảo hiện ở nơi đặt ngón trong vùng. radius: px từ tâm tới hết cỡ; dead: phần bán kính coi như đứng yên. */
  stick(cls: string, o?: { radius?: number; dead?: number }): Stick;
  /** Vùng kéo. onTap: chạm nhanh, toạ độ cửa sổ. Đặt trước các nút để nút nằm trên. */
  drag(cls: string, o?: { onTap?: (x: number, y: number) => void }): DragArea;
  /** Nút giữ. onUp(cancelled): cancelled = bị ngắt chứ không phải người chơi nhả. */
  button(cls: string, o: { label: string; drag?: boolean; onDown?: () => void; onUp?: (cancelled: boolean) => void }, ...kids: Kid[]): HoldButton;
  /** Bỏ một món (cần, vùng kéo, nút): nhả đúng món đó, các món khác giữ nguyên. */
  remove(item: { readonly el: HTMLElement }): void;
  /** Tắt là ẩn và nhả hết. Mặc định tắt. */
  enable(on: boolean): void;
  /** Nhả mọi thứ đang giữ. Tự gọi khi mất focus, ẩn tab, xoay máy, đổi sang chuột hoặc bị tắt. */
  release(): void;
}

interface Handler { down(e: PointerEvent): boolean; move(e: PointerEvent): void; up(e: PointerEvent, cancelled: boolean): void }
/** Nối một phần tử với các ngón của riêng nó. Trả hàm nhả hết. */
function bind(node: HTMLElement, h: Handler): () => void {
  const live = new Map<number, PointerEvent>();
  const end = (e: PointerEvent, cancelled: boolean) => { if (live.delete(e.pointerId)) h.up(e, cancelled); };
  node.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || live.has(e.pointerId)) return;
    e.preventDefault(); // không sinh mousedown, mouseup giả
    if (!h.down(e)) return;
    live.set(e.pointerId, e);
    try { node.setPointerCapture(e.pointerId); } catch { /* ngón đã nhấc trước khi kịp giữ: pointerup vẫn tới */ }
  });
  node.addEventListener('pointermove', (e) => { if (live.has(e.pointerId)) h.move(e); });
  node.addEventListener('pointerup', (e) => end(e, false));
  node.addEventListener('pointercancel', (e) => end(e, true));
  node.addEventListener('lostpointercapture', (e) => end(e, true));
  return () => { for (const [id, e] of [...live]) { end(e, true); if (node.hasPointerCapture(id)) node.releasePointerCapture(id); } };
}

export function createTouchLayer(parent: HTMLElement, { always = false } = {}): TouchLayer {
  const root = el('div', 'touch-layer'), drops = new Map<HTMLElement, () => void>();
  let on = false;
  const release = () => { for (const f of drops.values()) f(); };
  const show = () => { root.hidden = !on || (!always && !isTouch()); if (root.hidden) release(); };
  const add = (cls: string, ...kids: Kid[]) => { const n = el('div', cls, ...kids); root.append(n); return n; };
  onInterrupt(release); onInputMode(show); show();
  parent.append(root);
  return {
    root, release,
    remove({ el: node }) { drops.get(node)?.(); drops.delete(node); node.remove(); },
    enable(v) { if (v !== on) { on = v; show(); } },
    stick(cls, { radius = 56, dead = 0.14 } = {}) {
      const knob = el('i'), base = el('div', 'touch-base', knob), node = add(`touch-stick ${cls}`, base), v: Vec = { x: 0, y: 0 };
      let id: number | null = null, x0 = 0, y0 = 0;
      base.style.setProperty('--r', `${radius}px`);
      const put = (dx: number, dy: number) => {
        stickVec(dx, dy, radius, dead, v);
        const k = Math.min(1, radius / (Math.hypot(dx, dy) || 1)); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      };
      drops.set(node, bind(node, {
        down(e) {
          if (id !== null) return false;
          id = e.pointerId; x0 = e.clientX; y0 = e.clientY;
          const r = node.getBoundingClientRect(); base.style.left = `${x0 - r.left}px`; base.style.top = `${y0 - r.top}px`;
          node.classList.add('on'); put(0, 0); return true;
        },
        move(e) { put(e.clientX - x0, e.clientY - y0); },
        up() { id = null; node.classList.remove('on'); put(0, 0); },
      }));
      return { el: node, v, get active() { return id !== null; } };
    },
    drag(cls, { onTap } = {}) {
      const node = add(`touch-drag ${cls}`), t = new DragTracker();
      drops.set(node, bind(node, {
        down: (e) => t.down(e.pointerId, e.clientX, e.clientY, e.timeStamp),
        move: (e) => t.move(e.pointerId, e.clientX, e.clientY),
        up(e, cancelled) { if (cancelled) t.cancel(e.pointerId); else if (t.up(e.pointerId, e.timeStamp)) onTap?.(e.clientX, e.clientY); },
      }));
      return { el: node, get count() { return t.count; }, take: () => t.take() };
    },
    button(cls, { label, drag = false, onDown, onUp }, ...kids) {
      const node = add(`touch-btn ${cls}`, ...kids), t = new DragTracker(), pull: Vec = { x: 0, y: 0 };
      node.setAttribute('role', 'button'); node.setAttribute('aria-label', label);
      let id: number | null = null, pressed = false, x0 = 0, y0 = 0;
      drops.set(node, bind(node, {
        down(e) {
          if (id !== null) return false;
          id = e.pointerId; x0 = e.clientX; y0 = e.clientY; pressed = true; node.classList.add('on');
          if (drag) t.down(id, x0, y0, e.timeStamp);
          onDown?.(); return true;
        },
        move(e) { if (drag) { t.move(e.pointerId, e.clientX, e.clientY); pull.x = e.clientX - x0; pull.y = e.clientY - y0; } },
        up(e, cancelled) {
          id = null; pull.x = pull.y = 0; node.classList.remove('on');
          // bị ngắt thì cú nhấn chưa kịp đọc cũng bỏ
          if (cancelled) { t.cancel(); pressed = false; } else t.up(e.pointerId, e.timeStamp);
          onUp?.(cancelled);
        },
      }));
      return { el: node, pull, get held() { return id !== null; }, takePress() { const p = pressed; pressed = false; return p; }, take: () => t.take() };
    },
  };
}
