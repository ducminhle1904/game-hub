// Vật liệu GLSL của game chạy trên `WebGPURenderer`: mã được `webgpu-glsl.ts` dịch rồi gắn vào đồ thị TSL của three. Chỉ nạp cùng `webgpu-pipeline.ts`.
// `ShaderMaterial` dịch trọn. Vật liệu chuẩn có `onBeforeCompile` (`gloss`, `vivid`, vá của game) thì dịch phần trước và phần sau ánh sáng, còn đèn, bóng, ánh sáng trời để three lo.
import * as THREE from 'three/webgpu';
import { ShaderChunk, ShaderLib } from 'three';
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cameraWorldMatrix, diffuseColor, float, modelWorldMatrixInverse, mrt, positionLocal, referenceAttribute, screenSize, texture, uniform, uniformArray, varying, vec2, vec3, vec4 } from 'three/tsl';
import { SPLIT, textureCode, translate, wgslType, type Stage, type Wgsl } from './webgpu-glsl.ts';

type Uniforms = Record<string, { value: unknown }>;
/** đang vẽ cái gì: uniform đọc lại mỗi lần vẽ vì nhiều vật liệu chung một bản shader */
interface Frame { material: THREE.Material; object: THREE.Object3D; camera: THREE.Camera; renderId: number }
type Source = (f: Frame) => Uniforms;
type N = THREE.Node;
interface Hooked { onObjectUpdate(f: (x: Frame) => unknown): N }
/** phần của bộ dựng shader mà file này dùng tới, three không khai kiểu */
interface Builder { shaderStage: Stage; buildStage: string; material: THREE.Material; object: THREE.Object3D; geometry: THREE.BufferGeometry; renderer: THREE.WebGPURenderer; isOpaque(): boolean; needsPreviousData(): boolean; isUnfilterable(t: THREE.Texture): boolean; getInstanceIndex(): string; getFragCoord(): string; getFrontFacing(): string; addLineFlowCode(s: string): void; getCodeFromNode(n: N, type: string): { code: string } }

/** nén sáng, đổi sang sRGB, sương của three do đồ thị TSL làm */
const CHUNKS = { ...(ShaderChunk as unknown as Record<string, string>), tonemapping_fragment: '', colorspace_fragment: '', fog_fragment: '' };
const BLANK = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); BLANK.needsUpdate = true;
/** ảnh do GPU vẽ ra: hàng đầu nằm trên cùng, ngược với WebGL */ const DRAWN = new WeakSet<THREE.Texture>();
export const drawn = <T extends THREE.Texture>(t: T): T => { DRAWN.add(t); return t; };
/** ảnh khung trước luôn do GPU vẽ: hỏi theo tên, vì shader có khi dựng lúc mức thấp chưa có ảnh nào rồi dùng lại ở mức cao */ const PAST_ = /^(tPast|tPastZ|tGlow)$/;
const usable = (v: unknown): THREE.Texture => { const t = v as (THREE.Texture & { isExternalTexture?: boolean }) | null; return t && !t.isExternalTexture ? t : BLANK; };
const holder = (t: string): unknown => ({ vec2: () => new THREE.Vector2(), vec3: () => new THREE.Vector3(), vec4: () => new THREE.Vector4(), mat3: () => new THREE.Matrix3(), mat4: () => new THREE.Matrix4() } as Record<string, () => unknown>)[t]?.() ?? 0;
/** chép giá trị của game (Color, Vector, mảng trần, `{ x, y }`) vào đúng kiểu của shader */
export function pour(type: string, v: unknown, to: unknown): unknown {
  if (typeof v === 'number' || typeof v === 'boolean') return Number(v);
  if (v === null || v === undefined) return to;
  if (type.startsWith('mat')) { (to as THREE.Matrix4).fromArray((v as THREE.Matrix4).elements ?? v); return to; }
  const a = ArrayBuffer.isView(v) || Array.isArray(v) ? (v as number[]) : (v as THREE.Color).isColor ? [(v as THREE.Color).r, (v as THREE.Color).g, (v as THREE.Color).b, 1] : [(v as THREE.Vector4).x, (v as THREE.Vector4).y, (v as THREE.Vector4).z, (v as THREE.Vector4).w];
  return (to as THREE.Vector4).set(a[0], a[1], a[2], a[3]);
}

