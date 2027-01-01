// Nước phẳng (suối, hồ, vũng): gợn trôi theo dòng, soi trời ở mọi mức, soi cảnh ở mức có `mirror`. Biển có sóng thì xem fishing/src/world/water.ts.
import * as THREE from 'three';
import { MIRROR_GLSL, PAST } from '@hub/core/render/mirror.ts';
import { MIRROR_TOWERS, MIRROR_U } from './paint.ts';

/** giây; mỗi khung cộng `dt` */ export const waterTime = { value: 0 };
export interface Water {
  /** màu nước khi nhìn thẳng xuống */ color: number; /** độ gợn: 0 = lặng như gương, 0,03 = suối, 0,08 = gió mạnh */ ripple: number;
  /** nước trôi theo x, z, m/s */ flow: [number, number]; /** soi được vật cách bao xa, mét */ far: number;
}
/** Dùng cho lưới nằm ngang. Lưới nên `castShadow = false`. */
export function waterMaterial(o: Water): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.14 }), f = (v: number) => v.toFixed(4);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, PAST, MIRROR_U, { uT: waterTime });
    s.vertexShader = `varying vec3 vW;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;')}`;
    s.fragmentShader = `${MIRROR_GLSL}
${MIRROR_TOWERS}
uniform float uT; varying vec3 vW;
float wn(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3. - 2. * q); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5); return mix(mix(h.x, h.y, q.x), mix(h.z, h.w, q.x), q.y); }
float wave(vec2 p) { p -= vec2(${f(o.flow[0])}, ${f(o.flow[1])}) * uT; return wn(p * 1.6 + uT * .2) * .65 + wn(p * 3.7 - uT * .3) * .35; }
${s.fragmentShader
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ // gợn nhỏ hơn điểm ảnh thì tắt dần, không thì phía xa lấm tấm
  const float e = .06; float h = wave(vW.xz), fit = clamp(1.5 - length(fwidth(vW.xz)) * 2., 0., 1.);
  vec2 g = vec2(wave(vW.xz + vec2(e, 0.)) - h, wave(vW.xz + vec2(0., e)) - h) / e * ${f(o.ripple)} * fit;
  normal = normalize(normal - (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz); }`)
        .replace('#include <opaque_fragment>', `{ vec3 view = normalize(vViewPosition), ray = reflect(-view, normal); vec4 hit = mirror(-vViewPosition, ray, ${f(o.far)}, .25);
  vec3 far0 = transformDirectionByInverseViewMatrix(ray, viewMatrix); far0.xz += vec2(wn(vW.xz * vec2(.12, .5) + uT * .35) - .5, wn(vW.xz * vec2(.1, .42) - uT * .3 + 9.) - .5) * .05 + (vec2(wn(vW.xz * vec2(.5, 1.9) + uT * .8), wn(vW.xz * vec2(.4, 1.7) - uT * .7 + 5.)) - .5) * .035; vec4 far_ = towers(vW, normalize(far0)); if (far_.a > 0.) hit = vec4(far_.rgb, 1.); // tháp cao: cắt hộp, không vỡ mảnh
#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
  hit = vec4(mix(textureLod(envMap, envMapRotation * transformDirectionByInverseViewMatrix(ray, viewMatrix), 1.).rgb * .55, hit.rgb, hit.a), 1.); // tia không gặp gì thì soi trời
#endif
  outgoingLight = mix(outgoingLight, hit.rgb, hit.a * mix(.3, .9, pow(1. - clamp(dot(normal, view), 0., 1.), 4.))); } // nhìn càng xiên càng rõ
#include <opaque_fragment>`)}`;
  };
  m.customProgramCacheKey = () => `nuoc${JSON.stringify(o)}`;
  return m;
}
