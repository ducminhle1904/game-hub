// Trang dev: /dev-ui.html?s=hud|boat|charge|fight|danger|jump|slack|wear|anchor|thrash|title|shop|book|chart|catch|map|pause|help|toast|tutor|tutoroff|boss|legendbook|legendcatch|ending|audio&bg=1
// thêm &isle=frost&hour=22&weather=storm để đổi trời đất
import type { Fight, HudState, SaveData, Sfx, BaitId, RodId, Env, IsleId, Weather } from './contracts.ts';
import { createUi } from './ui/index.ts';
import './touch.css';
import { createAudio, type ProceduralAudio } from './audio/index.ts';
import { RODS, BAITS } from './sim/data.ts';
import { newSave, BOAT_PRICE, CHART_PRICE } from './sim/economy.ts';

const params = new URLSearchParams(location.search);
const state = params.get('s') ?? 'hud';
if (params.has('bg')) document.body.classList.add('bg');

const save: SaveData = {
  ...newSave(), coins: 186, rods: ['bamboo'], bait: 'shrimp', baits: { worm: 0, shrimp: 7, lure: 0, spinner: 3, glow: 0 }, boat: true, charts: ['bay', 'frost'], questsDone: 4,
  quests: [
    { kind: 'catch', species: 'butterfly', isle: null, min: 0, goal: 3, have: 1, reward: 35 },
    { kind: 'size', species: null, isle: 'bay', min: 40, goal: 1, have: 1, reward: 30 },
    { kind: 'night', species: null, isle: 'frost', min: 0, goal: 2, have: 0, reward: 50 },
  ],
  bucket: [
    { species: 'clownfish', cm: 11, kg: 0.07, value: 13 }, { species: 'snapper', cm: 58, kg: 3.13, value: 51 },
    { species: 'puffer', cm: 29, kg: 0.76, value: 40 }, { species: 'butterfly', cm: 18, kg: 0.19, value: 18 },
    { species: 'swordfish', cm: 214, kg: 67, value: 250 },
  ],
  log: { clownfish: { n: 6, bestCm: 13 }, snapper: { n: 2, bestCm: 58 }, puffer: { n: 1, bestCm: 29 }, butterfly: { n: 3, bestCm: 20 }, swordfish: { n: 1, bestCm: 214 } },
};

