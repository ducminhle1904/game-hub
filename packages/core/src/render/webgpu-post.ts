// Phần hậu kỳ của bản WebGPU cần nhớ khung trước hay cần danh sách đèn: quầng đèn, sương, vệt nắng (`GpuAir`) và ảnh soi cho mặt bóng (`GpuMirror`).
// Công thức lấy thẳng từ `shaders.ts`, chạy qua bộ dịch, nên hai backend cùng một hình. Chỉ nạp cùng `webgpu-pipeline.ts`.
import * as THREE from 'three/webgpu';
import { rtt, uv, vec2 } from 'three/tsl';
import { LIT } from './particles.ts';
import type { Air, Bloom } from './post.ts';
import { HIZ, PAST } from './mirror.ts';
import { AIR, BLOOM_DOWN, BLOOM_PICK, BLOOM_UP, SOFT } from './shaders.ts';
import { CLOUD } from './shadow.ts';
import { drawn, glsl } from './webgpu-material.ts';

type N = THREE.Node;
/** số đèn có quầng cùng lúc, như `post.ts` */ const LAMPS = 8;
/** toạ độ ảnh kiểu WebGL: gốc ở góc dưới */ export const glUv = (): N => vec2(uv().x, uv().y.oneMinus()) as unknown as N;
const fields = (src: string) => { const at = src.indexOf('void main()'), o = /out vec4 o;/; return { pars: src.slice(0, at).replace(o, ''), body: src.slice(src.indexOf('{', at) + 1, src.lastIndexOf('}')) }; };
/** vẽ một shader hậu kỳ của `shaders.ts` vào bộ đệm riêng, nhỏ hơn khung `scale` lần */
function layer(src: string, uniforms: Record<string, { value: unknown }>, given: Record<string, N>, scale: number, type: THREE.TextureDataType = THREE.HalfFloatType) {
  const out = rtt(glsl({ ...fields(src), out: ['o', 'vec4'], take: { uv: { type: 'vec2', node: glUv() } }, uniforms, given }) as never, null, null, { type, depthBuffer: false }); out.setResolutionScale(scale); drawn(out.value); return out;
}

/** số tầng mờ của bloom, như `post.ts` */ const LEVELS = 6;
/** Quầng của chỗ sáng quá ngưỡng, đúng chuỗi lọc của `post.ts`. Không dùng `BloomNode` của three: nó cộng dồn các tầng nên đậm hơn, vệt đèn trên sàn bóng thành mảng màu. */
export class GpuBloom {
  readonly node: N; /** tầng mà `shine()` của mặt bóng đọc */ readonly glow: THREE.Texture; private made: ReturnType<typeof layer>[] = [];
  constructor(b: Bloom, half: N) {
    const px = (src: string, k: string) => src.replace('uniform vec2 uPx;', `\n#define uPx (${k} / vec2(textureSize(tSrc, 0)))\n`), add = (src: string, u: Record<string, { value: unknown }>, given: Record<string, N>, i: number) => { const l = layer(src, u, given, 0.5 ** (i + 2)); this.made.push(l); return l as unknown as N; };
    const down = [add(px(BLOOM_PICK, '.5'), { uCut: { value: [b.threshold, b.smoothing, 0, 0] } }, { tSrc: half }, 0)], up: N[] = [];
    for (let i = 1; i < LEVELS; i++) down.push(add(px(BLOOM_DOWN, '1.'), {}, { tSrc: down[i - 1] }, i));
    for (let i = LEVELS - 2; i >= 0; i--) up[i] = add(px(BLOOM_UP, '1.'), { uMix: { value: b.radius } }, { tSrc: up[i + 1] ?? down[LEVELS - 1], tBase: down[i] }, i);
    this.node = up[0]; this.glow = (up[2] as unknown as { value: THREE.Texture }).value;
  }
  /** `k` = khung vẽ chia cho khung ra */ size(k: number): void { this.made.forEach((l, n) => l.setResolutionScale(k * 0.5 ** ((n < LEVELS ? n : LEVELS * 2 - 2 - n) + 2))); }
  dispose(): void { for (const l of this.made) l.dispose(); }
}