/** Một shader có khi gồm nhiều đoạn dịch riêng (vật liệu, ánh trăng): mỗi đoạn một tiền tố, đánh số theo thứ tự trong chính shader đó để shader giống nhau vẫn dùng chung. */
const OURS = /\b(?=[gmfGio]_\w|(?:ramp\d|gmod\d|cut\d\d|(?:fragment|vertex)_\d)\b|(?:sample|bias|lod|fetch|size)_\w)/g, counts = new WeakMap<object, number>();
/** Một tầng shader đã dịch. Biến vào được chép vào biến toàn cục của module rồi hàm chính được gọi đúng một lần, lúc ai đó đọc kết quả đầu tiên. */
class Stagework extends THREE.Node {
  readonly w: Wgsl; private stage: Stage; /** uniform, ảnh, biến vào: để ở mảng thường thì three mới thấy mà đăng ký */ nodes: N[] = []; private keys: string[] = []; private done = new WeakMap<object, Set<number>>(); private link: Stagework | null;
  constructor(w: Wgsl, stage: Stage, source: Source, link: Stagework | null, given: Record<string, N>, first: Uniforms) {
    super('void'); this.w = w; this.stage = stage; this.link = link;
    const put = (k: string, n: N) => { this.keys.push(k); this.nodes.push(n); };
    for (const [n, u] of w.uniforms) {
      if (given[n]) { put(`u:${n}`, given[n]); continue; }
      if (u.count) {
        const list = Array.from({ length: u.count }, () => holder(u.type)), a = uniformArray(list as never, u.type as never) as unknown as { array: unknown[]; updateType: string; update(f: Frame): void; updateBuffer(): void };
        a.updateType = 'object'; a.update = (f) => { const v = source(f)[n]?.value as ArrayLike<unknown>, flat = typeof v?.[0] === 'number' && u.type !== 'float' && u.type !== 'int', k = Number(u.type.slice(-1)); if (v) for (let i = 0; i < u.count; i++) a.array[i] = pour(u.type, flat ? Array.from({ length: k }, (_, j) => v[i * k + j]) : v[i], a.array[i]); a.updateBuffer(); };
        put(`a:${n}`, a as unknown as N); continue;
      }
      const t = u.type === 'bool' ? 'float' : u.type, held = holder(t); put(`u:${n}`, (uniform(held as never, t as never) as unknown as Hooked).onObjectUpdate((f: Frame) => pour(t, source(f)[n]?.value, held)));
    }
    for (const [n] of w.textures) {
      const t = texture(usable(first[n]?.value), vec2(0)) as unknown as { value: THREE.Texture; updateType: string; update(f: Frame): void };
      if (!given[n]) { t.updateType = 'object'; t.update = (f) => { t.value = usable(source(f)[n]?.value); }; }
      put(`t:${n}`, given[n] ?? (t as unknown as N));
    }
    for (const [n, t] of w.io) { const v = given[n] ?? (stage === 'fragment' ? (w.varyings.has(n) && link ? varying(new Read(link, n, t) as never) as unknown as N : null) : this.feed(n, t)); if (v) put(`i:${n}`, v); }
  }
  private feed(n: string, t: string): N | null {
    if (this.w.varyings.has(n) || n.startsWith('gl_')) return null;
    if (n === 'instanceMatrix') return attributeOf('instanceMatrix', 'mat4'); if (n === 'instanceColor') return attributeOf('instanceColor', 'vec3');
    return attribute(n, t as never) as unknown as N;
  }
  /** gọi phần thứ `part`, sau khi đã có `before` */
  run(b: Builder, part: number, before: [string, string][] = []): void {
    if (this.link && part === 0) { /* varying đã kéo tầng trước chạy */ }
    const had = this.done.get(b) ?? new Set(); this.done.set(b, had);
    if (had.has(part)) return;
    if (part > 0) this.run(b, part - 1);
    had.add(part); const ns = this.tag(b), own = (s: string) => s.replace(OURS, ns);
    if (part === 0) {
      const names = new Map<string, string>(), reads: string[] = [];
      this.nodes.forEach((n, i) => {
        const [kind, name] = this.keys[i].split(':'), x = n as unknown as { build(b: Builder, out?: string): string; value: THREE.Texture };
        if (kind === 't') {
          const use = this.w.textures.get(name)!, shade = use.type === 'sampler2DShadow'; if (shade) x.build(b, 'samplerComparison');
          const at = x.build(b, 'property'); reads.push(textureCode(name, use, at, { stage: this.stage, flip: DRAWN.has(x.value) || PAST_.test(name), exact: !shade && (name === 'tPastZ' || b.isUnfilterable(x.value)), depth: !!(x.value as THREE.DepthTexture).isDepthTexture })); return;
        }
        if (kind === 'i') { b.addLineFlowCode(`${ns}g_${name} = ${x.build(b, this.w.io.get(name))};`); return; }
        const s = x.build(b, kind === 'a' ? undefined : this.w.uniforms.get(name)!.type === 'bool' ? 'float' : this.w.uniforms.get(name)!.type);
        names.set(name, this.w.uniforms.get(name)!.type === 'bool' ? `(${s} > 0.5)` : s);
      });
      b.getCodeFromNode(this, 'code').code = `${own(reads.join('\n'))}\n${own(this.w.code).replace(/⟦(\w+)⟧/g, (_, n) => names.get(n) ?? 'MISSING')}`;
      if (this.w.io.has('gl_FragCoord')) { const c = b.getFragCoord(); b.addLineFlowCode(`${ns}g_gl_FragCoord = vec4<f32>(${c}.x, ${(this.height as unknown as { build(b: Builder, t: string): string }).build(b, 'float')} - ${c}.y, 0.0, 1.0);`); }
      if (this.w.io.has('gl_FrontFacing')) b.addLineFlowCode(`${ns}g_gl_FrontFacing = ${b.getFrontFacing()};`);
      for (const n of ['gl_DrawID', 'gl_InstanceID']) if (this.w.io.has(n)) b.addLineFlowCode(`${ns}g_${n} = i32(${b.getInstanceIndex()});`);
    }
    for (const [n, v] of before) b.addLineFlowCode(`${ns}g_${n} = ${v};`);
    b.addLineFlowCode(`${ns}${this.w.entry[part]}();`);
  }
  private ids = new WeakMap<object, string>();
  /** tiền tố của đoạn này trong shader đang dựng */
  tag(b: object): string { let t = this.ids.get(b); if (!t) { const n = counts.get(b) ?? 0; counts.set(b, n + 1); this.ids.set(b, (t = `s${n}`)); } return t; }
  height = screenSize.y as unknown as N;
  generate(): string { return ''; }
}
/** Đọc một biến của tầng shader đã dịch. `give`: biến phải điền trước khi chạy phần đó. */
class Read extends THREE.Node {
  from: Stagework; private key: string; private part: number; give: N[]; private giveKeys: string[]; private type_: string;
  constructor(from: Stagework, key: string, type: string, part = 0, give: Record<string, N> = {}) { super(type as never); this.type_ = type; this.from = from; this.key = key; this.part = part; this.give = Object.values(give); this.giveKeys = Object.keys(give); }
  generate(builder: never, output?: string | null): string {
    const b = builder as Builder & { format(s: string, from: string, to?: string | null): string };
    const before = this.give.map((n, i): [string, string] => [this.giveKeys[i], (n as unknown as { build(b: Builder, t: string): string }).build(b, 'vec3')]);
    this.from.run(b, this.part, before); return b.format(`${this.from.tag(b)}${this.from.w.locals.has(this.key) ? 'm_' : 'g_'}${this.key}`, this.type_, output);
  }
}
/** thuộc tính riêng của từng vật: lô nào đang vẽ thì lấy của lô đó, vì nhiều lô chung một bản shader */
function attributeOf(n: string, t: string): N { return referenceAttribute(n, t as never) as unknown as N; }

