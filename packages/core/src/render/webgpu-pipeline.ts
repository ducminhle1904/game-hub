// Bản WebGPU của `createPipeline`: cùng tên hàm, cùng cách gọi, vẽ bằng `WebGPURenderer` và hậu kỳ viết bằng TSL. Chỉ `openPipeline` nạp file này, khi máy và cảnh đều hợp (`webgpu.ts`).
// Có: che khuất, bloom, quầng đèn, sương, vệt nắng, mặt soi, gộp khung, nén sáng, ánh chớp, sóng ép, rung, độ phân giải động, mất thiết bị. Chưa có: ánh dội, bóng chạm, bóng thật của đuốc, nhoè chuyển động, phơi sáng tự chỉnh, bóng nắng hai tầng: khai thì bị bỏ qua, không lỗi.
// Vật liệu GLSL của game chạy được nhờ `webgpu-material.ts`.
import * as THREE from 'three/webgpu';
import { Fn, float, getViewPosition, length, max, min, mix, mrt, normalize, output, pass, perspectiveDepthToViewZ, renderOutput, rtt, velocity, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { ao } from 'three/examples/jsm/tsl/display/GTAONode.js';
import { denoise } from 'three/examples/jsm/tsl/display/DenoiseNode.js';
import { taau } from 'three/examples/jsm/tsl/display/TAAUNode.js';
import { fxaa } from 'three/examples/jsm/tsl/display/FXAANode.js';
import { BURSTS, Flare } from './flare.ts';
import { Governor } from './governor.ts';
import type { PipelineOptions, Preset } from './pipeline.ts';
import { Shaker } from './shake.ts';
import { CLOUD } from './shadow.ts';
import type { GpuDevice } from './webgpu.ts';
import { GpuGrass } from './webgpu-grass.ts';
import { drawn, glsl, plotPoints, teach } from './webgpu-material.ts';
import { GpuParticles } from './webgpu-particles.ts';
import { GpuAir, GpuBloom, GpuMirror, glUv } from './webgpu-post.ts';
import type { GrassOptions } from './grass.ts';

/** Phần riêng của WebGPU mà trang phải khai. */
export interface GpuPart { /** shader hỏng lúc đã chạy (bộ dịch không hiểu, GPU từ chối): vật đó mất hình. Canvas lúc này không đổi sang WebGL2 được nữa, nên trang nhớ lại rồi tải lại bằng WebGL2. Gọi một lần */ broken?(why: string): void; /** cảnh có vật liệu GLSL: cho chạy qua bộ dịch thay vì lui về WebGL2. Trang phải tự soi đủ cảnh của mình trước khi bật */ glsl?: boolean; /** chỉnh màu viết bằng TSL, nhận màu sRGB. Không khai thì dịch `grade` GLSL của trang */ grade?(color: THREE.Node<'vec4'>): THREE.Node<'vec4'> }

export async function createGpuPipeline<Q extends string, P extends Preset>(o: PipelineOptions<Q, P>, part: GpuPart, device: GpuDevice, lost: (why: string) => void) {
  const { scene, camera } = o, renderer = new THREE.WebGPURenderer({ canvas: o.canvas, antialias: false, device: device as never });
  let told = false, off = false;
  const bad = (why: string) => { if (told || off) return; told = true; console.error(`WebGPU: ${why}`); part.broken?.(why); };
  // three chỉ ghi lỗi dựng shader ra console: nghe ngay ở thiết bị
  const scope = device as unknown as { popErrorScope(): Promise<{ message: string } | null> }, pop = scope.popErrorScope.bind(device); scope.popErrorScope = async () => { const e = await pop(); if (e) bad(e.message); return e; };
  teach(renderer, bad); await renderer.init();
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping;
  const shaker = new Shaker(), flare = new Flare(), pools: GpuParticles[] = [], lawns: GpuGrass[] = [], gov = new Governor<Q>({ ...o.adapt, level: o.level });
  let level = o.level, preset = o.presets[level], down = false, lastFrame = 0, work = 0, settling = 0, stop: (() => void) | null = null, post: THREE.RenderPipeline, air: GpuAir | null = null, mirror: GpuMirror | null = null, scenePass: ReturnType<typeof pass>, sizes: ((k: number) => void)[] = [];
  /** ảnh ra lớn hơn khung vẽ bao nhiêu khi gộp khung: cùng nghĩa với `grow` ở WebGL2 */
  const wide = () => (preset.taa ? Math.max(1, preset.grow ?? 1) : 1);
  renderer.onDeviceLost = (i: { message?: string; reason?: string | null }) => { if (off || down) return; down = true; lost(i.message || i.reason || 'mất thiết bị WebGPU'); };

  // ánh chớp: ba đèn giả trong không gian camera, như `flash` của `FINAL`
  const at = Array.from({ length: BURSTS }, () => uniform(new THREE.Vector4())), tint = at.map(() => uniform(new THREE.Color(0))), wave = uniform(new THREE.Vector4()), aspect = uniform(1), v = new THREE.Vector3(), unproject = uniform(camera.projectionMatrixInverse);
  const build = () => {
    stop?.();
    // bóng khuất đọc độ sâu nên cảnh phải vẽ một mẫu; cạnh răng cưa để FXAA lo
    const ring = Fn(() => { const d = uv().sub(wave.xy).mul(vec2(aspect, 1)), l = length(d), k = max(float(1).sub(l.sub(wave.z).abs().div(wave.z.mul(0.4).add(0.01))), 0); return uv().sub(d.div(max(l, 1e-4)).div(vec2(aspect, 1)).mul(k).mul(k).mul(wave.w)); });
    const taa = !!preset.taa, view = pass(scene, camera, { samples: preset.ao || taa || preset.air || preset.mirror ? 0 : preset.msaa }), depth = view.getTextureNode('depth'), base = view.getTextureNode('output'), made: { dispose(): void }[] = [view];
    scenePass = view; sizes = [(k) => view.setResolutionScale(k)]; drawn(depth.value);
    let color: THREE.Node<'vec4'> = taa ? base : base.sample(ring());
    if (taa) view.setMRT(mrt({ output, velocity }));
    const wantsPast = !!(preset.mirror || preset.air || preset.bloom), half = wantsPast ? rtt(base, null, null, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }) : null;
    const far = wantsPast ? rtt(perspectiveDepthToViewZ(depth.sample(uv()).r, uniform(camera.near), uniform(camera.far)).negate(), null, null, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }) : null;
    if (half && far) { sizes.push((k) => { half.setResolutionScale(k / 2); far.setResolutionScale(k / 2); }); drawn(half.value); drawn(far.value); made.push(half, far); }
    if (preset.ao) {
      const k = ao(depth, null as never, camera); k.radius.value = o.ao.radius; k.thickness.value = o.ao.thickness; k.samples.value = preset.ao * 4; made.push(k);
      const open = (denoise(k.getTextureNode(), depth, null as never, camera) as unknown as THREE.Node<'vec4'>).r.pow(o.ao.power), shade = new THREE.Color(o.ao.color);
      color = vec4(color.rgb.mul(mix(vec3(shade.r, shade.g, shade.b), vec3(1), open)), 1);
    }
    air = null;
    if (preset.air && o.air && half && far) { air = new GpuAir(o.air, scene, camera, far as never, half as never); made.push(air); const a = vec4(air.node as never); color = vec4(color.rgb.mul(a.a).add(a.rgb), 1); }
    // không ai đọc thì three không vẽ: mặt soi cần hai ảnh này ở khung sau
    else if (half && far) color = color.add(half.sample(uv()).add(far.sample(uv())).mul(0));
    if (taa) { const sharp = rtt(color, null, null, { type: THREE.HalfFloatType, depthBuffer: false }), t = taau(sharp as never, depth, view.getTextureNode('velocity'), camera); sizes.push((k) => sharp.setResolutionScale(k)); made.push(sharp, t); color = (t.getTextureNode() as unknown as typeof base).sample(ring()); }
    const lit = Fn(() => {
      const P = getViewPosition(uv(), depth.sample(uv()).r, unproject), N = normalize(P.dFdx().cross(P.dFdy())), c = color.rgb.toVar(), sum = vec3(0).toVar();
      at.forEach((B, i) => { const d = B.xyz.sub(P), q = d.dot(d), k = max(float(1).sub(q.div(max(B.w.mul(B.w), 1e-4))), 0); sum.addAssign(tint[i].mul(k).mul(k).mul(max(N.dot(d).div(max(q.sqrt(), 1e-3)), 0).mul(0.7).add(0.3)).div(q.add(B.w.mul(B.w).mul(0.015)).add(1e-3).pow(0.7))); });
      const top = max(c.r, c.g, c.b); sum.mulAssign(min(c, 1).mul(0.3).add(mix(vec3(0.6), c.div(max(top, 1e-3)), 0.5).mul(0.05)));
      return vec4(c.add(sum.div(max(sum.r, sum.g, sum.b).div(1.2).add(1))), 1);
    })();
    let out: THREE.Node<'vec4'> = lit, glow: THREE.Texture | null = null;
    if (preset.bloom && half) { const b = new GpuBloom(o.bloom, half as never), g = vec4(b.node as never).rgb.mul(o.bloom.intensity); made.push(b); sizes.push((k) => b.size(k)); glow = b.glow; out = vec4(lit.rgb.add(g).sub(min(lit.rgb.mul(g), 1)), 1); }
    mirror = null; if (preset.mirror && half && far) { mirror = new GpuMirror(far as never, half.value, glow); made.push(mirror); }
    out = part.grade ? part.grade(renderOutput(out)) : (glsl({ pars: `uniform highp sampler2D tDepth;\n${o.grade.glsl}`, body: 'mainImage(inC, uv, outC);', out: ['outC', 'vec4'], uniforms: o.grade.uniforms, given: { tDepth: depth as never }, take: { inC: { type: 'vec4', node: renderOutput(out) as never }, uv: { type: 'vec2', node: glUv() } } }) as unknown as THREE.Node<'vec4'>);
    if (preset.ao && !taa) out = fxaa(out) as unknown as THREE.Node<'vec4'>;
    post = new THREE.RenderPipeline(renderer, out); post.outputColorTransform = false;
    stop = () => { post.dispose(); for (const m of made) m.dispose(); };
  };
  const fit = () => { const [w, h] = o.size(); const inner = Math.min(window.devicePixelRatio, preset.dpr) * gov.scale, outer = preset.taa ? Math.max(inner, Math.min(window.devicePixelRatio, preset.dpr * wide())) : inner; renderer.setPixelRatio(outer); renderer.setSize(w, h, !o.cssSize); for (const f of sizes) f(inner / outer); aspect.value = w / h; };
  const react = () => {
    flare.lights.forEach((l, i) => { const p = Flare.power(l); v.copy(l.at).applyMatrix4(camera.matrixWorldInverse); at[i].value.set(v.x, v.y, v.z, l.r); tint[i].value.copy(l.color).multiplyScalar(p); });
    const { ring } = flare, t = ring.t / ring.sec; wave.value.w = 0;
    if (!flare.waving) return;
    const r = ring.r * (0.25 + 0.75 * (1 - (1 - t) ** 2.5)); v.copy(ring.at).applyMatrix4(camera.matrixWorldInverse); const z = -v.z;
    if (z > camera.near) { v.applyMatrix4(camera.projectionMatrix); wave.value.set(v.x / 2 + 0.5, 0.5 - v.y / 2, (r * camera.projectionMatrix.elements[5]) / (2 * z), ring.k * (1 - t) ** 1.5); }
  };
  build(); fit();

  const api = {
    /** đang vẽ bằng gì */ backend: 'webgpu' as const, renderer, shaker, flare, calm: false,
    get level() { return level; }, get preset() { return preset; }, get scale() { return gov.scale; }, get stuck() { return gov.stuck; },
    get pixelRatio() { return renderer.getPixelRatio(); },
    setQuality(q: Q, _picked = false) { level = q; preset = o.presets[q]; gov.setLevel(q); build(); fit(); },
    rebuild() { gov.restart(); build(); fit(); },
    resize() { const [w, h] = o.size(); camera.aspect = w / h; camera.updateProjectionMatrix(); fit(); },
    adapt() { const now = Number(document.timeline.currentTime), ms = now - lastFrame; lastFrame = now; if (!down && ms > 0 && gov.frame(ms, work)) fit(); },
    suggest() { return gov.suggest(); },
    render(dt: number) {
      CLOUD.x = (CLOUD.x + dt * CLOUD.wind[0]) % 4096; CLOUD.y = (CLOUD.y + dt * CLOUD.wind[1]) % 4096;
      if (down || off || settling) return;
      const t = performance.now();
      for (const p of pools) p.update(dt);
      const moved = shaker.push(camera); camera.updateMatrixWorld(); for (const g of lawns) g.update(dt, camera); plotPoints(scene); react(); air?.update(); mirror?.before(camera, true, !!preset.taa); post.render(); mirror?.after(renderer, camera);
      if (moved) shaker.pop(camera);
      shaker.step(dt); flare.step(dt); work = performance.now() - t;
    },
    get pending() { return settling; },
    /** Dịch sẵn mọi shader của cảnh, cả vật đang ẩn khi `all`, rồi vẽ một khung. */
    async settle({ all = false, progress }: { all?: boolean; progress?(k: number): void } = {}): Promise<void> {
      const hidden: THREE.Object3D[] = [];
      if (all) scene.traverse((m) => { if (!m.visible) { hidden.push(m); m.visible = true; } });
      settling++;
      try { plotPoints(scene); const wait = scenePass.compileAsync(renderer) as unknown as Promise<void>; for (const m of hidden) m.visible = false; await wait; } finally { settling--; }
      progress?.(1); api.render(0);
    },
    /** Dịch sẵn đồ chưa có trong cảnh. */
    async guest(g: THREE.Object3D | (() => (() => void) | null)): Promise<void> {
      if (typeof g !== 'function') { await renderer.compileAsync(g, camera, scene); return; }
      const undo = g(); if (!undo) return;
      const wait = renderer.compileAsync(scene, camera); undo(); await wait;
    },
    /** Bể hạt tính bằng compute shader; `render` tự cho bay. */
    particles(n?: number, additive?: boolean): GpuParticles { const p = new GpuParticles(renderer, n, additive); pools.push(p); scene.add(p.mesh); return p; },
    /** Cỏ tính gió và cắt khung bằng compute shader; `render` tự cho lay. */
    grass(g: GrassOptions): GpuGrass { const a = new GpuGrass(renderer, g); lawns.push(a); scene.add(a.mesh); return a; },
    get lost() { return down; },
    dispose() { off = true; for (const p of [...pools, ...lawns]) p.dispose(); stop?.(); renderer.dispose(); },
  };
  return Object.assign(o.canvas, { pipe: api }).pipe;
}
export type GpuPipe<Q extends string, P extends Preset> = Awaited<ReturnType<typeof createGpuPipeline<Q, P>>>;
