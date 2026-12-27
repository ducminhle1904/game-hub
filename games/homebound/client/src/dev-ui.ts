// Xem mọi màn và trạng thái của giao diện mà không cần server. ?s=<tên cảnh> để chụp, ?bg=<ảnh> làm nền.
import * as THREE from 'three';
import { el } from '@hub/core/ui/dom.ts';
import { itemIndex, N_ITEMS, SITES } from '../../shared/data.ts';
import type { CampState, SaveData } from '../../shared/types.ts';
import { createAudio } from './audio/index.ts';
import { CREW, type HudState, type MenuSpot, type SoundKey, type Tag } from './contracts.ts';
import { createUI } from './ui/index.ts';

const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector<HTMLCanvasElement>('#view')!, alpha: true, antialias: true });
const fit = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); };
addEventListener('resize', fit); fit();
const audio = createAudio();
const q = new URLSearchParams(location.search), s = q.get('s') ?? '';
if (q.has('bg')) document.body.style.background = `url(${q.get('bg')}) center / cover`;
const say = (t: string) => () => ui.toast(t);
const calls: string[] = [];
Object.assign(window, { __calls: calls });
const ui = createUI(document.querySelector<HTMLElement>('#ui')!, {
  solo: (v) => { calls.push(`solo ${v?.id ?? 'mới'}`); show('game'); }, create: say('Mở phòng'), join: (c) => { calls.push(`join ${c}`); ui.toast(`Vào phòng ${c}`); }, leave: () => show('menu'), resume: () => ui.pause(false),
  prefs: (p) => audio.volumes(p.master, p.music, p.sfx), sound: (k) => audio.play(k), spot: (m) => calls.push(`spot ${m}`), craft: (i) => calls.push(`craft ${i}`), item: (i) => calls.push(`item ${i}`), toss: (k, n) => calls.push(`toss ${k} ${n}`), skip: () => calls.push('skip'),
});

const pack = Array<number>(N_ITEMS).fill(0);
const fill = (o: Partial<Record<Parameters<typeof itemIndex>[0], number>>) => { pack.fill(0); for (const [id, n] of Object.entries(o)) pack[itemIndex(id as 'ore')] = n; return pack; };
const h: HudState = { hp: 80, o2: 62, en: 90, air: false, goal: 'Đào quặng ở lối mòn phía đông', goalDir: 0.7, goalDist: 46, prompt: null, hold: 0, aiming: false, blocked: false, strain: -1, down: 0, pack, day: 3, clock: 0.3, storm: -1, stormLeft: 0, raid: 0, boss: -1, shield: -1, count: -1, countText: '' };
const camp: CampState = { place: 'reu', day: 3, clock: 0.3, at: 0, storm: null, raid: 0, stock: Array(N_ITEMS).fill(0), nodes: '', sites: SITES.map(() => ({ got: [], done: 0 })), plots: [], ups: 4, rocks: 0, caches: 0, laid: [], drops: [], shield: 0, beds: [], seats: [], launch: 0, left: 0, ship: null };
const save = (id: string, day: number, names: string[], done: number): SaveData => ({ v: 1, id, at: day, seed: 1, names, day, clock: 0, stock: [], nodes: '', sites: SITES.map((d) => ({ got: [], done: ['bench', 'dome', 'garden', 'shield', 'radar', 'frame'].indexOf(d.id) >= 0 && ['bench', 'dome', 'garden', 'shield', 'radar', 'frame'].indexOf(d.id) < done ? 1 : 0 })), plots: [], ups: 0, rocks: 0, caches: 0, loads: [], lamps: [], won: false, stats: { sec: 0, kills: 0, mined: 0, downs: 0, carried: 0 } });
ui.saves([save('a', 4, ['Minh Anh', 'Bảo Ngọc Phương'], 4), save('b', 2, ['Khôi'], 1)]);
let tags: Tag[] = [], load = 0.64;
const HOT: [MenuSpot, number, number][] = [['helm', 0.62, 0.55], ['radio', 0.82, 0.4], ['locker', 0.45, 0.45], ['panel', 0.72, 0.75]];
const hot = () => ui.hot(HOT.map(([spot, x, y]) => ({ spot, x: x * innerWidth, y: y * innerHeight })));

