// Chọn WebGPU hay WebGL2. Thuần (trừ lúc hỏi máy) và không nạp `three/webgpu`: trang chạy WebGL2 không phải tải thêm byte nào.
// Quyết định xong TRƯỚC khi đụng tới canvas: canvas đã xin một kiểu context thì không xin kiểu kia được nữa, mà như vậy thì hết đường lui.
import type * as THREE from 'three';

/** `auto`: WebGPU khi máy có và cảnh hợp, không thì WebGL2. `webgpu` cũng lui về WebGL2 khi không chạy được. */
export type Backend = 'auto' | 'webgpu' | 'webgl2';
/** phần của WebGPU mà file này dùng tới */
export interface GpuAdapter { readonly limits: { readonly maxStorageBuffersPerShaderStage: number; readonly maxComputeInvocationsPerWorkgroup: number }; readonly features: Iterable<string>; readonly info?: { readonly isFallbackAdapter?: boolean }; readonly isFallbackAdapter?: boolean; requestDevice(o?: { requiredFeatures?: string[] }): Promise<GpuDevice> }
export interface GpuDevice { destroy(): void }
export interface Gpu { requestAdapter(o?: { powerPreference?: 'high-performance' | 'low-power' }): Promise<GpuAdapter | null> }
export type Probe = { ok: true; device: GpuDevice } | { ok: false; why: string };

/** compute của bể hạt đọc ghi chừng này bộ đệm trong một lượt */ export const BUFFERS = 7;
/** máy không trả lời trong chừng này thì coi như không có: thà chạy WebGL2 còn hơn treo màn tải */ const WAIT = 2500;

/** Hỏi máy có WebGPU dùng được không, và lấy luôn thiết bị: có adapter mà không tạo được thiết bị là chuyện có thật. Không bao giờ ném lỗi. */
export async function probeGpu(gpu: Gpu | undefined = (globalThis.navigator as { gpu?: Gpu } | undefined)?.gpu, wait = WAIT): Promise<Probe> {
  if (!gpu) return { ok: false, why: 'trình duyệt không có WebGPU' };
  let late = false, timer: ReturnType<typeof setTimeout> | undefined;
  const ask = async (): Promise<Probe> => {
    const a = await gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!a) return { ok: false, why: 'máy không có GPU hợp với WebGPU' };
    if (a.info?.isFallbackAdapter ?? a.isFallbackAdapter) return { ok: false, why: 'WebGPU chạy bằng CPU, chậm hơn WebGL2' };
    if (a.limits.maxStorageBuffersPerShaderStage < BUFFERS) return { ok: false, why: 'GPU cho quá ít bộ đệm trong một lượt compute' };
    const device = await a.requestDevice({ requiredFeatures: [...a.features] });
    if (late) device.destroy(); // đã lui về WebGL2: đừng giữ GPU hai lần
    return { ok: true, device };
  };
  const out = new Promise<Probe>((done) => { timer = setTimeout(() => { late = true; done({ ok: false, why: 'WebGPU không trả lời' }); }, wait); });
  try { return await Promise.race([ask(), out]); } catch (e) { return { ok: false, why: `WebGPU từ chối: ${(e as Error).message}` }; } finally { clearTimeout(timer); }
}

/** Vật liệu đầu tiên của cảnh viết bằng GLSL (`ShaderMaterial`, `onBeforeCompile`): WebGPU không đọc GLSL, vẽ ra là mất phần vá hoặc mất cả vật. null = cảnh hợp. */
export function unfit(scene: THREE.Object3D): string | null {
  let bad: string | null = null;
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (bad || !m) return;
    for (const q of Array.isArray(m) ? m : [m]) {
      if ((q as THREE.ShaderMaterial).isShaderMaterial) bad = `${o.name || o.type}: ShaderMaterial`;
      else if (Object.hasOwn(q, 'onBeforeCompile')) bad = `${o.name || o.type}: onBeforeCompile`;
    }
  });
  return bad;
}

/** Chọn backend theo thứ trang xin và thứ đã biết về cảnh, trước khi hỏi máy. `tsl`: trang có khai phần WebGPU (`gpu` của `openPipeline`). Trả lý do khi phải dùng WebGL2. */
export function plan(want: Backend, tsl: boolean, scene: THREE.Object3D, glsl = false): string | null {
  if (want === 'webgl2') return 'trang chọn WebGL2';
  if (!tsl) return 'trang chưa có bước chỉnh màu viết bằng TSL';
  if (glsl) return null; // trang chịu cho vật liệu GLSL đi qua bộ dịch
  const bad = unfit(scene);
  return bad && `cảnh còn vật liệu GLSL (${bad})`;
}
