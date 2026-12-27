// Giao diện DOM và các vật 3D đi kèm. Chỉ ghi DOM khi giá trị đổi, chuyển động bằng transform và opacity.
import '@hub/core/ui/fonts.ts';
import '@hub/core/ui/base.css';
import './style.css';
import { loadProfile, saveProfile } from '@hub/core/profile.ts';
import { el, text } from '@hub/core/ui/dom.ts';
import { clamp } from '@hub/core/math.ts';
import { TOOLS, itemIndex } from '../../../shared/data.ts';
import { CREW, HUMANS, type HudState, type Prefs, type Quality, type Tag, type UIApi, type UICallbacks } from '../contracts.ts';
import { dot, makeBtn } from './dom.ts';
import { createMenu } from './menu.ts';
import type { Spots } from './overlay.ts';
import { createPanels } from './panels.ts';
import { createScene3D, type Box, type Draw } from './scene3d.ts';

const KEY = 'homebound.prefs';
function loadPrefs(): Prefs {
  const p: Prefs = { name: '', crew: 0, quality: 'high', master: 0.8, music: 0.6, sfx: 1, sens: 1, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches };
  try { Object.assign(p, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* hỏng thì dùng mặc định */ }
  p.name = loadProfile().name;
  p.crew = clamp(Math.floor(+p.crew) || 0, 0, HUMANS - 1);
  return p;
}

export function createUI(root: HTMLElement, cb: UICallbacks): UIApi {
  const prefs = loadPrefs(), s3 = createScene3D();
  let scr: 'menu' | 'loading' | 'cine' | 'game' | 'end' = 'menu', paused = false, settings = false, opened: 'bag' | 'bench' | null = null, me = 0, code = '', time = 0;
  root.classList.add('hb');

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* hết chỗ */ }
    saveProfile({ ...loadProfile(), name: prefs.name });
    cb.prefs(prefs);
  };
  const btn = makeBtn(cb);

  // ── màn tải ──
  const bar = el('i'), pct = el('b', '', '0%');
  const loading = el('section', 'hb-load', el('div', 'hb-loadfoot', el('div', 'hb-bar', bar), pct));

  // ── tạm dừng, cài đặt ──
  const pauseCard = el('div', 'hb-card', el('h2', '', 'Tạm dừng'), btn('hb-main', 'Tiếp tục', cb.resume),
    btn('hb-plain', 'Cài đặt', () => openSettings(true)), btn('hb-plain', 'Rời phòng', cb.leave, 'uiBack'));
  const slider = (label: string, k: 'master' | 'music' | 'sfx' | 'sens', min: number, max: number) => {
    const i = el('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = '0.05'; i.value = String(prefs[k]);
    i.addEventListener('input', () => { prefs[k] = +i.value; save(); });
    return el('label', 'hb-field', el('span', '', label), i);
  };
  const setBody = () => {
  const quals = (['low', 'medium', 'high'] as Quality[]).map((q, i) => [q, btn('hb-seg', ['Thấp', 'Vừa', 'Cao'][i], () => { prefs.quality = q; marks(); save(); })] as const);
  const marks = () => quals.forEach(([q, b]) => b.setAttribute('aria-pressed', String(q === prefs.quality)));
  marks();
  const shake = el('input'); shake.type = 'checkbox'; shake.checked = prefs.shake;
  shake.addEventListener('change', () => { prefs.shake = shake.checked; save(); });
  return el('div', 'hb-settings',
    el('div', 'hb-field', el('span', '', 'Chất lượng'), el('div', 'hb-segs', ...quals.map((q) => q[1]))),
    slider('Âm lượng chung', 'master', 0, 1), slider('Nhạc', 'music', 0, 1), slider('Tiếng động', 'sfx', 0, 1), slider('Độ nhạy chuột', 'sens', 0.3, 2.5),
    el('label', 'hb-field', el('span', '', 'Rung màn hình'), shake));
  };
  const setCard = el('div', 'hb-card', el('h2', '', 'Cài đặt'), setBody(), btn('hb-main', 'Xong', () => openSettings(false), 'uiBack'));
  const modal = el('section', 'hb-modal', pauseCard, setCard);
  const menu = createMenu(prefs, cb, btn, save, setBody());
  const panels = createPanels(cb, btn, s3, () => closePanel());

  // ── trong trận ──
  const roomCode = btn('hb-roomcode', '', () => {
    const link = `${location.origin}/homebound/?room=${code}`;
    navigator.clipboard?.writeText(link).then(() => toast('Đã chép link phòng', 'good'), () => toast(link));
  });
  const people = el('ul'), room = el('div', 'hb-room', roomCode, people);
  const goal = el('div', 'hb-goal');
  const dist = el('div', 'hb-dist'), prompt = el('span'), ticks = Array.from({ length: 24 }, (_, i) => { const t = el('i'); t.style.transform = `rotate(${i * 15}deg) translateY(-25px)`; return t; });
  const use = el('div', 'hb-use', el('div', 'hb-key', 'E', ...ticks), prompt);
  const cross = el('div', 'hb-cross'), mark = el('div', 'hb-mark', el('i'), el('i'), el('i'), el('i'));
  const count = el('b'), downText = el('p'), down = el('div', 'hb-down', el('div', '', count, downText));
  const hurtArc = el('div', 'hb-hurt', el('i'));
  const dayNum = el('div', 'hb-day'), stormSec = el('div', 'hb-storm'), countNum = el('b'), countLabel = el('p'), countBox = el('div', 'hb-count', countNum, countLabel);
  const tools = TOOLS.map((id, i) => {
    const n = el('b'), b = btn('hb-slot', '', () => cb.item(i));
    b.append(el('kbd', '', String(i + 1)), n); b.dataset.id = id; b.tabIndex = -1;
    return { b, n, k: itemIndex(id) };
  });
  const tray = el('div', 'hb-tray', ...tools.map((t) => t.b)), gained = el('div', 'hb-gained');
  // phim và màn kết
  const skip = el('p', '', 'Enter để bỏ qua'), cine = el('section', 'hb-cine', el('i'), el('i'), skip);
  const endStats = el('dl'), endTitle = el('h2'), medalWin = el('div', 'hb-window');
  const stay = btn('hb-main', 'Ở lại Rêu', () => { api.screen('game'); cb.resume(); });
  const endBox = el('section', 'hb-end', el('div', 'hb-frame', endTitle, medalWin, endStats, el('p', '', 'Chương sau: Cát Đỏ và Băng Câm, đang làm'), el('footer', '', stay, btn('hb-plain', 'Về buồng lái', cb.leave, 'uiBack'))));
  const veil = el('div', 'hb-veil');
  const tagBox = el('div', 'hb-tags'), toasts = el('div', 'hb-toasts'), banner = el('div', 'hb-banner', el('h2'), el('p'));
  const lost = el('div', 'hb-lost', 'Mất kết nối, đang nối lại');
  const hud = el('section', 'hb-hud', tagBox, down, hurtArc, cross, mark, room, goal, dist, use, tray, gained, dayNum, stormSec, countBox, banner);
  root.append(hud, panels.bag, panels.bench, cine, endBox, loading, menu.root, veil, modal, toasts, lost);

  // cỡ các ô 3D theo cửa sổ, đặt luôn vào CSS để chữ bám theo
  const boxes: Record<'pack' | 'compass' | 'rope' | 'big', Box> = { pack: { x: 0, y: 0, w: 0, h: 0 }, compass: { x: 0, y: 0, w: 0, h: 0 }, rope: { x: 0, y: 0, w: 0, h: 0 }, big: { x: 0, y: 0, w: 0, h: 0 } };
  const spots: Spots = { tray: { x: 0, y: 0, w: 0 }, dial: { x: 0, y: 0, r: 0 }, ball: { x: 0, y: 0, r: 0 }, raid: { x: 0, y: 0 }, boss: { x: 0, y: 0, w: 0 }, pack: { x: 0, y: 0 } };
  let panelBox: Box | null = null, medalBox: Box | null = null, frameBox: Box | null = null;
  const measure = () => {
    if (opened) frameBox = rect(opened === 'bag' ? panels.bag : panels.bench); else frameBox = null;
    if (scr === 'end') medalBox = rect(medalWin);
  };
  let W = 0, H = 0;
  const rect = (e: HTMLElement): Box => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  const layout = () => {
    W = innerWidth; H = innerHeight;
    const p = Math.round(clamp(H * 0.27, 180, 320)), c = Math.round(p * 0.42), rw = Math.round(clamp(W * 0.3, 320, 520)), big = Math.round(H * 0.56);
    Object.assign(boxes.pack, { x: 4, y: H - p - 4, w: p, h: p });
    Object.assign(boxes.compass, { x: p + 4, y: H - c - 30, w: c, h: c });
    const tw = Math.round(clamp(W * 0.27, 300, 460)), r = Math.round(clamp(H * 0.075, 52, 80));
    Object.assign(spots.tray, { x: W / 2, y: H - tw * 0.13, w: tw });
    Object.assign(spots.dial, { x: W - r * 1.4 - 8, y: r * 1.4 + 8, r });
    Object.assign(spots.ball, { x: W - r * 3.7 - 8, y: r * 1.3 + 8, r: r * 0.72 });
    Object.assign(spots.raid, { x: W / 2, y: 92 });
    Object.assign(spots.boss, { x: W / 2, y: 150, w: Math.min(640, W * 0.45) });
    Object.assign(spots.pack, { x: p / 2, y: H - p / 2 });
    Object.assign(boxes.rope, { x: (W - rw) / 2, y: H - tw * 0.34 - rw * 0.3, w: rw, h: rw * 0.3 });
    s3.resize(W, H);
    Object.assign(boxes.big, { x: (W - big) / 2, y: (H - big) / 2 - H * 0.05, w: big, h: big });
    root.style.setProperty('--pack', `${p}px`); root.style.setProperty('--compass', `${c}px`); root.style.setProperty('--tray', `${tw}px`); root.style.setProperty('--dial', `${r}px`);
    panelBox = panels.layout();
    measure();
  };
  addEventListener('resize', layout); layout();
  // khung đổi cỡ (điền số liệu, font về) hoặc vừa hết hiệu ứng thì đo lại, không thì nền 3D lệch khỏi khung
  const remeasure = () => { if (opened) panelBox = panels.layout(); measure(); };
  const watch = new ResizeObserver(remeasure);
  for (const e of [panels.bag, panels.bench, endBox.firstElementChild!]) watch.observe(e);
  root.addEventListener('animationend', remeasure);
  void document.fonts.ready.then(remeasure);

  const gauges = { clock: 0, storm: 0, raid: 0, boss: -1, shield: -1, tools: [] as readonly number[] };
  const over = { spots, gauges, hud: false };
  const draw: Draw = { cover: false, pack: null, compass: null, rope: null, goalDir: 0, strain: 0, inCamp: false, mouse: 0, over: null, bag: null, bench: null, medal: null };
  addEventListener('mousemove', (e) => { draw.mouse += e.movementX; });
  const last = { hp: -1, o2: -1, en: -1, goal: '', dist: -1, prompt: '', hold: -1, aim: false, down: -1, rope: false, day: -1, sec: -2, count: -2, tools: '' };
  let goalTimer = 0, markTimer = 0, hurtTimer = 0, bannerTimer = 0;

  const sync = () => {
    menu.show(scr === 'menu');
    loading.hidden = scr !== 'loading'; hud.hidden = scr !== 'game'; cine.hidden = scr !== 'cine'; endBox.hidden = scr !== 'end';
    modal.hidden = !paused && !settings; pauseCard.hidden = settings || !paused; setCard.hidden = !settings;
    hud.classList.toggle('paused', !modal.hidden);
  };
  function openSettings(on: boolean) { settings = on; sync(); if (!modal.hidden) (on ? setCard : pauseCard).querySelector('button')!.focus({ preventScroll: true }); }
  function setPanel(p: 'bag' | 'bench' | null) { if (p === opened) return; opened = p; panelBox = panels.show(p); measure(); }
  /** tự đóng thì trả lại chuột cho trận */
  function closePanel() { setPanel(null); cb.resume(); }
  sync(); panels.show(null);
  // Controls đã nhận phím này (vừa mở ba lô) thì thôi; ngược lại đóng và đánh dấu để Controls bỏ qua
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.repeat) return;
    if (scr === 'cine' && e.code === 'Enter') { e.preventDefault(); cb.skip(); }
    else if (opened && (e.code === 'Escape' || e.code === 'KeyB' || e.code === 'Tab')) {
      // Tab trong bảng vẫn để chuyển nút; chỉ đóng bằng B hoặc Esc
      if (e.code === 'Tab') return;
      e.preventDefault(); cb.sound('uiBack'); closePanel();
    }
  });
  // nghe keyup: keydown của Esc đã thuộc về Controls, nó đang bỏ qua vì ta đang bận
  let escHeld = false;
  // capture: ghi trước khi Controls mở tạm dừng, không thì chính cú Esc đó vừa mở vừa đóng
  addEventListener('keydown', (e) => { if (e.code === 'Escape') escHeld = paused || settings; }, true);
  addEventListener('keyup', (e) => {
    if (e.code !== 'Escape' || !escHeld) return;
    escHeld = false;
    if (settings) openSettings(false); else if (paused) cb.resume();
  });

  function toast(t: string, kind?: 'good' | 'bad') {
    if (scr === 'cine') return;
    const n = el('div', `hb-toast ${kind ?? ''}`, t);
    toasts.append(n);
    while (toasts.children.length > 3) toasts.firstChild!.remove();
    setTimeout(() => n.remove(), 3200);
  }
  const flash = (e: HTMLElement) => { e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };

  interface TagEl { box: HTMLElement; name: HTMLElement; arrow: HTMLElement; x: number; y: number; key: string }
  const tagPool: TagEl[] = [];
  function tagAt(i: number): TagEl {
    if (!tagPool[i]) {
      const n = el('span'), arrow = el('i'), box = el('div', 'hb-tag', arrow, n);
      tagBox.append(box);
      tagPool[i] = { box, name: n, arrow, x: NaN, y: NaN, key: '' };
    }
    return tagPool[i];
  }

  /** nhãn (giữa đáy ở x,y; rộng 2·half, cao từ y-up tới y+down) rơi vào vùng HUD thì đẩy ra mép gần nhất của vùng đó */
  function avoid(x: number, y: number, half: number, up: number, down: number): [number, number] {
    const zones: Box[] = [];
    const { pack: a, compass: c } = boxes, { tray, dial, ball } = spots;
    zones.push({ x: 0, y: Math.min(a.y, c.y), w: c.x + c.w, h: H });
    if (!hud.classList.contains('aboard')) {
      zones.push({ x: tray.x - tray.w / 2, y: H - tray.w * 0.26 - 8, w: tray.w, h: H });
      zones.push({ x: ball.x - dial.r, y: 0, w: W, h: dial.r * 2.2 + 36 });
    }
    if (frameBox) zones.push(frameBox);
    const fits = (px: number, py: number) => px - half >= 0 && px + half <= W && py - up >= 0 && py + down <= H;
    const hit = (px: number, py: number, z: Box) => px + half > z.x && px - half < z.x + z.w && py + down > z.y && py - up < z.y + z.h;
    if (!zones.some((z) => hit(x, y, z))) return [x, y];
    // xét mọi giao điểm mép của các vùng, lấy chỗ trống gần nhất: đẩy khỏi vùng này không được rơi vào vùng bên cạnh
    const xs = [x, ...zones.flatMap((z) => [z.x - half - 6, z.x + z.w + half + 6])], ys = [y, ...zones.flatMap((z) => [z.y - down - 6, z.y + z.h + up + 6])];
    let best = Infinity, out: [number, number] = [x, y];
    for (const px of xs) for (const py of ys) {
      const d = Math.hypot(px - x, py - y);
      if (d < best && fits(px, py) && !zones.some((z) => hit(px, py, z))) { best = d; out = [px, py]; }
    }
    return out;
  }

  let gain = 0, gainTimer = 0;
  const api: UIApi = {
    prefs,
    get busy() { return scr !== 'game' || paused || settings || opened !== null; },
    screen(s) {
      if (s === scr) return;
      scr = s; paused = settings = false;
      setPanel(null); sync();
      if (s === 'cine' || s === 'end') { toasts.replaceChildren(); clearTimeout(bannerTimer); banner.classList.remove('on'); }
      if (s === 'end') { measure(); stay.focus({ preventScroll: true }); }
    },
    loading(k) { const v = clamp(k, 0, 1); bar.style.transform = `scaleX(${v})`; text(pct, `${Math.round(v * 100)}%`); s3.levels(v * 100, v * 100, v * 100); last.hp = -1; },
    joining: menu.joining, saves: menu.saves, hot: menu.hot, at: menu.at,
    room(r, id) {
      me = id; code = r?.code ?? ''; room.hidden = !r;
      if (!r) return;
      text(roomCode, r.code); roomCode.title = 'Bấm để chép link mời';
      people.replaceChildren(...r.players.map((p) => el('li', p.away ? 'away' : '', dot(CREW[p.skin % CREW.length].color), p.id === me ? `${p.name} (bạn)` : p.name)));
    },
    hud(h: HudState) {
      const hp = Math.round(h.hp), o2 = Math.round(h.o2), en = Math.round(h.en);
      // lúc tải, ba ống là thanh tiến độ
      if (scr !== 'loading' && (hp !== last.hp || o2 !== last.o2 || en !== last.en)) { s3.levels(last.hp = hp, last.o2 = o2, last.en = en); }
      draw.inCamp = h.air; draw.goalDir = h.goalDir; draw.strain = Math.max(0, h.strain);
      if (h.goal !== last.goal) {
        text(goal, last.goal = h.goal); goal.hidden = !h.goal; goal.classList.remove('small');
        clearTimeout(goalTimer); goalTimer = window.setTimeout(() => goal.classList.add('small'), 4000);
      }
      const m = Math.round(h.goalDist);
      if (m !== last.dist) { last.dist = m; text(dist, `${m} m`); dist.hidden = m <= 0; }
      const p = h.prompt ?? '';
      if (p !== last.prompt) { text(prompt, last.prompt = p); }
      const hold = Math.round(clamp(h.hold, 0, 1) * ticks.length);
      if (hold !== last.hold) { last.hold = hold; ticks.forEach((t, i) => { t.style.opacity = i < hold ? '1' : '0'; }); }
      use.classList.toggle('on', !!p || hold > 0);
      if (h.aiming !== last.aim) cross.classList.toggle('aim', last.aim = h.aiming);
      const sec = h.down > 0 ? Math.ceil(h.down) : 0;
      if (sec !== last.down) {
        last.down = sec; down.classList.toggle('on', sec > 0); hud.classList.toggle('downed', sec > 0); text(count, String(sec));
        if (sec) text(downText, tagBox.querySelector('.hb-tag:not([hidden])') ? 'Chờ bạn tới kéo dậy' : 'Sắp tỉnh ở trại');
      }
      panels.pack(h.pack);
      hud.classList.toggle('aboard', h.clock < 0);
      gauges.clock = h.clock; gauges.raid = h.raid; gauges.boss = h.boss; gauges.shield = h.shield; gauges.tools = h.pack;
      gauges.storm = h.storm === 0 ? 1 : h.storm > 0 ? clamp(1 - h.storm / 60, 0.15, 0.85) : 0;
      if (h.day !== last.day) { last.day = h.day; text(dayNum, String(h.day)); dayNum.setAttribute('aria-label', `Ngày ${h.day}`); }
      const left = h.storm === 0 ? Math.ceil(h.stormLeft) : h.storm > 0 && h.storm < 60 ? Math.ceil(h.storm) : -1;
      if (left !== last.sec) { last.sec = left; stormSec.hidden = left < 0; text(stormSec, `${left}s`); }
      const cnt = h.count >= 0 ? Math.ceil(h.count) : -1;
      if (cnt !== last.count) { last.count = cnt; countBox.hidden = cnt < 0; text(countNum, String(cnt)); text(countLabel, h.countText); }
      // đang đánh Mẹ Gai thì số đếm thu nhỏ dưới thanh máu, giữ vậy tới hết lượt đếm
      countBox.classList.toggle('low', cnt >= 0 && (h.boss >= 0 || countBox.classList.contains('low')));
      const sig = tools.map((t) => h.pack[t.k] ?? 0).join();
      if (sig !== last.tools) { last.tools = sig; for (const t of tools) { const n = h.pack[t.k] ?? 0; text(t.n, n ? String(n) : ''); t.b.classList.toggle('none', !n); t.b.setAttribute('aria-label', `Dùng món ${n}`); } }
      const carrying = h.strain >= 0;
      if (carrying !== last.rope) hud.classList.toggle('carry', last.rope = carrying);
    },
    tags(list: readonly Tag[]) {
      for (let i = 0; i < Math.max(list.length, tagPool.length); i++) {
        const t = list[i], n = tagAt(i);
        if (!t) { if (!n.box.hidden) n.box.hidden = true; continue; }
        n.box.hidden = false;
        const off = t.x < 0 || t.x > W || t.y < 0 || t.y > H;
        // bán trục ngang ước theo số chữ, khỏi đo DOM
        const rx = t.name.length * 3.6 + (t.down ? 54 : 24);
        const [x, y] = avoid(clamp(t.x, 120, W - 120), clamp(t.y, 90, H - 90), rx + (off ? 16 : 0), 26 + (off ? 16 : 0), off ? 14 : 0).map(Math.round);
        const angle = off ? Math.round(Math.atan2(t.y - (y - 13), t.x - x) * 20) / 20 : 0;
        const key = `${t.name}|${t.color}|${+t.down}${+t.seen}${+off}|${angle}`;
        if (key !== n.key) {
          n.key = key; text(n.name, t.down ? `${t.name} đang gục` : t.name);
          n.box.style.setProperty('--c', t.color);
          n.box.className = `hb-tag${t.down ? ' downed' : ''}${!t.seen && !off ? ' hidden-mate' : ''}${off ? ' off' : ''}`;
          // mũi tên nằm ngoài nhãn
          n.arrow.style.transform = `translate(${Math.round(Math.cos(angle) * rx)}px, ${Math.round(Math.sin(angle) * 24)}px) rotate(${angle}rad)`;
        }
        if (x !== n.x || y !== n.y) { n.x = x; n.y = y; n.box.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
      }
    },
    hitmarker(kill) { mark.classList.toggle('kill', kill); flash(mark); clearTimeout(markTimer); markTimer = window.setTimeout(() => mark.classList.remove('on'), kill ? 450 : 200); },
    hurt(dir) { hurtArc.style.transform = `rotate(${dir}rad)`; flash(hurtArc); clearTimeout(hurtTimer); hurtTimer = window.setTimeout(() => hurtArc.classList.remove('on'), 900); },
    toast,
    banner(title, sub) {
      if (scr === 'cine') return;
      text(banner.children[0], title); text(banner.children[1], sub); flash(banner);
      clearTimeout(bannerTimer); bannerTimer = window.setTimeout(() => banner.classList.remove('on'), 4500);
    },
    pause(on) { if (on) setPanel(null); paused = on; if (!on) settings = false; sync(); if (on) pauseCard.querySelector('button')!.focus({ preventScroll: true }); },
    connected(up) { lost.classList.toggle('on', !up); },
    pick: menu.pick,
    panel: setPanel,
    camp: panels.camp,
    got(k, n) {
      s3.got(k, n);
      // cộng dồn khi nhận nhiều liên tiếp
      gain = gained.classList.contains('on') ? gain + n : n;
      text(gained, `+${gain}`); flash(gained); clearTimeout(gainTimer); gainTimer = window.setTimeout(() => gained.classList.remove('on'), 1400);
    },
    fade(k) { const v = String(Math.round(clamp(k, 0, 1) * 50) / 50); if (veil.style.opacity !== v) veil.style.opacity = v; },
    end(st, day) {
      text(endTitle, `Rời Rêu sau ${day} ngày`);
      const rows: [string, string][] = [['Thời gian', `${Math.round(st.sec / 60)} phút`], ['Quái đã hạ', String(st.kills)], ['Đã đào', String(st.mined)], ['Đồ nặng đã khiêng', String(st.carried)], ['Lần gục', String(st.downs)]];
      endStats.replaceChildren(...rows.flatMap(([a, b]) => [el('dt', '', a), el('dd', '', b)]));
      api.screen('end');
    },
    render(r, dt) {
      time += dt;
      const play = scr === 'game' && !paused && !settings;
      draw.pack = play ? boxes.pack : scr === 'loading' ? boxes.big : null;
      draw.compass = play && last.dist > 0 ? boxes.compass : null;
      draw.rope = play && last.rope && !last.down ? boxes.rope : null;
      draw.cover = scr === 'loading';
      over.hud = play; draw.over = play ? over : null;
      draw.bag = play && opened === 'bag' ? panelBox : null;
      draw.bench = play && opened === 'bench' ? panelBox : null;
      draw.medal = scr === 'end' ? medalBox : null;
      if (draw.medal) s3.medal.set(time, matchMedia('(prefers-reduced-motion: reduce)').matches);
      panels.frame(time);
      s3.render(r, dt, draw);
      draw.mouse = 0;
    },
  };
  return api;
}