/** Cho một đoạn GLSL nhận và trả nút TSL: `out` là biến mà `body` ghi vào, `take` là các biến nó đọc. Dùng cho chỉnh màu, ánh trăng và hậu kỳ. */
export function glsl(o: { pars?: string; body: string; out: [name: string, type: string]; take?: Record<string, { type: string; node: N }>; uniforms?: Uniforms; given?: Record<string, N>; defines?: Record<string, string | number> }): N {
  const take = Object.entries(o.take ?? {}), src = `${o.pars ?? ''}\n${take.map(([n, t]) => `varying ${t.type} ${n};`).join('\n')}\n${o.out[1]} ${o.out[0]};\nvoid main() {\n${o.body}\n}`;
  const w = translate(src, { stage: 'fragment', defines: o.defines, chunks: CHUNKS }), u = o.uniforms ?? {};
  return new Read(new Stagework(w, 'fragment', () => u, null, { ...o.given, ...Object.fromEntries(take.map(([n, t]) => [n, t.node])) }, u), o.out[0], o.out[1]);
}

// ── Từ vật liệu của three sang ──
type Shader = { uniforms: Uniforms; vertexShader: string; fragmentShader: string };
const shaders = new WeakMap<THREE.Material, Shader>();
/** mã và uniform của một vật liệu, sau khi đã qua `onBeforeCompile` */
function shaderOf(m: THREE.Material): Shader {
  let s = shaders.get(m);
  if (!s) {
    const own = m as THREE.ShaderMaterial, std = m as THREE.MeshStandardMaterial, lib = own.isShaderMaterial ? null : std.isMeshStandardMaterial ? ShaderLib.physical : (m as THREE.MeshBasicMaterial).isMeshBasicMaterial ? ShaderLib.basic : null;
    if (!lib && !own.isShaderMaterial) throw new Error(`WebGPU: chưa dịch được ${m.type}`);
    s = lib ? { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader } : { uniforms: own.uniforms, vertexShader: own.vertexShader, fragmentShader: own.fragmentShader };
    shaders.set(m, s); m.onBeforeCompile(s as never, null as never);
    if (!lib) return s;
    const get = (f: () => unknown) => ({ get value() { return f(); } }), still = new THREE.Matrix3();
    s.uniforms = { diffuse: get(() => std.color), opacity: get(() => m.opacity), emissive: get(() => E.copy(std.emissive).multiplyScalar(std.emissiveIntensity)), roughness: get(() => std.roughness), metalness: get(() => std.metalness), alphaTest: get(() => m.alphaTest), map: get(() => std.map), mapTransform: get(() => { const t = std.map; if (!t) return still; if (t.matrixAutoUpdate) t.updateMatrix(); return t.matrix; }), ...s.uniforms };
  }
  return s;
}
const E = new THREE.Color();
const bones = new WeakMap<THREE.Skeleton, { tex: THREE.DataTexture; turn: number }>();
/** Ma trận xương dạng ảnh cho shader của game. Ảnh riêng chứ không gọi `computeBoneTexture`: hàm đó đổi cỡ mảng xương mà bản WebGPU của three đang giữ. */
function bonesOf(s: THREE.Skeleton, turn: number): THREE.DataTexture {
  let b = bones.get(s);
  if (!b) { b = { tex: new THREE.DataTexture(new Float32Array(s.bones.length * 16), s.bones.length * 4, 1, THREE.RGBAFormat, THREE.FloatType), turn: -2 }; bones.set(s, b); }
  if (b.turn !== turn) { b.turn = turn; s.update(); (b.tex.image.data as Float32Array).set((s.boneMatrices as Float32Array).subarray(0, s.bones.length * 16)); b.tex.needsUpdate = true; }
  return b.tex;
}
/** uniform của vật đang vẽ, tên theo three */
function ofObject(o: THREE.Object3D, camera?: THREE.Camera, turn = -1): Uniforms {
  // bản WebGPU của three không tự tính hai ma trận này
  if (camera) { o.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld); o.normalMatrix.getNormalMatrix(o.modelViewMatrix); }
  const s = o as THREE.SkinnedMesh, b = o as unknown as { _matricesTexture?: THREE.Texture; _indirectTexture?: THREE.Texture; _colorsTexture?: THREE.Texture };
  return { modelMatrix: { value: o.matrixWorld }, modelViewMatrix: { value: o.modelViewMatrix }, normalMatrix: { value: o.normalMatrix }, bindMatrix: { value: s.bindMatrix }, bindMatrixInverse: { value: s.bindMatrixInverse }, boneTexture: { value: s.isSkinnedMesh ? bonesOf(s.skeleton, turn) : null }, batchingTexture: { value: b._matricesTexture }, batchingIdTexture: { value: b._indirectTexture }, batchingColorTexture: { value: b._colorsTexture } };
}
const source: Source = (f) => ({ ...ofObject(f.object, f.camera, f.renderId), ...shaderOf(f.material).uniforms });
const VERT = `uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix; uniform mat3 normalMatrix; uniform vec3 cameraPosition;
attribute vec3 position, normal; attribute vec2 uv;
#ifdef USE_INSTANCING
attribute mat4 instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
attribute vec3 instanceColor;
#endif
#if defined( USE_COLOR_ALPHA )
attribute vec4 color;
#elif defined( USE_COLOR )
attribute vec3 color;
#endif
#ifdef USE_SKINNING
attribute vec4 skinIndex, skinWeight;
#endif
`, FRAG = 'uniform mat4 viewMatrix; uniform vec3 cameraPosition;\n';
export function definesOf(m: THREE.Material, o: THREE.Object3D): Record<string, string | number> {
  const d: Record<string, string | number> = { ...((m as THREE.ShaderMaterial).defines as Record<string, string | number> | undefined) }, on = (k: string, ok: unknown, v: string | number = 1) => { if (ok) d[k] = v; }, g = (o as THREE.Mesh).geometry, i = o as THREE.InstancedMesh, b = o as unknown as { isBatchedMesh?: boolean; _colorsTexture?: unknown };
  on('USE_COLOR', m.vertexColors && g.attributes.color); on('USE_COLOR_ALPHA', m.vertexColors && g.attributes.color?.itemSize === 4);
  on('USE_INSTANCING', i.isInstancedMesh); on('USE_INSTANCING_COLOR', i.isInstancedMesh && i.instanceColor); on('USE_BATCHING', b.isBatchedMesh); on('GL_ANGLE_multi_draw', b.isBatchedMesh); /* không có thì chunk của three thay `gl_DrawID` bằng một uniform */ on('USE_BATCHING_COLOR', b.isBatchedMesh && b._colorsTexture); on('USE_SKINNING', (o as THREE.SkinnedMesh).isSkinnedMesh);
  on('DOUBLE_SIDED', m.side === THREE.DoubleSide); on('FLIP_SIDED', m.side === THREE.BackSide); on('FLAT_SHADED', (m as THREE.MeshStandardMaterial).flatShading); on('USE_ALPHATEST', m.alphaTest > 0);
  if ((m as THREE.MeshBasicMaterial).map && !(m as THREE.ShaderMaterial).isShaderMaterial) { d.USE_MAP = 1; d.MAP_UV = 'uv'; }
  return d;
}
/** Phần ánh sáng của `meshphysical`: three tự tính, chỗ đó chỉ còn nhận kết quả. */
export function splitLight(frag: string): string {
  const a = frag.indexOf('#include <lights_physical_fragment>'), end = /vec3 outgoingLight = [^;]*;/.exec(frag);
  if (a < 0 || !end || end.index < a) throw new Error('WebGPU: mã vật liệu chuẩn của three đã đổi, không thấy phần ánh sáng');
  return `vec3 inLit;\n${frag.slice(0, a)}\n${SPLIT};\nvec3 outgoingLight = inLit;\n${frag.slice(end.index + end[0].length)}`;
}

