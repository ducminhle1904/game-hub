// Mặt trời + bóng đổ, chỉnh màu, đo khung hình để đề nghị mức. Phần renderer và hậu kỳ ở @hub/core.
import * as THREE from 'three';
import { Effect, SMAAPreset } from 'postprocessing';
import { skyProbe, type SkyLight } from '@hub/core/render/env.ts';
import { createPipeline, type Preset } from '@hub/core/render/pipeline.ts';
import type { Env, Gfx, Quality } from './contracts.ts';
import { ATMOS, applyEnv } from './world/atmos.ts';

const PRESETS: Record<Quality, Preset & { shadow: number; every: number }> = {
  low: { dpr: 1, ao: null, bloom: false, msaa: 0, smaa: SMAAPreset.LOW, shadow: 1024, every: 0.5 },
  medium: { dpr: 1.25, ao: 'Low', bloom: true, msaa: 0, smaa: SMAAPreset.MEDIUM, shadow: 2048, every: 0.125 },
  high: { dpr: 1.5, ao: 'Medium', bloom: true, msaa: 4, shadow: 2048, every: 0.125 },
};
const ORDER: Quality[] = ['low', 'medium', 'high'], MIN_SCALE = 0.6;

/** phần đèn bán cầu giữ lại và cường độ ánh sáng trời, tính theo hemiPower của giờ đó */
const HEMI_K = 0.35, ENV_K = 0.18;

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

  let lost = false, shadowT = 0;
  const last = { calls: 0, tris: 0, scale: 1 };
  const pipe = createPipeline<Quality, (typeof PRESETS)[Quality]>({
    canvas, scene, camera, presets: PRESETS, level: 'high', cssSize: true,
    size: () => [canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight],
    // không bật chế độ trong suốt: nó vẽ lại cảnh thêm một lượt
    ao: () => ({ color: 0x2a1f55, aoRadius: 1.4, distanceFalloff: 1, intensity: 2.2, halfRes: true, transparencyAware: false }),
    bloom: { intensity: 0.7, luminanceThreshold: 1.05, luminanceSmoothing: 0.2, mipmapBlur: true, radius: 0.65, levels: 5 },
    grade: () => new GradeEffect(),
    adapt: { minScale: MIN_SCALE, avg: 16.7, hold: 3 },
  });
  const renderer = pipe.renderer;
  renderer.shadowMap.autoUpdate = false;

  // ── ánh sáng trời: PMREM chỉ dựng lại khi màu trời hay hướng nắng đổi đủ nhiều ──
  let probe = skyProbe(renderer), skyAt = 0, skyOn = false;
  const horizon = new THREE.Color(), glow = new THREE.Color(), sunDir: [number, number, number] = [0, 1, 0];
  const light: SkyLight = { sky: ATMOS.hemiSky, horizon, ground: ATMOS.hemiGround, sunColor: glow, sunDir };
  const skyNow = new Float32Array(15), skyBuilt = new Float32Array(15);
  const dropSky = () => { probe.dispose(); probe = skyProbe(renderer); skyOn = false; scene.environment = null; };
  const updateSky = () => {
    horizon.copy(ATMOS.hemiSky).lerp(ATMOS.horizon, 0.4);
    glow.copy(ATMOS.sunColor).multiplyScalar(0.6 * Math.min(1, ATMOS.sunPower / 2.9));
    ATMOS.light.toArray(sunDir);
    ATMOS.hemiSky.toArray(skyNow, 0); ATMOS.hemiGround.toArray(skyNow, 3); horizon.toArray(skyNow, 6); glow.toArray(skyNow, 9); ATMOS.light.toArray(skyNow, 12);
    let d = 0;
    for (let i = 0; i < 15; i++) d += Math.abs(skyNow[i] - skyBuilt[i]);
    const now = performance.now();
    // đổi nhỏ: bỏ qua; đổi vừa: giãn ít nhất 1 giây; nhảy giờ hay đổi đảo: dựng ngay
    if (skyOn && (d < 0.2 || (d < 1 && now - skyAt < 1000))) return;
    skyBuilt.set(skyNow); skyAt = now; skyOn = true;
    scene.environment = probe.update(light);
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
    const avg = sum / filled, at = ORDER.indexOf(pipe.level);
    if (avg > 20 && pipe.scale <= MIN_SCALE + 0.01 && at > 0) { ceiling = at - 1; restart(); return ORDER[at - 1]; }
    // lên mức: đủ độ phân giải, hầu như không khung trễ và CPU còn nhiều chỗ, liên tục vài lần đo
    const spare = pipe.scale === 1 && slow < filled * 0.02 && work / filled < 5 && at < ceiling;
    calm = spare ? calm + 1 : 0;
    if (calm < 8) return null;
    restart(); return ORDER[at + 1];
  };

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; dropSky(); pipe.rebuild(); renderer.shadowMap.needsUpdate = true; restart(); });

  pipe.rebuild(); pipe.resize();
  return {
    renderer, scene, camera, resize: pipe.resize, suggest,
    setQuality(q) {
      const preset = PRESETS[q]; ATMOS.lowFx = q === 'low';
      if (sun.shadow.mapSize.x !== preset.shadow) { sun.shadow.mapSize.setScalar(preset.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      if (q === 'low') dropSky();
      pipe.setQuality(q); renderer.shadowMap.needsUpdate = true; restart();
    },
    render(dt) {
      if (lost) return;
      if (dt > 0) pipe.adapt(dt);
      const t0 = performance.now();
      shadowT -= dt;
      if (shadowT <= 0) { shadowT = pipe.preset.every; renderer.shadowMap.needsUpdate = true; }
      pipe.render(dt);
      sample(t0, performance.now() - t0);
      last.calls = renderer.info.render.calls; last.tris = renderer.info.render.triangles; last.scale = pipe.scale;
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
      hemi.color.copy(ATMOS.hemiSky); hemi.groundColor.copy(ATMOS.hemiGround); // mức thấp không có ánh sáng trời: đèn bán cầu gánh hết như cũ
      const lit = pipe.level !== 'low';
      if (lit && (e.flash === 0 || !skyOn)) updateSky();
      scene.environmentIntensity = ATMOS.hemiPower * ENV_K;
      hemi.intensity = ATMOS.hemiPower * (lit ? HEMI_K : 1) + ATMOS.burstK * 1.6;
      if (ATMOS.burstK > 0) hemi.color.lerp(ATMOS.burst, ATMOS.burstK * 0.7);
      (scene.fog as THREE.Fog).color.copy(ATMOS.fogColor);
    },
    stats: () => last,
  };
}
