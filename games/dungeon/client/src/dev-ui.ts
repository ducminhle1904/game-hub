// Trang xem từng màn với dữ liệu giả: ?s=menu|lobby|hud|boss|down|draft|over|pause|trick (&shot, &bench).
// menu: &trong = không có phòng nào. lobby: &n=1..4 số người (1 = chơi một mình), &cls=<tướng của mình>, &level=0..2.
// hud: &mood=hurt|weak|down|ghost, &lose1 = mất một lửa hồn sau 1 giây, &carry, &boss đánh choáng bằng &groggy. draft: &n=3|4 thẻ (4 có lời thì thầm), &pick. over: &n=1|4, &lose, &ch=3&fate=saved|slain.
// s=loading (&floor=1..3), wheel, announce (&a=boss|wipe|solved), keys
// s=trick&c=ally|led|cell|maze|coffin|coffinally|crypt|cryptally|glass|blind|mute|deaf|dream|cloth|realm|whisper
import { createUI } from './ui/index.ts';
import { CLASSES, CLASS_IDS } from '../../shared/config.ts';
import { EF, PF, type ClassId, type Fate, type Mind, type RoomInfo, type RunStats, type Slot, type TrickId } from '../../shared/types.ts';
import type { HudState, Tag, TrickView, UIHandlers } from './contracts.ts';

const q = new URLSearchParams(location.search), s = q.get('s') ?? 'menu';
const log = (name: string) => (...a: unknown[]) => console.debug(name, ...a);
const handlers = Object.fromEntries(['prefs', 'solo', 'create', 'join', 'leave', 'refreshRooms', 'cls', 'settings', 'ready', 'start', 'kick', 'chat', 'pick', 'emote', 'again', 'next', 'resume', 'sound', 'demo', 'hover', 'peek'].map((k) => [k, log(k)])) as unknown as UIHandlers;
const ui = createUI(handlers);

const names = ['Lộc', 'Minh Thư <b>x</b>', 'Bảo', 'Ngọc Anh'];
const room: RoomInfo = {
  code: 'KQMT', host: 1, phase: 'lobby', floor: 1, souls: 3, settings: { level: 1, chapter: 1 }, chapter: 1,
  players: CLASS_IDS.map((cls, i) => ({ id: i + 1, name: names[i], cls, skin: 0, ready: i % 2 === 1, bot: false, ping: 24 + i * 9, away: false, boons: [] })),
};
const skills = (cls: ClassId) => (['a', 'b', 'q', 'r'] as Slot[]).map((slot, i) => ({ slot, key: slot, name: CLASSES[cls].skills[slot].name, left: [0, 0, 3.4, 17][i], total: CLASSES[cls].skills[slot].cd, held: false }));
function hudState(kind: string): HudState {
  const cls: ClassId = kind === 'boss' ? 'mage' : 'warrior';
  return {
    floor: kind === 'boss' ? 3 : 1, floors: 3, room: kind === 'boss' ? 'Ngai Vua Xương' : 'Hành lang phiến đá', souls: 2, soulsMax: 3,
    me: { cls, hp: kind === 'down' ? 0 : 92, mhp: CLASSES[cls].hp, sh: kind === 'down' ? 0 : 18, st: kind === 'down' ? PF.DOWN : 0, guard: 0.64, el: cls === 'mage' ? 'ice' : null, dash: 0.6, carry: null, boons: ['might', 'swift', 'duoHammer'], down: kind === 'down' ? 9.4 : 0, up: 0, help: true },
    skills: skills(cls),
    mates: [
      { id: 2, name: names[1], cls: cls === 'mage' ? 'warrior' : 'mage', hp: 61, mhp: 85, sh: 12, st: 0, down: 0, up: 0, ping: 30, off: null },
      { id: 3, name: names[2], cls: 'healer', hp: 0, mhp: 95, sh: 0, st: PF.DOWN, down: 11, up: 0, ping: 44, off: { x: innerWidth - 40, y: innerHeight * 0.4, a: 0 } },
      { id: 4, name: names[3], cls: 'archer', hp: 0, mhp: 90, sh: 0, st: PF.GHOST, down: 0, up: 0, ping: 51, off: null },
    ],
    boss: kind === 'boss' ? { kind: 'king', name: 'Vua Xương', hp: 0.54, stagger: 0.7, phase: 2, immune: false } : null,
    prompt: kind === 'down' ? null : { key: 'E', text: 'Giữ để cứu Bảo', hold: 0.6 },
    fate: null, signs: [],
    goal: kind === 'boss' ? 'Thắp đủ chậu than: 1/3' : 'Đè đủ 2 phiến đá: 1/2',
    ping: 28, fps: 60,
  };
}
const makeTags = (n: number): Tag[] => Array.from({ length: n }, (_, i) => ({
  id: 100 + i, foe: true, x: innerWidth * (0.28 + (i % 6) * 0.09), y: innerHeight * (0.3 + Math.floor(i / 6) * 0.11),
  hp: i % 5 === 0 ? 1 : 0.25 + (i % 4) * 0.2, st: [0, EF.WET, EF.BURN | EF.OILED, EF.FROZEN, EF.MARKED | EF.STUN][i % 5], elite: i === 3,
}));
const mateTags: Tag[] = [{ id: 2, foe: false, x: innerWidth * 0.46, y: innerHeight * 0.62, name: names[1], hp: 0.7, sh: 0.15, st: 0, elite: false, color: 0xc9a8ff }];

