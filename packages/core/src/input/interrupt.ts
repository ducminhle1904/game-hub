// Lúc người chơi không còn điều khiển được nữa: mất focus, ẩn tab, rời trang, xoay máy, bị lời nhắc xoay che.
// Trình duyệt không hứa gửi pointerup hay keyup trong các lúc này, nên thứ gì đang giữ phải tự nhả.
const subs = new Set<() => void>();
/** Gọi `fn` khi phải nhả hết. Trả hàm huỷ. */
export function onInterrupt(fn: () => void): () => void { subs.add(fn); return () => { subs.delete(fn); }; }
export function interrupt(): void { for (const f of subs) f(); }

addEventListener('blur', interrupt);
addEventListener('pagehide', interrupt);
addEventListener('orientationchange', interrupt);
screen.orientation?.addEventListener?.('change', interrupt);
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
