// Giao diện chơi chung: sảnh, HUD phòng, kéo cùng, trùm của đảo, bỏ phiếu, chat, thẻ cá. update() chỉ chạm DOM khi giá trị đổi.
import './coop.css';
import type { CoopUi, CoopUiEvents, CoopHud, Mate } from './contracts.ts';
import { MATE_COLORS } from './contracts.ts';
import type { GiantAction, GiantState } from '../../shared/coop.ts';
import { GIANTS, STREAK, rankOf } from '../../shared/coop.ts';
import type { FishAction, Words } from '../contracts.ts';
import { SPECIES } from '../sim/data.ts';
import { ISLES } from '../sim/island.ts';
import { ICON, fishSvg } from '../ui/icons.ts';
import { isTouch, onInputMode } from '@hub/core/input/mode.ts';
import { el, num, kbd, both, onTap, put } from '../ui/util.ts';
import { createLobby, DOWN, renderInvite } from './ui-lobby.ts';
import { createJobsHud } from './ui-jobs.ts';

/** Dây bắt đầu mòn, khớp với sim/fight.ts. */
const RED = 0.72;
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const DOING = { walk: 'đang dạo', charge: 'đang quăng', wait: 'chờ cá cắn', fight: 'đang kéo cá!', help: 'đang kéo cùng', dig: 'đang đào', busy: 'đang bận' } as const;
type Tone = 'go' | 'stop' | 'idle';
type Cue = [text: string, tone: Tone];
const doing = (m: Mate, crate: boolean, boss: string) => (m.away ? 'mất kết nối' : m.aboard && m.k === 'walk' ? 'đi thuyền' : m.k !== 'giant' ? DOING[m.k] : crate ? 'kéo thùng' : `đấu ${boss}`);

function helpCue(action: FishAction, warn: FishAction | null, tension: number): Cue {
  if (tension > RED) return ['THẢ!', 'stop'];
  const wild = (a: FishAction) => a === 'pull' || a === 'dive' || a === 'puff' || a === 'jump' || a === 'thrash';
  if (wild(action)) return ['THẢ!', 'stop'];
  if (warn && wild(warn)) return ['SẮP VÙNG!', 'idle'];
  return ['CUỐN!', 'go'];
}

const SOON: Record<GiantAction, string> = { roll: 'Nó sắp nằm yên', lunge: 'Nó sắp lao tới!', dive: 'Nó sắp lặn!', heave: 'Sắp phải cùng kéo!', tired: 'Nó sắp đuối', freeze: 'Nó sắp phà băng!', heat: 'Dây sắp nóng!', turn: 'Nó sắp xoay mình!' };
const upper = (s: string) => s.toLocaleUpperCase('vi');
const side = (dir: number) => (dir < 0 ? 'TRÁI' : 'PHẢI'), sideKey = (dir: number) => (dir < 0 ? 'GIỮ A' : 'GIỮ D');
/** Lời báo trước. Đòn riêng nói rõ vai của mình để còn một giây mà chuẩn bị. */
function soonCue(action: GiantAction, g: GiantState, me: number, victim: string): Words {
  const mine = g.target === me, alone = g.lines.length < 2, who = upper(victim);
  if (action === 'freeze') return !mine ? `SẮP ĐÓNG BĂNG ${who}, CHUẨN BỊ NHẤP!` : alone ? 'SẮP ĐÓNG BĂNG, CHUẨN BỊ NHẤP!' : 'BẠN SẮP BỊ ĐÓNG BĂNG, CHUẨN BỊ BUÔNG!';
  if (action === 'heat') return mine ? 'DÂY SẮP NÓNG, BẠN CUỐN TRƯỚC!' : `DÂY SẮP NÓNG, ${who} CUỐN TRƯỚC!`;
  if (action === 'turn') return { keys: `SẮP XOAY! CHUẨN BỊ GHÌ ${side(g.dir)} (${sideKey(g.dir)})`, touch: `SẮP XOAY! CHUẨN BỊ ĐẨY CẦN ẢO SANG ${side(g.dir)}` };
  return SOON[action];
}
function giantCue(g: GiantState, me: number, victim: string, tension: number): [Words, Cue[1]] {
  const { action, target } = g;
  if (action === 'freeze') {
    if (g.lines.length < 2) return [{ keys: 'NHẤP CHUỘT ĐẬP BĂNG!', touch: 'NHẤP NÚT CUỐN ĐẬP BĂNG!' }, 'go'];
    return target === me ? ['BẠN BỊ ĐÓNG BĂNG, BUÔNG TAY!', 'stop'] : [{ keys: `NHẤP CHUỘT ĐẬP BĂNG CHO ${upper(victim)}!`, touch: `NHẤP NÚT CUỐN ĐẬP BĂNG CHO ${upper(victim)}!` }, 'go'];
  }
  if (action === 'heat') return target === me ? ['TỚI NHỊP BẠN, CUỐN!', 'go'] : [target ? `DÂY NÓNG, THẢ! TỚI NHỊP ${upper(victim)}` : 'DÂY NÓNG, CẢ NHÓM THẢ!', 'stop'];
  if (action === 'turn') return [{ keys: `GHÌ SANG ${side(g.dir)}! (${sideKey(g.dir)})`, touch: `ĐẨY CẦN ẢO SANG ${side(g.dir)}!` }, 'go'];
  if (action === 'lunge') return target === me ? ['NÓ LAO VÀO BẠN, THẢ RA!', 'stop'] : [target ? `NÓ LAO VÀO ${upper(victim)}, KÉO MẠNH!` : 'NÓ LAO TỚI!', 'go'];
  if (action === 'dive') return ['NÓ LẶN, CẢ NHÓM THẢ!', 'stop'];
  if (action === 'heave') return ['CẢ NHÓM CÙNG KÉO!', 'go'];
  if (tension > RED) return ['DÂY CĂNG, THẢ!', 'stop'];
  return action === 'tired' ? ['NÓ ĐUỐI, KÉO MẠNH!', 'go'] : ['CUỐN DÂY', 'idle'];
}

