// Nút hồ sơ và hộp thoại đổi tên, nhân vật. Lưu ngay khi đổi.
import { button, el } from '@hub/core/ui/dom.ts';
import { SKINS, loadProfile, saveProfile } from '@hub/core/profile.ts';
import { portrait } from '@hub/core/ui/portrait.ts';

const face = (skin: number) => {
  const i = el('i', 'face');
  i.innerHTML = portrait(skin); // chỉ SVG tĩnh trong code
  return i;
};

export function setupProfile(): void {
  const who = document.querySelector<HTMLButtonElement>('#who')!, dialog = document.querySelector<HTMLDialogElement>('#profile')!;
  const name = dialog.querySelector('input')!;
  let me = loadProfile();
  const paint = () => {
    who.replaceChildren(face(me.skin), el('span', '', me.name || 'Đặt tên'));
    who.setAttribute('aria-label', me.name ? `Hồ sơ của ${me.name}` : 'Đặt tên và chọn nhân vật');
    skins.forEach((b, i) => b.setAttribute('aria-pressed', String(i === me.skin)));
  };
  const save = () => { saveProfile(me); paint(); };
  const skins = SKINS.map((s, i) => button('skin', () => { me.skin = i; save(); }, face(i), el('span', '', s)));
  dialog.querySelector('.skins')!.append(...skins);
  name.addEventListener('input', () => { me.name = name.value.trim(); save(); });
  who.addEventListener('click', () => { me = loadProfile(); name.value = me.name; paint(); dialog.showModal(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  // game vừa chơi có thể đã đổi tên
  addEventListener('pageshow', () => { me = loadProfile(); paint(); });
  paint();
}
