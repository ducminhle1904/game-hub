// Trang dev: /fishing/dev-coop-ui.html?s=lobby|empty|offline|hud|help|giant|giant-me|heave|vote|chat|invite (&tutor=1: kèm thẻ hướng dẫn)
import bg from '../docs/images/bay.webp';
import type { HudState } from './contracts.ts';
import type { CoopHud, Mate } from './coop/contracts.ts';
import { MATE_COLORS } from './coop/contracts.ts';
import type { GiantState, RoomInfo } from '../shared/coop.ts';
import { createUi } from './ui/index.ts';
import { createCoopUi } from './coop/ui.ts';
import { RODS, BAITS } from './sim/data.ts';
import { newSave } from './sim/economy.ts';

const params = new URLSearchParams(location.search);
const state = params.get('s') ?? 'hud';
document.body.style.backgroundImage = `url(${bg})`;

const log: string[] = [];
const say = (name: string) => (...a: unknown[]) => { log.push(`${name} ${JSON.stringify(a)}`); };
const host = document.querySelector<HTMLElement>('#ui')!;
const save = newSave();
const ui = createUi(host, {
  play: say('play'), resume: say('resume'), keep: say('keep'), free: say('free'), close: say('close'), reset: say('reset'), settings: say('settings'), sell: say('sell'),
  buyBoat: say('buyBoat'), buyChart: say('buyChart'), skipTutor: say('skipTutor'), claim: say('claim'), sail: say('sail'), buyRod: say('buyRod'), useRod: say('useRod'), buyBait: say('buyBait'), useBait: say('useBait'), coop: say('coop'),
});
const coop = createCoopUi(host, { open: say('open'), close: say('close'), refresh: say('refresh'), profile: say('profile'), create: say('create'), join: say('join'), leave: say('leave'), chat: say('chat') });

const names = ['Lộc', 'An', 'Bảo Ngọc Phương Nam', 'Tí'];
const room: RoomInfo = { code: 'KQ7M', host: 1, isle: 'bay', players: names.map((name, i) => ({ id: i + 1, name, skin: i, ready: false, bot: false, ping: 40, away: i === 3 })) };
const mate = (id: number, k: Mate['k']): Mate => ({ id, order: id - 1, name: names[id - 1], skin: id - 1, away: id === 4, k, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, v: 0, rod: 'bamboo', reel: false, steer: 0, lower: false, lure: null, boat: null, aboard: 0, help: 0, f: null });
const giant: GiantState = { x: 0, y: 0, z: -38, h: 0, k: 1, hp: 0.62, phase: 1, action: 'lunge', warn: null, target: state === 'giant-me' ? 1 : 2, heave: 0.55, lines: [], left: 83 };
if (state === 'heave') Object.assign(giant, { action: 'heave', target: 0 });
const isGiant = state === 'giant' || state === 'giant-me' || state === 'heave';

const hud: CoopHud = {
  room, me: 1, ping: state === 'hud' ? 240 : 40, up: true, now: 100, mates: [mate(2, 'fight'), mate(3, 'wait'), mate(4, 'walk')],
  meter: 0.72, streak: 3, streakEnds: 138, giant: isGiant ? giant : null,
  voyage: state === 'vote' ? { isle: 'frost', name: 'An', left: 14, mine: false, voted: false, yes: 2, all: 4 } : null,
  helping: state === 'help' ? { name: 'An', f: { fish: 1, x: 0, y: 0, z: 0, h: 0, dist: 7, tension: 0.6, stamina: 0.45, action: 'tired', warn: 'pull', pull: 0 } } : null,
  line: isGiant ? { tension: 0.64, wear: 0.3 } : null,
};
const hs: HudState = {
  env: { day: 0, hour: 16.5, weather: 'clear', night: 0, cloud: 0, rain: 0, wind: 0, fog: 0, flash: 0 }, isle: 'bay', boatSpeed: null,
  quests: [{ kind: 'catch', species: 'butterfly', isle: null, min: 0, goal: 3, have: 1, reward: 35 }, { kind: 'size', species: null, isle: 'bay', min: 40, goal: 1, have: 1, reward: 30 }, { kind: 'night', species: null, isle: 'frost', min: 0, goal: 2, have: 0, reward: 50 }],
  tutor: params.has('tutor') ? { step: { id: 'cast', title: 'Quăng cần thử', text: 'Giữ chuột trái lấy lực, thả ra gần bóng cá trước mặt.', target: 'fish', n: 3, of: 8 }, x: 0.6, y: 0.5, off: false, show: true } : null,
  phase: 'walk', coins: 186, bucket: 5, rod: RODS.bamboo, bait: BAITS.shrimp, baitLeft: 7, charge: 0, castDist: 0, fight: null, prompt: state === 'hud' ? 'F · Vợt cá giúp An' : null, luck: 0.6,
};

async function main() {
  ui.update(1 / 60, hs);
  const lobbies = ['lobby', 'empty', 'offline'];
  if (lobbies.includes(state)) {
    hs.phase = 'title'; ui.update(1 / 60, hs); ui.showTitle(true, true);
    coop.showLobby({ up: state !== 'offline', name: 'Lộc', skin: 2, error: null, busy: false, list: state === 'lobby' ? [{ code: 'KQ7M', host: 'An', players: 2, isle: 'bay' }, { code: 'W3ZD', host: 'Bảo Ngọc Phương Nam', players: 4, isle: 'frost' }, { code: 'P9AA', host: 'Tí', players: 1, isle: 'ember' }] : [] });
  } else if (state === 'title') {
    hs.phase = 'title'; ui.update(1 / 60, hs); ui.showTitle(true, true);
  } else if (state === 'invite') {
    hs.phase = 'pause'; ui.update(1 / 60, hs); coop.update(0, hud); ui.showPause(true, save.settings); coop.showInvite(room, ['http://192.168.1.23:5181']);
  } else {
    const tick = () => { ui.update(1 / 60, hs); coop.update(1 / 60, hud); };
    tick(); setInterval(tick, 16);
    if (state === 'hud' || state === 'chat' || isGiant) {
      coop.line(null, 'An đã vào phòng', null);
      coop.line('An', 'ra đầu cầu đi, cá nhiều lắm', MATE_COLORS[1]);
      coop.line('Bảo Ngọc Phương Nam', '<b>đợi tí</b> đang kéo con to', MATE_COLORS[2]);
    }
    if (state === 'hud') {
      coop.catchCard('An', { species: 'swordfish', cm: 214, kg: 67.2, value: 250 }, { shared: true, bonus: 50, streak: 3, net: 'Tí' });
      coop.catchCard('Tí', { species: 'clownfish', cm: 11, kg: 0.07, value: 13 }, { shared: false, bonus: 0, streak: 1, net: null });
    }
    if (state === 'chat') coop.openChat();
    if (isGiant) ui.hint('Mực đã nổi ngoài đầu cầu!');
  }
  await document.fonts.ready;
  Object.assign(window, { coop, hud, log });
  document.title = 'ready';
}
void main();
