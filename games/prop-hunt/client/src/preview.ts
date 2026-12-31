// Trang xem map cho người dựng map: /preview.html?map=apartment&seed=1&yaw=45&dist=60&x=0&z=0&debug=1
// /preview.html?models=furn/couch,furn/lamp_table → bày model lên bàn để xem hình và hướng (+z về phía mũi tên đỏ).
import * as THREE from 'three';
import { Gfx, IsoRig } from './render/gfx.ts';
import { Stage } from './render/stage.ts';
import { AmbientFx } from './render/ambient.ts';
import { U } from './render/materials.ts';
import { MapKit } from '../../shared/mapkit.ts';
import { CATALOG, shapesOf, sizeOf } from '../../shared/catalog.ts';
import { World } from '../../shared/world.ts';
import type { MapData } from '../../shared/types.ts';
import type { Quality } from './contracts.ts';
import { createJuice } from '@hub/core/juice.ts';
import { MOMENTS } from './feel.ts';
import { Fx } from './render/fx.ts';
import { loadModels } from './render/assets.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const info = document.getElementById('i')!;
const env = (await import('../../shared/maps/apartment.ts')).ENV;
let map: MapData;
if (q.get('models')) {
  const re = q.get('models')!;
  const ids = re.startsWith('/') ? Object.keys(CATALOG).filter((i) => new RegExp(re.slice(1)).test(i)) : re.split(',');
  const cell = Math.max(2, ...ids.map((i) => Math.max(sizeOf(i)[0], sizeOf(i)[2]))) + 1.2, n = Math.ceil(Math.sqrt(ids.length * 1.5));
  const k = new MapKit('t', 't', '', 1, { w: n * cell, d: Math.ceil(ids.length / n) * cell }, env);
  ids.forEach((m, i) => {
    const x = k.data.bounds.x0 + (i % n + 0.5) * cell, z = k.data.bounds.z0 + (Math.floor(i / n) + 0.5) * cell;
    k.put(m, x, z, 0, { occlude: false }); k.block({ x, z: z + cell / 2 - 0.25, w: 0.25, h: 0.06, d: 0.5, color: 0xff2222, solid: false });
  });
  map = k.build(); info.textContent = ids.map((m, i) => `${i + 1}. ${m} ${sizeOf(m).map((v) => v.toFixed(1)).join('×')}`).join('\n');
} else map = (await import('../../shared/maps/index.ts')).buildMap(q.get('map') ?? 'apartment', num('seed', 1));

const gfx = new Gfx(document.getElementById('view') as HTMLCanvasElement);
gfx.setQuality((q.get('q') ?? 'high') as Quality);
gfx.setEnv(map.env);
const stage = new Stage(map); await stage.build();
gfx.scene.add(stage.root);
if (q.get('open')) for (const i of map.interact) stage.setUse(i.id, 1, true);
const amb = map.env.ambient !== 'none' ? new AmbientFx(map.env.ambient) : null;
if (amb) gfx.scene.add(amb.points);
const rig = new IsoRig();
rig.yaw = rig.yawTo = (num('yaw', 45) * Math.PI) / 180; rig.dist = rig.distTo = num('dist', 62); rig.pitch = num('pitch', 49) * Math.PI / 180;
if (rig.dist > 70) gfx.camera.far = 400;
const f = new THREE.Vector3(num('x', 0), 0, num('z', 0)); rig.focus.copy(f);
if (q.get('debug')) {
  const w = new World(map), add = (x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number, c: number) => {
    const m = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(hx * 2, hy, hz * 2)), new THREE.LineBasicMaterial({ color: c })); m.position.set(x, y + hy / 2, z); m.rotation.y = r; gfx.scene.add(m);
  };
  for (const s of w.solids) add(s.x, s.y0, s.z, s.hx, s.y1 - s.y0, s.hz, Math.atan2(s.s, s.c), s.kind === 'p' ? (map.placed[s.ref].prop ? 0x00ff66 : 0xffff00) : s.kind === 'i' ? 0x00ccff : 0xff4400);
  const pt = (p: { x: number; y: number; z: number }, c: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.35), new THREE.MeshBasicMaterial({ color: c })); m.position.set(p.x, p.y + 0.5, p.z); gfx.scene.add(m); };
  map.hunterSpawns.forEach((p) => pt(p, 0xff3322)); map.propSpawns.forEach((p) => pt(p, 0x22ffaa)); map.pickups.forEach((p) => pt(p, 0xffff00)); map.interact.forEach((p) => pt({ x: p.x, y: p.y + 1, z: p.z }, 0x00ccff));
  for (const z of map.zones) add(z.x, z.y0, z.z, z.hx, z.y1 - z.y0, z.hz, 0, 0xff00ff);
}
void shapesOf;
const props = map.placed.filter((p) => p.prop).length;
info.textContent ||= `${map.id} seed ${map.seed} | đồ ${map.placed.length} (prop ${props}, ${new Set(map.placed.filter((p) => p.prop).map((p) => p.m)).size} loại) | tương tác ${map.interact.length} | đèn ${map.lights.length} | vùng ${map.zones.length} | vật chạy ${map.movers.length}`;
gfx.resize(); addEventListener('resize', () => gfx.resize());
// để quay phim hiệu ứng: window.fx, window.juice
const fx = new Fx(), calm = matchMedia('(prefers-reduced-motion: reduce)');
fx.calm = calm.matches; calm.addEventListener('change', () => { fx.calm = calm.matches; });
await loadModels(['gear/smokebomb']);
gfx.scene.add(fx.root); gfx.guest(fx.warmGroup());
const juice = createJuice({ pipe: gfx, camera: gfx.camera, moments: MOMENTS, ear: () => rig.focus, amount: () => 1, calm: () => calm.matches });
Object.assign(window, { fx, juice });
addEventListener('wheel', (e) => { rig.distTo = Math.max(14, Math.min(160, rig.distTo * (1 + e.deltaY * 0.001))); });
addEventListener('pointermove', (e) => { if (e.buttons & 1) { const c = Math.cos(rig.yaw), s = Math.sin(rig.yaw), k = rig.dist * 0.0011; f.x -= (e.movementX * c + e.movementY * s) * k; f.z -= (-e.movementX * s + e.movementY * c) * k; } if (e.buttons & 2) rig.yawTo -= e.movementX * 0.006; });
addEventListener('contextmenu', (e) => e.preventDefault());
let last = performance.now(), n = 0;
const loop = (t: number) => {
  const dt = Math.min(0.05, (t - last) / 1000); last = t; U.time.value += dt;
  rig.update(gfx.camera, f, dt); stage.update(dt, t / 1000, rig.focus); fx.update(dt, U.time.value); amb?.update(rig.focus, gfx.camera, gfx.h * gfx.pixelRatio * 0.5);
  gfx.render(dt, rig.focus, rig.dist);
  if (++n === 8) { document.title = 'ready'; console.log('draw calls', gfx.renderer.info.render.calls, 'tris', gfx.renderer.info.render.triangles); }
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
