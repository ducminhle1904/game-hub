// Ánh sáng đi qua nước: vật dưới mặt nước mất dần màu đỏ rồi ngả sang màu nước theo quãng đường sáng đi (Beer-Lambert).
// Chèn vào vật liệu của vật chìm nên nước không cần thêm lượt vẽ.
import * as THREE from 'three';
import { DIORAMA_R } from '../sim/island.ts';

export const SEA = {
  /** hệ số hấp thụ mỗi mét cho R, G, B */ seAbs: { value: new THREE.Vector3(0.35, 0.07, 0.05) },
  /** màu nước sâu nhìn vào, đã nhân sáng theo giờ */ seDeep: { value: new THREE.Color(0x0f6f80) },
  /** màu tán xạ ở chỗ nông (ngọc), và độ đục mỗi mét đường sáng đi */ seShal: { value: new THREE.Color(0x22c4bc) }, seTurb: { value: 0.16 },
  /** độ cao sóng vỗ leo lên bãi, m */ seRun: { value: 0.08 },
  seT: { value: 0 }, /** 0 = tắt (sa bàn, chuyển đảo) */ seK: { value: 0 },
};
/** Sóng vỗ (swash): mực nước sát bờ dâng rồi rút; pha đổi chậm dọc bờ để không vỗ cùng một lúc. Nước và cát ướt dùng chung. */
export const SWASH_GLSL = `
float swashPhase(vec2 p, float t){ return t * 1.05 + 2.2 * sin(p.x * .19 + p.y * .13) + 1.3 * sin(p.y * .31 - p.x * .11); }`;
/** `vec3 undersea(vec3 col, vec3 world)`: màu của điểm world (y < 0) sau khi nhìn qua nước. */
export const SEA_GLSL = `
uniform vec3 seAbs, seDeep, seShal; uniform float seT, seK, seTurb;
vec3 undersea(vec3 col, vec3 w){
  if (w.y > 0. || seK <= 0.) return col;
  vec3 v = cameraPosition - w;
  // tia nhìn gãy khúc khi vào nước (n = 1,33) nên trong nước không bao giờ xiên quá 49 độ
  float s = clamp(v.y / length(v), 0., 1.), c = sqrt(1. - (1. - s * s) / 1.769);
  float path = -w.y * (1. + 1. / c);
  vec3 t = exp(-seAbs * min(path, 60.));
  float k = 1. - exp(-path * seTurb);
  vec3 water = col * t * (1. - .45 * k) + mix(seShal, seDeep, smoothstep(1.5, 11., path)) * k;
  // gần vành đĩa đảo, đáy (−7 m) và đáy ngoài (−11 m) cùng tan về màu nước sâu để không lộ ranh
  water = mix(water, seDeep, smoothstep(${(DIORAMA_R - 16).toFixed(1)}, ${(DIORAMA_R - 1).toFixed(1)}, length(w.xz)));
  return mix(col, water, seK);
}`;
/** Dời `vec3 r` (điểm thế giới) theo khúc xạ; bóng dưới đáy phải dùng chung không thì bị đáy che mất. */
export const REFRACT_GLSL = `if (r.y < 0.) { r.y *= mix(1., .75, seK);
  r.xz += seK * min(.045, -r.y * .06) * vec2(sin(r.z * 2.3 + seT * 1.7), cos(r.x * 2.1 + seT * 1.4)); }`;
/** Gọi trong onBeforeCompile của vật liệu three chuẩn; nhớ thêm khoá vào customProgramCacheKey. */
export function sink(s: THREE.WebGLProgramParametersWithUniforms): void {
  if (s.fragmentShader.includes('vSea')) return; // vật liệu vừa có vân nắng vừa được bên khác gọi: chỉ chèn một lần
  Object.assign(s.uniforms, SEA);
  s.vertexShader = 'varying vec3 vSea;\nuniform float seT, seK;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 q = vec4(transformed, 1.);
#ifdef USE_BATCHING
q = batchingMatrix * q;
#endif
#ifdef USE_INSTANCING
q = instanceMatrix * q;
#endif
vSea = (modelMatrix * q).xyz;
// khúc xạ rẻ: vật chìm trông nông hơn thật (1/1,33) và lung linh vài phân theo sóng; phần trên mặt nước đứng yên
if (seK > 0. && vSea.y < 0.) {
  vec3 r = vSea; ${REFRACT_GLSL}
  gl_Position = projectionMatrix * viewMatrix * vec4(r, 1.);
} }`);
  s.fragmentShader = `varying vec3 vSea;\n${SEA_GLSL}\n` + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = undersea(outgoingLight, vSea);\n#include <opaque_fragment>');
}
