// Xem mọi màn và trạng thái HUD mà không cần server. ?s=menu|loading|game|pause|down|carry|low để chụp.
import * as THREE from 'three';
import { el } from '@hub/core/ui/dom.ts';
import { createAudio } from './audio/index.ts';
import { CREW, type HudState, type SoundKey, type Tag } from './contracts.ts';
import { createUI } from './ui/index.ts';

const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector<HTMLCanvasElement>('#view')!, alpha: true, antialias: true });
const fit = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); };
addEventListener('resize', fit); fit();
const audio = createAudio();
const s = new URLSearchParams(location.search).get('s') ?? '';
const say = (t: string) => () => ui.toast(t);
const ui = createUI(document.querySelector<HTMLElement>('#ui')!, {
  solo: () => show('game'), create: say('Tạo phòng'), join: (c) => ui.toast(`Vào phòng ${c}`), leave: () => show('menu'), resume: () => ui.pause(false), again: say('Chơi lại'),
  prefs: (p) => audio.volumes(p.master, p.music, p.sfx), sound: (k) => audio.play(k),
});
const h: HudState = { hp: 80, o2: 62, en: 90, inCamp: false, goal: 'Theo lối mòn qua sống đồi tới khoang rơi', goalDir: 0.7, goalDist: 46, prompt: null, hold: 0, aiming: false, strain: -1, down: 0 };
let tags: Tag[] = [], load = 0.64;

function show(name: string) {
  Object.assign(h, { hp: 80, o2: 62, en: 90, prompt: null, hold: 0, aiming: false, strain: -1, down: 0 });
  tags = [];
  ui.screen(name === 'menu' || name === 'loading' ? name : 'game');
  ui.pause(name === 'pause');
  if (name === 'loading') ui.loading(load);
  if (name === 'menu' || name === 'loading') return;
  ui.room({ code: 'KMQT', host: 1, players: [{ id: 1, name: 'Minh Anh', skin: 0, ready: true, bot: false, ping: 20, away: false }, { id: 2, name: 'Bảo Ngọc Phương', skin: 1, ready: true, bot: false, ping: 30, away: false }, { id: 3, name: 'Khôi', skin: 2, ready: true, bot: false, ping: 40, away: true }] }, 1);
  const tag = (name: string, i: number, x: number, y: number, o: Partial<Tag> = {}): Tag => ({ id: i, name, color: CREW[i].color, x: x * innerWidth, y: y * innerHeight, down: false, seen: true, ...o });
  tags = [tag('Bảo Ngọc Phương', 1, 0.36, 0.42), tag('Khôi', 2, 1.3, 0.35)];
  if (name === 'game') Object.assign(h, { prompt: 'Cầm lõi lò', hold: 0.6, aiming: true });
  if (name === 'carry') Object.assign(h, { strain: 0.75, prompt: 'Thả lõi', goal: 'Khiêng lõi về cắm vào ổ giữa trại', goalDir: -2.4 });
  if (name === 'down') Object.assign(h, { down: 9, hp: 0 });
  if (name === 'low') { Object.assign(h, { hp: 18, o2: 12, en: 8, goal: 'Về trại lấy oxy' }); tags[1].down = true; ui.hurt(1.9); }
}

const panel = document.querySelector<HTMLElement>('#panel')!;
const btn = (t: string, f: () => void) => { const b = el('button', '', t); b.onclick = f; return b; };
const range = (t: string, min: number, max: number, v: number, f: (v: number) => void) => {
  const i = el('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = 'any'; i.value = String(v); i.oninput = () => f(+i.value);
  panel.append(el('label', '', t, i));
};
panel.append(el('div', '', ...['menu', 'loading', 'game', 'carry', 'low', 'down', 'pause'].map((n) => btn(n, () => show(n)))));
range('máu', 0, 100, h.hp, (v) => { h.hp = v; }); range('oxy', 0, 100, h.o2, (v) => { h.o2 = v; }); range('pin', 0, 100, h.en, (v) => { h.en = v; });
range('hướng', -3.14, 3.14, h.goalDir, (v) => { h.goalDir = v; }); range('giữ E', 0, 1, 0, (v) => { h.hold = v; }); range('căng', -1, 1, -1, (v) => { h.strain = v; });
range('gục', 0, 12, 0, (v) => { h.down = v; }); range('tải', 0, 1, load, (v) => { load = v; ui.loading(v); });
panel.append(el('div', '', btn('trúng', () => ui.hitmarker(false)), btn('hạ', () => ui.hitmarker(true)), btn('bị đánh', () => ui.hurt(Math.random() * 6.28)), btn('biển', () => ui.banner('Trại đã có điện', 'Lõi lò cắm vào ổ')), btn('mất mạng', () => { ui.connected(false); setTimeout(() => ui.connected(true), 2000); }), btn('trại', () => { h.inCamp = !h.inCamp; })));
const sounds: SoundKey[] = ['uiHover', 'uiClick', 'uiBack', 'step', 'jump', 'land', 'shot', 'empty', 'hitFoe', 'hitGround', 'foeTele', 'foeDie', 'hurt', 'down', 'up', 'grab', 'drop', 'creak', 'dock', 'lowO2', 'breath'];
const pickSound = el('select', '', ...sounds.map((k) => el('option', '', k)));
panel.append(el('div', '', pickSound, btn('nghe', () => audio.play(pickSound.value as SoundKey)), btn('căng', () => audio.mood(1)), btn('êm', () => audio.mood(0)), btn('điện', () => audio.power(true))));
if (s) { panel.hidden = true; panel.style.display = 'none'; show(s); } else show('menu');

/** CPU của hud + tags + render, ms mỗi khung */
const perf = { n: 0, sum: 0, max: 0 };
Object.assign(window, { __perf: perf });
let then = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - then) / 1000); then = now;
  renderer.setScissorTest(false); renderer.clear();
  const t = performance.now();
  ui.hud(h); ui.tags(tags); ui.render(renderer, dt);
  const ms = performance.now() - t;
  // bỏ 60 khung đầu: đang biên dịch shader
  if (++perf.n > 60) { perf.sum += ms; perf.max = Math.max(perf.max, ms); }
});