export function createCoopUi(root: HTMLElement, ev: CoopUiEvents): CoopUi {
  const ui = el(root, 'div', 'ui coop');
  const hud = el(ui, 'div', 'co-hud off');

  // ─── Cột trái: người trong phòng, chuỗi cá, thanh gọi mực ───
  const left = el(hud, 'div', 'co-left', `<div class="co-box"><div class="co-rhead"><b class="co-code"></b><span class="co-ping off"></span></div><ul class="co-roster" aria-label="Người trong phòng"></ul></div>
    ${DOWN}
    <div class="co-box co-streak off"><div class="co-rhead"><b></b><span>mỗi bậc +${Math.round(STREAK.bonus * 100)}% xu</span></div><i class="co-bar"><em></em></i></div>
    <div class="co-box co-meter off"><span></span><i class="co-bar" role="meter" aria-valuemin="0" aria-valuemax="100"><em></em></i></div>`);
  const q = <T extends Element = HTMLElement>(p: Element, s: string) => p.querySelector<T>(s)!;
  const codeEl = q(left, '.co-code'), pingEl = q(left, '.co-ping'), roster = q(left, '.co-roster');
  const streakEl = q(left, '.co-streak'), streakN = q(streakEl, 'b'), streakBar = q(streakEl, 'em');
  const meterEl = q(left, '.co-meter'), meterBar = q(meterEl, 'em'), meterRole = q(meterEl, '.co-bar'), meterName = q(meterEl, 'span');

  const jobs = createJobsHud(left, hud);

  // ─── Kéo cùng ───
  const help = el(hud, 'div', 'co-action co-help off', `<p class="co-cue" role="status" aria-live="assertive"></p>
    <div class="co-box"><b class="co-who"></b><div class="co-gauge"><span>Sức căng</span><i class="co-bar co-tension"><em></em><u></u></i><span>Sức cá</span><i class="co-bar co-stam"><em></em></i></div>
    <small>${both(`Giữ ${ICON.mouse} để cuốn, nhả để thả`, 'Giữ nút Cuốn, nhả để thả')}</small></div>`);
  const helpCueEl = q(help, '.co-cue'), helpWho = q(help, '.co-who'), helpTension = q(help, '.co-tension em'), helpStam = q(help, '.co-stam em');

  // ─── Trùm của đảo: tên đặt theo đảo ở update ───
  const giant = el(hud, 'div', 'co-giant off', `<div class="co-hp"><div class="co-rhead"><b></b><span class="co-phase"></span><span class="co-time"></span></div><i class="co-bar" role="meter"><em></em></i></div>
    <p class="co-cue" role="status" aria-live="assertive"><i class="co-fill off"></i><span></span></p>
    <i class="co-bar co-heave off" aria-label="Tiến độ gỡ đòn"><em></em></i>`);
  const bossName = q(giant, '.co-hp b'), hpRole = q(giant, '.co-hp .co-bar'), phaseEl = q(giant, '.co-phase'), timeEl = q(giant, '.co-time'), hpBar = q(giant, '.co-hp em'), gCue = q(giant, '.co-cue'), gFill = q(gCue, '.co-fill'), gText = q(gCue, 'span'), heave = q(giant, '.co-heave'), heaveBar = q(heave, 'em');
  const line = el(hud, 'div', 'co-action co-line off', `<div class="co-box"><b>Dây của bạn</b><div class="co-gauge"><span>Sức căng</span><i class="co-bar co-tension"><em></em><u></u></i><span>Độ mòn</span><i class="co-bar co-wear"><em></em></i></div></div>`);
  const lineTension = q(line, '.co-tension em'), lineWear = q(line, '.co-wear em');

  // ─── Phiếu đi đảo ───
  const vote = el(hud, 'div', 'co-box co-vote off', `<p class="co-ask"></p><div class="co-rhead"><span class="co-yes"></span><b class="co-left-s"></b></div><p class="co-keys"></p>`);
  vote.setAttribute('role', 'status');
  onTap(vote, (t) => { const b = t.closest<HTMLElement>('[data-v]'); if (b) ev.vote(b.dataset.v === '1'); });
  const askEl = q(vote, '.co-ask'), yesEl = q(vote, '.co-yes'), secEl = q(vote, '.co-left-s'), keysEl = q(vote, '.co-keys');

  // ─── Chat, thẻ cá ───
  const chat = el(ui, 'div', 'co-chat', `<ul aria-live="polite"></ul><input type="text" class="off" maxlength="120" autocomplete="off" aria-label="Chat" enterkeyhint="send"><button type="button" class="btn primary" data-a="send">Gửi</button><button type="button" class="btn" data-a="shut">Đóng</button>`);
  const log = q(chat, 'ul'), input = q<HTMLInputElement>(chat, 'input');
  const cards = el(ui, 'div', 'co-cards');
  // Màn cảm ứng chật: thẻ cá xếp chung cột với thông báo cho khỏi đè nhau
  const seat = () => ((isTouch() && root.querySelector('.notices')) || ui).append(cards);
  onInputMode(seat); seat();
  const lobby = createLobby(ui, ev);

  const closeChat = () => { input.value = ''; input.classList.add('off'); chat.classList.remove('typing'); input.blur(); };
  input.onblur = () => { input.classList.add('off'); chat.classList.remove('typing'); };
  const send = () => { const t = input.value.trim(); closeChat(); if (t) ev.chat(t); };
  // giữ con trỏ ở ô chữ khi chạm nút, không thì ô đóng trước khi nút kịp nhận
  for (const [a, run] of [['send', send], ['shut', closeChat]] as const) { const b = q<HTMLButtonElement>(chat, `[data-a=${a}]`); b.onmousedown = (e) => e.preventDefault(); b.onclick = run; }
  input.onkeydown = (e) => {
    e.stopPropagation();
    if (e.isComposing) return; // bộ gõ tiếng Việt đang ghép chữ
    if (e.key === 'Enter') send();
    else if (e.key === 'Escape') closeChat();
  };

  const last: Record<string, unknown> = {};
  const changed = (k: string, v: unknown) => { if (last[k] === v) return false; last[k] = v; return true; };
  const show = (k: string, e: Element, on: boolean) => { if (changed(k, on)) e.classList.toggle('off', !on); };
  const bar = (k: string, e: HTMLElement, v: number) => { const p = Math.round(Math.min(1, Math.max(0, v)) * 200); if (changed(k, p)) e.style.transform = `scaleX(${p / 200})`; };
  const txt = (k: string, e: Element, v: string) => { if (changed(k, v)) e.textContent = v; };
  let rows: { dot: HTMLElement; name: HTMLElement; rank: HTMLElement; what: HTMLElement }[] = [];
  let inRoom = false;

  function update(s: CoopHud) {
    txt('code', codeEl, `Phòng ${s.room.code}`);
    show('ping', pingEl, s.up && s.ping > 150);
    if (s.up && s.ping > 150) txt('pingV', pingEl, `chậm ${Math.round(s.ping / 10) * 10} ms`);
    // menu tạm dừng che HUD nên có lời báo riêng, cạnh nút Rời phòng
    if (changed('down', !s.up)) for (const e of root.querySelectorAll('.co-down')) e.classList.toggle('off', s.up);

    const boss = GIANTS[s.room.isle], players = s.room.players;
    if (changed('boss', boss.kind)) {
      bossName.textContent = boss.name; meterName.textContent = `Gọi ${boss.short}`;
      meterRole.setAttribute('aria-label', `Thanh gọi ${boss.short}`); hpRole.setAttribute('aria-label', `Máu ${boss.short}`);
    }
    if (changed('rows', players.length)) {
      roster.textContent = '';
      rows = players.map(() => {
        const li = el(roster, 'li', '', '<i></i><span><b></b><em></em></span><small></small>');
        return { dot: q(li, 'i'), name: q(li, 'b'), rank: q(li, 'em'), what: q(li, 'small') };
      });
      for (const k in last) if (k.startsWith('r:')) delete last[k];
    }
    for (let i = 0; i < players.length; i++) {
      const p = players[i], r = rows[i];
      let m: Mate | undefined;
      for (const x of s.mates) if (x.id === p.id) m = x;
      const what = p.id === s.me ? 'bạn' : p.away ? 'mất kết nối' : m ? doing(m, s.job?.k === 'crate', boss.short) : '';
      const crew = p.id === s.me ? s.crew : m?.crew;
      if (changed(`r:c${i}`, i)) r.dot.style.background = hex(MATE_COLORS[i % MATE_COLORS.length]);
      txt(`r:n${i}`, r.name, p.name);
      txt(`r:k${i}`, r.rank, crew === undefined ? '' : rankOf(crew));
      txt(`r:w${i}`, r.what, what);
      if (changed(`r:a${i}`, p.away)) r.what.parentElement!.classList.toggle('away', p.away);
    }

    const streakLeft = s.streakEnds - s.now, streaking = s.streak > 0 && streakLeft > 0;
    show('streak', streakEl, streaking);
    if (streaking) { txt('streakN', streakN, `Chuỗi cá ×${s.streak}`); bar('streakT', streakBar, streakLeft / STREAK.sec); }
    // thanh chỉ đầy khi có từ 2 người
    show('meter', meterEl, players.length > 1 && !s.giant);
    bar('meterV', meterBar, s.meter);
    if (changed('meterA', Math.round(s.meter * 100))) meterRole.setAttribute('aria-valuenow', String(Math.round(s.meter * 100)));

    const h = s.helping;
    show('help', help, !!h && !s.giant);
    if (h) {
      txt('who', helpWho, `Kéo cùng ${h.name}`);
      bar('ht', helpTension, h.f.tension); bar('hs', helpStam, h.f.stamina);
      const [t, tone] = helpCue(h.f.action, h.f.warn, h.f.tension);
      txt('hc', helpCueEl, t);
      if (changed('htone', tone)) helpCueEl.dataset.tone = tone;
    }

    const g = s.giant;
    jobs.update(s, !!(s.job || g || h));
    show('giant', giant, !!g);
    if (changed('giantOn', !!g)) ui.classList.toggle('giant', !!g);
    show('line', line, (!!g || s.job?.k === 'crate') && !!s.line);
    if (s.line) { bar('lt', lineTension, s.line.tension); bar('lw', lineWear, s.line.wear); }
    if (!g) return vote_(s);
    txt('phase', phaseEl, `Hiệp ${g.phase + 1}`);
    const sec = Math.max(0, Math.ceil(g.left));
    txt('time', timeEl, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
    bar('hp', hpBar, g.hp);
    let victim = '';
    for (const p of players) if (p.id === g.target) victim = p.name;
    const warn = s.line ? g.warn : null;
    const [t, tone]: [Words, Cue[1]] = !s.line ? ['Quăng vào vòng để mắc dây!', 'idle'] : warn ? [soonCue(warn.action, g, s.me, victim), 'idle'] : giantCue(g, s.me, victim, s.line.tension);
    if (changed('gc', typeof t === 'string' ? t : t.keys)) put(gText, t);
    if (changed('gtone', tone)) gCue.dataset.tone = tone;
    show('gwarn', gFill, !!warn);
    if (changed('gwarnC', !!warn)) gCue.classList.toggle('warn', !!warn);
    if (warn) bar('gk', gFill, warn.k);
    show('heave', heave, g.action === 'heave' || g.action === 'freeze' || g.action === 'turn' || g.action === 'heat');
    bar('heaveV', heaveBar, g.heave);
    vote_(s);
  }
  function vote_(s: CoopHud) {
    const v = s.voyage;
    show('vote', vote, !!v);
    if (!v) return;
    txt('ask', askEl, v.mine ? `Bạn rủ cả nhóm sang ${ISLES[v.isle].name}` : `${v.name} rủ sang ${ISLES[v.isle].name}`);
    txt('yes', yesEl, `${v.yes}/${v.all} đồng ý`);
    txt('sec', secEl, `${Math.max(0, Math.ceil(v.left))} s`);
    const done = v.mine || v.voted;
    if (changed('keys', done)) keysEl.innerHTML = done ? 'Đang chờ mọi người…' : both(`${kbd('Y')} Đồng ý &nbsp; ${kbd('N')} Từ chối`, '<button type="button" class="btn primary" data-v="1">Đồng ý</button><button type="button" class="btn" data-v="0">Từ chối</button>');
  }

  return {
    showLobby(s) { lobby.show(s); ui.classList.toggle('lobbying', !!s); },
    update(_dt, s) {
      if (changed('room', !!s)) {
        inRoom = !!s;
        hud.classList.toggle('off', !s);
        if (!s) { closeChat(); log.textContent = ''; cards.textContent = ''; ui.classList.remove('giant', 'job'); jobs.reset(); for (const k in last) if (k !== 'room') delete last[k]; }
      }
      if (s) update(s);
    },
    line(name, text, color) {
      const li = el(log, 'li', color === null ? 'sys' : '');
      if (name !== null) {
        const b = el(li, 'b', '');
        b.textContent = name;
        if (color !== null) b.style.setProperty('--c', hex(color));
      }
      li.append(text);
      while (log.childElementCount > 6) log.firstElementChild!.remove();
      setTimeout(() => li.classList.add('old'), 9000);
    },
    openChat() {
      if (!inRoom || lobby.isOpen() || root.querySelector('.ui.menu')) return false;
      input.placeholder = isTouch() ? 'Nhắn gì đó…' : 'Nhắn gì đó…  Enter gửi, Esc đóng';
      input.classList.remove('off'); chat.classList.add('typing'); input.focus({ preventScroll: true });
      return true;
    },
    get typing() { return !input.classList.contains('off'); },
    catchCard(name, c, info) {
      const card = el(cards, 'div', 'co-box co-card', `${fishSvg(c.species)}<div><small></small><b></b><span></span></div>`);
      card.setAttribute('role', 'status');
      q(card, 'small').textContent = info.shared ? `Bạn được chia từ ${name}` : `${name} vừa câu được`;
      q(card, 'b').textContent = SPECIES[c.species].name;
      const extra = [`${num(c.cm)} cm`, `${num(c.kg, c.kg < 1 ? 2 : 1)} kg`];
      if (info.bonus > 0) extra.push(`thưởng +${num(info.bonus)} xu`);
      if (info.streak > 1) extra.push(`chuỗi ×${info.streak}`);
      if (info.net) extra.push(`${info.net} vợt`);
      q(card, 'span').textContent = extra.join(' · ');
      while (cards.childElementCount > 2) cards.firstElementChild!.remove();
      setTimeout(() => card.remove(), 6000);
    },
    showInvite(room, lan) {
      const slot = root.querySelector<HTMLElement>('.invite-slot');
      if (slot) renderInvite(slot, room, lan, ev);
    },
  };
}
