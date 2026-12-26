// Trang demo giao diện với dữ liệu giả: ui-demo.html?s=menu|lobby|loading|prop|hunter|blind|dead|score|matchEnd|wheel|pause
import { Controls } from '../controls.ts';
import { createUI } from './index.ts';
import { createAudio } from '../audio/index.ts';
import type { HudState } from '../contracts.ts';
import type { RoomInfo, RoomPlayer, Team } from '../../../shared/types.ts';
import { ABILITIES, DEFAULTS, HUNTER_ABILITIES, PROP_ABILITIES } from '../../../shared/config.ts';

/** nền vẽ tạm: bàn đồ chơi nhìn nghiêng */
function paint() {
  const c = document.getElementById('view') as HTMLCanvasElement;
  c.width = innerWidth; c.height = innerHeight;
  const g = c.getContext('2d')!, W = c.width, H = c.height, u = H / 20;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#6EC6FF'); sky.addColorStop(1, '#FFE0AE');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const at = (x: number, z: number, y = 0): [number, number] => [W / 2 + (x - z) * u * 1.25, H * 0.2 + (x + z) * u * 0.66 - y * u];
  const face = (pts: [number, number][], col: string) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.fill(); };
  const box = (x: number, z: number, w: number, d: number, h: number, top: string, l: string, r: string) => {
    face([at(x, z + d, h), at(x + w, z + d, h), at(x + w, z + d), at(x, z + d)], l);
    face([at(x + w, z, h), at(x + w, z + d, h), at(x + w, z + d), at(x + w, z)], r);
    face([at(x, z, h), at(x + w, z, h), at(x + w, z + d, h), at(x, z + d, h)], top);
  };
  box(0, 0, 16, 16, -1.6, '#d9a066', '#8a5a37', '#a56d42');
  face([at(0, 0), at(16, 0), at(16, 16), at(0, 16)], '#d9a066');
  for (let i = 0; i < 16; i += 2) face([at(i, 0), at(i + 1, 0), at(i + 1, 16), at(i, 16)], '#cf945a');
  box(0, 0, 16, 0.4, 3, '#FFF3DC', '#e8cfa0', '#d8bb88'); box(0, 0.4, 0.4, 15.6, 3, '#FFF3DC', '#e8cfa0', '#d8bb88');
  const items: [number, number, number, number, number, string][] = [[1, 1, 4, 2, 1.4, '#e4574b'], [7, 2, 2, 2, 2, '#5fa84a'], [11, 1, 3, 1, 2.6, '#4AA3DF'], [3, 6, 2, 3, 0.9, '#7A5CC2'], [8, 8, 1, 1, 1.6, '#FFC53D'], [12, 6, 2, 2, 1.2, '#D99A3A'], [2, 12, 2, 2, 1.8, '#1FBFA2'], [10, 12, 3, 2, 1, '#F08A5D']];
  for (const [x, z, w, d, h, col] of items) box(x, z, w, d, h, col, col + 'cc', col + '99');
  box(8.4, 10, 0.8, 0.8, 1.6, '#f2c29a', '#FF6A52', '#d9503a');
}
addEventListener('resize', paint);
paint();

const audio = createAudio();
addEventListener('pointerdown', () => audio.unlock());
const log: unknown[] = [];
const rec = (...a: unknown[]) => { log.push(a); };
const room: RoomInfo = {
  code: 'BEAR7', host: 1, settings: { ...DEFAULTS }, phase: 'lobby', ends: 0, round: 2, last: { winner: 'prop', reason: 'Hết giờ mà vẫn còn đồ vật sống sót' },
  players: ['Đức Mạnh', 'Thuỳ Dương', 'Bé Ngỗng', '<img src=x>', 'Quỳnh Như', 'Bot Cà Rốt', 'Bot Bí Đỏ', 'Hữu Phước', 'Bot Khoai', 'Ánh Nguyệt', 'Bot Mít', 'Trọng Nghĩa'].map((name, i): RoomPlayer => ({
    id: i + 1, name, team: (i % 3 === 1 ? 'hunter' : 'prop') as Team, skin: i % 5, ready: i % 4 !== 2, bot: name.startsWith('Bot'), score: 900 - i * 63, kills: i % 3 === 1 ? 5 - (i % 4) : 0, finds: i % 3 === 1 ? 3 : 0, survived: i % 3 === 1 ? 0 : (i + 2) % 4, alive: i !== 3 && i !== 6, ping: 8 + i * 7, away: false,
  })),
};

const ui = createUI(document.getElementById('ui')!, {
  ctl: new Controls(document.body), scoreboard: (on) => ui.scoreboard(on), wheel: () => ui.wheel(true), pause: () => void ui.pause(), openChat: () => ui.openChat(),
  prefs: (p) => rec('prefs', p), refreshRooms: () => rec('refresh'), create: () => rec('create'), join: (c) => rec('join', c), leave: () => rec('leave'),
  settings: (s) => { Object.assign(room.settings, s); ui.room(room, 1); }, ready: (on) => { room.players[0].ready = on; ui.room(room, 1); }, start: () => rec('start'), stop: () => rec('stop'), kick: (id) => rec('kick', id),
  chat: (t) => ui.chat('Đức Mạnh', t, true), taunt: (n) => rec('taunt', n), emote: (n) => rec('emote', n), resume: () => rec('resume'), sound: (k) => audio.play(({ hover: 'uiHover', click: 'uiClick', back: 'uiBack', open: 'uiOpen', error: 'uiError' } as const)[k]),
});
Object.assign(window, { ui, log });
ui.connected(true);
ui.lan(['http://192.168.1.15:5191']);

