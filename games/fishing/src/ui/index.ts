// Lớp giao diện DOM/CSS. update() chạy mỗi khung nên chỉ chạm DOM khi giá trị đổi.
import '@hub/core/ui/fonts.ts';
import '@fontsource/baloo-2/700.css';
import '@hub/core/ui/base.css';
import './ui.css';
import type { Ui, UiEvents, Quality, SaveData, Catch, HudState, IsleId, Env, Quest, LegendId, BaitId, Words } from '../contracts.ts';
import { BAITS, SPECIES } from '../sim/data.ts';
import { ISLES } from '../sim/island.ts';
import { ICON, FISH_SHAPE, fishSvg } from './icons.ts';
import { createShop } from './shop.ts';
import { createBook, createChart, createIsleBar } from './screens.ts';
import { createTutorView } from './tutor.ts';
import { createEnding } from './ending.ts';
import { createHands } from './hands.ts';
import { fightHands, type Hands, type Nag } from './cue.ts';
import { RED } from '../sim/fight.ts';
import { legendOf, hex } from './legends.ts';
import { questText } from '../sim/quests.ts';
import { el, num, kbd, both, put, onTap } from './util.ts';

const BAIT_IDS = ['worm', 'shrimp', 'lure', 'spinner', 'glow'] as const;
const WEATHER = { clear: ['Trời quang', null], cloudy: ['Nhiều mây', 'cloud'], rain: ['Mưa', 'rain'], storm: ['Bão', 'storm'], fog: ['Sương mù', 'fog'] } as const;

/** Điểm trên cung đồng hồ: v 0 = trái, 1 = phải. */
const pt = (v: number, r: number) => `${(120 - Math.cos(v * Math.PI) * r).toFixed(1)} ${(120 - Math.sin(v * Math.PI) * r).toFixed(1)}`;
const arc = (a: number, b: number, r = 100) => `M${pt(a, r)}A${r} ${r} 0 0 1 ${pt(b, r)}`;

/** Sợi thừng i đứt khi wear vượt BREAK[i] tại điểm AT[i]; sợi cuối giữ tới khi đứt hẳn. */
const BREAK = [0.1, 0.25, 0.4, 0.6, 0.8], AT = [0.66, 0.6, 0.72, 0.56, 0.68];
/** Đoạn sợi xoắn chạy dọc cung đồng hồ từ a tới b. */
function twist(i: number, a: number, b: number): string {
  let d = '';
  for (let k = 0, n = Math.ceil((b - a) * 140); k <= n; k++) {
    const v = a + ((b - a) * k) / n;
    d += `${k ? 'L' : 'M'}${pt(v, 123 + Math.sin(v * 62 + (i * Math.PI) / 3) * 5)}`;
  }
  return d;
}
const fibre = (d: string, cls: string) => `<g class="${cls}"><path class="f-ink" d="${d}"/><path class="f-tan" d="${d}"/></g>`;
const ROPE = [0, 1, 2, 3, 4, 5].map((i) => {
  if (i === 5) return fibre(twist(i, 0, 1), 'core');
  const a = AT[i] - 0.1, b = AT[i] + 0.1;
  // hai đầu đứt xoè ra ngoài
  const ends = `M${pt(a, 123)}Q${pt(a + 0.02, 130)} ${pt(a + 0.005, 138)}M${pt(b, 123)}Q${pt(b - 0.02, 118)} ${pt(b + 0.008, 136)}`;
  return `<g class="strand">${fibre(twist(i, 0, a) + twist(i, b, 1), '')}${fibre(twist(i, a, b), 'whole')}${fibre(ends, 'ends')}</g>`;
}).join('');

/** hình "giữ" và "nhả" theo cách đang chơi */
const HOLD = both(ICON.mouse, ICON.tap), LET_GO = both(ICON.mouseUp, ICON.tapUp);
/** lý do phải nhấp, ghi ngay trên đồng hồ */
const WHY: Partial<Record<string, string>> = { anchor: 'Nó bám đáy', thrash: 'Giữ kim trong vạch vàng' };

/** Cài ra màn hình chính thì không có nút Back, nên game phải có đường về sảnh. Máy tính trong trình duyệt không hiện, xem touch.css. */
const HOME = '<a class="btn home" href="/">Về sảnh</a>';

/** nhắc suốt lúc cá đang cắn */
const BITE = both(`${ICON.mouse}<span>Bấm chuột trái để giật cần</span>`, '<span>Chạm nút Giật để giật cần</span>');

/** nhắc người đang rê chuột để kéo cá */
const DRAG: Record<Nag, string> = {
  hold: 'Rê chuột không kéo được cá. Hãy GIỮ chuột trái!',
  pulse: 'Rê chuột không kéo được cá. Hãy NHẤP chuột trái từng nhịp!',
  tap: 'Rê chuột không có tác dụng. Hãy NHẤP chuột trái liên tục!',
  left: 'Rê chuột không ghìm được. Hãy giữ phím A!',
  right: 'Rê chuột không ghìm được. Hãy giữ phím D!',
};

