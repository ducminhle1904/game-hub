// Mặt nước dùng chung của Hầm Ngục: gợn, soi cảnh, chiều sâu, vân nắng, lấp lánh và viền bờ. Bốn shader nước (rãnh và suối, nước lên, sông bè, sông Bến Hồn) cùng gọi.
import * as THREE from 'three';
import { MIRROR_GLSL, PAST } from '@hub/core/render/mirror.ts';
import type { Look } from './looks.ts';
import { BASE } from './looks.ts';

/** Uniform đi kèm `WATER_GLSL`. Màu trời là thứ mặt nước soi khi tia không gặp gì: trong hầm thì tối đi nhiều. */
export function waterUniforms(look: Look): Record<string, THREE.IUniform> {
  const dim = look.fog ? 0.16 : 0.22;
  return {
    ...PAST,
    uWHi: { value: new THREE.Color(look.sky).multiplyScalar(dim) }, uWLo: { value: new THREE.Color(look.horizon ?? BASE.horizon).multiplyScalar(dim * 1.6) },
    uMoon: { value: new THREE.Vector3(...(look.sun ?? BASE.sun)).normalize() },
  };
}

/** `rippleN`, `nuoc`, `bo` lấy đạo hàm bên trong: gọi ngoài mọi nhánh. */
export const WATER_GLSL = /* glsl */ `
#define MIRROR_STEPS 12
${MIRROR_GLSL}
uniform vec3 uWHi, uWLo, uMoon;
float wHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** nhiễu giá trị kèm đạo hàm: x = giá trị, yz = độ dốc */
vec3 wNoise(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f), du = 6.*f*(1.-f);
  float a = wHash(i), b = wHash(i + vec2(1,0)), c = wHash(i + vec2(0,1)), d = wHash(i + 1.), k = a - b - c + d;
  return vec3(a + (b-a)*u.x + (c-a)*u.y + k*u.x*u.y, du * (vec2(b-a, c-a) + k*u.yx));
}
/** pháp tuyến gợn (không gian thế giới): ba tầng nhiễu trượt ngược nhau, tầng nào nhỏ hơn điểm ảnh thì tắt */
vec3 rippleN(vec2 p, float t, float amp){
  float px = length(fwidth(p));
  vec3 fit = clamp(1.6 - px * vec3(1.3, 2.9, 5.6) * 2.4, 0., 1.);
  vec2 g = wNoise(p * 1.3 + t * vec2(.23, .17)).yz * .55 * fit.x
    + wNoise(p.yx * 2.9 - t * vec2(.31, -.22)).zy * .34 * fit.y
    + wNoise(p * 5.6 + t * vec2(-.41, .36)).yz * .2 * fit.z;
  return normalize(vec3(-g.x * amp, 1., -g.y * amp));
}
/** màu soi được ở điểm \`viewPos\` (không gian camera): cảnh, không gặp gì thì trời; cộng vệt lửa đèn. a = tia có trúng cảnh không */
vec4 soi(vec3 viewPos, vec3 normalView){
  vec3 ray = reflect(normalize(viewPos), normalView);
  float rise = (vec4(ray, 0.) * viewMatrix).y;
  vec4 hit = mirror(viewPos, ray, 14., .08);
  return vec4(mix(mix(uWLo, uWHi, smoothstep(.35, 1., rise)), hit.rgb, hit.a) + shine(viewPos, ray, rise) * .6, hit.a);
}
/** thân nước. \`d\` = cách bờ gần nhất (m), \`flow\` = nước đã trôi bao xa, \`amp\` = độ gợn */
vec3 nuoc(vec3 W, float t, vec2 flow, float amp, float d, vec3 shallow, vec3 deep){
  vec2 p = W.xz - flow;
  vec3 n = rippleN(p, t, amp), nv = normalize(mat3(viewMatrix) * n), V = normalize(cameraPosition - W);
  float fit = clamp(1.5 - length(fwidth(p)) * 9., 0., 1.);
  // sát bờ sáng và trong, ra giữa tối và đậm; vân nắng chỉ ở chỗ nông
  float out_ = smoothstep(.05, 1.15, d + (n.x + n.z) * .35);
  vec3 c = mix(shallow, deep, out_);
  vec2 q = p * 2.1 + (wNoise(p * 1.4 + t * .25).x - .5) * 1.3;
  float web = 1. - smoothstep(.0, .13, abs(wNoise(q + t * vec2(.22, .1)).x - wNoise(q * 1.07 - t * vec2(.14, .2) + 7.3).x));
  c += shallow * web * (1. - out_) * .75 * fit;
  // camera nhìn dốc nên fresnel thật gần bằng không: giữ sàn 0,42 để luôn thấy nước soi
  float k = mix(.42, .85, smoothstep(.12, .75, 1. - clamp(dot(n, V), 0., 1.)));
  vec4 r = soi((viewMatrix * vec4(W, 1.)).xyz, nv);
  // trúng hình thật thì soi rõ hẳn
  c = mix(c, r.rgb, mix(k, .72, r.a));
  // chỗ gợn nghiêng sáng, nghiêng tối: đọc ra sóng cả khi không có gì để soi
  c *= 1. + clamp(dot(n.xz, vec2(.7, -.7)) * 1.6, -.22, .3);
  vec3 s = normalize(n * vec3(2.6, 1., 2.6)), H = normalize(uMoon + V);
  float spark = pow(max(dot(s, H), 0.), 420.) * smoothstep(.62, .85, wNoise(p * 11. + t * vec2(.9, -.7)).x) * fit;
  return c + mix(vec3(1.), uWHi * 3., .35) * spark * .34;
}
/** viền bờ: một nét bọt mảnh, sắc, lượn theo nhiễu; thêm một nét mờ cách chừng 20 cm, thở chậm. Trả độ đậm 0..1 */
float bo(float d, vec2 p, float t){
  float aa = max(length(fwidth(p)), .008);
  float w1 = (wNoise(p * 2.3 + t * vec2(.35, .22)).x - .5) * .09, w2 = (wNoise(p * 1.5 - t * vec2(.2, .3)).x - .5) * .13;
  float a = 1. - smoothstep(.028, .028 + aa, abs(d + w1 - .055));
  float b = 1. - smoothstep(.012, .012 + aa, abs(d + w2 - (.25 + .045 * sin(t * .9 + p.x * .6 + p.y * .4))));
  b *= smoothstep(.3, .55, wNoise(p * 1.1 + t * .15).x);
  return max(a, b * .5);
}
`;
