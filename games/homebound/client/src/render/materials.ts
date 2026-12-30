// Vật liệu chung của cảnh: uốn cong, bù độ tươi, đung đưa, đèn thở, và đưa GLB về hình phẳng để gộp.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { bend, bendPoint } from './bend.ts';
import { BEND } from '../../../shared/config.ts';

/** t: giây; night, storm: 0..1. Mọi shader của cảnh dùng chung, Stage.update ghi. */
/** 1 ở mức high (Gfx.render ghi): cỏ dày, sống hơn */
export const FINE = { value: 1 };
export const U = { t: { value: 0 }, night: { value: 0 }, storm: { value: 0 } };

/** vá begin_vertex và khai báo đầu shader, giữ khoá chương trình riêng */
export function patch<M extends THREE.Material>(m: M, key: string, fn: (s: THREE.WebGLProgramParametersWithUniforms) => void): M {
  m.onBeforeCompile = (s) => fn(s);
  m.customProgramCacheKey = () => key;
  return m;
}
export const solid = (o: THREE.MeshStandardMaterialParameters = {}, color = 1.22): THREE.MeshStandardMaterial =>
  vivid(bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, ...o })), color);

// Gốc đứng yên, biên độ theo bình phương độ cao; pha theo chỗ đứng nên không cây nào lắc trùng cây nào.
const swayCode = (amp: number) => `#include <begin_vertex>
#ifdef USE_BATCHING
{ float ph = batchingMatrix[3].x * .37 + batchingMatrix[3].z * .53; float h = max(position.y, 0.); float a = ${amp.toFixed(4)} * h * h;
  float g = 1. + 2.5 * uStorm, f = uT * (1.15 + 1.6 * step(.5, uStorm));
  transformed.x += (sin(f + ph + h * .6) + .35 * sin(uT * 2.7 + ph * 2.)) * a * g; transformed.z += cos(uT * .9 + ph * 1.3 + h * .5) * a * g;
  transformed.xz += (inverse(mat3(batchingMatrix)) * vec3(.82, 0., .57)).xz * a * 5. * uStorm; } // bão: rạp theo gió
#endif`;
const addSway = (amp: number) => (s: THREE.WebGLProgramParametersWithUniforms) => {
  s.uniforms.uT = U.t; s.uniforms.uStorm = U.storm;
  s.vertexShader = `uniform float uT, uStorm;\n${s.vertexShader.replace('#include <begin_vertex>', swayCode(amp))}`;
};
/** cây đung đưa; trả cả vật liệu bóng để bóng lắc theo, không sinh vân trên tán */
export function swaying(amp: number): { mat: THREE.MeshStandardMaterial; depth: THREE.MeshDepthMaterial } {
  const mat = solid();
  const inner = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => { inner.call(mat, s, r); addSway(amp)(s); };
  mat.customProgramCacheKey = () => `${key}|sway${amp}`;
  return { mat, depth: patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), `swayDepth${amp}`, addSway(amp)) };
}
/** bóng đèn của cây: sáng dần theo đêm và thở lệch pha. Đỉnh tô trắng, màu ở vật liệu. */
export function breathing(color: number, amp: number): THREE.MeshBasicMaterial {
  return bend(patch(new THREE.MeshBasicMaterial({ color, vertexColors: true }), `breathe${amp}`, (s) => {
    addSway(amp)(s); s.uniforms.uNight = U.night;
    s.vertexShader = `varying float vPh;\n${s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_BATCHING
vPh = batchingMatrix[3].x * .71 + batchingMatrix[3].z * .43;
#endif`)}`;
    s.fragmentShader = `uniform float uT, uNight; varying float vPh;\n${s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= (.85 + 1.9 * uNight) * (1. + (.12 + .2 * uNight) * sin(uT * 1.6 + vPh));`)}`;
  }));
}

/** Gộp mọi mesh dưới `node` thành một hình float (bỏ lượng tử hoá của meshopt), gốc tại gốc của cảnh GLB (mọi node trong thư viện đều đặt tại gốc; biến đổi của node là phần giải lượng tử). */
export function bake(node: THREE.Object3D, out: THREE.BufferGeometry[] = []): THREE.BufferGeometry[] {
  node.updateWorldMatrix(true, true);
  node.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const src = o.geometry as THREE.BufferGeometry, pos = src.attributes.position, nor = src.attributes.normal, col = src.attributes.color, n = pos.count;
    const tint = (o.material as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1);
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      P.set([pos.getX(i), pos.getY(i), pos.getZ(i)], i * 3);
      N.set(nor ? [nor.getX(i), nor.getY(i), nor.getZ(i)] : [0, 1, 0], i * 3);
      C.set(col ? [col.getX(i) * tint.r, col.getY(i) * tint.g, col.getZ(i) * tint.b] : [tint.r, tint.g, tint.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setIndex(src.index ? Array.from(src.index.array) : [...Array(n).keys()]);
    g.applyMatrix4(o.matrixWorld);
    out.push(g);
  });
  return out;
}
/** hình thay thế khi model chưa có: trụ lục giác w x h, tô một màu, gốc ở đáy */
export function block(w: number, h: number, color: number, y = 0): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(w * 0.4, w * 0.5, h, 7).translate(0, h / 2 + y, 0).toNonIndexed();
  g.computeVertexNormals(); g.deleteAttribute('uv');
  const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.setIndex([...Array(a.length / 3).keys()]);
  return g;
}

