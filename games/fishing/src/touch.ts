// Chơi bằng cảm ứng: cần ảo trái, kéo để nhìn, nút lớn phải, nút việc theo ngữ cảnh, hàng nút trên cùng.
// Chỉ gọi các hàm hành động của main.ts, phím cũng gọi đúng các hàm đó. Vị trí và hình ở touch.css.
import './touch.css';
import { createTouchLayer, type HoldButton } from '@hub/core/input/touch.ts';
import { isTouch } from '@hub/core/input/mode.ts';
import { EMOTES } from '../shared/coop.ts';
import type { Phase } from './contracts.ts';
import { placeBig, resetBig, settle } from './touch-fit.ts';
import { ICON } from './ui/icons.ts';
import { el, onTap } from './ui/util.ts';

/** Một việc làm được ở chỗ đang đứng. Phím dùng việc đầu tiên, cảm ứng hiện mọi việc thành nút. */
export interface Deed {
  id: 'help' | 'land' | 'dig' | 'pot' | 'ride' | 'chart' | 'shop' | 'cat' | 'board' | 'scoop' | 'gift' | 'chum' | 'point';
  text: string; run(): void; /** giữ chứ không bấm */ hold?: boolean; /** đúng lúc: nút sáng lên */ hot?: boolean;
  /** chưa làm được, chỉ để đọc */ info?: boolean;
}
export interface TouchDeps {
  /** nút lớn, y như chuột trái */ press(): void; release(cancelled: boolean): void;
  look(dx: number, dy: number): void; jump(): void; twitch(): void; reelIn(): void;
  book(): void; map(): void; pause(): void; chat(): void; emote(n: number): void;
}
export interface TouchState {
  /** không có màn nào che */ on: boolean; phase: Phase; coop: boolean; helping: boolean;
  /** nhảy được */ jump: boolean; /** phao đang chìm */ bite: boolean; deeds: readonly Deed[];
}

/** Cột nút việc chứa được chừng này trên màn thấp nhất; nhiều hơn thì gom vào nút "Việc khác". */
const ROOM = 3;
/** Ngón tay đi quãng ngắn hơn chuột: một cú vuốt nửa màn hình quay được chừng 80 độ. */
const LOOK = 2.2;
const node = (html: string) => { const s = document.createElement('span'); s.innerHTML = html; return s; };
const MAIN = {
  cast: [ICON.cast, 'Quăng'], charge: [ICON.cast, 'Thả ra'], wait: [ICON.strike, 'Giật'], bite: [ICON.strike, 'GIẬT!'], reel: [ICON.reel, 'Cuốn'],
} as const;

