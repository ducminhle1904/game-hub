// Trang thử backend WebGPU (chỉ bản dev): /packages/core/dev-gpu.html?want=auto|webgpu|webgl2[&glsl][&dich][&break]
// `glsl`: thêm một vật liệu GLSL để xem nó lui về WebGL2; thêm `dich` thì vật liệu đó đi qua bộ dịch và chạy trên WebGPU. Sàn bóng (`gloss`) cũng chỉ có khi `dich`.
// Cảnh có đủ quầng đèn, sương, vệt nắng, mặt soi, gộp khung; `window.dev.lawn()` so số khóm cỏ GPU giữ lại với CPU. `break`: WebGPU hỏng giữa chừng. `window.dev.check()` cho một lô hạt bay bằng compute rồi so với `Particles` tính ở CPU.
import * as THREE from 'three';
import { buildGrass, inView, scatter, type GrassOptions } from './render/grass.ts';
import { openPipeline } from './render/pipeline.ts';
import { gloss } from './render/mirror.ts';
import { Particles, SH, type Spec } from './render/particles.ts';
import type { Backend } from './render/webgpu.ts';

const q = new URLSearchParams(location.search), canvas = document.querySelector<HTMLCanvasElement>('#view')!, ui = document.querySelector('#ui')!;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.5, 80);
scene.background = new THREE.Color(0x182038); camera.position.set(7, 6, 9); camera.lookAt(0, 0.8, 0);
const mat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 }), through = q.has('dich'), floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.4, 14), through ? gloss(mat(0x6a7088), { amount: 0.5, rim: 0.9, blur: 0.3, far: 8 }) : mat(0x6a7088));
floor.position.y = -0.2; floor.receiveShadow = true; scene.add(floor);
for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(i % 2 ? new THREE.CylinderGeometry(0.5, 0.6, 2, 18) : new THREE.BoxGeometry(1, 1 + i * 0.2, 1), mat(0xc08050 + i * 0x0a1420)); m.position.set(Math.cos(i * 0.9) * 3.4, i % 2 ? 1 : 0.5 + i * 0.1, Math.sin(i * 0.9) * 3.4); m.castShadow = m.receiveShadow = true; scene.add(m); }
const sun = new THREE.DirectionalLight(0xfff0d8, 2.4), lamp = new THREE.PointLight(0xff8a3c, 30, 10);
sun.position.set(-5, 9, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); lamp.position.set(0, 1.2, 0); scene.add(sun, lamp, new THREE.HemisphereLight(0x9fb8ff, 0x403848, 1));
if (q.has('glsl')) scene.add(new THREE.Mesh(new THREE.SphereGeometry(0.5), new THREE.ShaderMaterial({ fragmentShader: 'void main(){ gl_FragColor = vec4(.2, 1., .4, 1.); }' })));