// ── Loại món theo ô cho các BatchedMesh: ngoài khung nhìn hoặc khuất sau chân trời cong thì bỏ, xa thì đổi bản thưa ──
export interface CullPart { mesh: THREE.BatchedMesh; id: number; near: number; far: number }
/** x, y, z: tâm khối; rad: bán kính; hide: quãng bỏ hẳn; lod: quãng đổi bản thưa */
export interface CullItem { x: number; y: number; z: number; rad: number; hide: number; lod: number; parts: CullPart[] }
interface Kept extends CullItem { far: boolean; on: boolean }
interface Cell { x: number; z: number; y: number; r: number; top: number; items: Kept[]; on: boolean }
const CELL = 24, SHADOW = 48;
export class Culler {
  private cells = new Map<string, Cell>();
  private list: Cell[] = [];
  private frustum = new THREE.Frustum();
  private vp = new THREE.Matrix4();
  private sphere = new THREE.Sphere();
  private eye = new THREE.Vector3();
  add(it: CullItem): void {
    const i = Math.floor(it.x / CELL), k = Math.floor(it.z / CELL), key = `${i},${k}`;
    let c = this.cells.get(key);
    if (!c) { c = { x: (i + 0.5) * CELL, z: (k + 0.5) * CELL, y: it.y, r: 0, top: -99, items: [], on: true }; this.cells.set(key, c); this.list.push(c); }
    c.items.push({ ...it, far: false, on: true });
    c.top = Math.max(c.top, it.y + it.rad);
    c.r = Math.max(c.r, Math.hypot(it.x - c.x, it.z - c.z, it.y - c.y) + it.rad);
  }
  attach(mesh: THREE.BatchedMesh): void {
    mesh.perObjectFrustumCulled = false; mesh.sortObjects = false; mesh.frustumCulled = false;
    const self = this;
    mesh.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
      self.run(camera);
      THREE.BatchedMesh.prototype.onBeforeRender.call(this, renderer, scene, camera, geometry, material, group);
    };
    mesh.onBeforeShadow = function (...a: Parameters<THREE.BatchedMesh['onBeforeShadow']>) {
      self.run(null);
      THREE.BatchedMesh.prototype.onBeforeShadow.apply(this, a);
    };
  }
  /** camera null: lượt vẽ bóng, chỉ lấy quanh người chơi */
  private run(camera: THREE.Camera | null): void {
    const eye = this.eye;
    if (camera) { eye.setFromMatrixPosition(camera.matrixWorld); this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    const own = Math.sqrt(Math.max(0, eye.y + 3) / BEND) + 8;
    for (const c of this.list) {
      const d = Math.hypot(c.x - eye.x, c.z - eye.z), near = Math.max(0, d - c.r);
      let on = near < own + Math.sqrt(Math.max(0, c.top + 3) / BEND) && (camera !== null || near < SHADOW);
      // độ cong chênh nhau trong một ô nên nới bán kính theo quãng
      if (on && camera) on = this.seen(c.x, c.y, c.z, c.r + 2 * BEND * d * c.r);
      if (!on && !c.on) continue;
      c.on = on;
      for (const it of c.items) {
        const dist = Math.hypot(it.x - eye.x, it.z - eye.z);
        let shown = on && dist < it.hide && (camera !== null || dist < SHADOW);
        if (shown && camera) shown = dist - it.rad < own + Math.sqrt(Math.max(0, it.y + it.rad + 3) / BEND) && this.seen(it.x, it.y, it.z, it.rad);
        const far = it.far ? dist > it.lod - 3 : dist > it.lod + 3, swap = far !== it.far, show = shown !== it.on;
        if (!swap && !show) continue;
        for (const p of it.parts) {
          if (show) p.mesh.setVisibleAt(p.id, shown);
          if (swap) p.mesh.setGeometryIdAt(p.id, far ? p.far : p.near);
        }
        it.far = far; it.on = shown;
      }
    }
  }
  private seen(x: number, y: number, z: number, r: number): boolean {
    this.sphere.center.set(x, y, z); bendPoint(this.sphere.center, this.eye); this.sphere.radius = r;
    return this.frustum.intersectsSphere(this.sphere);
  }
}
