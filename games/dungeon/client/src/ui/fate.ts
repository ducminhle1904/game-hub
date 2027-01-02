// Chọn số phận con cọp: hai ô luôn cùng hiện, mỗi ô nói làm gì và được gì. Dùng chung cho màn riêng và màn hình lớn; điện thoại lấy `short`.
import { el, text } from '@hub/core/ui/dom.ts';
import { TIGER } from '../../../shared/config.ts';
import type { Fate } from '../../../shared/types.ts';
import { pic } from './pics.ts';

const FATES = ['saved', 'slain'] as const;
const hurt = `${Math.round((TIGER.fang - 1) * 100)}%`;
/** gain: cả câu cho màn hình · short: dòng nhỏ dưới nút điện thoại · how: việc phải làm, gọi đúng thứ đang thấy trên sân */
export const FATE_TEXT: Record<Fate, { name: string; how: string; gain: string; short: string; icon: string }> = {
  saved: { name: 'Cứu cọp', how: 'rút khúc xương trong họng', gain: `Cọp mở hang có rương tim: cả nhóm hồi đầy máu, tăng ${TIGER.heart} máu tối đa`, short: `+${TIGER.heart} máu tối đa`, icon: 'heart' },
  slain: { name: 'Giết cọp', how: 'đâm nhát giáo cuối', gain: `Lấy Nanh Cọp: cả nhóm tăng ${hurt} sát thương`, short: `+${hurt} sát thương`, icon: 'fang' },
};
/** near: ô đang đứng gần · hold: 0..1 đã giữ tới đâu · votes: số phiếu */
export interface FateView { near: Fate | null; hold: Record<Fate, number>; votes: Record<Fate, number> }

/** keys: màn riêng thì ô nào cũng ghi phím phải giữ; màn hình lớn thì xếp theo thứ tự hai nút trên điện thoại (Giết trái, Cứu phải) */
export function createFate(keys: boolean) {
  const cells = (keys ? FATES : FATES.toReversed()).map((f) => {
    const t = FATE_TEXT[f], votes = el('b', 'fate-votes'), how = el('small', 'fate-how', ...(keys ? [el('kbd', '', 'E'), `Lại gần, giữ để ${t.how}`] : [`Giữ nút ${f === 'saved' ? 'Cứu' : 'Giết'} ở bất cứ đâu`]));
    const box = el('div', `fate-cell ${f}`, pic(t.icon), el('div', 'fate-text', el('strong', '', t.name, votes), el('span', '', t.gain), how));
    return { f, box, votes };
  });
  const root = el('div', 'fate', ...cells.map((c) => c.box));
  root.hidden = true;
  return {
    root,
    set(v: FateView | null) {
      root.hidden = !v;
      if (!v) return;
      for (const c of cells) {
        c.box.classList.toggle('near', v.near === c.f);
        c.box.style.setProperty('--p', `${Math.round(v.hold[c.f] * 100)}%`);
        text(c.votes, v.votes[c.f] ? `${v.votes[c.f]} phiếu` : '');
      }
    },
  };
}
