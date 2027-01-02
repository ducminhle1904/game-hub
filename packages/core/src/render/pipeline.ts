// Renderer, mức chất lượng, độ phân giải động, mất context. Hậu kỳ ở post.ts.
// Camera, đèn, bóng đổ, công thức chỉnh màu là việc của từng game.
import * as THREE from 'three';
import { showLost } from '../ui/lost.ts';
import { rebuildEnvMaps, warmSky } from './env.ts';
import { Governor } from './governor.ts';
import { Flare } from './flare.ts';
import { contextAlive, pickPower } from './ios.ts';
import { Ceiling, LossWatch, lossDetail, type LossCause } from './loss.ts';
import { FarSun, type FarSunOptions } from './cascade.ts';
import { Post, type Air, type Ao, type Bloom, type Eye, type Grade } from './post.ts';
import { alphaProbe } from './probe.ts';
import { Shaker } from './shake.ts';
import { CLOUD, patchSun } from './shadow.ts';
import { Stream } from './stream.ts';
import { plan, probeGpu, type Backend } from './webgpu.ts';
import type { GpuPart, GpuPipe } from './webgpu-pipeline.ts';

export interface Preset {
  /** mật độ vẽ cảnh, không quá mật độ màn hình */ dpr: number; /** canvas lớn hơn bộ đệm vẽ nhiều nhất chừng này lần, bước cuối phóng nét lên. Mặc định 1,6; 1 = bỏ bước đó, để trình duyệt phóng */ grow?: number;
  /** số mẫu khử răng cưa */ msaa: number; /** che khuất và ánh sáng dội: số bước dò mỗi phía, 0 = tắt */ ao: number; bloom: boolean; tilt?: boolean;
  /** quầng đèn, vệt nắng khai ở `air` */ air?: boolean; /** mặt bóng của `mirror.ts` có phản chiếu */ mirror?: boolean;
  /** gộp các khung liên tiếp: hết răng cưa và lấm tấm, nét hơn cỡ bộ đệm vẽ. Đã có nó thì `msaa` để 0 tới 2. */ taa?: boolean;
  /** nhoè chuyển động, cần `taa`: màn trập mở bao nhiêu giây */ shutter?: number;
  /** cạnh bản đồ bóng của đuốc (`ao.maps`), điểm ảnh; không khai là mức này không có */ maps?: number;
  /** cạnh bản đồ bóng nắng tầng xa (`farSun`), điểm ảnh; không khai là mức này chỉ có tầng gần */ far?: number;
  /** mắt quen dần với sáng tối (`eye`) */ eye?: boolean;
  /** cỡ bóng đổ lớn nhất của mức này: sau sự cố core tự hạ đèn trong cảnh xuống cỡ này */ shadow?: number;
}
export interface PipelineOptions<Q extends string, P extends Preset> {
  canvas: HTMLCanvasElement; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  presets: Record<Q, P>; level: Q;
  size(): readonly [number, number];
  /** true: CSS quyết định cỡ canvas, chỉ đổi bộ đệm; false: ghi luôn cỡ vào style của canvas */
  cssSize: boolean;
  ao: Ao;
  bloom: Bloom;
  /** quầng đèn và vệt nắng; mức nào bật thì khai `air: true` ở preset */ air?: Air;
  /** bóng nắng hai tầng cho bản đồ rộng (`cascade.ts`); mức nào có thì khai `far` ở preset */ farSun?: FarSunOptions;
  /** tự chỉnh độ phơi sáng khi đi giữa chỗ nắng và chỗ tối; mức nào bật thì khai `eye: true` ở preset */ eye?: Eye;
  /** game uốn cong mặt đất lúc vẽ: mỗi điểm hạ xuống `bend` nhân bình phương quãng ngang tới camera. Khai ra để bóng đèn, vệt nắng, gộp khung tính đúng chỗ */ bend?: number;
  /** độ nổi khối, 0..0,3 */ clarity?: number;
  grade: Grade;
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
  if (!patchSun(THREE.ShaderChunk, !!o.farSun)) console.warn('three đã đổi mã tính nắng, không vá được: mất bóng mềm và bóng mây');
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
  // bật tiện ích là một lần chờ GPU: bật lúc nó còn rảnh, để tới giữa trận three mới xin thì mất cả trăm mili giây
  renderer.extensions.has('WEBGL_multi_draw');
  const remember = () => { try { sessionStorage.setItem(lossKey(), JSON.stringify({ cap: top.cap, times })); } catch { /* chế độ riêng tư */ } };
  /** Hỏi thẳng context: sự kiện tới trễ hơn lúc mất thật, mà dựng shader hay composer trong khoảng đó là ném lỗi, đủ làm chết vòng lặp của game. */
  const down = () => watch.stuck || watch.lost || gl.isContextLost();
  const compile = renderer.compile;
  renderer.compile = (...a) => (down() ? new Set() : compile.apply(renderer, a));