export function createUi(root: HTMLElement, ev: UiEvents): Ui {
  const ui = el(root, 'div', 'ui');

  // ─── HUD ───
  const hud = el(ui, 'div', 'hud off');
  const purse = el(hud, 'div', 'tag purse', `<span class="pair">${ICON.coin}<b data-coins></b></span><span class="pair">${ICON.bucket}<b data-bucket></b></span>`);
  const coinsEl = purse.querySelector<HTMLElement>('[data-coins]')!, bucketEl = purse.querySelector<HTMLElement>('[data-bucket]')!;
  const luckEl = el(hud, 'div', 'tag luck off', 'Đang may mắn');
  const gear = el(hud, 'div', 'gear', `<div class="tag rodtag"><div class="rod"></div><div class="baitrow"><span class="bicon"></span><span class="bname"></span><b class="bleft"></b></div></div>
    <div class="keys">${BAIT_IDS.map((id, i) => `<span class="key" data-b="${id}">${kbd(String(i + 1))}${ICON[id]}</span>`).join('')}</div>`);
  const rodEl = gear.querySelector<HTMLElement>('.rod')!, bicon = gear.querySelector<HTMLElement>('.bicon')!, bname = gear.querySelector<HTMLElement>('.bname')!, bleft = gear.querySelector<HTMLElement>('.bleft')!;
  const keyEls = [...gear.querySelectorAll<HTMLElement>('.key')];
  for (const k of keyEls) { k.setAttribute('role', 'button'); k.setAttribute('aria-label', BAITS[k.dataset.b as BaitId].name); onTap(k, () => ev.useBait(k.dataset.b as BaitId)); } // chỉ chạm được, xem touch.css
  const reticle = el(hud, 'div', 'reticle');
  const promptEl = el(hud, 'div', 'prompt off');

  const charge = el(hud, 'div', 'charge off', `<svg viewBox="0 0 40 160" aria-hidden="true"><path class="c-back" d="M8 152Q42 80 8 8"/><path class="c-track" d="M8 152Q42 80 8 8"/><path class="c-fill" d="M8 152Q42 80 8 8" pathLength="100" stroke-dasharray="0 100"/></svg><b class="c-dist"></b>`);
  const cFill = charge.querySelector('.c-fill')!, cDist = charge.querySelector<HTMLElement>('.c-dist')!;

  const side = el(hud, 'div', 'side-col', `<div class="tag clock" role="img"><svg viewBox="0 0 80 44" aria-hidden="true"><path class="orbit" d="M8 38A32 32 0 0 1 72 38"/><path class="horizon" d="M2 38h76"/><g class="orb"><circle r="7.5"/><path d="M2-7a7.5 7.5 0 100 14 6 6 0 010-14z"/></g></svg>
      <div><b class="hour"></b><span class="wx"></span></div></div><ul class="quests" aria-label="Việc thuyền trưởng nhờ"></ul>`);
  const clockEl = side.querySelector<HTMLElement>('.clock')!, orb = side.querySelector('.orb')!, hourEl = side.querySelector<HTMLElement>('.hour')!, wxEl = side.querySelector<HTMLElement>('.wx')!, questsEl = side.querySelector<HTMLElement>('.quests')!;
  const helm = el(hud, 'div', 'helm', `<div class="tag speed off">${ICON.boat}<b></b><small>m/s</small></div><div class="hotkeys"></div>`);
  const speedEl = helm.querySelector<HTMLElement>('.speed')!, speedNum = speedEl.querySelector('b')!, hotkeys = helm.querySelector<HTMLElement>('.hotkeys')!;
  const banner = el(ui, 'div', 'isle-banner off');

  // ─── Đấu cá ───
  const fightEl = el(hud, 'div', 'fight off', `
    <div class="slack off">${ICON.warn}DÂY CHÙNG</div>
    <div class="slack fraying off" role="alert">${ICON.warn}DÂY SẮP ĐỨT</div>
    <div class="gauge">
      <svg viewBox="0 -18 240 152" aria-hidden="true">
        <path class="g-ink" d="${arc(0, 1)}"/>
        <path class="g-calm" d="${arc(0, 0.4)}"/><path class="g-sweet" d="${arc(0.4, RED)}"/><path class="g-danger" d="${arc(RED, 1)}"/>
        <path class="g-hatch" d="${arc(RED, 0.995)}"/>
        <g class="g-band off"><path d="${arc(0.25, 0.6, 79)}"/><path d="M${pt(0.25, 72)}L${pt(0.25, 90)}M${pt(0.6, 72)}L${pt(0.6, 90)}"/></g>
        <g class="rope">${ROPE}</g>
        <g class="needle"><path d="M7 120L40 115.5V124.5z"/></g>
      </svg>
      <div class="g-mid">
        <b class="g-dist"></b>
        <svg class="stam" viewBox="-2 -2 68 44" aria-label="Sức cá"><defs><clipPath id="stamclip"><rect x="0" y="0" width="66" height="40"/></clipPath></defs><path class="s-line" d=""/><path class="s-back" d=""/><path class="s-fill" d="" clip-path="url(#stamclip)"/></svg>
        <span class="g-state"></span>
      </div>
    </div>`);
  const q = <T extends Element = HTMLElement>(s: string) => fightEl.querySelector<T>(s)!;
  const hands = createHands(fightEl), want: Hands = { hand: 'hold', side: 0, lower: false, soon: false };
  // nằm dưới hai lời cảnh báo: cột neo ở đáy nên cảnh báo hiện thì cột mọc lên, tấm chuột đứng yên
  q('.gauge').before(hands.el);
  const slackEl = q('.slack'),
    needle = q<SVGElement>('.needle'), gDist = q('.g-dist'), stamRect = q<SVGElement>('#stamclip rect'), stamSvg = q<SVGElement>('.stam'), gState = q('.g-state'), gauge = q('.gauge'),
    frayEl = q('.fraying'), bandEl = q<SVGElement>('.g-band'), fishPaths = [...fightEl.querySelectorAll<SVGElement>('.stam > path')], strands = [...fightEl.querySelectorAll<SVGElement>('.strand')];

  const boss = el(hud, 'div', 'boss off', `<b></b><div class="segs"></div>`);
  const bossName = boss.querySelector('b')!, segs = boss.querySelector<HTMLElement>('.segs')!;

  // ─── Tiêu đề ───
  const title = el(ui, 'div', 'title off', `
    <h1 class="logo" aria-label="Vịnh Hoàng Hôn"><svg viewBox="0 0 520 250" aria-hidden="true">
      <circle cx="345" cy="72" r="40" fill="#FFB938"/><path d="M296 76h98M306 90h78" stroke="#EE5B3A" stroke-width="5" stroke-linecap="round"/>
      <text x="14" y="104" class="l1">Vịnh</text><text x="14" y="206" class="l2">Hoàng Hôn</text>
      <path class="wave" d="M18 232q22-16 44 0t44 0t44 0t44 0t44 0t44 0t44 0t44 0"/>
      <path class="line" d="M250 30C300-14 428-6 428 52v30c0 24-32 24-32 2l9 8"/>
    </svg></h1>
    <p class="tagline">Thả câu, nghe sóng, đợi phao chìm.</p>
    <div class="t-btns"><button type="button" class="btn big primary" data-a="play"></button><button type="button" class="btn big" data-a="coop">Chơi cùng bạn bè</button>${HOME}</div>
    <div class="legend by-touch"><span>Cần bên trái để đi</span><span>Kéo bên phải để nhìn</span><span>Nút lớn: giữ rồi thả để quăng, chạm để giật, giữ để cuốn</span></div>
    <div class="legend by-keys">
      <span>${kbd('W')}${kbd('A')}${kbd('S')}${kbd('D')} đi lại</span><span>${kbd('Space')} nhảy</span><span>${ICON.mouse} giữ rồi thả để quăng</span><span>${kbd('R')} thu dây</span>
      <span>${ICON.mouse} bấm chuột trái để giật cần</span><span>${ICON.mouse} giữ để cuốn</span><span>${kbd('A')}${kbd('D')} ghìm cá</span>
      <span>${kbd('E')} tương tác</span><span>${kbd('M')} bản đồ</span><span>${kbd('B')} sổ cá</span><span>${kbd('Esc')} tạm dừng</span>
    </div>`);
  const playBtn = title.querySelector('button')!;
  playBtn.onclick = () => ev.play();
  title.querySelector<HTMLElement>('[data-a=coop]')!.onclick = () => ev.coop();

  // ─── Bản đồ ───
  const map = el(ui, 'div', 'map off', `<div class="tag map-cap"><h2></h2><ul>
    <li><i style="background:#EE5B3A"></i>Bạn</li><li><i style="background:#FFB938"></i>Sạp của thuyền trưởng</li><li><i style="background:#17393F"></i>Bóng cá</li></ul>
    <button type="button" class="link">${kbd('M')} Quay lại</button></div>`);
  map.querySelector<HTMLElement>('.map-cap button')!.onclick = () => ev.close();
  const isleBar = createIsleBar(map, ev);

  // ─── Tạm dừng ───
  const slider = (k: string, label: string, min: number, max: number) => `<label class="row"><span>${label}</span><input type="range" data-k="${k}" min="${min}" max="${max}" step="0.05"><output></output></label>`;
  const HELP: [string, string, string][] = [
    [HOLD, both('GIỮ CHUỘT TRÁI', 'GIỮ NÚT CUỐN'), 'Cuốn dây, kéo cá vào'], [LET_GO, both('THẢ CHUỘT', 'THẢ NÚT CUỐN'), 'Cho dây bớt căng, khi cá lặn hay phồng mình'],
    [ICON.left + ICON.right, 'GHÌM TRÁI / PHẢI', both('Giữ A hoặc D ngược hướng cá chạy', 'Đẩy cần ảo sang ngang, ngược hướng cá')], [ICON.down, 'HẠ CẦN', both('Giữ S hoặc Space khi cá nhảy', 'Kéo cần ảo xuống khi cá nhảy')],
    [HOLD, 'NHẤP TỪNG NHỊP', 'Giữ ngắn rồi thả, khi cá bám đáy hoặc lắc đầu'], [HOLD, 'NHẤP LIÊN TỤC', 'Bấm thả thật nhanh, khi được nhắc'],
  ];
  const KEYS: [string, string][] = [['W A S D', 'đi, lái thuyền'], ['Space', 'nhảy'], ['Chuột trái', 'quăng, giật, cuốn'], ['Chuột phải', 'nhử mồi'], ['R', 'thu dây'], ['1–5', 'đổi mồi'], ['E', 'tương tác'], ['M', 'bản đồ, đi đảo khác'], ['B', 'sổ cá'], ['T', 'bỏ hướng dẫn'], ['Esc', 'tạm dừng']];
  const PADS: [string, string][] = [['Cần trái', 'đi, đẩy hết cỡ là chạy, lái thuyền'], ['Kéo cảnh', 'nhìn quanh'], ['Nút lớn', 'quăng, giật, cuốn'], ['Nhử', 'giật nhẹ mồi gọi cá'], ['Thu dây', 'cuốn dây về'], ['Ô mồi', 'đổi mồi'], ['Nút việc', 'mở sạp, lên thuyền…'], ['Góc phải', 'sổ cá, bản đồ, tạm dừng']];
  const toggle = (k: string, label: string) => `<div class="row quality"><span>${label}</span><button type="button" class="switch" data-t="${k}" role="switch"></button></div>`;
  const pause = el(ui, 'div', 'pause modal off', `<div class="sheet" role="dialog" aria-label="Tạm dừng"><div class="help off">
      <h2>Cách chơi</h2><ul>${HELP.map(([i, t, d]) => `<li><span>${i}</span><div><b>${t}</b><small>${d}</small></div></li>`).join('')}</ul>
      <p class="keylist by-keys">${KEYS.map(([k, d]) => `<span>${kbd(k)} ${d}</span>`).join('')}</p><p class="keylist by-touch">${PADS.map(([k, d]) => `<span><b>${k}</b>: ${d}</span>`).join('')}</p><button type="button" class="btn primary" data-a="back">Quay lại</button></div><div class="main">
    <h2>Nghỉ tay chút</h2>
    <button type="button" class="btn big primary" data-a="resume">Câu tiếp</button>
    <button type="button" class="btn" data-a="help">Cách chơi</button>
    <div class="invite-slot"></div>
    ${HOME}
    ${slider('sound', 'Âm thanh', 0, 1)}${slider('music', 'Nhạc', 0, 1)}${slider('sens', both('Độ nhạy chuột', 'Độ nhạy nhìn'), 0.3, 2)}
    <div class="row quality"><span>Đồ hoạ</span><div class="seg">${([['low', 'Thấp'], ['medium', 'Vừa'], ['high', 'Cao']] as const).map(([v, t]) => `<button type="button" data-q="${v}">${t}</button>`).join('')}<button type="button" data-q="auto">Tự động</button></div></div>
    ${toggle('shake', 'Rung màn hình')}
    <div class="reset"><button type="button" class="link" data-a="ask">Xoá dữ liệu lưu…</button>
      <div class="confirm off"><span>Mất hết xu, cần và sổ cá. Chắc chứ?</span><button type="button" class="btn danger" data-a="yes">Xoá hết</button><button type="button" class="btn" data-a="no">Thôi</button></div></div>
  </div></div>`);
  const help = pause.querySelector<HTMLElement>('.help')!, mainPane = pause.querySelector<HTMLElement>('.main')!, shakeBtn = pause.querySelector<HTMLButtonElement>('[data-t=shake]')!;
  const showHelp = (on: boolean) => { help.classList.toggle('off', !on); mainPane.classList.toggle('off', on); };
  let settings: SaveData['settings'] = { sound: 0.8, music: 0.6, sens: 1, quality: 'high', auto: true, shake: true };
  const ranges = [...pause.querySelectorAll<HTMLInputElement>('input')];
  const qBtns = [...pause.querySelectorAll<HTMLButtonElement>('[data-q]')];
  const ask = pause.querySelector<HTMLElement>('[data-a=ask]')!, confirmEl = pause.querySelector<HTMLElement>('.confirm')!;
  const paintSettings = () => {
    for (const r of ranges) {
      const v = settings[r.dataset.k as 'sound' | 'music' | 'sens'];
      r.value = String(v);
      r.style.setProperty('--p', `${((v - +r.min) / (+r.max - +r.min)) * 100}%`);
      r.nextElementSibling!.textContent = r.dataset.k === 'sens' ? `×${num(v, 2)}` : `${Math.round(v * 100)}%`;
    }
    for (const b of qBtns) {
      const v = b.dataset.q!;
      b.setAttribute('aria-pressed', String(v === 'auto' ? settings.auto : !settings.auto && v === settings.quality));
      // đang tự động: chấm mức máy đang dùng
      b.classList.toggle('current', settings.auto && v === settings.quality);
    }
    shakeBtn.setAttribute('aria-checked', String(settings.shake));
    shakeBtn.textContent = settings.shake ? 'Bật' : 'Tắt';
  };
  const askReset = (on: boolean) => { confirmEl.classList.toggle('off', !on); ask.classList.toggle('off', on); };
  for (const r of ranges) r.oninput = () => { settings = { ...settings, [r.dataset.k!]: +r.value }; paintSettings(); ev.settings(settings); };
  for (const b of qBtns) b.onclick = () => { const v = b.dataset.q!; settings = v === 'auto' ? { ...settings, auto: true } : { ...settings, quality: v as Quality, auto: false }; paintSettings(); ev.settings(settings); };
  shakeBtn.onclick = () => { settings = { ...settings, shake: !settings.shake }; paintSettings(); ev.settings(settings); };
  pause.querySelector<HTMLElement>('[data-a=help]')!.onclick = () => { showHelp(true); pause.querySelector<HTMLElement>('[data-a=back]')!.focus(); };
  pause.querySelector<HTMLElement>('[data-a=back]')!.onclick = () => { showHelp(false); pause.querySelector<HTMLElement>('[data-a=help]')!.focus(); };
  pause.querySelector<HTMLElement>('[data-a=resume]')!.onclick = () => ev.resume();
  ask.onclick = () => { askReset(true); pause.querySelector<HTMLElement>('[data-a=no]')!.focus(); };
  pause.querySelector<HTMLElement>('[data-a=no]')!.onclick = () => { askReset(false); ask.focus(); };
  pause.querySelector<HTMLElement>('[data-a=yes]')!.onclick = () => { askReset(false); ev.reset(); };

  for (const a of ui.querySelectorAll<HTMLElement>('.home')) a.onclick = () => ev.home();

  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ─── Thẻ cá (con tem) ───
  const card = el(ui, 'div', 'catch off');
  /** số đo đang chạy lên trên thẻ */
  let count: { c: Catch; t: number; cm: Element; kg: Element } | null = null;
  function countUp(dt: number) {
    if (!count) return;
    count.t += dt;
    const { c } = count, k = Math.min(1, Math.max(0, (count.t - 0.32) / 0.42)), e = 1 - (1 - k) ** 3;
    const cm = num(k < 1 ? Math.round(c.cm * e) : c.cm), kg = num(k < 1 ? c.kg * e : c.kg, c.kg < 1 ? 2 : 1);
    if (count.cm.textContent !== cm) count.cm.textContent = cm;
    if (count.kg.textContent !== kg) count.kg.textContent = kg;
    if (k >= 1) count = null;
  }
  const showCatch = (c: Catch | null, info: { isNew: boolean; isRecord: boolean }) => {
    card.classList.toggle('off', !c);
    count = null;
    if (!c) { card.innerHTML = ''; sync(); return; }
    const s = SPECIES[c.species];
    card.classList.toggle('legendary', !!s.legend);
    card.innerHTML = `<div class="stampwrap"><div class="stamp"><div class="frame">
        <div class="s-top"><span>${s.legend ? '★ HUYỀN THOẠI' : `BƯU CHÍNH ${ISLES[isle].name.toUpperCase()}`}</span><b>${num(c.value)}${ICON.coin}</b></div>
        <h2>${s.name}</h2>${s.legend ? `<div class="art">${fishSvg(c.species)}</div>` : ''}
        <div class="hooks" aria-label="Độ hiếm ${s.rarity} trên 5">${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= s.rarity ? 'on' : ''}" style="--i:${i - 1}">${ICON.hook}</span>`).join('')}<em>${['Thường gặp', 'Khá quen', 'Hiếm', 'Rất hiếm', 'Huyền thoại'][s.rarity - 1]}</em></div>
        <dl><div><dt>Dài</dt><dd><span data-cm>${num(c.cm)}</span> cm</dd></div><div><dt>Nặng</dt><dd><span data-kg>${num(c.kg, c.kg < 1 ? 2 : 1)}</span> kg</dd></div><div><dt>Giá</dt><dd>${num(c.value)} xu</dd></div></dl>
        <p>${s.note}</p>
      </div></div>
      ${info.isNew ? '<span class="postmark new">LOÀI MỚI</span>' : ''}${info.isRecord ? '<span class="postmark rec">KỶ LỤC</span>' : ''}</div>
      <div class="c-btns"><button type="button" class="btn primary" data-a="keep">Bỏ vào xô ${kbd('E')}</button><button type="button" class="btn" data-a="free">Thả về biển ${kbd('F')}</button></div>`;
    onTap(card.querySelector<HTMLElement>('[data-a=keep]')!, () => ev.keep());
    onTap(card.querySelector<HTMLElement>('[data-a=free]')!, () => ev.free());
    if (!calm.matches) { count = { c, t: 0, cm: card.querySelector('[data-cm]')!, kg: card.querySelector('[data-kg]')! }; countUp(0); }
    sync();
  };

  const shop = createShop(ui, ev), book = createBook(ui, ev), chart = createChart(ui, ev), ending = createEnding(ui, ev), tutor = createTutorView(ui, ev);
  let isle: IsleId = 'bay';

  // ─── Thông báo ───
  const notices = el(ui, 'div', 'notices');
  const toasts = el(notices, 'div', 'toasts');
  toasts.setAttribute('aria-live', 'polite');
  const hintEl = el(notices, 'div', 'hint off');
  const shoutEl = el(ui, 'div', 'shout');
  // chữ "thua" hoạt hoạ từng con chữ: chỉ dọn khi chính khung chữ chạy xong
  shoutEl.onanimationend = (e) => { if (e.target === shoutEl) { shoutEl.textContent = ''; shoutEl.className = 'shout'; } };

  // ─── Xu và xô ───
  const fx = el(ui, 'div', 'fx');
  const bucketPair = bucketEl.parentElement!, bucketIcon = bucketPair.querySelector('.ic')!, pursePair = coinsEl.parentElement!;
  /** đo cả khi HUD đang bị che: hiện tạm trong cùng một lượt nên người chơi không thấy */
  function rectOf(node: Element): DOMRect {
    const hidden = hud.classList.contains('off');
    if (hidden) hud.classList.remove('off');
    const r = node.getBoundingClientRect();
    if (hidden) hud.classList.add('off');
    return r;
  }
  const replay = (node: Element, cls: string) => { node.classList.remove(cls); void (node as HTMLElement).offsetWidth; node.classList.add(cls); };
  let shown = NaN, from = 0, target = NaN, runT = 0, runDur = 0.5, hold = 0;
  const paintCoins = () => { if (Number.isFinite(shown)) coinsEl.textContent = shop.wallet.textContent = num(shown); };
  const walletNode = () => (shop.isOpen() ? shop.wallet.parentElement! : pursePair);
  /** "+n" / "-n" nổi cạnh ví đang hiện */
  function float(n: number) {
    const r = shop.isOpen() ? rectOf(walletNode()) : rectOf(purse);
    const e = el(fx, 'b', n > 0 ? 'delta' : 'delta minus');
    e.textContent = `${n > 0 ? '+' : '-'}${num(Math.abs(n))}`;
    e.style.left = `${r.right + 8}px`; e.style.top = `${r.top + r.height / 2}px`;
    const y = calm.matches ? ['-50%', '-50%', '-50%'] : [n > 0 ? '10%' : '-90%', '-50%', n > 0 ? '-85%' : '-15%'];
    e.animate([{ opacity: 0, translate: `0 ${y[0]}` }, { opacity: 1, translate: `0 ${y[1]}`, offset: 0.18 }, { opacity: 1, offset: 0.7 }, { opacity: 0, translate: `0 ${y[2]}` }], { duration: 1200, fill: 'both' }).onfinish = () => e.remove();
  }
  function runCoins(dt: number, coins: number) {
    if (coins !== target) {
      if (coins < target) float(coins - target);
      if (Number.isNaN(target) || calm.matches) { shown = target = coins; paintCoins(); }
      else { from = shown; target = coins; runT = -hold; runDur = Math.min(0.8, 0.4 + Math.log10(1 + Math.abs(coins - from)) * 0.14); }
      hold = 0;
    }
    if (shown === target) return;
    runT += Math.min(dt, 0.1);
    const k = Math.min(1, Math.max(0, runT / runDur)), v = k < 1 ? Math.round(from + (target - from) * (1 - (1 - k) ** 3)) : target;
    if (v !== shown) { shown = v; paintCoins(); }
  }
  /** nút vừa bấm: xu bay ra từ đó (sạp vẽ lại ngay sau khi bấm nên phải nhớ chỗ) */
  let pressed: { x: number; y: number } | null = null;
  ui.addEventListener('click', (e) => {
    const r = (e.target as Element).closest('button')?.getBoundingClientRect();
    if (r) pressed = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, true);
  function pay(n: number) {
    float(n);
    if (calm.matches) return;
    const wallet = walletNode(), r = rectOf(wallet.querySelector('.ic')!);
    const a = (shop.isOpen() && pressed) || { x: innerWidth / 2, y: innerHeight / 2 };
    const bx = r.left + r.width / 2, by = r.top + r.height / 2;
    const total = Math.min(14, Math.max(6, Math.round(4 + Math.log2(n + 1))));
    hold = 0.45; // số bắt đầu chạy khi đồng đầu tiên tới ví
    for (let i = 0; i < total; i++) {
      const coin = el(fx, 'span', 'fly', ICON.coin);
      // toé ra một chút rồi vòng cung vào ví
      const sx = a.x + (Math.random() - 0.5) * 60, sy = a.y + (Math.random() - 0.5) * 36;
      const cx = (sx + bx) / 2 + (Math.random() - 0.5) * 140, cy = Math.min(sy, by) - 40 - Math.random() * 110;
      const frames: Keyframe[] = [];
      for (let k = 0; k <= 10; k++) {
        const u = (k / 10) ** 1.5, v = 1 - u;
        frames.push({ transform: `translate(${v * v * sx + 2 * v * u * cx + u * u * bx}px, ${v * v * sy + 2 * v * u * cy + u * u * by}px) scale(${k ? 1.1 - 0.35 * u : 0.3})`, opacity: k ? 1 : 0 });
      }
      const anim = coin.animate(frames, { duration: 480 + Math.random() * 80, delay: i * 28, fill: 'both' });
      anim.onfinish = () => { coin.remove(); replay(wallet, 'hit'); };
    }
  }

  const open = { title: false, pause: false, map: false };
  /** HUD chỉ hiện khi không có màn nào che. */
  let phaseHud = false;
  function sync() {
    const covered = open.title || open.pause || open.map || shop.isOpen() || book.isOpen() || chart.isOpen() || ending.isOpen() || !card.classList.contains('off');
    hud.classList.toggle('off', covered || !phaseHud);
    ui.classList.toggle('menu', covered);
  }

  // ─── Cập nhật mỗi khung ───
  const last: Record<string, unknown> = {};
  const changed = (k: string, v: unknown) => { if (last[k] === v) return false; last[k] = v; return true; };
  let tens = 0, clock = 0;

  let bannerT = 0, seenIsle = false;
  /** Đồng hồ, việc, thuyền, tên đảo. */
  function world(dt: number, s: HudState, visible: boolean) {
    // bản main cũ chưa gửi các trường mốc 2 thì bỏ qua
    const env = s.env as Env | undefined, quests = (s.quests ?? []) as readonly Quest[];
    if (changed('hasEnv', !!env)) clockEl.classList.toggle('off', !env);
    if (env) {
      const m = Math.floor((((env.hour % 24) + 24) % 24) * 6); // bước 10 phút
      if (changed('minute', m)) {
        const h = m / 6, day = h >= 6 && h < 18, v = (((h - (day ? 6 : 18)) + 24) % 24) / 12;
        hourEl.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${m % 6}0`;
        orb.setAttribute('transform', `translate(${(40 - Math.cos(v * Math.PI) * 32).toFixed(1)} ${(38 - Math.sin(v * Math.PI) * 32).toFixed(1)})`);
        orb.classList.toggle('night', !day);
      }
      if (changed('wx', env.weather + isle)) {
        const [name, icon] = WEATHER[env.weather], snow = isle === 'frost' && (env.weather === 'rain' || env.weather === 'storm');
        wxEl.innerHTML = `${snow ? ICON.snow : icon ? ICON[icon] : ''}${snow ? (env.weather === 'storm' ? 'Bão tuyết' : 'Tuyết') : name}`;
      }
    }
    // ghép chuỗi mỗi khung sẽ sinh rác: so từng số
    let sig = quests.length;
    for (let i = 0; i < quests.length; i++) sig = sig * 1009 + quests[i].have * 7 + quests[i].goal + quests[i].reward * 131;
    if (changed('quests', sig)) {
      questsEl.innerHTML = quests.slice(0, 3).map((q) => `<li class="${q.have >= q.goal ? 'done' : ''}"><span></span><b>${q.have >= q.goal ? '✓' : `${num(q.have)}/${num(q.goal)}`}</b></li>`).join('');
      questsEl.querySelectorAll('span').forEach((e, i) => (e.textContent = questText(quests[i])));
    }
    const aboard = s.boatSpeed != null, landable = aboard && !!s.prompt?.startsWith('E · Lên');
    if (changed('aboard', aboard ? (landable ? 2 : 1) : 0)) {
      speedEl.classList.toggle('off', !aboard);
      hotkeys.innerHTML = `${aboard ? `<span>${kbd('W')}${kbd('S')} ga</span><span>${kbd('A')}${kbd('D')} lái</span>${landable ? `<span>${kbd('E')} lên bờ</span>` : ''}` : ''}<span>${kbd('B')} sổ</span><span>${kbd('M')} bản đồ</span>`;
    }
    if (aboard) {
      const v = Math.round(Math.abs(s.boatSpeed!) * 10);
      if (changed('speed', v)) speedNum.textContent = num(v / 10, 1);
    }
    if (!visible) return;
    if (s.isle && s.isle !== isle) {
      isle = s.isle;
      if (seenIsle) { banner.innerHTML = `<small>Cập bến</small><b>${ISLES[isle].name}</b>`; banner.classList.remove('off'); bannerT = 3.5; }
    }
    seenIsle = true;
    if (bannerT > 0 && (bannerT -= dt) <= 0) banner.classList.add('off');
  }

  /** lời nhắc rê chuột đang hiện, để chỉ gỡ đúng nó */
  let nagged = '';
  /** chữ lớn gọi sau cùng, để unshout chỉ gỡ đúng nó */
  let shouting: Words | null = null;
  return {
    update(dt, s) {
      if (changed('sail', s.phase === 'sail')) ui.classList.toggle('off', s.phase === 'sail');
      const show = s.phase === 'walk' || s.phase === 'charge' || s.phase === 'flight' || s.phase === 'wait' || s.phase === 'fight';
      if (show !== phaseHud) { phaseHud = show; sync(); }
      world(dt, s, show);
      runCoins(dt, s.coins); countUp(dt);
      // thẻ hướng dẫn vẫn hiện ở sạp và lúc khoe cá (các bước bán, giữ cá)
      tutor.update(s.tutor ?? null, (show && !open.pause) || s.phase === 'shop' || s.phase === 'caught');
      if (changed('tutoring', !!s.tutor)) ui.classList.toggle('tutoring', !!s.tutor);
      if (changed('bucket', s.bucket)) { bucketEl.textContent = `${s.bucket}/${shop.bucketMax}`; bucketEl.parentElement!.classList.toggle('full', s.bucket >= shop.bucketMax); }
      if (changed('rod', s.rod.id)) rodEl.textContent = s.rod.name;
      if (changed('bait', s.bait.id)) {
        bicon.innerHTML = ICON[s.bait.id]; bname.textContent = s.bait.name;
        for (const k of keyEls) k.classList.toggle('on', k.dataset.b === s.bait.id);
      }
      const left = s.bait.price === 0 ? -1 : s.baitLeft;
      if (changed('left', left)) { bleft.textContent = left < 0 ? '∞' : `×${left}`; bleft.classList.toggle('empty', left === 0); }
      if (changed('luck', s.luck > 0.05)) luckEl.classList.toggle('off', !(s.luck > 0.05));
      if (changed('prompt', s.bite ? BITE : s.prompt)) {
        promptEl.classList.toggle('off', !s.bite && !s.prompt);
        if (s.bite) promptEl.innerHTML = BITE;
        else if (s.prompt) {
          const m = /^(\S{1,5}) · (.+)$/.exec(s.prompt);
          promptEl.textContent = m ? '' : s.prompt;
          if (m) { el(promptEl, 'kbd', '').textContent = m[1]; el(promptEl, 'span', '').textContent = m[2]; }
        }
      }
      const charging = s.phase === 'charge';
      if (changed('charging', charging)) charge.classList.toggle('off', !charging);
      if (charging) {
        const c = Math.round(Math.min(1, Math.max(0, s.charge)) * 100);
        if (changed('charge', c)) cFill.setAttribute('stroke-dasharray', `${c} 100`);
        const d = Math.round(s.castDist);
        if (changed('cdist', d)) cDist.textContent = `${d} m`;
      }

      const f = s.phase === 'fight' ? s.fight : null;
      if (changed('fighting', !!f)) {
        fightEl.classList.toggle('off', !f); reticle.classList.toggle('off', !!f); tens = f ? f.tension : 0; want.hand = 'hold';
        // lúc đấu cá chỉ giữ lại đồng hồ
        hud.classList.toggle('busy', !!f);
        if (!f) { boss.classList.add('off'); ui.classList.remove('bossing'); last.boss = last.seg = undefined; }
      }
      if (!f) return;
      const step = Math.min(dt, 0.05);
      clock += step;
      tens += (Math.min(1, Math.max(0, f.tension)) - tens) * (1 - Math.exp(-step * 14));
      // ngưỡng đỏ theo tension thật, chỉ kim mới được làm mượt
      const danger = f.tension > RED;
      const shake = danger && !calm.matches ? Math.sin(clock * 61) * Math.max(0, tens - RED) * 9 : 0;
      const deg = Math.round((tens * 180 + shake) * 2) / 2;
      if (changed('deg', deg)) needle.setAttribute('transform', `rotate(${deg} 120 120)`);
      const zone = danger ? 2 : f.tension > 0.4 ? 1 : 0, why = danger ? '' : WHY[f.warn ? f.warn.action : f.action] ?? '';
      if (changed('zone', zone)) gauge.classList.toggle('danger', zone === 2);
      if (changed('state', why || zone)) { gState.textContent = why || ['NHẸ', 'VỪA TAY', 'VÙNG ĐỎ!'][zone]; gState.classList.toggle('why', !!why); }
      const dm = Math.round(f.dist * 10);
      if (changed('dist', dm)) gDist.textContent = `${num(dm / 10, 1)} m`;
      const st = Math.round(Math.min(1, Math.max(0, f.stamina)) * 66);
      if (changed('stam', st)) { stamRect.setAttribute('width', String(st)); stamSvg.setAttribute('aria-valuetext', `Sức cá ${Math.round((st / 66) * 100)}%`); }
      if (changed('species', f.fish?.species)) for (const p of fishPaths) p.setAttribute('d', FISH_SHAPE[f.fish?.species ?? 'snapper']);
      const thrash = (f.warn ? f.warn.action : f.action) === 'thrash';
      if (changed('thrash', thrash)) bandEl.classList.toggle('off', !thrash);
      if (changed('boss', f.phases > 1 ? f.fish.species : '')) {
        const on = f.phases > 1, lg = on ? legendOf(f.fish.species as LegendId) : null;
        boss.classList.toggle('off', !on); ui.classList.toggle('bossing', on);
        if (on) {
          bossName.textContent = SPECIES[f.fish.species]?.name ?? '';
          boss.style.setProperty('--tint', hex(lg?.legend.tint ?? 0xee5b3a));
          segs.innerHTML = '<i><em></em></i>'.repeat(f.phases);
        }
        last.seg = undefined;
      }
      if (f.phases > 1) {
        const fill = Math.round(Math.min(1, Math.max(0, f.stamina)) * 200);
        if (changed('seg', f.phase * 1000 + fill)) {
          const list = segs.children;
          for (let i = 0; i < list.length; i++) {
            (list[i].firstElementChild as HTMLElement).style.width = `${i < f.phase ? 0 : i > f.phase ? 100 : fill / 2}%`;
            list[i].classList.toggle('now', i === f.phase);
          }
          segs.setAttribute('aria-label', `Hiệp ${f.phase + 1} trên ${f.phases}`);
        }
      }
      let broken = 0;
      while (broken < BREAK.length && f.wear > BREAK[broken]) broken++;
      if (changed('broken', broken)) for (let i = 0; i < strands.length; i++) strands[i].classList.toggle('broken', i < broken);
      const fraying = f.wear > 0.6;
      if (changed('fraying', fraying)) frayEl.classList.toggle('off', !fraying);
      hands.set(fightHands(f, want.hand, want), f.warn?.k ?? 1);
      const slack = f.slack > 0.2;
      if (changed('slack', slack)) slackEl.classList.toggle('off', !slack);
    },
    showTitle(on, hasSave) { open.title = on; title.classList.toggle('off', !on); playBtn.textContent = hasSave ? 'Tiếp tục' : 'Ra khơi'; sync(); if (on) playBtn.focus({ preventScroll: true }); },
    showPause(on, s) {
      open.pause = on; settings = { ...s }; paintSettings(); askReset(false); showHelp(false); pause.classList.toggle('off', !on); sync();
      if (on) pause.querySelector<HTMLElement>('[data-a=resume]')!.focus({ preventScroll: true });
    },
    showMap(s) { open.map = !!s; if (s) { map.querySelector('h2')!.textContent = ISLES[isle].name; isleBar(s); } map.classList.toggle('off', !s); sync(); },
    showBook(save) { if (save) isle = save.isle ?? isle; book.show(save); sync(); },
    showChart(save) { chart.show(save); sync(); },
    showShop(save) { shop.show(save); paintCoins(); sync(); },
    showEnding(save) { ending.show(save); sync(); },
    showCatch,
    toast(text, tone = 'info') {
      const t = el(toasts, 'div', `toast ${tone}`);
      put(t, text);
      while (toasts.childElementCount > 3) toasts.firstElementChild!.remove();
      setTimeout(() => t.remove(), 2800);
    },
    hint(text) { if (changed('hint', text)) { hintEl.classList.toggle('off', !text); put(hintEl, text); } },
    bucketAt() {
      const r = rectOf(bucketIcon);
      return { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight };
    },
    stowed() { replay(bucketPair, 'hit'); },
    nag(what) {
      if (what) { hands.flash(what === 'left' || what === 'right'); nagged = DRAG[what]; this.hint(nagged); return; }
      hands.calm(); if (last.hint === nagged) this.hint(null);
    },
    pay,
    shout(text, tone = 'good') {
      shoutEl.className = 'shout';
      void shoutEl.offsetWidth;
      put(shoutEl, text); shouting = text;
      // lời hai cách nói thì tách chữ trong từng bản
      if (tone === 'bad') for (const e of typeof text === 'string' ? [shoutEl] : shoutEl.children) e.replaceChildren(...Array.from(e.textContent!, (ch, i) => { const c = document.createElement('i'); c.textContent = ch; c.style.setProperty('--i', String(i)); return c; }));
      shoutEl.className = `shout go ${tone}`;
    },
    unshout(text) { if (shouting === text) { shoutEl.textContent = ''; shoutEl.className = 'shout'; shouting = null; } },
  };
}
