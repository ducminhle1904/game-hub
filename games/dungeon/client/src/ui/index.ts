// Giao diện DOM: menu, sảnh, tải, chọn phép, tổng kết và các lớp phủ. Phần trong trận ở hud.ts.
import '@hub/core/ui/fonts.ts';
import '@fontsource/baloo-2/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@hub/core/ui/base.css';
import './style.css';
import { el, button, text, clock } from '@hub/core/ui/dom.ts';
import { loadProfile, saveProfile } from '@hub/core/profile.ts';
import { BOONS, CLASSES, CLASS_IDS, DRAFT_TIME, EMOTES, FLOORS, MAX_PLAYERS } from '../../../shared/config.ts';
import { PF, type ClassId, type RoomInfo, type RoomListing, type RoomSettings, type RunStats } from '../../../shared/types.ts';
import type { Prefs, Quality, Screen, UIApi, UIHandlers } from '../contracts.ts';
import { createHud } from './hud.ts';
import { icon } from './icons.ts';
import { createTricks } from './tricks.ts';
import { COMBOS, KEYS, LEVEL_NAME, SKILL_ICON, SLOTS, SLOT_KEY } from './text.ts';

const STORE = 'dungeon.prefs';
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function loadPrefs(): Prefs {
  const d: Prefs = { name: '', quality: 'high', master: 0.8, music: 0.6, sfx: 1, shake: 1, calm: reduced(), showFps: false };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}; } catch { /* hỏng thì dùng mặc định */ }
  // tên là hồ sơ chung của cả hub
  return { ...d, ...saved, name: loadProfile().name };
}
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const nf = (n: number) => Math.round(n).toLocaleString('vi-VN');

/** danh hiệu vui: người đứng đầu từng mục, mỗi người nhiều nhất một */
export function titles(stats: RunStats[]): Map<number, string> {
  const out = new Map<number, string>();
  const give = (name: string, score: (s: RunStats) => number) => {
    let best: RunStats | null = null;
    for (const s of stats) if (!out.has(s.id) && score(s) > 0 && (!best || score(s) > score(best))) best = s;
    if (best) out.set(best.id, name);
  };
  give('Bác sĩ tuyến đầu', (s) => s.revives);
  give('Bậc thầy phối hợp', (s) => s.combos);
  give('Cỗ máy nghiền xương', (s) => s.dmg);
  give('Suối nguồn', (s) => s.heal);
  give('Bao cát biết đi', (s) => s.taken);
  give('Thợ kết liễu', (s) => s.kills);
  give('Nằm vùng', (s) => s.downs);
  for (const s of stats) if (!out.has(s.id)) out.set(s.id, 'Người sống sót');
  return out;
}

