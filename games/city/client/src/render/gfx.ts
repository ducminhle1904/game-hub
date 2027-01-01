// Nắng, trời, sương, bóng theo mức zoom và theo giờ trong ngày. Renderer và hậu kỳ ở @hub/core. Dựa trên mẫu của skill game-engine.
import * as THREE from 'three';
import { skyProbe } from '@hub/core/render/env.ts';
import { createPipeline, type Preset as Base } from '@hub/core/render/pipeline.ts';
import { CLOUD } from '@hub/core/render/shadow.ts';
import { clamp, smooth } from '@hub/core/math.ts';
import { U as N } from '../nha/render/paint.ts';
import { waterTime } from './water.ts';

export type Quality = 'low' | 'medium' | 'high';
/** `near`: nhân vào mọi quãng đổi bậc chi tiết */
type Preset = Base & { shadow: number; near: number; /** phần cỏ được vẽ */ grass: number };
export const PRESETS: Record<Quality, Preset> = {
  low: { dpr: 1, grow: 1, msaa: 2, ao: 0, bloom: false, shadow: 1024, near: 0.6, grass: 0 },
  medium: { dpr: 1, msaa: 2, ao: 0, bloom: true, shadow: 2048, near: 0.8, grass: 0.4 },
  high: { dpr: 1.25, msaa: 4, ao: 4, bloom: true, air: true, mirror: true, shadow: 2048, near: 1, grass: 1 },
};
interface Mood { h: number; top: number; low: number; ground: number; sun: number; power: number; hemi: number; env: number; exposure: number; night: number; /** vệt nắng, sương là là */ beams: number; mist: number; /** trời ngả sang màu đỉnh ở độ cao này; chỉ bản đồ cảng */ rise?: number }
/** bảng theo giờ, nội suy giữa hai hàng kề nhau */
const DAY: Mood[] = [
  { h: 0, top: 0x0e1538, low: 0x2b3260, ground: 0x24243c, sun: 0x9fb2ff, power: 0.62, hemi: 0.92, env: 0.4, exposure: 1.14, night: 1, beams: 0, mist: 0.05 },
  { h: 5, top: 0x141b44, low: 0x3f3d6c, ground: 0x2a2a42, sun: 0x9fb2ff, power: 0.55, hemi: 0.95, env: 0.4, exposure: 1.14, night: 1, beams: 0, mist: 0.12 },
  { h: 6.6, top: 0x5b6ba8, low: 0xf0b49a, ground: 0x7a7274, sun: 0xffc08a, power: 2.3, hemi: 1.15, env: 0.45, exposure: 1.06, night: 0.4, beams: 0.022, mist: 0.16 },
  { h: 8.5, top: 0x4f8fc4, low: 0xcfe0e0, ground: 0x8a8578, sun: 0xffe6c4, power: 3.1, hemi: 1.12, env: 0.42, exposure: 1.02, night: 0, beams: 0.012, mist: 0.03 },
  { h: 15.5, top: 0x4a88c0, low: 0xcadfe2, ground: 0x8a8578, sun: 0xfff0dc, power: 3.2, hemi: 1.12, env: 0.42, exposure: 1.02, night: 0, beams: 0.008, mist: 0 },
  { h: 17.8, top: 0x5a66a2, low: 0xf2b392, ground: 0x7d7070, sun: 0xffb27a, power: 2.6, hemi: 1.12, env: 0.45, exposure: 1.05, night: 0.35, beams: 0.022, mist: 0.03 },
  { h: 19.2, top: 0x182050, low: 0x3f3a68, ground: 0x2a2a44, sun: 0xa8b6ff, power: 0.5, hemi: 0.95, env: 0.4, exposure: 1.12, night: 1, beams: 0, mist: 0.04 },
  { h: 24, top: 0x0e1538, low: 0x2b3260, ground: 0x24243c, sun: 0x9fb2ff, power: 0.62, hemi: 0.92, env: 0.4, exposure: 1.14, night: 1, beams: 0, mist: 0.05 },
];
/** bản đồ cảng: ánh sáng theo mẫu của `skyline`, vì nhà của họ chỉnh màu dưới đúng ánh sáng này */
const SEA: Mood[] = [
  { h: 0, top: 0x0c1124, low: 0x2b3150, ground: 0x24232e, sun: 0xb4c2f0, power: 0.55, hemi: 1.5, env: 0.5, exposure: 1.12, night: 1, beams: 0, mist: 0.03, rise: 0.5 },
  { h: 5, top: 0x141b3c, low: 0x43405f, ground: 0x2a2836, sun: 0xb4c2f0, power: 0.5, hemi: 1.45, env: 0.5, exposure: 1.12, night: 1, beams: 0, mist: 0.08, rise: 0.45 },
  { h: 6.8, top: 0x6b80bd, low: 0xf4c6a8, ground: 0x857c86, sun: 0xffbd92, power: 2.8, hemi: 0.95, env: 0.42, exposure: 1.04, night: 0.4, beams: 0.012, mist: 0.1, rise: 0.28 },
  { h: 8.6, top: 0x5a9ee2, low: 0xdbe9f0, ground: 0xb3a994, sun: 0xffe5c0, power: 3.8, hemi: 1.02, env: 0.2, exposure: 1.06, night: 0, beams: 0.006, mist: 0.02, rise: 0.46 },
  { h: 16, top: 0x5a9ee2, low: 0xdbe9f0, ground: 0xb3a994, sun: 0xffe9c8, power: 3.9, hemi: 1.02, env: 0.2, exposure: 1.06, night: 0, beams: 0.004, mist: 0, rise: 0.46 },
  { h: 18.2, top: 0x5a6cb0, low: 0xf7c9a4, ground: 0x857c86, sun: 0xffb583, power: 3, hemi: 0.95, env: 0.42, exposure: 1.04, night: 0.45, beams: 0.012, mist: 0.02, rise: 0.26 },
  { h: 19.6, top: 0x10162e, low: 0x34365a, ground: 0x26242f, sun: 0xb4c2f0, power: 0.5, hemi: 1.45, env: 0.5, exposure: 1.12, night: 1, beams: 0, mist: 0.03, rise: 0.48 },
  { h: 24, top: 0x0c1124, low: 0x2b3150, ground: 0x24232e, sun: 0xb4c2f0, power: 0.55, hemi: 1.5, env: 0.5, exposure: 1.12, night: 1, beams: 0, mist: 0.03, rise: 0.5 },
];
/** nóc cao nhất của thành phố, mét: đèn nắng phải đứng ngoài nó thì bóng tháp mới không bị cắt */ export const PEAK = { value: 0 };
const GRADE = `void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
  vec3 c = clamp(i.rgb, 0., 1.); float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, 1.06); c = (c - .5) * 1.05 + .5;
  c += vec3(.014, .008, .03) * (1. - smoothstep(0., .5, l));
  vec2 q = uv - .5; c *= 1. - .22 * smoothstep(.16, .7, dot(q, q) * 1.5);
  o = vec4(clamp(c, 0., 1.), i.a);
}`;
/** lưới đã nướng, theo tên `<món>~<bậc>` */
export type Kit = Map<string, THREE.BufferGeometry>;
/** Uniform chung cho mọi vật liệu của thành phố. */
export const U = { uNight: { value: 0 }, uLampMap: { value: null as THREE.Texture | null }, uLampK: { value: 1 / 600 }, uHouse: { value: null as THREE.Texture | null }, uOpen: { value: -1 }, uRoom: { value: new THREE.Vector4(0, -99, 0, 0) }, uTime: { value: 0 }, uFade: { value: new THREE.Vector2(120, 180) }, uSnow: { value: 0 }, /** mùa: bốn màu lá, lá đổi bao nhiêu, cỏ nhân thêm. Đặt bằng `season` ở quanh.ts */ uLa: { value: Array.from({ length: 4 }, () => new THREE.Color()) }, uLaK: { value: 0 }, /** đang xuân bao nhiêu: vài cây trong phố trổ hoa */ uHoa: { value: 0 }, uCo: { value: new THREE.Color(1, 1, 1) }, /** sương loãng theo độ cao, mét; 0: sương đều */ uHaze: { value: 0 }, uDim: { value: 1 }, uPeek: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** đèn tại chỗ (lửa, còi hú, hiện trường): tâm và tầm; màu và độ rõ của viền sáng. Không phải đèn của three nên thêm bớt không đổi shader */ uGlow: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uGlowC: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uGlowN: { value: 0 },
  /** vết khói ám trên tường: tâm, cỡ */ uSoot: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uSootN: { value: 0 }, /** mặt đường ướt bao nhiêu; đang mưa bao nhiêu */ uWet: { value: new THREE.Vector2() }, /** viền trời đêm trên xe */ uRim: { value: 0 } };
