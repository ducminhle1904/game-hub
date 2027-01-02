// Vật liệu của cảnh: viền bắt sáng, tối phòng chưa vào, tối chân tường, hạ và khoét tường che người.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { gloss, type Gloss } from '@hub/core/render/mirror.ts';
import { moonLit } from './moon.ts';
import { STONE } from './stone.ts';
import { DITHER_MAIN, DITHER_PARS, LOWER_PARS, lowerVert, U } from './cutaway.ts';

export const FIELD_PARS = /* glsl */ `
uniform sampler2D uField; uniform vec4 uFieldBox; uniform vec3 uUnseen;
vec3 roomShade(vec3 c, vec3 wp){
  vec4 f = texture2D(uField, (wp.xz - uFieldBox.xy) * uFieldBox.zw);
  c *= 1. - f.g * .5 * (1. - smoothstep(.02, 1.7, wp.y));
  return mix(c * uUnseen, c, f.r);
}`;

/** uniform mà FIELD_PARS cần, cho shader tự viết */
export const FIELD_UNI = { uField: U.field, uFieldBox: U.fieldBox, uUnseen: U.unseen };

export type Wall = boolean | 'rim' | 'brick';
/** wall: hạ khi che người; 'rim' = cây rìa của rừng, hạ theo cả cạnh phòng; 'brick' = tường, cột xây. keep: phần điểm ảnh còn vẽ, dưới 1 là chấm thưa nhìn xuyên được */
export function patch<M extends THREE.MeshStandardMaterial>(m: M, wall: Wall, rim = 0.16, keep = 1): M {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, FIELD_UNI); s.uniforms.uRim = U.rim; s.uniforms.uCap = U.cap; s.uniforms.uTime = U.time;
    s.uniforms.uMe = U.me; s.uniforms.uHeroes = U.heroes; s.uniforms.uCamDir = U.camDir; s.uniforms.uHeroView = U.heroView; s.uniforms.uHold = U.hold; s.uniforms.uSolid = U.solid; s.uniforms.uSift = U.sift;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; varying float vCap;\n${wall ? LOWER_PARS : ''}${wall === 'rim' ? 'uniform float uTime;' : ''}`)
      .replace('#include <project_vertex>', wall ? `vCap = 0.;\n${lowerVert(wall)}` : `vCap = 0.;
#include <project_vertex>
vec4 wpC = vec4(transformed, 1.0);
#ifdef USE_BATCHING
wpC = batchingMatrix * wpC;
#endif
#ifdef USE_INSTANCING
wpC = instanceMatrix * wpC;
#endif
vWp = (modelMatrix * wpC).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; varying float vCap; uniform vec3 uRim, uCap;\n${FIELD_PARS}\n${DITHER_PARS}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${keep < 1 ? DITHER_MAIN.replace('keep = 1.', `keep = ${keep.toFixed(2)}`) : DITHER_MAIN}`)
      .replace('#include <opaque_fragment>', `float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
outgoingLight += uRim * rimK * ${rim.toFixed(2)} * (.2 + diffuseColor.rgb);
// mặt cắt của tường đã hạ: sẫm lại để đọc ra là mặt cắt
outgoingLight = mix(outgoingLight, uCap, vCap * ${wall === 'rim' ? '.3' : '.78'}); // cây rìa có vân gỗ riêng, phủ ít thôi kẻo mất
outgoingLight = roomShade(outgoingLight, vWp);
#include <opaque_fragment>`);
    moonLit(s);
  };
  m.customProgramCacheKey = () => `dg${wall === 'rim' ? 2 : wall === 'brick' ? 3 : wall ? 1 : 0}${rim}${keep < 1 ? keep : ''}`;
  return m;
}
/**
 * Độ hạt của mặt đá, mặt gỗ dựng bằng code: nhám và nghiêng nhẹ theo toạ độ thế giới, nên ánh đuốc vỡ thành đốm li ti thay vì một mảng bóng phẳng. Chỉ đổi cách bắt sáng, không đổi màu.
 * Đồ đã có vân đá (`stone`) thì khỏi. Hạt nhỏ hơn điểm ảnh thì tự tắt, mức Thấp bỏ hẳn nhánh này.
 */
export function grit<M extends THREE.MeshStandardMaterial>(m: M, rough = 0.16, tilt = 0.09): M {
  const patch = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    patch.call(m, s, r);
    s.uniforms.uStone = STONE;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uStone;
vec3 gritH(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx) - .5; }
vec3 gritN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); const vec2 e = vec2(0., 1.);
  return mix(mix(mix(gritH(i), gritH(i + e.yxx), f.x), mix(gritH(i + e.xyx), gritH(i + e.yyx), f.x), f.y), mix(mix(gritH(i + e.xxy), gritH(i + e.yxy), f.x), mix(gritH(i + e.xyy), gritH(i + e.yyy), f.x), f.y), f.z); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float gritK = uStone * clamp(1.6 - length(fwidth(vWp)) * 11., 0., 1.); vec3 gritV = vec3(0.);
if (gritK > 0.) { gritV = (gritN(vWp * 3.1) * .6 + gritN(vWp * 8.7 + 5.) * .7) * gritK; roughnessFactor = clamp(roughnessFactor + gritV.x * ${(rough * 2).toFixed(3)}, .08, 1.); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize(normal + (viewMatrix * vec4(gritV, 0.)).xyz * ${(tilt * 2).toFixed(3)});`);
  };
  m.customProgramCacheKey = () => `${key}|grit${rough},${tilt}`;
  return m;
}
export const surface = (p: THREE.MeshStandardMaterialParameters, wall: Wall = false, fresh = 1.3): THREE.MeshStandardMaterial =>
  vivid(patch(new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0, ...p }), wall), fresh);

/** Vật liệu chung cho hình dựng bằng code (tô màu đỉnh), sống suốt trang nên không tính vào tài nguyên của tầng. */
export const MAT = {
  solid: grit(surface({ vertexColors: true })),
  wall: grit(surface({ vertexColors: true }, true)),
  metal: surface({ vertexColors: true, roughness: 0.34, metalness: 0.55 }),
  wallMetal: surface({ vertexColors: true, roughness: 0.34, metalness: 0.55 }, true),
  /** tán cây đang che quái */ thin: vivid(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0 }), false, 0.16, 0.3), 1.3),
};
/** bản sao có mặt bóng; `clone()` không chép hook nên phải tự chép */
export function shiny(m: THREE.Material, o: Gloss): THREE.Material {
  const c = (m as THREE.MeshStandardMaterial).clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;
  return gloss(c, o);
}
/** Khối tự phát sáng, k lớn hơn 1 thì bloom bắt. */
const glows = new Map<string, THREE.MeshBasicMaterial>();
export function glow(color: number, k = 1.6): THREE.MeshBasicMaterial {
  const key = `${color}|${k}`;
  let m = glows.get(key);
  if (!m) glows.set(key, (m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })));
  return m;
}