export class GpuAir {
  /** rgb = sáng thêm, a = phần màu cũ giữ lại */ readonly node: N; private made: { dispose(): void }[]; private u: Record<string, { value: unknown }> = {}; private air: Air; private scene: THREE.Scene; private camera: THREE.PerspectiveCamera;
  private near = Array.from({ length: LAMPS + 1 }, () => ({ k: 0, at: new THREE.Vector3(), c: new THREE.Color(), power: 0, far: 1, halo: 1 })); private lamps: THREE.PointLight[] = []; private seek = 0;
  constructor(air: Air, scene: THREE.Scene, camera: THREE.PerspectiveCamera, z: N, half: N) {
    this.air = air; this.scene = scene; this.camera = camera; const { u } = this, v4 = () => ({ value: new THREE.Vector4() }), P = () => camera.projectionMatrix.elements;
    for (let i = 0; i < LAMPS; i++) { u[`uL${i}`] = v4(); u[`uC${i}`] = { value: new THREE.Vector3() }; }
    for (const k of ['uFog', 'uSun', 'uUp', 'uMist', 'uMistC']) u[k] = v4();
    // ống kính nhích mỗi khung ngay trong lúc vẽ, nên hai số này phải đọc đúng lúc dùng
    Object.assign(u, { uProj: { get value() { return [1 / P()[0], 1 / P()[5], 0, 0]; } }, uOff: { get value() { return [P()[8], P()[9]]; } }, uEye: { value: camera.matrixWorld }, uEven: { value: 0 }, uShadow: { value: new THREE.Matrix4() }, uSunAt: { value: new THREE.Vector3() }, tSun: { value: null } });
    const { light } = air.sun ?? {};
    if (light) { const s = light.shadow; if (s.map?.depthTexture) drawn(s.map.depthTexture); u.tSun = { get value() { const t = s.map?.depthTexture ?? NONE; return drawn(t); } }; }
    const dust = layer(AIR(air.lamps ? LAMPS : 0, !!light, !!air.mist), u, { tZ: z, tHalf: half }, 0.25), soft = layer(SOFT, {}, { tSrc: dust as unknown as N, tZ: z }, 0.25);
    this.node = soft as unknown as N; this.made = [dust, soft];
  }
  /** Mỗi khung, trước khi vẽ. */
  update(): void {
    const { u, near, camera, scene, air, lamps } = this, v = V, eye = camera.matrixWorldInverse, up = camera.matrixWorld.elements, put = (k: string, ...n: number[]) => (u[k].value as THREE.Vector4).set(n[0], n[1], n[2], n[3]);
    if (this.seek-- <= 0) { this.seek = 60; lamps.length = 0; scene.traverse((o) => { if ((o as THREE.PointLight).isPointLight) lamps.push(o as THREE.PointLight); }); }
    for (const n of near) n.k = 0;
    const rank = (c: THREE.Color, power: number, far: number, halo: number) => {
      v.applyMatrix4(eye); const k = power * Math.max(c.r, c.g, c.b) / (1 + v.lengthSq() * 0.004); if (k <= near[LAMPS].k || v.z > far) return;
      let i = LAMPS; const slot = near[i]; for (; i > 0 && near[i - 1].k < k; i--) near[i] = near[i - 1]; near[i] = slot; slot.k = k; slot.at.copy(v); slot.c.copy(c); slot.power = power; slot.far = far; slot.halo = halo;
    };
    for (const l of lamps) if (l.intensity > 0 && l.visible) { v.setFromMatrixPosition(l.matrixWorld); rank(l.color, l.intensity, l.distance || 20, (l.userData.halo as number | undefined) ?? 1); }
    for (const l of air.extra ?? []) if (l.intensity > 0) { v.copy(l.position); rank(l.color, l.intensity, l.distance, 1); }
    const floor = near[LAMPS].k;
    for (let i = 0; i < LAMPS; i++) {
      const n = near[i], on = n.k > 0 ? (floor > 0 ? Math.min(1, (n.k / floor - 1) * 2) : 1) * n.power : 0, k = on * n.halo * (air.lamps ?? 0); put(`uL${i}`, n.at.x, n.at.y, n.at.z, Math.min(n.far * 0.5, 5)); (u[`uC${i}`].value as THREE.Vector3).set(n.c.r * k, n.c.g * k, n.c.b * k);
      LIT.at[i].value.set(n.at.x, n.at.y, n.at.z, 1).applyMatrix4(camera.matrixWorld).setW(n.far); LIT.color[i].value.copy(n.c).multiplyScalar(on);
    }
    if (air.mist) { const { base, height, density, color, size, even } = air.mist; put('uMist', base, height, density, 1 / size); put('uMistC', color.r, color.g, color.b, (CLOUD.x + CLOUD.y) / size); u.uEven.value = even ?? 0; }
    const s = air.sun; if (!s) return;
    const { light } = s, ready = !!light.shadow.map?.depthTexture, k = ready ? light.intensity * s.glow : 0;
    (u.uSunAt.value as THREE.Vector3).setFromMatrixPosition(light.matrixWorld).sub(v.setFromMatrixPosition(light.target.matrixWorld)).transformDirection(eye);
    (u.uShadow.value as THREE.Matrix4).multiplyMatrices(light.shadow.matrix, camera.matrixWorld); put('uUp', up[1], up[5], up[9], up[13]);
    put('uFog', ready && light.intensity > 0 ? s.density : 0, s.far, s.top, s.thin); put('uSun', light.color.r * k, light.color.g * k, light.color.b * k, s.focus);
  }
  dispose(): void { for (const m of this.made) m.dispose(); }
}
const V = new THREE.Vector3(), NONE = new THREE.DepthTexture(1, 1); NONE.compareFunction = THREE.LessEqualCompare;