ui.rooms(q.has('trong') ? [] : [{ code: 'KQMT', host: names[1], players: 2, floor: 1, phase: 'lobby', chapter: 1 }, { code: 'ZPRA', host: 'Huy', players: 3, floor: 2, phase: 'floor', chapter: 1 }]);
// sảnh: n người đầu, bệ còn lại trống; chân dung và chỗ đặt biển giả lập
const n = Math.max(1, Math.min(4, Number(q.get('n') ?? 4) || 4));
if (s === 'lobby') {
  room.players.length = n;
  if (n > 2) room.players[2].away = true;
  const cls = q.get('cls') as ClassId | null, other = room.players.find((p) => p.cls === cls);
  if (cls) { if (other) other.cls = room.players[0].cls; room.players[0].cls = cls; }
  room.settings.level = Number(q.get('level') ?? 1) as 0 | 1 | 2;
}
ui.room(room, 1, s === 'lobby' && n === 1);
ui.portraits(Object.fromEntries(CLASS_IDS.map((id) => [id, `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 50"><circle cx="20" cy="16" r="11" fill="#f2c9a0"/><path d="M5 50c0-30 30-30 30 0z" fill="#${CLASSES[id].color.toString(16).padStart(6, '0')}" stroke="#2A1F3D" stroke-width="2"/></svg>`)}`])) as Record<ClassId, string>);
const seats = () => ui.seats([0.32, 0.44, 0.56, 0.68].map((k, i) => ({ id: room.players[i]?.id ?? 0, x: innerWidth * k, y: innerHeight * (i % 3 ? 0.52 : 0.56), hx: innerWidth * k, hy: innerHeight * 0.3 })));
addEventListener('resize', seats);
seats();
ui.chat(names[1], 'Tui chơi Medea nha', false);
ui.chat('Lộc', 'Ok, tui đỡ đòn', true);

if (s === 'lobby') ui.screen('lobby');
else if (s === 'loading') { ui.screen('loading'); ui.loading(0.6, Number(q.get('floor') ?? 2), 'Kho xương', 'Vũng dầu gặp lửa thì bốc cháy lan.', 1); }
else if (s === 'over') {
  ui.screen('over');
  const stats: RunStats[] = CLASS_IDS.map((cls, i) => ({ id: i + 1, name: names[i], cls, dmg: [3120, 5480, 990, 4210][i], heal: [0, 0, 2870, 0][i], taken: [1980, 540, 610, 430][i], kills: [31, 52, 9, 44][i], downs: [1, 3, 0, 2][i], revives: [1, 0, 4, 0][i], combos: [12, 21, 9, 7][i] }));
  ui.over({ chapter: Number(q.get('ch') ?? 1) as 1 | 2 | 3, fate: (q.get('fate') ?? undefined) as Fate | undefined, win: !q.has('lose'), floor: 3, time: 1284, stats: stats.slice(0, n) }, 1);
  ui.seats([0.32, 0.44, 0.56, 0.68].map((k, i) => ({ id: i < n ? i + 1 : 0, x: innerWidth * (n === 1 ? 0.5 : k), y: innerHeight * 0.5, hx: 0, hy: 0 })));
} else if (s === 'trick') trick(q.get('c') ?? 'ally');
else if (s !== 'menu') {
  ui.screen(s === 'draft' ? 'draft' : 'game');
  const h = hudState(s);
  ui.hud(h);
  ui.tags([...mateTags, ...makeTags(s === 'boss' ? 4 : 10)]);
  if (s === 'boss') ui.announce('Vua Xương', 'Đoạn 2: bóng tối trùm xuống', 'boss');
  if (s === 'hud') {
    ui.number(innerWidth * 0.5, innerHeight * 0.42, '13', 'dmg');
    ui.number(innerWidth * 0.6, innerHeight * 0.36, '48', 'crit');
    ui.number(innerWidth * 0.42, innerHeight * 0.55, '+9', 'heal');
    ui.number(innerWidth * 0.66, innerHeight * 0.5, 'Vỡ vụn', 'react');
    // giữ số đứng yên để chụp
    for (const a of document.getAnimations()) if ((a.effect as KeyframeEffect).target?.parentElement?.className === 'numbers') { a.pause(); a.currentTime = 150; }
  }
  if (s === 'draft') {
    const four = q.get('n') === '4', picked = q.has('pick') ? 1 : null;
    ui.draft(['might', 'duoHammer', 'swift'], 24, () => 0, picked, [names[1]], four ? { boon: 'pact', cost: 1 } : undefined);
    // giả lập chỗ bốn bệ của cảnh
    const count = four ? 4 : 3;
    ui.relics(Array.from({ length: count }, (_, i) => ({ i, x: innerWidth * (0.5 + (i - (count - 1) / 2) * 0.21), y: innerHeight * 0.56, tx: 0, ty: 0, w: innerWidth * 0.21 })));
  }
  if (s === 'wheel') ui.wheel(true);
  if (s === 'keys') { ui.pause(); [...document.querySelectorAll<HTMLButtonElement>('.dialog-card button')].find((b) => b.textContent === 'Phím điều khiển')?.click(); }
  if (s === 'announce') {
    const a = q.get('a') ?? 'boss';
    if (a === 'wipe') ui.announce('Cả nhóm gục', 'Còn 2 lửa hồn', 'bad');
    else if (a === 'solved') ui.announce('Giải xong', 'Hành lang phiến đá', 'good');
    else ui.announce('Vua Xương', 'Chủ nhân của ngai xương', 'boss');
  }
  // đổi trạng thái sau khung đầu để thấy chuyển động
  const mood = q.get('mood');
  if (s === 'hud' && (mood || q.has('lose1') || q.has('carry'))) {
    h.boss = null;
    ui.hud(h);
    setTimeout(() => {
      if (mood === 'hurt') h.me.hp = 70;
      if (mood === 'weak') h.me.hp = 30;
      if (mood === 'down') { h.me.hp = 0; h.me.down = 9; h.me.st = PF.DOWN; }
      if (mood === 'ghost') h.me.st = PF.GHOST;
      if (q.has('lose1')) h.souls = 1;
      if (q.has('carry')) h.me.carry = 'barrel';
      ui.hud(h);
      // trúng đòn chỉ kéo dài 0,45 giây: gọi lại để tự hết
      setInterval(() => ui.hud(h), 100);
    }, 1000);
  }
  if (q.has('groggy') && h.boss) { h.boss.stagger = 1; ui.hud(h); }
  if (s === 'pause') ui.pause();
}

function trick(c: string): void {
  const names2 = { me: 1, nameOf: (id: number) => names[id - 1] ?? '?' };
  if (c === 'whisper') { ui.screen('draft'); ui.draft(['might', 'duoHammer', 'wall'], 24, () => 0, null, [names[1]], { boon: 'pact', cost: 1 }); return; }
  ui.screen('game');
  const h = hudState('hud'), mind: Mind = { hold: '', obj: -1, sight: 0, until: 0, left: 0 };
  h.prompt = c === 'cloth' ? { key: 'E', text: 'Đeo Khăn Bịt Mắt', hold: 0 } : null;
  const v: TrickView = { what: null, mind, st: 0, now: 4, gone: [], gates: [] };
  const on = (what: TrickId, id: number) => { v.what = what; ui.event({ k: 'trick', what, on: true, id }, names2); };
  const away = (id: number, ho: string, re: number) => v.gone.push({ id, name: names[id - 1], cls: h.mates[id - 2].cls, ho, re });
  if (c === 'ally') { on('blind', 2); away(2, 'led', 3); }
  if (c === 'led') { on('blind', 1); Object.assign(mind, { hold: 'led', until: 8 }); for (const n of [0, 1]) ui.event({ k: 'cue', n, x: 0, z: 0, led: true, obj: -1 }, names2); }
  if (c === 'cell') { on('blind', 1); mind.until = 60; }
  if (c === 'maze') {
    on('blind', 1); Object.assign(mind, { until: 60, left: 2 });
    v.gates = [0, 1, 2].map((i) => ({ obj: i, cue: i + 2, st: i === 2 ? 2 : 1, x: innerWidth * (0.3 + i * 0.2), y: innerHeight * 0.4 }));
    ui.event({ k: 'cue', n: 2, x: 0, z: 0, led: false, obj: 0 }, names2);
  }
  if (c === 'coffin') { on('coffin', 1); Object.assign(mind, { hold: 'coffin', until: 30 }); }
  if (c === 'coffinally') { on('coffin', 2); away(2, 'coffin', 0); }
  if (c === 'crypt') { on('crypt', 1); mind.until = 40; ui.event({ k: 'snuff', obj: 1, left: 2 }, names2); }
  if (c === 'cryptally') { on('crypt', 3); away(3, '', 4); }
  if (c === 'glass') { on('mimic', 1); mind.hold = 'glass'; }
  if (c === 'blind' || c === 'mute' || c === 'deaf') { on('senses', 0); v.st = h.me.st = c === 'blind' ? PF.BLIND : c === 'mute' ? PF.MUTE : PF.DEAF; }
  if (c === 'dream') { on('illusion', 1); v.st = PF.DREAM; mind.until = 0; }
  if (c === 'realm') { ui.event({ k: 'cross', id: 1, realm: 2, x: 0, z: 0 }, names2); }
  ui.hud(h); ui.tricks(v); ui.hud(h); ui.tags(mateTags);
  // đo tricks() + hud() mỗi khung
  if (q.has('perf')) {
    const t0 = performance.now();
    for (let i = 0; i < 2000; i++) { v.now = 4 + i / 200; h.me.hp = 40 + (i % 90) / 2; ui.tricks(v); ui.hud(h); document.body.getBoundingClientRect(); }
    document.body.dataset.perf = String((performance.now() - t0) / 2000);
  }
}

// đo hud() + tags() mỗi khung với 24 quái, giá trị đổi liên tục; tính cả việc trình duyệt dàn trang lại
if (q.has('bench')) {
  ui.screen('game');
  const h = hudState('boss'), tags = [...mateTags, ...makeTags(24)], N = 600, times: number[] = [], layout: number[] = [];
  let f = 0;
  const frame = () => {
    f++;
    h.me.hp = 40 + (f % 90) / 2; h.boss!.hp = 1 - (f % 300) / 400; h.skills[2].left = 7 - (f % 420) / 60; h.mates[1].off!.y = 300 + (f % 100);
    for (let i = 0; i < tags.length; i++) { tags[i].x += Math.sin(f / 30 + i) * 2; tags[i].y += Math.cos(f / 40 + i); tags[i].hp = 0.2 + ((f + i * 13) % 160) / 200; }
    const t0 = performance.now();
    ui.hud(h); ui.tags(tags);
    const t1 = performance.now();
    document.body.getBoundingClientRect();
    times.push(t1 - t0); layout.push(performance.now() - t0);
    if (f < N) requestAnimationFrame(frame);
    else {
      const stat = (a: number[]) => { a.sort((x, y) => x - y); return { avg: a.reduce((x, y) => x + y, 0) / a.length, p95: a[Math.floor(a.length * 0.95)] }; };
      Object.assign(window, { __bench: { script: stat(times), withLayout: stat(layout), frames: N } });
    }
  };
  requestAnimationFrame(frame);
}

if (q.has('shot')) void document.fonts.ready.then(() => setTimeout(() => (document.title = 'ready'), 700));
