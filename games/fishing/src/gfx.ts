// Renderer, mặt trời + bóng đổ, hậu kỳ, độ phân giải động.
import * as THREE from 'three';
import { BloomEffect, Effect, EffectComposer, EffectPass, RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type { Env, Gfx, Quality } from './contracts.ts';
import { ATMOS, applyEnv } from './world/atmos.ts';

const PRESETS: Record<Quality, { dpr: number; ao: 'Low' | 'Medium' | null; bloom: boolean; msaa: number; shadow: number; every: number }> = {
  low: { dpr: 1, ao: null, bloom: false, msaa: 0, shadow: 1024, every: 0.5 },
  medium: { dpr: 1.25, ao: 'Low', bloom: true, msaa: 0, shadow: 2048, every: 0.125 },
  high: { dpr: 1.5, ao: 'Medium', bloom: true, msaa: 4, shadow: 2048, every: 0.125 },
};
const ORDER: Quality[] = ['low', 'medium', 'high'], MIN_SCALE = 0.6;

/** Chỉnh màu + tối góc nhẹ (tính trên sRGB). */
class GradeEffect extends Effect {
  constructor() {
    super('Grade', `void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
  vec3 c = clamp(i.rgb, 0., 1.); float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, 1.12); c = (c - .5) * 1.04 + .5;
  c += vec3(.018,.004,.03) * (1. - smoothstep(0., .55, l));
  vec2 q = uv - .5; c *= 1. - .2 * smoothstep(.12, .62, dot(q, q) * 1.55);
  o = vec4(clamp(c, 0., 1.), i.a);
}`);
    this.inputColorSpace = THREE.SRGBColorSpace;
  }
}

export function createGfx(canvas: HTMLCanvasElement): Gfx {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 600);
  scene.add(camera);
  scene.fog = new THREE.Fog(0xffc7a2, 70, 330);

  const sun = new THREE.DirectionalLight(0xffc48a, 2.9), hemi = new THREE.HemisphereLight(0xc2b8ff, 0x93d0b8, 1.9), lightDir = ATMOS.light.clone();
  sun.target.position.set(0, 0, -5); sun.position.copy(sun.target.position).addScaledVector(lightDir, 80);
  sun.castShadow = true;
  const sc = sun.shadow.camera; sc.left = sc.bottom = -40; sc.right = sc.top = 40; sc.near = 20; sc.far = 150;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.5;
  scene.add(sun, sun.target, hemi);

  let level: Quality = 'high', preset = PRESETS.high, lost = false, composer: EffectComposer | null = null, scale = 1, avg = 16.7, hold = 3, shadowT = 0;
  const last = { calls: 0, tris: 0, scale: 1 };
  const size = () => [canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight] as const;

  const applySize = () => {
    const [w, h] = size();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.dpr) * scale);
    renderer.setSize(w, h, false);
    composer!.setSize(w, h, false);
  };
  const build = () => {
    composer?.dispose();
    const [w, h] = size();
    composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: preset.msaa });
    composer.addPass(new RenderPass(scene, camera));
    if (preset.ao) {
      const ao = new N8AOPostPass(scene, camera, w, h);
      ao.setQualityMode(preset.ao);
      // không bật chế độ trong suốt: nó vẽ lại cảnh thêm một lượt
      Object.assign(ao.configuration, { aoRadius: 1.4, distanceFalloff: 1, intensity: 2.2, halfRes: true, gammaCorrection: false, transparencyAware: false });
      ao.configuration.color.set(0x2a1f55);
      composer.addPass(ao);
    }
    const fx: Effect[] = [];
    if (preset.bloom) fx.push(new BloomEffect({ intensity: 0.7, luminanceThreshold: 1.05, luminanceSmoothing: 0.2, mipmapBlur: true, radius: 0.65, levels: 5 }));
    fx.push(new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), new GradeEffect());
    composer.addPass(new EffectPass(camera, ...fx));
    if (!preset.msaa) composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: level === 'low' ? SMAAPreset.LOW : SMAAPreset.MEDIUM })));
    applySize();
  };
  const resize = () => {
    const [w, h] = size();
    camera.aspect = w / h; camera.updateProjectionMatrix();
    applySize();
  };
  /** tụt dưới ~52 fps thì giảm độ phân giải, dư sức thì tăng lại */
  const adapt = (dt: number) => {
    if (dt <= 0 || dt > 0.09) return;
    avg += (dt * 1000 - avg) * 0.03; hold -= dt;
    if (hold > 0) return;
    const next = avg > 19.2 ? Math.max(MIN_SCALE, scale * 0.88) : avg < 17.4 && scale < 1 ? Math.min(1, scale * 1.06) : scale;
    if (next === scale) return;
    hold = next > scale ? 6 : 1.5; scale = next; applySize();
  };

  // ── đo khung hình thật để đề nghị mức chất lượng ──
  const frames = new Float32Array(300), cpu = new Float32Array(300);
  let fi = 0, filled = 0, prev = 0, warm = 90, calm = 0;
  /** mức đã từng không kham nổi: không đề nghị quay lại, khỏi dao động */
  let ceiling = 2;
  const restart = () => { fi = filled = 0; warm = 90; calm = 0; };
  const sample = (now: number, cost: number) => {
    const ms = now - prev; prev = now;
    // tab ẩn, đổi đảo, khựng một nhịp: bỏ và chờ ổn định lại
    if (document.hidden || ms > 150) { warm = Math.max(warm, 45); return; }
    if (warm > 0) { warm--; return; }
    frames[fi] = ms; cpu[fi] = cost; fi = (fi + 1) % frames.length; filled = Math.min(frames.length, filled + 1);
  };
  const suggest = (): Quality | null => {
    if (filled < 200) return null;
    let sum = 0, work = 0, slow = 0;
    for (let i = 0; i < filled; i++) { sum += frames[i]; work += cpu[i]; if (frames[i] > 18.5) slow++; }
    const avg = sum / filled, at = ORDER.indexOf(level);
    if (avg > 20 && scale <= MIN_SCALE + 0.01 && at > 0) { ceiling = at - 1; restart(); return ORDER[at - 1]; }
    // lên mức: đủ độ phân giải, hầu như không khung trễ và CPU còn nhiều chỗ, liên tục vài lần đo
    const spare = scale === 1 && slow < filled * 0.02 && work / filled < 5 && at < ceiling;
    calm = spare ? calm + 1 : 0;
    if (calm < 8) return null;
    restart(); return ORDER[at + 1];
  };

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; build(); renderer.shadowMap.needsUpdate = true; restart(); });

  build(); resize();
  return {
    renderer, scene, camera, resize, suggest,
    setQuality(q) {
      level = q; preset = PRESETS[q]; scale = 1; ATMOS.lowFx = q === 'low';
      if (sun.shadow.mapSize.x !== preset.shadow) { sun.shadow.mapSize.setScalar(preset.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      build(); renderer.shadowMap.needsUpdate = true; restart();
    },
    render(dt) {
      if (lost) return;
      adapt(dt);
      const t0 = performance.now();
      shadowT -= dt;
      if (shadowT <= 0) { shadowT = preset.every; renderer.shadowMap.needsUpdate = true; }
      renderer.info.reset();
      composer!.render(dt);
      sample(t0, performance.now() - t0);
      last.calls = renderer.info.render.calls; last.tris = renderer.info.render.triangles; last.scale = scale;
    },
    setEnv(e: Env) {
      applyEnv(e);
      // chỉ xoay đèn khi lệch đủ nhiều: bóng đổ không rung theo từng khung
      if (lightDir.angleTo(ATMOS.light) > 0.001) {
        const jump = lightDir.angleTo(ATMOS.light) > 0.05;
        lightDir.copy(ATMOS.light); sun.position.copy(sun.target.position).addScaledVector(lightDir, 80);
        if (jump) renderer.shadowMap.needsUpdate = true;
      }
      sun.color.copy(ATMOS.sunColor); sun.intensity = ATMOS.sunPower;
      hemi.color.copy(ATMOS.hemiSky); hemi.groundColor.copy(ATMOS.hemiGround); hemi.intensity = ATMOS.hemiPower + ATMOS.burstK * 1.6;
      if (ATMOS.burstK > 0) hemi.color.lerp(ATMOS.burst, ATMOS.burstK * 0.7);
      (scene.fog as THREE.Fog).color.copy(ATMOS.fogColor);
    },
    stats: () => last,
  };
}
