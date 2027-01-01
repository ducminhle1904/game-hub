// Nắng, trời, sương, bóng cho thành phố có nhà cao. Từ mẫu của skill game-engine; khác ở chỗ đèn nắng lùi đủ xa để bóng của tháp không bị mất khi nhìn gần.
import * as THREE from 'three';
import { skyProbe } from '@hub/core/render/env.ts';
import { createPipeline, type Preset as Base } from '@hub/core/render/pipeline.ts';
import { CLOUD } from '@hub/core/render/shadow.ts';
import { clamp } from '@hub/core/math.ts';
import { U } from './paint.ts';
import { waterTime } from '../nen/water.ts';

export type Quality = 'low' | 'medium' | 'high';
/** `near`: nhân vào quãng hiện chi tiết */ type Preset = Base & { shadow: number; near: number; /** nhân thêm vào quãng đổi bậc của cây; dưới 1 thì bỏ bậc lá dày nhất */ tree: number; /** phần cỏ được vẽ */ turf: number; deep: number };
export const PRESETS: Record<Quality, Preset> = {
  low: { dpr: 1, grow: 1, msaa: 2, ao: 0, bloom: false, shadow: 1024, near: 0.48, tree: 0.6, turf: 0, deep: 0 },
  medium: { dpr: 1, msaa: 2, ao: 0, bloom: true, shadow: 2048, near: 0.8, tree: 0.75, turf: 0.55, deep: 0 },
  high: { dpr: 1.25, msaa: 4, ao: 4, bloom: true, air: true, mirror: true, shadow: 2048, near: 1, tree: 1, turf: 1, deep: 1 },
};
export interface Mood { top: number; horizon: number; ground: number; sun: number; power: number; dir: [number, number, number]; hemi: number; env: number; exposure: number; /** nhân vào quãng sương */ fog: number; night: number; clouds: number; beams: number; mist: number; hour: number; /** trời ngả sang màu đỉnh ở độ cao này, 0..1 */ rise: number }
export const MOODS = {
  day: { top: 0x5a9ee2, horizon: 0xdbe9f0, ground: 0xb3a994, sun: 0xffe9c8, power: 3.9, dir: [0.74, 0.62, 0.36], hemi: 1.02, env: 0.2, exposure: 1.06, rise: 0.46, fog: 1, night: 0, clouds: 0.18, beams: 0.004, mist: 0, hour: 14 },
  dusk: { top: 0x5a6cb0, horizon: 0xf7c9a4, ground: 0x857c86, sun: 0xffb583, power: 3, dir: [-0.86, 0.3, 0.3], hemi: 0.95, env: 0.42, exposure: 1.04, rise: 0.26, fog: 0.85, night: 0.45, clouds: 0, beams: 0.012, mist: 0.02, hour: 19 },
  night: { top: 0x0c1124, horizon: 0x2b3150, ground: 0x24232e, sun: 0xb4c2f0, power: 0.55, dir: [0.45, 0.8, 0.4], hemi: 1.5, env: 0.5, exposure: 1.12, rise: 0.5, fog: 0.8, night: 1, clouds: 0, beams: 0, mist: 0.03, hour: 21.5 },
  /** ngày đông: nắng thấp, trời sữa. Dùng kèm `season=dong` */ snow: { top: 0x86a6c9, horizon: 0xe6eaee, ground: 0xc9cdd4, sun: 0xffe3c4, power: 3, dir: [0.8, 0.42, 0.42], hemi: 1.05, env: 0.3, exposure: 0.98, rise: 0.5, fog: 0.8, night: 0, clouds: 0, beams: 0.004, mist: 0, hour: 15.5 },
} satisfies Record<string, Mood>;
const GRADE = `void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
  vec3 c = clamp(i.rgb, 0., 1.); float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, 1.03); c = (c - .5) * 1.06 + .5; c += vec3(.014, .011, .018) * (1. - smoothstep(0., .5, l));
  vec2 q = uv - .5; c *= 1. - .2 * smoothstep(.18, .75, dot(q, q) * 1.5); o = vec4(clamp(c, 0., 1.), i.a);
}`;
/** nóc cao nhất của thành phố, mét: đèn nắng phải đứng ngoài nó */ export const PEAK = { value: 200 };

