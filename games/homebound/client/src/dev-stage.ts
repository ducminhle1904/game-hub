// Trang xem cảnh: WASD + chuột (bấm để khoá), chuột phải ngắm. ?cam=x,y,z,yaw,pitch đứng yên để chụp; ?at=x,z,yaw,pitch đặt người; night, power, aim, q, bar=0.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { buildMap } from '../../shared/map.ts';
import { Gfx, Rig } from './render/gfx.ts';
import { Stage } from './render/stage.ts';
import { block, solid } from './render/materials.ts';
import type { Quality } from './contracts.ts';

const q = new URLSearchParams(location.search), nums = (k: string) => q.get(k)?.split(',').map(Number);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const map = buildMap(+(q.get('seed') ?? 7)), gfx = new Gfx($<HTMLCanvasElement>('view')), stage = new Stage(), rig = new Rig(map);
const quality = $<HTMLSelectElement>('q'), slider = $<HTMLInputElement>('night');
if (q.get('q')) { quality.value = q.get('q')!; gfx.setQuality(quality.value as Quality); }
if (q.get('bar') === '0') $('bar').style.display = 'none';
slider.value = q.get('night') ?? '0';
gfx.scene.add(stage.root);
await stage.build(map);
let power = q.get('power') === '1';
stage.power(power, true);

// người thế chỗ để đo cỡ: model phi hành gia nếu đã có
const hero = new THREE.Group();
const crew = await loadGltf('/models/homebound/crew_frog.glb').catch(() => null);
if (crew) {
  const c = clone(crew.scene);
  c.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material = solid(); } if (o.name === 'Pistol') o.visible = false; });
  hero.add(c);
} else hero.add(new THREE.Mesh(block(0.7, 1.6, 0xe8e4f0), solid()));
gfx.scene.add(hero);

const at = nums('at') ?? [0, -5, Math.PI, -0.06], free = nums('cam');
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
$('power').onclick = () => { power = !power; stage.power(power); };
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
  const night = +slider.value, t0 = performance.now();
  gfx.night(night);
  stage.update(now / 1000, dt, night, walkers);
  gfx.render(dt, free ? { x: free[0], y: map.height(free[0], free[2]), z: free[2] } as THREE.Vector3 : pos);
  cpu += (performance.now() - t0 - cpu) * 0.05;
  if (frames % 20 === 0) $('info').textContent = `${gfx.renderer.info.render.calls} draw, ${(gfx.renderer.info.render.triangles / 1000).toFixed(0)}k tam giác, ${ft.toFixed(1)} ms`;
  if (frames === 20) document.title = 'ready';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

Object.assign(window, { __stage: {
  stats: () => ({ calls: gfx.renderer.info.render.calls, triangles: gfx.renderer.info.render.triangles, frameMs: +ft.toFixed(2), cpuMs: +cpu.toFixed(2), frames, ...gfx.renderer.info.memory }),
  /** đóng mở cảnh n lần, trả số geometry, texture sau mỗi lần */
  async cycle(n = 5) {
    const out: { geometries: number; textures: number }[] = [];
    for (let i = 0; i < n; i++) {
      stage.dispose(); await stage.build(map); stage.power(power, true);
      await new Promise((r) => setTimeout(r, 400));
      out.push({ ...gfx.renderer.info.memory });
    }
    return out;
  },
} });
