/// <reference path="./n8ao.d.ts" />
// Renderer + hậu kỳ (AO, bloom, tone, chỉnh màu, tilt-shift, SMAA), mức chất lượng và độ phân giải động.
// Camera, đèn, bóng đổ, công thức chỉnh màu là việc của từng game.
import * as THREE from 'three';
import { BloomEffect, Effect, EffectComposer, EffectPass, KernelSize, RenderPass, SMAAEffect, SMAAPreset, TiltShiftEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export interface Preset { dpr: number; ao: 'Performance' | 'Low' | 'Medium' | null; bloom: boolean; msaa: number; tilt?: boolean; smaa?: SMAAPreset }
export interface PipelineOptions<Q extends string, P extends Preset> {
  canvas: HTMLCanvasElement; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  presets: Record<Q, P>; level: Q;
  size(): readonly [number, number];
  /** true: CSS quyết định cỡ canvas, chỉ đổi bộ đệm; false: ghi luôn cỡ vào style của canvas */
  cssSize: boolean;
  ao(preset: P): { color: number; aoRadius: number; distanceFalloff: number; intensity: number; halfRes: boolean; transparencyAware?: boolean };
  bloom: ConstructorParameters<typeof BloomEffect>[0];
  /** gọi mỗi lần dựng composer */
  grade(): Effect;
  adapt: { minScale: number; avg: number; hold: number };
}

export function createPipeline<Q extends string, P extends Preset>(o: PipelineOptions<Q, P>) {
  const { scene, camera } = o;
  const renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;

  let level = o.level, preset = o.presets[level], composer: EffectComposer | null = null, scale = 1, { avg, hold } = o.adapt;
  const applyDpr = () => renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.dpr) * scale);
  const fit = () => {
    const [w, h] = o.size();
    if (!o.cssSize) return composer!.setSize(w, h);
    applyDpr(); renderer.setSize(w, h, false); composer!.setSize(w, h, false);
  };
  const build = () => {
    applyDpr();
    composer?.dispose();
    const [w, h] = o.size();
    composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: preset.msaa });
    composer.addPass(new RenderPass(scene, camera));
    if (preset.ao) {
      const ao = new N8AOPostPass(scene, camera, w, h);
      ao.setQualityMode(preset.ao);
      const { color, ...cfg } = o.ao(preset);
      Object.assign(ao.configuration, cfg, { gammaCorrection: false });
      ao.configuration.color.set(color);
      composer.addPass(ao);
    }
    const fx: Effect[] = [];
    if (preset.bloom) fx.push(new BloomEffect(o.bloom));
    fx.push(new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), o.grade());
    composer.addPass(new EffectPass(camera, ...fx));
    if (preset.tilt) composer.addPass(new EffectPass(camera, new TiltShiftEffect({ focusArea: 0.92, feather: 0.2, offset: 0, kernelSize: KernelSize.SMALL })));
    if (!preset.msaa) composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: preset.smaa })));
    fit();
  };

  return {
    renderer,
    get level() { return level; }, get preset() { return preset; }, get scale() { return scale; },
    setQuality(q: Q) { level = q; preset = o.presets[q]; scale = 1; build(); },
    /** dựng lại composer ở mức và độ phân giải đang có (mất context) */
    rebuild: build,
    resize() {
      const [w, h] = o.size();
      camera.aspect = w / h; camera.updateProjectionMatrix();
      fit();
    },
    /** tụt dưới ~52 fps thì giảm độ phân giải, dư sức thì tăng lại */
    adapt(dt: number) {
      if (dt > 0.09) return;
      avg += (dt * 1000 - avg) * 0.03; hold -= dt;
      if (hold > 0) return;
      const next = avg > 19.2 ? Math.max(o.adapt.minScale, scale * 0.88) : avg < 17.4 && scale < 1 ? Math.min(1, scale * 1.06) : scale;
      if (next === scale) return;
      hold = next > scale ? 6 : 1.5; scale = next; if (!o.cssSize) applyDpr(); fit();
    },
    render(dt: number) { renderer.info.reset(); composer!.render(dt); },
  };
}
