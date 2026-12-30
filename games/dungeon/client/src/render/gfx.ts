// Renderer, ánh trăng có bóng mềm, ánh sáng môi trường, chỉnh màu theo tầng và camera nhìn chéo.
import * as THREE from 'three';
import { createPipeline, type Preset as BasePreset } from '@hub/core/render/pipeline.ts';
import { createEnvMap, type EnvMap } from '@hub/core/render/env.ts';
import { damp } from '@hub/core/math.ts';
import type { FloorData, V2 } from '../../../shared/types.ts';
import type { GfxApi, Prefs, Quality, RigApi } from '../contracts.ts';
import { VOID } from './stage-env.ts';
import { U } from './cutaway.ts';

type Preset = BasePreset & { shadow: number };
const PRESETS: Record<Quality, Preset> = {
  low: { dpr: 1, grow: 1, shadow: 1024, ao: 0, bloom: false, msaa: 2 },
  medium: { dpr: 1, shadow: 1024, ao: 0, bloom: true, msaa: 2 },
  high: { dpr: 1.25, shadow: 2048, ao: 4, bloom: true, air: true, mirror: true, msaa: 4 },
  ultra: { dpr: 2, shadow: 4096, ao: 6, bloom: true, air: true, mirror: true, msaa: 4 },
};
interface Look { sky: number; ground: number; moon: number; shade: number[]; tint: number[]; /** màu nền và sương */ fog?: [color: number, near: number, far: number]; sun?: [number, number, number]; /** độ sáng trời, trăng */ hemi?: number; key?: number; /** sương: màu tuyến tính, độ đặc, đáy, bề dày (mét) */ mist: [r: number, g: number, b: number, density: number, base: number, height: number] }
/** theo tầng: màu trời, đất, trăng và lớp phủ vùng tối, vùng sáng */
const LOOKS: Look[] = [
  { sky: 0x8fb4ff, ground: 0x2a2346, moon: 0xa9c4ff, shade: [0.02, 0.045, 0.085], tint: [1.04, 1.0, 0.98], mist: [0.035, 0.065, 0.17, 1.5, -0.9, 1.5] },
  { sky: 0x92a8ff, ground: 0x2a1c46, moon: 0xaab4ff, shade: [0.04, 0.026, 0.092], tint: [1.04, 0.99, 1.0], mist: [0.065, 0.035, 0.17, 1.5, -0.9, 1.5] },
  { sky: 0x7f9cf0, ground: 0x2e1838, moon: 0x9fb8ff, shade: [0.045, 0.028, 0.09], tint: [1.04, 0.99, 0.99], hemi: 0.95, key: 1.65, mist: [0.1, 0.028, 0.1, 1.5, -0.9, 1.5] },
];

/** trại đêm trước cổng hầm: trăng lạnh sau lưng cổng, lửa trại ấm phía trước */
const CAMP: Look = { sky: 0x6f8cff, ground: 0x33203a, moon: 0xa4bcff, shade: [0.025, 0.035, 0.095], tint: [1.06, 1.0, 0.95], fog: [0x151b3d, 24, 62], sun: [-0.45, 0.8, -0.35], hemi: 0.7, key: 1.6, mist: [0.09, 0.14, 0.27, 0.9, -0.25, 1.1] };

/** vòng sóng âm của tiếng dẫn đường, vẽ trong lớp chỉnh màu nên trong bóng tối đen vẫn thấy. fx.ts ghi: ring = (x, z, bán kính, độ rõ) */
export const CUE = { ring: new THREE.Uniform(new THREE.Vector4(0, 0, 0, 0)), color: new THREE.Uniform(new THREE.Color()) };
/** sương của hậu kỳ, đọc lại mỗi khung nên đổi tầng là gán thẳng */
export const MIST = { base: -0.9, height: 1.5, density: 1.6, color: new THREE.Color(), size: 5.5 };
const SHADES = ['none', 'twin', 'veil', 'eye'] as const;
/** giây chuyển tầm nhìn, tông màu */ const FADE = 0.4;

