// Trang kiểm tra thế giới: ?isle=bay&v=dock|back|shop|fire|bay|iso&h=17.5&w=clear|cloudy|rain|storm|fog&k=0..1&swap=0..1&fx=1&fish=1&wild=dolphin|whale&flash=1
import * as THREE from 'three';
import { createJuice } from '@hub/core/juice.ts';
import { loadAssets } from './assets.ts';
import { MOMENTS } from './feel.ts';
import type { Env, Weather } from './contracts.ts';
import { createGfx } from './gfx.ts';
import { createWorld } from './world/index.ts';
import { ISLE_IDS, heightAt, setIsle, type IsleId } from './sim/island.ts';

const q = new URLSearchParams(location.search), v = q.get('v') ?? 'dock';
setIsle((q.get('isle') ?? 'bay') as IsleId);
const gfx = createGfx(document.querySelector('canvas')!);
const world = createWorld(await loadAssets(() => {}), gfx);

const hour = Number(q.get('h') ?? 17.5), weather = (q.get('w') ?? 'clear') as Weather;
const W: Record<Weather, [number, number, number, number]> = { clear: [0.2, 0, 0.2, 0], cloudy: [0.7, 0, 0.35, 0], rain: [0.85, 0.7, 0.45, 0.1], storm: [1, 1, 0.95, 0.15], fog: [0.55, 0, 0.05, 1] };
const [cloud, rain, wind, fog] = W[weather];
const night = hour >= 12 ? THREE.MathUtils.smoothstep(hour, 18.6, 20.3) : 1 - THREE.MathUtils.smoothstep(hour, 4.6, 6.4);
const env: Env = { hour, day: Number(q.get('day') ?? 0), weather, night, cloud, rain, wind, fog, flash: Number(q.get('flash') ?? 0) };

const VIEWS: Record<string, [number[], number[], number]> = {
  dock: [[0, 2.65, -26.4], [-2.5, 1.2, -40], 62],
  back: [[0, 2.65, -27.6], [0, 1.6, -6], 62],
  shop: [[2.6, 3.4, -11], [6.2, 1.5, -4.4], 52],
  fire: [[-4.4, 3.4, -5.4], [-7.8, 1, -1.4], 55],
  bay: [[-21, 9, -30], [1, 0, -7], 55],
  iso: [[62, 58, -62], [0, 0, -4], 32],
  isofar: [[90, 99, -114], [0, -6, -4], 34],
};
const [p, at, fov] = VIEWS[v] ?? VIEWS.dock;
const cam = gfx.camera;
cam.position.fromArray(q.get('p')?.split(',').map(Number) ?? p);
cam.fov = Number(q.get('fov') ?? fov); cam.lookAt(...((q.get('a')?.split(',').map(Number) ?? at) as [number, number, number]));
cam.updateProjectionMatrix();
world.setDiorama(Number(q.get('k') ?? (v.startsWith('iso') ? 1 : 0)));
if (q.has('swap')) world.setSwap(Number(q.get('swap')));
addEventListener('resize', () => gfx.resize());

// bóng cá giả để kiểm tra độ trong của nước
if (q.has('fish')) {
  const m = new THREE.MeshStandardMaterial({ color: 0x24404a });
  for (const [x, z] of [[-2.6, -33], [2.4, -35], [-5, -37], [0.5, -40], [-7, -34], [-1, -31.5], [-3.2, -23]]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), m);
    f.scale.set(0.6, 0.6, 1.5); f.position.set(x, Math.max(heightAt(x, z) + 0.3, -1), z); f.rotation.y = x;
    gfx.scene.add(f);
  }
}

// omen=1&ok=1: xoáy nước huyền thoại; party=big|small: bắn pháo hoa
const omen = q.has('omen') ? { x: Number(q.get('ox') ?? -4), z: Number(q.get('oz') ?? -64), k: 1, color: Number(q.get('col') ?? 0x7a5cff) } : null;
let t = 0, last = performance.now(), frames = 0, splashT = 0;
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (q.has('fx') && (splashT -= dt) <= 0) { splashT = 1.4; world.splash(-1.6, -31.5, 0.9); world.ripple(2, -30.5, 0.8); world.feedCat(); }
  if (frames === 1 && q.has('wild')) world.wild(q.get('wild') as 'dolphin' | 'whale');
  gfx.setEnv(env);
  world.setOmen(omen);
  world.update(dt, t, cam, env);
  gfx.render(dt);
  if (++frames === 20) document.title = 'ready';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/** số liệu đỉnh của một khung có vẽ cả bóng */
const peak = () => new Promise((done) => {
  gfx.renderer.shadowMap.autoUpdate = true;
  requestAnimationFrame(() => requestAnimationFrame(() => { done({ ...gfx.stats() }); gfx.renderer.shadowMap.autoUpdate = false; }));
});
const juice = createJuice({ pipe: gfx, camera: cam, moments: MOMENTS, ear: () => cam.position, amount: () => 1, calm: () => matchMedia('(prefers-reduced-motion: reduce)').matches });
Object.assign(window, {
  juice, flare: gfx.flare,
  party: (big = true, x = 0, z = -34) => world.celebrate(x, z, big),
  stats: gfx.stats, peak, world, gfx,
  /** đổi đảo n lần, đo bộ nhớ GPU và thời gian dựng lại */
  cycle: async (n = 8) => {
    const out: unknown[] = [], next = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (let i = 1; i <= n; i++) {
      const id = ISLE_IDS[i % ISLE_IDS.length]; setIsle(id);
      const t0 = performance.now(); world.rebuild(); const ms = Math.round(performance.now() - t0);
      await next();
      out.push({ id, ms, ...gfx.renderer.info.memory, programs: gfx.renderer.info.programs?.length, ...(await peak() as object) });
    }
    return out;
  },
  fps: (ms = 5000) => new Promise((done) => {
    let n = 0; const t0 = performance.now();
    const tick = (now: number) => { n++; if (now - t0 < ms) requestAnimationFrame(tick); else done({ fps: +((n * 1000) / (now - t0)).toFixed(1), ...gfx.stats() }); };
    requestAnimationFrame(tick);
  }),
});
