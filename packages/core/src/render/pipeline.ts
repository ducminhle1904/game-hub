/// <reference path="./n8ao.d.ts" />
// Renderer + hậu kỳ (AO, bloom, tone, chỉnh màu, tilt-shift, SMAA), mức chất lượng và độ phân giải động.
// Camera, đèn, bóng đổ, công thức chỉnh màu là việc của từng game.
import * as THREE from 'three';
import { BloomEffect, Effect, EffectComposer, EffectPass, KernelSize, RenderPass, SMAAEffect, SMAAPreset, TiltShiftEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { showLost } from '../ui/lost.ts';
import { rebuildEnvMaps } from './env.ts';
import { Governor } from './governor.ts';
import { contextAlive, fixAo, pickPower } from './ios.ts';
import { Ceiling, LossWatch, lossDetail, type LossCause } from './loss.ts';
import { alphaProbe } from './probe.ts';

export interface Preset { dpr: number; ao: 'Performance' | 'Low' | 'Medium' | null; bloom: boolean; msaa: number; tilt?: boolean; smaa?: SMAAPreset; /** cỡ bóng đổ lớn nhất của mức này: sau sự cố core tự hạ đèn trong cảnh xuống cỡ này */ shadow?: number }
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
  /** Vừa phục hồi sau khi mất context, có thể ở mức thấp hơn: dựng lại thứ riêng của game (render target tự vẽ, ánh sáng theo mức). Hậu kỳ, bóng đổ, `createEnvMap` core đã lo. */
  restored?(): void;
  /** ghi tiến độ, ngay trước khi tải lại trang từ lời báo */
  save?(): void;
  /** không phục hồi được: có hàm này thì gọi nó thay cho lời báo */
  failed?(): void;
}
/** sự cố của trang này trong tab, theo tên game trên địa chỉ */
const lossKey = () => `${location.pathname.split('/')[1] || 'hub'}.gfx-loss`;
const readLoss = (): { cap?: unknown; times?: unknown } => { try { return JSON.parse(sessionStorage.getItem(lossKey()) ?? '{}') ?? {}; } catch { return {}; } };

