// Nắng có bóng, vòm trời, ánh sáng môi trường, sương, chỉnh màu. Renderer và hậu kỳ ở @hub/core.
import * as THREE from 'three';
import { createEnvMap, type EnvMap } from '@hub/core/render/env.ts';
import { createPipeline, type Preset as Base } from '@hub/core/render/pipeline.ts';
import { CLOUD } from '@hub/core/render/shadow.ts';

export type Quality = 'low' | 'medium' | 'high';
/** `grass`: phần cỏ được vẽ */
type Preset = Base & { shadow: number; grass: number };
const PRESETS: Record<Quality, Preset> = {
  low: { dpr: 1, grow: 1, msaa: 2, ao: 0, bloom: false, shadow: 1024, grass: 0 },
  medium: { dpr: 1, msaa: 2, ao: 3, bloom: true, shadow: 2048, grass: 0.5 },
  high: { dpr: 1.25, msaa: 4, ao: 4, bloom: true, air: true, mirror: true, shadow: 2048, grass: 1 },
};
/** nửa cạnh vùng có bóng đổ quanh chỗ đang nhìn, mét */ const EXT = 26;

/** Một bầu không khí. Đổi giờ, đổi màn chỉ đổi bảng này; giữ nguyên số đèn thì không phải dịch lại shader nào. */
export interface Mood {
  /** đỉnh trời, chân trời (sương lấy đúng màu này), màu đất hắt lên */ top: number; horizon: number; ground: number;
  sun: number; sunPower: number; /** hướng tới nắng hoặc trăng */ dir: [number, number, number];
  /** đèn bán cầu, ánh sáng trời */ hemi: number; env: number; exposure: number; fog: [near: number, far: number];
  /** 0..0,4: nắng bị mây che */ clouds: number; /** vệt nắng, đặc mỗi mét */ beams: number;
  /** sương là là: đặc mỗi mét (0 = không có), bề dày mét, màu */ mist: [density: number, height: number, color: number];
  /** độ sáng của đèn trong cảnh, 0 = tắt */ lamps: number;
}
export const MOODS = {
  day: { top: 0x4a90cc, horizon: 0xd3ecea, ground: 0x8f9a78, sun: 0xfff1dc, sunPower: 3, dir: [-0.6, 0.9, 0.35], hemi: 1.15, env: 0.4, exposure: 1.02, fog: [60, 220], clouds: 0.3, beams: 0.025, mist: [0, 1, 0], lamps: 0 },
  dusk: { top: 0x55609e, horizon: 0xf0b8a6, ground: 0x7d7a78, sun: 0xffdcc0, sunPower: 2.6, dir: [-0.8, 0.5, -0.45], hemi: 1.25, env: 0.4, exposure: 1.05, fog: [34, 170], clouds: 0, beams: 0.06, mist: [0, 1, 0], lamps: 0.6 },
  night: { top: 0x0d1230, horizon: 0x2e3358, ground: 0x34344a, sun: 0xb4c0ff, sunPower: 1.2, dir: [0.5, 0.8, -0.4], hemi: 1.3, env: 0.5, exposure: 1.15, fog: [24, 130], clouds: 0, beams: 0, mist: [0.35, 1, 0x2a3252], lamps: 1 },
} satisfies Record<string, Mood>;

const GRADE = `void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
  vec3 c = clamp(i.rgb, 0., 1.); float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, 1.05); c = (c - .5) * 1.05 + .5;
  c += vec3(.016, .008, .032) * (1. - smoothstep(0., .5, l)); // bóng ngả tím, không để đen kịt
  vec2 q = uv - .5; c *= 1. - .28 * smoothstep(.14, .65, dot(q, q) * 1.5); // tối góc
  o = vec4(clamp(c, 0., 1.), i.a);
}`;

