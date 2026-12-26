// Phòng đang mở, vào bằng mã, link mạng LAN. Tên người chơi luôn đi qua text node.
import { el, text } from '@hub/core/ui/dom.ts';
import { isTouch } from '@hub/core/input/mode.ts';
import { visit } from '@hub/core/profile.ts';
import { games, needsMouse, placeName, playable } from './games.ts';
import { icon } from './icon.ts';

interface Listed { game: string; code: string; host: string; players: number; max: number; info: Record<string, unknown> }
interface Rooms { lan: string[]; rooms: Listed[] }

async function fetchRooms(): Promise<Rooms | null> {
  try {
    const res = await fetch('/api/rooms', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    const data = res.ok ? ((await res.json()) as Rooms) : null;
    return Array.isArray(data?.rooms) ? data : null;
  } catch { return null; }
}

const titleOf = (id: string) => games.find((g) => g.id === id)?.title ?? id;
const hrefOf = (r: Pick<Listed, 'game' | 'code'>) => `/${r.game}/?room=${encodeURIComponent(r.code)}`;

function row(r: Listed): HTMLElement {
  const place = placeName(r.game, r.info.map ?? r.info.isle);
  const phase = r.info.phase === undefined ? '' : r.info.phase === 'lobby' ? 'đang chờ' : 'đang chơi';
  const full = r.players >= r.max;
  const thumb = el('img');
  const g = games.find((x) => x.id === r.game);
  thumb.src = g?.shots.find((s) => s.name === place)?.src ?? g?.cover ?? ''; thumb.alt = '';
  const a = el('a', 'room', thumb,
    el('span', 'what', el('strong', '', `Phòng của ${r.host}`), el('span', '', [...new Set([titleOf(r.game), place, phase])].filter(Boolean).join(', ')), needsMouse(g)),
    el('span', 'num', `${r.players}/${r.max}`),
    el('span', 'go', full ? 'Đầy' : 'Vào'));
  if (full) a.setAttribute('aria-disabled', 'true');
  else { a.href = hrefOf(r); a.addEventListener('click', () => visit(r.game)); }
  return el('li', '', a);
}

function invite(lan: string[]): void {
  const box = document.querySelector<HTMLElement>('#invite')!;
  // mở bằng localhost thì địa chỉ đó vô dụng với người khác: đổi sang IP trong mạng, giữ cổng đang mở
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  const url = !local ? location.origin : lan[0] ? `http://${new URL(lan[0]).hostname}${location.port && `:${location.port}`}` : '';
  box.hidden = !url;
  // không có địa chỉ mạng LAN (bản trên mạng): link trang là đủ, ai ở đâu cũng vào được
  text(box.querySelector('h3')!, lan.length ? 'Rủ bạn cùng Wi-Fi' : 'Rủ bạn bè');
  text(box.querySelector('.link')!, url);
}

export function setupRooms(onCount: (perGame: Map<string, number>) => void): void {
  const root = document.querySelector<HTMLElement>('#rooms')!;
  root.replaceChildren(el('ul', 'rooms skeleton', el('li')));
  root.setAttribute('aria-busy', 'true');
  let sig = '', busy = false;

  const paint = (data: Rooms | null) => {
    const next = JSON.stringify(data?.rooms ?? null);
    onCount(new Map(games.map((g) => [g.id, data?.rooms.filter((r) => r.game === g.id).length ?? 0])));
    invite(data?.lan ?? []);
    if (next === sig) return; // vẽ lại sẽ mất focus bàn phím
    sig = next;
    root.removeAttribute('aria-busy');
    const focused = root.querySelector<HTMLAnchorElement>('a:focus')?.getAttribute('href');
    if (!data) root.replaceChildren(el('div', 'note bad', el('strong', '', 'Mất liên lạc với server.'), el('p', '', 'Chưa xem được phòng. Câu cá một mình vẫn chơi được, trang tự thử lại.')));
    else if (!data.rooms.length) root.replaceChildren(el('div', 'note', el('strong', '', 'Chưa ai mở phòng.'), el('p', '', 'Chọn một đảo, tạo phòng rồi gửi mã cho bạn bè.')));
    else root.replaceChildren(el('ul', 'rooms', ...data.rooms.map(row)));
    if (focused) [...root.querySelectorAll('a')].find((a) => a.getAttribute('href') === focused)?.focus();
  };
  const poll = async () => {
    if (busy || document.hidden) return;
    busy = true;
    paint(await fetchRooms());
    busy = false;
  };
  void poll();
  setInterval(poll, 10000);
  document.addEventListener('visibilitychange', () => void poll());

  const copy = document.querySelector<HTMLButtonElement>('#invite button')!;
  const label = (s: string) => copy.replaceChildren(icon('copy'), s);
  label('Chép link');
  copy.addEventListener('click', () => {
    const link = document.querySelector<HTMLElement>('#invite .link')!;
    // trang http qua LAN không có clipboard: bôi đen để chép tay
    const manual = () => { getSelection()?.selectAllChildren(link); label(isTouch() ? 'Giữ vào link để chép' : 'Bấm Ctrl/⌘ + C'); };
    if (!navigator.clipboard) return manual();
    navigator.clipboard.writeText(link.textContent!).then(() => label('Đã chép'), manual);
  });

  const form = document.querySelector<HTMLFormElement>('#code')!, input = form.querySelector('input')!;
  const msg = form.querySelector('#code-msg')!, pick = form.querySelector('#code-pick')!;
  const say = (s: string) => { msg.textContent = s; input.setAttribute('aria-invalid', String(!!s)); };
  input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z]/g, ''); say(''); pick.replaceChildren(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = input.value;
    pick.replaceChildren();
    if (code.length !== 4) return say('Mã phòng gồm 4 chữ cái.');
    const data = await fetchRooms();
    if (!data) return say('Không hỏi được server, thử lại sau.');
    const found = data.rooms.filter((r) => r.code === code);
    if (!found.length) return say(`Không có phòng ${code}.`);
    const open = found.filter((r) => r.players < r.max);
    if (!open.length) return say(`Phòng ${code} đã đầy.`);
    const stuck = open.map((r) => games.find((g) => g.id === r.game)).filter((g) => g && !playable(g)).map((g) => g!.title);
    const warn = stuck.length ? `${stuck.join(', ')} cần chuột và bàn phím.` : '';
    if (open.length === 1 && !warn) { visit(open[0].game); return location.assign(hrefOf(open[0])); }
    say(open.length === 1 ? warn : `${warn} Mã này có ở hai game, chọn một:`.trim());
    pick.replaceChildren(...open.map((r) => {
      const a = el('a', 'btn small', open.length === 1 ? `Vẫn vào ${titleOf(r.game)}` : titleOf(r.game));
      a.href = hrefOf(r); a.addEventListener('click', () => visit(r.game));
      return a;
    }));
  });
}
