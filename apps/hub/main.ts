// Sảnh game: đảo, phòng đang mở, từng game, thành tích, hồ sơ.
import '@hub/core/ui/fonts.ts';
import { el } from '@hub/core/ui/dom.ts';
import { onInputMode } from '@hub/core/input/mode.ts';
import { lastVisit, visit } from '@hub/core/profile.ts';
import { setupAccount } from './ui/account.ts';
import { feats } from './ui/feats.ts';
import { games, playable } from './ui/games.ts';
import { icon } from './ui/icon.ts';
import { setupInstall } from './ui/install.ts';
import { setupProfile } from './ui/me.ts';
import { setupRooms } from './ui/rooms.ts';
import { setupSea } from './ui/sea.ts';
import { showcase } from './ui/showcase.ts';
import './style.css';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;

const sea = setupSea(games);
setupProfile();
setupInstall();
setupRooms(sea.count);
$('#games').append(...games.map(showcase));

/** nút chính: game chơi gần nhất, không thì game đầu; đang dùng cảm ứng thì bỏ qua game chưa có điều khiển chạm */
const paintResume = () => {
  const last = lastVisit(), can = games.filter(playable), game = can.find((g) => g.id === last?.id) ?? null, target = game ?? can[0];
  const a = $<HTMLAnchorElement>('#resume');
  a.textContent = game ? `Chơi tiếp ${game.title}` : 'Chơi ngay';
  if (target) { a.href = `/${target.id}/`; a.onclick = () => visit(target.id); }
  a.hidden = !target;
};
onInputMode(paintResume);
const paintProgress = () => { $('#feats').replaceChildren(...games.map(feats)); paintResume(); };
paintProgress();
setupAccount(paintProgress);
addEventListener('pageshow', (e) => { if (e.persisted) paintProgress(); });
$('#by-code').addEventListener('click', (e) => {
  e.preventDefault();
  $('#phong').scrollIntoView();
  $<HTMLInputElement>('#code-in').focus({ preventScroll: true });
});

// Ngày, đêm: theo máy, bấm nút thì nhớ lựa chọn
const dark = matchMedia('(prefers-color-scheme: dark)'), themeBtn = $<HTMLButtonElement>('#theme');
const stored = () => { try { return localStorage.getItem('hub.theme'); } catch { return null; } };
let night = false;
const theme = (on: boolean) => {
  night = on;
  document.documentElement.dataset.theme = on ? 'night' : 'day';
  themeBtn.replaceChildren(icon(on ? 'sun' : 'moon'));
  themeBtn.setAttribute('aria-label', on ? 'Chuyển sang ban ngày' : 'Chuyển sang ban đêm');
  sea.night(on);
};
theme((stored() ?? (dark.matches ? 'night' : 'day')) === 'night');
themeBtn.addEventListener('click', () => {
  theme(!night);
  try { localStorage.setItem('hub.theme', night ? 'night' : 'day'); } catch { /* chế độ riêng tư */ }
});
dark.addEventListener('change', () => { if (!stored()) theme(dark.matches); });

const link = (href: string, ...kids: (Node | string)[]) => { const a = el('a', '', ...kids); a.href = href; return a; };
$('footer').append(
  link('https://github.com/ducminhle1904/game-hub', icon('github'), 'Mã nguồn trên GitHub'),
  el('p', '', 'Model CC0 của ', link('https://kaylousberg.com', 'KayKit'), ' và ', link('https://poly.pizza', 'poly.pizza'), '.'),
);
