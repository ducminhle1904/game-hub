// Lời báo khi mất hình 3D mà không phục hồi được. Là DOM nên vẫn hiện khi WebGL đã chết. Kiểu dáng ở touch.css.
import { interrupt } from '../input/interrupt.ts';
import { el } from './dom.ts';

/** `detail`: một dòng kỹ thuật để người chơi chụp màn hình gửi lại. `dead`: không tạo được WebGL, tải lại có thể không đủ. Trả hàm gỡ. */
export function showLost(detail: string, reload: () => void, dead = false): () => void {
  const b = el('button', '', 'Tải lại'), box = el('div', 'gl-lost', el('b', '', 'Mất hình 3D'), el('span', '', `Trình duyệt đã tắt phần đồ hoạ của game. Tải lại để chơi tiếp.${dead ? ' Nếu tải lại vẫn vậy, tắt hẳn trình duyệt rồi mở lại.' : ''}`), b, el('small', '', detail));
  b.type = 'button'; b.onclick = reload;
  b.addEventListener('touchend', (e) => { e.preventDefault(); reload(); }); // ngón khác còn đè màn hình thì trình duyệt không sinh click
  box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', 'Mất hình 3D');
  // nhả cần, nút và chuột đang giữ để bấm được
  interrupt(); if (document.pointerLockElement) document.exitPointerLock();
  document.body.append(box);
  return () => box.remove();
}