const GRADE = `uniform vec3 shade, tint, eyeAt, meAt, ringColor;
uniform mat4 unproj;
uniform vec4 ring, sightP, tone;
float hn(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hn(i), hn(i+vec2(1,0)), f.x), mix(hn(i+vec2(0,1)), hn(i+vec2(1,1)), f.x), f.y); }
void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
  vec3 c = clamp(i.rgb, 0., 1.); float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, 1.14); c = (c - .5) * 1.06 + .5;
  // vùng tối ngả lạnh, vùng sáng giữ ấm; không để đen kịt
  c += shade * (1. - smoothstep(0., .55, l)); c *= mix(vec3(1.), tint, smoothstep(.3, .9, l));
  vec2 q = uv - .5; c *= 1. - .42 * smoothstep(.1, .62, dot(q, q) * 1.5);
  // tone = (cõi âm, khăn, Mắt Đêm, giờ)
  l = dot(c, vec3(.2126,.7152,.0722));
  vec3 raw = c; float hot = smoothstep(.3, .6, c.r - c.b); // đỏ cam của vùng đánh báo trước: giữ màu để còn né
  if (tone.x > 0.) c = mix(c, mix(vec3(.0,.13,.075), vec3(.86,.62,1.08), smoothstep(.02,.62,l)) + (c - l)*.2, tone.x*.92);
  // đeo khăn: gần đen trắng, chỉ giữ màu lục của đường an toàn và bóng ẩn
  if (tone.y > 0.) { float keep = smoothstep(.04, .22, c.g - c.r); c = mix(c, mix(vec3((l - .5)*1.15 + .46), c*vec3(.8,1.2,.95), keep), tone.y); }
  c = mix(c, raw, hot * max(tone.x, tone.y) * .85);
  if (tone.z > 0.) c += vec3(.16,.075,.0) * tone.z * smoothstep(.12, .42, dot(q, q));
  // tầm nhìn: chiếu điểm ảnh xuống mặt phẳng ngang hông rồi đo tới nhân vật. sightP = (bán kính, độ mạnh, đen hẳn, _)
  vec4 w = unproj * vec4(uv*2. - 1., .5, 1.); vec3 dir = w.xyz/w.w - eyeAt;
  vec2 g = eyeAt.xz + dir.xz * ((.9 - eyeAt.y) / min(dir.y, -1e-3));
  if (sightP.y > 0.) {
    float d = length(g - meAt.xz) + (vn(g*1.7 + tone.w*.3) - .5)*.8;
    float dk = smoothstep(sightP.x - .7, sightP.x + mix(1.2, .5, sightP.z), d);
    c *= 1. - dk * sightP.y * mix(.93, 1., sightP.z);
  }
  if (ring.w > 0.) { float d = length(g - ring.xy);
    float a = smoothstep(.22, 0., abs(d - ring.z)) + .6*smoothstep(.16, 0., abs(d - ring.z*.66)) + .35*smoothstep(.12, 0., abs(d - ring.z*.36));
    c = mix(c, ringColor, clamp(a * ring.w, 0., 1.)); }
  o = vec4(clamp(c, 0., 1.), i.a);
}`;
const GU = { shade: { value: new THREE.Vector3() }, tint: { value: new THREE.Vector3(1, 1, 1) }, eyeAt: { value: new THREE.Vector3() }, meAt: U.me, unproj: { value: new THREE.Matrix4() }, ring: CUE.ring, ringColor: CUE.color, sightP: { value: new THREE.Vector4() }, tone: { value: new THREE.Vector4() } };