/** `onLevel`: mức vừa đổi, kể cả khi core tự hạ sau sự cố. Phần của game theo mức (cỏ, hạt) đặt ở đây. */
export function createGfx(canvas: HTMLCanvasElement, onLevel: (p: Preset) => void = () => {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400), dir = new THREE.Vector3(0, 1, 0);
  const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(), fog = new THREE.Fog(0);
  sun.castShadow = true; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 8; // trên 4 thì mép bóng mờ dần theo khoảng cách tới vật che
  const lens = sun.shadow.camera; lens.left = lens.bottom = -EXT; lens.right = lens.top = EXT; lens.near = 1; lens.far = 120;
  const sky = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: sun.color }, dir: { value: dir } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms: sky, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.)).xyww; }',
    fragmentShader: `uniform vec3 top, low, glow, dir; varying vec3 vD;
void main() {
  vec3 d = normalize(vD); float s = max(dot(d, dir), 0.);
  gl_FragColor = vec4(mix(low, top, smoothstep(0., .6, d.y)) + glow * (pow(s, 6.) * .2 + pow(s, 60.) * .4 + smoothstep(.999, .9994, s) * 2.), 1.);
}`,
  }));
  dome.name = 'trời'; dome.frustumCulled = false; dome.renderOrder = 100; // vẽ sau cùng, ở mặt cắt xa: chỉ tô chỗ còn trống
  scene.fog = fog; scene.add(dome, sun, sun.target, hemi);

  const beams = { light: sun, density: 0, far: 60, top: 8, thin: 0.1, focus: 0.6, glow: 0.05 };
  const mist = { base: 0, height: 1, density: 0, color: new THREE.Color(), size: 5 };
  const pipe = createPipeline<Quality, Preset>({
    canvas, scene, camera, presets: PRESETS, level: 'high', cssSize: true, size: () => [canvas.clientWidth || 1, canvas.clientHeight || 1],
    ao: { color: 0x241445, radius: 1.3, power: 1.9, thickness: 0.6, reach: 3, bounce: 0.35, edge: 0.5, lamps: 0.7 },
    bloom: { intensity: 0.75, threshold: 1, smoothing: 0.2, radius: 0.7 },
    air: { lamps: 0.006, sun: beams, mist }, clarity: 0.12,
    grade: { glsl: GRADE },
    adapt: { minScale: 0.6, hold: 0, levels: ['low', 'medium', 'high'] },
    restored: () => onLevel(pipe.preset),
  });

  let env: EnvMap | null = null;
  const right = new THREE.Vector3(), up = new THREE.Vector3();
  /** Bóng bám chỗ đang nhìn, nhích từng ô của bản đồ bóng để mép không rung. */
  const follow = (at: THREE.Vector3) => {
    const texel = (EXT * 2) / pipe.preset.shadow, snap = (v: number) => Math.round(v / texel) * texel;
    right.set(0, 1, 0).cross(dir).normalize(); up.copy(dir).cross(right);
    sun.target.position.set(0, 0, 0).addScaledVector(right, snap(at.dot(right))).addScaledVector(up, snap(at.dot(up))).addScaledVector(dir, at.dot(dir));
    sun.position.copy(sun.target.position).addScaledVector(dir, 60); sun.target.updateMatrixWorld();
  };

  return {
    scene, camera, pipe,
    mood(m: Mood) {
      dir.set(...m.dir).normalize(); sun.color.set(m.sun); sun.intensity = m.sunPower;
      sky.top.value.set(m.top); sky.low.value.set(m.horizon); fog.color.set(m.horizon); [fog.near, fog.far] = m.fog;
      hemi.color.set(m.top).lerp(fog.color, 0.5); hemi.groundColor.set(m.ground); hemi.intensity = m.hemi;
      env?.dispose(); env = createEnvMap(pipe.renderer, { sky: m.top, horizon: m.horizon, ground: m.ground, sunColor: m.sun, sunDir: m.dir });
      scene.environment = env.texture; scene.environmentIntensity = m.env; pipe.renderer.toneMappingExposure = m.exposure;
      CLOUD.w = m.clouds; beams.density = m.beams; mist.density = m.mist[0]; mist.height = m.mist[1]; mist.color.set(m.mist[2]);
    },
    /** Phải gọi một lần lúc khởi động: `createPipeline` chưa tự dựng hậu kỳ. `picked`: người chơi tự chọn mức này. */
    setQuality(q: Quality, picked = false) {
      sun.shadow.mapSize.setScalar(PRESETS[q].shadow); sun.shadow.map?.dispose(); sun.shadow.map = null;
      pipe.setQuality(q, picked); pipe.resize(); onLevel(pipe.preset);
    },
    render(dt: number, focus: THREE.Vector3) { follow(focus); pipe.adapt(); pipe.render(dt); },
  };
}
