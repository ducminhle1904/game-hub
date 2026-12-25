// Đoạn kết: bốn tem vàng, thống kê, lời cảm ơn. Nền trong suốt bên phải để thấy sa bàn và pháo hoa.
import type { SaveData, UiEvents, SpeciesId } from '../contracts.ts';
import { SPECIES } from '../sim/data.ts';
import { kgOf } from '../sim/economy.ts';
import { fishSvg } from './icons.ts';
import { LEGEND_IDS, COMMON_IDS, legendOf } from './legends.ts';
import { CAPTAIN } from './tutor.ts';
import { el, num } from './util.ts';

export function createEnding(ui: HTMLElement, ev: UiEvents) {
  const root = el(ui, 'div', 'ending off', `<div class="scroll" role="dialog" aria-label="Đoạn kết"></div>`);
  const box = root.querySelector<HTMLElement>('.scroll')!;
  let open = false;
  return {
    isOpen: () => open,
    show(save: SaveData | null) {
      open = !!save;
      root.classList.toggle('off', !save);
      if (!save) return;
      const caught = Object.entries(save.log) as [SpeciesId, { n: number; bestCm: number }][];
      const total = caught.reduce((a, [, l]) => a + l.n, 0);
      let heavy = { name: 'chưa có', kg: 0 };
      for (const [id, l] of caught) {
        if (!SPECIES[id]) continue;
        const kg = kgOf(id, l.bestCm);
        if (kg > heavy.kg) heavy = { name: SPECIES[id].name, kg };
      }
      box.innerHTML = `<h1>Bốn huyền thoại đã gặp bạn</h1>
        <ul class="golds">${LEGEND_IDS.map((id, i) => `<li style="animation-delay:${0.5 + i * 0.45}s"><div class="gold">${fishSvg(id)}<b>${legendOf(id)?.name ?? '?'}</b></div></li>`).join('')}</ul>
        <dl class="stats"><div><dt>Cá đã câu</dt><dd>${num(total)} con</dd></div><div><dt>Số loài</dt><dd>${COMMON_IDS.filter((id) => save.log[id]).length}/${COMMON_IDS.length}</dd></div>
          <div><dt>Nặng nhất</dt><dd>${num(heavy.kg, 1)} kg</dd><small>${heavy.name}</small></div><div><dt>Việc đã làm</dt><dd>${num(save.questsDone)}</dd></div></dl>
        <blockquote>${CAPTAIN}<p>“Cả đời ta chỉ kể chuyện về chúng. Cậu thì đã gặp đủ cả bốn. Cảm ơn cậu, và nhớ ghé sạp nhé.”</p></blockquote>
        <p class="credits">Model 3D CC0 1.0: Quaternius, Kay Lousberg, Kenney (qua poly.pizza).</p>
        <button type="button" class="btn big primary">Câu tiếp</button>`;
      const b = box.querySelector('button')!;
      b.onclick = () => ev.close();
      box.scrollTop = 0;
      b.focus({ preventScroll: true });
    },
  };
}
