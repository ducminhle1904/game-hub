// Những việc của trang game khi chạy trên điện thoại: nhắc xoay ngang, toàn màn hình, giữ sáng màn hình, chặn phóng to.
// Chỉ dành cho trang game chơi ngang, toàn màn hình. Trang cuộn được như sảnh thì chỉ dùng mode.ts.
import { isPortrait } from './logic.ts';
import { interrupt } from './interrupt.ts';
import { isTouch, isTyping, onInputMode } from './mode.ts';
import { el } from '../ui/dom.ts';

export interface Phone {
  /** lời nhắc xoay ngang đang che màn hình */ readonly covered: boolean;
  /** Đang chơi thì giữ màn hình sáng. Gọi mỗi khung cũng được. */ playing(on: boolean): void;
}

/** Gọi một lần khi mở trang. onCover: lời nhắc xoay vừa hiện (true) hay vừa ẩn (false); lúc hiện thì điều khiển đang giữ đã được nhả. */
export function setupPhone(o: { onCover?: (on: boolean) => void; /** trang chỉ có tay cầm: nhắc xoay không phụ thuộc đang cảm ứng hay chuột */ always?: boolean } = {}): Phone {
  autoFullscreen();
  // Safari có cử chỉ phóng to riêng, không theo touch-action ở mọi bản
  addEventListener('gesturestart', (e) => e.preventDefault());
  const covered = rotateGate(o.onCover, o.always), playing = keepAwake();
  return { get covered() { return covered(); }, playing };
}

function rotateGate(onCover?: (on: boolean) => void, always = false): () => boolean {
  const art = el('div', 'rotate-art'), gate = el('div', 'rotate-gate', art, el('b', '', 'Xoay ngang máy để chơi'), el('span', '', 'Nếu màn hình không xoay theo, hãy tắt khoá xoay của máy.'));
  art.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><g class="rotate-phone"><rect x="38" y="16" width="44" height="88" rx="9"/><path d="M54 25h12M54 96h12"/></g><path d="M100 34A46 46 0 0 0 78 15M88 12l-11 2 5 10M20 86a46 46 0 0 0 22 19M32 108l11-2-5-10"/></svg>';
  gate.setAttribute('role', 'alert'); gate.hidden = true; document.body.append(gate);
  let portrait = innerHeight > innerWidth, on = false;
  const check = () => {
    const type = screen.orientation?.type;
    portrait = isPortrait(innerWidth, innerHeight, isTyping(), type ? type.startsWith('portrait') : null, portrait);
    const next = (always || isTouch()) && portrait; if (next === on) return;
    on = next; gate.hidden = !on; if (on) interrupt(); onCover?.(on);
  };
  addEventListener('resize', check); addEventListener('orientationchange', check); screen.orientation?.addEventListener?.('change', check);
  document.addEventListener('focusout', () => setTimeout(check, 400)); // đợi bàn phím ảo thu lại
  onInputMode(check); queueMicrotask(check); // sau khi trang gọi đã nhận được kết quả
  return () => on;
}

/** Android: chạm lần đầu thì vào toàn màn hình và khoá ngang. iPhone không có, máy tính không khoá được chiều: bỏ qua. */
function autoFullscreen(): void {
  const page = document.documentElement, turn = screen.orientation as (ScreenOrientation & { lock?: (o: 'landscape') => Promise<void> }) | undefined;
  if (!page.requestFullscreen || !turn?.lock || !matchMedia('(pointer: coarse)').matches) return;
  let want = true;
  addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || !want || document.fullscreenElement) return;
    want = false;
    page.requestFullscreen({ navigationUI: 'hide' }).then(() => turn.lock!('landscape')).catch(() => { /* máy từ chối: chơi trong khung trình duyệt */ });
  }, true);
  // Người chơi tự thoát thì thôi; rời tab làm mất toàn màn hình thì chạm lần tới vào lại
  document.addEventListener('visibilitychange', () => { if (!document.hidden) want = true; });
}

/** Trình duyệt tự thu wake lock khi ẩn tab nên phải xin lại lúc hiện. */
function keepAwake(): (on: boolean) => void {
  let want = false, busy = false, again = false, lock: WakeLockSentinel | null = null;
  const sync = async () => {
    if (!navigator.wakeLock) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      if (want && !lock && !document.hidden) {
        const l = await navigator.wakeLock.request('screen');
        lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; });
      }
      if (!want && lock) { const l = lock; lock = null; await l.release(); }
    } catch { /* pin yếu hoặc bị cấm: màn hình tắt như thường, lần hiện tab sau xin lại */ }
    busy = false;
    if (again) { again = false; void sync(); }
  };
  document.addEventListener('visibilitychange', () => void sync());
  return (on) => { if (on !== want) { want = on; void sync(); } };
}
