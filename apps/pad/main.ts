// Trang điện thoại: vào phòng theo mã rồi làm tay cầm. Mọi thao tác gửi ngay trong sự kiện con trỏ, không đợi khung hình.
import '@hub/core/ui/fonts.ts';
import '@hub/core/ui/base.css';
import './style.css';
import { createTouchLayer } from '@hub/core/input/touch.ts';
import { stickVec } from '@hub/core/input/logic.ts';
import { onInterrupt } from '@hub/core/input/interrupt.ts';
import { setupPhone, type Phone } from '@hub/core/input/phone.ts';
import { createFeel, type Buzz } from '@hub/core/pad/feel.ts';
import { joinPads, type PadPhase } from '@hub/core/pad/phone.ts';
import { loadProfile, saveProfile } from '@hub/core/profile.ts';
import { el, text } from '@hub/core/ui/dom.ts';

/** thứ tự là số nút trong gói */
const NAMES = ['Đánh', 'Lướt', 'Chiêu 1', 'Chiêu 2', 'Chiêu 3'];
const BUZZ: readonly string[] = ['tick', 'tap', 'hit', 'heavy', 'ready'] satisfies Buzz[];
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
  join.addEventListener('pointerdown', () => { phone ??= setupPhone(); });
  show(...(room ? [room.row] : []), name.row, join);
  sheet.onsubmit = (e) => {
    e.preventDefault();
    if (room && !/^[a-z]{4}$/i.test(room.input.value.trim())) return room.input.focus();
    profile.name = name.input.value.trim().slice(0, 16);
    saveProfile(profile);
    if (room) return go(room.input.value);
    phone ??= setupPhone();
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
  const flash = el('div', 'flash'), route = el('div', 'route');
  const deck = el('div', 'deck', el('div', 'zone'), el('div', 'who', el('i'), profile.name || 'Người chơi'), route);
  document.body.append(deck);
  const layer = createTouchLayer(document.body);
  document.body.append(flash, sheet);

  const radius = Math.round(Math.max(60, Math.min(96, Math.min(innerWidth / 844, innerHeight / 390) * 88)));
  const walk = layer.stick('walk', { radius });
  const base = walk.el.firstElementChild as HTMLElement;
  let edge = false;
  const moved = () => {
    const { x, y } = walk.v, out = Math.hypot(x, y) > 0.98;
    link.move(x, y);
    if (out && !edge) feel.buzz('tick');
    edge = out;
    if (!walk.active) base.style.left = base.style.top = ''; // cần về chỗ nghỉ
  };
  // nghe sau core nên walk.v đã cập nhật
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'] as const) walk.el.addEventListener(t, moved);

  const press = (i: number) => { link.press(i); feel.buzz('tap'); };
  const aim = { x: 0, y: 0 };
  const buttons = NAMES.map((label, i) => {
    const b = layer.button(`key k${i}`, {
      label, drag: i === 0,
      onDown: () => { if (i === 0) link.aim(0, 0); press(i); },
      onUp: () => link.release(i),
    }, el('span', '', label));
    if (i === 0) b.el.addEventListener('pointermove', () => {
      if (!b.held) return;
      stickVec(b.pull.x, b.pull.y, radius * 0.7, 0.3, aim);
      if (aim.x || aim.y) link.aim(aim.x, aim.y);
    });
    return b;
  });
  // Thử rung iPhone: công tắc của Safari rung khi được chạm thật. Công tắc tự nhận ngón vì core giữ con trỏ thì click không tới nó.
  if (typeof navigator.vibrate !== 'function') {
    const node = buttons[4].el, sw = el('input', 'haptic');
    sw.type = 'checkbox'; sw.setAttribute('switch', ''); sw.tabIndex = -1; sw.setAttribute('aria-hidden', 'true');
    sw.addEventListener('pointerdown', (e) => { e.stopPropagation(); node.classList.add('on'); press(4); });
    const up = (e: Event) => { e.stopPropagation(); node.classList.remove('on'); link.release(4); };
    for (const t of ['pointerup', 'pointercancel'] as const) sw.addEventListener(t, up);
    node.append(sw);
    onInterrupt(() => node.classList.remove('on'));
  }
  onInterrupt(() => { link.rest(); moved(); });

  // số cú bấm để trang đo đối chiếu: gửi khi đổi, khi mới nối và khi được hỏi
  let told = -1;
  const tell = (force = false) => { if (force || link.pressed !== told) link.send({ t: 'count', ...{ n: (told = link.pressed) } }); };
  setInterval(tell, 250);

  const on = (p: PadPhase) => {
    const playing = p === 'direct' || p === 'relay';
    layer.enable(playing); phone!.playing(playing);
    text(route, p === 'direct' ? 'Nối thẳng' : p === 'relay' ? 'Qua server' : '');
    route.hidden = !playing;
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
    const kind = (m as { kind?: unknown }).kind;
    if (m.t !== 'buzz' || typeof kind !== 'string' || !BUZZ.includes(kind)) return;
    if (!feel.buzz(kind as Buzz)) { flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on'); }
  };
  on(link.phase);
}

document.body.append(sheet);
entry();
