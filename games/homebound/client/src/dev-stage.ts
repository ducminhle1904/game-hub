// Trang xem cảnh: WASD + chuột (bấm để khoá), chuột phải ngắm. ?cam=x,y,z,yaw,pitch đứng yên để chụp; ?at=x,z,yaw,pitch đặt người; go=camp|core|old|swamp|turtle; clock, storm, turtle, seed, aim, q, bar=0.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { buildMap } from '../../shared/map.ts';
import { nightOf } from '../../shared/state.ts';
import { Gfx, Rig } from './render/gfx.ts';
import { Stage } from './render/stage.ts';
import { block, solid } from './render/materials.ts';
import type { Quality } from './contracts.ts';

const q = new URLSearchParams(location.search), nums = (k: string) => q.get(k)?.split(',').map(Number);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const map = buildMap(+(q.get('seed') ?? 7)), gfx = new Gfx($<HTMLCanvasElement>('view')), stage = new Stage(), rig = new Rig(map);
const quality = $<HTMLSelectElement>('q'), slider = $<HTMLInputElement>('clock'), storm = $<HTMLInputElement>('storm');
if (q.get('q')) { quality.value = q.get('q')!; gfx.setQuality(quality.value as Quality); }
if (q.get('bar') === '0') $('bar').style.display = 'none';
slider.value = q.get('clock') ?? '0.25'; storm.value = q.get('storm') ?? '0';
gfx.scene.add(stage.root);
let t0 = performance.now();
await stage.build(map);
const buildMs = Math.round(performance.now() - t0);
let awake = q.get('turtle') === '1';
stage.turtle(awake);

// người thế chỗ để đo cỡ: model phi hành gia nếu đã có
const hero = new THREE.Group();
const crew = await loadGltf('/models/homebound/crew_frog.glb').catch(() => null);
if (crew) {
  const c = clone(crew.scene);
  c.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material = solid(); } if (o.name === 'Pistol') o.visible = false; });
  hero.add(c);
} else hero.add(new THREE.Mesh(block(0.7, 1.6, 0xe8e4f0), solid()));
gfx.scene.add(hero);

/** đứng cách nơi đến một quãng, nhìn vào */
function spot(k: string): number[] {
  if (k === 'camp') return [0, -5, Math.PI, -0.04];
  if (k === 'core') { const p = map.loads.core; return [p.x - 8, p.z + 6, Math.atan2(8, -6), 0]; }
  const c = map.spots[k as 'old'], d = k === 'turtle' ? 19 : 24, x = c.x + Math.sin(c.dir) * d, z = c.z + Math.cos(c.dir) * d;
  return [x, z, c.dir + Math.PI, 0.04];
}
/** đứng giữa trại, quay mặt về một nơi */
const toward = (k: 'old') => { const c = map.spots[k], a = Math.atan2(c.x, c.z); return [Math.sin(a) * 9, Math.cos(a) * 9, a, 0.08]; };
/** đứng sát mép đầm */
const shore = () => { const c = map.spots.swamp, x = c.x + Math.sin(c.dir) * 15, z = c.z + Math.cos(c.dir) * 15; return [x, z, c.dir + Math.PI, -0.14]; };
const at = q.get('near') ? shore() : q.get('look') ? toward(q.get('look') as 'old') : nums('at') ?? spot(q.get('go') ?? 'camp'), free = nums('cam');
const pos = { x: at[0], y: map.height(at[0], at[1]), z: at[1] };
rig.yaw = at[2]; rig.pitch = at[3] ?? 0; rig.snap(pos);
const keys = new Set<string>();
let aiming = q.get('aim') === '1';
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('mousedown', (e) => { if (e.target instanceof HTMLCanvasElement) void e.target.requestPointerLock(); if (e.button === 2) aiming = true; });
addEventListener('mouseup', (e) => { if (e.button === 2) aiming = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (document.pointerLockElement) rig.look(e.movementX, e.movementY, 1); });
addEventListener('resize', () => gfx.resize());
$('turtle').onclick = () => { awake = !awake; stage.turtle(awake); };
for (const k of ['camp', 'core', 'old', 'swamp', 'turtle']) $(`go-${k}`).onclick = () => { const a = spot(k); pos.x = a[0]; pos.z = a[1]; pos.y = map.height(a[0], a[1]); rig.yaw = a[2]; rig.pitch = a[3]; rig.snap(pos); };
$<HTMLInputElement>('seed').value = String(map.seed);
$<HTMLInputElement>('seed').onchange = (e) => { q.set('seed', (e.target as HTMLInputElement).value); location.search = q.toString(); };
quality.onchange = () => gfx.setQuality(quality.value as Quality);

let last = performance.now(), frames = 0, cpu = 0, ft = 16;
const walkers = [pos];
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  ft += (now - last - ft) * 0.05; last = now; frames++;
  const f = +keys.has('KeyW') - +keys.has('KeyS'), r = +keys.has('KeyD') - +keys.has('KeyA'), v = (keys.has('ShiftLeft') ? 9 : 4) * dt / (Math.hypot(f, r) || 1);
  pos.x += (Math.sin(rig.yaw) * f - Math.cos(rig.yaw) * r) * v; pos.z += (Math.cos(rig.yaw) * f + Math.sin(rig.yaw) * r) * v;
  pos.y = map.height(pos.x, pos.z);
  hero.position.set(pos.x, pos.y, pos.z); hero.rotation.y = rig.yaw;
  if (free) {
    gfx.camera.position.set(free[0], free[1], free[2]); gfx.camera.rotation.set(free[4], free[3] + Math.PI, 0, 'YXZ'); gfx.camera.updateMatrixWorld();
  } else rig.update(gfx.camera, pos, aiming, dt);
  const clock = +slider.value, sky = { clock, night: nightOf(clock), storm: +storm.value, inside: false };
  t0 = performance.now();
  gfx.sky(sky);
  stage.update(now / 1000, dt, sky, gfx.camera.position, walkers);
  gfx.render(dt, free ? { x: free[0], y: map.height(free[0], free[2]), z: free[2] } as THREE.Vector3 : pos);
  cpu += (performance.now() - t0 - cpu) * 0.05;
  if (frames % 20 === 0) $('info').textContent = `${gfx.renderer.info.render.calls} draw, ${(gfx.renderer.info.render.triangles / 1000).toFixed(0)}k tam giác, ${ft.toFixed(1)} ms`;
  if (frames === 20) document.title = 'ready';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

Object.assign(window, { __stage: {
  stats: () => ({ calls: gfx.renderer.info.render.calls, triangles: gfx.renderer.info.render.triangles, frameMs: +ft.toFixed(2), cpuMs: +cpu.toFixed(2), frames, buildMs, ...gfx.renderer.info.memory }),
  /** đóng mở cảnh n lần, trả số geometry, texture sau mỗi lần */
  async cycle(n = 5) {
    const out: { geometries: number; textures: number }[] = [];
    for (let i = 0; i < n; i++) {
      stage.dispose(); await stage.build(map);
      await new Promise((r) => setTimeout(r, 400));
      out.push({ ...gfx.renderer.info.memory });
    }
    return out;
  },
} });
