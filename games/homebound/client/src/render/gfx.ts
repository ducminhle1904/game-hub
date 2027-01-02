// Renderer, nắng theo giờ có bóng khoá texel, đèn bán cầu, ánh sáng môi trường, sương, vòm trời, chớp và chỉnh màu.
import * as THREE from 'three';
import { createPipeline, type Preset as BasePreset } from '@hub/core/render/pipeline.ts';
import { CLOUD } from '@hub/core/render/shadow.ts';
import { SkyBlend, skyProbe, type SkyLight } from '@hub/core/render/env.ts';
import { damp } from '@hub/core/math.ts';
import type { V3 } from '../../../shared/types.ts';
import type { GfxApi, Quality, Sky } from '../contracts.ts';
import { BEND } from '../../../shared/config.ts';
import { SEE } from './bend.ts';
import { FINE, U } from './materials.ts';
import { createDome, newTone, toneAt, SKY, SUN } from './sky.ts';

export { Rig } from './rig.ts';

/** `ext`: nửa bề rộng bản đồ bóng quanh người chơi (m), `soft`: bề rộng vùng nửa tối. Mức có `far` thì đồi xa nhận bóng từ tầng xa */
type Preset = BasePreset & { shadow: number; ext: number; soft: number };
const PRESETS: Record<Quality, Preset> = {
  low: { dpr: 1, grow: 1, shadow: 1024, ext: 22, soft: 3, ao: 0, bloom: false, msaa: 2 },
  medium: { dpr: 1, shadow: 2048, ext: 28, soft: 3, ao: 0, bloom: true, msaa: 2 },
  // gộp khung dựng lại chi tiết từ nhiều khung: vẽ ở mật độ 1 rồi phóng lên
  high: { dpr: 1, grow: 1.9, shadow: 2048, ext: 18, soft: 6, far: 2048, ao: 4, bloom: true, air: true, mirror: true, eye: true, msaa: 0, taa: true, maps: 768 },
};
/** bóng chỉ đổi hướng khi nắng lệch quá chừng này (rad), rồi trượt êm tới đó */
const STEP = 0.035;

const GRADE = `uniform float shade;
void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
  vec3 c = clamp(i.rgb, 0., 1.); float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, 1.1); c = (c - .5) * 1.04 + .5;
  // bóng ngả tím (nhiều lúc chiều tối), vùng sáng ngả vàng ấm
  c += vec3(.02, .006, .045) * shade * (1. - smoothstep(0., .5, l)); c *= mix(vec3(1.), vec3(1.035, 1.0, .965), smoothstep(.35, .9, l));
  vec2 q = uv - .5; c *= 1. - .28 * smoothstep(.14, .65, dot(q, q) * 1.5);
  o = vec4(clamp(c, 0., 1.), i.a);
}`;

