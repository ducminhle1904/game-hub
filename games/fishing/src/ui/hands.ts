// Hai tấm nhắc việc của hai tay: phím (bên trái) và chuột. Dùng chung cho mọi chế độ.
import type { Hand, Hands } from './cue.ts';
import { ICON } from './icons.ts';
import { el, kbd, both } from './util.ts';

const MOUSE: Record<Hand, string> = {
  hold: both(`${ICON.mouse}<span>GIỮ CHUỘT TRÁI</span>`, `${ICON.tap}<span>GIỮ NÚT CUỐN</span>`),
  free: both(`${ICON.mouseUp}<span>THẢ CHUỘT</span>`, `${ICON.tapUp}<span>THẢ NÚT CUỐN</span>`),
  pulse: both(`${ICON.mouse}<span>NHẤP TỪNG NHỊP</span>`, `${ICON.tap}<span>NHẤP TỪNG NHỊP</span>`),
  tap: both(`${ICON.mouse}<span>NHẤP LIÊN TỤC</span>`, `${ICON.tap}<span>NHẤP LIÊN TỤC</span>`),
};
const side = (key: string, icon: string, keys: string, touch: string) => both(`${kbd(key)}${icon}<span>${keys}</span>`, `${icon}<span>${touch}</span>`);
const SIDE = {
  left: side('A', ICON.left, 'GHÌM TRÁI', 'CẦN ẢO SANG TRÁI'),
  right: side('D', ICON.right, 'GHÌM PHẢI', 'CẦN ẢO SANG PHẢI'),
  lower: side('S', ICON.down, 'HẠ CẦN', 'CẦN ẢO XUỐNG'),
};
const TILE = (cls: string) => `<div class="cue ${cls}" role="status" aria-live="assertive"><i class="cue-fill"></i><span class="cue-body"></span></div>`;

export function createHands(parent: Element) {
  const root = el(parent, 'div', 'hands', `${TILE('side off')}${TILE('mouse')}`);
  const [sideEl, mouseEl] = [...root.children] as HTMLElement[];
  const [sideBody, mouseBody] = [sideEl, mouseEl].map((e) => e.querySelector<HTMLElement>('.cue-body')!);
  const [sideFill, mouseFill] = [sideEl, mouseEl].map((e) => e.querySelector<HTMLElement>('.cue-fill')!);
  let hand: Hand | null = null, way: keyof typeof SIDE | '' | null = null, soon = -1, k = -1, nag = 0;
  return {
    el: root,
    /** k = 0..1 báo trước đã đầy tới đâu */
    set(h: Hands, fill: number): void {
      if (h.hand !== hand) { hand = h.hand; mouseBody.innerHTML = MOUSE[hand]; mouseEl.dataset.tone = hand; }
      const s = h.lower ? 'lower' : h.side < 0 ? 'left' : h.side > 0 ? 'right' : '';
      if (s !== way) {
        way = s; sideEl.classList.toggle('off', !s);
        if (s) { sideBody.innerHTML = SIDE[s]; sideEl.dataset.tone = s === 'lower' ? 'free' : 'side'; }
      }
      // báo trước: tấm mang việc mới thì viền đứt, có vạch đầy dần
      const on = !h.soon ? 0 : s ? 1 : 2;
      if (on !== soon) { soon = on; k = -1; sideEl.classList.toggle('warn', on === 1); mouseEl.classList.toggle('warn', on === 2); }
      const v = on ? Math.round(fill * 50) / 50 : 0;
      if (v !== k) { k = v; (on === 1 ? sideFill : mouseFill).style.transform = `scaleX(${v})`; }
    },
    /** tấm chuột (hay tấm phím ghìm) chớp để gọi mắt người chơi */
    flash(side = false): void {
      this.calm();
      const e = side ? sideEl : mouseEl; e.classList.add('nag');
      nag = window.setTimeout(() => e.classList.remove('nag'), 4000);
    },
    /** làm đúng rồi thì thôi chớp */
    calm(): void { clearTimeout(nag); sideEl.classList.remove('nag'); mouseEl.classList.remove('nag'); },
  };
}