const chosen = { backend: '', why: null as string | null };
const pipe = await openPipeline({
  canvas, scene, camera, level: 'high', presets: { low: { dpr: 1, msaa: 4, ao: 0, bloom: false }, high: { dpr: 1, msaa: 0, ao: 4, bloom: true, air: true, mirror: true, taa: true } }, size: () => [innerWidth, innerHeight], cssSize: true,
  ao: { color: 0x0a0c1c, radius: 0.8, power: 1.5, thickness: 0.6, reach: 2, bounce: 0.3, edge: 0.3 }, bloom: { intensity: 0.5, threshold: 1, smoothing: 0.3, radius: 0.6 },
  air: { lamps: 0.004, mist: { base: -0.2, height: 1.2, density: 0.5, color: new THREE.Color(0.1, 0.14, 0.24), size: 4 }, sun: { light: sun, density: 0.03, far: 40, top: 3, thin: 0.6, focus: 0.3, glow: 0.3 } },
  grade: { glsl: 'void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) { o = i; }' }, adapt: { minScale: 0.6, hold: 0, levels: ['low', 'high'] },
  backend: (q.get('want') ?? 'auto') as Backend, gpu: { glsl: through, grade: (c) => { if (q.has('break')) throw new Error('thử hỏng'); return c; } }, chosen: (backend, why) => { Object.assign(chosen, { backend, why }); },
});
ui.textContent = `${chosen.backend}${chosen.why ? ` · ${chosen.why}` : ''}`;
const gpu = pipe.backend === 'webgpu' ? pipe.particles(4000) : null, cpu = gpu ? null : new Particles(4000);
if (cpu) scene.add(cpu.root);
// bãi cỏ phía sau: WebGPU tính gió và bỏ khóm khuất bằng compute, WebGL2 dùng `buildGrass`
const soil = new THREE.PlaneGeometry(40, 16, 1, 1).rotateX(-Math.PI / 2).translate(-8, 0, -14); soil.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 4 }, () => [0.12, 0.3, 0.1]).flat(), 3));
const field: GrassOptions = { on: soil, density: 14, height: 0.5, width: 0.1, seed: 3, vivid: 1.1, grow: () => 1 }, ground = new THREE.Mesh(soil, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const lawn = pipe.backend === 'webgpu' ? pipe.grass(field) : null, blades = lawn ? null : buildGrass(field); if (blades) scene.add(blades.mesh);
/** Số khóm GPU giữ lại sau khi cắt khung so với CPU tự tính, và khóm nghiêng nhiều nhất. */
async function lawnCheck(): Promise<{ count: number; drawn: number; seen: number; lean: number } | null> {
  if (!lawn) return null;
  const { place } = scatter(field), { drawn, lean } = await lawn.read(), view = lawn.view.map((p) => p.clone()); let seen = 0, most = 0;
  for (let i = 0; i < lawn.count; i++) { if (inView(view, place[i * 4], place[i * 4 + 1], place[i * 4 + 2], field.height * 1.6)) seen++; most = Math.max(most, Math.hypot(lean[i * 4], lean[i * 4 + 1])); }
  return { count: lawn.count, drawn, seen, lean: most };
}
const rain = (p: Spec, i: number) => { const a = i * 2.4; Object.assign(p, { shape: i % 8, x: Math.cos(a) * 0.3, y: 1, z: Math.sin(a) * 0.3, vx: Math.cos(a) * (1 + (i % 5) * 0.4), vy: 3 + (i % 7) * 0.5, vz: Math.sin(a) * (1 + (i % 3) * 0.5), life: 1.2 + (i % 4) * 0.3, grav: 7, drag: 0.6, s0: 0.28, s1: 0.05, a: 0.8, stretch: i % 8 === SH.SPARK, bounce: true, tall: i % 8 === SH.SPARK ? 3 : 1 }); };

/** Cùng một lô hạt, cùng nhịp: chỗ đứng do compute shader tính lệch bao nhiêu mét so với CPU. */
async function check(): Promise<{ n: number; worst: number; alive: number } | null> {
  if (pipe.backend !== 'webgpu') return null;
  const n = 300, g = pipe.particles(n), c = new Particles(n), f = (c as unknown as { f: Float32Array }).f; let worst = 0, alive = 0;
  for (let i = 0; i < n; i++) { rain(g.spec(0, 0xffaa44, 0x552200), i); g.p.delay = (i % 3) * 0.1; g.emit(); rain(c.spec(0, 0xffaa44, 0x552200), i); c.p.delay = (i % 3) * 0.1; c.emit(); }
  for (let k = 0; k < 60; k++) { g.update(1 / 60); c.update(1 / 60); }
  const { pos, vel } = await g.read();
  for (let i = 0; i < n; i++) { if (!(vel[i * 4 + 3] > 0) !== !(f[i * 24 + 7] > 0)) worst = Infinity; if (!(f[i * 24 + 7] > 0)) continue; alive++; for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(pos[i * 4 + k] - f[i * 24 + k])); }
  return { n, worst, alive };
}
let count = 0, last = performance.now();
const resize = () => pipe.resize(); addEventListener('resize', resize); pipe.setQuality('high'); resize();
await pipe.settle({ all: true });
const loop = (now: number) => {
  const dt = Math.min(0.05, (now - last) / 1000), p = gpu ?? cpu!; last = now;
  for (let i = 0; i < 12; i++) { rain(p.spec(0, 0xffb060, 0xff3010), count++); p.emit(); }
  cpu?.update(dt); if (blades) blades.time.value += dt; pipe.adapt(); pipe.render(dt); requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
Object.assign(window, { dev: { pipe, chosen, check, lawn: lawnCheck, scene }, __ready: true });