const abil = (team: 'prop' | 'hunter') => (team === 'prop' ? PROP_ABILITIES : HUNTER_ABILITIES).map((id, i) => ({
  id, key: ABILITIES[id].key, name: ABILITIES[id].name, desc: ABILITIES[id].desc, total: ABILITIES[id].cd, left: i === 1 ? ABILITIES[id].cd * 0.7 : i === 3 ? 4 : 0, uses: ABILITIES[id].uses || -1,
}));
const hud = (o: Partial<HudState>): HudState => ({
  phase: 'hunt', timeLeft: 97, round: 2, rounds: 4, mode: 'classic', team: 'prop', alive: true, hp: 72, mhp: 100, disguise: 'Thùng gỗ', locked: true, weapon: 0, ammo: [17, 6, 4, 5], reload: 0,
  stamina: 0.64, dashLeft: 0, abilities: abil(o.team === 'hunter' ? 'hunter' : 'prop'), propsLeft: 5, propsTotal: 8, huntersLeft: 4, prompt: { key: 'Chuột trái', text: 'Biến thành Thùng rượu', ok: true }, use: null, spectating: null, blind: false, respawn: 0, whistleIn: 12, ping: 23, fps: 60, ...o,
});
const frame = (o: Partial<HudState>) => { const h = hud(o); ui.screen('game'); ui.hud(h); ui.hud(h); };
function feed() {
  ui.feed({ killer: 'Thuỳ Dương', victim: 'Bé Ngỗng', how: 'Nỏ liên thanh', killerTeam: 'hunter', victimTeam: 'prop' });
  ui.feed({ killer: null, victim: 'Hữu Phước', how: 'Bắn nhầm đồ thật', killerTeam: 'prop', victimTeam: 'hunter' });
  ui.chat('Thuỳ Dương', 'Ra đây đi nào, mình thấy cái ghế rồi!', false);
  ui.chat('Đức Mạnh', 'Còn lâu nhé 😜', true);
}

const s = new URLSearchParams(location.search).get('s') ?? 'menu';
const SCENES: Record<string, () => void> = {
  menu: () => ui.rooms([{ code: 'BEAR7', host: 'Đức Mạnh', map: 'apartment', mode: 'classic', players: 5, phase: 'lobby' }, { code: 'FOX22', host: 'Quỳnh Như', map: 'space', mode: 'chaos', players: 9, phase: 'hunt' }]),
  lobby: () => { ui.room(room, 1); ui.screen('lobby'); ui.chat('Bé Ngỗng', 'Chơi map nghĩa địa đi mọi người!', false); ui.chat('Đức Mạnh', 'Ok, đợi đủ người đã.', true); },
  loading: () => { ui.screen('loading'); ui.loading(0.64, 'graveyard'); },
  prop: () => { ui.room(room, 1); frame({}); feed(); },
  hunter: () => { ui.room(room, 2); frame({ team: 'hunter', disguise: null, locked: false, weapon: 1, reload: 0.6, timeLeft: 24, prompt: { key: 'E', text: 'Mở cửa', ok: true } }); feed(); ui.announce('Còn 30 giây!', 'Đồ vật sắp thắng rồi', 'hunter'); ui.hitmarker(36, false); ui.hurt(30, 1.6); },
  blind: () => { ui.room(room, 2); frame({ team: 'hunter', phase: 'hide', timeLeft: 18, blind: true, prompt: null, whistleIn: 0 }); },
  dead: () => { ui.room(room, 1); frame({ alive: false, hp: 0, spectating: 'Quỳnh Như', respawn: 4, team: 'hunter', prompt: null }); ui.toast('Bạn đã bị hạ', 'bad'); },
  score: () => { ui.room(room, 1); frame({ prompt: null }); ui.scoreboard(true); },
  matchEnd: () => { ui.room(room, 1); frame({ phase: 'matchEnd', prompt: null }); },
  roundEnd: () => {
    room.phase = 'hunt'; ui.room(room, 1);
    room.players[4].score += 265; room.phase = 'roundEnd'; frame({ phase: 'roundEnd', prompt: null }); ui.room(room, 1);
  },
  long: () => { ui.room(room, 1); frame({ disguise: 'Tủ thấp có đồ trang trí cũ kỹ' }); },
  empty: () => ui.rooms([]),
  wheel: () => { ui.room(room, 1); frame({ prompt: null }); ui.wheel(true); dispatchEvent(new MouseEvent('mousemove', { clientX: innerWidth / 2 + 300, clientY: innerHeight / 2 - 80 })); },
  pause: () => { ui.room(room, 1); frame({ prompt: null }); ui.pause(); },
};
(SCENES[s] ?? SCENES.menu)();
