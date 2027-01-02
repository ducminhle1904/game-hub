// Vận tốc của từng vật trên màn hình: điểm này ở khung trước nằm chỗ nào. Gộp khung và nhoè chuyển động (`temporal.ts`) cần nó.
// Phần do camera dời thì tính được từ độ sâu, nên ở đây chỉ vẽ lại những vật tự động đậy: có xương, dời chỗ, hoặc lô gộp, lô bản sao có món dời chỗ.
import * as THREE from 'three';
import { Stream } from './stream.ts';

/** giá trị của chỗ không có vật nào ghi vào: vận tốc ở đó chỉ do camera */
const STILL = 99; /** của vật mảnh bay nhanh (`userData.quick`): hiện thẳng, không gộp với khung cũ */ const QUICK = 50;
/** quá chừng này khung không thấy thì bỏ bản sao của bộ xương */ const FORGET = 300;
/** một bản sao không thể đi xa hơn chừng này mét trong một khung */ const JUMP = 1;
/** Vật trong suốt mặc định trôi theo bề mặt ở sau nó. Vật bám theo nhân vật (vòng dưới chân) thì tự khai ở `mesh.userData.drift`, không thì nhân vật chạy là nó nhoè. */
export interface Drift { /** đặt gl_Position; vNow, vOld = chỗ đứng khung này, khung trước nhân với uEye, uEyeWas (đã khai báo sẵn). Dùng được uniform của chính vật, và `uWas` là ma trận của nó ở khung trước */ vertex: string; /** hàm `bool on()`: điểm này đủ đậm để đi theo vật */ on: string; /** uniform riêng của hai đoạn trên, khi vật liệu của vật không có sẵn */ uniforms?: Record<string, { value: unknown }>; /** vật vẽ đè lên mọi thứ (`depthTest: false`): đừng bỏ chỗ bị khuất */ front?: boolean }
/** Cho lưới thường bám theo nhân vật: vòng dưới chân, mũi tên, tấm báo vùng. */
export const FOLLOW: Drift = { vertex: 'void main() { vec4 w = vec4(position, 1.); vNow = uEye * (modelMatrix * w); vOld = uEyeWas * (uWas * w); gl_Position = projectionMatrix * (viewMatrix * (modelMatrix * w)); }', on: 'bool on() { return true; }' };
/** Cho `Sprite` vẽ đè lên cảnh (bảng tên, dấu nổi): đi theo chỗ có hình, chỗ trong suốt thì vẫn theo nền. */
export const tagDrift = (map: THREE.Texture, fixed = false): Drift => ({
  front: true, uniforms: { tTag: { value: map } }, on: 'uniform sampler2D tTag; varying vec2 vTag; bool on() { return texture2D(tTag, vTag).a > .3; }',
  vertex: `varying vec2 vTag;
void main() { vTag = uv; vec4 mv = viewMatrix * modelMatrix[3]; vec2 k = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz))${fixed ? ' * -mv.z' : ''}; vec4 side = projectionMatrix * vec4(position.xy * k, 0., 0.); vNow = uEye * modelMatrix[3] + side; vOld = uEyeWas * uWas[3] + side; mv.xy += position.xy * k; gl_Position = projectionMatrix * mv; }`,
});

