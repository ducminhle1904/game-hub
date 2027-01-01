// Đàn: nhiều món khác hình (mọi dáng người, mọi loại xe, mọi bậc gần xa) vẽ chung một lệnh, bóng thêm một lệnh. Thêm khuôn mặt hay loại xe không thêm lệnh vẽ.
// Mỗi món đang thấy chiếm một chỗ, ghi vài ô bốn số vào texture `uHerd`; shader tra theo số thứ tự lệnh con. Chỉ dùng API công khai của `BatchedMesh`.
import * as THREE from 'three';

/** một thuộc tính của lưới gộp: tên, mấy số, kiểu, có quy về 0..1 không. Hình nào thiếu thì điền 0 */
export type Field = readonly [name: string, size: number, type: 'f32' | 'u16' | 'u8' | 'i8', unit: boolean];
const ARRAY = { f32: Float32Array, u16: Uint16Array, u8: Uint8Array, i8: Int8Array } as const, FULL = { f32: 1, u16: 65535, u8: 255, i8: 127 } as const, /** số chỗ trên một hàng của texture */ ROW = 64;
type Before = THREE.BatchedMesh['onBeforeRender']; type Shadow = THREE.BatchedMesh['onBeforeShadow'];

function same(g: THREE.BufferGeometry, layout: readonly Field[]): THREE.BufferGeometry {
  const o = new THREE.BufferGeometry(), n = g.attributes.position.count;
  for (const [name, size, type, unit] of layout) { const a = new ARRAY[type](n * size), s = g.attributes[name] as THREE.BufferAttribute | undefined; if (s) { const k = unit ? FULL[type] : 1, c = Math.min(size, s.itemSize); for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) { const v = s.getComponent(i, j) * k; a[i * size + j] = type === 'f32' ? v : Math.round(v); } } o.setAttribute(name, new THREE.BufferAttribute(a, size, unit)); }
  o.setIndex(g.index ? new THREE.BufferAttribute(new Uint32Array(g.index.array), 1) : new THREE.BufferAttribute(Uint32Array.from({ length: n }, (_, i) => i), 1)); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20); return o;
}
export class Herd extends THREE.BatchedMesh {
  /** số của từng chỗ, mỗi chỗ `stride` số */ readonly a: Float32Array; readonly stride: number; /** đang dùng mấy chỗ */ n = 0; readonly slots: number;
  private readonly tex: THREE.DataTexture; private readonly main: Int32Array; private readonly cast: Int32Array; private readonly now: Int32Array; private shown = 0; private readonly idOf = new Map<string, number>();
  /** `texels`: mỗi món mấy ô bốn số; `depth`: vật liệu lượt bóng, cũng phải qua `herdShader` */
  constructor(name: string, shapes: ReadonlyMap<string, THREE.BufferGeometry>, layout: readonly Field[], m: THREE.Material, depth: THREE.Material, slots: number, texels: number) {
    let nv = 0, ni = 0; const list = [...shapes].map(([k, g]) => [k, same(g, layout)] as const); for (const [, g] of list) { nv += g.attributes.position.count; ni += g.index!.count; }
    super(slots, nv, ni, m); this.name = name; this.slots = slots; this.stride = texels * 4; this.sortObjects = this.perObjectFrustumCulled = this.frustumCulled = false; this.castShadow = this.receiveShadow = true; this.customDepthMaterial = depth;
    for (const [k, g] of list) this.idOf.set(k, this.addGeometry(g)); for (let i = 0; i < slots; i++) this.setVisibleAt(this.addInstance(0), false);
    this.main = new Int32Array(slots); this.cast = new Int32Array(slots); this.now = new Int32Array(slots);
    const w = ROW * texels, h = Math.ceil(slots / ROW); this.a = new Float32Array(w * h * 4); this.tex = new THREE.DataTexture(this.a as Float32Array<ArrayBuffer>, w, h, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    for (const x of [m, depth]) { const f = x.onBeforeCompile; x.onBeforeCompile = (s, r) => { f.call(x, s, r); s.uniforms.uHerd = { value: this.tex }; }; }
  }
  shape(shape: string): number { const i = this.idOf.get(shape); if (i === undefined) throw new Error(`Đàn "${this.name}" không có hình "${shape}"`); return i; }
  begin(): void { this.n = 0; }
  /** xin một chỗ, trả vị trí ghi số trong `a`; -1: hết chỗ. `cast`: hình dùng để đổ bóng, thường thô hơn một bậc */
  take(shape: number, cast: number): number { if (this.n >= this.slots) return -1; const k = this.n++; this.main[k] = shape; this.cast[k] = cast; return k * this.stride; }
  end(): void { for (let k = this.shown; k < this.n; k++) this.setVisibleAt(k, true); for (let k = this.n; k < this.shown; k++) this.setVisibleAt(k, false); this.shown = this.n; if (this.n) this.tex.needsUpdate = true; }
  private use(list: Int32Array): void { for (let k = 0; k < this.n; k++) if (this.now[k] !== list[k]) { this.now[k] = list[k]; this.setGeometryIdAt(k, list[k]); } }
  override onBeforeRender: Before = (...p) => { this.use(this.main); THREE.BatchedMesh.prototype.onBeforeRender.apply(this, p); };
  override onBeforeShadow: Shadow = (...p) => { this.use(this.cast); THREE.BatchedMesh.prototype.onBeforeShadow.apply(this, p); };
}
/** Đổi vật liệu đọc thuộc tính theo bản lặp (`attribute vec4 iA...`) sang đọc từ `uHerd`. `names`: tên biến ở từng ô, theo thứ tự. Gọi sau khi đã vá xong phần khác. */
export function herded<M extends THREE.Material>(m: M, names: readonly string[]): M {
  const f = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => `${key()}|đàn`;
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r); s.vertexShader = s.vertexShader.replace(/attribute vec[24] i[A-C](, i[A-C])*;/g, '').replace('#include <common>', `#include <common>\nuniform highp sampler2D uHerd; vec4 ${names.join(', ')};`)
      .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\nvoid herd() { int k = int(getIndirectIndex(gl_DrawID)); ivec2 p = ivec2((k % ${ROW}) * ${names.length}, k / ${ROW}); ${names.map((n, i) => `${n} = texelFetch(uHerd, p + ivec2(${i}, 0), 0);`).join(' ')} }`)
      .replace('#include <batching_vertex>', 'mat4 batchingMatrix = mat4(1.); herd();');
  }; return m;
}