/** đèn đường gần chỗ đang nhìn, để engine vẽ quầng: đèn này tự tính trong shader nên phải khai */
export const HALOS = Array.from({ length: 24 }, () => ({ position: new THREE.Vector3(), color: new THREE.Color(1, 0.72, 0.42), intensity: 0, distance: 5 }));

export function createGfx(canvas: HTMLCanvasElement, onLevel: (p: Preset) => void = () => {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 1, 2400), dir = new THREE.Vector3(0, 1, 0);
  const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(), fog = new THREE.Fog(0);
  sun.castShadow = true; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.5;
  const lens = sun.shadow.camera;
  const sky = { uNight: U.uNight, uTime: U.uTime, /** trời có mây, chỉ ở bản đồ cảng */ cloudy: { value: 0 }, rise: { value: 0.46 }, top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: sun.color }, dir: { value: dir } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms: sky, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.)).xyww; }',
    fragmentShader: `uniform vec3 top, low, glow, dir; uniform float uNight, uTime, cloudy, rise; varying vec3 vD;
float h(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 1.7); }
float n(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
void open(vec3 d) { // trời của skyline: mây mỏng, quầng nắng, sao
  float s = max(dot(d, dir), 0.), y = max(d.y, 0.); vec3 c = mix(low, top, smoothstep(0., rise, y)) + uNight * uNight * vec3(.075, .054, .042) * exp(-y * 7.); c += glow * (pow(s, 6.) * .16 + pow(s, 60.) * .3) * (1. - uNight * .7); float veil = 0.;
  if (d.y > .015) { vec2 p = d.xz / (d.y + .34) * 2.1 + uTime * .002; float k = n(p) * .5 + n(p * 2.1 + 4.) * .27 + n(p * 4.7) * .15 + n(p * 10.) * .08, m = smoothstep(.52, .74, k) * smoothstep(.02, .14, d.y), u = smoothstep(.5, .85, k); c = mix(c, mix(mix(low * 1.16 + glow * .14 * (.4 + s), low * .86, u * .6), top * .5 + low * .3, uNight), m * mix(.85, .35, uNight)); veil = m; }
  c += glow * smoothstep(.99945, .9997, s) * mix(4., 1.2, uNight) * (1. - uNight * .7) * (1. - veil) * (1. - veil);
  if (uNight > .5 && d.y > .05) { vec2 q = d.xz / (d.y + .4) * 90.; float r = h(floor(q)); c += step(.985, r) * smoothstep(.32, .0, length(fract(q) - .5)) * (uNight - .5) * smoothstep(.05, .4, d.y) * 1.1; }
  gl_FragColor = vec4(c, 1.); }
void main() { vec3 d = normalize(vD); if (cloudy > .5) { open(d); return; } float s = max(dot(d, dir), 0.); gl_FragColor = vec4(mix(low, top, smoothstep(0., .6, d.y)) + glow * (pow(s, 6.) * .2 + pow(s, 60.) * .4 + smoothstep(.999, .9994, s) * 2.), 1.); }`,
  }));
  dome.name = 'trời'; dome.frustumCulled = false; dome.renderOrder = 100;
  scene.fog = fog; scene.add(dome, sun, sun.target, hemi);
  const beams = { light: sun, density: 0, far: 60, top: 9, thin: 0.08, focus: 0.55, glow: 0.05 }, mist = { base: -0.25, height: 1.7, density: 0, color: new THREE.Color(), size: 7 }, air = { beams: 0, mist: 0 };
  const pipe = createPipeline<Quality, Preset>({
    canvas, scene, camera, presets: PRESETS, level: 'high', cssSize: true, size: () => [canvas.clientWidth || 1, canvas.clientHeight || 1],
    ao: { color: 0x241c38, radius: 1.5, power: 1.6, thickness: 0.8, reach: 3, bounce: 0.3, edge: 0.4 },
    bloom: { intensity: 0.7, threshold: 1, smoothing: 0.25, radius: 0.6 }, air: { lamps: 0.02, extra: HALOS, sun: beams, mist }, clarity: 0.14,
    grade: { glsl: GRADE }, adapt: { minScale: 0.6, hold: 0, levels: ['low', 'medium', 'high'] },
    restored: () => { probe.dispose(); lastSky = -99; onLevel(pipe.preset); },
  });
  const probe = skyProbe(pipe.renderer), a = new THREE.Color(), b = new THREE.Color(), right = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3();
  let lastSky = -99, lastGrey = 0, ext = 0; const mix = (x: number, y: number, k: number, out: THREE.Color) => out.set(x).lerp(b.set(y), k), num = (x: number, y: number, k: number) => x + (y - x) * k;
  const s = { /** nhìn thấy tới chân trời: bản đồ có biển */ far: false, hour: 12, night: 0, /** trời xám vì mưa, tuyết: 0 tới 1 */ grey: 0, shadowEvery: 1, /** hướng nắng cố định, để so với ảnh mẫu */ sun: null as THREE.Vector3 | null };
  let beat = 0; const back = () => (s.far ? PEAK.value / Math.max(0.2, dir.y) : 0);
  scene.environment = probe.update({ sky: 0x4a90cc, horizon: 0xd3ecea, ground: 0x8f9a78, sunColor: 0xffffff, sunDir: [0, 1, 0] });

  return {
    scene, camera, pipe, sun, hemi, fog, state: s,
    hour(h: number) {
      h = ((h % 24) + 24) % 24; const T = s.far ? SEA : DAY; let i = 0; while (i < T.length - 2 && T[i + 1].h <= h) i++;
      const p = T[i], q = T[i + 1], k = (h - p.h) / (q.h - p.h), top = mix(p.top, q.top, k, new THREE.Color()), low = mix(p.low, q.low, k, new THREE.Color()), ground = mix(p.ground, q.ground, k, new THREE.Color());
      s.hour = h; s.night = num(p.night, q.night, k); U.uNight.value = s.night;
      // mặt trời chạy đông sang tây, luôn nghiêng về phía nam để mặt tiền bắt nắng; đêm thì trăng đứng cao
      const day = clamp((h - 5.6) / 13, 0, 1), arc = (day - 0.5) * 2.3; if (h > 5.6 && h < 18.7) dir.set(-Math.sin(arc) + 0.4, Math.max(0.3, Math.cos(arc) * 0.8), 0.6).normalize(); else dir.set(-0.5, 0.85, 0.45).normalize(); if (s.sun) dir.copy(s.sun);
      sun.color.copy(mix(p.sun, q.sun, k, a)); sun.intensity = num(p.power, q.power, k) * smooth(0, 0.25, Math.min(Math.abs(h - 5.6), Math.abs(h - 18.7))); // tắt dần lúc nhường chỗ cho trăng để bóng không nhảy
      if (s.grey > 0) { const g = s.grey, lum = (c: THREE.Color) => c.r * 0.21 + c.g * 0.72 + c.b * 0.07, to = (c: THREE.Color, k: number, dim: number) => { const l = lum(c) * dim; c.lerp(b.setRGB(l * 0.93, l, l * 1.1), k * g); }; to(top, 0.85, 1.15); to(low, 0.8, 0.72); to(ground, 0.5, 0.8); sun.intensity *= 1 - 0.74 * g; }
      sky.top.value.copy(top); sky.low.value.copy(low); N.uTop.value.copy(top); N.uLow.value.copy(low); N.uEarth.value.copy(ground); N.uSun.value.copy(sun.color).multiplyScalar(sun.intensity / 3); N.uDir.value.copy(dir); fog.color.copy(low); hemi.color.copy(top).lerp(low, 0.5); hemi.groundColor.copy(ground); hemi.intensity = num(p.hemi, q.hemi, k); if (s.far) { hemi.color.copy(top).lerp(low, 0.72).lerp(b.set(0xfff1dc), 0.45 * (1 - s.night)); sky.rise.value = num(p.rise!, q.rise!, k); fog.color.r += s.night ** 2 * 0.075; fog.color.g += s.night ** 2 * 0.054; fog.color.b += s.night ** 2 * 0.042; }
      pipe.renderer.toneMappingExposure = num(p.exposure, q.exposure, k); scene.environmentIntensity = num(p.env, q.env, k); CLOUD.w = 0.2 * (1 - s.night) * (1 - s.grey); air.beams = num(p.beams, q.beams, k) * (1 - s.grey); air.mist = num(p.mist, q.mist, k) + 0.04 * s.grey; mist.color.copy(low).multiplyScalar(0.5 - 0.32 * s.night);
      if (Math.abs(h - lastSky) > 0.12 || Math.abs(s.grey - lastGrey) > 0.12 || (s.grey !== lastGrey && (s.grey === 0 || s.grey === 1))) { lastSky = h; lastGrey = s.grey; scene.environment = probe.update({ sky: top, horizon: low, ground, sunColor: sun.color, sunDir: [dir.x, dir.y, dir.z] }); }
    },
    setQuality(q: Quality, picked = false) { sun.shadow.mapSize.setScalar(PRESETS[q].shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; pipe.setQuality(q, picked); pipe.resize(); ext = 0; N.uDeep.value = pipe.level === 'high' ? 1 : 0; onLevel(pipe.preset); },
    /** `focus`: chỗ đang nhìn, `dist`: camera cách đó bao xa. Vùng có bóng, sương, mặt cắt gần xa đều theo quãng này. */
    render(dt: number, focus: THREE.Vector3, dist: number) {
      camera.near = Math.max(0.5, s.far ? Math.min(dist * 0.12, camera.position.y * 0.3) : dist * 0.12); /* bản đồ cảng nhìn được từ sát mặt nước, mặt cắt gần phải theo độ cao kẻo cắt mất đất dưới chân */ camera.far = s.far ? 9000 : Math.max(700, dist * 4 + 500); camera.updateProjectionMatrix(); sky.cloudy.value = s.far ? 1 : 0; U.uHaze.value = s.far ? 60 : 0;
      fog.near = (dist * 0.95 + 45) * (1 - 0.2 * s.grey); fog.far = (dist * 2.5 + 420) * (1 - 0.4 * s.grey); if (s.far) { fog.near = (dist * 0.8 + 60) * (1 - 0.5 * s.grey); fog.far = (dist * 1.15 + 2300) * (1 - 0.55 * s.grey); } const close = 1 - smooth(60, 170, dist); beams.far = dist * 1.7 + 30; beams.density = (air.beams * close * 60) / beams.far; mist.density = air.mist * close * (s.far ? 1 - 0.8 * s.night : 1); CLOUD.z = 1 / (60 + dist * 0.25);
      // vùng bóng đổi theo nấc 1,25 lần: đổi liên tục thì mép bóng bò suốt lúc zoom
      const want = clamp(dist * 0.62, 16, 330), step = 1.25 ** Math.round(Math.log(want) / Math.log(1.25)), snapMap = pipe.renderer.shadowMap;
      let fresh = false; if (Math.abs(step - ext) > 0.01) { ext = step; lens.left = lens.bottom = -ext; lens.right = lens.top = ext; lens.near = 1; lens.far = ext * 2.4 + 160 + back(); lens.updateProjectionMatrix(); sun.shadow.normalBias = 0.02 + ext * 0.0022; fresh = true; }
      const texel = (ext * 2) / sun.shadow.mapSize.x, snap = (v: number) => Math.round(v / texel) * texel; at.copy(focus);
      right.set(0, 1, 0).cross(dir).normalize(); up.copy(dir).cross(right);
      sun.target.position.set(0, 0, 0).addScaledVector(right, snap(at.dot(right))).addScaledVector(up, snap(at.dot(up))).addScaledVector(dir, at.dot(dir));
      sun.position.copy(sun.target.position).addScaledVector(dir, ext * 1.2 + 60 + back()); sun.target.updateMatrixWorld();
      // xa thì bóng người, xe chỉ vài ô: vẽ lại bóng hai khung một lần cũng không ai thấy
      snapMap.autoUpdate = false; if (fresh || ++beat % (dist > 150 ? s.shadowEvery * 2 : s.shadowEvery) === 0) snapMap.needsUpdate = true;
      U.uTime.value += dt; waterTime.value += dt; pipe.adapt(); pipe.render(dt);
    },
  };
}
export type Gfx = ReturnType<typeof createGfx>;
