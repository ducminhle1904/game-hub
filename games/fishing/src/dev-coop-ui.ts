// Trang dev: /fishing/dev-coop-ui.html?s=lobby|empty|offline|hud|help|giant|giant-me|heave|freeze|freeze-me|heat|heat-me|turn (&soon=1: lúc báo trước)|vote|chat|invite |order|order-done|rush|relay|relay-me|crate|crate-solo|crate-pull|crate-warn|crate-surge|ring|ring-me|ring-by|chest|chest-near|chest-dig|chest-wait|pot|job-fight (&tutor=1: kèm thẻ hướng dẫn)
import bg from '../docs/images/bay.webp';
import type { HudState } from './contracts.ts';
import type { CoopHud, Mate } from './coop/contracts.ts';
import { MATE_COLORS } from './coop/contracts.ts';
import type { GiantState, Job, Order, RoomInfo } from '../shared/coop.ts';
import { createUi } from './ui/index.ts';
import { createCoopUi } from './coop/ui.ts';
import { RODS, BAITS } from './sim/data.ts';
import { newSave } from './sim/economy.ts';
import './touch.css'; // nạp sau cùng như game, để chỉ hiện một bản lời theo cách đang chơi

const params = new URLSearchParams(location.search);
const state = params.get('s') ?? 'hud';
document.body.style.backgroundImage = `url(${bg})`;

const log: string[] = [];
const say = (name: string) => (...a: unknown[]) => { log.push(`${name} ${JSON.stringify(a)}`); };
const host = document.querySelector<HTMLElement>('#ui')!;
const save = newSave();
const ui = createUi(host, {
  play: say('play'), resume: say('resume'), keep: say('keep'), free: say('free'), close: say('close'), reset: say('reset'), settings: say('settings'), sell: say('sell'),
  buyBoat: say('buyBoat'), buyChart: say('buyChart'), skipTutor: say('skipTutor'), home: say('home'), claim: say('claim'), sail: say('sail'), buyRod: say('buyRod'), useRod: say('useRod'), buyBait: say('buyBait'), useBait: say('useBait'), coop: say('coop'),
});
const coop = createCoopUi(host, { open: say('open'), close: say('close'), refresh: say('refresh'), profile: say('profile'), create: say('create'), join: say('join'), leave: say('leave'), chat: say('chat'), vote: say('vote') });

const names = ['Lộc', 'An', 'Bảo Ngọc Phương Nam', 'Tí'];
const BOSS: Record<string, Partial<GiantState>> = { freeze: { kind: 'narwhal', action: 'freeze' }, heat: { kind: 'crab', action: 'heat' }, turn: { kind: 'turtle', action: 'turn', dir: -1, target: 0 } };
const special = BOSS[state.replace('-me', '')];
const isle = !special ? 'bay' : special.kind === 'narwhal' ? 'frost' : special.kind === 'crab' ? 'ember' : 'ruins';
const room: RoomInfo = { code: 'KQ7M', host: 1, isle, players: names.map((name, i) => ({ id: i + 1, name, skin: i, ready: false, bot: false, ping: 40, away: i === 3 })) };
const mate = (id: number, k: Mate['k']): Mate => ({ id, order: id - 1, name: names[id - 1], skin: id - 1, away: id === 4, k, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, v: 0, rod: 'bamboo', reel: false, steer: 0, lower: false, lure: null, boat: null, aboard: 0, help: 0, f: null, crew: [0, 4, 12, 60][id - 1], taps: 0 });
const giant: GiantState = { kind: 'squid', dir: 0, x: 0, y: 0, z: -38, h: 0, k: 1, hp: 0.62, phase: 1, action: 'lunge', warn: null, target: state.endsWith('-me') ? 1 : 2, heave: 0.55, lines: [1, 2].map((id) => ({ id, tension: 0.5, wear: 0.2 })), left: 83 };
if (state === 'heave') Object.assign(giant, { action: 'heave', target: 0 });
if (special) Object.assign(giant, special);
if (params.has('soon')) giant.warn = { action: giant.action as Exclude<GiantState['action'], 'roll' | 'tired'>, k: 0.5 };
const isGiant = state === 'giant' || state === 'giant-me' || state === 'heave' || !!special;

