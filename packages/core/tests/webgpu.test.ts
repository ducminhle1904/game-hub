// Chọn WebGPU hay WebGL2. Sai ở đây là trang trắng: canvas đã nhận nhầm context thì không đổi lại được, và cảnh GLSL mà vẽ bằng WebGPU là mất vật.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { buildGrass } from '../src/render/grass.ts';
import { vivid } from '../src/render/env.ts';
import { gloss } from '../src/render/mirror.ts';
import { Particles } from '../src/render/particles.ts';
import { BUFFERS, plan, probeGpu, unfit, type Gpu, type GpuAdapter } from '../src/render/webgpu.ts';

const device = () => ({ destroy: vi.fn() });
const adapter = (o: Partial<GpuAdapter> = {}): GpuAdapter => ({ limits: { maxStorageBuffersPerShaderStage: 8, maxComputeInvocationsPerWorkgroup: 256 }, features: new Set(['float32-filterable']), requestDevice: async () => device(), ...o });
const gpu = (a: GpuAdapter | null): Gpu => ({ requestAdapter: async () => a });
const sceneOf = (m: THREE.Material | THREE.Material[]) => new THREE.Scene().add(new THREE.Mesh(new THREE.BoxGeometry(), m));

describe('hỏi máy có WebGPU không', () => {
  it('máy dùng được: trả luôn thiết bị, xin đủ tính năng adapter có', async () => {
    const requestDevice = vi.fn(async () => device());
    expect(await probeGpu(gpu(adapter({ requestDevice })))).toMatchObject({ ok: true });
    expect(requestDevice).toHaveBeenCalledWith({ requiredFeatures: ['float32-filterable'] });
  });
  it.each<[string, Gpu | undefined]>([
    ['không có adapter', gpu(null)], ['adapter chạy bằng CPU', gpu(adapter({ info: { isFallbackAdapter: true } }))],
    ['quá ít bộ đệm cho compute', gpu(adapter({ limits: { maxStorageBuffersPerShaderStage: BUFFERS - 1, maxComputeInvocationsPerWorkgroup: 256 } }))],
    ['hỏi adapter thì ném lỗi', { requestAdapter: async () => { throw new Error('bị chặn'); } }], ['có adapter mà không tạo được thiết bị', gpu(adapter({ requestDevice: async () => { throw new Error('hết bộ nhớ'); } }))],
  ])('%s: báo lý do, không ném lỗi', async (_, g) => { expect(await probeGpu(g)).toEqual({ ok: false, why: expect.any(String) }); });
  it('trình duyệt không có WebGPU', async () => {
    vi.stubGlobal('navigator', {});
    expect((await probeGpu()).ok).toBe(false);
    vi.unstubAllGlobals();
  });
  it('máy im lặng: thôi chờ, và thiết bị tới trễ thì trả lại chứ không giữ GPU', async () => {
    const late = device(); let give = (_: typeof late) => {};
    const r = await probeGpu(gpu(adapter({ requestDevice: () => new Promise((ok) => { give = ok; }) })), 5);
    expect(r.ok).toBe(false);
    give(late); await new Promise((ok) => { setTimeout(ok, 0); });
    expect(late.destroy).toHaveBeenCalledOnce();
  });
});

describe('cảnh nào hợp với WebGPU', () => {
  it('vật liệu chuẩn của three thì hợp', () => { expect(unfit(sceneOf([new THREE.MeshStandardMaterial(), new THREE.MeshBasicMaterial()]))).toBeNull(); });
  it.each<[string, () => THREE.Object3D]>([
    ['ShaderMaterial', () => sceneOf(new THREE.ShaderMaterial())], ['vật liệu thứ hai của một vật', () => sceneOf([new THREE.MeshBasicMaterial(), new THREE.ShaderMaterial()])],
    ['vivid', () => sceneOf(vivid(new THREE.MeshStandardMaterial(), 1.2))], ['gloss', () => sceneOf(gloss(new THREE.MeshStandardMaterial(), { amount: 1, rim: 1, blur: 0, far: 5 }))],
    ['hạt của core', () => new Particles(4).root],
    ['cỏ của core', () => { const on = new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2); on.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); return buildGrass({ on, density: 2, height: 0.3, width: 0.1, seed: 1, vivid: 1, grow: () => 1 }).mesh; }],
  ])('%s là GLSL: phải dùng WebGL2', (_, make) => { expect(unfit(make())).not.toBeNull(); });
  it('trang xin WebGL2, hoặc chưa viết phần TSL, thì không cần hỏi máy', () => {
    const scene = sceneOf(new THREE.MeshStandardMaterial());
    expect(plan('auto', true, scene)).toBeNull(); expect(plan('webgpu', true, scene)).toBeNull();
    expect(plan('webgl2', true, scene)).not.toBeNull(); expect(plan('auto', false, scene)).not.toBeNull();
    expect(plan('webgpu', true, sceneOf(new THREE.ShaderMaterial()))).not.toBeNull();
  });
});
