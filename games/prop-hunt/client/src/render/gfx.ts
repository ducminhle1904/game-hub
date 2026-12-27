// Bầu trời, mặt trời + bóng đổ, chỉnh màu và camera isometric. Phần renderer và hậu kỳ ở @hub/core.
import * as THREE from 'three';
import { Effect } from 'postprocessing';
import { createPipeline, type Preset as BasePreset } from '@hub/core/render/pipeline.ts';
import { damp } from '@hub/core/math.ts';
import { createEnvMap, type EnvMap } from '@hub/core/render/env.ts';
import type { Env } from '../../../shared/types.ts';
import type { Quality } from '../contracts.ts';

type Preset = BasePreset & { shadow: number };
/** Chia phần sáng gián tiếp giữa đèn bán cầu và ánh sáng bầu trời, sao cho độ sáng chung như trước. Cả hai tỉ lệ theo `hemi.power` để map tối vẫn tối. */
const HEMI_KEEP = 0.25, SKY_LIGHT = 0.18;
const PRESETS: Record<Quality, Preset> = {
  low: { dpr: 1, shadow: 1024, ao: null, bloom: false, tilt: false, msaa: 0 },
  medium: { dpr: 1.25, shadow: 2048, ao: 'Performance', bloom: true, tilt: false, msaa: 0 },
  high: { dpr: 1.75, shadow: 4096, ao: 'Low', bloom: true, tilt: true, msaa: 4 },
  ultra: { dpr: 2, shadow: 4096, ao: 'Medium', bloom: true, tilt: true, msaa: 4 },
};

/** Chỉnh màu + tối góc trong một bước, luôn kẹp [0,1] để các pass làm mờ phía sau không gặp giá trị âm. */
class GradeEffect extends Effect {
  constructor(sat: number, con: number) {
    super('Grade', `uniform float sat, con;
void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
  vec3 c = clamp(i.rgb, 0., 1.); float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, 1. + sat); c = (c - .5) * (1. + con) + .5;
  vec2 q = uv - .5; c *= 1. - .34 * smoothstep(.12, .62, dot(q, q) * 1.55);
  o = vec4(clamp(c, 0., 1.), i.a);
}`, { uniforms: new Map([['sat', new THREE.Uniform(sat)], ['con', new THREE.Uniform(con)]]) });
    this.inputColorSpace = THREE.SRGBColorSpace; // tương phản tính theo cảm nhận mắt, không làm bệt vùng tối
  }
}