function stages(b: Builder, lit: boolean, given: Record<string, N> = {}): { vs: Stagework; fs: Stagework } {
  const s = shaderOf(b.material), defines = definesOf(b.material, b.object), chunks = CHUNKS, first = { ...ofObject(b.object), ...s.uniforms };
  const cam = { projectionMatrix: cameraProjectionMatrix as unknown as N, viewMatrix: cameraViewMatrix as unknown as N, cameraPosition: cameraPosition as unknown as N, ...given };
  const vs = new Stagework(translate(VERT + s.vertexShader, { stage: 'vertex', defines, chunks }), 'vertex', source, null, cam, first);
  return { vs, fs: new Stagework(translate(FRAG + (lit ? splitLight(s.fragmentShader) : s.fragmentShader), { stage: 'fragment', defines, chunks }), 'fragment', source, vs, cam, first) };
}
/** lớp mờ không được ghi đè vận tốc của mặt phía sau: gộp khung sẽ kéo vệt */
const STILL = mrt({ velocity: vec4(0) } as never);
/** Lớp mờ viết bằng TSL (hạt, cỏ): khi gộp khung thì để yên vận tốc của mặt phía sau. */
export function veil<M extends THREE.NodeMaterial>(m: M): M { const base = m.setup; m.setup = function (this: M, b: never) { this.mrtNode = ((b as Builder).renderer.getMRT() ? STILL : null) as never; return base.call(this, b); } as never; return m; }
/** hạt `THREE.Points`: WebGPU chỉ vẽ điểm một điểm ảnh, nên mỗi hạt là một ô vuông, `corner` là góc của nó */
const corner = attribute('aCorner', 'vec2');