const order: Order = { n: 1, by: [1, 3], ends: 100 + 431, reward: 90, lines: [
  { kind: 'species', species: 'clownfish', min: 0, goal: 3, have: 1 }, { kind: 'big', species: null, min: 5, goal: 2, have: 2 }, { kind: 'night', species: null, min: 0, goal: 2, have: 0 },
] };
if (state === 'order-done') { order.by = [1, 2, 3]; order.lines[0] = { kind: 'kinds', species: null, min: 0, goal: 4, have: 4 }; }
const crate = (warn: number, surge: boolean, n: number) => ({ k: 'crate' as const, x: 0, y: 0, z: -20, far: 0.45, warn, surge, lines: [1, 2].slice(0, n).map((id) => ({ id, tension: 0.5, wear: 0.2 })) });
const relay = (i: number) => ({ k: 'relay' as const, ids: [1, 2, 3, 1], i });
const ringJ = (spotter: number, by: number) => ({ k: 'ring' as const, x: 0, z: -12, spotter, by });
const chestJ = (dig: number, on: number) => ({ k: 'chest' as const, x: 0, z: 0, dig, on });
const JOB: Record<string, Job extends infer J ? J extends Job ? Omit<J, 'n' | 'ends'> : never : never> = {
  rush: { k: 'rush', x: 0, z: -14, have: 3, goal: 5 }, relay: relay(1), 'relay-me': relay(0), 'job-fight': relay(0),
  crate: crate(0, false, 0), 'crate-solo': crate(0, false, 1), 'crate-pull': crate(0, false, 2), 'crate-warn': crate(0.6, false, 2), 'crate-surge': crate(0, true, 2),
  ring: ringJ(2, 0), 'ring-me': ringJ(1, 0), 'ring-by': ringJ(2, 3),
  chest: chestJ(0, 0), 'chest-near': chestJ(0, 0), 'chest-dig': chestJ(0.6, 2), 'chest-wait': chestJ(0, 1),
};
const job = JOB[state] ? ({ ...JOB[state], n: 1, ends: 100 + 52 } as Job) : null;

const hud: CoopHud = {
  room, me: 1, ping: state === 'hud' ? 240 : 40, up: true, now: 100, mates: [mate(2, 'fight'), mate(3, 'wait'), mate(4, 'walk')],
  meter: 0.72, streak: 3, streakEnds: 138, giant: isGiant ? giant : null,
  voyage: state === 'vote' ? { isle: 'frost', name: 'An', left: 14, mine: false, voted: false, yes: 2, all: 4 } : null,
  helping: state === 'help' ? { name: 'An', f: { fish: 1, x: 0, y: 0, z: 0, h: 0, dist: 7, tension: 0.6, stamina: 0.45, action: 'tired', warn: 'pull', pull: 0 } } : null,
  line: isGiant || (state.startsWith('crate-')) ? { tension: 0.64, wear: 0.3 } : null,
  order, job, pot: { by: state === 'pot' ? [1, 3] : [], kinds: [], cool: 0 }, crew: 3, chest: !state.startsWith('chest') ? null : state === 'chest' ? 17 : 1.4,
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
    if (state === 'job-fight') { hs.phase = 'fight'; hs.fight = { fish: { species: 'swordfish' }, tension: 0.6, wear: 0.2, dist: 9, stamina: 0.6, action: 'pull', pull: 0, warn: null, legend: null, slack: false, band: null } as never; }
    const tick = () => { ui.update(1 / 60, hs); coop.update(1 / 60, hud); };
    tick(); setInterval(tick, 16);
    if (state === 'hud' || state === 'chat' || isGiant || job) {
      coop.line(null, 'An đã vào phòng', null);
      coop.line('An', 'ra đầu cầu đi, cá nhiều lắm', MATE_COLORS[1]);
      coop.line('Bảo Ngọc Phương Nam', '<b>đợi tí</b> đang kéo con to', MATE_COLORS[2]);
    }
    if (state === 'hud') {
      coop.catchCard('An', { species: 'swordfish', cm: 214, kg: 67.2, value: 250 }, { shared: true, bonus: 50, streak: 3, net: 'Tí' });
      coop.catchCard('Tí', { species: 'clownfish', cm: 11, kg: 0.07, value: 13 }, { shared: false, bonus: 0, streak: 1, net: null });
    }
    if (state === 'chat') coop.openChat();
    if (isGiant) ui.hint('Trùm đã nổi ngoài đầu cầu!');
    if (job) ui.hint('Thuyền trưởng gọi cả nhóm!');
  }
  await document.fonts.ready;
  Object.assign(window, { coop, hud, log });
  document.title = 'ready';
}
void main();
