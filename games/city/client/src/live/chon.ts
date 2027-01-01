// Màn chọn thời điểm: ba ngôi nhà trên một dãy phố. Chỉ vào nhà nào thì phía sau hiện thành phố ở thời đó, chạm là vào. Nhà và cảnh đều là ảnh chụp từ engine (tools/chup-thoi.mjs).
import { FUTURE } from '../../../sim/era/future.ts';
import { MEDIEVAL } from '../../../sim/era/medieval.ts';
import { MODERN } from '../../../sim/era/modern.ts';
import { el } from '@hub/core/ui/dom.ts';
import { icon } from './icon.ts';

/** năm là năm gốc của từng thời trong lõi */
export const TIMES = [{ id: 'thuoc-dia', name: 'Thuộc địa', year: MEDIEVAL.year }, { id: 'hien-dai', name: 'Hiện đại', year: MODERN.year }, { id: 'tuong-lai', name: 'Tương lai', year: FUTURE.year }] as const;
export type Age = (typeof TIMES)[number]['id'];
export const isAge = (s: string | null): s is Age => TIMES.some((t) => t.id === s);
export const AGE_KEY = 'city:thoi', A = '/games/city/assets/thoi/';

/** cảnh nền của các thời, chồng lên nhau và đổi chéo; cũng là màn tải, tan ra khi thành phố đã sẵn */
export function createScene(root: HTMLElement) {
  const box = el('div', 'canh'), made = new Map<Age, HTMLImageElement>(); root.prepend(box);
  const load = (a: Age): HTMLImageElement => { let i = made.get(a); if (!i) { i = el('img', ''); i.alt = ''; i.decoding = 'async'; i.src = `${A}canh-${a}${matchMedia('(orientation: portrait)').matches ? '-doc' : ''}.webp`; made.set(a, i); box.append(i); } return i; };
  let now: Age | null = null;
  return {
    box, /** mở không kèm tham số nào, tức người xem thật: giữ tên trang */ plain: false, show(a: Age) { now = a; const i = load(a); void i.decode().catch(() => {}).then(() => { if (now !== a) return; for (const q of made.values()) q.classList.toggle('on', q === i); }); }, /** tải sẵn các cảnh còn lại */ rest() { for (const t of TIMES) load(t.id); },
    async melt() { box.classList.add('tan'); await new Promise((f) => { setTimeout(f, 600); }); box.remove(); },
  };
}
export type Scene = ReturnType<typeof createScene>;

/** `now`: thời đang xem, khi mở lại từ đồng hồ; lần đầu vào thì null và không đóng được. Trả thời được chọn, hoặc null nếu đóng */
export function choose(root: HTMLElement, scene: Scene, now: Age | null): Promise<Age | null> {
  return new Promise((done) => {
    const box = el('div', 'chon'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'chon-h');
    const h = el('h1', '', 'Bạn muốn vào lúc nào?'); h.id = 'chon-h'; let on: Age | null = null, over = false;
    const houses = TIMES.map((t) => { const i = el('img', ''), b = el('button', 'nha', i, el('b', '', t.name), el('span', '', `${t.year}`)); i.src = `${A}nha-${t.id}.webp`; i.alt = ''; i.draggable = false; b.type = 'button'; b.dataset.age = t.id; b.addEventListener('focus', () => { look(t.id); }); b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') look(t.id); }); b.addEventListener('click', () => { end(t.id); }); return b; });
    const look = (a: Age) => { if (on === a || over) return; on = a; for (const b of houses) b.classList.toggle('on', b.dataset.age === a); scene.show(a); };
    const end = (a: Age | null) => { if (over) return; over = true; if (a) { over = false; look(a); over = true; } removeEventListener('keydown', key, true); box.classList.add('xong'); setTimeout(() => { box.remove(); }, 320); done(a); };
    // chạm: rê ngón qua từng nhà để xem, thả trên nhà nào thì vào nhà đó
    const street = el('div', 'pho', ...houses), under = (e: PointerEvent): Age | null => { const t = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.nha')?.dataset.age ?? null; return isAge(t) ? t : null; };
    street.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; const a = under(e); if (a) look(a); const b = e.target as HTMLElement; if (b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId); });
    street.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') { const a = under(e); if (a) look(a); } }); street.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') { const a = under(e); if (a) end(a); } });
    // phím: mọi phím thuộc về màn này, không lọt xuống thành phố phía sau
    const key = (e: KeyboardEvent) => { e.stopImmediatePropagation(); const i = houses.indexOf(document.activeElement as HTMLButtonElement), go = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (go) { e.preventDefault(); const at = i >= 0 ? i : TIMES.findIndex((t) => t.id === on); houses[Math.min(2, Math.max(0, at + go))].focus(); } else if (e.key === 'Escape' && now) end(null); else if (e.key === 'Enter' && document.activeElement === box) end(on); else if (e.key === 'Tab') { const all = [...box.querySelectorAll('button')], k = all.indexOf(document.activeElement as HTMLButtonElement) + (e.shiftKey ? -1 : 1); e.preventDefault(); all[(k + all.length) % all.length].focus(); } };
    addEventListener('keydown', key, true); box.append(h, street); if (now) { const x = el('button', 'rnd', icon('x')); x.type = 'button'; x.setAttribute('aria-label', 'Đóng'); x.addEventListener('click', () => { end(null); }); box.append(x); }
    box.tabIndex = -1; root.append(box); look(now ?? 'hien-dai'); box.focus({ preventScroll: true }); setTimeout(() => { scene.rest(); }, 300);
  });
}
