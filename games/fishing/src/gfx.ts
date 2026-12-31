// Mặt trời + bóng đổ, chỉnh màu. Phần renderer, hậu kỳ, đo khung hình để đề nghị mức ở @hub/core.
import * as THREE from 'three';
import { skyProbe, type SkyLight } from '@hub/core/render/env.ts';
import { createPipeline, type Preset } from '@hub/core/render/pipeline.ts';
import type { Air } from '@hub/core/render/post.ts';
import { CLOUD } from '@hub/core/render/shadow.ts';
import { smooth } from '@hub/core/math.ts';
import type { Env, Gfx, Quality } from './contracts.ts';
import { HALOS } from './world/lamps.ts';
import { ATMOS, applyEnv } from './world/atmos.ts';

const PRESETS: Record<Quality, Preset & { shadow: number; every: number }> = {
  low: { dpr: 1, grow: 1, ao: 0, bloom: false, msaa: 2, shadow: 1024, every: 0.5 },
  medium: { dpr: 1, ao: 3, bloom: true, msaa: 2, shadow: 2048, every: 0.125 },
  high: { dpr: 1.25, ao: 4, bloom: true, msaa: 4, air: true, mirror: true, shadow: 2048, every: 0.125 },
};

/** phần cỏ được vẽ theo mức */
const GRASS: Record<Quality, number> = { low: 0, medium: 0.5, high: 1 };

/** phần đèn bán cầu giữ lại và cường độ ánh sáng trời, tính theo hemiPower của giờ đó */
const HEMI_K = 0.35, ENV_K = 0.18;

/** Chỉnh màu + tối góc nhẹ (tính trên sRGB). */
const GRADE = `void mainImage(const in vec4 i, const in vec2 uv, out vec4 o) {
  vec3 c = clamp(i.rgb, 0., 1.); float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, 1.12); c = (c - .5) * 1.04 + .5;
  c += vec3(.018,.004,.03) * (1. - smoothstep(0., .55, l));
  vec2 q = uv - .5; c *= 1. - .2 * smoothstep(.12, .62, dot(q, q) * 1.55);
  o = vec4(clamp(c, 0., 1.), i.a);
}`;

/** `o.restored`: vừa phục hồi sau khi mất context, shader chưa biên dịch lại. `o.save`: ghi tiến độ trước khi tải lại trang. */
export function createGfx(canvas: HTMLCanvasElement, o: { restored?(): void; save?(): void } = {}): Gfx {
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

  const air = { lamps: 0.012, extra: HALOS, sun: { light: sun, density: 0.03, far: 60, top: 8, thin: 0.1, focus: 0.6, glow: 0.05 } } satisfies Air;
  let shadowT = 0;
  const last = { calls: 0, tris: 0, scale: 1 };
  const pipe = createPipeline<Quality, (typeof PRESETS)[Quality]>({
    canvas, scene, camera, presets: PRESETS, level: 'high', cssSize: true,
    size: () => [canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight],
    ao: { color: 0x2a1f55, radius: 1.4, power: 1.9, thickness: 0.6, reach: 3, bounce: 0.35, edge: 0.5, lamps: 0.7, water: 0 },
    bloom: { intensity: 0.7, threshold: 1.05, smoothing: 0.2, radius: 0.65 },
    air,
    clarity: 0.12,
    grade: { glsl: GRADE },
    adapt: { minScale: 0.6, hold: 3, levels: ['low', 'medium', 'high'] },
    save: o.save,
    restored() { dropSky(); applyLevel(); o.restored?.(); },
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

  /** phần của game theo mức đang chạy, có thể thấp hơn mức đã chọn sau khi mất context */
  const applyLevel = () => {
    const { level, preset } = pipe; ATMOS.lowFx = level === 'low'; ATMOS.grass = GRASS[level];
    if (sun.shadow.mapSize.x !== preset.shadow) { sun.shadow.mapSize.setScalar(preset.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    if (level === 'low') dropSky();
    renderer.shadowMap.needsUpdate = true;
  };

  pipe.rebuild(); pipe.resize();
  return {
    renderer, scene, camera, resize: pipe.resize, suggest: pipe.suggest, settle: pipe.settle, guest: pipe.guest,
    get lost() { return pipe.lost; },
    get shaker() { return pipe.shaker; }, get flare() { return pipe.flare; },
    setQuality(q, picked) { pipe.setQuality(q, picked); applyLevel(); },
    render(dt) {
      if (pipe.lost) return;
      if (dt > 0) pipe.adapt();
      shadowT -= dt;
      if (shadowT <= 0) { shadowT = pipe.preset.every; renderer.shadowMap.needsUpdate = true; }
      pipe.render(dt);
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
      // vệt nắng: giữa trưa mỏng, nắng xiên bình minh, hoàng hôn đậm gấp gần ba
      const low = smooth(-2, 4, ATMOS.sunEl) * (1 - smooth(10, 45, ATMOS.sunEl));
      air.sun.density = 0.022 + 0.03 * low * (1 - ATMOS.overcast);
      // bóng mây chỉ rõ khi trời quang giữa ngày; trôi theo hướng sóng lớn, gió to thì nhanh
      CLOUD.w = lit ? 0.28 * smooth(6, 30, ATMOS.sunEl) * (1 - e.night) * (1 - ATMOS.overcast) * (1 - e.rain) * (1 - e.fog) : 0;
      CLOUD.wind[0] = 0.83 * (0.5 + 3 * e.wind); CLOUD.wind[1] = 0.56 * (0.5 + 3 * e.wind);
    },
    stats: () => last,
  };
}
