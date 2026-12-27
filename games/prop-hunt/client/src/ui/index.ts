// Giao diện DOM: menu, sảnh, tải, hộp thoại. Phần trong trận ở game.ts.
import '@hub/core/ui/fonts.ts';
import '@fontsource/baloo-2/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@hub/core/ui/base.css';
import './style.css';
import './touch.css';
import type { Prefs, Quality, Screen, UIApi, UIHandlers } from '../contracts.ts';
import type { RoomInfo, RoomPlayer, RoomSettings, Mode } from '../../../shared/types.ts';
import { MAPS, mapById } from '../../../shared/maps/index.ts';
import { el, button, text } from '@hub/core/ui/dom.ts';
import { loadProfile, saveProfile } from '@hub/core/profile.ts';
import { isTouch, onInputMode } from '@hub/core/input/mode.ts';
import { hasIcon, icon, portrait } from './icons.ts';
import { KEYS, COMMON_KEYS, abilityKeys, TOUCH_COMMON, TOUCH_KEYS, touchAbilities, MODE, PHASE, SETTINGS, SKINS, TEAM, TIPS } from './text.ts';
import { createGame } from './game.ts';
import { autoFrom, firstQuality, upgradePrefs } from './quality.ts';
import { sceneSvg } from './scenes.ts';

const STORE = 'ph.prefs';
function loadPrefs(): Prefs {
  const d: Prefs = { name: '', skin: 0, ...firstQuality(isTouch()), master: 0.8, music: 0.6, sfx: 1, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches, showFps: false };
  // tên và nhân vật là hồ sơ chung của cả hub
  try { return { ...d, ...upgradePrefs(JSON.parse(localStorage.getItem(STORE) ?? '{}')), ...loadProfile() }; } catch { return { ...d, ...loadProfile() }; }
}
/** icon của map: theo MapEntry.icon hoặc id nếu trùng tên bộ SVG */
export const mapIcon = (id: string) => { const m = mapById(id); return hasIcon(m.icon) ? m.icon : hasIcon(m.id) ? m.id : 'map'; };

