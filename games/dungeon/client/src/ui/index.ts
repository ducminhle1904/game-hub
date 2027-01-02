// Giao diện DOM: menu, sảnh, tải, chọn phép, tổng kết và các lớp phủ. Phần trong trận ở hud.ts.
import '@hub/core/ui/fonts.ts';
import '@fontsource/baloo-2/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@hub/core/ui/base.css';
import './style.css';
import { el, button, text, clock } from '@hub/core/ui/dom.ts';
import { loadProfile, saveProfile } from '@hub/core/profile.ts';
import { BOONS, CLASSES, CLASS_IDS, DRAFT_TIME, EMOTES, MAX_PLAYERS, soulsOf } from '../../../shared/config.ts';
import { CHAPTERS, endOf, fallOf, lastFloor, nextChapter, openChapters, type ChapterId } from '../../../shared/chapters.ts';
import { PF, type ClassId, type RoomInfo, type RoomListing, type RoomSettings, type RunStats, type Slot } from '../../../shared/types.ts';
import type { Prefs, Quality, RelicMark, Screen, SeatMark, UIApi, UIHandlers } from '../contracts.ts';
import { chapterPick } from './chapter-pick.ts';
import { createHud } from './hud.ts';
import { icon } from './icons.ts';
import { pic, setPic, skillPic } from './pics.ts';
import { createTricks } from './tricks.ts';
import { titles } from './titles.ts';
export { titles };
import { COMBOS, KEYS, LEVEL_NAME, SLOTS, SLOT_KEY, mendNote } from './text.ts';