export class Gfx implements GfxApi {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(28, 1, 4, 150);
  private moon = new THREE.DirectionalLight(0xa9c4ff, 1);
  private hemi = new THREE.HemisphereLight(0x8fb4ff, 0x2a2346, 1);
  private pipe: ReturnType<typeof createPipeline<Quality, Preset>>;
  private look = LOOKS[0];
  private envMap: EnvMap | null = null;
  private dark = 0;
  private darkTo = 0;
  private sunDir = new THREE.Vector3(0.45, 1, 0.2).normalize();
  private w = 1; private h = 1;
  private sightR = 4; private sightOn = 0; private sightBlack = 0; private sightTo = 0; private blackTo = 0;
  private shadeTo: (typeof SHADES)[number] = 'none';
  private tone = [0, 0, 0]; private clock = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.pipe = createPipeline({
      canvas, scene: this.scene, camera: this.camera, presets: PRESETS, level: 'high', cssSize: false,
      size: () => [this.w, this.h],
      ao: { color: 0x120c2a, radius: 1.3, power: 1.9, thickness: 0.6, reach: 3, bounce: 0.35, edge: 0.5, lamps: 0.7 },
      bloom: { intensity: 0.85, threshold: 0.92, smoothing: 0.2, radius: 0.7 },
      air: { lamps: 0.0022, mist: MIST }, clarity: 0.12,
      grade: { glsl: GRADE, uniforms: GU },
      adapt: { minScale: 0.6, hold: 0, levels: ['low', 'medium', 'high'] },
    });
    this.renderer = this.pipe.renderer;
    this.scene.background = new THREE.Color(VOID);
    this.scene.fog = new THREE.Fog(VOID, 38, 75);
    this.moon.castShadow = true;
    this.moon.shadow.bias = -0.0005; this.moon.shadow.normalBias = 0.05; this.moon.shadow.radius = 10;
    this.scene.add(this.moon, this.moon.target, this.hemi);
    this.setQuality('high');
  }
  setBiome(f: FloorData | 'camp'): void {
    this.look = f === 'camp' ? CAMP : LOOKS[(f.n - 1) % LOOKS.length];
    const [color, near, far] = this.look.fog ?? [VOID, 38, 75], fog = this.scene.fog as THREE.Fog;
    (this.scene.background as THREE.Color).set(color); fog.color.set(color); fog.near = near; fog.far = far;
    const [r, g, b, density, base, height] = this.look.mist; MIST.color.setRGB(r, g, b); Object.assign(MIST, { density, base, height });
    this.sunDir.fromArray(this.look.sun ?? [0.45, 1, 0.2]).normalize();
    this.hemi.color.set(this.look.sky); this.hemi.groundColor.set(this.look.ground); this.moon.color.set(this.look.moon);
    this.envMap?.dispose();
    this.envMap = createEnvMap(this.renderer, { sky: this.look.sky, horizon: 0x4a3c70, ground: this.look.ground, sunColor: 0xffb070, sunDir: [0.4, 0.5, 0.3] });
    this.scene.environment = this.envMap.texture;
    this.dark = this.darkTo = 0;
    this.applyGrade(); this.applyLight();
  }
  private applyGrade(): void {
    GU.shade.value.fromArray(this.look.shade); GU.tint.value.fromArray(this.look.tint);
  }
  private applyLight(): void {
    const k = 1 - this.dark * 0.72;
    this.renderer.toneMappingExposure = 1.12 - this.dark * 0.15;
    this.hemi.intensity = (this.look.hemi ?? 0.85) * k; this.moon.intensity = (this.look.key ?? 1.35) * k; this.scene.environmentIntensity = 0.3 * k;
  }
  sight(r: number, black: boolean): void { this.blackTo = black ? 1 : 0; this.sightTo = r > 0 ? r : black ? 1.7 : 0; }
  shade(k: (typeof SHADES)[number]): void { this.shadeTo = k; }
  private fade(dt: number): void {
    const step = dt / FADE, to = (v: number, t: number) => (v < t ? Math.min(t, v + step) : Math.max(t, v - step));
    this.clock = (this.clock + dt) % 1000;
    // đang tắt thì giữ bán kính cũ, chỉ mờ dần độ mạnh
    if (this.sightTo > 0) this.sightR = this.sightOn ? this.sightR + (this.sightTo - this.sightR) * damp(9, dt) : this.sightTo;
    this.sightOn = to(this.sightOn, this.sightTo > 0 ? 1 : 0);
    this.sightBlack = to(this.sightBlack, this.blackTo);
    for (let i = 0; i < 3; i++) this.tone[i] = to(this.tone[i], this.shadeTo === SHADES[i + 1] ? 1 : 0);
    U.rev.value = this.tone[0];
    GU.sightP.value.set(this.sightR, this.sightOn, this.sightBlack, 0);
    GU.tone.value.set(this.tone[0], this.tone[1], this.tone[2], this.clock);
    this.camera.updateMatrixWorld();
    GU.unproj.value.multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse);
    GU.eyeAt.value.setFromMatrixPosition(this.camera.matrixWorld);
  }
  darkness(k: number): void { this.darkTo = Math.min(1, Math.max(0, k)); }
  get pixelRatio(): number { return this.pipe.pixelRatio; }
  settle(o?: { all?: boolean }): Promise<void> { return this.pipe.settle(o); }
  adapt(): void { this.pipe.adapt(); }
  setQuality(q: Quality): void {
    const { shadow } = PRESETS[q];
    this.moon.shadow.mapSize.set(shadow, shadow);
    this.moon.shadow.map?.dispose(); this.moon.shadow.map = null;
    this.pipe.setQuality(q); this.resize();
  }
  resize(): void { this.w = window.innerWidth; this.h = window.innerHeight; this.pipe.resize(); }
  render(dt: number, focus: THREE.Vector3, dist: number): void {
    if (this.dark !== this.darkTo) {
      this.dark += (this.darkTo - this.dark) * damp(3, dt);
      if (Math.abs(this.dark - this.darkTo) < 0.005) this.dark = this.darkTo;
      this.applyLight();
    }
    // bóng bám tiêu điểm, khoá theo texel để không rung
    const ext = 10 + dist * 0.4, c = this.moon.shadow.camera;
    if (c.right !== ext) { c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 80; c.updateProjectionMatrix(); }
    const texel = (ext * 2) / this.pipe.preset.shadow;
    R.set(0, 1, 0).cross(this.sunDir).normalize(); Up.copy(this.sunDir).cross(R);
    const a = Math.round(focus.dot(R) / texel) * texel, b = Math.round(focus.dot(Up) / texel) * texel;
    this.moon.target.position.set(0, 0, 0).addScaledVector(R, a).addScaledVector(Up, b).addScaledVector(this.sunDir, focus.dot(this.sunDir));
    this.moon.position.copy(this.moon.target.position).addScaledVector(this.sunDir, 40);
    this.moon.target.updateMatrixWorld();
    this.fade(dt);
    this.pipe.render(dt);
  }
}
const R = new THREE.Vector3(), Up = new THREE.Vector3();