export function createGfx(canvas: HTMLCanvasElement, onLevel: (p: Preset) => void = () => {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 1, 3000), dir = U.uDir.value, sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(), fog = new THREE.Fog(0);
  sun.castShadow = true; sun.shadow.bias = -0.0005; sun.shadow.radius = 3; const lens = sun.shadow.camera;
  const sky = { top: U.uTop, low: U.uLow, glow: { value: sun.color }, dir: U.uDir, uNight: U.uNight, uTime: U.uTime, rise: U.uRise };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms: sky, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.)).xyww; }',
    fragmentShader: `uniform vec3 top, low, glow, dir; uniform float uNight, uTime, rise; varying vec3 vD;
float h(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 1.7); }
float n(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
void main() {
  vec3 d = normalize(vD); float s = max(dot(d, dir), 0.), y = max(d.y, 0.); vec3 c = mix(low, top, smoothstep(0., rise, y)) + uNight * uNight * vec3(.075, .054, .042) * exp(-y * 7.);
  c += glow * (pow(s, 6.) * .16 + pow(s, 60.) * .3) * (1. - uNight * .7); float veil = 0.;
  if (d.y > .015) { vec2 p = d.xz / (d.y + .34) * 2.1 + uTime * .002; float k = n(p) * .5 + n(p * 2.1 + 4.) * .27 + n(p * 4.7) * .15 + n(p * 10.) * .08, m = smoothstep(.52, .74, k) * smoothstep(.02, .14, d.y), u = smoothstep(.5, .85, k); c = mix(c, mix(mix(low * 1.16 + glow * .14 * (.4 + s), low * .86, u * .6), top * .5 + low * .3, uNight), m * mix(.85, .35, uNight)); veil = m; }
  c += glow * smoothstep(.99945, .9997, s) * mix(4., 1.2, uNight) * (1. - uNight * .7) * (1. - veil) * (1. - veil); // mây che thì mất vành, chỉ còn quầng
  if (uNight > .5 && d.y > .05) { vec2 q = d.xz / (d.y + .4) * 90.; float r = h(floor(q)); c += step(.985, r) * smoothstep(.32, .0, length(fract(q) - .5)) * (uNight - .5) * smoothstep(.05, .4, d.y) * 1.1; }
  gl_FragColor = vec4(c, 1.);
}`,
  }));
  dome.name = 'trời'; dome.frustumCulled = false; dome.renderOrder = 100; scene.fog = fog; scene.add(dome, sun, sun.target, hemi);
  const beams = { light: sun, density: 0, far: 60, top: 60, thin: 0.02, focus: 0.55, glow: 0.05 }, mist = { base: -0.5, height: 4, density: 0, color: new THREE.Color(), size: 16 };
  const pipe = createPipeline<Quality, Preset>({
    canvas, scene, camera, presets: PRESETS, level: 'high', cssSize: true, size: () => [canvas.clientWidth || 1, canvas.clientHeight || 1],
    ao: { color: 0x221c38, radius: 2.2, power: 1.7, thickness: 1.2, reach: 5, bounce: 0.35, edge: 0.4 },
    bloom: { intensity: 0.7, threshold: 1, smoothing: 0.25, radius: 0.65 }, air: { lamps: 0, sun: beams, mist }, clarity: 0.16,
    grade: { glsl: GRADE }, adapt: { minScale: 0.6, hold: 0, levels: ['low', 'medium', 'high'] }, restored: () => { probe.dispose(); if (now) light(now); onLevel(pipe.preset); },
  });
  const probe = skyProbe(pipe.renderer), right = new THREE.Vector3(), up = new THREE.Vector3(); let now: Mood | null = null, ext = 0, beat = 0;
  const light = (m: Mood) => {
    now = m; dir.set(...m.dir).normalize(); sun.color.set(m.sun); sun.intensity = m.power; U.uTop.value.set(m.top); U.uLow.value.set(m.horizon); U.uEarth.value.set(m.ground); U.uSun.value.set(m.sun).multiplyScalar(m.power / 3); U.uNight.value = m.night; U.uRise.value = m.rise; fog.color.set(m.horizon); fog.color.r += m.night ** 2 * 0.075; fog.color.g += m.night ** 2 * 0.054; fog.color.b += m.night ** 2 * 0.042;
    hemi.color.set(m.top).lerp(new THREE.Color(m.horizon), 0.72).lerp(new THREE.Color(0xfff1dc), 0.45 * (1 - m.night)); hemi.groundColor.set(m.ground); hemi.intensity = m.hemi; scene.environment = probe.update({ sky: m.top, horizon: m.horizon, ground: m.ground, sunColor: m.sun, sunDir: m.dir }); scene.environmentIntensity = m.env; pipe.renderer.toneMappingExposure = m.exposure; CLOUD.w = m.clouds; mist.color.set(m.horizon).multiplyScalar(0.4 - 0.25 * m.night);
  };
  return {
    scene, camera, pipe, sun, mood: light,
    setQuality(q: Quality, picked = false) { sun.shadow.mapSize.setScalar(PRESETS[q].shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; pipe.setQuality(q, picked); pipe.resize(); ext = 0; U.uDeep.value = pipe.preset.deep; onLevel(pipe.preset); },
    /** `focus`: chỗ đang nhìn; `dist`: camera cách bao xa; `low`: camera nằm thấp nhìn ngang hay ngước lên */
    render(dt: number, focus: THREE.Vector3, dist: number, low = 0) {
      const m = now!; camera.near = clamp(dist * 0.06, 0.3, 40); camera.far = 6000; camera.updateProjectionMatrix();
      const reach = Math.max(dist, low * 420); fog.near = (reach * 0.8 + 40) * m.fog; fog.far = (reach * 1.15 + 2100) * m.fog; const close = 1 - clamp((dist - 80) / 200, 0, 1); beams.density = m.beams * close; beams.far = dist * 1.6 + 60; mist.density = m.mist * close; CLOUD.z = 1 / 150;
      const want = clamp(dist * 0.62, 34, 420), step = 1.25 ** Math.round(Math.log(want) / Math.log(1.25)); let fresh = false;
      if (Math.abs(step - ext) > 0.01) { ext = step; const back = PEAK.value / Math.max(0.2, dir.y); lens.left = lens.bottom = -ext; lens.right = lens.top = ext; lens.near = 1; lens.far = back + ext * 3 + 80; lens.updateProjectionMatrix(); sun.shadow.normalBias = 0.03 + ext * 0.0018; /* gần thì bóng mềm dần theo khoảng cách của core, xa thì lọc rẻ của three */ sun.shadow.radius = ext < 80 ? 7 : 3; fresh = true; }
      const texel = (ext * 2) / sun.shadow.mapSize.x, snap = (v: number) => Math.round(v / texel) * texel; right.set(0, 1, 0).cross(dir).normalize(); up.copy(dir).cross(right);
      sun.target.position.set(0, 0, 0).addScaledVector(right, snap(focus.dot(right))).addScaledVector(up, snap(focus.dot(up))).addScaledVector(dir, focus.dot(dir)); sun.position.copy(sun.target.position).addScaledVector(dir, PEAK.value / Math.max(0.2, dir.y) + ext * 1.2); sun.target.updateMatrixWorld();
      pipe.renderer.shadowMap.autoUpdate = false; if (fresh || ++beat % (dist > 150 ? 4 : 2) === 0) pipe.renderer.shadowMap.needsUpdate = true; U.uTime.value += dt; waterTime.value += dt; pipe.adapt(); pipe.render(dt);
    },
  };
}
export type Gfx = ReturnType<typeof createGfx>;
