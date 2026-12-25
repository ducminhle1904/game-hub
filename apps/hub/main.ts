// Trang chọn game: liệt kê mọi games/*/game.json, thêm game là tự hiện.
import '@hub/core/ui/fonts.ts';
import { el } from '@hub/core/ui/dom.ts';
import './style.css';

type Game = { title: string; tagline: string; players: string; cover: string };
const games = import.meta.glob<Game>('../../games/*/game.json', { eager: true, import: 'default' });
const covers = import.meta.glob<string>('../../games/*/docs/images/*', { eager: true, query: '?url', import: 'default' });

document.querySelector('#games')!.append(...Object.entries(games).map(([path, g]) => {
  const dir = path.slice(0, path.lastIndexOf('/')), id = dir.slice(dir.lastIndexOf('/') + 1);
  const img = el('img');
  img.src = covers[`${dir}/${g.cover}`]; img.alt = '';
  const play = el('a', 'play', 'Chơi');
  play.href = `/${id}/`; play.setAttribute('aria-label', `Chơi ${g.title}`);
  return el('li', 'card', img, el('div', 'body', el('h2', '', g.title), el('p', '', g.tagline), el('p', 'players', g.players), play));
}));
