// Mở tiếng trên trình duyệt chặn tự phát. Đặt ngón xuống không được tính là thao tác kích hoạt, nhấc lên mới tính,
// và một lần thử có thể hụt, nên cứ thử ở mọi thao tác cho tới khi `running`.

/** Gọi resume nếu tiếng chưa chạy, kể cả `interrupted` của iOS (có cuộc gọi, chuyển app). */
export function resumeAudio(c: AudioContext): void {
  if (c.state !== 'running' && c.state !== 'closed' && !document.hidden) c.resume().catch(() => { /* chưa được phép: đợi thao tác sau */ });
}

/** `open` chạy ở mỗi thao tác kích hoạt và khi quay lại tab: tạo context nếu muốn, trả null khi chưa có. gesture = false nghĩa là không phải thao tác, đừng tạo mới. */
export function keepAudio(open: (gesture: boolean) => AudioContext | null): void {
  let watched: AudioContext | null = null;
  const run = (gesture: boolean) => {
    const c = open(gesture); if (!c) return;
    if (c !== watched) { watched = c; c.addEventListener('statechange', () => resumeAudio(c)); }
    resumeAudio(c);
  };
  for (const ev of ['mousedown', 'pointerup', 'touchend', 'click', 'keydown'] as const) addEventListener(ev, () => run(true), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(false); });
  addEventListener('pageshow', () => run(false));
}
