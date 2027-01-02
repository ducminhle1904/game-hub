// Renderer, ánh trăng có bóng mềm, ánh sáng môi trường, chỉnh màu theo tầng và camera nhìn chéo.
import * as THREE from 'three';
import { createPipeline, openPipeline, type Pipe, type PipelineOptions, type Preset as BasePreset } from '@hub/core/render/pipeline.ts';
import { SkyBlend, skyProbe, type SkyLight, type SkyProbe } from '@hub/core/render/env.ts';
import { CLOUD } from '@hub/core/render/shadow.ts';
import { damp } from '@hub/core/math.ts';
import type { FloorData, V2 } from '../../../shared/types.ts';
import type { CampSky, GfxApi, Quality, RigApi } from '../contracts.ts';
import { BASE, LOOKS, type Look } from './looks.ts';
import { VOID } from './stage-env.ts';
import { DETAIL, U } from './cutaway.ts';
import { LAMP } from './stage-lantern.ts';
import { setStone } from './stone.ts';
import { BOLD, warned } from './tele.ts';

type Preset = BasePreset & { shadow: number };
const PRESETS: Record<Quality, Preset> = {
  low: { dpr: 1, grow: 1, shadow: 1024, ao: 0, bloom: false, msaa: 2 },
  medium: { dpr: 1, shadow: 1024, ao: 0, bloom: true, msaa: 2 },
  // gộp khung dựng lại chi tiết từ nhiều khung, nên vẽ ở 0,85 mà vẫn nét như vẽ đủ
  high: { dpr: 0.85, grow: 1.88, shadow: 2048, ao: 3, bloom: true, air: true, mirror: true, msaa: 0, taa: true, shutter: 1 / 80, maps: 768 },
  ultra: { dpr: 2, shadow: 4096, ao: 6, bloom: true, air: true, mirror: true, msaa: 0, taa: true, shutter: 1 / 80, maps: 2048 },
};
/** trại đêm trước cổng hầm: trăng lạnh sau lưng cổng, lửa trại ấm phía trước */
const CAMP: Look = { sky: 0x6f8cff, ground: 0x33203a, moon: 0xa4bcff, shade: [0.025, 0.035, 0.095], tint: [1.06, 1.0, 0.95], fog: [0x151b3d, 24, 62], sun: [-0.45, 0.8, -0.35], hemi: 0.7, key: 1.6, mist: [0.09, 0.14, 0.27, 0.9, -0.25, 1.1] };
/** trời của trại và của các màn kết ngoài trời: trời làng lúc đã tạnh (nắng sớm từ bên trái) và lúc đang mưa */
const SKIES: Record<CampSky, Look> = {
  camp: CAMP,
  win: { ...LOOKS.village, ...LOOKS.village.after, sun: [-0.55, 0.62, 0.45], fog: [0xe8cfa6, 24, 62], hemi: 1.5, key: 3 },
  lose: { ...LOOKS.village, fog: [0x262b30, 24, 58], sun: [0.3, 1, 0.35] },
  // Núi Cáo: bình minh hồng trên hồ, nắng thấp từ sau cổng; đêm trước cửa hang cáo
  lake: { ...LOOKS.village, ...LOOKS.village.after, sky: 0xffe2dc, ground: 0x6a5a5c, moon: 0xffdcb8, sun: [-0.5, 0.6, 0.5], fog: [0xf0c4b0, 32, 90], hemi: 1.15, key: 2.1, tint: [1.03, 0.99, 0.98], mist: [0.4, 0.26, 0.22, 0.3, -0.6, 1] },
  cave: { ...LOOKS.pass, fog: [0x1c2744, 24, 58], sky: 0x8aa0dc, moon: 0xb8caff, sun: [0.35, 1, 0.45], hemi: 0.85, key: 1.5 },
};