async function audioReport() {
  const names: Sfx[] = ['charge', 'cast', 'plop', 'nibble', 'bite', 'strike', 'warn', 'jump', 'splash', 'snap', 'escape', 'land', 'coin', 'buy', 'click', 'open', 'step', 'stepWood', 'meow', 'purr', 'newfish', 'thunder', 'page', 'quest', 'board', 'horn', 'omen', 'phase', 'firework', 'legend', 'launch', 'stow', 'miss', 'coins'];
  const render = async (sec: number, run: (a: ProceduralAudio, c: OfflineAudioContext) => void) => {
    const c = new OfflineAudioContext(1, Math.ceil(44100 * sec), 44100), a = createAudio(c);
    run(a, c);
    const d = (await c.startRendering()).getChannelData(0);
    let peak = 0, sum = 0;
    for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
    return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4) };
  };
  /** gọi update() mỗi 50 ms trong lúc render */
  const drive = (c: OfflineAudioContext, sec: number, fn: () => void) => { fn(); for (let t = 0.05; t < sec - 0.01; t += 0.05) void c.suspend(t).then(() => { fn(); void c.resume(); }); };
  const out: Record<string, { peak: number; rms: number; l?: number; r?: number }> = {};
  for (const n of names) out[n] = await render(n === 'thunder' || n === 'legend' || n === 'omen' ? 3.5 : 1.8, (a) => a.play(n));
  const env = { day: 0, hour: 12, weather: 'clear' as const, night: 0, cloud: 0, rain: 0, wind: 0, fog: 0, flash: 0 };
  const world = { env, isle: 'bay' as const, boat: 0, mood: 0 as const };
  const silentBed = (a: ProceduralAudio) => a.volume(0.8, 0);
  const loop = (reel: number, tension: number, shore: number) => render(4, (a, c) => { silentBed(a); drive(c, 4, () => a.update(0.05, { reel, tension, shore, map: false, ...world })); });
  out['loop:shore'] = await loop(0, 0, 1);
  out['loop:reel+shore0'] = await loop(1.9, 0, 0);
  out['loop:line0.95+shore0'] = await loop(0, 0.95, 0);
  out['music20s'] = await render(20, (a) => { a.volume(0, 0.6); a.schedule(20); });
  out['music20s:map'] = await render(20, (a, c) => { a.volume(0, 0.6); drive(c, 20, () => a.update(0.05, { reel: 0, tension: 0, shore: 0, map: true, ...world })); });
  const scene = (sec: number, e: Partial<typeof env>, isle: 'bay' | 'frost' | 'ember' | 'ruins', boat: number, music = 0, mood: 0 | 1 | 2 | 3 = 0) => render(sec, (a, c) => { a.volume(0.8, music); drive(c, sec, () => a.update(0.05, { reel: 0, tension: 0, shore: 0, map: false, env: { ...env, ...e }, isle, boat, mood })); });
  out['loop:rain'] = await scene(4, { rain: 1 }, 'bay', 0);
  out['loop:wind'] = await scene(6, { wind: 1 }, 'bay', 0);
  out['loop:boat'] = await scene(4, {}, 'bay', 1);
  out['loop:crickets'] = await scene(4, { night: 1 }, 'bay', 0);
  out['loop:ember'] = await scene(6, {}, 'ember', 0);
  out['loop:frost'] = await scene(6, { wind: 0.6 }, 'frost', 0);
  for (const i of ['bay', 'frost', 'ember', 'ruins'] as const) out[`music12s:${i}`] = await scene(12, {}, i, 0, 0.6);
  out['music12s:bay-night'] = await scene(12, { night: 1 }, 'bay', 0, 0.6);
  for (const [n, m] of [['fight', 1], ['legend', 2], ['ending', 3]] as const) out[`music12s:${n}`] = await scene(12, {}, 'bay', 0, 0.6, m);
  out['worst-storm'] = await render(4, (a, c) => { a.volume(1, 1); for (const n of names) a.play(n, { gain: 1.5 }); drive(c, 4, () => a.update(0.05, { reel: 2, tension: 1, shore: 1, map: true, env: { ...env, rain: 1, wind: 1, night: 1 }, isle: 'frost', boat: 1, mood: 2 })); });
  out['worst-case'] = await render(4, (a, c) => { a.volume(1, 1); for (const n of names) a.play(n, { gain: 1.5 }); drive(c, 4, () => a.update(0.05, { reel: 2, tension: 1, shore: 1, map: true, ...world, mood: 2 })); });
  // tiếng có hướng: tai ở gốc, nhìn về -Z; đo riêng hai kênh
  const spots = { 'giữa 3 m': { x: 0, z: -3 }, 'trái 9 m': { x: -9, z: 0 }, 'phải 9 m': { x: 9, z: 0 }, 'xa 40 m': { x: 0, z: -40 } };
  for (const n of ['splash', 'launch'] as const) for (const [name, at] of [['không hướng', undefined], ...Object.entries(spots)] as const) {
    const c = new OfflineAudioContext(2, 44100 * 1.5, 44100), a = createAudio(c);
    a.update(0.05, { reel: 0, tension: 0, shore: 0, map: false, ...world, ear: { x: 0, z: 0, yaw: 0 } });
    // update() mở cả sóng và nhạc: tắt nhạc, hạ sóng cho phép đo chỉ còn hiệu ứng
    a.volume(0.8, 0);
    a.play(n, { at });
    const buf = await c.startRendering();
    let peak = 0;
    const [l, r] = [0, 1].map((ch) => { let sum = 0; for (const v of buf.getChannelData(ch)) { peak = Math.max(peak, Math.abs(v)); sum += v * v; } return Math.sqrt(sum / buf.length); });
    out[`${n} ${name}`] = { peak: +peak.toFixed(3), rms: +Math.sqrt((l * l + r * r) / 2).toFixed(4), l: +l.toFixed(4), r: +r.toFixed(4) };
  }
  return out;
}