  const farSun = o.farSun ? new FarSun(renderer, scene, o.farSun) : null, stream = new Stream(renderer, scene, camera), shaker = new Shaker(), flare = new Flare();
  let suggested: Q | null = null, drawn = false, /** số lượt `settle` đang chờ */ settling = 0;
  let preset = o.presets[level], post: Post | null = null, lastFrame = 0, work = 0;
  /** hậu kỳ của mức vừa chọn, đang chuẩn bị shader: bộ cũ vẽ tiếp tới lúc nó xong nên đổi mức không khựng, không chớp */ let next: Post | null = null;
  const gov = new Governor<Q>({ ...o.adapt, level });
  const buf = new THREE.Vector2();
  /** Chỉ đổi cỡ các bộ đệm vẽ, canvas giữ nguyên: ghi `canvas.width` bắt luồng chính chờ GPU vẽ hết hàng đợi (90-220 ms khi máy đang quá tải, đúng lúc cần đổi). Pass cuối tự phóng hình lên cỡ canvas. */
  const fitBuffers = () => {
    const k = Math.min(window.devicePixelRatio, preset.dpr);
    renderer.getDrawingBufferSize(buf).multiplyScalar(Math.min(1, k / renderer.getPixelRatio()) * gov.scale).floor();
    post?.size(buf.x, buf.y);
  };
  const fit = () => {
    const [w, h] = o.size();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.dpr * (preset.grow ?? 1.6), 2)); renderer.setSize(w, h, !o.cssSize);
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
    next?.dispose(); next = null; farSun?.resize(preset.far ?? 0);
    const fresh = new Post(renderer, scene, camera, {
      msaa: preset.msaa, ao: preset.ao ? { ...o.ao, steps: preset.ao, mapSize: preset.maps ?? 0 } : null, bloom: preset.bloom ? o.bloom : null, air: preset.air && o.air ? o.air : null,
      eye: preset.eye && o.eye ? o.eye : null, clarity: preset.bloom ? o.clarity ?? 0 : 0, tilt: preset.tilt === true, mirror: preset.mirror === true, grade: o.grade, bend: o.bend ?? 0, taa: preset.taa === true, shutter: preset.taa ? preset.shutter ?? 0 : 0,
    });
    if (post?.ready) { next = fresh; next.size(16, 16); return; }
    post?.dispose(); post = fresh; fit();
    if (!drawn) early();
  };
  /** Hậu kỳ không cần chờ cảnh: làm ngay lúc trang còn đang tải model. */
  const early = () => { if (drawn || down() || !post || post.ready) return; post.warm(stream); requestAnimationFrame(early); };
  warmSky(renderer);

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
    post?.dispose(); post = null; stream.reset(); rebuildEnvMaps(renderer, scene); fitShadows(true); build();
    o.restored?.();
  }, { signal: off.signal });

  const api = {
    /** đang vẽ bằng gì, xem `openPipeline` */ backend: 'webgl2' as const, renderer,
    /** rung, giật, bật góc nhìn; thường gọi qua `juice.ts` */ shaker, /** ánh chớp, sóng ép; thường gọi qua `juice.ts` */ flare,
    /** người chơi không muốn hình nhoè khi chuyển động */ calm: false,
    get level() { return level; }, get preset() { return preset; }, get scale() { return gov.scale; },
    /** chậm mà hạ độ phân giải không giúp gì, chỉ còn cách hạ mức */
    get stuck() { return gov.stuck; },
    /** số điểm ảnh của bộ đệm vẽ trên một điểm CSS: dùng cho cỡ hạt, bề dày nét. `renderer.getPixelRatio()` là của canvas */
    get pixelRatio() { return Math.min(window.devicePixelRatio, preset.dpr) * gov.scale; },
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
      // đang dựng shader thì khung chậm không phải vì máy yếu
      if (ms > 0 && !stream.busy && gov.frame(ms, work)) fitBuffers();
    },
    /** mức nên chuyển sang theo vài giây gần nhất, null = giữ nguyên; game hỏi khoảng 2 giây một lần khi để Tự động */
    suggest() { const q = gov.suggest(); return (suggested = q !== null && top.over(q) ? null : q); },
    render(dt: number) {
      CLOUD.x = (CLOUD.x + dt * CLOUD.wind[0]) % 4096; CLOUD.y = (CLOUD.y + dt * CLOUD.wind[1]) % 4096;
      if (down() || settling || (!stream.busy && sawBlank())) return;
      drawn = true;
      const t = performance.now(); renderer.info.reset();
      if (next && next.prime(stream, false) === 0) { post!.dispose(); post = next; next = null; fit(); }
      const moved = shaker.push(camera), done = post!.render(stream, flare, dt, api.calm);
      if (moved) shaker.pop(camera);
      shaker.step(dt); flare.step(dt); work = performance.now() - t;
      if (done && !probe.busy && !stream.busy && !document.hidden && seconds() >= lookAt) probe.ask();
    },
    /** số vật đáng lẽ thấy mà khung vừa rồi chưa có shader để vẽ, thêm một khi mức vừa chọn chưa thay vào xong */ get pending() { return stream.pending + (next ? 1 : 0); },
    /**
     * Chờ cảnh đang có đủ shader rồi vẽ một khung; trong lúc chờ `render` không làm gì, canvas giữ hình cũ, luồng chính vẫn rảnh.
     * Gọi dưới màn tải. Không gọi thì cũng không đứng hình, chỉ là vật hiện dần lên.
     * `all`: chờ cả vật đang ẩn, ngoài tầm nhìn và `guest`, để vào trận không còn gì phải nạp; không khai thì chúng được mồi dần lúc rảnh.
     */
    settle({ all = false, progress }: { all?: boolean; progress?(k: number): void } = {}): Promise<void> {
      const end = performance.now() + 20000;
      let most = 1; settling++;
      return new Promise((done) => {
        const step = () => {
          stream.note();
          const left = down() || !post || performance.now() > end ? 0 : (next ?? post).prime(stream, all) + (all ? stream.primeSides() : 0);
          most = Math.max(most, left); progress?.(1 - left / most);
          if (!left) { settling--; api.render(0); stream.drop(); done(); return; }
          // tab đang ẩn thì không có khung hình nào: vẫn phải xong, kẻo cả phòng chờ máy này
          const id = requestAnimationFrame(() => { clearTimeout(late); step(); }), late = setTimeout(() => { cancelAnimationFrame(id); step(); }, 100);
        };
        step();
      });
    },
    /** Mồi trước đồ chưa có trong cảnh, xem `Stream.guests`: đưa thẳng nhóm vật, hoặc hàm bày ra và trả hàm dọn. Xong thì promise trả về hoàn thành. */
    guest(o: THREE.Object3D | (() => (() => void) | null)): Promise<void> {
      const put = typeof o === 'function' ? o : () => { scene.add(o); return () => { o.removeFromParent(); }; };
      return new Promise((done) => { stream.guests.push({ put, done }); });
    },
    /** đang không vẽ được */ get lost() { return down(); },
    /** Trang tự bỏ cảnh: gọi trước `forceContextLoss()` để không bị coi là sự cố. */
    dispose() { off.abort(); clearInterval(timer); hide?.(); next?.dispose(); farSun?.dispose(); stream.dispose(); },
  };
  // công cụ quay phim, chụp ảnh không biết trang nào giữ pipeline ở đâu: tìm qua canvas để chờ `settle`
  return Object.assign(o.canvas, { pipe: api }).pipe;
}
export type Pipe<Q extends string, P extends Preset> = ReturnType<typeof createPipeline<Q, P>>;

