// Trang xem thử chơi chung: ?s=dock|help|boat|chum|giant  &a=roll|lunge|dive|heave|tired&warn=0..1  &e=0..3  &scoop=1  &away=1  &p=x,y,z&at=x,y,z&fov=
import * as THREE from 'three';
import { loadAssets } from './assets.ts';
import type { Env, FishAgent } from './contracts.ts';
import { createGfx } from './gfx.ts';
import { createWorld } from './world/index.ts';
import { createFishView } from './fishview.ts';
import { setIsle, waveY } from './sim/island.ts';
import { createCrewView } from './coop/view.ts';
import type { Mate } from './coop/contracts.ts';
import type { GiantAction, GiantState, Zone } from '../shared/coop.ts';

const q = new URLSearchParams(location.search), scene = q.get('s') ?? 'dock';
setIsle('bay');
const gfx = createGfx(document.querySelector('canvas')!), assets = await loadAssets(() => {});
const world = createWorld(assets, gfx), crew = createCrewView(assets), fish = createFishView(assets);
await crew.load();
gfx.scene.add(crew.group, fish.group);

const mate = (id: number, name: string, skin: number, o: Partial<Mate>): Mate => ({
  id, name, skin, away: false, order: id - 1, x: 0, y: 1, z: -26, yaw: 0, pitch: 0, v: 0, k: 'busy', rod: 'bamboo', reel: false, steer: 0, lower: false, lure: null, boat: null, aboard: 0, help: 0, f: null, ...o,
});
const fight = (x: number, z: number, tension = 0.7) => ({ fish: 1, x, y: -0.3, z, h: 1.2, dist: 6, tension, stamina: 0.6, action: 'pull' as const, warn: null, pull: 0 });
const action = (q.get('a') ?? 'roll') as GiantAction, warn = q.get('warn');

let mates: Mate[] = [], chum: Zone | null = null, giant: GiantState | null = null;
let view: [number[], number[], number] = [[5.4, 3.2, -28.6], [-0.4, 1.8, -27.3], 50];
if (scene === 'dock') mates = [
  mate(2, 'Minh Anh', 1, { x: -0.8, z: -26, k: 'walk', rod: 'willow' }),
  mate(3, 'Bảo', 2, { x: 0.8, z: -27.6, k: 'wait', rod: 'carbon', yaw: -0.5, lure: { x: 5, y: 0, z: -33 } }),
  mate(4, 'Chị Cá', 3, { x: -0.6, z: -28.4, k: 'fight', rod: 'captain', yaw: 0.5, f: fight(-4.5, -33) }),
];
if (scene === 'help') {
  mates = [
    mate(2, 'Minh Anh', 0, { x: 0, z: -27.6, k: 'fight', rod: 'abyss', f: fight(0.5, -35, 0.9) }),
    mate(3, 'Bảo', 4, { x: 0.05, z: -26.9, k: 'help', help: 2 }),
    mate(4, 'Chị Cá', 3, { x: -0.8, z: -26, k: q.has('charge') ? 'charge' : 'wait', yaw: 0.6, lure: q.has('charge') ? null : { x: -5, y: 0, z: -30 } }),
  ];
  view = [[4.2, 2.8, -28.6], [0, 1.9, -27.3], 50];
}
if (scene === 'boat') {
  const boat = { x: 5, z: -31, h: 0.9, v: 0 };
  mates = [
    mate(2, 'Minh Anh', 1, { aboard: 2, boat, x: boat.x, z: boat.z }),
    mate(3, 'Bảo', 2, { aboard: 2, x: boat.x, z: boat.z }),
    mate(4, 'Chị Cá', 3, { aboard: 2, x: boat.x, z: boat.z }),
  ];
  view = [[7.6, 3.4, -36.2], [4, 1, -30.5], 48];
}
if (scene === 'chum') {
  chum = { x: -3, z: -37, left: 30 };
  mates = [mate(2, 'Minh Anh', 0, { x: -0.7, z: -27.8, k: 'wait', yaw: 0.4, lure: { x: -2, y: 0, z: -35 } }), mate(3, 'Bảo', 2, { x: 0.8, z: -26.8, k: 'busy' })];
  view = [[4, 7, -23], [-2, 0, -36], 52];
}
if (scene === 'giant') {
  mates = [
    mate(2, 'Minh Anh', 1, { x: -0.8, z: -28.2, k: 'giant', rod: 'captain', yaw: 0.07 }),
    mate(3, 'Bảo', 2, { x: 0.8, z: -28, k: 'giant', rod: 'carbon' }),
    mate(4, 'Chị Cá', 3, { x: -0.5, z: -26.6, k: 'giant', rod: 'abyss' }),
  ];
  giant = {
    x: 0, y: 0, z: -38, h: Math.PI, k: Number(q.get('k') ?? 1), hp: 0.6, phase: 1, action: warn ? 'roll' : action,
    warn: warn ? { action, k: Number(warn) } : null, target: action === 'lunge' ? 3 : 0, heave: 0.65, left: 30,
    lines: [1, 2, 3, 4].map((id) => ({ id, tension: 0.6, wear: 0.2 })),
  };
  view = [[5.5, 4.6, -22.5], [-0.3, 2.2, -34], 58];
}
if (q.has('away')) mates[0].away = true;

