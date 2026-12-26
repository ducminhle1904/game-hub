// Thành tích đọc từ save của từng game; chưa chơi thì mời chơi.
import { el } from '@hub/core/ui/dom.ts';
import { visit } from '@hub/core/profile.ts';
import { needsMouse, type Game } from './games.ts';
import { icon } from './icon.ts';

export function feats(g: Game): HTMLElement {
  const p = g.progress();
  const title = el('h3', '', g.title);
  if (!p) {
    const a = el('a', 'btn small', `Chơi ${g.title}`);
    a.href = `/${g.id}/`; a.addEventListener('click', () => visit(g.id));
    return el('article', 'card feat none', el('div', '', title, el('p', '', 'Chưa có gì để khoe. Chơi một ván là số liệu hiện ở đây.'), needsMouse(g)), a);
  }
  return el('article', 'card feat',
    el('div', 'feat-head', title, p.resume && el('p', '', p.resume)),
    el('dl', 'stats', ...p.stats.map((s) => el('div', '', el('dt', '', s.label), el('dd', '', s.value)))),
    el('ul', 'badges', ...p.badges.map((b) => {
      let art: HTMLElement = icon(b.got ? 'medal' : 'lock');
      if (b.image) { const img = el('img'); img.src = b.image; img.alt = ''; img.loading = 'lazy'; art = img; }
      return el('li', b.got ? 'got' : '', art, el('span', '', el('strong', '', b.name), el('small', '', b.hint)), icon(b.got ? 'medal' : 'lock'), el('span', 'sr', b.got ? 'Đã đạt' : 'Chưa đạt'));
    })));
}
