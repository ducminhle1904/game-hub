// Ánh đèn ấm quanh đèn lồng, đuốc: tính trong shader từ danh sách vị trí của đảo, không tốn PointLight hay draw call.
import * as THREE from 'three';
import type { Lamp as Halo } from '@hub/core/render/post.ts';

const MAX = 20;
type Lamp = readonly [x: number, y: number, z: number, radius: number];
const uniforms = { uLamp: { value: new Float32Array(MAX * 4) }, uLampN: { value: 0 }, uLampK: { value: 0 } };

/** quầng sáng quanh đèn cho hậu kỳ (`air.extra`): một mảng dùng chung, sửa tại chỗ khi đổi đảo */
export const HALOS: Halo[] = [];
const WARM = new THREE.Color(1, 0.62, 0.3);

export function setLamps(list: readonly Lamp[]): void {
  HALOS.length = 0;
  for (const [x, y, z] of list.slice(0, MAX)) HALOS.push({ position: new THREE.Vector3(x, y, z), color: WARM, intensity: 0, distance: 2.6 });
  uniforms.uLamp.value.set(list.slice(0, MAX).flat());
  uniforms.uLampN.value = Math.min(MAX, list.length);
}
/** ban ngày 0 */
export const setLampK = (k: number) => { uniforms.uLampK.value = k; for (const h of HALOS) h.intensity = k * 1.6; };

/** chèn vào MeshStandardMaterial trong onBeforeCompile */
export function lampLit(s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }): void {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = 'varying vec3 vLampW;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
vec4 lampW = vec4(transformed, 1.);
#ifdef USE_BATCHING
lampW = batchingMatrix * lampW;
#endif
vLampW = (modelMatrix * lampW).xyz;`);
  s.fragmentShader = `uniform vec4 uLamp[${MAX}]; uniform int uLampN; uniform float uLampK; varying vec3 vLampW;\n` + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uLampK > 0.) {
  float lampS = 0.;
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uLampN) break;
    vec3 d = uLamp[i].xyz - vLampW;
    float r = length(d), a = 1. - r / uLamp[i].w;
    if (a > 0.) lampS += a * a * (.4 + .6 * max(dot(normal, normalize((viewMatrix * vec4(d, 0.)).xyz)), 0.));
  }
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .76, .46) * (.75 * (1. - exp(-lampS / .75))) * uLampK;
}`);
}
