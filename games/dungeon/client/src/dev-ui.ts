// Trang xem từng màn với dữ liệu giả: ?s=menu|lobby|hud|boss|down|draft|over|pause|trick (&shot, &bench).
// s=trick&c=ally|led|cell|maze|coffin|coffinally|crypt|cryptally|glass|blind|mute|deaf|dream|cloth|realm|whisper
import { createUI } from './ui/index.ts';
import { CLASSES, CLASS_IDS } from '../../shared/config.ts';
import { EF, PF, type ClassId, type Mind, type RoomInfo, type RunStats, type Slot, type TrickId } from '../../shared/types.ts';
import type { HudState, Tag, TrickView, UIHandlers } from './contracts.ts';

const q = new URLSearchParams(location.search), s = q.get('s') ?? 'menu';
const log = (name: string) => (...a: unknown[]) => console.debug(name, ...a);
const handlers = Object.fromEntries(['prefs', 'solo', 'create', 'join', 'leave', 'refreshRooms', 'cls', 'settings', 'ready', 'start', 'kick', 'chat', 'pick', 'emote', 'again', 'resume', 'sound'].map((k) => [k, log(k)])) as unknown as UIHandlers;
const ui = createUI(handlers);

const names = ['Lộc', 'Minh Thư <b>x</b>', 'Bảo', 'Ngọc Anh'];
const room: RoomInfo = {
  code: 'KQMT', host: 1, phase: 'lobby', floor: 1, souls: 3, settings: { level: 1 },
  players: CLASS_IDS.map((cls, i) => ({ id: i + 1, name: names[i], cls, skin: 0, ready: i % 2 === 1, bot: false, ping: 24 + i * 9, away: false, boons: [] })),
};
const skills = (cls: ClassId) => (['a', 'b', 'q', 'r'] as Slot[]).map((slot, i) => ({ slot, key: slot, name: CLASSES[cls].skills[slot].name, left: [0, 0, 3.4, 17][i], total: CLASSES[cls].skills[slot].cd, held: false }));
function hudState(kind: string): HudState {
  const cls: ClassId = kind === 'boss' ? 'mage' : 'warrior';
  return {
    floor: kind === 'boss' ? 3 : 1, floors: 3, room: kind === 'boss' ? 'Ngai Vua Xương' : 'Hành lang phiến đá', souls: 2,
    me: { cls, hp: kind === 'down' ? 0 : 92, mhp: CLASSES[cls].hp, sh: kind === 'down' ? 0 : 18, st: kind === 'down' ? PF.DOWN : 0, guard: 0.64, el: cls === 'mage' ? 'ice' : null, dash: 0.6, carry: null, boons: ['might', 'swift', 'duoHammer'], down: kind === 'down' ? 9.4 : 0, up: 0 },
    skills: skills(cls),
    mates: [
      { id: 2, name: names[1], cls: cls === 'mage' ? 'warrior' : 'mage', hp: 61, mhp: 85, sh: 12, st: 0, down: 0, up: 0, ping: 30, off: null },
      { id: 3, name: names[2], cls: 'healer', hp: 0, mhp: 95, sh: 0, st: PF.DOWN, down: 11, up: 0, ping: 44, off: { x: innerWidth - 40, y: innerHeight * 0.4, a: 0 } },
      { id: 4, name: names[3], cls: 'archer', hp: 0, mhp: 90, sh: 0, st: PF.GHOST, down: 0, up: 0, ping: 51, off: null },
    ],
    boss: kind === 'boss' ? { name: 'Vua Xương', hp: 0.54, stagger: 0.7, phase: 2, immune: false } : null,
    prompt: kind === 'down' ? null : { key: 'E', text: 'Giữ để cứu Bảo', hold: 0.6 },
    goal: kind === 'boss' ? 'Thắp đủ chậu than: 1/3' : 'Đè đủ 2 phiến đá: 1/2',
    ping: 28, fps: 60,
  };
}
const makeTags = (n: number): Tag[] => Array.from({ length: n }, (_, i) => ({
  id: 100 + i, foe: true, x: innerWidth * (0.28 + (i % 6) * 0.09), y: innerHeight * (0.3 + Math.floor(i / 6) * 0.11),
  hp: i % 5 === 0 ? 1 : 0.25 + (i % 4) * 0.2, st: [0, EF.WET, EF.BURN | EF.OILED, EF.FROZEN, EF.MARKED | EF.STUN][i % 5], elite: i === 3,
}));
const mateTags: Tag[] = [{ id: 2, foe: false, x: innerWidth * 0.46, y: innerHeight * 0.62, name: names[1], hp: 0.7, sh: 0.15, st: 0, elite: false, color: 0xc9a8ff }];

ui.rooms([{ code: 'KQMT', host: names[1], players: 2, floor: 1, phase: 'lobby' }, { code: 'ZPRA', host: 'Huy', players: 3, floor: 2, phase: 'floor' }]);
ui.room(room, 1, false);
ui.chat(names[1], 'Tui chơi Pháp sư nha', false);
ui.chat('Lộc', 'Ok, tui đỡ đòn', true);

if (s === 'lobby') ui.screen('lobby');
else if (s === 'loading') { ui.screen('loading'); ui.loading(0.6, 2, 'Kho xương', 'Đóng băng quái rồi để Dũng sĩ đập vỡ.'); }
else if (s === 'over') {
  ui.screen('over');
  const stats: RunStats[] = CLASS_IDS.map((cls, i) => ({ id: i + 1, name: names[i], cls, dmg: [3120, 5480, 990, 4210][i], heal: [0, 0, 2870, 0][i], taken: [1980, 540, 610, 430][i], kills: [31, 52, 9, 44][i], downs: [1, 3, 0, 2][i], revives: [1, 0, 4, 0][i], combos: [12, 21, 9, 7][i] }));
  ui.over({ win: !q.has('lose'), floor: 3, time: 1284, stats }, 1);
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
  if (s === 'draft') ui.draft(['might', 'duoHammer', 'wall'], 24, () => 0, null, [names[1]]);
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