/** vòng sóng âm của tiếng dẫn đường, vẽ trong lớp chỉnh màu nên trong bóng tối đen vẫn thấy. fx.ts ghi: ring = (x, z, bán kính, độ rõ) */
export const CUE = { ring: new THREE.Uniform(new THREE.Vector4(0, 0, 0, 0)), color: new THREE.Uniform(new THREE.Color()) };
/** vùng đang báo đòn, không bị bóng đêm của đèn rước làm tối: fx.ts ghi */
// hậu kỳ không nhận mảng uniform nên gói 8 vùng vào ma trận: mỗi cột a, b là một đoạn (x0, z0, x1, z1), rad là 8 bề dày đầu đoạn rồi 8 bề dày cuối đoạn (quạt thì loe dần)
export const HOT = { a: new THREE.Matrix4(), b: new THREE.Matrix4(), rad: new THREE.Matrix4() };
/** sương của hậu kỳ, đọc lại mỗi khung nên đổi tầng là gán thẳng */
export const MIST = { base: -0.9, height: 1.5, density: 1.6, color: new THREE.Color(), size: 5.5, even: 0 };
const SHADES = ['none', 'twin', 'veil', 'eye'] as const;
/** giây chuyển tầm nhìn, tông màu */ const FADE = 0.4;

const GRADE = `uniform vec3 shade, tint, eyeAt, meAt, ringColor;
uniform mat4 unproj, hotA, hotB, hotRad;
uniform vec4 ring, sightP, tone, lamp;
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
  // đèn rước: ngoài quầng sáng tối đi chừng 2/3, không đen kịt. lamp = (x, z, bán kính, bật). Đo trên mặt sàn để khớp vạch sáng
  if (lamp.w > 0.) {
    vec2 f = eyeAt.xz + dir.xz * (-eyeAt.y / min(dir.y, -1e-3));
    float dk = lamp.z > 0. ? smoothstep(lamp.z, lamp.z + .3, length(f - lamp.xy)) : 1.;
    // vực dưới sàn không được đèn soi: tính độ cao thật của điểm ảnh từ độ sâu, thấp hơn sàn thì tối như ngoài đèn. Tường và đỉnh tường vẫn sáng
    vec4 at = unproj * vec4(uv*2. - 1., textureLod(tDepth, uv, 0.).r*2. - 1., 1.);
    dk = max(dk, 1. - smoothstep(-.7, -.25, at.y / at.w));
    float far = dk;
    for (int k = 0; k < 8; k++) {
      float w0 = hotRad[k / 4][k % 4], w1 = hotRad[k / 4 + 2][k % 4];
      if (w1 <= 0.) continue;
      vec4 seg = k < 4 ? hotA[k] : hotB[k - 4];
      vec2 a = seg.xy, ab = seg.zw - a;
      float h = clamp(dot(f - a, ab) / max(dot(ab, ab), 1e-4), 0., 1.);
      float wide = mix(w0, w1, h);
      dk *= smoothstep(wide, wide + .3, length(f - a - ab*h));
    }
    // vùng báo đòn ngoài đèn: sàn dưới nó tối hơn nên nâng sáng bù, không được mờ hơn trong đèn
    c = mix(c, c * 1.55 + .06, (far - dk) * lamp.w);
    // vật tự phát sáng (mắt quái, đèn giấy, ngọn lửa) giữ gần nguyên
    dk *= 1. - .8 * smoothstep(.6, .95, max(c.r, max(c.g, c.b)));
    c = mix(c, c * vec3(.3, .29, .42) + vec3(.008, .004, .02), dk * lamp.w);
  }
  if (ring.w > 0.) { float d = length(g - ring.xy);
    float a = smoothstep(.22, 0., abs(d - ring.z)) + .6*smoothstep(.16, 0., abs(d - ring.z*.66)) + .35*smoothstep(.12, 0., abs(d - ring.z*.36));
    c = mix(c, ringColor, clamp(a * ring.w, 0., 1.)); }
  o = vec4(clamp(c, 0., 1.), i.a);
}`;
const GU = { shade: { value: new THREE.Vector3() }, tint: { value: new THREE.Vector3(1, 1, 1) }, eyeAt: { value: new THREE.Vector3() }, meAt: U.me, unproj: { value: new THREE.Matrix4() }, ring: CUE.ring, ringColor: CUE.color, sightP: { value: new THREE.Vector4() }, tone: { value: new THREE.Vector4() }, lamp: { value: new THREE.Vector4() }, hotA: { value: HOT.a }, hotB: { value: HOT.b }, hotRad: { value: HOT.rad } };

