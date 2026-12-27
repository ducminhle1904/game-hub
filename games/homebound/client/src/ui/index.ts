// Giao diện DOM và các vật 3D đi kèm. Chỉ ghi DOM khi giá trị đổi, chuyển động bằng transform và opacity.
import '@hub/core/ui/fonts.ts';
import '@hub/core/ui/base.css';
import './style.css';
import { loadProfile, saveProfile } from '@hub/core/profile.ts';
import { button, el, text } from '@hub/core/ui/dom.ts';
import { clamp } from '@hub/core/math.ts';
import { CREW, type HudState, type Prefs, type Quality, type Tag, type UIApi, type UICallbacks } from '../contracts.ts';
import { createScene3D, type Box, type Draw } from './scene3d.ts';

const KEY = 'homebound.prefs';
function loadPrefs(): Prefs {
  const p: Prefs = { name: '', crew: 0, quality: 'high', master: 0.8, music: 0.6, sfx: 1, sens: 1, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches };
  try { Object.assign(p, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* hỏng thì dùng mặc định */ }
  p.name = loadProfile().name;
  p.crew = clamp(Math.floor(+p.crew) || 0, 0, CREW.length - 1);
  return p;
}
const dot = (color: string) => { const d = el('i', 'hb-dot'); d.style.background = color; return d; };

export function createUI(root: HTMLElement, cb: UICallbacks): UIApi {
  const prefs = loadPrefs(), s3 = createScene3D();
  let scr: 'menu' | 'loading' | 'game' = 'menu', paused = false, settings = false, finished = false, me = 0, code = '';
  root.classList.add('hb');

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* hết chỗ */ }
    saveProfile({ ...loadProfile(), name: prefs.name });
    cb.prefs(prefs);
  };
  const btn = (cls: string, label: string, on: () => void, sound: 'uiClick' | 'uiBack' = 'uiClick') => {
    const b = button(cls, () => { cb.sound(sound); on(); }, label);
    b.addEventListener('pointerenter', () => cb.sound('uiHover'));
    return b;
  };

  // ── menu ──
  const name = el('input', 'hb-input');
  name.maxLength = 16; name.placeholder = 'Tên của bạn'; name.value = prefs.name; name.setAttribute('aria-label', 'Tên người chơi');
  name.addEventListener('change', () => { prefs.name = name.value.trim(); save(); });
  // phi hành gia đứng trong cảnh; dòng này chỉ đổi qua lại và gọi tên
  const who = el('b'), whoDot = dot('');
  const showCrew = () => { const c = CREW[prefs.crew]; text(who, c.name); whoDot.style.background = c.color; };
  const pickCrew = (i: number) => { prefs.crew = ((Math.floor(i) % CREW.length) + CREW.length) % CREW.length; showCrew(); save(); };
  const arrow = (label: string, glyph: string, step: number) => { const b = btn('hb-plain hb-arrow', glyph, () => pickCrew(prefs.crew + step)); b.setAttribute('aria-label', label); return b; };
  const crew = el('div', 'hb-crewrow', arrow('Nhân vật trước', '‹', -1), el('div', '', whoDot, who), arrow('Nhân vật sau', '›', 1));
  showCrew();
  const codeIn = el('input', 'hb-input hb-code');
  codeIn.maxLength = 4; codeIn.placeholder = 'Mã phòng'; codeIn.setAttribute('aria-label', 'Mã phòng 4 chữ');
  const joinNow = () => { if (codeIn.value.length === 4) { cb.sound('uiClick'); cb.join(codeIn.value); } };
  const join = btn('hb-plain', 'Vào phòng', () => { if (codeIn.value.length === 4) cb.join(codeIn.value); else codeIn.focus(); });
  codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinNow(); });
  const solo = btn('hb-main', 'Chơi một mình', cb.solo), create = btn('hb-alt', 'Tạo phòng', cb.create);
  const menu = el('section', 'hb-menu', el('div', 'hb-card',
    el('h1', '', 'Đường Về'), name, crew, solo, create, el('div', 'hb-row', codeIn, join),
    btn('hb-plain', 'Cài đặt', () => openSettings(true))));

  // ── màn tải ──
  const bar = el('i'), pct = el('b', '', '0%');
  const loading = el('section', 'hb-load', el('div', 'hb-loadfoot', el('div', 'hb-bar', bar), pct));

  // ── tạm dừng, cài đặt ──
  const again = btn('hb-alt', 'Chơi lại từ đầu', () => { cb.again(); cb.resume(); });
  const pauseCard = el('div', 'hb-card', el('h2', '', 'Tạm dừng'), btn('hb-main', 'Tiếp tục', cb.resume), again,
    btn('hb-plain', 'Cài đặt', () => openSettings(true)), btn('hb-plain', 'Rời phòng', cb.leave, 'uiBack'));
  const slider = (label: string, k: 'master' | 'music' | 'sfx' | 'sens', min: number, max: number) => {
    const i = el('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = '0.05'; i.value = String(prefs[k]);
    i.addEventListener('input', () => { prefs[k] = +i.value; save(); });
    return el('label', 'hb-field', el('span', '', label), i);
  };
  const quals = (['low', 'medium', 'high'] as Quality[]).map((q, i) => [q, btn('hb-seg', ['Thấp', 'Vừa', 'Cao'][i], () => { prefs.quality = q; marks(); save(); })] as const);
  const marks = () => quals.forEach(([q, b]) => b.setAttribute('aria-pressed', String(q === prefs.quality)));
  marks();
  const shake = el('input'); shake.type = 'checkbox'; shake.checked = prefs.shake;
  shake.addEventListener('change', () => { prefs.shake = shake.checked; save(); });
  const setCard = el('div', 'hb-card', el('h2', '', 'Cài đặt'),
    el('div', 'hb-field', el('span', '', 'Chất lượng'), el('div', 'hb-segs', ...quals.map((q) => q[1]))),
    slider('Âm lượng chung', 'master', 0, 1), slider('Nhạc', 'music', 0, 1), slider('Tiếng động', 'sfx', 0, 1), slider('Độ nhạy chuột', 'sens', 0.3, 2.5),
    el('label', 'hb-field', el('span', '', 'Rung màn hình'), shake), btn('hb-main', 'Xong', () => openSettings(false), 'uiBack'));
  const modal = el('section', 'hb-modal', pauseCard, setCard);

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
  const tagBox = el('div', 'hb-tags'), toasts = el('div', 'hb-toasts'), banner = el('div', 'hb-banner', el('h2'), el('p'));
  const lost = el('div', 'hb-lost', 'Mất kết nối, đang nối lại');
  const hud = el('section', 'hb-hud', tagBox, down, hurtArc, cross, mark, room, goal, dist, use, banner);
  root.append(hud, loading, menu, modal, toasts, lost);

  // cỡ các ô 3D theo cửa sổ, đặt luôn vào CSS để chữ bám theo
  const boxes: Record<'pack' | 'compass' | 'rope' | 'big', Box> = { pack: { x: 0, y: 0, w: 0, h: 0 }, compass: { x: 0, y: 0, w: 0, h: 0 }, rope: { x: 0, y: 0, w: 0, h: 0 }, big: { x: 0, y: 0, w: 0, h: 0 } };
  let W = 0, H = 0;
  const layout = () => {
    W = innerWidth; H = innerHeight;
    const p = Math.round(clamp(H * 0.27, 180, 320)), c = Math.round(p * 0.42), rw = Math.round(clamp(W * 0.3, 320, 520)), big = Math.round(H * 0.56);
    Object.assign(boxes.pack, { x: 4, y: H - p - 4, w: p, h: p });
    Object.assign(boxes.compass, { x: p + 4, y: H - c - 30, w: c, h: c });
    Object.assign(boxes.rope, { x: (W - rw) / 2, y: H - rw * 0.3 - 8, w: rw, h: rw * 0.3 });
    Object.assign(boxes.big, { x: (W - big) / 2, y: (H - big) / 2 - H * 0.05, w: big, h: big });
    root.style.setProperty('--pack', `${p}px`); root.style.setProperty('--compass', `${c}px`); root.style.setProperty('--rope', `${rw * 0.3}px`);
  };
  addEventListener('resize', layout); layout();

  const draw: Draw = { cover: false, pack: null, compass: null, rope: null, goalDir: 0, strain: 0, inCamp: false, mouse: 0 };
  addEventListener('mousemove', (e) => { draw.mouse += e.movementX; });
  const last = { hp: -1, o2: -1, en: -1, goal: '', dist: -1, prompt: '', hold: -1, aim: false, down: -1, rope: false };
  let goalTimer = 0, markTimer = 0, hurtTimer = 0, bannerTimer = 0;

  const sync = () => {
    menu.hidden = scr !== 'menu' || settings; loading.hidden = scr !== 'loading'; hud.hidden = scr !== 'game';
    modal.hidden = !paused && !settings; pauseCard.hidden = settings || !paused; setCard.hidden = !settings;
    again.hidden = !finished;
    hud.classList.toggle('paused', !modal.hidden);
  };
  function openSettings(on: boolean) { settings = on; sync(); (modal.hidden ? solo : (on ? setCard : pauseCard).querySelector('button')!).focus({ preventScroll: true }); }
  sync();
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

  return {
    prefs,
    pick: pickCrew,
    get busy() { return scr !== 'game' || paused || settings; },
    screen(s) {
      if (s === scr) return;
      scr = s; paused = settings = false;
      if (s !== 'game') finished = false;
      sync();
    },
    loading(k) { const v = clamp(k, 0, 1); bar.style.transform = `scaleX(${v})`; text(pct, `${Math.round(v * 100)}%`); s3.levels(v * 100, v * 100, v * 100); last.hp = -1; },
    joining(k) {
      for (const b of [solo, create, join]) b.disabled = k !== null;
      text(create, k === 'create' ? 'Đang tạo phòng' : 'Tạo phòng'); text(join, k === 'join' ? 'Đang vào' : 'Vào phòng');
    },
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
      draw.inCamp = h.inCamp; draw.goalDir = h.goalDir; draw.strain = Math.max(0, h.strain);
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
      const carrying = h.strain >= 0;
      if (carrying !== last.rope) hud.classList.toggle('carry', last.rope = carrying);
    },
    tags(list: readonly Tag[]) {
      for (let i = 0; i < Math.max(list.length, tagPool.length); i++) {
        const t = list[i], n = tagAt(i);
        if (!t) { if (!n.box.hidden) n.box.hidden = true; continue; }
        n.box.hidden = false;
        const off = t.x < 0 || t.x > W || t.y < 0 || t.y > H;
        const x = Math.round(clamp(t.x, 120, W - 120)), y = Math.round(clamp(t.y, 90, H - 90));
        const angle = off ? Math.round(Math.atan2(t.y - y, t.x - x) * 20) / 20 : 0;
        const key = `${t.name}|${t.color}|${+t.down}${+t.seen}${+off}|${angle}`;
        if (key !== n.key) {
          n.key = key; text(n.name, t.down ? `${t.name} đang gục` : t.name);
          n.box.style.setProperty('--c', t.color);
          n.box.className = `hb-tag${t.down ? ' downed' : ''}${!t.seen && !off ? ' hidden-mate' : ''}${off ? ' off' : ''}`;
          // mũi tên nằm ngoài nhãn: bán trục ngang ước theo số chữ, khỏi đo DOM
          const rx = t.name.length * 3.6 + (t.down ? 54 : 24);
          n.arrow.style.transform = `translate(${Math.round(Math.cos(angle) * rx)}px, ${Math.round(Math.sin(angle) * 24)}px) rotate(${angle}rad)`;
        }
        if (x !== n.x || y !== n.y) { n.x = x; n.y = y; n.box.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
      }
    },
    hitmarker(kill) { mark.classList.toggle('kill', kill); flash(mark); clearTimeout(markTimer); markTimer = window.setTimeout(() => mark.classList.remove('on'), kill ? 450 : 200); },
    hurt(dir) { hurtArc.style.transform = `rotate(${dir}rad)`; flash(hurtArc); clearTimeout(hurtTimer); hurtTimer = window.setTimeout(() => hurtArc.classList.remove('on'), 900); },
    toast,
    banner(title, sub) {
      text(banner.children[0], title); text(banner.children[1], sub); flash(banner); finished = true; sync();
      clearTimeout(bannerTimer); bannerTimer = window.setTimeout(() => banner.classList.remove('on'), 4500);
    },
    pause(on) { paused = on; if (!on) settings = false; sync(); if (on) pauseCard.querySelector('button')!.focus({ preventScroll: true }); },
    connected(up) { lost.classList.toggle('on', !up); },
    render(r, dt) {
      const play = scr === 'game' && !paused && !settings;
      draw.pack = play ? boxes.pack : scr === 'loading' ? boxes.big : null;
      draw.compass = play && last.dist > 0 ? boxes.compass : null;
      draw.rope = play && last.rope && !last.down ? boxes.rope : null;
      draw.cover = scr === 'loading';
      s3.render(r, dt, draw);
      draw.mouse = 0;
    },
  };
}
