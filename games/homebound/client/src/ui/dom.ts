// Nút có tiếng và chấm màu, dùng chung cho các mảnh giao diện.
import { button, el } from '@hub/core/ui/dom.ts';
import type { UICallbacks } from '../contracts.ts';

export type Btn = (cls: string, label: string, on: () => void, sound?: 'uiClick' | 'uiBack') => HTMLButtonElement;
export const makeBtn = (cb: UICallbacks): Btn => (cls, label, on, sound = 'uiClick') => {
  const b = button(cls, () => { cb.sound(sound); on(); }, label);
  b.addEventListener('pointerenter', () => cb.sound('uiHover'));
  return b;
};
export const dot = (color: string) => { const d = el('i', 'hb-dot'); d.style.background = color; return d; };