/** `ShaderMaterial` và vật liệu không ăn đèn: màu ra là thứ shader của game ghi. */
class RawMaterial extends THREE.NodeMaterial {
  private s: ReturnType<typeof stages> | null = null; private outName = 'gl_FragColor';
  override setup(builder: never): void {
    const b = builder as Builder, dots = !!b.geometry.attributes.aCorner; this.s = stages(b, false, dots ? { gl_PointCoord: varying(corner.add(0.5)) as unknown as N } : {});
    this.outName = this.s.fs.w.io.has('gl_FragColor') ? 'gl_FragColor' : [...this.s.fs.w.io].find(([n, t]) => t === 'vec4' && !this.s!.fs.w.varyings.has(n) && !n.startsWith('gl_'))?.[0] ?? 'gl_FragColor';
    const at = vec4(new Read(this.s.vs, 'gl_Position', 'vec4') as never).toVar();
    this.vertexNode = (dots ? vec4(at.xy.add(corner.mul(2).mul(float(new Read(this.s.vs, 'gl_PointSize', 'float') as never)).div(screenSize).mul(at.w)), at.zw) : at) as never;
    if (this.transparent && b.renderer.getMRT()) this.mrtNode = STILL as never;
    super.setup(builder);
  }
  /** chỗ đứng do shader của game tính; để three nhân ma trận từng món lần nữa thì hết chỗ cho thuộc tính */
  override setupPosition(builder: never): N { if (((builder as Builder).object as THREE.BatchedMesh).isBatchedMesh) super.setupPosition(builder); return positionLocal as unknown as N; }
  override setupDiffuseColor(): void { diffuseColor.assign(new Read(this.s!.fs, this.outName, 'vec4') as never); }
}
/** Vật liệu chuẩn đã vá. */
class PatchedMaterial extends THREE.MeshStandardNodeMaterial {
  private s: ReturnType<typeof stages> | null = null;
  override setup(builder: never): void {
    const s = (this.s = stages(builder as Builder, true)), { fs } = s;
    this.metalnessNode = new Read(fs, 'metalnessFactor', 'float') as never; this.roughnessNode = new Read(fs, 'roughnessFactor', 'float') as never; this.emissiveNode = new Read(fs, 'totalEmissiveRadiance', 'vec3') as never; this.normalNode = new Read(fs, 'normal', 'vec3') as never;
    this.vertexNode = new Read(s.vs, 'gl_Position', 'vec4') as never; if (this.transparent && (builder as Builder).renderer.getMRT()) this.mrtNode = STILL as never;
    super.setup(builder);
  }
  /** chỗ đứng sau khi vá (tường hạ, cỏ lay), trả về không gian của vật: bóng, sương, vận tốc đều tính từ đây */
  override setupPosition(builder: never): N {
    const b = builder as Builder, batched = (b.object as THREE.BatchedMesh).isBatchedMesh; // `BatchedMesh` tự lọc món ngoài khung ở ngay trong nút này: bỏ nó thì cả lô mất hình
    // lô nhân bản: ma trận khung này và khung trước của three cộng với của shader game thì quá 16 thuộc tính, nên bỏ phần khung trước
    if (batched || (b.needsPreviousData() && !(b.object as THREE.InstancedMesh).isInstancedMesh)) super.setupPosition(builder);
    positionLocal.assign(modelWorldMatrixInverse.mul(cameraWorldMatrix).mul(vec4(vec3(new Read(this.s!.vs, 'vViewPosition', 'vec3') as never).negate(), 1)).xyz);
    return positionLocal as unknown as N;
  }
  override setupDiffuseColor(builder: never): void { diffuseColor.assign(new Read(this.s!.fs, 'diffuseColor', 'vec4') as never); if ((builder as Builder).isOpaque()) diffuseColor.a.assign(1); }
  override setupOutput(builder: never, node: never): never { return super.setupOutput(builder, new Read(this.s!.fs, 'gl_FragColor', 'vec4', 1, { inLit: (node as unknown as { rgb: N }).rgb }) as never) as never; }
}

