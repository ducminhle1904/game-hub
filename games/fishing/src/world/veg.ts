// Vật liệu cây cỏ (đung đưa trong vertex shader) và hoa dựng bằng code. Cây, bụi, cỏ, đá ở flora.ts.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { lampLit } from './lamps.ts';
import { merge, paint, place } from '@hub/core/render/geometry.ts';

/** gắn trọng số đung đưa theo độ cao */
export function sway(g: THREE.BufferGeometry, fn: (y: number, x: number, z: number) => number): THREE.BufferGeometry {
  const p = g.attributes.position, w = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) w[i] = fn(p.getY(i), p.getX(i), p.getZ(i));
  g.setAttribute('sway', new THREE.BufferAttribute(w, 1));
  return g;
}
/** biên độ lay, world/ chỉnh theo gió */
export const WIND = { value: 1 };
export function vegMaterial(time: { value: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = time; s.uniforms.uW = WIND;
    lampLit(s);
    s.fragmentShader = 'varying float vLeaf;\n' + s.fragmentShader;
    s.vertexShader = 'attribute float sway; uniform float uT, uW; varying float vLeaf;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
// bản instance: pha theo gốc bản trong thế giới, gió đẩy theo hướng thế giới dù bản xoay
#ifdef USE_BATCHING
vec2 at = batchingMatrix[3].xz;
#else
vec2 at = position.xz;
#endif
float ph = at.x * .31 + at.y * .23, sw = sway * uW;
vec3 wd = vec3((sin(uT * 1.25 + ph) + .35 * sin(uT * 2.9 + ph * 3.)) * sw * .13, sin(uT * 2.2 + ph * 4. + position.x * 2.) * sw * .045, cos(uT * 1.05 + ph * 1.4) * sw * .09);
#ifdef USE_BATCHING
wd = (wd * mat3(batchingMatrix)) / dot(batchingMatrix[0].xyz, batchingMatrix[0].xyz);
#endif
transformed += wd;
// lá (ngả xanh) cho nắng xuyên qua; thân, đá, cánh hoa thì không
vLeaf = .75 * smoothstep(1.05, 1.3, vColor.g / max(vColor.r, .001));`);
  };
  m.defines = { ...m.defines, LEAFY: 'vLeaf' };
  return vivid(m, 1.1);
}
export function flower(x: number, y: number, z: number, hex: number, rand: () => number): THREE.BufferGeometry {
  const h = 0.14 + rand() * 0.14, P: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283, p = (q: number, r: number) => [Math.cos(q) * r, 0, Math.sin(q) * r];
    P.push(0, 0, 0, ...p(a + 0.55, 0.085), ...p(a - 0.55, 0.085));
  }
  const petals = new THREE.BufferGeometry();
  petals.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const head = merge([paint(petals, hex, 0.1, rand), place(paint(new THREE.OctahedronGeometry(0.03), 0xffd23f), 0, 0.012, 0)]);
  place(head, x, y + h, z, rand() * 6, 1, (rand() - 0.5) * 0.5);
  const stem = new THREE.BufferGeometry();
  stem.setAttribute('position', new THREE.Float32BufferAttribute([x - 0.012, y, z, x + 0.012, y, z, x, y + h, z], 3));
  return sway(merge([head, paint(stem, 0x3f8f3a)]), (py) => Math.max(0, py - y) * 0.35);
}
