// Sổ tem cá và hải đồ chọn đảo.
import type { SaveData, UiEvents, BaitId, SpeciesId, IsleId, Species } from '../contracts.ts';
import { SPECIES, BAITS } from '../sim/data.ts';
import { BOAT_PRICE, CHART_PRICE } from '../sim/economy.ts';
import { ISLES, ISLE_IDS } from '../sim/island.ts';
import { ICON, fishSvg } from './icons.ts';
import { LEGEND_IDS, COMMON_IDS, legendOf, needOf } from './legends.ts';
import { el, num, kbd } from './util.ts';

const WHEN = { any: 'Cả ngày', day: 'Ban ngày', night: 'Ban đêm', twilight: 'Rạng đông, chạng vạng' } as const;
const SKY = { any: 'Trời nào cũng được', clear: 'Trời quang', rain: 'Trời mưa', fog: 'Sương mù' } as const;
const RARITY = ['Thường gặp', 'Khá quen', 'Hiếm', 'Rất hiếm', 'Huyền thoại'];
const info = (id: SpeciesId) => SPECIES[id] as Species | undefined;
const isleNames = (s: Species) => (s.isles ?? []).map((i) => ISLES[i].name).join(', ');
const favorite = (s: Species): string => {
  const [id] = (Object.entries(s.taste) as [BaitId, number][]).reduce((a, b) => (b[1] > a[1] ? b : a));
  return `${ICON[id] ?? ''}<span>${BAITS[id]?.name ?? id}</span>`;
};

export function createBook(ui: HTMLElement, ev: UiEvents) {
  const root = el(ui, 'div', 'book modal off', `<div class="album" role="dialog" aria-label="Sổ tem cá">
    <header><h2>Sổ tem cá</h2><b class="count"></b>
      <nav aria-label="Lọc theo đảo">${(['all', ...ISLE_IDS] as const).map((i) => `<button type="button" data-f="${i}">${i === 'all' ? 'Tất cả' : ISLES[i].name}</button>`).join('')}<button type="button" data-f="legend" class="gold-tab">★ Huyền thoại</button></nav>
      <button type="button" class="btn small" data-a="close">Đóng ${kbd('B')}</button></header>
    <div class="leaf"><div class="stamps"></div><aside aria-live="polite"></aside></div></div>`);
  const grid = root.querySelector<HTMLElement>('.stamps')!, side = root.querySelector<HTMLElement>('aside')!, count = root.querySelector<HTMLElement>('.count')!;
  const filters = [...root.querySelectorAll<HTMLButtonElement>('[data-f]')];
  let save: SaveData | null = null, filter: IsleId | 'all' | 'legend' = 'all';
  const leaf = root.querySelector<HTMLElement>('.leaf')!;
  const legends = () => LEGEND_IDS.map((id, i) => {
    const s = legendOf(id), l = save!.log[id];
    const [have, need] = s ? needOf(save!, s) : [0, 0];
    return `<button type="button" class="st big${l ? ' got' : ''}" data-id="${id}" tabindex="${i ? -1 : 0}">${fishSvg(id, !l)}<b>${l ? s?.name ?? id : '???'}</b>
      <p>${l ? s?.note ?? '' : `“${s?.legend.clue ?? 'Chưa ai biết.'}”`}</p>
      <small>${l ? `Đã gặp ${l.n} lần · ${num(l.bestCm)} cm` : s ? (have >= need ? `Đã đủ ${need}/${need} loài: nó đang đợi ở ${ISLES[s.isles[0]].name}` : `Đã có ${have}/${need} loài ở ${ISLES[s.isles[0]].name}`) : ''}</small></button>`;
  }).join('');

  const detail = (id: SpeciesId) => {
    const s = info(id), l = save!.log[id];
    if (!s) { side.innerHTML = ''; return; }
    side.innerHTML = `<div class="art">${fishSvg(id, !l)}</div><h3>${l ? s.name : '???'}</h3><p class="rar">${RARITY[s.rarity - 1]}</p>
      ${l ? `<dl><dt>Đã câu</dt><dd>${l.n} con</dd><dt>Kỷ lục</dt><dd>${num(l.bestCm)} cm</dd><dt>Mồi thích</dt><dd class="bait">${favorite(s)}</dd></dl><p>${s.note}</p>`
        : `<p><b>Gợi ý</b></p><dl><dt>Giờ</dt><dd>${WHEN[s.when ?? 'any']}</dd><dt>Trời</dt><dd>${SKY[s.sky ?? 'any']}</dd><dt>Đảo</dt><dd>${isleNames(s) || '?'}</dd></dl>`}`;
  };

  function render() {
    if (!save) return;
    for (const f of filters) f.setAttribute('aria-pressed', String(f.dataset.f === filter));
    leaf.classList.toggle('gold-page', filter === 'legend');
    if (filter === 'legend') {
      count.textContent = `${LEGEND_IDS.filter((id) => save!.log[id]).length}/4`;
      grid.innerHTML = legends();
      side.innerHTML = '';
      return;
    }
    const isleF = filter;
    const list = COMMON_IDS.filter((id) => isleF === 'all' || info(id)?.isles?.includes(isleF));
    const got = list.filter((id) => save!.log[id]).length;
    count.textContent = `${got}/${list.length}`;
    grid.innerHTML = list.map((id, i) => {
      const s = info(id), l = save!.log[id];
      const hint = s ? [s.when && s.when !== 'any' ? WHEN[s.when] : '', s.sky && s.sky !== 'any' ? SKY[s.sky] : ''].filter(Boolean).join(' · ') || (s.isles ? ISLES[s.isles[0]].name : '') : '';
      return `<button type="button" class="st${l ? ' got' : ''}" data-id="${id}" tabindex="${i ? -1 : 0}" aria-label="${l ? s?.name : 'Chưa bắt được'}">${fishSvg(id, !l)}<b>${l ? s?.name ?? id : '???'}</b><small>${l ? `${l.n} con · ${num(l.bestCm)} cm` : hint}</small></button>`;
    }).join('');
    if (list.length) detail(list[0]); else side.innerHTML = '';
  }

  const cells = () => [...grid.querySelectorAll<HTMLButtonElement>('.st')];
  const pick = (b: HTMLButtonElement) => { for (const c of cells()) c.tabIndex = c === b ? 0 : -1; if (filter !== 'legend') detail(b.dataset.id as SpeciesId); };
  grid.addEventListener('focusin', (e) => { const b = (e.target as Element).closest<HTMLButtonElement>('.st'); if (b) pick(b); });
  grid.onclick = (e) => (e.target as Element).closest<HTMLButtonElement>('.st')?.focus();
  grid.onkeydown = (e) => {
    const list = cells(), i = list.indexOf(document.activeElement as HTMLButtonElement);
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
    if (i < 0 || !d) return;
    e.preventDefault();
    list[i + d]?.focus();
  };
  root.onclick = (e) => {
    const b = (e.target as Element).closest('button');
    if (b?.dataset.a === 'close') ev.close();
    else if (b?.dataset.f) { filter = b.dataset.f as IsleId | 'all' | 'legend'; render(); b.focus(); }
  };

  return {
    isOpen: () => save !== null,
    show(s: SaveData | null) {
      const was = save !== null;
      save = s;
      root.classList.toggle('off', !s);
      render();
      if (s && !was) cells()[0]?.focus({ preventScroll: true });
    },
  };
}