/** Cho renderer hiểu vật liệu GLSL. Vật liệu thường của three vẫn đi đường cũ. */
export function teach(r: THREE.WebGPURenderer, bad: (why: string) => void): void {
  const lib = (r as unknown as { library: { fromMaterial(m: THREE.Material): THREE.NodeMaterial | null } }).library, base = lib.fromMaterial.bind(lib);
  lib.fromMaterial = (m) => {
    const raw = (m as THREE.ShaderMaterial).isShaderMaterial;
    if ((m as THREE.NodeMaterial).isNodeMaterial || (!raw && !Object.hasOwn(m, 'onBeforeCompile'))) return base(m);
    const n: THREE.NodeMaterial = (m as THREE.MeshStandardMaterial).isMeshStandardMaterial ? new PatchedMaterial() : new RawMaterial();
    for (const k in m) if (!/^(uniforms|vertexShader|fragmentShader|defines|onBeforeCompile|customProgramCacheKey|type|uuid|id)$/.test(k)) (n as unknown as Record<string, unknown>)[k] = (m as unknown as Record<string, unknown>)[k];
    if (!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) { n.lights = false; if (raw) n.fog = false; }
    // three nuốt lỗi lúc dựng shader rồi vẽ tiếp không có vật đó
    const setup = n.setup; n.setup = function (this: THREE.NodeMaterial, b: never) { try { return setup.call(this, b); } catch (e) { bad(`${m.name || m.type}: ${(e as Error).message}`); throw e; } } as never;
    return n;
  };
}

