/// <reference path="./n8ao.d.ts" />
// Renderer + hậu kỳ (AO, bloom, tone, chỉnh màu, tilt-shift, SMAA), mức chất lượng và độ phân giải động.
// Camera, đèn, bóng đổ, công thức chỉnh màu là việc của từng game.
import * as THREE from 'three';
import { BloomEffect, Effect, EffectComposer, EffectPass, KernelSize, RenderPass, SMAAEffect, SMAAPreset, TiltShiftEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { Governor } from './governor.ts';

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
  /** `levels`: các mức được đề nghị chuyển qua lại, từ nhẹ tới nặng */
  adapt: { minScale: number; hold: number; levels: readonly Q[] };
}

export function createPipeline<Q extends string, P extends Preset>(o: PipelineOptions<Q, P>) {
  const { scene, camera } = o;
  const renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;

  let level = o.level, preset = o.presets[level], composer: EffectComposer | null = null, lastFrame = 0, work = 0;
  const gov = new Governor<Q>({ ...o.adapt, level });
  const buf = new THREE.Vector2();
  /** Chỉ đổi cỡ các bộ đệm vẽ, canvas giữ nguyên: ghi `canvas.width` bắt luồng chính chờ GPU vẽ hết hàng đợi (90-220 ms khi máy đang quá tải, đúng lúc cần đổi). Pass cuối tự phóng hình lên cỡ canvas. */
  const fitBuffers = () => {
    renderer.getDrawingBufferSize(buf).multiplyScalar(gov.scale).floor();
    const c = composer!;
    for (const t of [c.inputBuffer, c.outputBuffer, ...c.passes]) t.setSize(buf.x, buf.y);
    (c as unknown as { depthRenderTarget: THREE.WebGLRenderTarget | null }).depthRenderTarget?.setSize(buf.x, buf.y);
  };
  const fit = () => {
    const [w, h] = o.size();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.dpr)); renderer.setSize(w, h, !o.cssSize);
    fitBuffers();
  };
  const build = () => {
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
    get level() { return level; }, get preset() { return preset; }, get scale() { return gov.scale; },
    /** chậm mà hạ độ phân giải không giúp gì, chỉ còn cách hạ mức */
    get stuck() { return gov.stuck; },
    /** số điểm ảnh của bộ đệm vẽ trên một điểm CSS: dùng cho cỡ hạt, bề dày nét. `renderer.getPixelRatio()` là của canvas */
    get pixelRatio() { return renderer.getPixelRatio() * gov.scale; },
    setQuality(q: Q) { level = q; preset = o.presets[q]; gov.setLevel(q); build(); },
    /** dựng lại composer ở mức và độ phân giải đang có (mất context) */
    rebuild() { gov.restart(); build(); },
    resize() {
      const [w, h] = o.size();
      camera.aspect = w / h; camera.updateProjectionMatrix();
      fit();
    },
    /** Gọi mỗi khung trước `render`: tụt dưới ~52 fps thì giảm độ phân giải, dư sức thì tăng lại. Tự đo giờ khung hình thật, không theo `dt` đã kẹp của game. */
    adapt() {
      const now = Number(document.timeline.currentTime), ms = now - lastFrame;
      lastFrame = now;
      if (ms > 0 && gov.frame(ms, work)) fitBuffers();
    },
    /** mức nên chuyển sang theo vài giây gần nhất, null = giữ nguyên; game hỏi khoảng 2 giây một lần khi để Tự động */
    suggest: () => gov.suggest(),
    render(dt: number) { const t = performance.now(); renderer.info.reset(); composer!.render(dt); work = performance.now() - t; },
  };
}
