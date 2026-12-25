// Vân nắng trên đáy nông và chân cọc: chèn vào vật liệu chuẩn, chỉ tác động dưới mặt nước.
import * as THREE from 'three';
import { lampLit } from './lamps.ts';

export const CAUSTIC = { uCauT: { value: 0 }, uCauK: { value: 1 } };

export function caustics(m: THREE.Material): void {
  if (m.userData.caustic) return;
  m.userData.caustic = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, CAUSTIC);
    lampLit(s);
    s.vertexShader = 'varying vec3 vCau;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
vCau = (modelMatrix * vec4(transformed, 1.)).xyz;`);
    s.fragmentShader = 'uniform float uCauT, uCauK; varying vec3 vCau;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
if (vCau.y < 0. && vCau.y > -3.5) {
  vec2 p = vCau.xz * 2.1 + vCau.y * .7;
  float a = sin(p.x + 1.6 * sin(p.y * .7 + uCauT * .9)), b = sin(p.y - 1.5 * sin(p.x * .8 - uCauT * .7));
  float c = pow(1. - abs(a + b) * .5, 7.);
  diffuseColor.rgb += (diffuseColor.rgb * .8 + .06) * c * uCauK * smoothstep(0., -.18, vCau.y) * smoothstep(-3.5, -1.2, vCau.y);
}`);
  };
  m.customProgramCacheKey = () => 'caustic';
}