const dots = new WeakMap<THREE.Points, THREE.Mesh>();
/** `THREE.Points` không có cỡ trên WebGPU: thay bằng lô ô vuông dùng chung bộ đệm với nó. Gọi mỗi khung, chỉ tốn công lần đầu. */
export function plotPoints(scene: THREE.Object3D): void {
  const found: THREE.Points[] = [];
  scene.traverseVisible((o) => { const p = o as THREE.Points; if (p.isPoints && (p.material as THREE.ShaderMaterial).isShaderMaterial && !dots.has(p)) found.push(p); });
  for (const p of found) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aCorner', new THREE.Float32BufferAttribute([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [n, a] of Object.entries(p.geometry.attributes)) { const i = new THREE.InstancedBufferAttribute((a as THREE.BufferAttribute).array, a.itemSize, a.normalized); i.setUsage((a as THREE.BufferAttribute).usage); let seen = (a as THREE.BufferAttribute).version; Object.defineProperty(i, 'version', { get: () => { const v = (a as THREE.BufferAttribute).version; if (v !== seen) seen = v; return seen; }, set() {} }); g.setAttribute(n, i); }
    const m = new THREE.Mesh(g, p.material); m.frustumCulled = false; m.renderOrder = p.renderOrder; m.onBeforeRender = () => {}; dots.set(p, m);
    const range = () => { const { start, count } = p.geometry.drawRange, n = p.geometry.attributes.position.count; g.instanceCount = Math.max(0, Math.min(n - start, count)); }; range();
    Object.defineProperty(m, 'visible', { get: () => { range(); return true; }, set() {} });
    p.add(m); p.layers.disableAll(); p.geometry.addEventListener('dispose', () => g.dispose());
  }
}
export { wgslType };