/** WebGPU đã hỏng trong tab này */ const NO_GPU = 'dungeon.no-gpu';
interface Parts { scene: THREE.Scene; camera: THREE.PerspectiveCamera; moon: THREE.DirectionalLight; /** đọc lại mỗi khung */ beam: { light: THREE.DirectionalLight; density: number; far: number; top: number; thin: number; focus: number; glow: number }; restored(): void }
const parts = (): Parts => { const moon = new THREE.DirectionalLight(0xa9c4ff, 1); return { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(28, 1, 4, 150), moon, beam: { light: moon, density: 0, far: 90, top: 3.2, thin: 0.9, focus: 0.15, glow: 0 }, restored() {} }; };
const optionsOf = (canvas: HTMLCanvasElement, p: Parts): PipelineOptions<Quality, Preset> => ({
  canvas, scene: p.scene, camera: p.camera, presets: PRESETS, level: 'high', cssSize: false,
  size: () => [window.innerWidth, window.innerHeight],
  ao: { color: 0x120c2a, radius: 1.3, power: 1.9, thickness: 0.6, reach: 3, bounce: 0.35, edge: 0.5, lamps: 0.9, maps: { count: 3, height: 4.2, flame: 0.45 }, contact: { length: 0.45, strength: 0.85, far: 70, thickness: 0.5 } },
  bloom: { intensity: 0.85, threshold: 0.92, smoothing: 0.2, radius: 0.7 },
  air: { lamps: 0.0022, mist: MIST, sun: p.beam }, clarity: 0.12,
  grade: { glsl: GRADE, uniforms: GU },
  adapt: { minScale: 0.6, hold: 0, levels: ['low', 'medium', 'high'] },
  restored: () => p.restored(),
});

export class Gfx implements GfxApi {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  private moon: THREE.DirectionalLight;
  /** vệt trăng, nắng xuyên kẽ: độ đặc và độ sáng theo diện mạo, hậu kỳ đọc lại mỗi khung. Chỉ dày ở dưới tán và đỉnh tường */
  private beam: Parts['beam'];
  private hemi = new THREE.HemisphereLight(0x8fb4ff, 0x2a2346, 1);
  private pipe: Pipe<Quality, Preset>;
  private look: Look = LOOKS.crypt;
  private after: Partial<Look> | undefined; private turn = 0; private turnTo = 0;
  /** độ sáng trời, trăng */ private sky = [0.85, 1.35];
  /** ánh sáng trời của diện mạo và của `after`, chuyển theo `turn` */ private air2: SkyBlend; private skies: readonly [SkyLight, SkyLight] | null = null;
  private dark = 0;
  private darkTo = 0;
  private sunDir = new THREE.Vector3(...BASE.sun).normalize();
  private sightR = 4; private sightOn = 0; private sightBlack = 0; private sightTo = 0; private blackTo = 0;
  private shadeTo: (typeof SHADES)[number] = 'none';
  private tone = [0, 0, 0]; /** độ mạnh thật của ba chớp */ private bolt = [0, 0, 0]; private clock = 0;