const STORE = 'dungeon.prefs', CHAPTER = 'dungeon.chapter', LEVEL = 'dungeon.level';
/** chương và độ khó đã chọn lần trước ở menu */
function loadChosen(): RoomSettings {
  const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; /* bị chặn thì dùng mặc định */ } };
  return { chapter: openChapters().find((c) => String(c) === get(CHAPTER)) ?? 1, level: ([0, 1, 2] as const).find((l) => String(l) === get(LEVEL)) ?? 1 };
}
function remember(k: string, v: number): void { try { localStorage.setItem(k, String(v)); } catch { /* chế độ riêng tư */ } }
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
  const chosen = loadChosen();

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
  const soloLevel = levels((l) => { chosen.level = l; soloLevel.set(l); remember(LEVEL, l); });
  soloLevel.set(chosen.level);
  const soloChapter = chapterPick(btn, (c) => { chosen.chapter = c; soloChapter.set(c); remember(CHAPTER, c); });
  soloChapter.set(chosen.chapter);
  const codeIn = el('input', 'field code-in');
  codeIn.maxLength = 8; codeIn.placeholder = 'Mã phòng';
  codeIn.setAttribute('aria-label', 'Mã phòng');
  const join = () => { const c = codeIn.value.trim().toUpperCase(); if (c) h.join(c); else { h.sound('error'); api.toast('Nhập mã phòng gồm 4 chữ cái', 'bad'); } };
  codeIn.addEventListener('input', () => (codeIn.value = codeIn.value.toUpperCase()));
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  const createBtn = btn('', () => h.create(), icon('plus'), 'Tạo phòng');
  const joinBtn = btn('', join, 'Vào phòng');
  const roomList = el('div', 'rooms scroll'), roomsTitle = el('span');
  const roomsCard = el('div', 'card rooms-card',
    el('div', 'row between', el('h2', '', icon('wifi'), roomsTitle), btn('small', () => h.refreshRooms(), 'Làm mới')),
    roomList);
  const menu = el('section', 'screen menu',
    el('div', 'menu-left',
      el('h1', 'logo', el('span', '', 'HẦM'), el('span', 'deep', 'NGỤC')),
      el('p', 'slogan', `Rủ bạn xuống hầm: đánh xương, giải đố, hạ trùm qua ${['một', 'hai', 'ba', 'bốn'][openChapters().length - 1]} chương.`),
      el('div', 'card stack name-card', el('label', 'lbl', 'Bạn tên gì?'), nameIn),
      btn('primary big', () => h.solo(chosen.level, chosen.chapter), icon('solo'), 'Chơi một mình'),
      el('div', 'card stack level-card', soloChapter.box, el('div', 'row between', el('span', 'lbl', 'Độ khó'), soloLevel.box)),
      createBtn,
      btn('', () => h.couch(), 'Chơi chung một màn hình'),
      el('div', 'row join-row', codeIn, joinBtn)),
    el('div', 'menu-tools', btn('small', () => open('keys'), icon('help'), 'Phím điều khiển'), btn('small', () => open('settings'), icon('gear'), 'Cài đặt')),
    roomsCard);
  let roomCount = 0;
  const roomsHead = () => text(roomsTitle, !roomCount ? 'Chưa có phòng nào' : lanUrls.length ? 'Phòng trong mạng LAN' : 'Phòng đang mở');
  function rooms(list: RoomListing[]) {
    roomCount = list.length;
    roomsHead();
    roomList.hidden = !list.length;
    roomsCard.classList.toggle('none', !list.length);
    roomList.replaceChildren(...list.map((r) => btn('room-row', () => h.join(r.code),
      el('span', 'grow', el('strong', '', `Phòng của ${r.host}`), el('small', '', `${CHAPTERS[r.chapter ?? 1].name} · ${r.phase === 'lobby' ? 'ở sảnh' : `tầng ${r.floor}`}`)),
      el('span', 'count', `${r.players}/${MAX_PLAYERS}`), el('span', 'chip', r.code))));
  }
  rooms([]);

  // ───── SẢNH ─────
  const codeText = el('strong', 'code'), codeBox = el('div', 'card code-card', el('small', '', 'Mã phòng'), codeText);
  const copyLink = () => {
    const url = `${lanUrls[0] ?? location.origin}/dungeon/?room=${room?.code ?? ''}`;
    // navigator.clipboard không có trên http LAN
    const t = el('textarea'); t.value = url; host.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    api.toast(ok ? 'Đã chép link mời' : `Gửi bạn địa chỉ này: ${url}`, ok ? 'good' : 'info');
  };
  const invite = btn('small', copyLink, icon('copy'), 'Chép link mời');
  const lobbyTitle = el('h2');
  // ảnh chân dung 3D từ cảnh trại; chưa có thì dùng icon
  let pics: Partial<Record<ClassId, string>> = {};
  const face = (id: ClassId) => {
    const box = el('span', 'face-pic');
    box.style.setProperty('--c', hex(CLASSES[id].color));
    paintFace(box, id);
    return box;
  };
  function paintFace(box: HTMLElement, id: ClassId) {
    const src = pics[id];
    if (!src) return box.replaceChildren(icon(id));
    const img = el('img');
    img.src = src; img.alt = '';
    box.replaceChildren(img);
  }
  const classCards = CLASS_IDS.map((id) => {
    const c = CLASSES[id], pic = face(id), taken = el('span', 'taken');
    const card = btn('class-card', () => h.cls(id), pic, el('strong', '', c.name), el('small', 'role', c.role), taken);
    card.style.setProperty('--c', hex(c.color));
    // trỏ hay chạm là tải trước, bấm xuống thì model đã gần về
    // chuột phải dừng lại mới tải, lướt ngang cả hàng thì không kéo về mọi model
    let hover: ReturnType<typeof setTimeout> | undefined;
    card.addEventListener('pointerenter', () => { hover = setTimeout(() => h.peek(id), 150); });
    card.addEventListener('pointerleave', () => clearTimeout(hover));
    for (const e of ['pointerdown', 'focus']) card.addEventListener(e, () => h.peek(id));
    return { id, card, pic, taken };
  });
  // bảng chiêu của class đang chọn: trỏ, focus, chạm thì nhân vật diễn thử
  let demoSlot: Slot | null = null, kitCls: ClassId | null = null, tiles: HTMLElement[] = [];
  const kit = el('div', 'kit'), kitInfo = el('p', 'kit-info');
  function demo(s: Slot | null) {
    if (s === demoSlot) return;
    demoSlot = s;
    tiles.forEach((t, i) => t.classList.toggle('lit', SLOTS[i] === s));
    h.demo(s);
  }
  function showKit(id: ClassId) {
    if (id === kitCls) return;
    kitCls = id;
    demo(null);
    const c = CLASSES[id];
    tiles = SLOTS.map((s, i) => {
      const t = el('button', 'move', el('span', 'move-ic', pic(skillPic(id, s))),
        el('span', 'move-text', el('span', 'move-head', el('b', '', c.skills[s].name), el('kbd', '', SLOT_KEY[s])), el('small', '', c.skills[s].desc)));
      t.type = 'button';
      t.style.setProperty('--c', hex(c.color));
      t.style.setProperty('--i', String(i));
      t.addEventListener('pointerenter', () => { h.sound('hover'); demo(s); });
      // chạm: ngón nhấc lên là pointerleave, giữ diễn tới khi mất focus hoặc chạm ô khác
      t.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') demo(null); });
      t.addEventListener('focus', () => demo(s));
      t.addEventListener('blur', () => demo(null));
      t.addEventListener('click', () => demo(s));
      return t;
    });
    kit.replaceChildren(...tiles);
    kitInfo.replaceChildren(el('b', '', `${c.hp} máu · ${c.role}`), ` · Khi giải đố: ${c.verb}`);
  }
  const comboBar = el('ul', 'combos');
  function renderCombos() {
    const have = new Set<ClassId>(room?.players.map((p) => p.cls));
    const list = COMBOS.filter((c) => c.need.every((n) => have.has(n))).slice(0, 3);
    comboBar.hidden = !list.length;
    comboBar.replaceChildren(...list.map((c) => {
      const li = el('li', 'combo', el('span', 'pair', ...c.need.map(face)), el('strong', '', c.name), el('span', 'how', c.how));
      li.title = c.how; li.tabIndex = 0;
      return li;
    }));
  }
  // biển tên treo dưới chân từng bệ, đi theo cảnh 3D
  let roomVer = 0;
  const signs = Array.from({ length: MAX_PLAYERS }, () => {
    const box = el('div', 'sign');
    box.hidden = true;
    return { box, key: '', x: -1e4, y: -1e4 };
  });
  const signLayer = el('div', 'signs', ...signs.map((s) => s.box));
  function fillSign(box: HTMLElement, id: number) {
    if (screen === 'over') {
      const w = results.find((q) => q.id === id);
      box.className = `sign${id === me ? ' mine' : ''}`;
      if (!w) return box.replaceChildren();
      const tag = el('div', 'plate', el('strong', '', w.name), el('small', '', given.get(id) ?? ''));
      tag.style.setProperty('--c', hex(CLASSES[w.cls].color));
      return box.replaceChildren(tag);
    }
    const p = room?.players.find((q) => q.id === id);
    box.className = `sign${p ? (id === me ? ' mine' : '') : ' free'}${p?.away ? ' away' : ''}`;
    if (!p) return box.replaceChildren(btn('small', copyLink, icon('plus'), 'Mời bạn'));
    const r = room!, ok = !solo && p.ready ? el('span', 'tick', icon('check')) : null;
    ok?.setAttribute('aria-label', 'đã sẵn sàng');
    const tag = el('div', 'plate', el('div', 'row', !solo && p.id === r.host ? icon('crown') : null, el('strong', '', p.name), ok),
      el('small', '', `${CLASSES[p.cls].name}${p.away ? ' · đang rớt mạng' : ''}`));
    tag.style.setProperty('--c', hex(CLASSES[p.cls].color));
    box.replaceChildren(tag, ...((solo || r.host === me) && p.id !== me && !p.bot ? [btn('small kick', () => h.kick(p.id), 'Mời ra')] : []));
  }
  function seats(list: readonly SeatMark[]) {
    for (let i = 0; i < signs.length; i++) {
      const s = signs[i], m = list[i], hide = !m || !room || (!m.id && (solo || screen === 'over'));
      if (s.box.hidden !== hide) s.box.hidden = hide;
      if (hide) continue;
      // điện thoại dọc: bốn biển không đứng đủ một hàng, cứ một biển trên một biển dưới tính từ trái sang
      s.box.classList.toggle('low', list.reduce((n, o) => n + +(o.x < m.x), 0) % 2 === 1);
      const key = `${m.id}:${roomVer}:${!!m.wait}`;
      if (key !== s.key) { s.key = key; fillSign(s.box, m.id); s.box.classList.toggle('wait', !!m.wait); }
      // chặn biển trong màn hình; chừa chỗ cho biển cả nút Mời ra nằm trên dải dưới (34%)
      const x = Math.max(80, Math.min(innerWidth - 80, m.x)), y = Math.min(m.y, innerHeight * (screen === 'over' ? 0.55 : 0.54));
      if (Math.abs(x - s.x) <= 0.5 && Math.abs(y - s.y) <= 0.5) continue;
      s.x = x; s.y = y;
      s.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
    }
  }
  const lobbyLevel = levels((l) => h.settings({ level: l })), levelNote = el('span', 'lbl');
  const lobbyChapter = chapterPick(btn, (c) => h.settings({ chapter: c }));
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
  const chatBox = el('div', 'lobby-chat', lobbyLog, lobbyChat.box);
  const lobby = el('section', 'screen lobby',
    el('header', 'lobby-top', btn('back small', () => h.leave(), 'Thoát'), lobbyTitle, codeBox, invite, el('span', 'grow'),
      btn('small', () => open('keys'), icon('help'), 'Phím điều khiển'), btn('small', () => open('settings'), icon('gear'), 'Cài đặt')),
    el('footer', 'lobby-bottom', comboBar,
      el('div', 'card board',
        el('div', 'classes', ...classCards.map((c) => c.card)),
        el('div', 'kit-side', kit, kitInfo),
        el('div', 'stack go', levelNote, lobbyLevel.box, readyBtn, startBtn))),
    el('div', 'card lobby-chap', lobbyChapter.box),
    chatBox, signLayer);

  function renderRoom() {
    const r = room!, mine = r.players.find((p) => p.id === me), isHost = solo || r.host === me;
    roomVer++;
    text(lobbyTitle, solo ? 'Chọn nhân vật' : 'Sảnh chờ');
    text(codeText, r.code);
    codeBox.hidden = invite.hidden = chatBox.hidden = solo;
    for (const { id, card, taken } of classCards) {
      const others = r.players.filter((p) => p.cls === id && p.id !== me);
      const on = mine?.cls === id;
      card.classList.toggle('on', on);
      card.setAttribute('aria-pressed', String(on));
      text(taken, on ? 'Bạn chọn' : others[0]?.name ?? '');
      taken.title = others[0] ? `${others[0].name} đang chọn` : '';
    }
    showKit(mine?.cls ?? CLASS_IDS[0]);
    renderCombos();
    lobbyLevel.set(r.settings.level, !isHost);
    const note = mendNote(r.settings.level, r.players);
    text(levelNote, note || 'Độ khó');
    levelNote.classList.toggle('note', !!note);
    lobbyChapter.set(r.settings.chapter, !isHost);
    renderOffer();
    ready = !!mine?.ready;
    text(readyBtn, ready ? 'Bỏ sẵn sàng' : 'Sẵn sàng');
    readyBtn.classList.toggle('on', ready);
    readyBtn.hidden = solo;
    startBtn.hidden = !isHost;
  }

  // ───── CHUYỂN TẦNG ─────
  const loadNum = el('strong', 'load-num'), loadName = el('h2'), loadTip = el('span'), tipPic = pic('heart');
  const loadFill = el('i'), torch = el('span', 'torch', pic('elem_fire'));
  /** chương của tầng đang tải hay đang chơi: đường tiến độ và hình trùm theo nó */
  let chapter: ChapterId = 1, nodes: HTMLElement[] = [];
  const track = el('div', 'path-track', loadFill), path = el('div', 'path');
  const pathFor = (ch: ChapterId) => {
    chapter = ch;
    const count = lastFloor(ch), face = CHAPTERS[ch].node;
    nodes = Array.from({ length: count }, (_, i) => {
      const n = el('b', 'node', i === count - 1 && face ? pic(face) : String(i + 1));
      n.style.left = `${((i + 1) / count) * 100}%`;
      return n;
    });
    path.replaceChildren(track, ...nodes, torch);
  };
  pathFor(1);
  path.setAttribute('role', 'progressbar');
  const loading = el('section', 'screen loading', el('div', 'load-box', loadNum, loadName, el('p', 'tip', tipPic, loadTip), path));
  /** hình đi kèm mẹo, dò theo từ khoá */
  const TIP_PICS: [RegExp, string][] = [[/thùng nổ/i, 'carry_barrel'], [/dầu/i, 'carry_oil'], [/băng/i, 'elem_ice'], [/khiên/i, 'skill_warrior_b'], [/trùm/i, 'king'], [/gục/i, 'heart']];

  // ───── CHỌN PHÉP ─────
  const draftTime = el('strong', 'draft-time'), draftCards = el('div', 'boon-cards'), draftFaces = el('div', 'draft-faces');
  // lời thì thầm: thẻ riêng, chỉ người được mời mới có
  let draftWhisper = false;
  const accept = () => { if (draftPicked === null && draftWhisper) { h.sound('click'); h.pick(3); } };
  const draft = el('section', 'screen draft', el('div', 'draft-head', el('h2', '', 'Chọn một phép'), draftTime), draftCards, draftFaces);
  let draftKey = '', draftEnds = 0, draftNow = () => 0, draftPicked: number | null = null, draftLen = 0;
  /** mỗi thẻ nằm trong một ô đặt theo bệ; khoá là thứ tự gửi lên server, 3 = lời thì thầm */
  let spots: { i: number; box: HTMLElement; card: HTMLButtonElement; x: number; y: number; w: number }[] = [];
  const pick = (i: number) => { if (draftPicked === null && i < draftLen) { h.sound('click'); h.pick(i); } };
  const tickDraft = () => {
    const left = Math.max(0, Math.min(DRAFT_TIME, draftEnds - draftNow()));
    text(draftTime, String(Math.ceil(left)));
    draftTime.style.setProperty('--p', `${Math.round((left / DRAFT_TIME) * 100)}%`);
    draftTime.setAttribute('aria-label', `Còn ${Math.ceil(left)} giây`);
    draftTime.classList.toggle('soon', left < 8);
  };
  setInterval(() => { if (screen === 'draft') tickDraft(); }, 200);
  function spot(i: number, card: HTMLButtonElement) {
    const box = el('div', 'spot', card);
    for (const e of ['pointerenter', 'focus']) card.addEventListener(e, () => h.hover(i));
    for (const e of ['pointerleave', 'blur']) card.addEventListener(e, () => h.hover(null));
    return { i, box, card, x: -1e4, y: -1e4, w: 0 };
  }
  function place(s: (typeof spots)[number], x: number, y: number, w: number) {
    if (Math.abs(x - s.x) <= 0.5 && Math.abs(y - s.y) <= 0.5 && Math.abs(w - s.w) <= 0.5) return;
    s.x = x; s.y = y;
    if (Math.abs(w - s.w) > 0.5) { s.w = w; s.box.style.width = `clamp(11em, ${(w - 10).toFixed(0)}px, 17em)`; }
    // chặn trong màn hình, chừa dải chân dung ở mép dưới
    s.box.style.transform = `translate(clamp(8.6em, ${x.toFixed(1)}px, 100vw - 8.6em), min(${y.toFixed(1)}px, 100vh - 17em)) translateX(-50%)`;
  }
  function relics(list: readonly RelicMark[]) {
    for (const m of list) { const s = spots.find((q) => q.i === m.i); if (s) place(s, m.x, m.y, m.w); }
  }
  function renderFaces(done: string[]) {
    draftFaces.replaceChildren(...(room?.players ?? []).map((p) => {
      const ok = done.includes(p.name);
      const box = el('span', `port small${ok ? ' done' : ''}`, pic(`face_${p.cls}_idle`), ok ? el('span', 'tick', icon('check')) : null);
      box.style.setProperty('--c', hex(CLASSES[p.cls].color));
      box.setAttribute('role', 'img');
      box.setAttribute('aria-label', `${p.name} ${ok ? 'đã chọn' : 'đang chọn'}`);
      box.title = p.name;
      return box;
    }));
  }

  // ───── TỔNG KẾT ─────
  const overTitle = el('h2', 'over-title'), overSub = el('p', 'over-sub'), overEnd = el('p', 'over-end'), overCards = el('div', 'over-cards'), overTable = el('div', 'over-table card scroll');
  overTable.id = 'dg-table';
  overTable.hidden = true;
  let results: RunStats[] = [], given = new Map<number, string>();
  const againBtn = btn('primary big', () => h.again(), 'Chơi lại');
  // thắng mà còn chương sau: chủ phòng đi tiếp được, khách chỉ được báo
  const nextBtn = btn('primary big', () => h.next()), overNote = el('p', 'over-note');
  nextBtn.hidden = overNote.hidden = true;
  let ended: { win: boolean; chapter: ChapterId } | null = null;
  function renderOffer() {
    const next = ended?.win ? nextChapter(ended.chapter) : undefined, host = solo || room?.host === me;
    nextBtn.hidden = !next || !host; overNote.hidden = !next;
    againBtn.classList.toggle('primary', nextBtn.hidden);
    if (!next) return;
    text(nextBtn, `Đi tiếp: ${CHAPTERS[next].name}`);
    text(overNote, host ? `Đi tiếp là bắt đầu lượt mới: chọn lại phép, đủ ${soulsOf(next, room?.settings.level ?? 1)} lửa hồn, tính giờ lại từ đầu.` : `Chủ phòng có thể đi tiếp sang ${CHAPTERS[next].name}.`);
  }
  const showTable = (on: boolean) => { overTable.hidden = !on; tableBtn.textContent = on ? 'Ẩn chi tiết' : 'Xem chi tiết'; tableBtn.setAttribute('aria-expanded', String(on)); };
  const tableBtn = btn('', () => showTable(!!overTable.hidden), 'Xem chi tiết');
  tableBtn.setAttribute('aria-controls', 'dg-table');
  const over = el('section', 'screen over', el('header', 'over-head', overTitle, overSub, overEnd, overNote), overTable,
    el('div', 'over-bottom', overCards, el('div', 'row actions', nextBtn, againBtn, btn('big', () => { location.href = '/'; }, 'Về sảnh game'), tableBtn)));
  const COLS: [string, keyof RunStats][] = [['Sát thương', 'dmg'], ['Hồi máu', 'heal'], ['Chịu đòn', 'taken'], ['Hạ gục', 'kills'], ['Bị gục', 'downs'], ['Cứu', 'revives'], ['Phối hợp', 'combos']];
  /** số chạy từ 0 lên; giảm chuyển động thì hiện ngay */
  function countUp(list: [HTMLElement, number][]) {
    for (const [e, v] of list) e.textContent = nf(v);
    if (prefs.calm || reduced() || typeof requestAnimationFrame !== 'function') return;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / 1100));
      for (const [e, v] of list) e.textContent = nf(v * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ───── LỚP PHỦ ─────
  const hudView = createHud();
  let muted = false;
  const tricksView = createTricks(hudView.gone, {
    announce: (title, sub, kind) => api.announce(title, sub, kind),
  });
  const mutedToast = () => api.toast('Bạn đang bị câm, không nhắn tin hay biểu cảm được. Chạm vào đồng đội để đổi.', 'bad');
  const hurtEdge = el('div', 'hurt-edge');
  const toasts = el('div', 'toasts');
  toasts.setAttribute('role', 'status');
  const announcePic = pic('king'), announceTitle = el('strong'), announceSub = el('span'), banner = el('div', 'announce', announcePic, announceTitle, announceSub);
  const offline = el('div', 'offline', 'Mất kết nối, đang nối lại…');
  offline.hidden = banner.hidden = true;
  const feed = el('ul', 'feed');
  const inChat = chatForm('row game-chat card', () => closeChat());
  inChat.box.hidden = true;
  const closeChat = () => { chatOn = false; inChat.box.hidden = true; inChat.input.blur(); };

  const wheelItems = EMOTES.map((n, i) => {
    const art = pic('emote_warrior_0'), a = (i / EMOTES.length) * Math.PI * 2;
    const b = el('span', 'emote', el('span', 'emote-pic', art), el('span', 'emote-name', n));
    b.style.setProperty('--x', `${Math.sin(a) * 9.5}em`);
    b.style.setProperty('--y', `${-Math.cos(a) * 8.5}em`);
    return { b, art };
  });
  const wheel = el('div', 'wheel', el('span', 'wheel-hint', 'Rê chuột rồi thả T'), ...wheelItems.map((w) => w.b));
  wheel.hidden = true;
  let wheelPick = -1;
  addEventListener('pointermove', (e) => {
    if (!wheelOn) return;
    const dx = e.clientX - innerWidth / 2, dy = e.clientY - innerHeight / 2;
    wheelPick = Math.hypot(dx, dy) < 30 ? -1 : (Math.round(Math.atan2(dx, -dy) / ((Math.PI * 2) / EMOTES.length)) + EMOTES.length) % EMOTES.length;
    wheelItems.forEach((w, i) => w.b.classList.toggle('on', i === wheelPick));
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
    const paint = () => { b.textContent = prefs[key] ? 'Bật' : 'Tắt'; b.classList.toggle('on', prefs[key]); b.setAttribute('aria-pressed', String(prefs[key])); };
    paint();
    return setting(label, b);
  };
  function settingsBody() {
    const q: [Quality, string][] = [['low', 'Thấp'], ['medium', 'Vừa'], ['high', 'Cao'], ['ultra', 'Rất cao']];
    const list = q.map(([k, n]) => btn('seg', () => { prefs.quality = k; save(); mark(); }, n));
    const mark = () => list.forEach((b, i) => { b.classList.toggle('on', q[i][0] === prefs.quality); b.setAttribute('aria-pressed', String(q[i][0] === prefs.quality)); });
    mark();
    return [setting('Đồ hoạ', el('div', 'segs', ...list)), slider('Âm lượng chung', 'master'), slider('Nhạc', 'music'), slider('Hiệu ứng', 'sfx'),
      slider('Rung màn hình', 'shake'), toggle('Giảm chuyển động', 'calm'), toggle('Hiện FPS', 'showFps')];
  }
  const KEY_SLOT: Record<string, Slot | 'dash'> = { 'Chuột trái': 'a', 'Chuột phải': 'b', Q: 'q', R: 'r', 'Space, Shift': 'dash' };
  const keyList = () => {
    const cls = room?.players.find((p) => p.id === me)?.cls;
    return el('dl', 'keys', ...KEYS.flatMap(([k, v]) => {
      const s = KEY_SLOT[k];
      let art: HTMLElement | null = null;
      if (cls && s) {
        art = pic(s === 'dash' ? 'dash' : skillPic(cls, s), 'key-pic');
        art.setAttribute('role', 'img');
        art.setAttribute('aria-label', s === 'dash' ? 'Lướt' : CLASSES[cls].skills[s].name);
      }
      return [el('dt', '', art, el('kbd', '', k)), el('dd', '', v)];
    }));
  };
  /** tạm dừng đang mở thì đóng cài đặt quay về nó */
  let paused = false;
  function open(k: 'pause' | 'settings' | 'keys') {
    overlay = k;
    dialog.hidden = false;
    text(dialogTitle, k === 'pause' ? 'Tạm dừng' : k === 'settings' ? 'Cài đặt' : 'Phím điều khiển');
    dialogBody.replaceChildren(...(k === 'settings' ? settingsBody() : k === 'keys' ? [keyList()]
      : [el('p', '', solo ? 'Trận đấu đang dừng chờ bạn.' : 'Đồng đội vẫn đang chiến đấu, quay lại sớm nhé.')]));
    const first = k === 'pause'
      ? btn('primary', () => { close(); h.resume(); }, 'Chơi tiếp')
      : btn('primary back', () => (paused ? open('pause') : close()), 'Xong');
    dialogFoot.replaceChildren(first, ...(k === 'pause' ? [btn('', () => open('settings'), 'Cài đặt'), btn('', () => open('keys'), 'Phím điều khiển'), btn('back', () => { close(); h.leave(); }, 'Rời trận')] : []));
    first.focus?.();
  }
  const close = () => { overlay = null; paused = false; dialog.hidden = true; };

  const curtain = el('div', 'curtain');
  curtain.hidden = true;
  host.replaceChildren(curtain, hudView.tagLayer, hudView.numLayer, hurtEdge, hudView.root, tricksView.root, banner, menu, lobby, loading, draft, over, feed, inChat.box, wheel, dialog, toasts, offline);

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
    chosen: () => ({ ...chosen }),
    screen(s) {
      screen = s;
      if (s !== 'lobby') demo(null);
      for (const [k, v] of Object.entries(pages)) v.hidden = k !== s;
      const inGame = s === 'game' || s === 'draft';
      hudView.root.hidden = hudView.tagLayer.hidden = hudView.numLayer.hidden = tricksView.root.hidden = s !== 'game';
      if (s !== 'game') { tricksView.reset(); muted = false; }
      feed.hidden = !inGame;
      if (!inGame) { closeChat(); banner.hidden = true; hurtEdge.getAnimations?.().forEach((a) => a.cancel()); }
      if (wheelOn) { wheelOn = false; wheel.hidden = true; }
      if (s !== 'draft') draftKey = '';
      if (s === 'lobby' || s === 'over') {
        (s === 'over' ? over : lobby).append(signLayer);
        // bỏ biển của màn trước, khung sau đặt lại theo cảnh
        roomVer++;
        for (const g of signs) g.box.hidden = true;
      }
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
    lan(urls) { lanUrls = urls; roomsHead(); },
    seats,
    relics,
    curtain(on) {
      curtain.getAnimations?.().forEach((a) => a.cancel());
      if (on || curtain.hidden) { curtain.hidden = !on; return; }
      const a = curtain.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
      if (a) a.onfinish = () => { curtain.hidden = true; }; else curtain.hidden = true;
    },
    portraits(p) {
      pics = p;
      for (const c of classCards) paintFace(c.pic, c.id);
      renderCombos();
    },
    room(r, id, isSolo) {
      room = r; me = id; solo = isSolo;
      renderRoom();
    },
    loading(p, floor, name, tip, ch) {
      if (ch !== chapter) pathFor(ch);
      const count = lastFloor(ch), k = Math.max(0, Math.min(1, p)), at = (floor - 1 + k) / count;
      text(loadNum, `Tầng ${floor}`);
      text(loadName, name);
      text(loadTip, tip);
      const art = TIP_PICS.find(([re]) => re.test(tip))?.[1];
      // mẹo về trùm thì hiện mặt trùm của chương này
      setPic(tipPic, (art === 'king' ? CHAPTERS[ch].node : art) ?? 'soul_on');
      loadFill.style.transform = `scaleX(${at})`;
      torch.style.transform = `translateX(${at * 100}%)`;
      nodes.forEach((n, i) => n.classList.toggle('on', i < floor));
      path.setAttribute('aria-label', `Tầng ${floor} trên ${count}`);
    },
    hud(state) { tricksView.hud(state); hudView.hud(state); }, tags: hudView.tags, number: hudView.number,
    toast(msg, kind = 'info') {
      const t = el('div', `toast ${kind}`, msg);
      toasts.append(t);
      while (toasts.children.length > 3) toasts.firstChild!.remove();
      setTimeout(() => t.remove(), 3200);
    },
    announce(title, sub, kind, face, low) {
      text(announceTitle, title); text(announceSub, sub);
      banner.className = `announce ${kind}${low ? ' low' : ''}`;
      const art = face ?? (/nhóm gục/i.test(title) ? 'soul_off' : kind === 'boss' ? CHAPTERS[chapter].node ?? '' : title === 'Giải xong' ? 'soul_on' : '');
      announcePic.hidden = !art;
      if (art) setPic(announcePic, art);
      const ms = kind === 'boss' ? 3200 : 2400;
      banner.style.setProperty('--dur', `${ms}ms`);
      banner.hidden = true; banner.getBoundingClientRect?.(); banner.hidden = false;
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => (banner.hidden = true), ms) as unknown as number;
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
      draftWhisper = !!whisper;
      const key = `${list.join()}|${whisper?.boon ?? ''}`;
      if (key !== draftKey) {
        draftKey = key;
        spots = list.map((id, i) => {
          const b = BOONS[id] ?? { name: id, desc: '' };
          const mate = b.duo ? room?.players.find((p) => p.cls === b.duo && p.id !== me)?.name : undefined;
          let duo: HTMLElement | null = null;
          if (b.duo) {
            const face = el('span', 'port mini', pic(`face_${b.duo}_idle`));
            face.style.setProperty('--c', hex(CLASSES[b.duo].color));
            duo = el('span', 'duo-note', face, `Phép đôi: phối hợp với ${mate ?? CLASSES[b.duo].name}`);
          }
          return spot(i, btn(`boon ${b.duo ? 'duo' : ''}`, () => pick(i),
            el('kbd', '', String(i + 1)), el('strong', '', b.name), el('span', '', b.desc), duo));
        });
        if (whisper) {
          const b = BOONS[whisper.boon] ?? { name: whisper.boon, desc: '' };
          spots.push(spot(3, btn('boon whisper', accept, el('kbd', '', '4'), el('small', '', 'Lời thì thầm, chỉ bạn nghe'),
            el('strong', '', b.name), el('span', '', b.desc),
            el('span', 'whisper-cost', `Cả nhóm mất ${whisper.cost} lửa hồn`), el('span', 'whisper-take', 'Nhận'))));
        }
        draftCards.replaceChildren(...spots.map((q) => q.box));
        // chỗ tạm trước khi cảnh báo vị trí bệ
        spots.forEach((q, n) => place(q, (innerWidth * (n + 0.5)) / spots.length, innerHeight * 0.55, innerWidth / (spots.length + 0.5)));
      }
      for (const q of spots) {
        const on = picked === q.i;
        q.card.classList.toggle('on', on);
        q.card.setAttribute('aria-pressed', String(on));
        q.card.classList.toggle('sunk', picked !== null && !on);
        q.card.disabled = picked !== null;
      }
      // done là danh sách tên đã chọn xong
      renderFaces(done);
      tickDraft();
    },
    over(o, id) {
      text(overTitle, o.win ? 'Chiến thắng!' : 'Cả nhóm đã gục');
      over.classList.toggle('lose', !o.win);
      ended = { win: o.win, chapter: o.chapter };
      renderOffer();
      const ch = CHAPTERS[o.chapter];
      text(overSub, o.win ? `${ch.won} sau ${clock(o.time)}` : `Dừng ở tầng ${o.floor}/${lastFloor(o.chapter)} sau ${clock(o.time)}`);
      const end = endOf(o);
      overEnd.hidden = !end;
      if (end) overEnd.replaceChildren(pic(end.pic), el('span', '', end.text));
      results = o.stats;
      given = titles(o.stats, o.win, fallOf(o));
      roomVer++;
      const sum = (k: keyof RunStats) => o.stats.reduce((n, s) => n + (s[k] as number), 0);
      const counting: [HTMLElement, number][] = [];
      overCards.replaceChildren(...o.stats.map((s, i) => {
        // ba số nổi bật nhất: phần đóng góp lớn nhất trong nhóm; chưa đủ ba thì bù số mặc định, kể cả bằng 0
        const best = COLS.filter(([, k]) => k !== 'downs' && (s[k] as number) > 0)
          .sort((a, b) => (s[b[1]] as number) / sum(b[1]) - (s[a[1]] as number) / sum(a[1]));
        best.push(...COLS.filter((c) => ['dmg', 'kills', 'taken'].includes(c[1]) && !best.includes(c)));
        best.length = 3;
        const face = el('span', 'port', pic(`face_${s.cls}_${o.win ? 'idle' : 'down'}`));
        face.style.setProperty('--c', hex(CLASSES[s.cls].color));
        const card = el('div', `card result${s.id === id ? ' mine' : ''}`,
          el('div', 'row', face, el('span', 'who', el('strong', '', s.name), el('small', '', given.get(s.id)!))),
          el('dl', 'best', ...best.map(([n, k]) => {
            const v = el('dd');
            counting.push([v, s[k] as number]);
            return el('div', '', el('dt', '', n), v);
          })));
        card.style.setProperty('--i', String(i));
        return card;
      }));
      countUp(counting);
      overTable.replaceChildren(el('table', '',
        el('tr', '', el('th', '', 'Người chơi'), ...COLS.map(([n]) => el('th', '', n))),
        ...o.stats.map((s) => el('tr', s.id === id ? 'mine' : '',
          el('td', '', el('strong', '', s.name), el('small', '', CLASSES[s.cls].name)),
          ...COLS.map(([, k]) => el('td', '', nf(s[k] as number)))))));
      showTable(false);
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
      if (on) {
        const cls = room?.players.find((p) => p.id === me)?.cls ?? CLASS_IDS[0];
        wheelPick = -1;
        wheelItems.forEach((w, i) => { w.b.classList.remove('on'); setPic(w.art, `emote_${cls}_${i}`); });
      }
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