function show(name: string) {
  Object.assign(h, { hp: 80, o2: 62, en: 90, prompt: null, hold: 0, aiming: false, strain: -1, down: 0, storm: -1, raid: 0, boss: -1, shield: -1, count: -1, clock: 0.3, goalDist: 46 });
  fill({ scrap: 5, ore: 7, fiber: 3, gel: 2, hop: 2, lamp: 1, berry: 3 });
  tags = [];
  const [kind, sub] = name.split('-');
  if (kind === 'menu') { ui.screen('menu'); ui.at((sub ?? 'deck') as MenuSpot); hot(); return; }
  if (kind === 'loading' || kind === 'cine') { ui.screen(kind); if (kind === 'loading') ui.loading(load); return; }
  ui.screen('game');
  if (kind === 'end') return ui.end({ sec: 2710, kills: 63, mined: 184, downs: 4, carried: 4 }, 4);
  ui.camp(camp); ui.hud(h);
  ui.pause(kind === 'pause');
  ui.room({ code: 'KMQT', host: 1, players: [{ id: 1, name: 'Minh Anh', skin: 0, ready: true, bot: false, ping: 20, away: false }, { id: 2, name: 'Bảo Ngọc Phương', skin: 1, ready: true, bot: false, ping: 30, away: false }] }, 1);
  const tag = (name: string, i: number, x: number, y: number): Tag => ({ id: i, name, color: CREW[i].color, x: x * innerWidth, y: y * innerHeight, down: false, seen: true });
  tags = [tag('Bảo Ngọc Phương', 1, 0.3, 0.42)];
  if (kind === 'game') Object.assign(h, { prompt: 'Đào quặng', hold: 0.6 });
  if (kind === 'attack') Object.assign(h, { raid: 9, boss: 0.65, shield: 55, storm: 0, stormLeft: 42, clock: 0.64, goal: 'Giữ trại', aiming: true, en: 40 });
  if (kind === 'warn') Object.assign(h, { storm: 31, clock: 0.36, goal: 'Về trại tránh bão' });
  if (kind === 'count') Object.assign(h, { count: 78, countText: 'Hâm máy Tàu Nhảy', shield: 90 });
  if (kind === 'carry') Object.assign(h, { strain: 0.6, prompt: 'Thả lõi' });
  if (kind === 'down') Object.assign(h, { down: 9, hp: 0 });
  if (kind === 'bag') { fill({ scrap: 6, ore: 5, fiber: 4, crystal: 2, gel: 1, hop: 2, lamp: 1, boom: 1, berry: 2 }); ui.hud(h); ui.panel('bag'); }
  if (kind === 'bench') { camp.stock.fill(0); fill(sub === 'ok' ? { ore: 6, scrap: 4 } : { ore: 2, scrap: 5 }); ui.hud(h); ui.panel('bench'); ui.camp(camp); }
}

const panel = document.querySelector<HTMLElement>('#panel')!;
const btn = (t: string, f: () => void) => { const b = el('button', '', t); b.onclick = f; return b; };
const range = (t: string, min: number, max: number, v: number, f: (v: number) => void) => {
  const i = el('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = 'any'; i.value = String(v); i.oninput = () => f(+i.value);
  panel.append(el('label', '', t, i));
};
panel.append(el('div', '', ...['menu', 'menu-helm', 'menu-radio', 'menu-locker', 'menu-panel', 'loading', 'cine', 'game', 'warn', 'attack', 'count', 'carry', 'down', 'bag', 'bench', 'bench-ok', 'pause', 'end'].map((n) => btn(n, () => show(n)))));
range('máu', 0, 100, h.hp, (v) => { h.hp = v; }); range('oxy', 0, 100, h.o2, (v) => { h.o2 = v; }); range('giờ', 0, 1, h.clock, (v) => { h.clock = v; }); range('khiên', -1, 100, -1, (v) => { h.shield = v; }); range('căng', -1, 1, -1, (v) => { h.strain = v; });
panel.append(el('div', '', btn('nhận món', () => ui.got(1, 2)), btn('trúng', () => ui.hitmarker(false)), btn('bị đánh', () => ui.hurt(Math.random() * 6.28)), btn('biển', () => ui.banner('Trại đã có điện', 'Lõi lò cắm vào ổ'))));
const sounds: SoundKey[] = ['uiClick', 'shot', 'dig', 'got', 'full', 'store', 'put', 'built', 'made', 'plant', 'pick', 'lay', 'eat', 'hop', 'toss', 'boom', 'rock', 'spit', 'splash', 'slam', 'roar', 'steal', 'thunder', 'horn', 'shieldUp', 'shieldDown', 'shieldHit', 'douse', 'patch', 'stow', 'flare', 'crash', 'liftoff', 'day', 'bag', 'lever', 'splashStep'];
const pickSound = el('select', '', ...sounds.map((k) => el('option', '', k)));
const amb = el('select', '', ...['menu', 'ship', 'reu', 'đêm', 'bão'].map((k) => el('option', '', k)));
amb.onchange = () => audio.ambience({ place: amb.value === 'menu' || amb.value === 'ship' ? amb.value : 'reu', night: +(amb.value === 'đêm'), storm: +(amb.value === 'bão'), danger: +(amb.value === 'bão'), alarm: +(amb.value === 'ship'), power: true }, 0);
panel.append(el('div', '', pickSound, btn('nghe', () => audio.play(pickSound.value as SoundKey)), amb));
if (s) panel.style.display = 'none';
show(s || 'menu');

/** CPU của hud + tags + render, ms mỗi khung */
const perf = { n: 0, sum: 0, max: 0, calls: 0 };
Object.assign(window, { __perf: perf, __ui: ui });
renderer.info.autoReset = false;
let then = performance.now(), got = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - then) / 1000); then = now;
  renderer.info.reset(); renderer.setScissorTest(false); renderer.clear();
  if (s === 'game' && now - got > 900) { got = now; ui.got(1, 2); }
  const t = performance.now();
  ui.hud(h); ui.tags(tags); ui.render(renderer, dt);
  const ms = performance.now() - t;
  perf.calls = renderer.info.render.calls;
  // bỏ 60 khung đầu: đang biên dịch shader
  if (++perf.n > 60) { perf.sum += ms; perf.max = Math.max(perf.max, ms); }
});