async function main() {
  if (state === 'audio') {
    const out = await audioReport();
    const pre = document.body.appendChild(document.createElement('pre'));
    pre.textContent = Object.entries(out).map(([k, v]) => `${k.padEnd(24)} peak ${v.peak.toFixed(3)}  rms ${v.rms.toFixed(4)}${v.l === undefined ? '' : `  L ${v.l.toFixed(4)}  R ${v.r!.toFixed(4)}`}`).join('\n');
    Object.assign(window, { audioReport: out });
    document.title = 'ready';
    return;
  }

  const log: string[] = [];
  const say = (name: string) => (...a: unknown[]) => { log.push(`${name} ${JSON.stringify(a)}`); };
  Object.assign(window, { uiLog: log });
  const ui = createUi(document.querySelector<HTMLElement>('#ui')!, {
    play: say('play'), resume: say('resume'), keep: say('keep'), free: say('free'), close: say('close'), coop: say('coop'), reset: say('reset'), settings: say('settings'),
    sell: (i) => { say('sell')(i); save.coins += (i === 'all' ? save.bucket.splice(0) : save.bucket.splice(i, 1)).reduce((s, c) => s + c.value, 0); ui.showShop(save); },
    buyBoat: () => { say('buyBoat')(); save.coins -= BOAT_PRICE; save.boat = true; ui.showShop(save); },
    buyChart: (id) => { say('buyChart')(id); save.coins -= CHART_PRICE[id]; save.charts.push(id); ui.showShop(save); },
    skipTutor: say('skipTutor'), home: say('home'), claim: (i) => { say('claim')(i); save.coins += save.quests[i].reward; save.quests[i].have = 0; ui.showShop(save); }, sail: say('sail'),
    buyRod: (id: RodId) => { say('buyRod')(id); save.coins -= RODS[id].price; save.rods.push(id); save.rod = id; ui.showShop(save); },
    useRod: (id) => { save.rod = id; ui.showShop(save); },
    buyBait: (id: BaitId, n) => { say('buyBait')(id, n); save.coins -= BAITS[id].price * n; save.baits[id] += n; ui.showShop(save); },
    useBait: (id) => { save.bait = id; ui.showShop(save); },
  });

  const fights: Record<string, Partial<Fight>> = {
    fight: { dist: 8.4, tension: 0.62, stamina: 0.7, action: 'pull', warn: null, pull: -0.8, slack: 0, wear: 0 },
    danger: { dist: 12.6, tension: 0.93, stamina: 0.85, action: 'dive', warn: null, pull: 0.2, slack: 0, wear: 0.45 },
    wear: { dist: 9.8, tension: 0.73, stamina: 0.5, action: 'pull', warn: null, pull: -0.7, slack: 0, wear: 0.88 },
    jump: { dist: 6.2, tension: 0.55, stamina: 0.45, action: 'rest', warn: { action: 'jump', k: 0.6 }, pull: 0, slack: 0, wear: 0.15 },
    anchor: { dist: 7.5, tension: 0.4, stamina: 0.6, action: 'anchor', warn: null, pull: 0, slack: 0, wear: 0 },
    thrash: { dist: 5.5, tension: 0.45, stamina: 0.4, action: 'thrash', warn: null, pull: 0, slack: 0, wear: 0 },
    slack: { dist: 3.1, tension: 0.12, stamina: 0.15, action: 'tired', warn: null, pull: 0, slack: 0.7, wear: 0 },
  };
  const hour = Number(params.get('hour') ?? 16.5), weather = (params.get('weather') ?? 'clear') as Weather, isle = (params.get('isle') ?? 'bay') as IsleId;
  const env: Env = { day: 0, hour, weather, night: hour < 6 || hour >= 18 ? 1 : 0, cloud: 0, rain: 0, wind: 0, fog: 0, flash: 0 };
  save.isle = isle;
  for (const f of Object.values(fights)) Object.assign(f, { fish: { species: 'grouper' }, phase: 0, phases: 1 });
  fights.boss = { ...fights.fight, fish: { species: 'kingSword' } as Fight['fish'], phase: 1, phases: 3 };
  if (state === 'ending' || state === 'legendbook') { save.log.kingSword = { n: 1, bestCm: 240 }; if (state === 'ending') for (const id of ['ghostShark', 'fireAngler', 'starManta'] as const) save.log[id] = { n: 1, bestCm: 200 }; }
  const hs: HudState = {
    env, isle, quests: save.quests, boatSpeed: state === 'boat' ? 3.2 : null,
    tutor: state.startsWith('tutor') ? { step: { id: 'cast', title: 'Quăng cần thử', text: 'Giữ chuột trái lấy lực, thả ra gần bóng cá trước mặt.', target: 'fish', n: 3, of: 8 }, x: state === 'tutor' ? 0.64 : 0.96, y: state === 'tutor' ? 0.55 : 0.3, off: state === 'tutoroff', show: true } : null,
    phase: state === 'charge' ? 'charge' : state in fights ? 'fight' : 'walk', coins: save.coins, bucket: 5, rod: RODS.bamboo, bait: BAITS.shrimp, baitLeft: 7,
    charge: 0.66, castDist: 14, fight: (fights[state] as Fight) ?? null, prompt: state === 'hud' ? 'E · Mở sạp' : state === 'boat' && params.has('land') ? 'E · Lên cầu' : null, luck: state === 'hud' ? 0.6 : 0,
  };
  ui.update(1 / 60, hs);
  if (state === 'title') { hs.phase = 'title'; ui.update(1 / 60, hs); ui.showTitle(true, false); }
  if (state === 'shop') { hs.phase = 'shop'; ui.update(1 / 60, hs); ui.showShop(save); }
  if (state === 'catch') { hs.phase = 'caught'; ui.update(1 / 60, hs); ui.showCatch({ species: 'swordfish', cm: 214, kg: 67.2, value: 250 }, { isNew: true, isRecord: true }); }
  if (state === 'book') { hs.phase = 'book'; ui.update(1 / 60, hs); ui.showBook(save); }
  if (state === 'chart') { hs.phase = 'chart'; ui.update(1 / 60, hs); ui.showChart(save); }
  if (state === 'banner') { ui.update(1 / 60, { ...hs, isle: 'frost' }); hs.isle = 'frost'; }
  if (state === 'legendbook') { hs.phase = 'book'; ui.update(1 / 60, hs); ui.showBook(save); document.querySelector<HTMLElement>('[data-f=legend]')!.click(); }
  if (state === 'legendcatch') { hs.phase = 'caught'; ui.update(1 / 60, hs); ui.showCatch({ species: 'kingSword', cm: 251, kg: 110, value: 900 }, { isNew: true, isRecord: false }); }
  if (state === 'ending') { hs.phase = 'ending'; ui.update(1 / 60, hs); ui.showEnding(save); }
  if (state === 'help') { hs.phase = 'pause'; ui.update(1 / 60, hs); ui.showPause(true, save.settings); document.querySelector<HTMLElement>('[data-a=help]')!.click(); }
  if (state === 'map') { hs.phase = 'map'; ui.update(1 / 60, hs); ui.showMap(save); }
  if (state === 'pause') { hs.phase = 'pause'; ui.update(1 / 60, hs); ui.showPause(true, save.settings); }
  if (state === 'toast') { ui.toast('+51 xu', 'good'); ui.toast('Đã có hải đồ Đảo Băng Tâm', 'good'); ui.toast('Giật sớm quá, cá giật mình!', 'bad'); ui.hint('Phao nhấp nhẹ là cá đang rỉa. Đợi phao CHÌM hẳn rồi hãy bấm chuột trái!'); ui.shout('CẮN CÂU!'); }
  if (state === 'boss') setTimeout(() => { ui.toast('+51 xu', 'good'); ui.hint('Cá huyền thoại đổi chiêu mỗi hiệp. Nhìn hiệu lệnh rồi mới kéo, đừng tham!'); ui.shout('NÓ NỔI GIẬN!'); }, 2200);
  if (state !== 'toast') setInterval(() => { hs.coins = save.coins; ui.update(1 / 60, hs); }, 16);
  await document.fonts.ready;
  Object.assign(window, { ui, hs, log, save });
  document.title = 'ready';
}
void main();