const env: Env = { day: 0, hour: Number(q.get('h') ?? 17.5), weather: 'clear', night: 0, cloud: 0.2, rain: 0, wind: 0.2, fog: 0, flash: 0 };
const nums = (k: string, d: number[]) => q.get(k)?.split(',').map(Number) ?? d;
const cam = gfx.camera;
cam.position.fromArray(nums('p', view[0])); cam.fov = Number(q.get('fov') ?? view[2]); cam.lookAt(...(nums('at', view[1]) as [number, number, number])); cam.updateProjectionMatrix();
world.setDiorama(0);
addEventListener('resize', () => gfx.resize());

// cá đang mắc câu của người khác: vẽ như cá đang bơi (fishview chỉ dành model 'hooked' cho trận của mình)
const agents: FishAgent[] = mates.filter((m) => m.f).map((m) => ({ id: m.id, species: 'grouper', cm: 70, kg: 4, x: m.f!.x, y: m.f!.y, z: m.f!.z, heading: m.f!.h, speed: 3, state: 'wander', by: 0 }));
const state = { mates, me: 1, order: 0, boat: null, mine: new THREE.Vector3(1.6, 3, -25), chum, giant, camera: cam };
const info = document.getElementById('info')!;
let t = 0, last = performance.now(), frames = 0;
const stats = () => new Promise<{ calls: number; tris: number }>((done) => {
  gfx.renderer.shadowMap.autoUpdate = true;
  requestAnimationFrame(() => requestAnimationFrame(() => { const s = { ...gfx.stats() }; gfx.renderer.shadowMap.autoUpdate = false; done(s); }));
});
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  gfx.setEnv(env); world.update(dt, t, cam, env); fish.update(dt, t, agents, null, null);
  crew.update(dt, t, state);
  if (frames === 2) {
    if (q.has('mark')) crew.point(-4, -34, 0x4fc3f7);
    if (q.has('e')) mates.forEach((m) => crew.emote(m.id, Number(q.get('e'))));
    if (q.has('scoop')) mates.forEach((m) => crew.scoop(m.id));
  }
  gfx.render(dt);
  if (++frames === 24) document.title = 'ready';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
/** số draw call và tam giác phần chơi chung thêm vào (tính cả bóng đổ) */
const cost = async () => {
  const all = await stats(); crew.group.visible = false; const base = await stats(); crew.group.visible = true;
  info.textContent = `tổng ${all.calls} draw / ${all.tris} tri · chơi chung +${all.calls - base.calls} draw / +${all.tris - base.tris} tri`;
  return info.textContent;
};
Object.assign(window, { cost, crew, gfx, waveY, clear: () => { crew.clear(); state.mates = []; state.giant = null; state.chum = null; return crew.group.children.length; } });