// ─── Hải đồ ───
/** Đường bờ lấy đúng từ coast(a) của đảo, thêm chút run tay. */
const shore = (i: IsleId, k: number) => {
  let d = '';
  for (let n = 0; n < 72; n++) {
    const a = (n / 72) * Math.PI * 2, r = ISLES[i].coast(a) * k + Math.sin(n * 2.7) * 0.35;
    d += `${n ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  }
  return `${d}Z`;
};
const m = 'stroke="#17393F" stroke-width="1.4" stroke-linejoin="round"';
const MARK: Record<IsleId, string> = {
  bay: `<path d="M-12 9l3-22h5l3 22z" fill="#FFF4DC" ${m}/><path d="M-10-4h7" stroke="#EE5B3A" stroke-width="4"/><path d="M5 10q2-12 0-18m0 0q-7-4-10 1m10-1q7-5 11 1m-11-1q-1-7 5-9" fill="none" stroke="#3F6B22" stroke-width="2.4"/>`,
  frost: `<path d="M-17 10L-4-16 4-1l5-8 10 19z" fill="#D8EEF2" ${m}/><path d="M-9-6l5-10 5 10-5-3z" fill="#fff"/>`,
  ember: `<path d="M-19 11L-6-12H6L19 11z" fill="#7A4A3A" ${m}/><path d="M-6-12l3 9 3-6 3 8 3-11z" fill="#EE5B3A" ${m}/><path d="M0-15q-5-4 0-8t1-7" fill="none" stroke="#17393F" stroke-width="1.6"/>`,
  ruins: `<path d="M-17 11h34v-4h-34zM-13 7V-7h5V7zM-2.5 7V-7h5V7zM8 7v-9l5 2v7zM-16-7h22l-4-7h-14z" fill="#C9C39A" ${m}/>`,
};
const SPOT: Record<IsleId, [number, number]> = { bay: [27, 70], frost: [33, 26], ember: [74, 30], ruins: [69, 74] };
const BLURB: Record<IsleId, string> = { bay: 'Quê nhà, nước ấm', frost: 'Sông băng, gió hú', ember: 'Nước ấm trên lửa', ruins: 'Đền cổ chìm nửa' };

/** Thẻ một đảo, dùng cho cả hải đồ lẫn hàng đảo ở bản đồ (phím M). Chưa đi được thì nói còn thiếu gì, giá bao nhiêu. */
function isleCard(s: SaveData, i: IsleId, style = ''): string {
  const here = s.isle === i, has = (s.charts ?? ['bay']).includes(i);
  const state = here ? 'Bạn đang ở đây' : has ? (s.boat ? 'Dong buồm tới' : 'Cần thuyền') : s.boat ? `Hải đồ ${num(CHART_PRICE[i])} xu` : `Thuyền ${num(BOAT_PRICE)} + hải đồ ${num(CHART_PRICE[i])} xu`;
  const off = here || !has || !s.boat;
  return `<button type="button" class="isle${here ? ' here' : ''}${has ? '' : ' locked'}" data-isle="${i}" aria-disabled="${off}" style="${style}">
    <svg viewBox="-36 -34 72 68" aria-hidden="true"><path class="wash" d="${shore(i, 1.18)}"/><path class="land" d="${shore(i, 0.95)}"/>${MARK[i]}</svg>
    <b>${ISLES[i].name}</b><small>${BLURB[i]}</small><span>${has ? (here ? ICON.boat : '') : ICON.lock}${state}</span></button>`;
}
const picked = (e: Event): IsleId | undefined => {
  const b = (e.target as Element).closest<HTMLElement>('[data-isle]');
  return b?.getAttribute('aria-disabled') === 'false' ? b.dataset.isle as IsleId : undefined;
};

/** Hàng 4 đảo dưới sa bàn: đủ thuyền và hải đồ thì bấm là đi. */
export function createIsleBar(map: HTMLElement, ev: UiEvents) {
  const root = el(map, 'div', 'isle-bar', '<div class="row"></div><p></p>');
  root.onclick = (e) => { const id = picked(e); if (id) ev.sail(id); };
  return (s: SaveData) => {
    root.firstElementChild!.innerHTML = ISLE_IDS.map((i) => isleCard(s, i)).join('');
    root.lastElementChild!.textContent = `Mua ${s.boat ? '' : 'thuyền và '}hải đồ ở sạp thuyền trưởng.`;
    root.lastElementChild!.classList.toggle('off', ISLE_IDS.every((i) => s.charts.includes(i)));
  };
}

export function createChart(ui: HTMLElement, ev: UiEvents) {
  const root = el(ui, 'div', 'chart modal off', `<div class="sea" role="dialog" aria-label="Hải đồ">
    <svg class="routes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M27 70Q22 45 33 26Q55 12 74 30Q82 55 69 74Q48 86 27 70M33 26Q55 55 69 74"/></svg>
    <svg class="rose" viewBox="-30 -30 60 60" aria-hidden="true"><circle r="17"/><path d="M0-27L5-5 27 0 5 5 0 27-5 5-27 0-5-5z"/><text y="-18">B</text></svg>
    <header><h2>Hải đồ</h2><button type="button" class="btn small" data-a="close">Đóng</button></header>
    <div class="isles"></div></div>`);
  const box = root.querySelector<HTMLElement>('.isles')!;
  let save: SaveData | null = null;
  root.onclick = (e) => {
    const id = picked(e);
    if (id) ev.sail(id); else if ((e.target as Element).closest('[data-a=close]')) ev.close();
  };
  return {
    isOpen: () => save !== null,
    show(s: SaveData | null) {
      const was = save !== null;
      save = s;
      root.classList.toggle('off', !s);
      if (!s) return;
      box.innerHTML = ISLE_IDS.map((i) => isleCard(s, i, `left:${SPOT[i][0]}%;top:${SPOT[i][1]}%`)).join('');
      if (!was) box.querySelector<HTMLButtonElement>('[aria-disabled=false]')?.focus({ preventScroll: true }) ?? root.querySelector<HTMLButtonElement>('[data-a=close]')!.focus();
    },
  };
}
