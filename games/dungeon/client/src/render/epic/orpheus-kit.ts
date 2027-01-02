// Đồ nghề chung cho hình của Orpheus: lưới instanced rỗng khi rảnh (không tốn lệnh vẽ, shader vẫn được mồi).
import * as THREE from 'three';
import { fadeOver } from '../tele.ts';

export interface Bank { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; attr: THREE.InstancedBufferAttribute[]; mat: THREE.ShaderMaterial }

export const NOISE = `float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1.)), f.x), f.y); }`;

/** `vert` phải gán `vec4 wp` (toạ độ thế giới) và `gl_Position`; `n` bản, mỗi tên trong `names` là một vec4 mỗi bản. */
export function bank(base: THREE.BufferGeometry, n: number, names: string[], vert: string, frag: string, uniforms: Record<string, THREE.IUniform> = {}, order = 3): Bank {
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  for (const [k, a] of Object.entries(base.attributes)) geo.setAttribute(k, a);
  const attr = names.map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; });
  geo.instanceCount = 0;
  const head = names.map((k) => `attribute vec4 ${k};`).join(' ');
  const mat = fadeOver(new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, ...uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float uT; ${head}\n${NOISE}\n${vert}`, fragmentShader: `uniform float uT;\n${NOISE}\n${frag}`,
  }), 'wp.xyz');
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = order;
  return { mesh, geo, attr, mat };
}

export function commit(b: Bank, count: number): void {
  b.geo.instanceCount = count;
  if (count) for (const a of b.attr) a.needsUpdate = true;
}
