// Renderer, bầu trời, mặt trời + bóng đổ, hậu kỳ và camera isometric.
import * as THREE from 'three';
import { BloomEffect, Effect, EffectComposer, EffectPass, KernelSize, RenderPass, SMAAEffect, TiltShiftEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type { Env } from '../../../shared/types.ts';
import type { Quality } from '../contracts.ts';

interface Preset { dpr: number; shadow: number; ao: 'Performance' | 'Low' | 'Medium' | null; bloom: boolean; tilt: boolean; msaa: number }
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
  private composer!: EffectComposer;
  private preset: Preset = PRESETS.high;
  private env: Env | null = null;
  private sunDir = new THREE.Vector3(0.5, 1, 0.3).normalize();
  w = 1; h = 1;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.info.autoReset = false;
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
    this.hemi.color.set(e.hemi.sky); this.hemi.groundColor.set(e.hemi.ground); this.hemi.intensity = e.hemi.power;
    this.grade(); // không dựng lại composer mỗi map: dispose() của các pass không trả hết render target
  }
  private gradeFx: GradeEffect | null = null;
  private grade(): void {
    this.renderer.toneMappingExposure = this.env?.exposure ?? 1;
    this.gradeFx!.uniforms.get('sat')!.value = this.env?.saturation ?? 0.1; this.gradeFx!.uniforms.get('con')!.value = this.env?.contrast ?? 0.05;
  }
  /** Độ phân giải động: tụt dưới ~52fps thì giảm dần, dư sức thì tăng lại. */
  private scale = 1; private avg = 16; private hold = 0;
  adapt(dt: number): void {
    if (dt > 0.09) return;
    this.avg += (dt * 1000 - this.avg) * 0.03; this.hold -= dt;
    if (this.hold > 0) return;
    const next = this.avg > 19.2 ? Math.max(0.55, this.scale * 0.88) : this.avg < 17.4 && this.scale < 1 ? Math.min(1, this.scale * 1.06) : this.scale;
    if (next === this.scale) return;
    this.hold = next > this.scale ? 6 : 1.5; this.scale = next; this.applyDpr();
  }
  private applyDpr(): void { this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.preset.dpr) * this.scale); this.composer.setSize(this.w, this.h); }
  setQuality(q: Quality): void {
    this.preset = PRESETS[q]; this.scale = 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.preset.dpr));
    this.sun.shadow.mapSize.set(this.preset.shadow, this.preset.shadow);
    this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.buildComposer(); this.resize();
  }
  private buildComposer(): void {
    this.composer?.dispose();
    const p = this.preset;
    const c = (this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType, multisampling: p.msaa }));
    c.addPass(new RenderPass(this.scene, this.camera));
    if (p.ao) {
      const ao = new N8AOPostPass(this.scene, this.camera, this.w, this.h);
      ao.setQualityMode(p.ao);
      Object.assign(ao.configuration, { aoRadius: 1.5, distanceFalloff: 1.1, intensity: 2.6, halfRes: p.ao === 'Performance', gammaCorrection: false });
      ao.configuration.color.set(0x1b1230);
      c.addPass(ao);
    }
    const fx = [];
    if (p.bloom) fx.push(new BloomEffect({ intensity: 0.75, luminanceThreshold: 0.95, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.72 }));
    fx.push(new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }));
    fx.push((this.gradeFx = new GradeEffect(0, 0))); this.grade();
    c.addPass(new EffectPass(this.camera, ...fx));
    if (p.tilt) c.addPass(new EffectPass(this.camera, new TiltShiftEffect({ focusArea: 0.92, feather: 0.2, offset: 0, kernelSize: KernelSize.SMALL })));
    if (!p.msaa) c.addPass(new EffectPass(this.camera, new SMAAEffect()));
    c.setSize(this.w, this.h);
  }
  resize(): void {
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix();
    this.composer.setSize(this.w, this.h);
  }
  /** Bóng đổ bám theo tiêu điểm, khoá theo texel để không rung. */
  private followSun(f: THREE.Vector3, ext: number): void {
    const c = this.sun.shadow.camera;
    if (c.right !== ext) { c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 130; c.updateProjectionMatrix(); }
    const texel = (ext * 2) / this.preset.shadow;
    const r = new THREE.Vector3(0, 1, 0).cross(this.sunDir).normalize(), u = this.sunDir.clone().cross(r);
    const a = Math.round(f.dot(r) / texel) * texel, b = Math.round(f.dot(u) / texel) * texel, d = f.dot(this.sunDir);
    const t = this.sun.target.position.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(this.sunDir, d);
    this.sun.position.copy(t).addScaledVector(this.sunDir, 60);
    this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld();
  }
  render(dt: number, focus: THREE.Vector3, dist: number): void {
    this.followSun(focus, Math.min(46, 10 + dist * 0.6));
    this.renderer.info.reset();
    this.composer.render(dt);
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
    this.focus.lerp(to, 1 - Math.exp(-dt * stiff));
    this.yaw += (this.yawTo - this.yaw) * (1 - Math.exp(-dt * 12)); this.dist += (this.distTo - this.dist) * (1 - Math.exp(-dt * 9));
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