export function createUI(root: HTMLElement, h: UIHandlers): UIApi {
  const prefs = loadPrefs();
  const store = () => { try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch { /* chế độ riêng tư */ } };
  const save = () => {
    store();
    root.classList.toggle('show-fps', prefs.showFps);
    saveProfile(prefs);
    h.prefs(prefs);
  };
  root.classList.add('ph');
  root.classList.toggle('show-fps', prefs.showFps);

  let screen: Screen = 'menu';
  let room: RoomInfo | null = null;
  let me = 0;
  let lanUrls: string[] = [];

  // ───── MENU ─────
  const logoWord = (w: string, props: Record<number, string>) =>
    el('span', 'word', ...[...w].map((c, i) => (props[i] ? el('b', `toy ${props[i]}`, icon(props[i])) : el('b', '', c))));
  const nameIn = el('input', 'field');
  nameIn.maxLength = 16; nameIn.placeholder = 'Tên của bạn'; nameIn.value = prefs.name; nameIn.spellcheck = false;
  nameIn.addEventListener('input', () => { prefs.name = nameIn.value.trim(); save(); });
  const skinBtns = SKINS.map((s, i) => {
    const art = el('i', 'art');
    art.innerHTML = portrait(i);
    const b = button('skin', () => { prefs.skin = i; save(); markSkin(); }, art, el('span', '', s));
    b.title = s;
    return b;
  });
  const markSkin = () => skinBtns.forEach((b, i) => b.classList.toggle('on', i === prefs.skin));
  markSkin();
  const codeIn = el('input', 'field code-in');
  codeIn.maxLength = 8; codeIn.placeholder = 'Mã phòng';
  const join = () => { const c = codeIn.value.trim().toUpperCase(); if (c) h.join(c); else { h.sound('error'); api.toast('Nhập mã phòng gồm 4 chữ cái', 'bad'); } };
  codeIn.addEventListener('input', () => (codeIn.value = codeIn.value.toUpperCase()));
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  const roomList = el('div', 'rooms scroll');
  const roomsTitle = el('span', '', 'Phòng đang mở');
  const createBtn = button('primary big', () => h.create(), icon('plus'), 'Tạo phòng');
  // Cài ra màn hình chính thì không có nút Back của trình duyệt. style.css ẩn đi khi chơi chuột trong trình duyệt.
  const home = el('a', 'btn home', icon('home'), 'Về sảnh');
  home.href = '/';
  const menu = el('section', 'screen menu',
    el('div', 'menu-left',
      el('h1', 'logo', logoWord('PROP', { 2: 'morph' }), el('span', 'word', logoWord('HUNT', {}), el('b', 'aim', icon('hunter')))),
      el('div', 'card stack',
        el('label', 'lbl', 'Bạn tên gì?'), nameIn,
        el('label', 'lbl', 'Chọn nhân vật'), el('div', 'skins', ...skinBtns),
        createBtn,
        el('div', 'row', codeIn, button('teal', join, 'Vào phòng'))),
      el('div', 'row',
        home, button('', () => openDialog('help'), icon('help'), 'Cách chơi'),
        button('', () => openDialog('settings'), icon('gear'), 'Cài đặt'))),
    el('div', 'card rooms-card',
      el('div', 'row between', el('h2', '', icon('wifi'), roomsTitle), button('small', () => h.refreshRooms(), 'Làm mới')),
      roomList));

  /** minh hoạ 3 bước khi chưa có phòng */
  function howSteps() {
    const step = (cls: string, ic: string, title: string, note: string) =>
      el('li', cls, el('span', 'step-ic', icon(ic)), el('strong', '', title), el('small', '', note));
    return el('ol', 'how-steps',
      step('prop', 'crate', '1. Trốn', 'Biến thành đồ vật'),
      step('hunter', 'hunter', '2. Săn', 'Tìm ra đồ giả'),
      step('sun', 'swap', '3. Đổi vai', 'Vòng sau đảo phe'));
  }
  function renderRooms(list: Parameters<UIApi['rooms']>[0]) {
    roomList.replaceChildren(...(list.length ? list.map((r) => button('room-row', () => h.join(r.code),
      el('span', 'map-dot', icon(mapIcon(r.map))),
      el('span', 'grow', el('strong', '', `Phòng của ${r.host}`), el('small', '', `${mapById(r.map).name} · ${MODE[r.mode][0]} · ${PHASE[r.phase]}`)),
      el('span', 'count', `${r.players}/12`), el('span', 'tag', r.code))) :
      [el('p', 'empty', 'Chưa thấy phòng nào. Tạo một phòng rồi rủ bạn bè vào nhé!'), howSteps()]));
    (roomList.children as HTMLCollectionOf<HTMLElement>)[0]?.style.setProperty('--i', '0');
  }
  renderRooms([]);

  // ───── SẢNH ─────
  const codeText = el('strong', 'code');
  const lanText = el('span', 'lan-url');
  const copyBtn = button('small', () => {
    const s = lanText.textContent ?? '';
    // navigator.clipboard không có trên http LAN
    const t = el('textarea'); t.value = s; root.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    api.toast(ok ? 'Đã chép địa chỉ' : 'Không chép được, hãy gõ tay địa chỉ', ok ? 'good' : 'bad');
  }, icon('copy'), 'Chép');
  const playerList = el('ul', 'players scroll');
  const playerCount = el('span', 'tag');
  const lobbyLog = el('div', 'log scroll');
  const chatForm = (cls: string, onDone: () => void) => {
    const input = el('input', 'field');
    input.maxLength = 140; input.placeholder = 'Nhắn gì đó…';
    const send = () => { const v = input.value.trim(); input.value = ''; if (v) h.chat(v); };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { send(); onDone(); }
      else if (e.key === 'Escape') { input.value = ''; onDone(); }
    });
    const go = button('small', send, icon('send'));
    // Safari rời ô chữ ngay khi chạm nút: bàn phím ảo sập, thẻ chat dời chỗ và cú click trượt. Gửi luôn trong touchend, ô chữ giữ nguyên để gõ tiếp
    go.addEventListener('touchend', (e) => { if (e.cancelable) { e.preventDefault(); go.click(); } });
    return { input, box: el('div', cls, input, go) };
  };
  const lobbyChat = chatForm('row', () => {});
  const mapCards = MAPS.map((m) => {
    const art = el('span', 'map-ic'), svg = sceneSvg(m.id);
    if (svg) art.innerHTML = svg; // chỉ SVG tĩnh trong code
    else art.append(icon(mapIcon(m.id)));
    const b = button('map-card', () => set({ map: m.id }), art, el('strong', '', m.name), el('small', '', m.desc));
    b.style.setProperty('--c', m.color);
    return b;
  });
  const mapList = el('div', 'maps scroll', ...mapCards);
  const mapWrap = el('div', 'maps-wrap', mapList, el('span', 'more-hint chip', 'Cuộn xem thêm ▾'));
  /** hiện gợi ý khi còn bản đồ bên dưới */
  const moreMaps = () => mapWrap.classList.toggle('more', mapList.scrollHeight - mapList.scrollTop - mapList.clientHeight > 6);
  mapList.addEventListener('scroll', moreMaps);
  new ResizeObserver(moreMaps).observe(mapList);
  const modes = Object.keys(MODE) as Mode[];
  const modeCards = modes.map((m) => button('mode-card', () => set({ mode: m }), el('strong', '', MODE[m][0]), el('small', '', MODE[m][1])));
  const steppers = SETTINGS.map((s) => {
    const val = el('output');
    const move = (d: number) => {
      if (!room) return;
      const v = Math.min(s.max, Math.max(s.min, room.settings[s.k] + d * s.step));
      set({ [s.k]: v } as Partial<RoomSettings>);
    };
    const dec = button('small nudge', () => move(-1), icon('minus')), inc = button('small nudge', () => move(1), icon('plus'));
    return { s, val, dec, inc, row: el('div', 'stepper', el('span', 'grow', s.label), dec, val, inc) };
  });
  const set = (s: Partial<RoomSettings>) => { if (room && room.host === me) h.settings(s); };
  const hostNote = el('p', 'note');
  const readyBtn = button('teal big', () => h.ready(!room?.players.find((p) => p.id === me)?.ready), 'Sẵn sàng');
  const startBtn = button('primary big', () => h.start(), icon('play'), 'Bắt đầu');
  const lobby = el('section', 'screen lobby',
    el('header', 'lobby-top',
      button('', () => h.leave(), icon('back'), 'Rời phòng'),
      el('div', 'card code-card', el('small', '', 'Mã phòng'), codeText),
      el('div', 'card lan-card', icon('wifi'), el('span', 'grow', el('small', '', 'Bạn bè mở địa chỉ này trên trình duyệt'), lanText), copyBtn),
      button('', () => openDialog('settings'), icon('gear'), 'Cài đặt')),
    el('div', 'lobby-col',
      el('div', 'card grow col', el('div', 'row between', el('h2', '', 'Người chơi'), playerCount), playerList),
      el('div', 'card col chat-card', lobbyLog, lobbyChat.box)),
    el('div', 'lobby-col',
      el('div', 'card grow col', el('h2', '', 'Chọn bản đồ'), mapWrap),
      el('div', 'card col', el('h2', '', 'Chế độ'), el('div', 'modes', ...modeCards))),
    el('div', 'lobby-col',
      el('div', 'card grow col', el('h2', '', 'Luật chơi'), hostNote, el('div', 'steppers scroll', ...steppers.map((s) => s.row))),
      el('div', 'row actions', readyBtn, startBtn)));

  function playerRow(p: RoomPlayer) {
    const art = el('i', 'art');
    art.innerHTML = portrait(p.skin % SKINS.length);
    return el('li', `${p.id === me ? 'mine' : ''} ${p.team}`, art,
      el('span', 'grow', el('strong', '', p.name), el('small', '', `${TEAM[p.team]} · ${SKINS[p.skin % SKINS.length]}`)),
      p.id === room!.host && icon('crown', 'host'),
      p.bot ? el('span', 'chip', icon('bot'), 'Bot') : p.away ? el('span', 'chip away', icon('wifi'), 'Mất mạng') : el('span', 'ping', `${p.ping} ms`),
      el('span', `chip ${p.ready || p.bot ? 'ok' : ''}`, p.ready || p.bot ? icon('check') : icon('clock')),
      room!.host === me && p.id !== me && !p.bot ? button('small kick', () => h.kick(p.id), icon('close')) : el('span', 'kick'));
  }
  function renderLobby() {
    const r = room!;
    const host = r.host === me;
    text(codeText, r.code);
    text(lanText, `${lanUrls[0] ?? location.origin}/prop-hunt/?room=${r.code}`);
    text(playerCount, `${r.players.length}/12`);
    playerList.replaceChildren(...r.players.map(playerRow));
    MAPS.forEach((m, i) => { mapCards[i].classList.toggle('on', m.id === r.settings.map); mapCards[i].disabled = !host; });
    modes.forEach((m, i) => { modeCards[i].classList.toggle('on', m === r.settings.mode); modeCards[i].disabled = !host; });
    for (const s of steppers) {
      const v = r.settings[s.s.k];
      text(s.val, s.s.fmt(v));
      s.dec.hidden = s.inc.hidden = !host;
      s.dec.disabled = v <= s.s.min; s.inc.disabled = v >= s.s.max;
    }
    text(hostNote, host ? 'Bạn là chủ phòng: chỉnh thoải mái.' : 'Chỉ chủ phòng được chỉnh.');
    const ready = !!r.players.find((p) => p.id === me)?.ready;
    readyBtn.replaceChildren(icon(ready ? 'check' : 'clock'), ready ? 'Đã sẵn sàng' : 'Sẵn sàng');
    readyBtn.classList.toggle('on', ready);
    startBtn.hidden = !host;
    const humans = r.players.filter((p) => !p.bot && !p.away);
    readyBtn.hidden = humans.length < 2;
    startBtn.replaceChildren(icon('play'), humans.length < 2 ? 'Bắt đầu' : `Bắt đầu (${humans.filter((p) => p.ready).length}/${humans.length} sẵn sàng)`);
  }

  // ───── TẢI ─────
  const bar = el('i');
  const loadName = el('h2');
  const loadIcon = el('span', 'load-ic');
  const tipText = el('p', 'tip');
  const percent = el('strong');
  const loading = el('section', 'screen loading',
    el('div', 'card load-card', loadIcon, loadName, el('div', 'progress', bar), percent, el('small', 'lbl', 'Mẹo'), tipText));
  let tipTimer = 0, tipN = Math.floor(Math.random() * TIPS.length), loadMap = '';

  // ───── HỘP THOẠI (cách chơi, cài đặt) ─────
  const dialogBody = el('div', 'dialog-body scroll');
  const dialogTitle = el('h2');
  const dialog = el('div', 'veil dialog', el('div', 'card dialog-card',
    el('div', 'row between', dialogTitle, button('small', () => closeDialog(), icon('close'), 'Đóng')), dialogBody));
  dialog.hidden = true;
  const closeDialog = () => { if (!dialog.hidden) { dialog.hidden = true; h.sound('back'); } };

  function slider(label: string, k: 'master' | 'music' | 'sfx') {
    const i = el('input');
    i.type = 'range'; i.min = '0'; i.max = '100'; i.value = String(Math.round(prefs[k] * 100));
    const o = el('output', '', `${i.value}%`);
    i.addEventListener('input', () => { prefs[k] = +i.value / 100; o.textContent = `${i.value}%`; save(); });
    return el('div', 'setting', el('span', '', label), i, o);
  }
  function toggle(label: string, k: 'shake' | 'showFps') {
    const b = button('small', () => { prefs[k] = !prefs[k]; paint(); save(); });
    const paint = () => { b.textContent = prefs[k] ? 'Bật' : 'Tắt'; b.classList.toggle('teal', prefs[k]); };
    paint();
    return el('div', 'setting', el('span', '', label), b);
  }
  let paintQuality = () => {};
  function settingsView() {
    const qs: [Quality, string][] = [['low', 'Thấp'], ['medium', 'Vừa'], ['high', 'Cao'], ['ultra', 'Cực cao']];
    const auto = button('small', () => { prefs.auto = true; prefs.quality = autoFrom(prefs.quality); paintQuality(); save(); }, 'Tự động');
    const btns = qs.map(([q, l]) => button('small', () => { prefs.quality = q; prefs.auto = false; paintQuality(); save(); }, l));
    // để Tự động thì viền nhẹ mức đang dùng
    paintQuality = () => { auto.classList.toggle('teal', prefs.auto); qs.forEach(([q], i) => { btns[i].classList.toggle('teal', !prefs.auto && q === prefs.quality); btns[i].classList.toggle('current', prefs.auto && q === prefs.quality); }); };
    paintQuality();
    return [el('div', 'setting', el('span', '', 'Đồ hoạ'), el('div', 'row', auto, ...btns)),
      slider('Âm lượng chung', 'master'), slider('Nhạc', 'music'), slider('Hiệu ứng', 'sfx'),
      toggle('Rung màn hình', 'shake'), toggle('Hiện FPS', 'showFps')];
  }
  function helpView() {
    const touch = isTouch();
    const col = (team: 'prop' | 'hunter', intro: string) => el('div', `help-col ${team}`,
      el('h3', '', icon(team), TEAM[team]), el('p', '', intro),
      el('dl', '', ...(touch ? [...TOUCH_KEYS[team], ...touchAbilities(team)] : [...KEYS[team], ...abilityKeys(team)]).flatMap(([k, v]) => [el('dt', '', el('kbd', '', touch && hasIcon(k) ? icon(k) : k)), el('dd', '', v)])));
    return [el('div', 'help', col('prop', 'Biến thành đồ vật và sống sót tới khi hết giờ.'), col('hunter', 'Tìm và hạ hết đồ vật giả. Bắn nhầm sẽ mất máu.')),
      el('p', 'note', touch ? TOUCH_COMMON : COMMON_KEYS)];
  }
  let dialogKind = '';
  onInputMode(() => { if (!dialog.hidden && dialogKind === 'help') dialogBody.replaceChildren(...helpView()); });
  function openDialog(k: 'help' | 'settings') {
    dialogKind = k;
    text(dialogTitle, k === 'help' ? 'Cách chơi' : 'Cài đặt');
    dialogBody.replaceChildren(...(k === 'help' ? helpView() : settingsView()));
    dialog.hidden = false;
    dialogBody.scrollTop = 0;
    h.sound('open');
  }

  // ───── CHUNG ─────
  const offline = el('div', 'offline', icon('wifi'), 'Mất kết nối, đang nối lại...');
  offline.hidden = true;
  // Tab khác đã nhận chỗ: không tự nối lại, tải lại trang để giành lại
  addEventListener('ph:taken', () => { offline.classList.add('taken'); offline.replaceChildren('Đã mở game ở tab khác', button('small', () => location.reload(), 'Vào lại ở đây')); });
  const toasts = el('div', 'toasts');

  const game = createGame(h, {
    chatForm,
    openDialog,
    closeDialog,
    mapName: () => (room ? mapById(room.settings.map).name : ''),
    isHost: () => !!room && room.host === me,
  });
  root.replaceChildren(menu, lobby, loading, game.el, dialog, toasts, offline);

  function show(s: Screen) {
    screen = s;
    menu.hidden = s !== 'menu';
    lobby.hidden = s !== 'lobby';
    loading.hidden = s !== 'loading';
    game.visible(s === 'game');
    dialog.hidden = true;
    clearInterval(tipTimer);
    if (s === 'loading') tipTimer = window.setInterval(() => text(tipText, TIPS[++tipN % TIPS.length]), 4000);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    root.dataset.screen = s;
  }

  // tiếng UI
  root.addEventListener('pointerover', (e) => {
    const b = (e.target as Element).closest('button');
    if (b && !b.disabled && !b.contains(e.relatedTarget as Node | null)) h.sound('hover');
  });
  root.addEventListener('click', (e) => { if ((e.target as Element).closest('button')) h.sound('click'); });
  // Chạm ra ngoài thì Safari không tự rời ô chữ. Chừa nút: rời ô làm thẻ chat dời chỗ, cú chạm vào nút gửi sẽ trượt
  addEventListener('pointerdown', (e) => { const a = document.activeElement; if (e.pointerType === 'touch' && a instanceof HTMLInputElement && a.type !== 'range' && !(e.target as Element).closest('button, input')) a.blur(); });
  // Safari cuộn trang để lộ ô đang gõ và có lúc không tự cuộn về khi bàn phím ảo đóng
  root.addEventListener('focusout', () => setTimeout(() => { if (isTouch() && !(document.activeElement instanceof HTMLInputElement)) scrollTo(0, 0); }, 100));
  // phím gõ trong ô nhập không lọt ra game
  for (const ev of ['keydown', 'keyup'] as const) root.addEventListener(ev, (e) => { if (e.target instanceof HTMLInputElement) e.stopPropagation(); });
  document.addEventListener('contextmenu', (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });

  const api: UIApi = {
    prefs,
    autoQuality(q) { prefs.quality = q; store(); paintQuality(); },
    screen: show,
    connected(on) { offline.hidden = on; },
    joining(what) {
      createBtn.disabled = !!what;
      createBtn.replaceChildren(icon('plus'), what === 'create' ? 'Đang tạo phòng…' : what === 'join' ? 'Đang vào phòng…' : 'Tạo phòng');
    },
    rooms: renderRooms,
    lan(urls) { lanUrls = urls; text(roomsTitle, urls.length ? 'Phòng trong mạng LAN' : 'Phòng đang mở'); if (room) renderLobby(); },
    room(r, id) {
      if (room?.code !== r.code) lobbyLog.replaceChildren();
      room = r; me = id;
      renderLobby();
      game.room(r, id);
    },
    loading(progress, map, tip) {
      if (map !== loadMap) {
        loadMap = map;
        const m = MAPS.find((x) => x.id === map || x.name === map);
        text(loadName, m?.name ?? map);
        loadIcon.replaceChildren(icon(m ? mapIcon(m.id) : 'map'));
        loadIcon.style.setProperty('--c', m?.color ?? '#6EC6FF');
        text(tipText, TIPS[tipN % TIPS.length]);
      }
      if (tip) text(tipText, tip);
      const p = Math.round(Math.min(1, Math.max(0, progress)) * 100);
      bar.style.transform = `scaleX(${p / 100})`;
      text(percent, `${p}%`);
    },
    hud: game.hud,
    feed: game.feed,
    toast(msg, kind = 'info') {
      const t = el('div', `toast ${kind}`, icon(kind === 'good' ? 'check' : kind === 'bad' ? 'close' : 'help'), msg);
      toasts.append(t);
      while (toasts.children.length > 3) toasts.firstChild!.remove();
      setTimeout(() => t.remove(), 3500);
    },
    announce: game.announce,
    hitmarker: game.hitmarker,
    hurt: game.hurt,
    flash: game.flash,
    chat(name, msg, mine) {
      lobbyLog.append(el('p', mine ? 'mine' : '', el('b', '', `${name}: `), msg));
      while (lobbyLog.children.length > 60) lobbyLog.firstChild!.remove();
      lobbyLog.scrollTop = lobbyLog.scrollHeight;
      game.chat(name, msg, mine);
    },
    scoreboard: game.scoreboard,
    wheel: game.wheel,
    pause: game.pause,
    get busy() { return game.busy() || !dialog.hidden || document.activeElement instanceof HTMLInputElement || screen !== 'game'; },
    openChat: game.openChat,
  };
  show('menu');
  return api;
}