export function createPipeline<Q extends string, P extends Preset>(o: PipelineOptions<Q, P>) {
  const { scene, camera } = o;
  const past = readLoss(), { levels } = o.adapt, watch = new LossWatch(), off = new AbortController();
  // mức ngoài danh sách tự chuyển là mức nặng hơn, chỉ do người chơi chọn
  const top = new Ceiling<Q>([...levels, ...(Object.keys(o.presets) as Q[]).filter((q) => !levels.includes(q))], past.cap);
  let times = typeof past.times === 'number' ? past.times : 0;
  let gpu = '', hiddenAt: number | null = null, cause: LossCause = { kind: 'silent' };
  const power = pickPower(navigator.userAgent, contextAlive);
  const seconds = () => performance.now() / 1000;
  const detail = (lostAt: number) => lossDetail({ level, lostAt, hiddenAt, cause, times, gpu, power, ua: navigator.userAgent, screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}` });
  const reload = () => { o.save?.(); location.reload(); };
  /** `asked`: mức game xin, `level`: mức đang chạy sau khi áp trần */
  let asked = o.level, level = top.fit(asked);
  let renderer: THREE.WebGLRenderer, status = '';
  o.canvas.addEventListener('webglcontextcreationerror', (e) => { status ||= (e as WebGLContextEvent).statusMessage; }, { signal: off.signal });
  try { renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, stencil: false, depth: false, powerPreference: power }); } catch (e) {
    // trình duyệt từ chối, hay gặp khi tải lại sau sự cố. Trang có `failed` tự lo khi hàm này ném lỗi
    const why = (e as Error).message.replace('THREE.WebGLRenderer: ', '');
    // three chỉ nói câu này khi getContext trả null; khác thì context đã có, xin lại là nhận đúng nó
    const context = why.startsWith('Error creating WebGL context') ? 'none' : o.canvas.getContext('webgl2')?.isContextLost() ? 'lost' : 'alive';
    // đợi một nhịp: có trình duyệt gửi lý do sau khi getContext đã trả về
    if (!o.failed) setTimeout(() => { cause = { kind: 'create', context, reason: status || why }; showLost(detail(seconds()), () => location.reload(), true); });
    throw e;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = seconds(); }, { signal: off.signal });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;

  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const remember = () => { try { sessionStorage.setItem(lossKey(), JSON.stringify({ cap: top.cap, times })); } catch { /* chế độ riêng tư */ } };
  /** Hỏi thẳng context: sự kiện tới trễ hơn lúc mất thật, mà dựng shader hay composer trong khoảng đó là ném lỗi, đủ làm chết vòng lặp của game. */
  const down = () => watch.stuck || watch.lost || gl.isContextLost();
  const compile = renderer.compile;
  renderer.compile = (...a) => (down() ? new Set() : compile.apply(renderer, a));

  let suggested: Q | null = null, drawn = false;
  let preset = o.presets[level], composer: EffectComposer | null = null, lastFrame = 0, work = 0;
  const gov = new Governor<Q>({ ...o.adapt, level });
  const buf = new THREE.Vector2();
  /** Chỉ đổi cỡ các bộ đệm vẽ, canvas giữ nguyên: ghi `canvas.width` bắt luồng chính chờ GPU vẽ hết hàng đợi (90-220 ms khi máy đang quá tải, đúng lúc cần đổi). Pass cuối tự phóng hình lên cỡ canvas. */
  const fitBuffers = () => {
    renderer.getDrawingBufferSize(buf).multiplyScalar(gov.scale).floor();
    const c = composer;
    if (!c) return;
    for (const t of [c.inputBuffer, c.outputBuffer, ...c.passes]) t.setSize(buf.x, buf.y);
    (c as unknown as { depthRenderTarget: THREE.WebGLRenderTarget | null }).depthRenderTarget?.setSize(buf.x, buf.y);
  };
  const fit = () => {
    const [w, h] = o.size();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.dpr)); renderer.setSize(w, h, !o.cssSize);
    fitBuffers();
  };
  /** Game đặt cỡ bóng theo mức nó xin, trần thì chỉ core biết. `all`: mất context, mọi bản đồ bóng đều phải vẽ lại. */
  const fitShadows = (all: boolean) => scene.traverse((l) => {
    const s = (l as THREE.DirectionalLight).isLight ? (l as THREE.DirectionalLight).shadow : undefined;
    if (!s) return;
    const big = preset.shadow !== undefined && s.mapSize.x > preset.shadow;
    if (big) s.mapSize.setScalar(preset.shadow!);
    if (big || all) { s.map?.dispose(); s.map = null; renderer.shadowMap.needsUpdate = true; }
  });
  const build = () => {
    if (down()) return; // có lại context thì dựng
    composer?.dispose();
    const [w, h] = o.size();
    composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: preset.msaa });
    composer.addPass(new RenderPass(scene, camera));
    if (preset.ao) {
      const ao = new N8AOPostPass(scene, camera, w, h);
      fixAo(ao);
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

  // ── mất context. three nghe trước (gắn trong hàm tạo): nó xin trình duyệt trả lại, và lúc được trả thì dựng lại phần của nó trước phần này ──
  let lostAt = 0, timer = 0, hide: (() => void) | null = null, told = false;
  const report = () => {
    if (told || !watch.failed) return;
    told = true;
    if (o.failed) { o.failed(); return; }
    hide = showLost(detail(lostAt), reload);
  };
  const TICK = 0.25;
  const failing = () => {
    times++; top.lower(level); remember(); // ghi ngay: iOS có thể tự tải lại trang
    report();
  };
  o.canvas.addEventListener('webglcontextlost', (e) => {
    const now = seconds(), fresh = watch.lose(now, document.hidden);
    if (fresh) lostAt = now;
    cause = e.isTrusted ? { kind: 'event', late: now - lostAt } : { kind: 'silent' };
    if (fresh) { probe.reset(); failing(); }
  }, { signal: off.signal });
  timer = window.setInterval(() => {
    // iOS có thể thu hồi mà không báo: tự phát sự kiện để three và phần trên đi đúng một đường
    if (!watch.lost && gl.isContextLost()) o.canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    if (watch.lost) { watch.tick(TICK, document.hidden); report(); }
  }, TICK * 1000);
  // ── còn context mà canvas trống: khung bình thường luôn đục hoàn toàn, nên alpha 0 nghĩa là không vẽ được gì ──
  const probe = alphaProbe(renderer);
  let lookAt = 0;
  const sawBlank = () => {
    const alpha = probe.take();
    if (alpha === null) return false;
    if (!watch.drew(alpha)) { lookAt = seconds() + watch.lookIn; return false; }
    lostAt = seconds(); cause = { kind: 'blank', error: gl.getError() }; failing();
    return true;
  };
  o.canvas.addEventListener('webglcontextrestored', () => {
    watch.restore();
    if (watch.stuck) return;
    hide?.(); hide = null; told = false;
    level = top.fit(asked); preset = o.presets[level]; gov.setLevel(level);
    rebuildEnvMaps(renderer, scene); fitShadows(true); build();
    o.restored?.();
  }, { signal: off.signal });

  return {
    renderer,
    get level() { return level; }, get preset() { return preset; }, get scale() { return gov.scale; },
    /** chậm mà hạ độ phân giải không giúp gì, chỉ còn cách hạ mức */
    get stuck() { return gov.stuck; },
    /** số điểm ảnh của bộ đệm vẽ trên một điểm CSS: dùng cho cỡ hạt, bề dày nét. `renderer.getPixelRatio()` là của canvas */
    get pixelRatio() { return renderer.getPixelRatio() * gov.scale; },
    /**
     * Mức game muốn chạy. Sau sự cố thì `level` có thể thấp hơn, tới khi người chơi tự chọn mức: core hiểu là vậy khi đang chơi mà mức xin đổi khác,
     * không phải do `suggest`. `picked`: chắc chắn là người chơi chọn, dùng khi chọn đúng mức đang xin.
     */
    setQuality(q: Q, picked = false) {
      if (top.cap !== null && (picked || (drawn && q !== asked && q !== suggested))) { top.cap = null; remember(); }
      asked = q; suggested = null; level = top.fit(q); preset = o.presets[level]; gov.setLevel(level);
      fitShadows(false); build();
    },
    /** dựng lại composer ở mức và độ phân giải đang có */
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
      if (down()) return;
      if (ms > 0 && gov.frame(ms, work)) fitBuffers();
    },
    /** mức nên chuyển sang theo vài giây gần nhất, null = giữ nguyên; game hỏi khoảng 2 giây một lần khi để Tự động */
    suggest() { const q = gov.suggest(); return (suggested = q !== null && top.over(q) ? null : q); },
    render(dt: number) {
      if (down() || sawBlank()) return;
      drawn = true;
      const t = performance.now(); renderer.info.reset(); composer!.render(dt); work = performance.now() - t;
      if (!probe.busy && !document.hidden && seconds() >= lookAt) probe.ask();
    },
    /** đang không vẽ được */ get lost() { return down(); },
    /** Trang tự bỏ cảnh: gọi trước `forceContextLoss()` để không bị coi là sự cố. */
    dispose() { off.abort(); clearInterval(timer); hide?.(); },
  };
}