/** Chỗ lọc duy nhất của mọi cú rung: theo thanh "Rung màn hình" và "Giảm chuyển động". */
export const filterShake = (rig: Pick<RigApi, 'shake'>, prefs: () => Pick<Prefs, 'shake' | 'calm'>): Pick<RigApi, 'shake'> => ({
  shake(a: number, dir?: V2): void { const p = prefs(), k = p.shake * (p.calm ? 0.3 : 1); if (k > 0.01) rig.shake(a * k, dir); },
});

/** Camera nhìn chéo bám nhân vật: xoay quanh trục đứng, nghiêng cố định, rung theo hướng đòn. */
export class IsoRig implements RigApi {
  yaw = Math.PI / 4; dist = 30; yawTo = Math.PI / 4; distTo = 30;
  private pitch = 0.9;
  readonly focus = new THREE.Vector3();
  private shakeT = 0; private shakeA = 0; private shakeAge = 0;
  private dir = { x: 0, z: 0 };
  shake(a: number, dir?: V2): void {
    this.shakeA = Math.min(1, Math.max(this.shakeT > 0 ? this.shakeA : 0, a));
    this.shakeT = 0.3; this.shakeAge = 0;
    this.dir.x = dir?.x ?? 0; this.dir.z = dir?.z ?? 0;
  }
  snap(p: V2): void { this.focus.set(p.x, 0.8, p.z); this.yaw = this.yawTo; this.dist = this.distTo; this.shakeT = 0; }
  update(cam: THREE.PerspectiveCamera, to: V2, dt: number): void {
    const k = damp(10, dt);
    this.focus.x += (to.x - this.focus.x) * k; this.focus.z += (to.z - this.focus.z) * k; this.focus.y = 0.8;
    this.yaw += (this.yawTo - this.yaw) * damp(12, dt); this.dist += (this.distTo - this.dist) * damp(9, dt);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    cam.position.set(this.focus.x + Math.sin(this.yaw) * cp * this.dist, this.focus.y + sp * this.dist, this.focus.z + Math.cos(this.yaw) * cp * this.dist);
    cam.lookAt(this.focus);
    if (this.shakeT > 0) {
      this.shakeT -= dt; this.shakeAge += dt;
      const a = this.shakeA * Math.max(0, this.shakeT / 0.3) * 0.4, age = this.shakeAge;
      if (this.dir.x || this.dir.z) { const s = Math.cos(age * 42) * a; cam.position.x += this.dir.x * s; cam.position.z += this.dir.z * s; }
      else { cam.position.x += Math.sin(age * 71) * a * 0.6; cam.position.y += Math.sin(age * 93 + 1) * a * 0.6; cam.position.z += Math.sin(age * 57 + 2) * a * 0.6; }
    }
    cam.updateMatrixWorld();
  }
}
