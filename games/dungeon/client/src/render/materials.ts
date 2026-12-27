// Vật liệu của cảnh: viền bắt sáng, tối phòng chưa vào, tối chân tường, hạ và khoét tường che người.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { DITHER_MAIN, DITHER_PARS, LOWER_PARS, LOWER_VERT, U } from './cutaway.ts';

export const FIELD_PARS = /* glsl */ `
uniform sampler2D uField; uniform vec4 uFieldBox;
vec3 roomShade(vec3 c, vec3 wp){
  vec4 f = texture2D(uField, (wp.xz - uFieldBox.xy) * uFieldBox.zw);
  c *= 1. - f.g * .5 * (1. - smoothstep(.02, 1.7, wp.y));
  return mix(c * vec3(.16, .17, .3), c, f.r);
}`;

export function patch<M extends THREE.MeshStandardMaterial>(m: M, wall: boolean, rim = 0.16): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.uField = U.field; s.uniforms.uFieldBox = U.fieldBox;
    s.uniforms.uMe = U.me; s.uniforms.uHeroes = U.heroes; s.uniforms.uCamDir = U.camDir; s.uniforms.uHeroView = U.heroView; s.uniforms.uHold = U.hold;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; varying float vCap;\n${wall ? LOWER_PARS : ''}`)
      .replace('#include <project_vertex>', wall ? `vCap = 0.;\n${LOWER_VERT}` : `vCap = 0.;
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
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; varying float vCap;\n${FIELD_PARS}\n${DITHER_PARS}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DITHER_MAIN}`)
      .replace('#include <opaque_fragment>', `float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
outgoingLight += vec3(.45, .55, 1.) * rimK * ${rim.toFixed(2)} * (.2 + diffuseColor.rgb);
// mặt cắt của tường đã hạ: sẫm lại để đọc ra là mặt cắt
outgoingLight = mix(outgoingLight, vec3(.05, .045, .09), vCap * .78);
outgoingLight = roomShade(outgoingLight, vWp);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `dg${wall ? 1 : 0}${rim}`;
  return m;
}
export const surface = (p: THREE.MeshStandardMaterialParameters, wall = false): THREE.MeshStandardMaterial =>
  vivid(patch(new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0, ...p }), wall), 1.3);

/** Vật liệu chung cho hình dựng bằng code (tô màu đỉnh), sống suốt trang nên không tính vào tài nguyên của tầng. */
export const MAT = {
  solid: surface({ vertexColors: true }),
  wall: surface({ vertexColors: true }, true),
  metal: surface({ vertexColors: true, roughness: 0.34, metalness: 0.55 }),
  wallMetal: surface({ vertexColors: true, roughness: 0.34, metalness: 0.55 }, true),
};
/** Khối tự phát sáng, k lớn hơn 1 thì bloom bắt. */
const glows = new Map<string, THREE.MeshBasicMaterial>();
export function glow(color: number, k = 1.6): THREE.MeshBasicMaterial {
  const key = `${color}|${k}`;
  let m = glows.get(key);
  if (!m) glows.set(key, (m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })));
  return m;
}
