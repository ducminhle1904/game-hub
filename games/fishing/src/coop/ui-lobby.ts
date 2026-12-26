// Màn chọn phòng chơi chung và lời mời trong menu tạm dừng.
import type { CoopUiEvents, CoopUi } from './contracts.ts';
import type { RoomInfo } from '../../shared/coop.ts';
import { MAX_PLAYERS, SKINS } from '../../shared/coop.ts';
import { ISLES } from '../sim/island.ts';
import { ICON } from '../ui/icons.ts';
import { el, put } from '../ui/util.ts';
import { SKINS as NAMES } from '@hub/core/profile.ts';
import { isTouch } from '@hub/core/input/mode.ts';
import { portrait } from '@hub/core/ui/portrait.ts';

type Lobby = NonNullable<Parameters<CoopUi['showLobby']>[0]>;

export function createLobby(layer: HTMLElement, ev: CoopUiEvents) {
  const root = el(layer, 'div', 'modal co-lobby off', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="co-title">
    <header><h2 id="co-title">Chơi cùng bạn bè</h2><button type="button" class="btn small" data-a="close">Đóng</button></header>
    <p class="co-status" role="status"></p>
    <div class="co-cols">
      <section>
        <label class="co-field"><span>Tên của bạn</span><input type="text" data-f="name" maxlength="16" autocomplete="off" placeholder="Người câu"></label>
        <div class="co-skins" role="radiogroup" aria-label="Nhân vật">${SKINS.map((_, i) => `<button type="button" role="radio" data-skin="${i}">${portrait(i)}<span>${NAMES[i]}</span></button>`).join('')}</div>
        <button type="button" class="btn big primary" data-a="create">Tạo phòng</button>
        <form class="co-code"><label for="co-code">Có mã phòng?</label><input id="co-code" type="text" maxlength="4" autocomplete="off" spellcheck="false" placeholder="ABCD"><button type="submit" class="btn" data-a="join">Vào</button></form>
      </section>
      <section class="co-rooms"><div class="co-rhead"><h3>Phòng đang mở</h3><button type="button" class="btn small" data-a="refresh">Làm mới</button></div>
        <ul></ul><p class="co-empty off">Chưa ai mở phòng. Tạo một phòng rồi gửi mã cho bạn bè nhé.</p></section>
    </div></div>`);
  const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const status = q('.co-status'), name = q<HTMLInputElement>('[data-f=name]'), code = q<HTMLInputElement>('#co-code'), list = q('ul'), empty = q('.co-empty');
  const create = q<HTMLButtonElement>('[data-a=create]'), join = q<HTMLButtonElement>('[data-a=join]');
  const skins = [...root.querySelectorAll<HTMLButtonElement>('[data-skin]')];
  let skin = 0, isOpen = false, sig = '', locked = true;

  const paintSkin = () => skins.forEach((b, i) => b.setAttribute('aria-checked', String(i === skin)));
  const profile = () => {
    const n = name.value.trim();
    ev.profile(n, skin);
  };
  name.onchange = profile;
  skins.forEach((b, i) => (b.onclick = () => { skin = i; paintSkin(); profile(); }));
  create.onclick = () => { profile(); ev.create(); };
  code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); join.disabled = locked || code.value.length !== 4; };
  q<HTMLFormElement>('form').onsubmit = (e) => { e.preventDefault(); if (join.disabled) return; profile(); ev.join(code.value); };
  q<HTMLButtonElement>('[data-a=refresh]').onclick = () => ev.refresh();
  q<HTMLButtonElement>('[data-a=close]').onclick = () => ev.close();
  // phím trong sảnh không được lọt xuống game
  root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') ev.close(); });

  return {
    isOpen: () => isOpen,
    show(s: Lobby | null) {
      root.classList.toggle('off', !s);
      if (!s) { isOpen = false; return; }
      const opening = !isOpen;
      isOpen = true;
      if (opening) {
        name.value = s.name;
        skin = s.skin;
        paintSkin();
      }
      const text = s.error ?? (!s.up ? 'Chưa nối được máy chủ, đang thử lại…' : s.busy ? 'Đang kết nối…' : '');
      if (status.textContent !== text) status.textContent = text;
      status.classList.toggle('off', !text);
      status.classList.toggle('bad', !!s.error || !s.up);
      locked = !s.up || s.busy;
      create.disabled = locked;
      join.disabled = locked || code.value.length !== 4;
      const next = JSON.stringify([s.list, locked, s.up]);
      if (next !== sig) {
        sig = next;
        list.textContent = '';
        for (const r of s.up ? s.list : []) {
          const li = el(list, 'li', '', '<div><b></b><small></small></div><span></span><button type="button" class="btn small">Vào</button>');
          li.querySelector('b')!.textContent = `Phòng của ${r.host}`;
          li.querySelector('small')!.textContent = `${ISLES[r.isle].name} · mã ${r.code}`;
          li.querySelector('span')!.textContent = `${r.players}/${MAX_PLAYERS}`;
          const b = li.querySelector('button')!;
          b.disabled = locked || r.players >= MAX_PLAYERS;
          if (r.players >= MAX_PLAYERS) b.textContent = 'Đầy';
          b.onclick = () => { profile(); ev.join(r.code); };
        }
        empty.classList.toggle('off', !s.up || s.list.length > 0);
      }
      if (opening) (create.disabled && !isTouch() ? name : create).focus({ preventScroll: true });
    },
  };
}

/** Lời báo rớt mạng, ở HUD và ở menu tạm dừng. */
export const DOWN = `<p class="co-down off" role="alert">${ICON.warn}<span>Mất máy chủ, đang nối lại…</span></p>`;

/** Lời mời nằm trong `.invite-slot` của menu tạm dừng. */
export function renderInvite(slot: HTMLElement, room: RoomInfo | null, lan: string[], ev: CoopUiEvents) {
  slot.textContent = '';
  if (!room) return;
  const box = el(slot, 'div', 'co-invite', `${DOWN}<div class="co-rhead"><span>Mã phòng <b class="co-bigcode"></b></span><button type="button" class="btn small primary" data-a="copy">Chép link mời</button></div>
    <p class="co-link"></p><p class="co-lan off">Cùng Wi-Fi: <span class="co-link"></span></p><button type="button" class="btn small danger" data-a="leave">Rời phòng</button>`);
  const path = `/fishing/?room=${room.code}`, lanUrl = lan[0] ? lan[0] + path : '';
  // mở bằng localhost thì link đó vô dụng với người khác: chép link LAN
  const share = lanUrl && /^(localhost|127\.)/.test(location.hostname) ? lanUrl : location.origin + path;
  box.querySelector('.co-bigcode')!.textContent = room.code;
  const link = box.querySelector<HTMLElement>('.co-link')!;
  link.textContent = location.origin + path;
  if (lanUrl) { const p = box.querySelector('.co-lan')!; p.classList.remove('off'); p.querySelector('span')!.textContent = lanUrl; }
  const copy = box.querySelector<HTMLButtonElement>('[data-a=copy]')!;
  copy.onclick = () => {
    // trang http qua LAN không có clipboard: bôi đen link để chép tay
    const manual = () => { getSelection()?.selectAllChildren(link); link.textContent = share; getSelection()?.selectAllChildren(link); put(copy, { keys: 'Bấm Ctrl/⌘ + C', touch: 'Giữ vào link để chép' }); };
    if (!navigator.clipboard) return manual();
    navigator.clipboard.writeText(share).then(() => (copy.textContent = 'Đã chép'), manual);
  };
  box.querySelector<HTMLButtonElement>('[data-a=leave]')!.onclick = () => ev.leave();
}
