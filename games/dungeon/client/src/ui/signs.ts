// Biển chỉ chỗ: đang trong khung thì treo trên món đồ, ngoài khung thì nép vào mép màn kèm mũi tên. Dùng chung cho màn riêng và màn hình lớn.
import { el, text } from '@hub/core/ui/dom.ts';

/** a: hướng mũi tên (rad, 0 = sang phải, thuận chiều kim đồng hồ); null = món đồ đang trong khung */
export interface Sign { x: number; y: number; a: number | null; name: string }

export function createSigns() {
  const root = el('div', 'guides'), pool: { box: HTMLElement; tip: HTMLElement; name: HTMLElement }[] = [];
  return {
    root,
    set(list: readonly Sign[]) {
      while (pool.length < list.length) { const tip = el('i'), name = el('strong'), box = el('div', 'sign-at', tip, name); pool.push({ box, tip, name }); root.append(box); }
      pool.forEach((v, i) => {
        const s = list[i];
        if (v.box.hidden !== !s) v.box.hidden = !s;
        if (!s) return;
        v.box.style.translate = `${Math.round(s.x)}px ${Math.round(s.y)}px`;
        v.tip.style.rotate = `${(s.a ?? Math.PI / 2).toFixed(2)}rad`;
        // mũi tên nằm ở đúng phía nó chỉ, không thì nhìn như chỉ vào chính tấm biển
        v.box.className = s.a === null ? 'sign-at' : `sign-at far ${Math.abs(Math.sin(s.a)) > 0.8 ? (s.a < 0 ? 'up' : 'down') : Math.cos(s.a) > 0 ? 'right' : 'left'}`;
        text(v.name, s.name);
      });
    },
  };
}
