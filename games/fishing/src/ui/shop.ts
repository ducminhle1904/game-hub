// Sổ giá của sạp: bán cá, cần câu, mồi, việc nhờ, thuyền và hải đồ.
import type { SaveData, UiEvents, RodId, BaitId, IsleId } from '../contracts.ts';
import { SPECIES, RODS, BAITS } from '../sim/data.ts';
import { BUCKET_MAX, BOAT_PRICE, CHART_PRICE } from '../sim/economy.ts';
import { questText } from '../sim/quests.ts';
import { ISLES, ISLE_IDS } from '../sim/island.ts';
import { ICON, fishSvg } from './icons.ts';
import { LEGEND_IDS, COMMON_IDS, legendOf } from './legends.ts';
import { el, num, both } from './util.ts';

type Tab = 'sell' | 'rod' | 'bait' | 'quest' | 'boat';
const price = (n: number) => `<span class="price">${num(n)}${ICON.coin}</span>`;
const btn = (act: string, label: string, cls = '', off = false) => `<button type="button" class="btn ${cls}" data-a="${act}"${off ? ' disabled' : ''}>${label}</button>`;

export function createShop(ui: HTMLElement, ev: UiEvents) {
  const root = el(ui, 'div', 'shop off', `<div class="ledger" role="dialog" aria-label="Sạp của Thuyền trưởng Râu Cam">
    <header><div><h2>Sạp Râu Cam</h2><div class="wallet">${ICON.coin}<b></b> xu</div></div>${btn('close', 'Đóng', 'close')}</header>
    <blockquote><b>Thuyền trưởng Râu Cam</b><p></p></blockquote>
    <nav>${([['sell', 'Bán cá'], ['rod', 'Cần câu'], ['bait', 'Mồi'], ['quest', 'Việc'], ['boat', 'Thuyền & hải đồ']] as const).map(([k, t]) => `<button type="button" data-tab="${k}">${t}</button>`).join('')}</nav>
    <div class="page"></div></div>`);
  const ledger = root.querySelector<HTMLElement>('.ledger')!, page = root.querySelector<HTMLElement>('.page')!, wallet = root.querySelector<HTMLElement>('.wallet b')!, banter = root.querySelector<HTMLElement>('blockquote p')!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-tab]')];
  let tab: Tab = 'sell', save: SaveData | null = null, gossip = false;

  const talk = (s: SaveData): string => {
    // thỉnh thoảng kể lời đồn về huyền thoại chưa bắt ở đảo này
    const rumor = gossip && tab === 'sell' ? LEGEND_IDS.map(legendOf).find((l) => l && l.isles[0] === s.isle && !s.log[l.id]) : null;
    if (rumor) return `Nghe đồn này: ${rumor.legend.clue}`;
    if (tab === 'sell') {
      if (!s.bucket.length) return 'Xô rỗng tuếch! Ra cầu cảng quăng vài phát rồi quay lại đây.';
      if (s.bucket.length >= BUCKET_MAX) return 'Xô đầy tới miệng rồi, bán bớt đi kẻo cá nhảy mất!';
      if (s.bucket.some((c) => SPECIES[c.species].rarity >= 4)) return 'Trời đất ơi, con đó mà cậu cũng lôi lên được sao?';
      return 'Cá tươi giá tốt, ta không trả giá bao giờ… gần như vậy.';
    }
    if (tab === 'rod') return s.rods.includes('captain') ? 'Cần của ta đó. Giữ cho kỹ, con vẹt còn đang tiếc.' : 'Cá lớn khoẻ lắm. Cần yếu thì dây đứt, đừng trách ta.';
    if (tab === 'quest') return s.quests.some((q) => q.have >= q.goal) ? 'Làm xong rồi à? Lại đây ta trả công.' : 'Ta có vài việc vặt. Làm xong có xu, khỏi lo đói.';
    if (tab === 'boat') return !s.boat ? 'Không thuyền thì đừng mơ tới đảo xa. Con thuyền này còn tốt chán.' : s.charts.length < ISLE_IDS.length ? 'Biển ngoài kia còn nhiều cá lạ lắm. Mua hải đồ đi.' : 'Cả hải đồ của ta cậu cũng vét sạch rồi.';
    return Object.entries(s.baits).every(([k, n]) => k === 'worm' || n <= 0) ? 'Chỉ có giun thôi à? Cá sang không thèm đâu nhé.' : 'Mồi ngon thì cá khó cưỡng. Mỗi loài một khẩu vị.';
  };

  const sellPage = (s: SaveData) => {
    const total = s.bucket.reduce((a, c) => a + c.value, 0);
    const rows = s.bucket.map((c, i) => `<li>${fishSvg(c.species)}<div class="grow"><b>${SPECIES[c.species].name}</b><small>${num(c.cm)} cm · ${num(c.kg, c.kg < 1 ? 2 : 1)} kg</small></div>${price(c.value)}${btn(`sell:${i}`, 'Bán', 'small')}</li>`).join('');
    return `${rows ? `<ul class="list">${rows}</ul><div class="total"><span>${s.bucket.length}/${BUCKET_MAX} con trong xô</span>${btn('sell:all', `Bán hết · ${num(total)} xu`, 'primary')}</div>` : `<p class="empty">${ICON.bucket} Chưa có con nào để bán.</p>`}
      <p class="more">Sổ tem cá: ${COMMON_IDS.filter((id) => s.log[id]).length}/${COMMON_IDS.length} loài. ${both('Bấm <kbd>B</kbd> ngoài sạp để xem.', 'Mở sổ cá ở góc phải trên để xem.')}</p>`;
  };

  const rodPage = (s: SaveData) => {
    const all = Object.values(RODS), cur = RODS[s.rod];
    const bar = (label: string, key: 'cast' | 'strength' | 'reel', v: number, text: string) => {
      const max = Math.max(...all.map((r) => r[key]));
      const d = v - cur[key];
      return `<div class="stat"><span>${label}</span><i><em style="width:${(v / max) * 100}%"></em><u style="left:${(cur[key] / max) * 100}%"></u></i><b>${text}</b><small class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '▲ hơn' : d < 0 ? '▼ kém' : ''}</small></div>`;
    };
    return `<ul class="list rods">${all.map((r) => {
      const owned = s.rods.includes(r.id), miss = r.price - s.coins;
      const action = s.rod === r.id ? '<span class="chip">Đang dùng</span>' : owned ? btn(`use:${r.id}`, 'Cầm cần này', 'small') : `${price(r.price)}${btn(`rod:${r.id}`, 'Mua', 'small primary', miss > 0)}${miss > 0 ? `<small class="miss">thiếu ${num(miss)} xu</small>` : ''}`;
      return `<li><div class="grow"><b>${r.name}</b><small>${r.note}</small>${bar('Quăng', 'cast', r.cast, `${num(r.cast)} m`)}${bar('Sức', 'strength', r.strength, `×${num(r.strength, 2)}`)}${bar('Cuốn', 'reel', r.reel, `${num(r.reel, 1)} m/s`)}</div><div class="side">${action}</div></li>`;
    }).join('')}</ul>`;
  };

  const baitPage = (s: SaveData) => `<ul class="list baits">${Object.values(BAITS).map((b) => {
    const free = b.price === 0, miss = b.price * 5 - s.coins;
    return `<li><span class="bicon">${ICON[b.id]}</span><div class="grow"><b>${b.name}</b><small>${b.note}</small><small class="have">${free ? 'Còn ∞' : `Còn ${s.baits[b.id]}`}</small></div><div class="side">
      ${free ? '<span class="price">Miễn phí</span>' : `${btn(`bait:${b.id}`, `Mua ×5 · ${num(b.price * 5)} xu`, 'small primary', miss > 0)}${miss > 0 ? `<small class="miss">thiếu ${num(miss)} xu</small>` : ''}`}
      ${s.bait === b.id ? '<span class="chip">Đang móc</span>' : btn(`hook:${b.id}`, 'Móc mồi', 'small', !free && s.baits[b.id] <= 0)}</div></li>`;
  }).join('')}</ul>`;

  const chip = (t: string) => `<span class="chip">${t}</span>`;
  const buyBox = (s: SaveData, act: string, cost: number) => `${price(cost)}${btn(act, 'Mua', 'small primary', s.coins < cost)}${s.coins < cost ? `<small class="miss">thiếu ${num(cost - s.coins)} xu</small>` : ''}`;

  const questPage = (s: SaveData) => `<ul class="list quest-list">${s.quests.map((q, i) => {
    const done = q.have >= q.goal;
    return `<li><div class="grow"><b>${questText(q)}</b><div class="prog"><i><em style="width:${Math.min(1, q.have / q.goal) * 100}%"></em></i><small>${num(q.have)}/${num(q.goal)}</small></div></div><div class="side">${price(q.reward)}${done ? btn(`claim:${i}`, 'Nhận thưởng', 'small primary') : '<small>đang làm</small>'}</div></li>`;
  }).join('')}</ul><p class="more">Đã trả công ${num(s.questsDone)} việc.</p>`;

  const boatPage = (s: SaveData) => `<ul class="list"><li><span class="bicon">${ICON.boat}</span><div class="grow"><b>Thuyền nhỏ</b><small>Ra khơi câu chỗ sâu, và đi được tới đảo khác.</small></div><div class="side">${s.boat ? chip('Đã có') : buyBox(s, 'boat', BOAT_PRICE)}</div></li>
    ${ISLE_IDS.filter((i) => i !== 'bay').map((i) => {
      const has = s.charts.includes(i);
      return `<li class="${!has && !s.boat ? 'locked' : ''}"><span class="bicon">${!has && !s.boat ? ICON.lock : ICON.scroll}</span><div class="grow"><b>Hải đồ ${ISLES[i].name}</b><small>${has ? both('Bấm M rồi chọn đảo để giong buồm.', 'Mở bản đồ rồi chọn đảo để giong buồm.') : s.boat ? 'Vùng nước mới, cá mới.' : 'Cần có thuyền trước.'}</small></div><div class="side">${has ? chip('Đã có') : s.boat ? buyBox(s, `chart:${i}`, CHART_PRICE[i]) : `${price(CHART_PRICE[i])}${btn(`chart:${i}`, 'Khoá', 'small', true)}`}</div></li>`;
    }).join('')}</ul>`;

  function render() {
    if (!save) return;
    const focus = (document.activeElement as HTMLElement | null)?.dataset?.a, top = page.scrollTop, all = ledger.scrollTop;
    for (const t of tabs) t.setAttribute('aria-pressed', String(t.dataset.tab === tab));
    banter.textContent = talk(save);
    page.innerHTML = { sell: sellPage, rod: rodPage, bait: baitPage, quest: questPage, boat: boatPage }[tab](save);
    page.scrollTop = top; ledger.scrollTop = all; // màn thấp thì cả sổ cuộn
    if (focus) (root.querySelector<HTMLButtonElement>(`[data-a="${focus}"]:not(:disabled)`) ?? tabs.find((t) => t.dataset.tab === tab)!).focus({ preventScroll: true });
  }

  root.onclick = (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab as Tab; page.scrollTop = ledger.scrollTop = 0; render(); return; }
    const [act, arg] = (b.dataset.a ?? '').split(':');
    if (act === 'close') ev.close();
    else if (act === 'sell') ev.sell(arg === 'all' ? 'all' : +arg);
    else if (act === 'rod') ev.buyRod(arg as RodId);
    else if (act === 'use') ev.useRod(arg as RodId);
    else if (act === 'bait') ev.buyBait(arg as BaitId, 5);
    else if (act === 'hook') ev.useBait(arg as BaitId);
    else if (act === 'claim') ev.claim(+arg);
    else if (act === 'boat') ev.buyBoat();
    else if (act === 'chart') ev.buyChart(arg as IsleId);
  };

  return {
    bucketMax: BUCKET_MAX,
    /** số xu ở đầu sổ: ui cho chạy dần */ wallet,
    isOpen: () => save !== null,
    show(s: SaveData | null) {
      const was = save !== null;
      save = s;
      if (s && !was) gossip = Math.random() < 0.45;
      root.classList.toggle('off', !s);
      render();
      if (s && !was) tabs.find((t) => t.dataset.tab === tab)!.focus({ preventScroll: true });
    },
  };
}
