// Vân nắng trên đáy nông và chân cọc: chèn vào vật liệu chuẩn, chỉ tác động dưới mặt nước.
import * as THREE from 'three';
import { lampLit } from './lamps.ts';
import { ATMOS } from './atmos.ts';
import { SKY } from './skylight.ts';
import { SEA, SWASH_GLSL, sink } from './undersea.ts';

export const CAUSTIC = { uCauT: { value: 0 }, uCauK: { value: 1 } };

export function caustics(m: THREE.Material): void {
  if (m.userData.caustic) return;
  m.userData.caustic = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, CAUSTIC);
    lampLit(s);
    sink(s);
    Object.assign(s.uniforms, { uCauSun: { value: ATMOS.light }, skNight: SKY.skNight, skLit: SKY.skLit, seRun: SEA.seRun });
    s.vertexShader = 'varying vec3 vCau;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
vCau = (modelMatrix * vec4(transformed, 1.)).xyz;`);
    s.fragmentShader = `uniform float uCauT, uCauK, seRun; uniform vec3 uCauSun; varying vec3 vCau;\n${SWASH_GLSL}\n` + s.fragmentShader.replace('uniform float skNight, skLit;', '').replace('#include <color_fragment>', `#include <color_fragment>
if (vCau.y < 0. && vCau.y > -5.) {
  // vân đổ xiên theo hướng nắng: càng sâu càng lệch; khúc xạ giữ góc trong nước dưới 49 độ
  vec2 lean = uCauSun.xz / max(uCauSun.y, .5);
  vec2 p = (vCau.xz - lean * vCau.y * .6) * 2.1;
  float a = sin(p.x + 1.6 * sin(p.y * .7 + uCauT * .9)), b = sin(p.y - 1.5 * sin(p.x * .8 - uCauT * .7));
  float c = pow(1. - abs(a + b) * .5, 7.);
  diffuseColor.rgb += (diffuseColor.rgb * .8 + .06) * c * uCauK * smoothstep(0., -.18, vCau.y) * exp(vCau.y * .45);
} else if (vCau.y >= 0. && vCau.y < .2) {
  // cát ướt: sẫm ngay khi sóng rút rồi khô dần (khoảng 3 giây)
  float th = swashPhase(vCau.xz, uCauT), need = clamp(vCau.y / max(seRun, .01) * 2. - 1., -1., 1.);
  float since = vCau.y > seRun ? 99. : mod(th - (3.14159 - asin(need)), 6.28319) / 1.05;
  diffuseColor.rgb *= 1. - .32 * exp(-since / 2.5);
}`);
  };
  m.customProgramCacheKey = () => 'caustic';
}