export class Gfx {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(24, 1, 6, 170);
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  private sky: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private pipe: ReturnType<typeof createPipeline<Quality, Preset>>;
  private env: Env | null = null;
  private sky2: EnvMap | null = null;
  private sunDir = new THREE.Vector3(0.5, 1, 0.3).normalize();
  w = 1; h = 1;
  constructor(canvas: HTMLCanvasElement) {
    this.pipe = createPipeline({
      canvas, scene: this.scene, camera: this.camera, presets: PRESETS, level: 'high', cssSize: false,
      size: () => [this.w, this.h],
      ao: (p) => ({ color: 0x1b1230, aoRadius: 1.5, distanceFalloff: 1.1, intensity: 2.6, halfRes: p.ao === 'Performance' }),
      bloom: { intensity: 0.75, luminanceThreshold: 0.95, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.72 },
      grade: () => { this.gradeFx = new GradeEffect(0, 0); this.grade(); return this.gradeFx; },
      // "Cực cao" chỉ do người chơi chọn, không tự lên
      adapt: { minScale: 0.55, hold: 0, levels: ['low', 'medium', 'high'] },
      restored: () => this.skyLight(),
    });
    this.renderer = this.pipe.renderer;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.sky = new THREE.Mesh(g, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 v; void main(){ v = position.xy*.5+.5; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: 'varying vec2 v; uniform vec3 a, b; void main(){ float k = smoothstep(0., 1., v.y); vec3 c = mix(b, a, k); c *= 1. + .10*(1.-smoothstep(0., .75, distance(v, vec2(.5,.55)))); gl_FragColor = vec4(c, 1.); }',
    }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -100;
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.045; this.sun.shadow.radius = 2.5;
    this.scene.add(this.sky, this.sun, this.sun.target, this.hemi);
    this.setQuality('high');
  }
  setEnv(e: Env): void {
    this.env = e;
    this.sky.material.uniforms.a.value.set(e.skyTop); this.sky.material.uniforms.b.value.set(e.skyBottom);
    this.scene.fog = new THREE.Fog(e.fog.color, e.fog.near, e.fog.far);
    this.sun.color.set(e.sun.color); this.sun.intensity = e.sun.power; this.sunDir.set(...e.sun.dir).normalize();
    this.hemi.color.set(e.hemi.sky); this.hemi.groundColor.set(e.hemi.ground);
    this.sky2?.dispose();
    this.sky2 = createEnvMap(this.renderer, {
      sky: e.hemi.sky, horizon: new THREE.Color(e.skyBottom).lerp(new THREE.Color(e.hemi.sky), 0.8), ground: e.hemi.ground,
      sunColor: e.sun.color, sunDir: e.sun.dir,
    });
    this.skyLight();
    this.grade(); // không dựng lại composer mỗi map: dispose() của các pass không trả hết render target
  }
  /** Mức `low` bỏ ánh sáng môi trường cho nhẹ, đèn bán cầu gánh đủ phần sáng như cũ. */
  private skyLight(): void {
    const on = this.pipe.level !== 'low', power = this.env?.hemi.power ?? 1;
    this.hemi.intensity = power * (on ? HEMI_KEEP : 1);
    this.scene.environment = on ? this.sky2?.texture ?? null : null;
    this.scene.environmentIntensity = power * SKY_LIGHT;
  }
  private gradeFx: GradeEffect | null = null;
  private grade(): void {
    this.renderer.toneMappingExposure = this.env?.exposure ?? 1;
    this.gradeFx!.uniforms.get('sat')!.value = this.env?.saturation ?? 0.1; this.gradeFx!.uniforms.get('con')!.value = this.env?.contrast ?? 0.05;
  }
  get pixelRatio(): number { return this.pipe.pixelRatio; }
  private warmTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  /** Biên dịch sẵn shader cho vật sắp vào cảnh. Hậu kỳ vẽ cảnh vào render target, nên phải mồi với một cái mới ra đúng biến thể. */
  warm(o: THREE.Object3D): Promise<unknown> {
    const r = this.renderer, prev = r.getRenderTarget();
    r.setRenderTarget(this.warmTarget);
    const done = r.compileAsync(o, this.camera, this.scene);
    r.setRenderTarget(prev);
    return done;
  }
  /** Độ phân giải động. */
  adapt(): void { this.pipe.adapt(); }
  /** Mức nên chuyển sang khi để Tự động, null = giữ nguyên. */
  suggest(): Quality | null { return this.pipe.suggest(); }
  /** picked: người chơi vừa tự chọn mức này */
  setQuality(q: Quality, picked = false): void {
    const { shadow } = PRESETS[q];
    this.sun.shadow.mapSize.set(shadow, shadow);
    this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.pipe.setQuality(q, picked); this.skyLight(); this.resize();
  }
  resize(): void {
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.pipe.resize();
  }
  /** Bóng đổ bám theo tiêu điểm, khoá theo texel để không rung. */
  private followSun(f: THREE.Vector3, ext: number): void {
    const c = this.sun.shadow.camera;
    if (c.right !== ext) { c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 130; c.updateProjectionMatrix(); }
    const texel = (ext * 2) / this.pipe.preset.shadow;
    const r = new THREE.Vector3(0, 1, 0).cross(this.sunDir).normalize(), u = this.sunDir.clone().cross(r);
    const a = Math.round(f.dot(r) / texel) * texel, b = Math.round(f.dot(u) / texel) * texel, d = f.dot(this.sunDir);
    const t = this.sun.target.position.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(this.sunDir, d);
    this.sun.position.copy(t).addScaledVector(this.sunDir, 60);
    this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld();
  }
  render(dt: number, focus: THREE.Vector3, dist: number): void {
    this.followSun(focus, Math.min(46, 10 + dist * 0.6));
    this.pipe.render(dt);
  }
}

/** Camera isometric bám nhân vật: xoay tự do quanh trục đứng, nghiêng cố định. */
export class IsoRig {
  yaw = Math.PI / 4; dist = 40; pitch = 0.86;
  yawTo = Math.PI / 4; distTo = 40;
  readonly focus = new THREE.Vector3();
  private shakeT = 0; private shakeA = 0;
  shake(a: number): void { this.shakeA = Math.min(0.8, Math.max(this.shakeA * (this.shakeT > 0 ? 1 : 0), a)); this.shakeT = 0.35; }
  snap(p: THREE.Vector3): void { this.focus.copy(p); this.yaw = this.yawTo; this.dist = this.distTo; }
  update(cam: THREE.PerspectiveCamera, to: THREE.Vector3, dt: number, stiff = 10): void {
    this.focus.lerp(to, damp(stiff, dt));
    this.yaw += (this.yawTo - this.yaw) * damp(12, dt); this.dist += (this.distTo - this.dist) * damp(9, dt);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    cam.position.set(this.focus.x + Math.sin(this.yaw) * cp * this.dist, this.focus.y + sp * this.dist, this.focus.z + Math.cos(this.yaw) * cp * this.dist);
    cam.lookAt(this.focus);
    if (this.shakeT > 0) {
      this.shakeT -= dt; const a = this.shakeA * Math.max(0, this.shakeT / 0.35) * 0.35;
      cam.position.x += (Math.random() - 0.5) * a; cam.position.y += (Math.random() - 0.5) * a; cam.position.z += (Math.random() - 0.5) * a;
    }
    cam.updateMatrixWorld();
  }
}
