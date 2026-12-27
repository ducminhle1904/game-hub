// Đầu trang: ảnh tĩnh hiện ngay, cảnh 3D nạp sau rồi mờ dần vào. Bảng tên đảo là thẻ <a> thật.
import { el } from '@hub/core/ui/dom.ts';
import { visit } from '@hub/core/profile.ts';
import type { CreateSea, SeaView } from '../contracts.ts';
import { needsMouse, type Game } from './games.ts';

const stills = import.meta.glob<string>('../images/sea-*.webp', { eager: true, query: '?url', import: 'default' });
/** điện thoại ở mọi chiều: chỉ dùng ảnh tĩnh, khỏi tải three.js và model. Cầm ngang thì rộng quá 768px nhưng thấp */
const phone = matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 500px)');
// glob để thiếu file cảnh thì trang vẫn build và chạy
const scenes = import.meta.glob<{ createSea: CreateSea }>('../scene/index.ts');

export function setupSea(games: Game[]): { night: (on: boolean) => void; count: (n: Map<string, number>) => void } {
  const hero = document.querySelector<HTMLElement>('.hero')!, canvas = hero.querySelector('canvas')!, bar = hero.querySelector<HTMLElement>('.top')!;
  const img = hero.querySelector<HTMLImageElement>('.sea img')!, source = hero.querySelector('source')!;
  let view: SeaView | null = null, night = false;

  const plates = games.map((g) => {
    const cover = el('img');
    cover.src = g.cover; cover.alt = '';
    const open = el('span', 'open-count');
    const a = el('a', 'plate', cover, el('span', 'label', el('strong', '', g.title), open, needsMouse(g)));
    a.href = `/${g.id}/`;
    const focus = (id: string | null) => () => view?.focus(id);
    for (const [ev, id] of [['pointerenter', g.id], ['focus', g.id], ['pointerleave', null], ['blur', null]] as const) a.addEventListener(ev, focus(id));
    a.addEventListener('click', (e) => {
      visit(g.id);
      if (!view || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      void go(g.id);
    });
    return { g, a, open };
  });
  hero.querySelector('.isles')!.append(...plates.map((p) => el('li', '', p.a)));

  async function go(id: string): Promise<void> {
    visit(id);
    await view?.enter(id);
    location.assign(`/${id}/`);
  }

  /** vùng chữ và nút ở đầu trang, nới thêm khoảng hở: bảng tên không được lọt vào */
  const GAP = 48, intro = [...hero.querySelectorAll<HTMLElement>('.intro > *')];
  let keep = { right: 0, bottom: 0 };
  function measure(): void {
    const o = hero.getBoundingClientRect();
    keep = { right: 0, bottom: 0 };
    for (const e of intro) {
      // khối chữ rộng hết cột, nên đo đúng phần có chữ
      const range = document.createRange();
      range.selectNodeContents(e);
      const r = range.getBoundingClientRect(), box = e.getBoundingClientRect();
      keep.right = Math.max(keep.right, r.right - o.left + GAP);
      keep.bottom = Math.max(keep.bottom, box.bottom - o.top + GAP);
    }
  }
  function place(): void {
    if (!view) return;
    if (!hero.classList.contains('live')) { hero.classList.add('live'); measure(); }
    for (const { g, a } of plates) {
      const at = view.anchors.get(g.id);
      if (!at) continue;
      const w = a.offsetWidth, h = a.offsetHeight;
      let x = Math.min(canvas.clientWidth - w - 8, Math.max(8, at.x - w / 2)), y = Math.max(bar.offsetHeight + 8, at.y - h);
      // lấn vào vùng chữ thì dời xuống hoặc sang phải, chọn đường ngắn hơn để vẫn dính đảo của mình
      if (x < keep.right && y < keep.bottom) { if (keep.bottom - y < keep.right - x) y = keep.bottom; else x = keep.right; }
      a.style.transform = `translate(${Math.ceil(x)}px, ${Math.ceil(y)}px)`;
    }
  }

  async function load(): Promise<void> {
    const mod = Object.values(scenes)[0];
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!mod || saveData || phone.matches) return;
    try {
      const sea = await (await mod()).createSea(canvas, games.map((g) => g.id));
      sea.night(night);
      sea.onHover = (id) => { canvas.style.cursor = id ? 'pointer' : ''; sea.focus(id); plates.forEach((p) => p.a.classList.toggle('hot', p.g.id === id)); };
      sea.onPick = (id) => void go(id);
      sea.onFrame = place;
      sea.onLost = () => {
        view = null; sea.dispose();
        hero.classList.remove('live'); canvas.style.cursor = '';
        for (const { a } of plates) { a.style.transform = ''; a.classList.remove('hot'); }
      };
      view = sea;
      // đứng yên (giảm chuyển động) thì cảnh không vẽ lại: chữ đổi độ rộng phải tự đặt lại bảng
      const resized = new ResizeObserver(() => { measure(); place(); });
      for (const e of [hero, ...intro, ...plates.map((p) => p.a)]) resized.observe(e);
    } catch (e) { console.warn('Không dựng được cảnh biển, giữ ảnh tĩnh:', e); }
  }
  // quay lại bằng nút Back: camera còn kẹt trong đảo
  addEventListener('pageshow', (e) => { if (e.persisted && view) location.reload(); });
  requestAnimationFrame(() => setTimeout(load));

  return {
    night(on) {
      night = on;
      const name = on ? 'night' : 'day';
      const wide = stills[`../images/sea-${name}.webp`], tall = stills[`../images/sea-${name}-tall.webp`];
      if (tall ?? wide) source.srcset = tall ?? wide;
      if (wide) { img.src = wide; img.hidden = false; }
      view?.night(on);
    },
    count(n) {
      for (const p of plates) {
        const c = n.get(p.g.id) ?? 0, s = c ? `${c} phòng đang mở` : p.g.players;
        if (p.open.textContent !== s) p.open.textContent = s;
      }
    },
  };
}
