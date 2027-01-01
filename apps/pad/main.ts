// Trang điện thoại: vào phòng theo mã, trạng thái kết nối và phản hồi. Phần vẽ tay cầm ở view.ts.
import '@hub/core/ui/fonts.ts';
import '@hub/core/ui/base.css';
import './style.css';
import { createView } from './view.ts';
import { setupPhone, type Phone } from '@hub/core/input/phone.ts';
import { createFeel, type Buzz } from '@hub/core/pad/feel.ts';
import { joinPads, type PadPhase } from '@hub/core/pad/phone.ts';
import { loadProfile, saveProfile } from '@hub/core/profile.ts';
import { el, text } from '@hub/core/ui/dom.ts';

const BUZZ: readonly string[] = ['tick', 'tap', 'hit', 'heavy', 'ready'] satisfies Buzz[];
/** thẻ nhỏ mà game cho phép máy này gửi lên màn hình chung: `padCard` ở hub/progress.ts của game đó, chỉ tải khi màn hình hỏi */
const cards = import.meta.glob<(() => object) | undefined>('../../games/*/hub/progress.ts', { import: 'padCard' });
const code = (new URLSearchParams(location.search).get('room') ?? '').toUpperCase();
const hasCode = /^[A-Z]{4}$/.test(code);
const feel = createFeel();
const profile = loadProfile();
let phone: Phone | null = null;

const field = (label: string, value: string, max: number, cls = '') => {
  const input = el('input', cls); input.value = value; input.maxLength = max; input.autocomplete = 'off';
  return { input, row: el('label', 'field', label, input) };
};
const codeField = () => {
  const f = field('Mã trên màn hình', '', 4, 'code');
  f.input.autocapitalize = 'characters'; f.input.placeholder = 'ABCD';
  return f;
};
/** thẻ che giữa màn hình: màn vào và các trạng thái hỏng */
const sheet = el('form', 'sheet');
const show = (...kids: (Node | string)[]) => { sheet.replaceChildren(el('div', 'card', ...kids)); sheet.hidden = !kids.length; };
const go = (room: string) => { location.search = `?room=${encodeURIComponent(room.trim().toUpperCase())}`; };

function entry(): void {
  const name = field('Tên của bạn', profile.name, 16);
  const room = hasCode ? null : codeField();
  const join = el('button', 'big', 'Vào chơi');
  // gọi ngay lúc đặt ngón để cú nhấc ngón này vào được toàn màn hình
  join.addEventListener('pointerdown', () => { phone ??= setupPhone({ always: true }); });
  show(...(room ? [room.row] : []), name.row, join);
  sheet.onsubmit = (e) => {
    e.preventDefault();
    if (room && !/^[a-z]{4}$/i.test(room.input.value.trim())) return room.input.focus();
    profile.name = name.input.value.trim().slice(0, 16);
    saveProfile(profile);
    if (room) return go(room.input.value);
    phone ??= setupPhone({ always: true });
    feel.unlock(); feel.buzz('ready');
    name.input.blur();
    play();
  };
}

function broken(title: string, withCode: boolean): void {
  const room = withCode ? codeField() : null;
  show(el('b', '', title), ...(room ? [room.row] : []), el('button', 'big', withCode ? 'Vào phòng' : 'Thử lại'));
  sheet.onsubmit = (e) => { e.preventDefault(); go(room ? room.input.value : code); };
}

function play(): void {
  const link = joinPads(code, { name: profile.name || 'Người chơi', skin: profile.skin });
  const flash = el('div', 'flash');
  const view = createView(link, feel, profile.name || 'Người chơi');
  document.body.append(flash, sheet);
  link.onUi = view.show;

  // số cú bấm để trang đo đối chiếu: gửi khi đổi, khi mới nối và khi được hỏi
  let told = -1;
  const tell = (force = false) => { if (force || link.pressed !== told) link.send({ t: 'count', ...{ n: (told = link.pressed) } }); };
  setInterval(tell, 250);

  const card = async (game: unknown) => { const make = await cards[`../../games/${game}/hub/progress.ts`]?.(); if (make) link.send({ t: 'card', ...{ card: make() } }); };

  const on = (p: PadPhase) => {
    const playing = p === 'direct' || p === 'relay';
    view.live(playing); phone!.playing(playing);
    view.route.dataset.route = playing ? p : '';
    text(view.route, p === 'direct' ? 'Nối thẳng' : p === 'relay' ? 'Qua server' : '');
    if (playing) { show(); tell(true); }
    else if (p === 'joining') show(el('b', '', 'Đang nối…'));
    else if (p === 'lost') show(el('b', '', 'Mất kết nối'), 'Đang tự nối lại…');
    else if (p === 'missing') broken('Không có phòng này', true);
    else if (p === 'full') broken('Phòng đã đầy', false);
    else broken('Màn hình đã đóng', true);
  };
  link.onPhase = on;
  link.onMsg = (m) => {
    if (m.t === 'count?') return tell(true);
    if (m.t === 'card?') return void card((m as { game?: unknown }).game);
    const kind = (m as { kind?: unknown }).kind;
    if (m.t !== 'buzz' || typeof kind !== 'string' || !BUZZ.includes(kind)) return;
    if (!feel.buzz(kind as Buzz)) { flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on'); }
  };
  on(link.phase);
}

document.body.append(sheet);
entry();
