export function el(parent: Element, tag: string, cls: string, html = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  parent.appendChild(e);
  return e;
}
/** Số kiểu Việt: phẩy thập phân, chấm hàng nghìn. */
export const num = (v: number, digits = 0): string => v.toLocaleString('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits === 1 ? 1 : 0 });
export const kbd = (k: string): string => `<kbd>${k}</kbd>`;
