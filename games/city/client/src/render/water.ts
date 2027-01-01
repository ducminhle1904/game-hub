// Nước phẳng (suối, hồ, vũng): gợn trôi theo dòng, soi trời ở mọi mức, soi cảnh ở mức có `mirror`. Biển có sóng thì xem fishing/src/world/water.ts.
import * as THREE from 'three';
import { MIRROR_GLSL, PAST } from '@hub/core/render/mirror.ts';
import { U } from './gfx.ts';

/** giây; mỗi khung cộng `dt` */ export const waterTime = { value: 0 };
export interface Water {
  /** màu nước khi nhìn thẳng xuống */ color: number; /** độ gợn: 0 = lặng như gương, 0,03 = suối, 0,08 = gió mạnh */ ripple: number;
  /** nước trôi theo x, z, m/s */ flow: [number, number]; /** soi được vật cách bao xa, mét */ far: number; /** biển rộng: thêm sóng dài, vệt gió đổi sắc, để nhìn từ xa không phẳng như sơn */ sea?: boolean;
}
/** Tháp soi xuống nước (cách của `skyline`): mỗi toà một hộp xoay, tia cắt hộp bằng toán. Phép soi của core chỉ thấy thứ đang ở trong khung hình, còn đỉnh tháp thường nằm ngoài. */
const BOXES = 24, boxes = new Float32Array(BOXES * 8), boxTex = new THREE.DataTexture(boxes, 2, BOXES, THREE.RGBAFormat, THREE.FloatType), TOWER = { uBox: { value: boxTex }, uBoxes: { value: 0 } };
export function reflectTowers(list: readonly { x: number; z: number; w: number; d: number; yaw: number; top: number; tint: number }[]): void { const l = [...list].sort((a, b) => b.top - a.top).slice(0, BOXES); l.forEach((t, i) => boxes.set([t.x, t.z, t.w / 2, t.d / 2, t.top, t.yaw, t.tint, 0], i * 8)); boxTex.needsUpdate = true; TOWER.uBoxes.value = l.length; }
const TOWERS = `uniform highp sampler2D uBox; uniform int uBoxes; uniform float uNight;
vec4 towers(vec3 o, vec3 d, vec3 sky, float far_) { // rgb và 1 nếu tia trúng một toà
  float best = 1e9, id = 0.; vec2 at = vec2(0.); vec4 B = vec4(0.);
  for (int i = 0; i < uBoxes; i++) { vec4 a = texelFetch(uBox, ivec2(0, i), 0), b = texelFetch(uBox, ivec2(1, i), 0); float c = cos(b.y), s = sin(b.y); vec2 q = o.xz - a.xy; vec3 p = vec3(c * q.x - s * q.y, o.y, s * q.x + c * q.y), v = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z), inv = 1. / (v + vec3(1e-5)), lo = (vec3(-a.z, 0., -a.w) - p) * inv, hi = (vec3(a.z, b.x, a.w) - p) * inv, m = min(lo, hi), e = max(lo, hi); float t = max(max(m.x, m.y), m.z), f = min(min(e.x, e.y), e.z); if (t > 0. && t < f && t < best) { best = t; vec3 h = p + v * t; at = vec2(m.x > m.z ? h.z : h.x, h.y); B = b; id = float(i) + (m.x > m.z ? .5 : 0.); } }
  if (best > 1e8 || at.y < 12.) return vec4(0.); vec2 g = at / vec2(3.1, 3.3), c = floor(g), f = g - c; float win = smoothstep(.12, .3, f.x) * smoothstep(.88, .7, f.x) * smoothstep(.12, .34, f.y) * smoothstep(.9, .66, f.y), k = fract(B.z * 7.31), n = fract(sin(dot(vec2(floor(c.x / 3.) + id * 17., c.y), vec2(12.9898, 78.233))) * 43758.5);
  vec3 wall = k < .4 ? vec3(.34, .2, .15) : k < .65 ? vec3(.5, .45, .36) : vec3(.2, .3, .38); wall *= (.35 + .45 * fract(id * .5 + .25)) * (1. - .86 * uNight); win = mix(win, .4, far_); return vec4(mix(wall, sky * .8, win * .45) + vec3(1., .74, .43) * win * mix(step(n, .38), .38, far_) * uNight * uNight * 1.3, 1.); }
`;
/** Dùng cho lưới nằm ngang. Lưới nên `castShadow = false`. */
export function waterMaterial(o: Water): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.14 }), f = (v: number) => v.toFixed(4);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, PAST, { uT: waterTime }, o.sea ? { ...TOWER, uNight: U.uNight } : {});
    s.vertexShader = `varying vec3 vW;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;')}`;
    s.fragmentShader = `${MIRROR_GLSL}
${o.sea ? TOWERS : ''}uniform float uT; varying vec3 vW;
float wn(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3. - 2. * q); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5); return mix(mix(h.x, h.y, q.x), mix(h.z, h.w, q.x), q.y); }
float wave(vec2 p) { p -= vec2(${f(o.flow[0])}, ${f(o.flow[1])}) * uT; return wn(p * 1.6 + uT * .2) * .65 + wn(p * 3.7 - uT * .3) * .35; }
${s.fragmentShader
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ // gợn nhỏ hơn điểm ảnh thì tắt dần, không thì phía xa lấm tấm
  const float e = .06; float h = wave(vW.xz), fit = clamp(1.5 - length(fwidth(vW.xz)) * 2., 0., 1.);
  vec2 g = vec2(wave(vW.xz + vec2(e, 0.)) - h, wave(vW.xz + vec2(0., e)) - h) / e * ${f(o.ripple)} * fit;
  ${o.sea ? `{ float w_ = length(fwidth(vW.xz)), k_ = clamp(1.4 - w_ * .12, 0., 1.); vec2 q_ = vW.xz * .11 + uT * vec2(.05, .03); float a_ = wn(q_), b_ = wn(q_ * 2.7 - uT * .06); g += (vec2(wn(q_ + vec2(.1, 0.)) - a_, wn(q_ + vec2(0., .1)) - a_) * .5 + vec2(wn(q_ * 2.7 - uT * .06 + vec2(.1, 0.)) - b_, wn(q_ * 2.7 - uT * .06 + vec2(0., .1)) - b_) * .35) * k_ * .22; }
  float wind_ = wn(vW.xz * .006 + 3.) * .6 + wn(vW.xz * .021 - uT * .01) * .4; diffuseColor.rgb *= .82 + .36 * smoothstep(.25, .75, wind_);` : ''}
  normal = normalize(normal - (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz); }`)
        .replace('#include <opaque_fragment>', `{ vec3 view = normalize(vViewPosition), ray = reflect(-view, normal); vec4 hit = mirror(-vViewPosition, ray, ${f(o.far)}, .25);
${o.sea ? `{ vec3 d_ = normalize(vW - cameraPosition); d_.y = -d_.y; /* mặt nước phẳng: sóng dài làm vỡ hình tháp thành hạt */ d_.xz += vec2(wn(vW.xz * vec2(.12, .5) + uT * .35) - .5, wn(vW.xz * vec2(.1, .42) - uT * .3 + 9.) - .5) * .05 + (vec2(wn(vW.xz * vec2(.5, 1.9) + uT * .8), wn(vW.xz * vec2(.4, 1.7) - uT * .7 + 5.)) - .5) * .035; if (uBoxes > 0) { vec4 t_ = towers(vW, normalize(d_), fogColor, max(.3, smoothstep(.35, 1.6, length(fwidth(vW.xz))))); if (t_.a > 0.) hit = vec4(t_.rgb, 1.); } }` : ''}
#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
  hit = vec4(mix(textureLod(envMap, envMapRotation * transformDirectionByInverseViewMatrix(ray, viewMatrix), 1.).rgb * .55, hit.rgb, hit.a), 1.); // tia không gặp gì thì soi trời
#endif
  ${o.sea ? 'hit.rgb = mix(vec3(dot(hit.rgb, vec3(.21, .72, .07))), hit.rgb, .6) * (1. - .6 * uNight); outgoingLight *= 1. - .7 * uNight;' : ''}
  outgoingLight = mix(outgoingLight, hit.rgb, hit.a * mix(.3, .9, pow(1. - clamp(dot(normal, view), 0., 1.), 4.))); } // nhìn càng xiên càng rõ
#include <opaque_fragment>`)}`;
  };
  m.customProgramCacheKey = () => `nuoc${JSON.stringify(o)}`;
  return m;
}
