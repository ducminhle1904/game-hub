// Vật liệu cây, xe của mẫu trung tâm: sương loãng theo độ cao, đèn đường, tán lá răng cưa.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { HAZE, U } from '../render/paint.ts';

/** Vật liệu khác (cây, xe) dùng chung sương loãng theo độ cao và đèn đường. */
export function dressed(m: THREE.MeshStandardMaterial, key: string, tint = 1.06, glow = '', head = ''): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 w = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    w = instanceMatrix * w;
  #endif
    vAt = (modelMatrix * w).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform float uNight, uHaze, uSnow; uniform sampler2D uLampMap; uniform float uLampK;\n${head}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif (uSnow > .001) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .84, .9), uSnow * .85 * smoothstep(.45, .8, transformDirectionByInverseViewMatrix(normal, viewMatrix).y));\nif (uNight > .01) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .36) * texture2D(uLampMap, vAt.xz * uLampK + .5).r * exp(-max(vAt.y - .3, 0.) * .2) * uNight * 1.5;\n${glow}`).replace('#include <fog_fragment>', HAZE);
  };
  m.customProgramCacheKey = () => `troi-${key}`;
  return vivid(m, tint);
}
/** Tán lá: mép răng cưa và đốm sáng tối theo cụm lá, khỏi thêm tam giác. Xa thì tắt dần. */
export const LEAF_HEAD = `float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
export const LEAF = `{ float px = length(fwidth(vAt)), near = 1. - smoothstep(.03, .11, px); if (near > 0. && vColor.a > .3 && vColor.a < .7) { float a = n3(vAt * 5.5), b = n3(vAt * 13.), e = abs(dot(normal, normalize(vViewPosition)));
  if (e < near * (.18 + .5 * b) * step(.25, b)) discard; diffuseColor.rgb *= mix(1., (.72 + .4 * a) * (.8 + .4 * b), near); normal = normalize(normal + (vec3(a, b, n3(vAt * 9. + 5.)) - .5) * .9 * near); } }`;

