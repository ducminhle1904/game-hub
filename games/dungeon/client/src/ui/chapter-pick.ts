// Công tắc chọn chương: menu, sảnh và sảnh chơi chung dùng chung, mỗi nơi đưa cách làm nút của mình.
import { el, text } from '@hub/core/ui/dom.ts';
import { CHAPTERS, lastFloor, openChapters, type ChapterId } from '../../../shared/chapters.ts';
import { pic } from './pics.ts';

/** mặt trùm của chương */
const FACE: Record<ChapterId, string> = { 1: 'king', 2: 'keeper', 3: 'treant', /** TẠM, chờ ô icon của Hồ Tinh */ 4: 'tiger' };
export function chapterPick(make: (cls: string, fn: () => void, ...kids: Node[]) => HTMLButtonElement, onPick: (ch: ChapterId) => void) {
  const open = openChapters(), list = open.map((ch) => {
    const b = make('seg chap', () => onPick(ch), pic(FACE[ch]), el('span', '', el('b', '', CHAPTERS[ch].name), el('small', '', `${lastFloor(ch)} tầng`)));
    b.title = CHAPTERS[ch].blurb;
    return b;
  });
  const blurb = el('small', 'chap-blurb');
  return {
    // từ bốn chương thì xếp hai hàng: một hàng là tên bị cắt
    box: el('div', 'chaps', el('div', open.length > 3 ? 'segs rows' : 'segs', ...list), blurb),
    /** locked = chỉ xem, người không phải chủ phòng */
    set(ch: ChapterId, locked = false) {
      list.forEach((b, i) => { const on = open[i] === ch; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = locked; });
      text(blurb, CHAPTERS[ch].blurb);
    },
  };
}