  /**
   * Mở bằng WebGPU khi trang xin (`?gpu`) và máy chạy được, không thì WebGL2. Bản WebGPU chưa có ánh dội, bóng chạm, bóng thật của đuốc, nhoè chuyển động nên chưa phải mặc định.
   * Hỏng giữa lúc dựng thì canvas bị thay bằng bản sao: trang lấy lại ở `renderer.domElement`.
   */
  static async open(canvas: HTMLCanvasElement): Promise<Gfx> {
    // lần trước trong tab này WebGPU đã hỏng thì thôi
    if (!new URLSearchParams(location.search).has('gpu') || sessionStorage.getItem(NO_GPU)) return new Gfx(canvas);
    const p = parts(), pipe = await openPipeline({ ...optionsOf(canvas, p), gpu: { glsl: true, broken: () => { sessionStorage.setItem(NO_GPU, '1'); location.reload(); } }, chosen: (b, why) => { document.documentElement.dataset.backend = b; if (why) console.info(`Hầm Ngục vẽ bằng WebGL2: ${why}`); } });
    if (pipe.backend !== 'webgpu') return new Gfx(canvas, p, pipe as Pipe<Quality, Preset>);
    const { gpuSkyProbe, moonOnGpu } = await import('./gpu.ts'); moonOnGpu(p.moon as never, p.camera);
    // hai bản cùng tên hàm, cùng cách gọi; renderer chỉ dùng phần chung (`info`, `toneMappingExposure`)
    return new Gfx(canvas, p, pipe as unknown as Pipe<Quality, Preset>, gpuSkyProbe());
  }
  constructor(canvas: HTMLCanvasElement, p = parts(), pipe?: Pipe<Quality, Preset>, probe?: SkyProbe) {
    this.scene = p.scene; this.camera = p.camera; this.moon = p.moon; this.beam = p.beam;
    this.pipe = pipe ?? createPipeline(optionsOf(canvas, p));
    p.restored = () => { this.air2.reset(); this.applySky(); };
    this.renderer = this.pipe.renderer; this.air2 = new SkyBlend(probe ?? skyProbe(this.renderer));
    this.scene.background = new THREE.Color(VOID);
    this.scene.fog = new THREE.Fog(VOID, 38, 75);
    this.moon.castShadow = true;
    this.moon.shadow.bias = -0.0005; this.moon.shadow.normalBias = 0.05; this.moon.shadow.radius = 10;
    this.scene.add(this.moon, this.moon.target, this.hemi);
    this.setQuality('high');
  }
  setBiome(f: Pick<FloorData, 'look'> | CampSky): void {
    this.look = typeof f === 'string' ? SKIES[f] : LOOKS[f.look];
    this.after = typeof f === 'string' ? undefined : LOOKS[f.look].after;
    this.turn = this.turnTo = this.airy = this.airyTo = 0;
    this.sunDir.fromArray(this.look.sun ?? BASE.sun).normalize(); BOLD.value.fromArray(this.look.bold ?? [0, 0]);
    const skyOf = (l: Look): SkyLight => ({ sky: l.sky, horizon: l.horizon ?? BASE.horizon, ground: l.ground, sunColor: l.envSun ?? BASE.envSun, sunDir: [0.4, 0.5, 0.3] });
    this.skies = [skyOf(this.look), skyOf({ ...this.look, ...this.after })]; this.biome++;
    this.dark = this.darkTo = 0;
    this.applySky(); this.applyLight();
  }
  /** Trời đổi sang `after` của diện mạo (hạ trùm thì tạnh mưa, hửng nắng): chỉ đổi số, không dịch lại shader. */
  clearUp(on: boolean, snap = false): void { this.turnTo = on && this.after ? 1 : 0; if (snap) { this.turn = this.turnTo; this.applySky(); this.applyLight(); } }
  /** Trời đổi dần theo quãng đường, 0..1 (Đèo Rước Dâu: từ đêm sang mờ sáng). */
  dawn(k: number, snap = false): void { this.turnTo = this.after ? Math.min(1, Math.max(0, k)) : 0; if (snap && this.turn !== this.turnTo) { this.turn = this.turnTo; this.applySky(); this.applyLight(); } }
  get cleared(): boolean { return this.turnTo === 1; }
  /** Đẩy sương ra xa thêm `far` mét, từ từ: phòng trùm rộng thì camera lùi xa vẫn thấy rõ cả sân. 0 = sương của diện mạo. */
  private airy = 0; private airyTo = 0;
  airOut(far: number, snap = false): void { this.airyTo = far; if (snap && this.airy !== far) { this.airy = far; this.applySky(); } }
  /** Ghi mọi màu của diện mạo, hoà `turn` phần sang `after`. */
  private biome = 0;
  private applySky(): void {
    const a = this.look, z = this.after ?? a, t = this.turn, fog = this.scene.fog as THREE.Fog;
    const num = (x: number, y = x) => x + (y - x) * t, hex = (o: THREE.Color, x: number, y = x) => o.set(x).lerp(TMP.set(y), t), vec = (o: THREE.Vector3, x: readonly number[], y: readonly number[] = x) => o.fromArray(x).lerp(TMV.fromArray(y), t);
    const fa = a.fog ?? [VOID, 38, 75], fz = z.fog ?? fa;
    // `turn` tự nó đã đi êm nên đặt thẳng
    if (this.skies) this.scene.environment = this.air2.update(...this.skies, t, 0, `${this.biome}`, true);
    hex(this.scene.background as THREE.Color, fa[0], fz[0]); hex(fog.color, fa[0], fz[0]); fog.near = num(fa[1], fz[1]) + this.airy; fog.far = num(fa[2], fz[2]) + this.airy;
    const m = a.mist.map((v, i) => num(v, z.mist?.[i]));
    MIST.color.setRGB(m[0], m[1], m[2]); MIST.density = m[3]; MIST.base = m[4]; MIST.height = m[5]; MIST.even = a.fog ? 0 : 0.75; // trong hầm sương nằm dưới vực: để nó cuộn thì nền loang lổ, tranh mắt với sàn
    hex(this.hemi.color, a.sky, z.sky); hex(this.hemi.groundColor, a.ground, z.ground); hex(this.moon.color, a.moon, z.moon);
    this.sky = [num(a.hemi ?? 0.85, z.hemi), num(a.key ?? 1.35, z.key)];
    vec(GU.shade.value, a.shade, z.shade); vec(GU.tint.value, a.tint, z.tint);
    vec(U.rim.value, a.rim ?? BASE.rim, z.rim); vec(U.cap.value, a.cap ?? BASE.cap, z.cap); vec(U.unseen.value, a.unseen ?? BASE.unseen, z.unseen);
    const s = a.shaft ?? BASE.shaft, e = z.shaft ?? s;
    vec(U.ray.value, s.ray, e.ray); vec(U.pool.value, s.pool, e.pool); vec(U.spark.value, s.spark, e.spark); vec(U.dust.value, s.dust, e.dust);
    const b = a.beam ?? BASE.beam, c = z.beam ?? b; this.beam.density = num(b[0], c[0]); this.beam.glow = num(b[1], c[1]);
    U.rain.value = num(a.rain ?? 0, z.rain);
    // bóng lá dùng lớp bóng mây chung cả trang: diện mạo không khai thì về 0
    const l = a.leaves ?? BASE.leaves, k = z.leaves ?? l;
    CLOUD.w = num(l[0], k[0]); CLOUD.z = 1 / num(l[1], k[1]); CLOUD.wind = a.leaves ? [0.1, 0.066] : [0.9, 0.5];
  }
  private applyLight(): void {
    const k = 1 - this.dark * 0.72;
    this.renderer.toneMappingExposure = 1.12 - this.dark * 0.15;
    this.hemi.intensity = this.sky[0] * k; this.moon.intensity = this.sky[1] * k; this.scene.environmentIntensity = 0.3 * k;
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
    GU.lamp.value.set(LAMP.x, LAMP.z, LAMP.r, LAMP.on ? 1 : 0);
    GU.tone.value.set(this.tone[0], this.tone[1], this.tone[2], this.clock);
    this.camera.updateMatrixWorld();
    GU.unproj.value.multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse);
    GU.eyeAt.value.setFromMatrixPosition(this.camera.matrixWorld);
  }
  darkness(k: number): void { this.darkTo = Math.min(1, Math.max(0, k)); }
  get shaker() { return this.pipe.shaker; }
  get flare() { return this.pipe.flare; }
  get pixelRatio(): number { return this.pipe.pixelRatio; }
  /** người chơi bật "Giảm chuyển động": bỏ nhoè */ set calm(on: boolean) { this.pipe.calm = on; }
  settle(o?: { all?: boolean }): Promise<void> { return this.pipe.settle(o); }
  adapt(): void { this.pipe.adapt(); }
  setQuality(q: Quality): void {
    const { shadow } = PRESETS[q];
    DETAIL.grass = { low: 0, medium: 0.5, high: 1, ultra: 1 }[q]; setStone(q);
    this.moon.shadow.mapSize.set(shadow, shadow);
    this.moon.shadow.map?.dispose(); this.moon.shadow.map = null;
    this.pipe.setQuality(q); this.resize();
  }
  resize(): void { this.pipe.resize(); }
  render(dt: number, focus: THREE.Vector3, dist: number): void {
    if (this.turn !== this.turnTo) { const d = this.turnTo - this.turn; this.turn = Math.abs(d) <= dt / CLEAR_UP ? this.turnTo : this.turn + Math.sign(d) * dt / CLEAR_UP; this.applySky(); this.applyLight(); }
    if (this.airy !== this.airyTo) { const d = this.airyTo - this.airy; this.airy = Math.abs(d) < 0.05 ? this.airyTo : this.airy + d * damp(1.5, dt); this.applySky(); }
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
    // chớp rọi sáng kẽ của vùng báo làm mất sọc: sóng ép thì bẻ cong sọc. Nổ ngay cạnh vùng báo thì cả hai dịu đi, chỉ trong khung này
    const { lights, ring } = this.pipe.flare, k = ring.k;
    lights.forEach((l, i) => { this.bolt[i] = l.power; l.power *= 1 - warned(l.at.x, l.at.z); });
    ring.k *= 1 - warned(ring.at.x, ring.at.z);
    this.pipe.render(dt);
    lights.forEach((l, i) => { l.power = this.bolt[i]; }); ring.k = k;
  }
}
/** giây trời chuyển */ const CLEAR_UP = 5;
const TMP = new THREE.Color(), TMV = new THREE.Vector3();
const R = new THREE.Vector3(), Up = new THREE.Vector3();

/** Camera nhìn chéo bám nhân vật: xoay quanh trục đứng, nghiêng cố định. */
export class IsoRig implements RigApi {
  yaw = Math.PI / 4; dist = 30; yawTo = Math.PI / 4; distTo = 30;
  private pitch = 0.9;
  readonly focus = new THREE.Vector3();
  snap(p: V2): void { this.focus.set(p.x, 0.8, p.z); this.yaw = this.yawTo; this.dist = this.distTo; }
  update(cam: THREE.PerspectiveCamera, to: V2, dt: number): void {
    const k = damp(10, dt);
    this.focus.x += (to.x - this.focus.x) * k; this.focus.z += (to.z - this.focus.z) * k; this.focus.y = 0.8;
    this.yaw += (this.yawTo - this.yaw) * damp(12, dt); this.dist += (this.distTo - this.dist) * damp(9, dt);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    cam.position.set(this.focus.x + Math.sin(this.yaw) * cp * this.dist, this.focus.y + sp * this.dist, this.focus.z + Math.cos(this.yaw) * cp * this.dist);
    cam.lookAt(this.focus);
    cam.updateMatrixWorld();
  }
}
