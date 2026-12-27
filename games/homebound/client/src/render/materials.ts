// Vật liệu chung của cảnh: uốn cong, bù độ tươi, đung đưa, đèn thở, và đưa GLB về hình phẳng để gộp.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { bend } from './bend.ts';

/** t: giây; night: 0..1. Mọi shader của cảnh dùng chung, Stage.update ghi. */
export const U = { t: { value: 0 }, night: { value: 0 } };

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
  transformed.x += (sin(uT * 1.15 + ph + h * .6) + .35 * sin(uT * 2.7 + ph * 2.)) * a; transformed.z += cos(uT * .9 + ph * 1.3 + h * .5) * a; }
#endif`;
const addSway = (amp: number) => (s: THREE.WebGLProgramParametersWithUniforms) => {
  s.uniforms.uT = U.t;
  s.vertexShader = `uniform float uT;\n${s.vertexShader.replace('#include <begin_vertex>', swayCode(amp))}`;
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
