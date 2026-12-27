// Bảng DOM của ba lô mở và bàn chế tạo: khung ốp và nút trong suốt đặt đúng lên vật 3D bên dưới.
import * as THREE from 'three';
import { el, text } from '@hub/core/ui/dom.ts';
import { PACK } from '../../../shared/config.ts';
import { ITEMS, UPGRADES } from '../../../shared/data.ts';
import type { CampState } from '../../../shared/types.ts';
import type { UICallbacks } from '../contracts.ts';
import type { Btn } from './dom.ts';
import { BAG_CELLS, costOf, PADS, project, RACK, RES, type Studio } from './panels3d.ts';
import type { createScene3D } from './scene3d.ts';

const INSET = new THREE.Vector3(0.29, -0.02, 0.24);

export function createPanels(cb: UICallbacks, btn: Btn, s3: ReturnType<typeof createScene3D>, close: () => void) {
  const corner = new THREE.Vector3();
  let pack: readonly number[] = [], camp: CampState | null = null, sel = 0, open: 'bag' | 'bench' | null = null;
  const window3d = () => el('div', 'hb-window');
  const benchNum = (e: HTMLElement) => e.setAttribute('aria-hidden', 'true');
  const place = (e: HTMLElement, s: Studio, p: (typeof BAG_CELLS)[number]) => { const q = project(s, p); e.style.left = `${q.x * 100}%`; e.style.top = `${q.y * 100}%`; };
  const shut = () => { const b = btn('hb-plain hb-close', 'Đóng', close, 'uiBack'); return b; };

  // ba lô
  const bagWin = window3d(), tip = el('p', 'hb-tip'), count = el('b'), cells = el('div', 'hb-cells', ...Array.from({ length: PACK }, () => el('i')));
  const slots = ITEMS.map((it, k) => {
    const n = el('b'), b = btn('hb-cell', '', () => { if (RES[k] && pack[k] > 0) cb.toss(k, pack[k]); });
    n.className = 'hb-num'; benchNum(n);
    const show = () => text(tip, pack[k] > 0 ? `${it.name}${RES[k] ? ': bấm để bỏ ra cho bạn' : ''}` : `${it.name}: chưa có`);
    b.addEventListener('pointerenter', show); b.addEventListener('focus', show);
    bagWin.append(b, n);
    return { b, n };
  });
  const bag = el('div', 'hb-frame hb-bag', el('header', '', el('h2', '', 'Ba lô'), count, shut()), cells, bagWin, tip);

  // bàn chế tạo
  const benchWin = window3d(), note = el('p', 'hb-tip'), make = btn('hb-main', 'Làm', () => cb.craft(sel));
  const picks = UPGRADES.map((u, i) => { const b = btn('hb-pick', u.name, () => { sel = i; update(); }); benchWin.append(b); return b; });
  const needs = PADS.map(() => { const e = el('span', 'hb-need'); benchWin.append(e); return e; });
  const bench = el('div', 'hb-frame hb-bench', el('header', '', el('h2', '', 'Bàn chế tạo'), shut()), benchWin, el('footer', '', note, make));

  const have = (k: number) => (pack[k] ?? 0) + (camp?.stock[k] ?? 0);
  let wanted: { k: number; ok: boolean }[] = [];
  function update() {
    if (open === 'bag') {
      s3.bag.set(pack);
      let total = 0;
      const dots = cells.children as HTMLCollectionOf<HTMLElement>;
      ITEMS.forEach((it, k) => {
        const n = pack[k] ?? 0;
        text(slots[k].n, n ? `${n}` : ''); slots[k].b.setAttribute('aria-label', `${it.name}: ${n}`);
        for (let j = 0; j < n && total < PACK; j++) dots[total++].style.background = it.color;
      });
      for (let i = total; i < PACK; i++) dots[i].style.background = '';
      text(count, `${total}/${PACK}`);
    }
    if (open === 'bench') {
      const ups = camp?.ups ?? 0, done = !!(ups & (1 << sel)), cost = costOf(sel);
      wanted = done ? [] : cost.map((c) => ({ k: c.k, ok: have(c.k) >= c.n }));
      picks.forEach((b, i) => b.setAttribute('aria-pressed', String(i === sel)));
      needs.forEach((e, i) => { const c = done ? undefined : cost[i]; e.hidden = !c; if (c) { text(e, `${ITEMS[c.k].name} ${Math.min(have(c.k), c.n)}/${c.n}`); e.classList.toggle('ok', have(c.k) >= c.n); } });
      text(note, UPGRADES[sel].note);
      make.disabled = done || !wanted.every((w) => w.ok);
      text(make, done ? 'Đã làm' : 'Làm');
    }
  }
  /** đặt nút lên đúng vật, sau khi biết cỡ cửa sổ */
  function layout() {
    const win = open === 'bag' ? bagWin : benchWin, s = open === 'bag' ? s3.bag : s3.bench, r = win.getBoundingClientRect();
    s.camera.aspect = r.width / r.height; s.camera.updateProjectionMatrix();
    // số đếm neo vào góc dưới phải trong lòng ô, tính theo mép vách
    if (open === 'bag') slots.forEach((x, k) => { place(x.b, s, BAG_CELLS[k]); place(x.n, s, corner.copy(BAG_CELLS[k]).add(INSET)); });
    else { picks.forEach((b, i) => place(b, s, RACK[i])); needs.forEach((e, i) => place(e, s, PADS[i])); }
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }
  return {
    bag, bench,
    show(p: 'bag' | 'bench' | null) {
      open = p; bag.hidden = p !== 'bag'; bench.hidden = p !== 'bench';
      if (!p) return null;
      text(tip, ''); update();
      const box = layout();
      (p === 'bag' ? slots[0].b : picks[sel]).focus({ preventScroll: true });
      return box;
    },
    layout: () => (open ? layout() : null),
    pack(p: readonly number[]) { if (p.length === pack.length && p.every((n, i) => n === pack[i])) return; pack = [...p]; update(); },
    camp(s: CampState) { camp = s; update(); },
    /** mỗi khung khi bàn đang mở: món được chọn xoay nhẹ */
    frame(t: number) { if (open === 'bench') s3.bench.set(sel, camp?.ups ?? 0, wanted, t); },
  };
}