/** Ảnh soi của `gloss()` và `mirror()`: màu và độ sâu khung trước. Độ sâu có `HIZ` bậc, mỗi ô giữ điểm gần mắt nhất trong phần nó phủ. */
export class GpuMirror {
  private deep = new THREE.RenderTarget(1 << HIZ, 1 << HIZ, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); private quads: THREE.QuadMesh[]; private past = new THREE.Matrix4(); private seen = false; private frame = 0; private z: { value: THREE.Texture };
  constructor(z: { value: THREE.Texture }, half: THREE.Texture, glow: THREE.Texture | null) {
    this.z = z; const t = this.deep.texture; drawn(t); for (let i = 0; i < HIZ; i++) t.mipmaps!.push({ width: (1 << HIZ) >> i, height: (1 << HIZ) >> i } as never);
    PAST.tPast.value = half as never; PAST.tPastZ.value = t as never; if (glow) PAST.tGlow.value = glow as never;
    this.quads = Array.from({ length: HIZ }, (_, lod) => {
      const m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false;
      // ô cuối mỗi chiều ôm luôn phần lẻ
      m.fragmentNode = glsl({ pars: 'uniform highp sampler2D tZ;', uniforms: {}, given: { tZ: z as unknown as N }, out: ['o', 'vec4'], body: `ivec2 top = textureSize(tZ, 0) - 1, last = max((top + 1) >> ${lod}, ivec2(1)), p = ivec2(uv * vec2(last)), a = p << ${lod}, b = ivec2(p.x >= last.x - 1 ? top.x : min(a.x + ${(1 << lod) - 1}, top.x), p.y >= last.y - 1 ? top.y : min(a.y + ${(1 << lod) - 1}, top.y)); float d = 1e9;
for (int y = a.y; y <= b.y; y++) for (int x = a.x; x <= b.x; x++) d = min(d, texelFetch(tZ, ivec2(x, y), 0).r); o = vec4(d);`, take: { uv: { type: 'vec2', node: glUv() } } }) as never;
      return new THREE.QuadMesh(m);
    });
  }
  /** trước khi vẽ cảnh: nối không gian camera bây giờ với khung trước */
  before(camera: THREE.PerspectiveCamera, on: boolean, stir: boolean): void { PAST.uEyeW.value.copy(camera.matrixWorld); PAST.uPast.value.multiplyMatrices(this.past, camera.matrixWorld); PAST.uPastOn.value = on && this.seen ? 1 : 0; PAST.uDeepOn.value = this.seen ? 1 : 0; PAST.uStir.value = stir ? (this.frame++ * 0.618034) % 1 : 0; }
  after(r: THREE.WebGPURenderer, camera: THREE.PerspectiveCamera): void {
    const { width, height } = this.z.value as THREE.Texture & { width: number; height: number }, { deep } = this;
    if (deep.width !== width || deep.height !== height) { deep.setSize(width, height); deep.texture.mipmaps!.forEach((m, i) => Object.assign(m, { width: Math.max(1, width >> i), height: Math.max(1, height >> i) })); deep.texture.needsUpdate = true; /* không thì vật liệu còn cầm ảnh cũ đã huỷ */ }
    const was = r.getRenderTarget();
    this.quads.forEach((q, lod) => { r.setRenderTarget(deep, 0, lod); q.render(r); });
    r.setRenderTarget(was); this.past.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.seen = true;
  }
  dispose(): void { this.deep.dispose(); for (const q of this.quads) (q.material as THREE.Material).dispose(); PAST.uPastOn.value = PAST.uDeepOn.value = 0; PAST.tPast.value = PAST.tPastZ.value = PAST.tGlow.value = new THREE.ExternalTexture(); }
}
