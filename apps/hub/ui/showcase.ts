// Trang riêng của từng game. Hai kiểu bố cục xen kẽ để các game không trông như một khuôn.
import { button, el } from '@hub/core/ui/dom.ts';
import { isTouch, onInputMode } from '@hub/core/input/mode.ts';
import { visit } from '@hub/core/profile.ts';
import { needsMouse, type Game } from './games.ts';

/** ảnh lớn kèm tên, và dải ảnh nhỏ để đổi */
function gallery(g: Game): { big: HTMLElement; strip: HTMLElement | null } {
  const img = el('img');
  img.loading = 'lazy'; img.width = 1280; img.height = 720;
  const thumbs = g.shots.map((s, i) => {
    const t = el('img');
    t.width = 160; t.height = 100; t.src = s.src; t.alt = ''; t.loading = 'lazy';
    const b = button('thumb', () => show(i), t, el('span', '', s.name));
    return b;
  });
  const show = (i: number) => {
    img.src = g.shots[i].src; img.alt = `${g.title}: ${g.shots[i].name}`;
    thumbs.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  };
  show(0);
  return { big: el('figure', 'shot', img), strip: thumbs.length > 1 ? el('div', 'thumbs', ...thumbs) : null };
}

/** máy tính hiện hẳn, điện thoại gập lại cho đỡ dài */
const wide = matchMedia('(min-width: 768px)');
function keyList(g: Game): HTMLDetailsElement {
  const title = el('h3'), head = el('summary', '', title), list = el('dl');
  const d = el('details', 'keys', head, list);
  // theo thứ đang dùng: chạm hay chuột và phím
  const paint = () => {
    const touch = isTouch() ? g.touch : null;
    title.textContent = touch ? 'Thao tác chạm' : 'Phím bấm';
    list.replaceChildren(...(touch ?? g.keys).flatMap(([k, v]) => [el('dt', '', el('kbd', '', k)), el('dd', '', v)]));
  };
  onInputMode(paint);
  paint();
  const fit = () => { d.open = wide.matches; head.tabIndex = wide.matches ? -1 : 0; };
  wide.addEventListener('change', fit);
  fit();
  return d;
}

export function showcase(g: Game, i: number): HTMLElement {
  const { big, strip } = gallery(g);
  const play = el('a', 'btn primary', `Chơi ${g.title}`);
  play.href = `/${g.id}/`; play.addEventListener('click', () => visit(g.id));
  const title = el('h2', '', g.title);
  title.id = `h-${g.id}`;
  const head = el('div', 'head', title, el('p', '', g.tagline), el('p', 'players', g.players), needsMouse(g));
  const how = g.how.length ? el('div', 'how', el('h3', '', 'Cách chơi'), el('ul', '', ...g.how.map((s) => el('li', '', s)))) : null;
  const keys = g.keys.length ? keyList(g) : null;
  const sec = i % 2 === 0
    // ảnh và cách chơi bên trái, tên và phím bên phải; điện thoại xếp dọc theo đúng thứ tự này
    ? el('section', 'card game split', el('div', 'media', big, strip), head, how, el('div', 'info', keys, play))
    // tên và nút trên cùng, lưới ảnh cạnh ảnh lớn, cách chơi bên dưới
    : el('section', 'card game stage', el('div', 'bar', head, play), el('div', 'media', strip, big), el('div', 'info', how, keys));
  sec.id = `game-${g.id}`;
  sec.setAttribute('aria-labelledby', title.id);
  return sec;
}