/** `bend`: thế giới uốn cong lúc vẽ (`PipelineOptions.bend`) thì vật phải uốn y như vậy, không thì bóng đo lệch khỏi vật ở xa */
const VERT = (bend: number): string => /* glsl */ `
#include <common>
#include <batching_pars_vertex>
#include <skinning_pars_vertex>
uniform mat4 uWas, uEye, uEyeWas; uniform highp sampler2D tWas; varying vec4 vNow, vOld;
mat4 past(const in float i) { int size = textureSize(tWas, 0).x, j = int(i) * 4; ivec2 at = ivec2(j % size, j / size); return mat4(texelFetch(tWas, at, 0), texelFetch(tWas, at + ivec2(1, 0), 0), texelFetch(tWas, at + ivec2(2, 0), 0), texelFetch(tWas, at + ivec2(3, 0), 0)); }
void main() {
  vec4 now = vec4(position, 1.), old = now;
#ifdef USE_BATCHING
  float id = getIndirectIndex(gl_DrawID); now = getBatchingMatrix(id) * now; old = past(id) * old;
#endif
#ifdef USE_INSTANCING
  now = instanceMatrix * now; old = past(float(gl_InstanceID)) * old;
  // món trước vừa biến mất thì các món sau dồn số thứ tự: quãng dời vô lý là của món khác, coi như đứng yên
  if (distance(now.xyz, old.xyz) > ${JUMP.toFixed(1)}) old = now;
#endif
#ifdef USE_SKINNING
  vec4 p = bindMatrix * now, a = vec4(0.), b = a;
  a += getBoneMatrix(skinIndex.x) * p * skinWeight.x + getBoneMatrix(skinIndex.y) * p * skinWeight.y + getBoneMatrix(skinIndex.z) * p * skinWeight.z + getBoneMatrix(skinIndex.w) * p * skinWeight.w;
  b += past(skinIndex.x) * p * skinWeight.x + past(skinIndex.y) * p * skinWeight.y + past(skinIndex.z) * p * skinWeight.z + past(skinIndex.w) * p * skinWeight.w;
  now = bindMatrixInverse * a; old = b;
#endif
  now = modelMatrix * now; old = uWas * old;${bend ? `
  { vec2 a = now.xz - cameraPosition.xz, b = old.xz - cameraPosition.xz; now.y -= dot(a, a) * ${bend.toFixed(6)}; old.y -= dot(b, b) * ${bend.toFixed(6)}; }` : ''}
  vNow = uEye * now; vOld = uEyeWas * old;
  gl_Position = projectionMatrix * (viewMatrix * now);
}`;
// so với độ sâu của cảnh đã vẽ: khuất thì bỏ, nên không cần bộ đệm độ sâu riêng
const frag = (on = '', front = false): string => /* glsl */ `
uniform highp sampler2D tScene; uniform vec3 uNF; varying vec4 vNow, vOld; ${on}
void main() { ${on ? 'if (!on()) discard;' : ''}
  float me = uNF.x / (uNF.y - gl_FragCoord.z * uNF.z), z = uNF.x / (uNF.y - texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).r * uNF.z);
  ${front ? '' : 'if (me - z > .03 + fwidth(me) * 1.5) discard;'}
  gl_FragColor = vec4((vNow.xy / vNow.w - vOld.xy / vOld.w) * .5, 0., 1.);
}`;

/** Vật mảnh một hai điểm ảnh mà bay nhanh (mưa, tia lửa) thì gộp khung coi là nhiễu rồi xoá mất. Đặt `mesh.userData.quick` bằng một điều kiện GLSL trên varying của nó ('true' = cả vật): chạy lại chính shader đó, chỗ nào thấy được thì đánh dấu. */
const flash = (src: string, when: string): string => `${src.replace(/void\s+main\s*\(\s*\)/, 'void paint()')}
uniform highp sampler2D tScene;
void main() { if (!(${when}) || gl_FragCoord.z > texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).r) discard; paint(); if (gl_FragColor.a * max(1., max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b))) < .03) discard; gl_FragColor = vec4(${QUICK.toFixed(1)}, 0., 0., 1.); }`;

