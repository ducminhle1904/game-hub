// Trong trận: HUD (cập nhật mỗi khung, chỉ ghi khi đổi), bảng điểm, bánh xe, tạm dừng, chat.
import type { HudState, UIApi, UIHandlers } from '../contracts.ts';
import type { RoomInfo, RoomPlayer, Team } from '../../../shared/types.ts';
import { ABILITIES, EMOTES, TAUNTS, WEAPONS } from '../../../shared/config.ts';
import { el, button, text, clock } from '@hub/core/ui/dom.ts';
import { isTouch, onInputMode } from '@hub/core/input/mode.ts';
import { TAP_SLOP } from '@hub/core/input/logic.ts';
import { createPad, type Role } from '../touch.ts';
import { icon } from './icons.ts';
import { killName, MODE, PHASE, TEAM, TIPS } from './text.ts';

interface Deps {
  chatForm(cls: string, onDone: () => void): { input: HTMLInputElement; box: HTMLElement };
  openDialog(k: 'help' | 'settings'): void;
  closeDialog(): void;
  mapName(): string;
  isHost(): boolean;
}
const restart = (e: HTMLElement, cls: string) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };

export function createGame(h: UIHandlers, d: Deps) {
  let room: RoomInfo | null = null, me = 0;
  let paused = false, wheelOn = false, visible = false;
  const base = new Map<number, number>();
  let baseRound = -1, baseTeam: Team = 'spec';
  const pad = createPad(h.ctl);
  /** Chạm chỗ `ok` trong e (nhấn và nhả tại chỗ) thì gọi fn. Không dùng click: cú click của lần chạm vừa mở e cũng rơi vào e, và ngón đang giữ cần đi thì trình duyệt không sinh click. */
  function onTap(e: HTMLElement, fn: (at: Element) => void) {
    e.addEventListener('pointerdown', (d) => {
      if (d.pointerType === 'mouse') return;
      // Bảng điểm có thể dựng lại lúc đang chạm: Safari gửi sự kiện nhấc tới phần tử cũ đã gỡ, Chrome gửi tới thứ đang nằm dưới ngón. Nghe cả hai nơi
      const at = d.target as Element, off = new AbortController();
      for (const w of [at, window]) {
        w.addEventListener('pointerup', (v) => { const u = v as PointerEvent; if (u.pointerId !== d.pointerId) return; off.abort(); if (Math.hypot(u.clientX - d.clientX, u.clientY - d.clientY) <= TAP_SLOP) fn(at); }, { signal: off.signal });
        w.addEventListener('pointercancel', (v) => { if ((v as PointerEvent).pointerId === d.pointerId) off.abort(); }, { signal: off.signal });
      }
    });
  }

  // ───── khối HUD ─────
  const phaseIc = el('span', 'phase-ic'), phaseName = el('strong'), roundText = el('small'), timer = el('span', 'timer');
  const pips = el('div', 'pips'), hunters = el('span', 'hunters'), huntersN = el('b'), propsN = el('span', 'props-n'), whistle = el('div', 'whistle chip'), whistleN = el('span');
  hunters.append(icon('hunter'), huntersN);
  whistle.append(icon('taunt'), whistleN);
  const top = el('div', 'hud-top',
    el('div', 'phase-tag', phaseIc, el('span', '', phaseName, roundText)), el('div', 'timer-token', timer),
    el('div', 'left-tag', el('span', 'pip-label', 'Đồ vật còn lại'), pips, propsN, hunters), whistle);

  const disguise = el('strong'), lockIc = el('span', 'lock-ic'), lockText = el('span'), hpFill = el('i'), hpText = el('b'), stFill = el('i'), dashText = el('span');
  const lockChip = el('span', 'chip lock', el('kbd', '', 'Z'), lockIc, lockText);
  const dashChip = el('span', 'chip dash', el('kbd', '', 'Shift'), icon('dash'), dashText);
  const bottom = el('div', 'hud-bottom',
    el('div', 'row disguise', el('span', 'tag', icon('morph'), disguise), lockChip),
    el('div', 'hp', icon('heart'), el('div', 'meter', hpFill), hpText),
    el('div', 'row', el('div', 'meter stamina', stFill), dashChip));

  const weapons = el('div', 'weapons');
  const weaponSlots = WEAPONS.map((w, i) => {
    const ammo = el('b'), ring = el('span', 'ring');
    const box = pad.layer.button('weapon', { label: w.name, onDown: () => h.ctl.press(`Digit${i + 1}`) }, el('kbd', '', i + 1), ring, icon(w.id), el('small', '', w.name), ammo).el;
    weapons.append(box);
    return { box, ammo, ring, n: -1 };
  });
  const tokens = el('div', 'tokens');
  let slots: { id: string; box: HTMLElement; cd: HTMLElement; uses: HTMLElement; p: number; sec: number; n: number }[] = [];
  const right = el('div', 'hud-right', tokens, weapons);

  const promptKey = el('kbd'), promptText = el('span');
  const prompt = el('div', 'prompt', promptKey, promptText);
  const feed = el('ul', 'feed');
  const perf = el('div', 'perf'), pingText = el('span'), fpsText = el('span', 'fps');
  perf.append(icon('wifi'), pingText, fpsText);
  const specName = el('strong');
  const hauntText = el('span'), haunt = el('span', 'chip haunt', el('kbd', '', 'F'), hauntText);
  const specWho = el('span', 'row', icon('spec'), el('span', '', 'Đang theo dõi '), specName);
  const nextBtn = pad.layer.button('btn t-next', { label: 'Đổi người theo dõi', onDown: () => h.ctl.press('LMB') }, icon('swap'), 'Đổi người').el;
  const spectator = el('div', 'spectator', haunt, specWho, el('small', '', 'Chuột trái: đổi người theo dõi'), nextBtn);
  const respawnN = el('b');
  const respawn = el('div', 'card respawn', icon('skull'), el('span', '', 'Hồi sinh sau'), respawnN);

  const blindN = el('b'), blindMap = el('h2'), blindTip = el('p');
  const blind = el('div', 'blind', el('div', 'card', el('span', 'blind-ic', icon('hide')), blindMap, el('span', '', 'Đồ vật đang trốn. Chờ chút…'), blindN, blindTip));

  const log = el('div', 'log');
  const chatBox = d.chatForm('row chat-input', () => closeChat());
  const chatWrap = el('div', 'game-chat', log, chatBox.box);
  chatBox.box.hidden = true;
  chatBox.input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== chatBox.input) closeChat(); }, 150));
  function closeChat() { chatBox.box.hidden = true; chatWrap.classList.remove('open'); chatBox.input.blur(); }

  // ───── hiệu ứng ─────
  const vignette = el('div', 'vignette'), white = el('div', 'white'), marks = el('div', 'marks');
  const annTitle = el('strong'), annSub = el('span');
  const announce = el('div', 'announce', annTitle, annSub);
  // Còn "go" = câu đang hiện, touch.css dựa vào đó để nhường chỗ. Sự kiện hết của câu trước có thể tới sau khi câu mới đã bắt đầu: khi đó hoạt ảnh mới còn chạy, đừng gỡ
  announce.addEventListener('animationend', () => { if (announce.getAnimations().every((a) => a.playState === 'finished')) announce.classList.remove('go'); });
  const banner = el('div', 'banner');
  const podium = el('div', 'veil match');
  const score = el('div', 'veil score');

  // ───── bánh xe ─────
  const wheelItem = (label: string, i: number, n: number, cls: string) => {
    const a = (i / n) * Math.PI * 2;
    const e = el('div', `wheel-item ${cls}`, el('span', '', label));
    e.style.setProperty('--x', Math.sin(a).toFixed(4)); e.style.setProperty('--y', (-Math.cos(a)).toFixed(4));
    return e;
  };
  const tauntEls = TAUNTS.map((t, i) => wheelItem(t, i, TAUNTS.length, 'taunt'));
  const emoteEls = EMOTES.map((t, i) => wheelItem(t, i, EMOTES.length, 'emote'));
  const wheelHint = el('small');
  const wheelEl = el('div', 'wheel', el('div', 'wheel-hub', icon('emote'), wheelHint), ...tauntEls, ...emoteEls);
  onTap(wheelEl, (at) => { pick = at.closest<HTMLElement>('.wheel-item'); api.wheel(false); });
  let pick: HTMLElement | null = null, wx = 0, wy = 0, mx = innerWidth / 2, my = innerHeight / 2;
  addEventListener('mousemove', (e) => {
    const locked = !!document.pointerLockElement;
    mx = locked ? innerWidth / 2 : e.clientX; my = locked ? innerHeight / 2 : e.clientY;
    if (!wheelOn || isTouch()) return;
    if (locked) { wx = Math.max(-300, Math.min(300, wx + e.movementX)); wy = Math.max(-300, Math.min(300, wy + e.movementY)); }
    else { wx = e.clientX - innerWidth / 2; wy = e.clientY - innerHeight / 2; }
    aim();
  });
  function aim() {
    const em = parseFloat(getComputedStyle(wheelEl).fontSize), dist = Math.hypot(wx / 1.25, wy) / em;
    const turn = (Math.atan2(wx / 1.25, -wy) / (Math.PI * 2) + 1) % 1;
    const list = dist < 2.5 ? null : dist < 9 ? emoteEls : tauntEls;
    const next = list ? list[Math.round(turn * list.length) % list.length] : null;
    if (next === pick) return;
    pick?.classList.remove('on'); next?.classList.add('on');
    pick = next;
    if (next) h.sound('hover');
  }

  // ───── tạm dừng ─────
  const stopBtn = button('primary', () => { setPause(false); h.stop(); }, icon('roundEnd'), 'Dừng trận, về sảnh');
  const pauseEl = el('div', 'veil pause', el('div', 'card stack pause-card',
    el('h2', '', 'Tạm dừng'),
    button('teal big', () => { setPause(false); h.resume(); }, icon('play'), 'Tiếp tục'),
    button('', () => d.openDialog('settings'), icon('gear'), 'Cài đặt'),
    button('', () => d.openDialog('help'), icon('help'), 'Cách chơi'),
    button('', () => { setPause(false); h.leave(); }, icon('door'), 'Rời phòng'),
    stopBtn));
  function setPause(on: boolean) {
    paused = on;
    pauseEl.hidden = !on;
    stopBtn.hidden = !d.isHost();
    if (on) closeChat(); else d.closeDialog();
    h.sound(on ? 'open' : 'back');
  }

  const hudEl = el('div', 'hud', top, feed, perf, bottom, right, prompt, spectator, respawn);
  // ───── chạm: hàng nút góc trên và tâm ngắm ─────
  const util = (cls: string, label: string, ic: string, onUp: () => void) => pad.layer.button(`t-btn ${cls}`, { label, onUp: (cut) => { if (!cut) onUp(); } }, icon(ic)).el;
  const chatBtn = util('t-chat', 'Trò chuyện', 'chat', () => {});
  // iPhone chỉ bật bàn phím ảo khi focus() nằm ngay trong touchend
  chatBtn.addEventListener('touchend', (e) => { e.preventDefault(); h.openChat(); });
  const utils = el('div', 'utils', util('t-pause', 'Tạm dừng', 'pause', () => h.pause()), util('t-score', 'Bảng điểm', 'list', () => h.scoreboard(true)), chatBtn, util('t-emote', 'Biểu cảm', 'emote', () => h.wheel()));
  onTap(score, () => h.scoreboard(false));
  const cross = el('div', 'cross');
  let role: Role | '' = '', crossX = -1, crossY = -1;
  function touchHud(s: HudState) {
    const next: Role = s.alive && s.team !== 'spec' ? s.team : 'watch';
    if (next !== role) { role = next; pad.role(next); root.dataset.role = next; }
    pad.layer.enable(!s.blind && s.phase !== 'matchEnd' && !api.busy());
    if (s.team === 'hunter' && (h.ctl.mx !== crossX || h.ctl.my !== crossY)) { crossX = h.ctl.mx; crossY = h.ctl.my; cross.style.transform = `translate(${crossX}px,${crossY}px)`; }
    if (s.use !== c.use) { c.use = s.use; pad.use(s.use); }
  }
  /** chữ nào nhắc phím hay chuột thì đổi theo cách đang chơi */
  function wording() { text(wheelHint, isTouch() ? 'Chạm để chọn' : 'Thả T để chọn'); c.haunt = -2; }

  const root = el('section', 'screen game', pad.layer.root, vignette, blind, cross, hudEl, banner, announce, marks, podium, utils, chatWrap, score, wheelEl, white, pauseEl);
  for (const e of [haunt, prompt, spectator, respawn, blind, banner, podium, score, wheelEl, pauseEl, whistle]) e.hidden = true;

  /** con trỏ trên #view: tâm ngắm cho thợ săn, mũi tên tròn cho đồ vật */
  function cursor(team: Team | null) {
    document.body.classList.toggle('team-hunter', team === 'hunter');
    document.body.classList.toggle('team-prop', team === 'prop');
  }

  // ───── cập nhật mỗi khung ─────
  const c = {
    phase: '', team: '' as Team | '', alive: true, time: -1, round: -1, mode: '', total: -1, left: -1, hunters: -1, whistle: -1,
    hp: -1, mhp: -1, disguise: undefined as string | null | undefined, locked: null as boolean | null, weapon: -1, reload: -1,
    st: -1, dash: -1, haunt: -1, use: null as string | null, pkey: '', ptext: '', pok: false, pon: false, spec: null as string | null, blind: false, respawn: -1, ping: -1, fps: -1,
  };

  onInputMode(wording); wording();

  /** ô kỹ năng tạo một lần rồi dùng lại: mỗi ô là một nút của lớp chạm */
  const tokenOf = new Map<string, (typeof slots)[number]>();
  function buildTokens(a: HudState['abilities']) {
    slots = a.map((x) => {
      const old = tokenOf.get(x.id); if (old) return old;
      const cd = el('b', 'cd'), uses = el('span', 'uses');
      const kids = [el('span', 'face', icon(x.id), cd), el('kbd', '', x.key), uses, el('small', '', x.name)], code = `Key${ABILITIES[x.id].key}`;
      const box = (x.id === 'flash' ? pad.throwButton('token', x.name, code, ...kids)
        : pad.layer.button('token', x.id === 'taunt' ? { label: x.name, onUp: (cut) => { if (!cut) h.wheel(); } } : { label: x.name, onDown: () => h.ctl.press(code) }, ...kids)).el;
      box.title = x.desc;
      const slot = { id: x.id as string, box, cd, uses, p: -1, sec: -1, n: -2 };
      tokenOf.set(x.id, slot);
      return slot;
    });
    tokens.replaceChildren(...slots.map((s) => s.box));
  }

  function hud(s: HudState) {
    touchHud(s);
    const phaseNew = s.phase !== c.phase;
    if (phaseNew) {
      c.phase = s.phase;
      text(phaseName, PHASE[s.phase]);
      phaseIc.replaceChildren(icon(s.phase));
      top.dataset.phase = s.phase;
      phaseChanged(s);
    }
    if (s.team !== c.team || s.alive !== c.alive) {
      c.team = s.team; c.alive = s.alive;
      root.dataset.team = s.team;
      const playing = s.alive && s.team !== 'spec';
      cursor(playing ? s.team : null);
      bottom.hidden = right.hidden = !playing;
      weapons.hidden = s.team !== 'hunter';
      bottom.querySelector<HTMLElement>('.disguise')!.hidden = s.team !== 'prop';
    }
    const t = Math.max(0, Math.ceil(s.timeLeft));
    if (t !== c.time) {
      c.time = t;
      text(timer, clock(t));
      top.classList.toggle('low', s.phase === 'hunt' && t <= 30);
      if (s.blind) text(blindN, String(t));
    }
    if (s.round !== c.round || s.mode !== c.mode) {
      c.round = s.round; c.mode = s.mode;
      text(roundText, `Vòng ${s.round}/${s.rounds} · ${MODE[s.mode][0]}`);
    }
    if (s.propsTotal !== c.total || s.propsLeft !== c.left) {
      if (s.propsTotal !== c.total) pips.replaceChildren(...Array.from({ length: s.propsTotal }, () => icon('prop', 'pip')));
      c.total = s.propsTotal; c.left = s.propsLeft;
      for (let i = 0; i < pips.children.length; i++) pips.children[i].classList.toggle('gone', i >= s.propsLeft);
      propsN.replaceChildren(icon('prop'), `${s.propsLeft}/${s.propsTotal}`);
    }
    if (s.huntersLeft !== c.hunters) { c.hunters = s.huntersLeft; text(huntersN, String(s.huntersLeft)); }
    const wh = Math.ceil(s.whistleIn);
    if (wh !== c.whistle) { c.whistle = wh; whistle.hidden = wh <= 0; if (wh > 0) text(whistleN, `Huýt sáo sau ${wh}s`); }

    const hp = Math.max(0, Math.ceil(s.hp));
    if (hp !== c.hp || s.mhp !== c.mhp) {
      c.hp = hp; c.mhp = s.mhp;
      hpFill.style.transform = `scaleX(${Math.min(1, hp / (s.mhp || 1))})`;
      text(hpText, `${hp}/${s.mhp}`);
      bottom.classList.toggle('hurt', hp <= s.mhp * 0.3);
    }
    if (s.disguise !== c.disguise) { c.disguise = s.disguise; text(disguise, s.disguise ?? 'Hình người'); }
    if (s.locked !== c.locked) {
      c.locked = s.locked;
      lockIc.replaceChildren(icon(s.locked ? 'lock' : 'unlock'));
      text(lockText, s.locked ? 'Đã khoá' : 'Tự do');
      lockChip.classList.toggle('ok', s.locked);
      pad.locked(s.locked);
    }
    const st = Math.round(s.stamina * 100);
    if (st !== c.st) { c.st = st; stFill.style.transform = `scaleX(${st / 100})`; }
    const dash = Math.ceil(s.dashLeft);
    if (dash !== c.dash) { c.dash = dash; text(dashText, dash > 0 ? `${dash}s` : 'Lướt'); dashChip.classList.toggle('ok', dash <= 0); pad.dash(dash); }

    if (s.team === 'hunter') {
      const rl = Math.round(s.reload * 60);
      if (s.weapon !== c.weapon || rl !== c.reload) {
        c.weapon = s.weapon; c.reload = rl;
        for (let i = 0; i < weaponSlots.length; i++) {
          const on = i === s.weapon;
          weaponSlots[i].box.classList.toggle('sel', on); // lớp chạm giữ 'on' cho nút đang bị nhấn
          weaponSlots[i].ring.style.setProperty('--p', on ? String(rl / 60) : '0');
          weaponSlots[i].box.classList.toggle('reloading', on && rl > 0);
        }
      }
      for (let i = 0; i < weaponSlots.length; i++) {
        const w = weaponSlots[i], n = s.ammo[i] ?? 0;
        if (n !== w.n) { w.n = n; text(w.ammo, String(n)); w.box.classList.toggle('empty', n === 0); }
      }
    }

    let same = slots.length === s.abilities.length;
    for (let i = 0; same && i < slots.length; i++) same = slots[i].id === s.abilities[i].id;
    if (!same) buildTokens(s.abilities);
    for (let i = 0; i < slots.length; i++) {
      const a = s.abilities[i], k = slots[i];
      const p = a.left > 0 && a.total > 0 ? Math.ceil((a.left / a.total) * 72) : 0;
      const sec = Math.ceil(a.left);
      if (p !== k.p) { k.p = p; k.box.style.setProperty('--p', String(Math.min(1, p / 72))); k.box.classList.toggle('cooling', p > 0); }
      if (sec !== k.sec) { k.sec = sec; text(k.cd, sec > 0 ? String(sec) : ''); }
      if (a.uses !== k.n) { k.n = a.uses; k.uses.hidden = a.uses < 0; text(k.uses, String(a.uses)); k.box.classList.toggle('spent', a.uses === 0); }
    }

    const q = s.prompt;
    if (!q) { if (c.pon) { c.pon = false; prompt.hidden = true; } }
    else if (!c.pon || q.key !== c.pkey || q.text !== c.ptext || q.ok !== c.pok) {
      c.pon = true; c.pkey = q.key; c.ptext = q.text; c.pok = q.ok;
      prompt.hidden = false;
      text(promptKey, q.key); text(promptText, q.text);
      prompt.classList.toggle('no', !q.ok);
    }
    const hc = s.ghost ? Math.ceil(s.ghost.cd) : -1;
    if (s.spectating !== c.spec || hc !== c.haunt) {
      c.spec = s.spectating; c.haunt = hc;
      spectator.hidden = !s.spectating && hc < 0; specWho.hidden = !s.spectating; text(specName, s.spectating ?? '');
      haunt.hidden = hc < 0; text(hauntText, hc > 0 ? `Ám lại sau ${hc}s` : isTouch() ? 'Chạm một món đồ để ám' : 'F: ám món đang trỏ'); haunt.classList.toggle('ok', hc === 0);
    }
    if (s.blind !== c.blind) {
      c.blind = s.blind; blind.hidden = !s.blind;
      root.classList.toggle('blinded', s.blind);
      if (s.blind) { text(blindMap, d.mapName()); text(blindTip, TIPS[s.round % TIPS.length]); text(blindN, String(t)); }
    }
    const rs = Math.ceil(s.respawn);
    if (rs !== c.respawn) { c.respawn = rs; respawn.hidden = rs <= 0; text(respawnN, String(rs)); }
    const ping = Math.round(s.ping), fps = Math.round(s.fps);
    if (ping !== c.ping) { c.ping = ping; text(pingText, `${ping} ms`); }
    if (fps !== c.fps) { c.fps = fps; text(fpsText, `${fps} FPS`); }
  }

  // ───── tổng kết ─────
  function table(players: RoomPlayer[]) {
    const head = ['#', 'Người chơi', 'Phe', 'Điểm', 'Hạ', 'Tìm ra', 'Sống sót', 'Ping'];
    const sorted = [...players].sort((a, b) => b.score - a.score);
    return el('table', '', el('thead', '', el('tr', '', ...head.map((x) => el('th', '', x)))),
      el('tbody', '', ...sorted.map((p, i) => el('tr', `${p.team} ${p.id === me ? 'mine' : ''} ${p.alive ? '' : 'dead'}`,
        el('td', '', i + 1),
        el('td', 'name', p.alive ? null : icon('skull'), p.name, p.bot && icon('bot')),
        el('td', '', icon(p.team), TEAM[p.team]),
        el('td', '', p.score), el('td', '', p.kills), el('td', '', p.finds), el('td', '', p.survived),
        el('td', '', p.bot ? '–' : p.ping)))));
  }
  function renderScore() {
    if (!room) return;
    score.replaceChildren(el('div', 'card', el('div', 'row between', el('h2', '', 'Bảng điểm'), el('small', 'tap-close', 'Chạm để đóng')), el('div', 'scroll', table(room.players))));
  }
  function renderMatch() {
    if (!room) return;
    const s = [...room.players].sort((a, b) => b.score - a.score);
    const best = (f: (p: RoomPlayer) => number) => room!.players.reduce<RoomPlayer | null>((a, p) => (f(p) > 0 && (!a || f(p) > f(a)) ? p : a), null);
    const award = (ic: string, title: string, p: RoomPlayer | null, note: (p: RoomPlayer) => string) =>
      p && el('div', 'award', icon(ic), el('span', '', el('small', '', title), el('strong', '', p.name), el('small', '', note(p))));
    podium.replaceChildren(el('div', 'card',
      el('h2', '', 'Chung cuộc'),
      el('div', 'podium', ...[1, 0, 2].map((i) => s[i] && el('div', `step p${i + 1}`, i === 0 && icon('crown'), el('strong', '', s[i].name), el('span', '', `${s[i].score} điểm`), el('b', '', i + 1)))),
      el('div', 'awards',
        award('hunter', 'Thợ săn xuất sắc', best((p) => p.kills + p.finds), (p) => `${p.kills} hạ · ${p.finds} tìm ra`),
        award('prop', 'Trốn giỏi nhất', best((p) => p.survived), (p) => `${p.survived} vòng sống sót`)),
      el('div', 'scroll', table(room.players))));
  }
  function phaseChanged(s: HudState) {
    banner.hidden = !(s.phase === 'roundEnd' && room?.phase === 'roundEnd' && room.last);
    if (!banner.hidden) renderBanner();
    podium.hidden = s.phase !== 'matchEnd';
    hudEl.hidden = s.phase === 'matchEnd';
    if (!podium.hidden) renderMatch();
  }
  function renderBanner() {
    const r = room!, l = r.last!;
    banner.className = `banner ${l.winner}`;
    let mvp: RoomPlayer | null = null, best = 0;
    for (const p of r.players) {
      const gain = p.score - (base.get(p.id) ?? p.score);
      if (gain > best) { best = gain; mvp = p; }
    }
    // máy chủ chọn thợ săn ngẫu nhiên, ưu tiên người săn ít: chỉ gợi ý
    const next = r.round >= r.settings.rounds ? null
      : baseTeam === 'hunter' ? ['prop', 'Vòng sau: nhiều khả năng bạn làm Đồ vật']
      : baseTeam === 'prop' ? ['hunter', 'Vòng sau: có thể tới lượt bạn đi săn']
      : ['spec', 'Bạn sẽ vào chơi từ vòng sau'];
    banner.replaceChildren(
      el('div', 'banner-head', icon(l.winner), el('span', '', el('strong', '', l.winner === 'prop' ? 'Đồ vật thắng!' : 'Thợ săn thắng!'), el('small', '', l.reason))),
      ...(mvp ? [el('div', 'banner-row mvp', icon('crown'), el('span', '', 'MVP vòng này'), el('b', '', mvp.name), el('span', 'chip', `+${best} điểm`))] : []),
      ...(next ? [el('div', 'banner-row next', icon(next[0]), next[1])] : []));
  }

  const api = {
    el: root,
    visible(on: boolean) {
      root.hidden = !on;
      if (visible === on) return;
      visible = on;
      pad.layer.enable(false);
      // vào/ra trận: xoá mọi thứ còn treo
      paused = wheelOn = false;
      pauseEl.hidden = score.hidden = wheelEl.hidden = banner.hidden = podium.hidden = true;
      feed.replaceChildren(); log.replaceChildren(); marks.replaceChildren();
      announce.classList.remove('go'); vignette.classList.remove('go'); white.classList.remove('go');
      closeChat();
      c.phase = ''; c.team = '';
      cursor(null);
    },
    room(r: RoomInfo, id: number) {
      room = r; me = id;
      // mốc điểm đầu vòng để tính MVP (điểm tăng trong vòng)
      if (r.phase === 'lobby') baseRound = -1;
      else if ((r.phase === 'hide' || r.phase === 'hunt') && r.round !== baseRound) {
        baseRound = r.round;
        base.clear();
        for (const p of r.players) base.set(p.id, p.score);
        baseTeam = r.players.find((p) => p.id === id)?.team ?? 'spec';
      }
      if (!score.hidden) renderScore();
      if (!podium.hidden) renderMatch();
      if (c.phase === 'roundEnd' && r.phase === 'roundEnd' && r.last) { banner.hidden = false; renderBanner(); }
    },
    hud,
    feed(k: Parameters<UIApi['feed']>[0]) {
      const li = el('li', '',
        k.killer !== null && el('b', k.killerTeam, k.killer),
        el('span', 'how', icon(WEAPONS.some((w) => w.id === k.how) ? k.how : 'skull'), killName(k.how)),
        el('b', k.victimTeam, k.victim));
      feed.append(li);
      while (feed.children.length > 5) feed.firstChild!.remove();
      setTimeout(() => li.remove(), 6000);
    },
    announce(title: string, sub: string, kind: 'prop' | 'hunter' | 'neutral') {
      text(annTitle, title); text(annSub, sub);
      announce.dataset.kind = kind;
      restart(announce, 'go');
    },
    hitmarker(dmg: number, kill: boolean) {
      const m = el('div', `mark ${kill ? 'kill' : ''}`, el('i'), el('b', '', Math.round(dmg)));
      m.style.left = `${isTouch() ? h.ctl.mx : mx}px`; m.style.top = `${isTouch() ? h.ctl.my : my}px`;
      marks.append(m);
      while (marks.children.length > 6) marks.firstChild!.remove();
      setTimeout(() => m.remove(), 700);
    },
    hurt(amount: number, angle: number | null) {
      vignette.classList.toggle('all', angle === null);
      vignette.style.setProperty('--a', `${angle ?? 0}rad`);
      vignette.style.setProperty('--k', String(Math.min(1, 0.45 + amount / 60)));
      restart(vignette, 'go');
    },
    flash(sec: number) {
      white.style.animationDuration = `${sec}s`;
      restart(white, 'go');
    },
    chat(name: string, msg: string, mine: boolean) {
      const p = el('p', mine ? 'mine' : '', el('b', '', `${name}: `), msg);
      log.append(p);
      while (log.children.length > 30) log.firstChild!.remove();
      log.scrollTop = log.scrollHeight;
      setTimeout(() => p.classList.add('old'), 8000);
    },
    scoreboard(show: boolean) {
      if (show === !score.hidden) return;
      score.hidden = !show;
      if (show) renderScore();
    },
    wheel(show: boolean) {
      if (show === wheelOn) return;
      if (show && (paused || !visible)) return;
      wheelOn = show;
      wheelEl.hidden = !show;
      if (show) { wx = wy = 0; pick?.classList.remove('on'); pick = null; h.sound('open'); return; }
      if (!pick) return;
      const t = tauntEls.indexOf(pick as HTMLDivElement);
      if (t >= 0) h.taunt(t); else h.emote(emoteEls.indexOf(pick as HTMLDivElement));
    },
    pause() {
      if (wheelOn) { wheelOn = false; wheelEl.hidden = true; }
      setPause(!paused);
      return paused;
    },
    busy: () => paused || wheelOn || !chatBox.box.hidden,
    openChat() {
      if (paused) return;
      chatBox.box.hidden = false;
      chatWrap.classList.add('open');
      if (isTouch()) { chatBox.input.focus(); return; }
      // chờ hết sự kiện phím Enter đang mở ô chat
      setTimeout(() => chatBox.input.focus(), 0);
    },
  };
  return api;
}