export function createUI(h: UIHandlers): UIApi {
  const host = document.getElementById('ui') ?? document.body.appendChild(el('div'));
  host.id = 'ui';
  host.classList.add('dg');
  const prefs = loadPrefs();
  const applyPrefs = () => { host.classList.toggle('show-fps', prefs.showFps); host.classList.toggle('calm', prefs.calm); };
  const save = () => {
    try { const { name: _, ...rest } = prefs; localStorage.setItem(STORE, JSON.stringify(rest)); } catch { /* chế độ riêng tư */ }
    saveProfile({ name: prefs.name, skin: loadProfile().skin });
    applyPrefs();
    h.prefs(prefs);
  };
  applyPrefs();

  let screen: Screen = 'menu', room: RoomInfo | null = null, me = 0, solo = false;
  let lanUrls: string[] = [], overlay: 'pause' | 'settings' | 'keys' | null = null, chatOn = false, wheelOn = false;
  let level: RoomSettings['level'] = 1;

  const btn = (cls: string, fn: () => void, ...kids: Parameters<typeof el>[2][]) => {
    const b = button(cls, () => { h.sound(cls.includes('back') ? 'back' : 'click'); fn(); }, ...(kids as (Node | string)[]));
    // button() của core bỏ focus sau khi bấm; dùng bàn phím thì phải giữ lại
    b.blur = () => { if (!b.matches?.(':focus-visible')) HTMLElement.prototype.blur.call(b); };
    b.addEventListener('pointerenter', () => h.sound('hover'));
    return b;
  };
  const levels = (onPick: (l: RoomSettings['level']) => void) => {
    const list = LEVEL_NAME.map((n, i) => btn('seg', () => onPick(i as RoomSettings['level']), n));
    return { box: el('div', 'segs', ...list), set(l: number, locked = false) { list.forEach((b, i) => { b.classList.toggle('on', i === l); b.setAttribute('aria-pressed', String(i === l)); b.disabled = locked; }); } };
  };

  // ───── MENU ─────
  const nameIn = el('input', 'field');
  nameIn.maxLength = 16; nameIn.placeholder = 'Tên của bạn'; nameIn.value = prefs.name; nameIn.spellcheck = false;
  nameIn.setAttribute('aria-label', 'Tên của bạn');
  nameIn.addEventListener('input', () => { prefs.name = nameIn.value.trim(); save(); });
  const soloLevel = levels((l) => { level = l; soloLevel.set(l); });
  soloLevel.set(level);
  const codeIn = el('input', 'field code-in');
  codeIn.maxLength = 8; codeIn.placeholder = 'Mã phòng';
  codeIn.setAttribute('aria-label', 'Mã phòng');
  const join = () => { const c = codeIn.value.trim().toUpperCase(); if (c) h.join(c); else { h.sound('error'); api.toast('Nhập mã phòng gồm 4 chữ cái', 'bad'); } };
  codeIn.addEventListener('input', () => (codeIn.value = codeIn.value.toUpperCase()));
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  const createBtn = btn('', () => h.create(), icon('plus'), 'Tạo phòng');
  const joinBtn = btn('', join, 'Vào phòng');
  const roomList = el('div', 'rooms scroll'), roomsTitle = el('span', '', 'Phòng đang mở');
  const menu = el('section', 'screen menu',
    el('div', 'menu-left',
      el('h1', 'logo', el('span', '', 'HẦM'), el('span', 'deep', 'NGỤC')),
      el('p', 'slogan', 'Rủ bạn xuống hầm: đánh xương, giải đố, hạ Vua Xương.'),
      el('div', 'card stack',
        el('label', 'lbl', 'Bạn tên gì?'), nameIn,
        el('div', 'row between', el('span', 'lbl', 'Độ khó khi chơi một mình'), soloLevel.box),
        btn('primary big', () => h.solo(level), icon('solo'), 'Chơi một mình'),
        createBtn,
        el('div', 'row', codeIn, joinBtn)),
      el('div', 'row', btn('', () => open('keys'), icon('help'), 'Bảng phím'), btn('', () => open('settings'), icon('gear'), 'Cài đặt'))),
    el('div', 'card rooms-card',
      el('div', 'row between', el('h2', '', icon('wifi'), roomsTitle), btn('small', () => h.refreshRooms(), 'Làm mới')),
      roomList));
  function rooms(list: RoomListing[]) {
    roomList.replaceChildren(...(list.length ? list.map((r) => btn('room-row', () => h.join(r.code),
      el('span', 'grow', el('strong', '', `Phòng của ${r.host}`), el('small', '', r.phase === 'lobby' ? 'Đang ở sảnh' : `Đang ở tầng ${r.floor}`)),
      el('span', 'count', `${r.players}/${MAX_PLAYERS}`), el('span', 'chip', r.code))) :
      [el('p', 'empty', 'Chưa có phòng nào. Tạo một phòng rồi rủ bạn bè vào nhé.')]));
  }
  rooms([]);

  // ───── SẢNH ─────
  const codeText = el('strong', 'code'), codeBox = el('div', 'card code-card', el('small', '', 'Mã phòng'), codeText);
  const invite = btn('small', () => {
    const url = `${lanUrls[0] ?? location.origin}/dungeon/?room=${room?.code ?? ''}`;
    // navigator.clipboard không có trên http LAN
    const t = el('textarea'); t.value = url; host.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    api.toast(ok ? 'Đã chép link mời' : `Gửi bạn địa chỉ này: ${url}`, ok ? 'good' : 'info');
  }, icon('copy'), 'Chép link mời');
  const lobbyTitle = el('h2');
  const classCards = CLASS_IDS.map((id) => {
    const c = CLASSES[id];
    const card = btn('class-card', () => h.cls(id),
      el('span', 'class-top', el('span', 'class-ic', icon(id)), el('span', 'class-name', el('strong', '', c.name), el('small', '', `${c.role} · ${c.hp} máu`))),
      el('span', 'kit', ...SLOTS.map((s) => el('span', 'move', icon(SKILL_ICON[id][s]), el('span', '', el('b', '', c.skills[s].name), el('em', '', SLOT_KEY[s]), el('small', '', c.skills[s].desc))))),
      el('span', 'verb', el('b', '', 'Khi giải đố: '), c.verb),
      el('span', 'taken'));
    card.style.setProperty('--c', hex(c.color));
    return card;
  });
  const teamList = el('ul', 'team'), comboList = el('ul', 'combos'), comboBox = el('div', 'card stack combo-card', el('h3', '', 'Phối hợp'), comboList);
  const lobbyLevel = levels((l) => h.settings({ level: l }));
  let ready = false;
  const readyBtn = btn('big', () => h.ready(!ready), 'Sẵn sàng');
  const startBtn = btn('primary big', () => h.start(), 'Xuống hầm');
  const lobbyLog = el('div', 'log scroll');
  const chatForm = (cls: string, onDone: () => void) => {
    const input = el('input', 'field');
    input.maxLength = 140; input.placeholder = 'Nhắn gì đó…';
    input.setAttribute('aria-label', 'Tin nhắn');
    const send = () => { const v = input.value.trim(); input.value = ''; if (v) h.chat(v); };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { send(); onDone(); }
      else if (e.key === 'Escape') { input.value = ''; onDone(); }
    });
    const sendBtn = btn('small', send, icon('send'));
    sendBtn.setAttribute('aria-label', 'Gửi');
    return { input, box: el('div', cls, input, sendBtn) };
  };
  const lobbyChat = chatForm('row', () => {});
  const chatCard = el('div', 'card stack chat-card', lobbyLog, lobbyChat.box);
  const lobby = el('section', 'screen lobby',
    el('header', 'lobby-top', btn('back small', () => h.leave(), 'Thoát'), lobbyTitle, codeBox, invite, el('span', 'grow'),
      btn('small', () => open('keys'), 'Bảng phím'), btn('small', () => open('settings'), icon('gear'), 'Cài đặt')),
    el('div', 'classes', ...classCards),
    el('footer', 'lobby-bottom',
      el('div', 'card stack team-card', el('h3', '', 'Đội'), teamList),
      comboBox, chatCard,
      el('div', 'card stack go-card', el('span', 'lbl', 'Độ khó'), lobbyLevel.box, readyBtn, startBtn)));

  function renderRoom() {
    const r = room!, mine = r.players.find((p) => p.id === me), isHost = solo || r.host === me;
    text(lobbyTitle, solo ? 'Chọn nhân vật' : 'Sảnh chờ');
    text(codeText, r.code);
    codeBox.hidden = invite.hidden = chatCard.hidden = solo;
    classCards.forEach((card, i) => {
      const id = CLASS_IDS[i], others = r.players.filter((p) => p.cls === id && p.id !== me);
      const on = mine?.cls === id;
      card.classList.toggle('on', on);
      card.setAttribute('aria-pressed', String(on));
      card.querySelector('.taken')!.textContent = on ? 'Bạn chọn' : others.length ? `${others[0].name} đang chọn` : '';
    });
    teamList.replaceChildren(...r.players.map((p) => {
      const li = el('li', p.id === me ? 'mine' : '',
        el('span', 'mate-ic', icon(p.cls)),
        el('span', 'grow', el('strong', '', p.name), el('small', '', `${CLASSES[p.cls].name}${p.away ? ' · đang rớt mạng' : ''}`)),
        p.id === r.host && !solo ? icon('crown') : null,
        !solo && p.ready ? el('span', 'chip ok', 'Sẵn sàng') : null,
        isHost && p.id !== me && !p.bot ? btn('small kick', () => h.kick(p.id), 'Mời ra') : null);
      (li.firstChild as HTMLElement).style.background = hex(CLASSES[p.cls].color);
      return li;
    }));
    const have = new Set<ClassId>(r.players.map((p) => p.cls));
    const combos = COMBOS.filter((c) => c.need.every((n) => have.has(n))).slice(0, 3);
    comboList.replaceChildren(...(combos.length ? combos.map((c) => el('li', '', el('strong', '', c.name), el('span', '', c.how)))
      : [el('li', '', el('span', '', solo ? 'Một mình vẫn qua được mọi phòng. Cứ chọn class bạn thích.' : 'Chọn các class khác nhau để mở phối hợp.'))]));
    lobbyLevel.set(r.settings.level, !isHost);
    ready = !!mine?.ready;
    text(readyBtn, ready ? 'Bỏ sẵn sàng' : 'Sẵn sàng');
    readyBtn.classList.toggle('on', ready);
    readyBtn.hidden = solo;
    startBtn.hidden = !isHost;
  }

  // ───── TẢI ─────
  const loadName = el('h2'), loadFill = el('i'), loadTip = el('p', 'tip');
  const loading = el('section', 'screen center loading', el('div', 'card load-card', el('span', 'load-ic', icon('soul')), loadName, el('div', 'meter progress', loadFill), loadTip));

  // ───── CHỌN PHÉP ─────
  const draftTime = el('strong', 'draft-time'), draftCards = el('div', 'boon-cards'), draftDone = el('p', 'draft-done');
  // lời thì thầm: thẻ riêng, chỉ người được mời mới có
  let draftWhisper = false;
  const accept = () => { if (draftPicked === null && draftWhisper) { h.sound('click'); h.pick(3); } };
  const draft = el('section', 'screen center draft', el('div', 'draft-head', el('h2', '', 'Chọn một phép'), draftTime), draftCards, draftDone);
  let draftKey = '', draftEnds = 0, draftNow = () => 0, draftPicked: number | null = null, draftLen = 0;
  const pick = (i: number) => { if (draftPicked === null && i < draftLen) { h.sound('click'); h.pick(i); } };
  const tickDraft = () => { const left = Math.min(DRAFT_TIME, draftEnds - draftNow()); text(draftTime, clock(left)); draftTime.classList.toggle('soon', left < 8); };
  setInterval(() => { if (screen === 'draft') tickDraft(); }, 200);

  // ───── TỔNG KẾT ─────
  const overTitle = el('h2', 'over-title'), overSub = el('p'), overTable = el('div', 'over-table scroll');
  const againBtn = btn('primary big', () => h.again(), 'Chơi lại');
  const over = el('section', 'screen center over', el('div', 'card over-card', overTitle, overSub, overTable,
    el('div', 'row actions', againBtn, btn('big', () => { location.href = '/'; }, 'Về sảnh game'))));

  // ───── LỚP PHỦ ─────
  const hudView = createHud();
  let muted = false;
  const tricksView = createTricks(hudView.gone, {
    announce: (title, sub, kind) => api.announce(title, sub, kind),
  });
  const mutedToast = () => api.toast('Bạn đang câm: không nhắn, không biểu cảm được. Chạm đồng đội để đổi.', 'bad');
  const hurtEdge = el('div', 'hurt');
  const toasts = el('div', 'toasts');
  toasts.setAttribute('role', 'status');
  const announceTitle = el('strong'), announceSub = el('span'), banner = el('div', 'announce', announceTitle, announceSub);
  const offline = el('div', 'offline', 'Mất kết nối, đang nối lại…');
  offline.hidden = banner.hidden = true;
  const feed = el('ul', 'feed');
  const inChat = chatForm('row game-chat card', () => closeChat());
  inChat.box.hidden = true;
  const closeChat = () => { chatOn = false; inChat.box.hidden = true; inChat.input.blur(); };

  const wheelItems = EMOTES.map((n, i) => {
    const b = el('span', 'emote', n), a = (i / EMOTES.length) * Math.PI * 2;
    b.style.setProperty('--x', `${Math.sin(a) * 8.5}em`);
    b.style.setProperty('--y', `${-Math.cos(a) * 6.5}em`);
    return b;
  });
  const wheel = el('div', 'wheel', el('span', 'wheel-hint', 'Rê chuột rồi thả T'), ...wheelItems);
  wheel.hidden = true;
  let wheelPick = -1;
  addEventListener('pointermove', (e) => {
    if (!wheelOn) return;
    const dx = e.clientX - innerWidth / 2, dy = e.clientY - innerHeight / 2;
    wheelPick = Math.hypot(dx, dy) < 30 ? -1 : (Math.round(Math.atan2(dx, -dy) / ((Math.PI * 2) / EMOTES.length)) + EMOTES.length) % EMOTES.length;
    wheelItems.forEach((b, i) => b.classList.toggle('on', i === wheelPick));
  });

  // hộp thoại: tạm dừng, cài đặt, bảng phím
  const dialogTitle = el('h2'), dialogBody = el('div', 'dialog-body scroll'), dialogFoot = el('div', 'row actions');
  const dialog = el('div', 'veil', el('div', 'card dialog-card', dialogTitle, dialogBody, dialogFoot));
  dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true');
  dialog.hidden = true;
  const setting = (label: string, control: HTMLElement, out?: HTMLElement) => el('label', 'setting', el('span', '', label), control, out ?? null);
  const slider = (label: string, key: 'master' | 'music' | 'sfx' | 'shake') => {
    const s = el('input'), out = el('b', '', `${Math.round(prefs[key] * 100)}%`);
    s.type = 'range'; s.min = '0'; s.max = '1'; s.step = '0.05'; s.value = String(prefs[key]);
    s.addEventListener('input', () => { prefs[key] = +s.value; out.textContent = `${Math.round(+s.value * 100)}%`; save(); });
    return setting(label, s, out);
  };
  const toggle = (label: string, key: 'calm' | 'showFps') => {
    const b = btn('small', () => { prefs[key] = !prefs[key]; save(); paint(); });
    const paint = () => { b.textContent = prefs[key] ? 'Đang bật' : 'Đang tắt'; b.classList.toggle('on', prefs[key]); b.setAttribute('aria-pressed', String(prefs[key])); };
    paint();
    return setting(label, b);
  };
  function settingsBody() {
    const q: [Quality, string][] = [['low', 'Thấp'], ['medium', 'Vừa'], ['high', 'Cao'], ['ultra', 'Rất cao']];
    const list = q.map(([k, n]) => btn('seg', () => { prefs.quality = k; save(); mark(); }, n));
    const mark = () => list.forEach((b, i) => { b.classList.toggle('on', q[i][0] === prefs.quality); b.setAttribute('aria-pressed', String(q[i][0] === prefs.quality)); });
    mark();
    return [setting('Chất lượng', el('div', 'segs', ...list)), slider('Âm lượng chung', 'master'), slider('Nhạc', 'music'), slider('Hiệu ứng', 'sfx'),
      slider('Rung màn hình', 'shake'), toggle('Giảm chuyển động', 'calm'), toggle('Hiện FPS', 'showFps')];
  }
  const keyList = () => el('dl', 'keys', ...KEYS.flatMap(([k, v]) => [el('dt', '', el('kbd', '', k)), el('dd', '', v)]));
  /** tạm dừng đang mở thì đóng cài đặt quay về nó */
  let paused = false;
  function open(k: 'pause' | 'settings' | 'keys') {
    overlay = k;
    dialog.hidden = false;
    text(dialogTitle, k === 'pause' ? 'Tạm dừng' : k === 'settings' ? 'Cài đặt' : 'Bảng phím');
    dialogBody.replaceChildren(...(k === 'settings' ? settingsBody() : k === 'keys' ? [keyList()]
      : [el('p', '', solo ? 'Trận đang dừng chờ bạn.' : 'Đồng đội vẫn đang chơi, nhanh tay nhé.')]));
    const first = k === 'pause'
      ? btn('primary', () => { close(); h.resume(); }, 'Chơi tiếp')
      : btn('primary back', () => (paused ? open('pause') : close()), 'Xong');
    dialogFoot.replaceChildren(first, ...(k === 'pause' ? [btn('', () => open('settings'), 'Cài đặt'), btn('', () => open('keys'), 'Bảng phím'), btn('back', () => { close(); h.leave(); }, 'Rời trận')] : []));
    first.focus?.();
  }
  const close = () => { overlay = null; paused = false; dialog.hidden = true; };

  host.replaceChildren(hudView.tagLayer, hudView.numLayer, hurtEdge, hudView.root, tricksView.root, banner, menu, lobby, loading, draft, over, feed, inChat.box, wheel, dialog, toasts, offline);

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay && !paused) { close(); return; }
    if (screen !== 'draft' || overlay || chatOn || e.repeat) return;
    const i = ['1', '2', '3'].indexOf(e.key);
    if (i >= 0) pick(i);
    else if (e.key === '4') accept();
  });

  const pages: Partial<Record<Screen, HTMLElement>> = { menu, lobby, loading, draft, over };
  let bannerTimer = 0;
  const api: UIApi = {
    prefs,
    screen(s) {
      screen = s;
      for (const [k, v] of Object.entries(pages)) v.hidden = k !== s;
      const inGame = s === 'game' || s === 'draft';
      hudView.root.hidden = hudView.tagLayer.hidden = hudView.numLayer.hidden = tricksView.root.hidden = s !== 'game';
      if (s !== 'game') { tricksView.reset(); muted = false; }
      feed.hidden = !inGame;
      if (!inGame) { closeChat(); banner.hidden = true; hurtEdge.getAnimations?.().forEach((a) => a.cancel()); }
      if (wheelOn) { wheelOn = false; wheel.hidden = true; }
      if (s !== 'draft') draftKey = '';
      if (overlay) close();
      host.dataset.screen = s;
    },
    connected(on) { offline.hidden = on; },
    joining(what) {
      createBtn.disabled = joinBtn.disabled = !!what;
      createBtn.lastChild!.textContent = what === 'create' ? 'Đang tạo…' : 'Tạo phòng';
      text(joinBtn, what === 'join' ? 'Đang vào…' : 'Vào phòng');
    },
    rooms,
    lan(urls) { lanUrls = urls; text(roomsTitle, urls.length ? 'Phòng trong mạng LAN' : 'Phòng đang mở'); },
    room(r, id, isSolo) {
      room = r; me = id; solo = isSolo;
      renderRoom();
    },
    loading(p, floor, name, tip) {
      text(loadName, `Tầng ${floor}: ${name}`);
      loadFill.style.transform = `scaleX(${Math.max(0, Math.min(1, p))})`;
      text(loadTip, tip);
    },
    hud(state) { tricksView.hud(state); hudView.hud(state); }, tags: hudView.tags, number: hudView.number,
    toast(msg, kind = 'info') {
      const t = el('div', `toast ${kind}`, msg);
      toasts.append(t);
      while (toasts.children.length > 3) toasts.firstChild!.remove();
      setTimeout(() => t.remove(), 3200);
    },
    announce(title, sub, kind) {
      text(announceTitle, title); text(announceSub, sub);
      banner.className = `announce ${kind}`;
      banner.hidden = true; banner.getBoundingClientRect?.(); banner.hidden = false;
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => (banner.hidden = true), kind === 'boss' ? 3200 : 2400) as unknown as number;
    },
    hurt(k, angle) {
      hurtEdge.style.setProperty('--x', angle === null ? '50%' : `${50 - Math.sin(angle) * 22}%`);
      hurtEdge.style.setProperty('--y', angle === null ? '50%' : `${50 + Math.cos(angle) * 22}%`);
      const peak = Math.min(1, 0.35 + k) * (prefs.calm ? 0.5 : 1);
      hurtEdge.animate?.([{ opacity: peak }, { opacity: 0 }], { duration: 550, easing: 'ease-out' });
    },
    chat(name, msg, mine) {
      const line = () => el('p', mine ? 'mine' : '', el('b', '', `${name}: `), msg);
      lobbyLog.append(line());
      while (lobbyLog.children.length > 60) lobbyLog.firstChild!.remove();
      lobbyLog.scrollTop = lobbyLog.scrollHeight;
      const li = el('li', mine ? 'mine' : '', el('b', '', `${name}: `), msg);
      feed.append(li);
      while (feed.children.length > 5) feed.firstChild!.remove();
      setTimeout(() => li.remove(), 9000);
    },
    draft(list, ends, now, picked, done, whisper) {
      draftEnds = ends; draftNow = now; draftPicked = picked; draftLen = list.length;
      const mine = room?.players.find((p) => p.id === me)?.cls;
      draftWhisper = !!whisper;
      const key = `${list.join()}|${whisper?.boon ?? ''}`;
      if (key !== draftKey) {
        draftKey = key;
        draftCards.replaceChildren(...list.map((id, i) => {
          const b = BOONS[id] ?? { name: id, desc: '' };
          const mate = b.duo ? room?.players.find((p) => p.cls === b.duo && p.id !== me)?.name : undefined;
          const card = btn(`boon ${b.duo ? 'duo' : ''}`, () => pick(i),
            el('kbd', '', String(i + 1)),
            el('span', 'boon-ic', icon(b.duo ?? b.cls ?? mine ?? 'soul')),
            el('strong', '', b.name), el('span', '', b.desc),
            b.duo ? el('span', 'chip duo-note', `Phép đôi: hợp với ${mate ?? CLASSES[b.duo].name}`) : null);
          card.style.setProperty('--i', String(i));
          return card;
        }));
        if (whisper) {
          const b = BOONS[whisper.boon] ?? { name: whisper.boon, desc: '' };
          const card = btn('boon whisper', accept, el('kbd', '', '4'), el('small', '', 'Lời thì thầm, chỉ bạn nghe'),
            el('span', 'boon-ic', icon('soul')), el('strong', '', b.name), el('span', '', b.desc),
            el('span', 'whisper-cost', `Cả nhóm mất ${whisper.cost} lửa hồn`), el('span', 'whisper-take', 'Nhận'));
          card.style.setProperty('--i', '3');
          draftCards.append(card);
        }
        draftCards.classList.toggle('four', !!whisper);
      }
      [...draftCards.children].forEach((c, i) => {
        c.classList.toggle('on', picked === (draftWhisper && i === draftLen ? 3 : i));
        (c as HTMLButtonElement).disabled = picked !== null;
      });
      // done là danh sách tên đã chọn xong
      text(draftDone, done.length ? `Đã chọn: ${done.join(', ')}` : `Chưa ai chọn. Bấm 1 tới ${draftLen + (whisper ? 1 : 0)}.`);
      tickDraft();
    },
    over(o, id) {
      text(overTitle, o.win ? 'Chiến thắng!' : 'Cả nhóm đã gục');
      over.classList.toggle('lose', !o.win);
      text(overSub, o.win ? `Hạ Vua Xương sau ${clock(o.time)}` : `Dừng ở tầng ${o.floor}/${FLOORS} sau ${clock(o.time)}`);
      const given = titles(o.stats);
      const cols: [string, keyof RunStats][] = [['Sát thương', 'dmg'], ['Hồi máu', 'heal'], ['Chịu đòn', 'taken'], ['Hạ gục', 'kills'], ['Bị gục', 'downs'], ['Cứu', 'revives'], ['Phối hợp', 'combos']];
      overTable.replaceChildren(el('table', '',
        el('tr', '', el('th', '', 'Người chơi'), ...cols.map(([n]) => el('th', '', n))),
        ...o.stats.map((s) => el('tr', s.id === id ? 'mine' : '',
          el('td', '', el('span', 'who', el('span', 'mate-ic', icon(s.cls)), el('span', '', el('strong', '', s.name), el('small', '', given.get(s.id)!)))),
          ...cols.map(([, k]) => el('td', '', nf(s[k] as number)))))));
    },
    event: tricksView.event,
    tricks(v) {
      muted = !!(v.st & PF.MUTE);
      if (muted && chatOn) { closeChat(); mutedToast(); }
      tricksView.update(v);
    },
    wheel(on) {
      if (on === wheelOn) return;
      if (on && muted) { mutedToast(); return; }
      wheelOn = on; wheel.hidden = !on;
      if (on) { wheelPick = -1; wheelItems.forEach((b) => b.classList.remove('on')); }
      else if (wheelPick >= 0) h.emote(wheelPick);
    },
    pause() {
      if (overlay) { close(); return false; }
      paused = true; h.sound('open'); open('pause');
      return true;
    },
    openChat() {
      if (solo || overlay) return;
      if (muted) { mutedToast(); return; }
      chatOn = true; inChat.box.hidden = false; inChat.input.focus();
    },
    get busy() { return screen !== 'game' || !!overlay || chatOn || wheelOn; },
  };
  api.screen('menu');
  return api;
}
