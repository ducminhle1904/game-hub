// Tiện ích DOM. Chuỗi con luôn thành text node nên tên người chơi an toàn.
import { iconSvg } from './icons.ts';

export type Kid = Node | string | number | null | false | undefined;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k !== null && k !== false && k !== undefined) e.append(typeof k === 'number' ? String(k) : k);
  return e;
}
export function icon(name: string, cls = ''): HTMLElement {
  const s = el('i', `ic ${cls}`);
  s.innerHTML = iconSvg(name); // chỉ SVG tĩnh trong code
  return s;
}
export function button(cls: string, onClick: () => void, ...kids: Kid[]): HTMLButtonElement {
  const b = el('button', `btn ${cls}`, ...kids);
  b.type = 'button';
  b.addEventListener('click', () => { onClick(); b.blur(); });
  return b;
}
/** ghi chữ chỉ khi đổi */
export function text(e: Element, v: string) { if (e.textContent !== v) e.textContent = v; }
export const clock = (s: number) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