export function createTouch(root: HTMLElement, o: TouchDeps) {
  const pad = createTouchLayer(root);
  // Không để trình duyệt giả ra cú click sau khi nhấc ngón: màn vừa mở dưới ngón tay sẽ ăn cú đó
  pad.root.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  const look = pad.drag('g-look'), stick = pad.stick('g-stick', { radius: 48 });
  const label = document.createElement('b'), icon = node('');
  const main = pad.button('g-round g-main', { label: 'Quăng, giật, cuốn', drag: true, onDown: o.press, onUp: o.release }, icon, label);
  const round = (cls: string, name: string, svg: string, run: () => void) => pad.button(`g-round ${cls}`, { label: name, onDown: run }, node(svg), name);
  const jump = round('g-jump', 'Nhảy', ICON.jump, o.jump), twitch = round('g-jump', 'Nhử', ICON.twitch, o.twitch), reel = round('g-reel', 'Thu dây', ICON.spool, o.reelIn);

  const tray = document.createElement('div'); tray.className = 'g-tray'; pad.root.append(tray);
  const pills = new Map<Deed['id'], { b: HoldButton; text: HTMLElement; d: Deed | null }>();
  const pill = (id: Deed['id']) => {
    let p = pills.get(id);
    if (!p) {
      const text = document.createElement('span'), made = { b: null as unknown as HoldButton, text, d: null as Deed | null };
      made.b = pad.button('g-pill', { label: id, onDown: () => { const d = made.d; if (!d || d.hold) return; spread(false); d.run(); } }, text);
      tray.append(made.b.el); pills.set(id, p = made);
    }
    return p;
  };

  let all = false;
  const spread = (on: boolean) => { all = on; root.classList.toggle('g-all', on); if (on) menu(false); };
  const moreText = document.createElement('span'), more = pad.button('g-pill g-more', { label: 'Việc khác', onDown: () => spread(!all) }, moreText); tray.append(more.el);

  // ─── hàng nút trên cùng ───
  const hud = el(root, 'div', 'ui g-hud g-no'), bar = el(hud, 'div', 'g-bar');
  const top = (name: string, svg: string, run: () => void) => { const b = el(bar, 'button', 'g-top', svg) as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-label', name); onTap(b, run); return b; };
  const emotes = el(hud, 'div', 'g-emotes off');
  const menu = (on: boolean) => { emotes.classList.toggle('off', !on); smile.setAttribute('aria-expanded', String(on)); if (on) spread(false); };
  const chat = top('Chat', ICON.chat, o.chat), smile = top('Biểu cảm', ICON.smile, () => menu(emotes.classList.contains('off')));
  const book = top('Sổ cá', ICON.book, o.book), map = top('Bản đồ', ICON.scroll, o.map); top('Tạm dừng', ICON.pause, o.pause);
  EMOTES.forEach((t, i) => { const b = el(emotes, 'button', 'btn') as HTMLButtonElement; b.type = 'button'; b.textContent = t; onTap(b, () => { menu(false); o.emote(i); }); });

  const last: Record<string, unknown> = {};
  const changed = (k: string, v: unknown) => { if (last[k] === v) return false; last[k] = v; return true; };
  const show = (k: string, e: Element, on: boolean) => { if (changed(k, on)) e.classList.toggle('g-no', !on); };

  // Có thông báo hay dòng chat mới thì xếp lại trước khi kịp vẽ; phần còn lại (nút hiện, đổi cỡ màn) xét vài lần mỗi giây
  // Bảng đang che (sạp, tạm dừng…) thì chỉ còn chữ lớn cần xếp
  const fit = () => { if (last.on) settle(root); else if (isTouch()) placeBig(root); else resetBig(root); };
  new MutationObserver((l) => { if (l.some((m) => (m.target as Element).closest('.notices, .co-chat, .shout, .isle-banner'))) fit(); }).observe(root, { childList: true, subtree: true });
  let fitAt = 0;
  const refit = () => { if (performance.now() > fitAt) { fitAt = performance.now() + 150; fit(); } };

  return {
    stick: stick.v,
    get digging() { const p = pills.get('dig'); return !!p?.b.held && !!p.d; },
    /** gọi mỗi khung, trước mô phỏng */
    update(s: TouchState) {
      const on = s.on && isTouch(), walk = s.phase === 'walk' && !s.helping, wait = s.phase === 'wait', aim = s.phase === 'walk' || s.phase === 'charge' || s.phase === 'flight' || wait;
      pad.enable(s.on);
      const a = look.take(), b = main.take();
      if (on && aim && (a.dx || a.dy || b.dx || b.dy)) o.look((a.dx + b.dx) * LOOK, (a.dy + b.dy) * LOOK);
      if (changed('on', on)) { hud.classList.toggle('g-no', !on); menu(false); spread(false); }
      const act = !on ? 'none' : s.helping ? 'help' : s.phase;
      if (changed('act', act)) { root.dataset.act = act; fitAt = 0; }
      if (changed('coop', s.coop)) root.classList.toggle('g-coop', s.coop);
      if (!on) return refit();
      const m = s.phase === 'fight' || s.phase === 'giant' || s.helping ? 'reel' : s.phase === 'charge' ? 'charge' : wait || s.phase === 'flight' ? (s.bite ? 'bite' : 'wait') : 'cast';
      if (changed('main', m)) { [icon.innerHTML, label.textContent] = MAIN[m]; main.el.dataset.k = m; }
      show('stick', stick.el, walk || s.phase === 'charge' || s.phase === 'fight' || s.phase === 'giant');
      show('jump', jump.el, s.jump); show('twitch', twitch.el, wait); show('reel', reel.el, wait || s.phase === 'flight' || s.phase === 'giant');
      show('book', book, walk); show('map', map, walk); show('chat', chat, s.coop);
      const can = s.coop && (s.phase === 'walk' || wait);
      show('smile', smile, can); if (!can && last.menu !== can) menu(false); last.menu = can;
      for (const p of pills.values()) p.d = null;
      // đang giữ thì không được mất nút; đúng lúc thì lên trước; còn lại theo thứ tự ưu tiên của phím
      const rank = (d: Deed) => (pills.get(d.id)?.b.held ? 0 : d.hot ? 1 : 2);
      const todo = s.deeds.filter((d) => !d.info).sort((a, b) => rank(a) - rank(b)), over = todo.length > ROOM;
      if (all && !over) spread(false);
      todo.forEach((d, i) => { const p = pill(d.id); if (!over || all || i < ROOM - 1) p.d = d; if (changed(`o:${d.id}`, i)) p.b.el.style.order = String(i); });
      show('more', more.el, over); if (over && changed('moreT', all ? 0 : todo.length)) { moreText.textContent = all ? 'Thu gọn' : `Việc khác (${todo.length - ROOM + 1})`; more.el.setAttribute('aria-label', moreText.textContent); }
      for (const [id, p] of pills) {
        show(`p:${id}`, p.b.el, !!p.d);
        if (!p.d) continue;
        if (changed(`t:${id}`, p.d.text)) { p.text.textContent = p.d.text; p.b.el.setAttribute('aria-label', p.d.text); }
        if (changed(`h:${id}`, !!p.d.hot)) p.b.el.classList.toggle('hot', !!p.d.hot);
      }
      refit();
    },
  };
}
