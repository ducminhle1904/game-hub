// Renderer, mặt trời có bóng khoá texel, đèn bán cầu, ánh sáng môi trường, sương, vòm trời và chỉnh màu.
import * as THREE from 'three';
import { Effect } from 'postprocessing';
import { createPipeline, type Preset as BasePreset } from '@hub/core/render/pipeline.ts';
import { skyProbe, type SkyProbe } from '@hub/core/render/env.ts';
import { clamp } from '@hub/core/math.ts';
import type { V3 } from '../../../shared/types.ts';
import type { GfxApi, Quality } from '../contracts.ts';
import { U } from './materials.ts';
import { createDome, SUN, TONES } from './sky.ts';

export { Rig } from './rig.ts';

type Preset = BasePreset & { shadow: number; ext: number };
const PRESETS: Record<Quality, Preset> = {
  low: { dpr: 1, shadow: 1024, ext: 22, ao: null, bloom: false, msaa: 0 },
  medium: { dpr: 1.25, shadow: 2048, ext: 28, ao: null, bloom: true, msaa: 2 },
  high: { dpr: 1.5, shadow: 2048, ext: 30, ao: 'Low', bloom: true, msaa: 4 },
};

class GradeEffect extends Effect {
  constructor() {
    super('HomeGrade', `void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
  vec3 c = clamp(i.rgb, 0., 1.); float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, 1.1); c = (c - .5) * 1.04 + .5;
  // bóng ngả tím, vùng sáng ngả vàng ấm
  c += vec3(.02, .006, .045) * (1. - smoothstep(0., .5, l)); c *= mix(vec3(1.), vec3(1.035, 1.0, .965), smoothstep(.35, .9, l));
  vec2 q = uv - .5; c *= 1. - .28 * smoothstep(.14, .65, dot(q, q) * 1.5);
  o = vec4(clamp(c, 0., 1.), i.a);
}`);
    this.inputColorSpace = THREE.SRGBColorSpace;
  }
}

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
  private probe: SkyProbe;
  private k = -1; private envAt = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.pipe = createPipeline({
      canvas, scene: this.scene, camera: this.camera, presets: PRESETS, level: 'high', cssSize: false,
      size: () => [window.innerWidth, window.innerHeight],
      ao: (p) => ({ color: 0x241445, aoRadius: 1.1, distanceFalloff: 1, intensity: 2.2, halfRes: p.ao === 'Low', transparencyAware: false }),
      bloom: { intensity: 0.8, luminanceThreshold: 1, luminanceSmoothing: 0.2, mipmapBlur: true, radius: 0.7 },
      grade: () => new GradeEffect(),
      adapt: { minScale: 0.6, hold: 0, levels: ['low', 'medium', 'high'] },
    });
    this.renderer = this.pipe.renderer;
    this.probe = skyProbe(this.renderer);
    this.scene.fog = this.fog;
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06; this.sun.shadow.radius = 3;
    this.scene.add(this.dome, this.sun, this.sun.target, this.hemi, this.rim, this.fill);
    this.rim.position.set(-SUN.x, 0.35, -SUN.z);
    this.night(0);
    this.setQuality('high');
  }
  night(k: number): void {
    k = clamp(k, 0, 1);
    if (k === this.k) return;
    this.k = k; U.night.value = k;
    const u = this.dome.material.uniforms, mix = (out: THREE.Color, t: THREE.Color[]) => out.copy(t[0]).lerp(t[1], k);
    mix(u.horizon.value, TONES.horizon); mix(u.mid.value, TONES.mid); mix(u.top.value, TONES.top); mix(u.sun.value, TONES.sun);
    this.fog.color.copy(u.horizon.value); this.fog.near = 34 - 10 * k; this.fog.far = 190 - 40 * k;
    mix(this.sun.color, TONES.sun); this.sun.intensity = 3.4 - 2.1 * k;
    mix(this.hemi.color, TONES.hemiSky); mix(this.hemi.groundColor, TONES.hemiGround); this.hemi.intensity = 1.4 + 0.3 * k;
    this.rim.intensity = 0.45 + 0.55 * k; this.fill.intensity = 0.7 * k;
    this.renderer.toneMappingExposure = 1.06;
    // dựng lại môi trường theo bậc: mỗi khung thì tốn
    const step = Math.round(k * 16) / 16;
    if (step !== this.envAt) {
      this.envAt = step;
      this.scene.environment = this.probe.update({
        sky: u.mid.value, horizon: u.horizon.value, ground: this.hemi.groundColor, sunColor: u.sun.value, sunDir: [SUN.x, SUN.y, SUN.z],
      });
    }
    this.scene.environmentIntensity = 0.3 + 0.3 * k;
  }
  get pixelRatio(): number { return this.pipe.pixelRatio; }
  adapt(): void { this.pipe.adapt(); }
  setQuality(q: Quality): void {
    const { shadow, ext } = PRESETS[q], c = this.sun.shadow.camera;
    this.sun.shadow.mapSize.set(shadow, shadow);
    this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 140; c.updateProjectionMatrix();
    this.pipe.setQuality(q); this.resize();
  }
  resize(): void { this.pipe.resize(); }
  render(dt: number, focus: V3): void {
    // bóng bám phía trước camera, khoá theo texel để không rung
    const { ext, shadow } = this.pipe.preset, texel = (ext * 2) / shadow;
    this.camera.getWorldDirection(F);
    this.fill.position.set(-F.x, 0.6, -F.z);
    F.y = 0; F.normalize().multiplyScalar(ext * 0.45).add(focus as THREE.Vector3);
    R.set(0, 1, 0).cross(SUN).normalize(); Up.copy(SUN).cross(R);
    const a = Math.round(F.dot(R) / texel) * texel, b = Math.round(F.dot(Up) / texel) * texel;
    this.sun.target.position.set(0, 0, 0).addScaledVector(R, a).addScaledVector(Up, b).addScaledVector(SUN, F.dot(SUN));
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 70);
    this.sun.target.updateMatrixWorld();
    this.pipe.render(dt);
  }
}
const R = new THREE.Vector3(), Up = new THREE.Vector3(), F = new THREE.Vector3();