export class Gfx implements GfxApi {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.1, 400);
  private sun = new THREE.DirectionalLight(0xffffff, 3);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x445544, 1);
  private fog = new THREE.Fog(0, 30, 190);
  /** đèn viền phía ngược nắng, và đèn đỡ từ phía camera để đêm còn đọc ra màu áo */
  private rim = new THREE.DirectionalLight(0xbfa8ff, 0.5);
  private fill = new THREE.DirectionalLight(0xffe8d6, 0);
  private dome = createDome();
  private pipe: ReturnType<typeof createPipeline<Quality, Preset>>;
  /** ánh sáng môi trường ngoài trời và trong tàu, chuyển êm khi qua cửa */ private air2: SkyBlend; private out: SkyLight | null = null; private room: SkyLight | null = null; private envs = [0.25, 0.25];
  private tone = newTone();
  private beams = { light: this.sun, density: 0.03, far: 60, top: 8, thin: 0.1, focus: 0.6, glow: 0.05 };
  private shade = new THREE.Uniform(1);
  private envAt = ''; private rooms = 0;
  private want = new THREE.Vector3(0, 1, 0);
  private aim = SUN.clone();
  private last = 0; private inside = false;

  constructor(canvas: HTMLCanvasElement) {
    this.pipe = createPipeline({
      canvas, scene: this.scene, camera: this.camera, presets: PRESETS, level: 'high', cssSize: false,
      size: () => [window.innerWidth, window.innerHeight],
      ao: { color: 0x241445, radius: 1.1, power: 1.9, thickness: 0.12, reach: 3, bounce: 0.35, edge: 0.5, lamps: 0.7, maps: { count: 2, height: 2.4, flame: 0.3 } },
      bloom: { intensity: 0.8, threshold: 1, smoothing: 0.2, radius: 0.7 },
      air: { lamps: 0.012, sun: this.beams },
      clarity: 0.12, bend: BEND, farSun: { light: this.sun, ext: 80, every: 6 },
      // trong tàu tối, ngoài đồi nắng: bước qua cửa thì mắt quen dần. Đêm vẫn phải ra đêm nên chặn hẹp
      eye: { key: 0.42, amount: 0.25, min: 0.88, max: 1.12, brighten: 1.4, darken: 0.6 },
      grade: { glsl: GRADE, uniforms: { shade: this.shade } },
      adapt: { minScale: 0.6, hold: 0, levels: ['low', 'medium', 'high'] },
      restored: () => this.air2.reset(),
    });
    this.renderer = this.pipe.renderer;
    this.renderer.toneMappingExposure = 1.06;
    this.air2 = new SkyBlend(skyProbe(this.renderer), 0.5);
    this.scene.fog = this.fog;
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.dome, this.sun, this.sun.target, this.hemi, this.rim, this.fill);
    this.sky({ clock: 0.56, night: 0, storm: 0, inside: false });
    this.setQuality('high');
  }
  sky(s: Sky): void {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - this.last);
    this.last = now; this.inside = s.inside;
    const t = toneAt(s.clock, s.storm, this.tone);
    U.night.value = s.night; U.storm.value = s.storm;
    SKY.horizon.value.copy(t.horizon); SKY.mid.value.copy(t.mid); SKY.top.value.copy(t.top); SKY.sun.value.copy(t.sun); SKY.day.value = t.day;
    // chớp thưa: mỗi 7 giây một lượt, khoảng nửa số lượt có chớp, nháy hai nhịp
    const slot = Math.floor(now / 7), u = now - slot * 7 - ((slot * 7919) % 50) / 10;
    SKY.flash.value = s.storm > 0.6 && (slot * 31) % 5 < 3 && u > 0 && u < 0.5 ? s.storm * Math.max(Math.exp(-u * 18), u > 0.18 ? Math.exp(-(u - 0.18) * 12) : 0) : 0;
    const inside = s.inside;
    this.dome.visible = !inside;
    this.fog.color.copy(t.horizon); this.fog.near = inside ? 1e6 : t.near; this.fog.far = inside ? 2e6 : t.far;
    this.sun.color.copy(t.sun); this.sun.intensity = inside ? 0 : t.sunI;
    this.hemi.color.copy(t.hemiSky); this.hemi.groundColor.copy(t.hemiGround); this.hemi.intensity = inside ? 0.6 : t.hemiI + SKY.flash.value * 3;
    this.rim.intensity = inside ? 0 : t.rimI; this.fill.intensity = inside ? 0 : t.fillI;
    this.shade.value = t.shade;
    // bóng mây trôi trên đồi: chỉ ban ngày trời quang, ngoài trời
    const clear = (1 - s.night) * (1 - s.storm);
    CLOUD.w = inside ? 0 : 0.3 * clear;
    // vệt nắng rõ khi nắng xiên (sáng sớm, chiều tà)
    const low = THREE.MathUtils.clamp((1 - t.el) / 0.5, 0, 1) * clear;
    this.beams.density = 0.03 + 0.05 * low; this.beams.glow = 0.05 + 0.05 * low;
    this.want.set(Math.sin(t.az) * Math.cos(t.el), Math.sin(t.el), Math.cos(t.az) * Math.cos(t.el));
    if (this.aim.angleTo(this.want) > STEP) this.aim.copy(this.want);
    // lần đầu hoặc nhảy giờ thì đặt thẳng, không thì trượt êm
    SUN.lerp(this.aim, SUN.angleTo(this.aim) > 0.3 ? 1 : damp(3, dt)).normalize();
    this.rim.position.set(-SUN.x, 0.35, -SUN.z);
    // dựng lại môi trường theo bậc: mỗi khung thì tốn
    const key = `${Math.round(s.clock * 48)}|${Math.round(s.storm * 6)}|${inside}`;
    if (key !== this.envAt) {
      this.envAt = key; this.rooms++;
      const now: SkyLight = { sky: t.mid.clone(), horizon: t.horizon.clone(), ground: t.hemiGround.clone(), sunColor: t.sun.clone(), sunDir: [SUN.x, SUN.y, SUN.z] };
      if (inside) this.room = now; else this.out = now;
    }
    this.envs[inside ? 1 : 0] = inside ? 0.25 : t.envI;
    this.scene.environment = this.air2.update(this.out ?? this.room!, this.room ?? this.out!, inside ? 1 : 0, dt, `${this.rooms}`);
    this.scene.environmentIntensity = this.envs[0] + (this.envs[1] - this.envs[0]) * this.air2.k;
  }
  get shaker() { return this.pipe.shaker; }
  get flare() { return this.pipe.flare; }
  get pixelRatio(): number { return this.pipe.pixelRatio; }
  settle(o?: { all?: boolean; progress?(k: number): void }): Promise<void> { return this.pipe.settle(o); }
  guest(put: () => (() => void) | null): void { void this.pipe.guest(put); }
  adapt(): void { this.pipe.adapt(); }
  setQuality(q: Quality): void {
    const { shadow, ext, soft } = PRESETS[q], c = this.sun.shadow.camera;
    this.sun.shadow.mapSize.set(shadow, shadow);
    this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.sun.shadow.radius = soft;
    c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 140; c.updateProjectionMatrix();
    this.pipe.setQuality(q); this.resize();
  }
  resize(): void { this.pipe.resize(); }
  render(dt: number, focus: V3): void {
    // bóng bám phía trước camera, khoá theo texel để không rung
    const { ext, shadow } = this.pipe.preset, texel = (ext * 2) / shadow;
    this.camera.getWorldDirection(F);
    this.fill.position.set(-F.x, 0.6, -F.z);
    F.y = 0; F.normalize().multiplyScalar(this.inside ? 0 : ext * 0.45).add(focus as THREE.Vector3);
    R.set(0, 1, 0).cross(SUN).normalize(); Up.copy(SUN).cross(R);
    const a = Math.round(F.dot(R) / texel) * texel, b = Math.round(F.dot(Up) / texel) * texel;
    this.sun.target.position.set(0, 0, 0).addScaledVector(R, a).addScaledVector(Up, b).addScaledVector(SUN, F.dot(SUN));
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 70);
    this.sun.target.updateMatrixWorld();
    FINE.value = this.pipe.preset.mirror ? 1 : 0;
    this.pipe.render(dt);
    SEE.value.w = 0; // khung sau Rig không chạy (menu, phim) thì không tan gì
  }
}
const R = new THREE.Vector3(), Up = new THREE.Vector3(), F = new THREE.Vector3();
