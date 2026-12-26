// Cài sảnh ra màn hình chính để chơi không có thanh địa chỉ. iPhone chỉ cài tay được nên hiện lời chỉ dẫn, Android có nút khi trình duyệt cho phép.
import { button, el } from '@hub/core/ui/dom.ts';

interface InstallEvent extends Event { prompt(): Promise<unknown> }
const KEY = 'hub.install';

export function setupInstall(): void {
  const box = document.querySelector<HTMLElement>('.install')!, ua = navigator.userAgent;
  const installed = (navigator as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  if (installed) return;
  const show = (...kids: Node[]) => { box.replaceChildren(...kids); box.hidden = false; };

  if (/Android/.test(ua)) {
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      // mỗi sự kiện chỉ hỏi được một lần; người chơi từ chối thì trình duyệt tự quyết khi nào cho hỏi lại
      show(button('small', () => { box.hidden = true; void (e as InstallEvent).prompt(); }, 'Cài ra màn hình chính'));
    });
    addEventListener('appinstalled', () => { box.hidden = true; });
    return;
  }
  // Chrome, Firefox, trình duyệt trong ứng dụng khác trên iPhone có tên riêng, hoặc thiếu "Version/… Safari/"
  if (!/iPhone|iPod/.test(ua) || !/Version\/.*Safari\//.test(ua) || /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA|Ddg|YaBrowser/.test(ua)) return;
  try { if (localStorage.getItem(KEY)) return; } catch { /* chế độ riêng tư */ }
  const close = button('small', () => { box.hidden = true; try { localStorage.setItem(KEY, 'off'); } catch { /* chế độ riêng tư */ } }, 'Tắt');
  close.setAttribute('aria-label', 'Tắt gợi ý cài ra màn hình chính');
  show(el('p', '', 'Chơi toàn màn hình: bấm ', el('b', '', 'Chia sẻ'), ', rồi ', el('b', '', 'Thêm vào MH chính'), '.'), close);
}
