// Đang chơi bằng cảm ứng hay chuột và phím. CSS đọc ở <html data-input="touch|mouse">.
import { ModeTracker, type InputMode, type ModeSignal } from './logic.ts';

export type { InputMode };
const tracker = new ModeTracker(matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse');
const subs = new Set<(m: InputMode) => void>();

export const inputMode = (): InputMode => tracker.mode;
export const isTouch = (): boolean => tracker.mode === 'touch';
/** Gọi `fn` mỗi lần đổi chế độ (không gọi ngay). Trả hàm huỷ. */
export function onInputMode(fn: (m: InputMode) => void): () => void { subs.add(fn); return () => { subs.delete(fn); }; }

/** Đang gõ vào ô chữ, tức có thể bàn phím ảo đang mở. */
export function isTyping(target: EventTarget | null = document.activeElement): boolean {
  return target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && !/^(range|checkbox|radio|button|submit|color)$/.test(target.type)) || (target instanceof HTMLElement && target.isContentEditable);
}

const show = () => { document.documentElement.dataset.input = tracker.mode; };
function feed(s: ModeSignal): void { if (tracker.feed(s)) { show(); for (const f of subs) f(tracker.mode); } }
show();
const opt = { capture: true, passive: true };
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) addEventListener(type, (e) => {
  if (e.pointerType === 'touch') feed({ kind: 'touch', t: e.timeStamp });
  else if (e.pointerType === 'mouse') feed({ kind: 'mouse', t: e.timeStamp, x: e.screenX, y: e.screenY, dx: e.movementX, dy: e.movementY, press: type === 'pointerdown' });
}, opt);
// Phím do code giả ra (nút ảo gọi lại lệnh của phím) không tính là dùng bàn phím
addEventListener('keydown', (e) => { if (e.isTrusted && e.code) feed({ kind: 'key', typing: isTyping(e.target) }); }, opt);
