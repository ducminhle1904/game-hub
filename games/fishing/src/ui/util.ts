import type { Words } from '../contracts.ts';

export function el(parent: Element, tag: string, cls: string, html = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  parent.appendChild(e);
  return e;
}
/** Đoạn HTML có hai cách nói: chơi bằng phím chuột, và bằng cảm ứng. CSS tự hiện đúng bản theo cách đang chơi. */
export const both = (keys: string, touch: string): string => `<span class="by-keys">${keys}</span><span class="by-touch">${touch}</span>`;
/** Ghi lời vào phần tử, lời có hai cách nói thì ghi cả hai. */
export function put(e: Element, w: Words | null): void {
  if (w === null || typeof w === 'string') { e.textContent = w ?? ''; return; }
  e.textContent = '';
  el(e, 'span', 'by-keys').textContent = w.keys; el(e, 'span', 'by-touch').textContent = w.touch;
}
/** Số kiểu Việt: phẩy thập phân, chấm hàng nghìn. */
export const num = (v: number, digits = 0): string => v.toLocaleString('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits === 1 ? 1 : 0 });
export const kbd = (k: string): string => `<kbd>${k}</kbd>`;