/**
 * Như `createPipeline`, nhưng vẽ bằng WebGPU khi máy có và cảnh hợp; không thì trả đúng `createPipeline` trên canvas chưa ai đụng tới.
 * Bày xong vật liệu của cảnh rồi mới gọi: cảnh còn vật liệu GLSL (`ShaderMaterial`, `gloss`, `vivid`, cỏ) là dùng WebGL2. `gpu`: phần viết bằng TSL, không có cũng dùng WebGL2.
 * `chosen` báo đã chọn gì, và vì sao không phải WebGPU.
 */
export async function openPipeline<Q extends string, P extends Preset>(o: PipelineOptions<Q, P> & { backend?: Backend; gpu?: GpuPart; chosen?(backend: 'webgpu' | 'webgl2', why: string | null): void }): Promise<Pipe<Q, P> | GpuPipe<Q, P>> {
  let why = plan(o.backend ?? 'auto', !!o.gpu, o.scene, o.gpu?.glsl);
  if (why === null) {
    const got = await probeGpu();
    if (got.ok) {
      try {
        const { createGpuPipeline } = await import('./webgpu-pipeline.ts');
        const pipe = await createGpuPipeline(o, o.gpu!, got.device, (reason) => {
          if (o.failed) o.failed(); else showLost(`WebGPU: ${reason}`, () => { o.save?.(); location.reload(); });
        });
        o.chosen?.('webgpu', null);
        return pipe;
      } catch (e) {
        got.device.destroy(); why = `không dựng được WebGPU: ${(e as Error).message}`;
        // canvas đã nhận context WebGPU thì không quay lại WebGL2 được: thay bằng canvas mới y hệt ở đúng chỗ đó (`pipe.renderer.domElement`). Hỏi bằng đúng thuộc tính three sẽ xin, vì hỏi là tạo luôn
        if (!o.canvas.getContext('webgl2', { alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false })) { const fresh = o.canvas.cloneNode() as HTMLCanvasElement; o.canvas.replaceWith(fresh); o = { ...o, canvas: fresh }; }
      }
    } else why = got.why;
  }
  o.chosen?.('webgl2', why);
  return createPipeline(o);
}