type Thing = THREE.Mesh & { isSkinnedMesh?: boolean; isBatchedMesh?: boolean; isInstancedMesh?: boolean; skeleton: THREE.Skeleton; bindMatrixInverse: THREE.Matrix4; _matricesTexture?: THREE.DataTexture | null; instanceMatrix: THREE.InstancedBufferAttribute; count: number };
interface Mover { /** vật gốc nhưng khoác vật liệu đo vận tốc */ twin: Thing; /** chỗ đứng ở khung trước */ was: THREE.Matrix4; /** khung gần nhất nhìn thấy */ tick: number; /** lô gộp, lô bản sao: ma trận từng món ở khung trước, và số hiệu của bản đang giữ. Lô chưa món nào nhúc nhích thì chưa có */ list: THREE.DataTexture | null; version: number; /** tự khai cách đi (`drift`, `quick`) */ own: boolean }
/** Hai bảng xương thay phiên nhau: bảng của khung trước còn nguyên trên GPU nên không phải chép hay gửi lại. */
interface Bones { spare: THREE.DataTexture; tick: number; /** khung vừa tráo bảng */ swapped: number }

const solid = (m: THREE.Material | THREE.Material[]): boolean => (Array.isArray(m) ? m.every(solid) : m.visible && !m.transparent && m.depthWrite && m.colorWrite);
const same = (a: ArrayLike<number>, b: ArrayLike<number>, n = a.length): boolean => { for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };
/** bảng ma trận từng món của lô gộp hay lô bản sao, và số hiệu của nó */
const rowsOf = (d: Thing): Float32Array | null => (d.isInstancedMesh ? (d.instanceMatrix.array as Float32Array) : d.isBatchedMesh && d._matricesTexture ? (d._matricesTexture.image.data as Float32Array) : null);
const markOf = (d: Thing): number => (d.isInstancedMesh ? d.instanceMatrix.version : d._matricesTexture!.version);
/** xếp như bảng của BatchedMesh: mỗi ma trận bốn điểm ảnh liền nhau, cạnh chia hết cho 4 */
const tableOf = (rows: Float32Array): THREE.DataTexture => { const w = Math.max(4, Math.ceil(Math.sqrt(rows.length / 4) / 4) * 4), data = new Float32Array(w * w * 4); data.set(rows); const t = new THREE.DataTexture(data, w, w, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
const copyOf = (t: THREE.DataTexture): THREE.DataTexture => { const { data, width, height } = t.image, c = new THREE.DataTexture((data as Float32Array).slice(), width, height, t.format as THREE.PixelFormat, t.type); c.needsUpdate = true; return c; };

export class Motion {
  private r: THREE.WebGLRenderer; private ghost = new THREE.Scene(); private stream: Stream; private tick = 0;
  private known = new WeakMap<THREE.Object3D, Mover>(); private bones = new Map<THREE.Skeleton, Bones>(); private moved: Mover[] = []; private seeds: THREE.Object3D[];
  private u = { uWas: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Matrix4() }, uEyeWas: { value: new THREE.Matrix4() }, tWas: { value: null as THREE.Texture | null }, tScene: { value: null as THREE.Texture | null }, uNF: { value: new THREE.Vector3() } };
  private coat = (vertexShader: string, fragmentShader: string) => new THREE.ShaderMaterial({ uniforms: this.u, vertexShader, fragmentShader, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
  private mat: THREE.ShaderMaterial; /** của các vật tự khai */ private coats: THREE.ShaderMaterial[] = [];
  /** RG16F, cùng cỡ bộ đệm vẽ: quãng đường đi từ khung trước, tính bằng phần của khung hình; x = 99 là vật đứng yên. `old`: bản đồ của khung trước, hai tấm thay phiên */
  private rt: THREE.WebGLRenderTarget | null = null; private old: THREE.WebGLRenderTarget | null = null; /** đã vẽ mấy tấm ở cỡ này */ private laid = 0;

  constructor(r: THREE.WebGLRenderer, camera: THREE.Camera, bend = 0) {
    this.r = r; this.mat = this.coat(VERT(bend), frag()); this.ghost.background = new THREE.Color().setRGB(STILL, 0, 0); this.ghost.matrixWorldAutoUpdate = false;
    this.stream = new Stream(r, this.ghost, camera);
    // mỗi kiểu lưới là một bản shader: giữ sẵn một tam giác ẩn mỗi kiểu để màn tải mồi luôn, con quái đầu tiên bước ra không phải chờ
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setIndex([0, 1, 2]), s = g.clone();
    s.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(12), 4)); s.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(12), 4));
    const skin = new THREE.SkinnedMesh(s, this.mat), lot = new THREE.BatchedMesh(1, 3, 3, this.mat), many = new THREE.InstancedMesh(g, this.mat, 1);
    skin.bind(new THREE.Skeleton([new THREE.Bone()])); lot.addInstance(lot.addGeometry(g));
    this.seeds = [new THREE.Mesh(g, this.mat), skin, lot, many];
    for (const o of this.seeds) { o.visible = false; this.ghost.add(o); }
  }
  size(w: number, h: number): void {
    if (this.rt?.width === w && this.rt.height === h) return;
    this.rt?.dispose(); this.old?.dispose(); this.laid = 0;
    [this.rt, this.old] = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { format: THREE.RGFormat, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }));
  }
  get texture(): THREE.Texture { return this.rt!.texture; }
  /** bản đồ của khung trước; vừa đổi cỡ thì chưa có, dùng tạm của khung này */
  get past(): THREE.Texture { return (this.laid > 1 ? this.old! : this.rt!).texture; }
  /** Gọi trước khi vẽ cảnh: three sắp ghi dáng mới vào bảng xương, nên đưa bảng kia ra cho nó ghi. */
  begin(): void {
    this.tick++;
    for (const [s, b] of this.bones) {
      if (b.tick !== this.tick - 1) { if (this.tick - b.tick > FORGET) { b.spare.dispose(); this.bones.delete(s); } continue; }
      const t = s.boneTexture as THREE.DataTexture | null;
      if (!t || t.image.width !== b.spare.image.width) { b.spare.dispose(); this.bones.delete(s); continue; }
      s.boneTexture = b.spare; s.boneMatrices = b.spare.image.data as Float32Array; b.spare = t; b.swapped = this.tick;
    }
  }
  /** Gọi sau khi vẽ cảnh. `eye`, `was`: ma trận chiếu của khung này và khung trước, chưa nhích. */
  draw(scene: THREE.Object3D, depth: THREE.Texture, near: number, far: number, eye: THREE.Matrix4, was: THREE.Matrix4): void {
    const { u, ghost, moved, r } = this;
    [this.rt, this.old] = [this.old, this.rt]; this.laid++;
    moved.length = 0; this.look(scene);
    ghost.children.length = 0; ghost.children.push(...this.seeds); for (const m of moved) ghost.children.push(m.twin);
    u.uEye.value.copy(eye); u.uEyeWas.value.copy(was); u.tScene.value = depth; u.uNF.value.set(near * far, far, far - near);
    r.info.render.frame--; // vẫn là khung này: three khỏi tính và gửi lại dáng xương
    this.stream.draw(this.rt);
    for (const m of moved) this.keep(m);
  }
  private look(o: THREE.Object3D): void {
    if (!o.visible) return;
    const d = o as Thing;
    if (d.isMesh ? solid(d.material) || d.userData.drift || d.userData.quick : d.userData.drift || (d.userData.quick && (o as unknown as THREE.Points).isPoints)) this.track(d); // Points, Sprite chỉ đo khi tự khai
    for (let i = 0, c = o.children; i < c.length; i++) this.look(c[i]);
  }
  private track(d: Thing): void {
    let m = this.known.get(d); const { tick } = this;
    if (!m) this.known.set(d, (m = { twin: this.dress(d), was: new THREE.Matrix4(), tick: -1, list: null, version: -1, own: !!(d.userData.drift || d.userData.quick) }));
    const fresh = m.tick !== tick - 1; m.tick = tick;
    if (m.own) { if (fresh) this.keep(m); this.moved.push(m); return; }
    if (d.isSkinnedMesh) {
      let b = this.bones.get(d.skeleton); const t = d.skeleton.boneTexture as THREE.DataTexture | null;
      if (!b) { if (t) this.bones.set(d.skeleton, { spare: copyOf(t), tick, swapped: -1 }); this.keep(m); return; }
      b.tick = tick;
      if (!fresh && b.swapped === tick) this.moved.push(m); else this.keep(m);
      return;
    }
    const rows = rowsOf(d), stir = !!rows && markOf(d) !== m.version && !(m.list && same(rows, m.list.image.data as Float32Array, d.isInstancedMesh ? d.count * 16 : rows.length));
    if (fresh) this.keep(m, !m.list); else if (stir || !same(d.matrixWorld.elements, m.was.elements)) { if (rows && !m.list) this.keep(m); else this.moved.push(m); } else if (rows) m.version = markOf(d);
  }
  /** nhớ chỗ đứng của khung này cho khung sau. `still`: lô chưa thấy món nào dời chỗ, khỏi chép bảng */
  private keep(m: Mover, still = m.own): void {
    const d = m.twin, rows = rowsOf(d), old = m.list;
    // xương tính thẳng ra toạ độ thế giới rồi đổi ngược về của lưới: gộp sẵn hai phép cuối
    if (d.isSkinnedMesh) m.was.multiplyMatrices(d.matrixWorld, d.bindMatrixInverse); else m.was.copy(d.matrixWorld);
    if (!rows || (old && markOf(d) === m.version)) return;
    m.version = markOf(d);
    if (still) return;
    if (old && (old.image.data as Float32Array).length >= rows.length) { (old.image.data as Float32Array).set(rows); old.needsUpdate = true; } else { old?.dispose(); m.list = tableOf(rows); }
  }
  /** Bóng của vật gốc: mọi thứ (lưới, xương, danh sách vẽ) đọc thẳng từ vật gốc, chỉ thay vật liệu. */
  private dress(d: Thing): Thing {
    const twin = Object.create(d) as Thing, { u } = this, { drift, quick } = d.userData as { drift?: Drift; quick?: string }, own = d.material as THREE.ShaderMaterial; let mat = this.mat;
    if (drift) { mat = this.coat(`uniform mat4 uEye, uEyeWas; varying vec4 vNow, vOld; ${drift.vertex}`, frag(drift.on, drift.front)); mat.uniforms = { ...own.uniforms, ...drift.uniforms, ...u } as never; }
    else if (quick) { mat = this.coat(own.vertexShader, flash(own.fragmentShader, quick)); mat.uniforms = { ...own.uniforms, tScene: u.tScene };
      // vật liệu có bản vá (uốn cong mặt đất) hay màu đỉnh: bản đánh dấu phải dựng y như vậy, không thì nằm lệch chỗ
      mat.vertexColors = own.vertexColors; Object.assign(mat.defines, own.defines); if (Object.hasOwn(own, 'onBeforeCompile')) { mat.onBeforeCompile = own.onBeforeCompile; const key = own.customProgramCacheKey(); mat.customProgramCacheKey = () => `${key}|quick`; } }
    if (mat !== this.mat) this.coats.push(mat);
    // màu từng món không dùng tới: bỏ để mọi lô chung một bản shader đã mồi sẵn
    return Object.assign(twin, { material: mat, children: [], parent: this.ghost, castShadow: false, receiveShadow: false, instanceColor: null, _colorsTexture: null, onBeforeRender: () => {
      const m = this.known.get(d)!;
      u.uWas.value = m.was; u.tWas.value = d.isSkinnedMesh ? this.bones.get(d.skeleton)!.spare : m.list; mat.uniformsNeedUpdate = true;
    } });
  }
  dispose(): void {
    for (const b of this.bones.values()) b.spare.dispose(); this.bones.clear();
    this.stream.dispose(); this.rt?.dispose(); this.old?.dispose(); for (const m of [this.mat, ...this.coats]) m.dispose(); (this.seeds[2] as THREE.BatchedMesh).dispose(); (this.seeds[3] as THREE.InstancedMesh).dispose(); (this.seeds[1] as THREE.SkinnedMesh).skeleton.dispose();
  }
}
