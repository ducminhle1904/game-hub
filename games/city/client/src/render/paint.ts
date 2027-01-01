// Phần chung của mọi vật liệu trong thành phố: đèn đường đọc từ bản đồ sáng nhìn từ trên, cửa sổ sáng theo người ở nhà, tường tự vẽ cửa sổ, gạch lát, vạch sơn, nước, tuyết.
// Không PointLight nào: nghìn cột đèn tốn đúng một lần đọc texture mỗi điểm ảnh.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { gloss } from '@hub/core/render/mirror.ts';
import { U } from './gfx.ts';

/** bảng trạng thái nhà, vuông ROW x ROW: số hiệu nhà không dùng lại, ba trăm năm xây phá cần hơn mười nghìn */
export const ROW = 128;
/** `uHouse`: mỗi nhà hai số 32 bit. x: cửa sổ 0-31; y: cửa sổ 32-47, 8 bit cao (128 = đủ cao), 8 bit cờ */
const HOUSE = `uniform highp usampler2D uHouse; uniform float uOpen;
uvec2 houseOf(float id) { return texelFetch(uHouse, ivec2(int(id) % ${ROW}, int(id) / ${ROW}), 0).rg; }
float highOf(uvec2 h) { return float((h.y >> 16u) & 255u) / 128.; }
`;
/** cây tan theo từng chùm lá: nhiễu ở toạ độ thế giới, nên không thành chấm điểm ảnh ở máy có độ phân giải thấp */
const LEAFY_GONE = `float hash1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 1.7); }
float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(hash1(i), hash1(i + vec2(1., 0.)), f.x), mix(hash1(i + vec2(0., 1.)), hash1(i + 1.), f.x), f.y); }
bool treeGone(vec3 p, float k) { return k > .001 && (soft(p.xz * 2.3 + p.y * 1.7) + soft(p.xy * 2.1 - p.z * 1.3)) * .5 < mix(.12, .88, k); }
`;
const VERT_PARS = `attribute vec4 _tag; flat varying float vTree; varying vec3 vAt; flat varying vec3 vMark; varying vec4 vWall; flat varying uvec2 vBits; // cửa sổ sáng, loại, số ngẫu nhiên; ô cửa, độ cao, bit đầu, cao mỗi tầng
${HOUSE}float bitOf(uvec2 h, float b) { return b < 31.5 ? float((h.x >> uint(b)) & 1u) : b < 47.5 ? float((h.y >> uint(b - 32.)) & 1u) : 0.; }
`;
const FRAG_PARS = `varying vec3 vAt; flat varying vec3 vMark; varying vec4 vWall; flat varying uvec2 vBits; uniform sampler2D uLampMap; uniform float uNight, uLampK, uSnow, uTime, uDim, uHaze; uniform vec4 uRoom, uPeek, uGlow[12], uGlowC[12], uSoot[4]; uniform vec2 uFade, uWet; uniform int uGlowN, uSootN; uniform float uRim, uLaK, uHoa; uniform vec3 uCo; flat varying float vTree;
/** màu mặt đường hiện đại, trùng PAL ở build/ground.ts và bản skyline */ const vec3 ROAD = vec3(.168, .156, .146);
${LEAFY_GONE}float bitOf(uvec2 h, float b) { return b < 31.5 ? float((h.x >> uint(b)) & 1u) : b < 47.5 ? float((h.y >> uint(b - 32.)) & 1u) : 0.; }
`;
/** số đầu của kho đồ phố trong bảng nhà: đủ xa số nhà để không đụng */ export const THING = 8192;
/** sương loãng dần theo độ cao: nhà cao nhô lên khỏi sương ở xa. `uHaze` = 0 là sương đều như thường */
const HAZE = `#ifdef USE_FOG
  { float k = smoothstep(fogNear, fogFar, vFogDepth); if (uHaze > 0.) k *= mix(mix(.3, 1., smoothstep(fogNear, fogFar * .75, vFogDepth)), 1., exp(-max(vAt.y - 8., 0.) / uHaze)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, k); }
#endif`;
/** lá đổi màu theo mùa, mỗi cây một màu; thông (xanh lam nhiều hơn đỏ) thì giữ nguyên. Cỏ (loại 2, 14 ngả xanh) nhân thêm */
const SEASON = `if (vMark.y > 12.5 && vMark.y < 13.5 && vColor.r > vColor.b) { float k = fract(vMark.z * 7.7) * 3.999; vec3 c = uLa[int(k)]; float l = dot(vColor.rgb, vec3(.3, .6, .1)) / .27; diffuseColor.rgb = mix(diffuseColor.rgb, c * clamp(l, .15, 1.5), uLaK);
    float hoa = fract(vMark.z * 23.3); if (uHoa > .01 && hoa < .3) { vec3 b = hoa < .13 ? vec3(.86, .8, .74) : hoa < .22 ? vec3(.8, .4, .47) : vec3(.84, .6, .63); diffuseColor.rgb = mix(diffuseColor.rgb, b * clamp(.42 + l * .62, .4, 1.12), uHoa * .9); } } // anh đào, mộc lan, sơn thù du: chỉ cây trong phố
  else if ((vMark.y > 1.5 && vMark.y < 2.5 || vMark.y > 13.5 && vMark.y < 14.5) && vColor.g > vColor.r) diffuseColor.rgb *= uCo;
`;
export interface Paint { /** kho mà mỗi món có ma trận riêng (đồ phố) */ batch?: boolean; /** thêm vào sau khi có pháp tuyến */ cut?: string; /** đọc `_tag` của hình gộp: x cửa sổ, y z số nhà và kiểu tầng, w loại */ tagged?: boolean; /** thêm vào vertex sau khi có `transformed` */ vertex?: string; pars?: string; fragPars?: string; normal?: string; /** sửa diffuseColor */ frag?: string; /** cộng vào phần tự sáng */ glow?: string; key: string; vivid?: number; /** tuyết phủ mặt ngửa bao nhiêu phần, biểu thức GLSL; '0.' là không bao giờ */ snow?: string }
export function paint(m: THREE.MeshStandardMaterial, o: Paint): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}${o.pars ?? ''}`)
      .replace('#include <beginnormal_vertex>', o.normal ?? '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  ${o.tagged ? `float house = _tag.y + mod(_tag.z, 16.) * 256., kind = floor(_tag.z / 16.); ${o.batch ? `if (kind > 2.5) house = ${THING}. + float(int(getIndirectIndex(gl_DrawID)));` : ''} uvec2 hs = house < 4094.5 || kind > 2.5 && house > 4095.5 ? houseOf(house) : uvec2(0u, 128u << 16u);
  vMark = vec3((_tag.w > 7.5 && _tag.w < 8.5) || (_tag.w > 16.5 && _tag.w < 17.5) ? -_tag.x : _tag.x > .5 && _tag.w < 19.5 ? bitOf(hs, _tag.x - 1.) : 0., _tag.w, fract(house * .618 + _tag.x * .37)); vBits = hs;
  vWall = vec4(color.a * 64., transformed.y - .14, _tag.x - 1., kind < .5 ? 3.1 : kind < 1.5 ? 2.8 : 3.2);
  vTree = 0.; if (kind > 2.5) vTree = 1. - highOf(hs); else if (house < 4094.5) transformed.y = .14 + (transformed.y - .14) * highOf(hs);` : 'vTree = 0.; vMark = vec3(0.); vBits = uvec2(0u); vWall = vec4(0.);'}
  ${o.vertex ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 w = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    w = instanceMatrix * w;
  #endif
  ${o.batch ? 'w = batchingMatrix * w;' : ''}
    vAt = (modelMatrix * w).xyz; }
  ${o.tagged ? 'if (house == uOpen || vTree > .995) gl_Position = vec4(2., 2., 2., 1.);' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}${o.fragPars ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.frag ?? ''}
  if (uSnow > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .9, .96), uSnow * (${o.snow ?? '1.'}) * smoothstep(.55, .8, (vec4(normalize(vNormal), 0.) * viewMatrix).y));`)
      .replace('#include <fog_fragment>', HAZE)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.cut ?? ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (uNight > .01) {
    float lamp = texture2D(uLampMap, vAt.xz * uLampK + .5).r * exp(-max(vAt.y - .2, 0.) * .3) * (vAt.y < -.025 ? .25 : 1.); // đồng cỏ quanh phố nằm thấp hơn: đèn rìa không loang ra đó
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .7, .4) * lamp * uNight * 1.15;
  }
  ${o.tagged ? '' : `if (uRoom.w > .001) { // trong căn đang mở: đèn trần ấm, tối dần theo khoảng cách
    vec3 d = vAt - uRoom.xyz; if (vAt.y < uRoom.y + 1.) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .78, .52) * uRoom.w * (uNight * .95 + .1) / (1. + dot(d, d) * .012) * step(max(abs(d.x), abs(d.z)), 17.);
  }`}
  for (int i = 0; i < uGlowN; i++) { vec3 d = uGlow[i].xyz - vAt; float q = dot(d, d) / (uGlow[i].w * uGlow[i].w); if (q < 1.) { vec3 n = normalize(vNormal); float f = 1. - q, near_ = dot((vec4(n, 0.) * viewMatrix).xyz, normalize(d));
    totalEmissiveRadiance += (diffuseColor.rgb + .025) * uGlowC[i].rgb * f * f * (.3 + .7 * clamp(near_ * .7 + .3, 0., 1.)) + uGlowC[i].rgb * uGlowC[i].w * pow(1. - abs(dot(n, normalize(vViewPosition))), 2.) * smoothstep(0., .4, f); } }
  ${o.glow ?? ''}`);
  };
  m.customProgramCacheKey = () => `city-${o.key}`;
  return vivid(m, o.vivid ?? 1);
}
/** đèn trong nhà lúc đêm; `warm` mỗi căn một độ ấm. Càng xa càng nâng sáng: cửa sổ chỉ còn dưới một điểm ảnh, trộn với tường tối là mất hẳn */
const LIGHT = `vec3 warm = mix(vec3(1., .52, .17), vec3(1., .78, .44), vHue); float lift = .85 + 2.3 * smoothstep(60., 420., distance(cameraPosition, vAt));`;
/** cục lá: mép răng cưa và đốm sáng tối theo cụm, khỏi thêm tam giác; lá quay lưng vẫn sáng như mặt trước */
const LEAF_CUT = `if (vMark.y > 12.5 && vMark.y < 13.5) { normal = normalize(vNormal); float px = length(fwidth(vAt)), near_ = 1. - smoothstep(.03, .11, px); if (near_ > 0. && vColor.a < .7) { vec3 q = vAt * 5.5; float a = soft(q.xy + q.z * 1.7), b = soft(vAt.zy * 13. + vAt.x * 9.), e = abs(dot(normal, normalize(vViewPosition))); if (e < near_ * (.18 + .5 * b) * step(.25, b)) discard; diffuseColor.rgb *= mix(1., (.74 + .4 * a) * (.8 + .4 * b), near_); } }`;
/** Vật liệu của nhà, đường, đồ phố. Loại ở `_tag.w`: xem kit.ts */
export function townPaint(key: string, side: THREE.Side = THREE.FrontSide, /** đường ướt soi cảnh ở mức có gương */ wet = false, batch = false): THREE.MeshStandardMaterial { const m = paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side }), { batch,
  key: wet ? `${key}-w` : key, tagged: true, /* lòng đường bị bánh xe cán nên chỉ còn vệt tuyết dạt */ snow: '(vMark.y > 6.5 && vMark.y < 7.5) || (vMark.y > .5 && vMark.y < 1.5) || (vMark.y > 3.5 && vMark.y < 4.5) || (vMark.y > 8.5 && vMark.y < 9.5) ? .62 * smoothstep(.46, .82, soft(vAt.xz * .15) * .5 + soft(mat2(.8, .6, -.6, .8) * vAt.xz * .34 + 7.) * .3 + soft(mat2(.6, -.8, .8, .6) * vAt.xz * .8 + soft(vAt.xz * .45) * 1.6) * .2) : vMark.y > 12.5 && vMark.y < 13.5 ? .7 : .72 + .28 * smoothstep(.3, .6, soft(vAt.xz * .35))',
  cut: batch ? LEAF_CUT : '', fragPars: 'uniform vec3 uLa[4];', frag: `if (treeGone(vAt, vTree)) discard; ${SEASON}float litHere = 0., vHue = vMark.z, wallWin = 0.; vec2 wpp = vec2(length(fwidth(vAt)), 0.);
  if (vMark.y > 19.5) { // tường tự vẽ cửa sổ: khung trắng, kính xanh chuyển đậm nhạt
    float fh = vWall.w, y = vWall.y / fh, u = vWall.x, f = floor(y), i = floor(u), per = vMark.y > 39.5 ? vMark.y - 40. : vMark.y - 20.; bool sheet = vMark.y > 39.5; vec2 w = max(vec2(fwidth(u), fwidth(y)), 1e-4);
    vec2 c = vec2(fract(u) - .5, fract(y) - .525); // ô cửa rộng một nhịp, cao một tầng
    vec2 half_ = sheet ? vec2(.462, .4) : vec2(.24, .222), rim_ = sheet ? vec2(.6, .47) : vec2(.297, .272), pane = clamp((half_ - abs(c)) / w + .5, 0., 1.), trim = clamp((rim_ - abs(c)) / w + .5, 0., 1.); float full = half_.x * half_.y * 4.; float far = smoothstep(.3, .75, max(w.x, w.y)), P = mix(pane.x * pane.y, full, far), T = mix(trim.x * trim.y, min(1., rim_.x * rim_.y * 4.), far), sill = sheet ? 0. : trim.x * clamp((.045 - abs(c.y + .3)) / w.y + .5, 0., 1.) * (1. - far); // bóng dưới bậu cửa
    vec3 glass = mix(vec3(.022, .085, .21), vec3(.13, .36, .6), clamp(c.y / (half_.y * 2.) + .5, 0., 1.)) * (1. - .5 * smoothstep(half_.y - .07, half_.y, c.y) * (sheet ? 0. : 1.)); if (!sheet) glass = mix(vec3(.75, .76, .74), glass, clamp((abs(c.x) - .012) / w.x + .5, far, 1.)); diffuseColor.rgb = mix(mix(diffuseColor.rgb * (1. - .3 * sill), vec3(.93, .92, .87) * (sheet ? .86 : 1.), T), glass, P);
    float n = hash1(vec2(i + 7., f * 3. + vMark.z * 91.)); vHue = fract(vMark.z * 5. + f * .37 + floor(i * .5) * .21); litHere = bitOf(vBits, vWall.z + per * f) * step(.22, n) * step(0., y); wallWin = P;
  } else if (vMark.x > .5) { litHere = 1.; wallWin = 1.; }
  if (vMark.y > .5 && vMark.y < 1.5 || vMark.y > 3.5 && vMark.y < 4.5) { // vạch sơn: nhịp đọc từ kênh alpha, tan vào mặt đường khi xa
    float s = vWall.x, w = fwidth(s), d = vMark.y < 2. ? .52 : .55, on = clamp((d * .5 - abs(fract(s) - .5)) / max(w, 1e-4) + .5, 0., 1.); on = mix(on, d, smoothstep(.4, .9, w)); float k = vMark.y < 2. ? 1. : 1.4;
    diffuseColor.rgb = mix(diffuseColor.rgb, ROAD, 1. - on * (1. - smoothstep(uFade.x * k, uFade.y * k, distance(cameraPosition, vAt)))); }
  else if (vMark.y > 8.5 && vMark.y < 9.5) diffuseColor.rgb = mix(diffuseColor.rgb * (.86 + .2 * soft(vAt.xz * 2.3)), ROAD, max(smoothstep(uFade.x * 1.4, uFade.y * 1.8, distance(cameraPosition, vAt)), (.05 + .22 * smoothstep(.5, .9, soft(vAt.xz * 19.))) * (1. - smoothstep(.02, .09, wpp.x)))); // vạch liền, sơn mòn lốm đốm
  else if (vMark.y > 6.5 && vMark.y < 7.5) { // nhựa đường: vá loang rộng, hạt đá khi gần, vài đường nứt trám nhựa
    float a = soft(vAt.xz * .13), b = soft(vAt.xz * .9 + 5.), near_ = 1. - smoothstep(.04, .3, wpp.x); diffuseColor.rgb *= .88 + .18 * a + .1 * (b - .5) + near_ * .16 * (hash1(floor(vAt.xz * 34.)) - .5) * (1. - smoothstep(.01, .05, wpp.x));
    float n = soft(vAt.xz * .21 + 31.) + .16 * soft(vAt.xz * 1.7), d = abs(n - .58) / max(fwidth(n), 1e-5) * wpp.x; diffuseColor.rgb *= 1. - .3 * near_ * (1. - smoothstep(.012, .02 + wpp.x, d)) * step(.55, soft(vAt.xz * .07 + 77.)); }
  else if (vMark.y > 7.5 && vMark.y < 8.5) { // bê tông vỉa hè: ô 1,5 m theo bó vỉa, mạch hẹp, mỗi tấm một sắc
    float a = (-vMark.x - 1.) / 254. * 3.14159, c = cos(a), s = sin(a); vec2 q = vec2(c * vAt.x + s * vAt.z, vWall.x) / 1.5, g = min(fract(q), 1. - fract(q)) * 1.5; float k = 1. - smoothstep(.12, .5, wpp.x), line = 1. - smoothstep(.012, .02 + wpp.x, min(g.x, g.y));
    diffuseColor.rgb *= (.95 + .1 * soft(vAt.xz * .5)) * (1. + k * ((hash1(floor(q) + 3.) - .5) * .09 - line * .3)); }
  else if (vMark.y > 9.5 && vMark.y < 11.5 || vMark.y > 14.5 && vMark.y < 15.5) { // gạch lát: mỗi viên một sắc, mạch tối, tan dần khi viên gạch chỉ còn vài điểm ảnh
    vec2 size = vMark.y > 14. ? vec2(1.2, .6) : vMark.y < 10.5 ? vec2(2.7, 1.5) : vec2(2.3, 1.3), q = vAt.xz / size; q.x += .5 * mod(floor(q.y), 2.); vec2 g = min(fract(q), 1. - fract(q)) * size; float n = hash1(floor(q) + 3.), k = 1. - smoothstep(.12, .5, wpp.x), line = 1. - smoothstep(.018, .03 + wpp.x, min(g.x, g.y)); diffuseColor.rgb *= 1. + k * ((n - .5) * .13 - line * .26); }
  else if (vMark.y > 15.5 && vMark.y < 16.5) { // ruộng tới chân trời: thửa lệch nhau, bờ ruộng có hàng rào cây, luống chỉ thấy khi gần
    vec2 u = vec2(vAt.x * .97 + vAt.z * .23, vAt.z * .97 - vAt.x * .23) / vec2(150., 105.); u.x += hash1(vec2(floor(u.y), 5.)) * .8; vec2 i = floor(u), f = u - i, w = max(fwidth(vAt.xz) / 110., .002); bool l_ = hash1(i + 21.) < .42, r_ = hash1(i + vec2(22., 21.)) < .42; vec2 j = l_ ? i - vec2(1., 0.) : i; float k = hash1(j + 3.), e = hash1(j + 9.), px = wpp.x; // vài thửa liền nhau thành một, nên không đều như bàn cờ
    vec3 c = k < .3 ? vec3(.36, .39, .16) : k < .52 ? vec3(.56, .46, .2) : k < .72 ? vec3(.24, .33, .13) : k < .86 ? vec3(.45, .34, .2) : vec3(.3, .4, .19); float gx = f.x < .5 ? (l_ ? 1. : f.x) : (r_ ? 1. : 1. - f.x); vec2 h = clamp((vec2(.02, .026) * (.7 + .6 * soft(vAt.xz * .03)) - vec2(gx, f.y < .5 ? (hash1(i + 33.) < .4 ? 1. : f.y) : (hash1(i + vec2(33., 34.)) < .4 ? 1. : 1. - f.y))) / w + .5, 0., 1.) * min(vec2(1.), .044 / w); c = mix(c, vec3(.36, .37, .17), .12 + .35 * smoothstep(400., 2200., distance(cameraPosition, vAt)));
    c *= .9 + .2 * soft(vAt.xz * .05) + .12 * (soft(vAt.xz * .5) - .5) * (1. - smoothstep(.5, 2., px)) + .1 * sin((e > .5 ? vAt.x : vAt.z) * 2.1) * (1. - smoothstep(.4, 1., px)); diffuseColor.rgb = mix(c, vec3(.13, .2, .08), max(h.x, h.y) * .8) * vec3(.72, .7, .5); }
  else if (vMark.y > 16.5 && vMark.y < 17.5) { // ván sàn: số đầu của nhãn là hướng bến, ván nằm ngang
    float a = (abs(vMark.x) - 1.) / 254. * 3.14159, l = cos(a) * vAt.x + sin(a) * vAt.z, n = cos(a) * vAt.z - sin(a) * vAt.x, q = l / .28, px = wpp.x; diffuseColor.rgb *= mix(1., (.84 + .28 * hash1(vec2(floor(q), 4.))) * (1. - .5 * clamp((.035 - min(fract(q), 1. - fract(q))) / max(fwidth(q), 1e-4) + .5, 0., 1.)), 1. - smoothstep(.08, .3, px)) * (.93 + .14 * soft(vec2(l * 1.4, n * .6))); }
  else if (vMark.y > 17.5 && vMark.y < 18.5) { // đá lát lối dạo: phiến 0,9 x 0,6 so le
    vec2 size = vec2(.9, .6), q = vAt.xz / size; q.x += .5 * mod(floor(q.y), 2.); vec2 g = min(fract(q), 1. - fract(q)) * size; float n = hash1(floor(q) + 3.), k = 1. - smoothstep(.06, .3, wpp.x), line = 1. - smoothstep(.012, .02 + wpp.x, min(g.x, g.y)); diffuseColor.rgb *= (.95 + .1 * soft(vAt.xz * .3)) * (1. + k * ((n - .5) * .16 - line * .28)); }
  else if (vMark.y > 18.5 && vMark.y < 19.5) { // đá cuội: hòn tròn so le
    vec2 q = vAt.xz / vec2(.2, .15); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float n = hash1(floor(q) + 3.), k = 1. - smoothstep(.025, .11, wpp.x); diffuseColor.rgb *= (.9 + .2 * soft(vAt.xz * .4)) * mix(1., (.8 + .4 * n) * (1.12 - 1.6 * dot(f, f)), k); }
  else if (vMark.y > 1.5 && vMark.y < 2.5) diffuseColor.rgb *= .955 + .09 * soft(vAt.xz * .11) + .03 * (soft(vAt.xz * .9) - .5) * (1. - smoothstep(.3, 1.2, wpp.x));
  else if (vMark.y > 13.5 && vMark.y < 14.5) { float a = soft(vAt.xz * .015) * .6 + soft(vAt.xz * .06 + 9.) * .4, b = soft(vAt.xz * .7) - .5; diffuseColor.rgb *= mix(vec3(.8, .9, .8), vec3(1.2, 1.08, .96), a) * (1. + b * .12 * (1. - smoothstep(.3, 1.2, wpp.x))); }
  else if (vMark.y > 12.5 && vMark.y < 13.5 && uPeek.w > 0.) { // lá che giữa camera và người đang theo thì thưa đi
    vec3 a = uPeek.xyz - cameraPosition, b = vAt - cameraPosition; float t = dot(a, b) / dot(a, a), r = length(b - a * t) / uPeek.w; if (t > 0. && t < .97 && treeGone(vAt, smoothstep(1.3, .75, r))) discard; }
  else if (vMark.y > 11.5 && vMark.y < 12.5) { vec2 p = vAt.xz; float a = soft(p * .32 + uTime * vec2(.16, .1)), b = soft(p * .41 - uTime * vec2(.11, .15)), r = smoothstep(.03, .0, abs(a - b)) * (1. - smoothstep(.15, .8, wpp.x)); diffuseColor.rgb = mix(diffuseColor.rgb * (.86 + .24 * a), vec3(.62, .85, .95), r * .35); }
  float pud = 0., wetUp = 0.; if (uWet.x > .01) { wetUp = smoothstep(.6, .9, (vec4(normalize(vNormal), 0.) * viewMatrix).y) * uWet.x; if (vAt.y < .3) { pud = smoothstep(.3, .85, soft(vAt.xz * .16) * .65 + soft(vAt.xz * .7) * .35) * wetUp; } diffuseColor.rgb *= 1. - wetUp * (vAt.y < .3 ? .3 : .16); } // ướt thì sẫm đều, chỗ trũng chỉ bóng hơn một chút: vũng rõ mép trông như vải rằn ri
  for (int i = 0; i < uSootN; i++) { vec3 d = (vAt - uSoot[i].xyz) * vec3(1., vAt.y > uSoot[i].y ? .5 : 1.4, 1.); float k = 1. - smoothstep(.25, 1., length(d) / uSoot[i].w + .35 * (soft(vAt.xy * 1.4 + vAt.z) - .5)); diffuseColor.rgb *= 1. - .88 * k; }`,
  glow: `if (wetUp > .01 && vAt.y < .3) { // vũng nước hắt trời, đèn đường; mưa đang rơi thì gợn vòng
    float F = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.), lampW = uNight > .01 ? texture2D(uLampMap, vAt.xz * uLampK + .5).r * uNight : 0.; vec3 sky_ = fogColor * (.3 + .7 * F) + vec3(1., .7, .4) * lampW * .3;
    totalEmissiveRadiance += sky_ * (.08 * wetUp + .26 * pud);
    if (uNight > .01 && wetUp > .01 && vAt.y < .3) { vec3 eye_ = vAt - cameraPosition; float run_ = length(eye_.xz) / max(-eye_.y, .5); vec2 dir_ = normalize(eye_.xz + 1e-4); float l_ = 0.; // đèn đường soi xuống mặt ướt: tia nhìn dội lên tới tầm bóng đèn ở đâu thì lấy độ sáng ở đó; ba tầm cao nên vệt sáng kéo dọc
      for (int i = 0; i < 3; i++) l_ += pow(texture2D(uLampMap, (vAt.xz + dir_ * run_ * (3.2 + float(i) * 1.6)) * uLampK + .5).r, 5.); float rip = .72 + .28 * soft(vAt.xz * vec2(2.3, 2.9)); totalEmissiveRadiance += vec3(1., .72, .4) * l_ * .3 * rip * uNight * wetUp;
      vec3 ref_ = normalize(vec3(eye_.x, -eye_.y, eye_.z)); for (int i = 0; i < uGlowN; i++) { vec3 g_ = uGlow[i].xyz - vAt; float far_ = length(cross(g_, ref_)); totalEmissiveRadiance += uGlowC[i].rgb * .5 * rip * wetUp * exp(-far_ * far_ * 1.1) * step(0., dot(g_, ref_)); } }
    if (uWet.y > .01 && wpp.x < .06) { vec2 c = vAt.xz * 1.7, g = floor(c); float h = hash1(g + 11.), t = fract(uTime * 1.3 + h), r = length(c - g - .3 - .4 * vec2(h, fract(h * 7.3))); totalEmissiveRadiance += (sky_ + .03) * smoothstep(.07, 0., abs(r - t * .34)) * (1. - t) * .9 * uWet.y * (1. - smoothstep(.02, .06, wpp.x)); } }
  { ${LIGHT} totalEmissiveRadiance += warm * uNight * litHere * wallWin * (.75 + .5 * vHue) * lift; diffuseColor.rgb *= 1. - .72 * uNight * max(litHere, .55) * wallWin; }
  if (vMark.y > 2.5 && vMark.y < 3.5) totalEmissiveRadiance += vec3(1., .72, .4) * uNight * 3.;
  if (vMark.y > 5.5 && vMark.y < 6.5) totalEmissiveRadiance += diffuseColor.rgb * uNight * 1.3;
  if (vMark.y > 4.5 && vMark.y < 5.5) totalEmissiveRadiance += diffuseColor.rgb * uNight * 2.;`,
}); /* lá cho nắng xuyên: `LEAFY` của core nhận biểu thức, nên lá nằm chung một lệnh vẽ với nhà mà nhà không bị ảnh hưởng */ m.defines = { ...m.defines, LEAFY: '(vMark.y > 12.5 && vMark.y < 13.5 ? .28 : 0.)' }; if (!wet) return m;
  // `gloss` của core nướng sẵn độ bóng vào shader, còn ở đây đường khô dần theo thời tiết nên nhân thêm `uWet`
  gloss(m, { amount: 0.2, rim: 0.8, blur: 0.6, far: 8, sky: 0.7, under: 0.3 }); const f = m.onBeforeCompile, KEY = 'if (k > .01) {'; m.onBeforeCompile = (s, r) => { f.call(m, s, r); if (!s.fragmentShader.includes(KEY)) throw new Error('gloss của core đã đổi, đường ướt cần sửa theo'); s.fragmentShader = s.fragmentShader.replace(KEY, `k *= uWet.x * mix(.45, 1., pud); ${KEY}`); }; return m; }
/** Bản độ sâu cho bóng: theo độ cao của nhà, bỏ căn đang mở mái (không thì mái cũ đổ bóng xuống phòng). */
export function townDepth(batch = false): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial(); if (batch) { m.side = THREE.DoubleSide; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uHouse: U.uHouse }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 _tag; ${HOUSE.replace('uniform float uOpen;', '')}`).replace('#include <project_vertex>', `#include <project_vertex>\n  if (_tag.z > 47.5 && highOf(houseOf(${THING}. + float(int(getIndirectIndex(gl_DrawID))))) < .5) gl_Position = vec4(2., 2., 2., 1.);`); }; m.customProgramCacheKey = () => 'city-depth-do'; return m; }
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uOpen: U.uOpen, uHouse: U.uHouse }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 _tag; flat varying float vTree; varying vec3 vAt; ${HOUSE}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n  float house = _tag.y + mod(_tag.z, 16.) * 256.; vTree = 0.; vAt = transformed; if (_tag.z > 47.5) vTree = house < 4094.5 ? 1. - highOf(houseOf(house)) : 0.; else if (house < 4094.5) transformed.y = .14 + (transformed.y - .14) * highOf(houseOf(house));').replace('#include <project_vertex>', '#include <project_vertex>\n  if (house == uOpen || vTree > .995) gl_Position = vec4(2., 2., 2., 1.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying float vTree; varying vec3 vAt;\n${LEAFY_GONE}`).replace('#include <map_fragment>', '#include <map_fragment>\n  if (treeGone(vAt, vTree)) discard;'); };
  m.customProgramCacheKey = () => 'city-depth-town';
  return m;
}
