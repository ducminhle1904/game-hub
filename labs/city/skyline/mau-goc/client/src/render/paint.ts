// Vật liệu chung của cả thành phố: mặt tiền vẽ bằng toán, mỗi bức tường hai tam giác. Mỗi toà là một dòng số trong bảng `uRow`, đèn từng tầng ở `uLit`.
// Cửa sổ lọc bằng tích phân nên xa bao nhiêu cũng không lấm tấm; gần thì có bề dày tường và phòng bên trong.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { lin } from '../build/mesh.ts';

/** cách chia mặt tiền: ô riêng trên tường, sọc đứng, dải ngang, vách kính, vách kính có khung chéo */
export const S = { punched: 0, ribs: 1, ribbon: 2, curtain: 3, diagrid: 4 } as const;
export interface Row {
  /** nhịp cột, cao tầng, mét */ bay: number; fh: number; style: number; /** kính lùi sâu vào tường, mét */ depth: number;
  /** ô cửa trong một nhịp, một tầng, 0..1 */ x0: number; x1: number; y0: number; y1: number;
  glass: number; /** độ soi trời */ shine: number; /** dải dưới cửa, khung */ trim: number; /** một phòng ban rộng mấy nhịp */ zone: number;
  /** 0 nhà ở, 1 văn phòng */ office: number; /** phần ô có rèm */ blind: number;
}
export const ROWS = 128, TEX = 5;
const data = new Float32Array(ROWS * TEX * 4), lit = new Uint32Array(ROWS * 2 * 4);
const rows = new THREE.DataTexture(data, TEX, ROWS, THREE.RGBAFormat, THREE.FloatType), lights = new THREE.DataTexture(lit, 2, ROWS, THREE.RGBAIntegerFormat, THREE.UnsignedIntType);
lights.internalFormat = 'RGBA32UI';
let used = 0;
export const addRow = (r: Row): number => {
  if (used >= ROWS) throw new Error('hết dòng trong bảng mặt tiền'); const g = lin(r.glass), t = lin(r.trim);
  data.set([r.bay, r.fh, r.style, r.depth, r.x0, r.x1, r.y0, r.y1, ...g, r.shine, ...t, r.zone, 9e3, r.office, r.blind, 0], used * TEX * 4); rows.needsUpdate = true; return used++;
};
/** cắt ngang toà `row` ở độ cao `y` (mét trong thế giới) */
export const cutAt = (row: number, y: number): void => { const k = (row * TEX + 4) * 4; if (data[k] !== y) { data[k] = y; rows.needsUpdate = true; } };
/** `f(tầng)` trả phần đèn đang sáng 0..1, giữ 4 bit mỗi tầng, 64 tầng */
export function lightUp(row: number, f: (floor: number) => number): void {
  for (let w = 0; w < 8; w++) { let v = 0; for (let k = 0; k < 8; k++) v |= Math.min(15, Math.max(0, Math.round(f(w * 8 + k) * 15))) << (k * 4); lit[row * 8 + w] = v >>> 0; } lights.needsUpdate = true;
}
/** đọc lại ở mọi vật liệu, nên đổi là ăn ngay */
export const U = {
  uRow: { value: rows }, uLit: { value: lights }, uNight: { value: 0 }, uRise: { value: 0.5 }, uTime: { value: 0 }, uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uEarth: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3(0, 1, 0) },
  uLamps: { value: null as THREE.Texture | null }, uSpan: { value: new THREE.Vector4(0, 0, 1, 1) }, /** 1: có hốc cửa và phòng */ uDeep: { value: 1 }, /** sương: loãng dần theo độ cao, mét */ uHaze: { value: 90 }, /** tuyết phủ 0..1 */ uSnow: { value: 0 }, uSigns: { value: null as THREE.Texture | null },
};
const VERT = `attribute vec2 aWall; attribute vec4 aTag; uniform highp sampler2D uRow; uniform highp usampler2D uLit;
varying vec3 vAt; varying vec3 vFace; varying vec2 vW; varying float vFlood; flat varying float vKind, vId; flat varying vec4 vA, vB, vC, vD, vE; flat varying uvec4 vL0, vL1;
`;
/** `discard` làm GPU của Apple mất phép bỏ điểm ảnh bị che, nên chỉ bật ở vật liệu có định nghĩa CUT: nhà đang bị cắt, vạch đường */
const FRAG = `#ifdef CUT
#define BO discard
#else
#define BO
#endif
varying vec3 vAt; varying vec3 vFace; varying vec2 vW; varying float vFlood; flat varying float vKind, vId; flat varying vec4 vA, vB, vC, vD, vE; flat varying uvec4 vL0, vL1;
uniform float uNight, uTime, uDeep, uHaze, uSnow; uniform sampler2D uSigns; uniform vec3 uTop, uLow, uEarth, uSun, uDir; uniform sampler2D uLamps; uniform vec4 uSpan;
const vec3 ROAD = vec3(.168, .156, .146), SNOW = vec3(.8, .84, .9);
float h1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 1.7); }
float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }
// phần của điểm ảnh rộng w nằm trong đoạn [a, b] của mỗi ô: đúng ở mọi khoảng cách
float pulse(float x, float a, float b, float w) { vec2 t = vec2(x + .5 * w, x - .5 * w), q = floor(t) * (b - a) + clamp(fract(t) - a, 0., b - a); return clamp((q.x - q.y) / w, 0., 1.); }
// hàng trong tiệm, theo thứ tự SHOPS ở signs.ts: ba màu, bề ngang một món, cao một ngăn kệ
const vec3 GA[10] = vec3[10](vec3(0.62, 0.16, 0.08), vec3(0.34, 0.08, 0.07), vec3(0.62, 0.34, 0.13), vec3(0.78, 0.72, 0.6), vec3(0.62, 0.72, 0.78), vec3(0.76, 0.17, 0.3), vec3(0.62, 0.7, 0.72), vec3(0.72, 0.5, 0.08), vec3(0.62, 0.1, 0.06), vec3(0.14, 0.19, 0.32)), GB[10] = vec3[10](vec3(0.8, 0.42, 0.06), vec3(0.07, 0.17, 0.28), vec3(0.78, 0.54, 0.27), vec3(0.3, 0.15, 0.07), vec3(0.1, 0.27, 0.5), vec3(0.86, 0.6, 0.12), vec3(0.08, 0.16, 0.32), vec3(0.28, 0.32, 0.35), vec3(0.84, 0.72, 0.5), vec3(0.6, 0.54, 0.44)), GC[10] = vec3[10](vec3(0.24, 0.42, 0.1), vec3(0.66, 0.52, 0.28), vec3(0.42, 0.2, 0.08), vec3(0.06, 0.28, 0.28), vec3(0.76, 0.3, 0.18), vec3(0.2, 0.42, 0.14), vec3(0.56, 0.09, 0.08), vec3(0.52, 0.09, 0.06), vec3(0.2, 0.32, 0.12), vec3(0.36, 0.1, 0.16)); const float GW[10] = float[10](0.17, 0.055, 0.2, 0.13, 0.26, 0.2, 0.14, 0.22, 0.24, 0.12), GH[10] = float[10](0.42, 0.36, 0.4, 0.36, 0.46, 0.5, 0.44, 0.46, 0.42, 0.62);
vec3 ware(int s, float a, float b) { return (a < .4 ? GA[s] : a < .72 ? GB[s] : GC[s]) * (.72 + .5 * b); }
float nib(float f) { uint i = uint(clamp(f, 0., 63.)), w = i >> 3u, s = (i & 7u) * 4u; uvec4 v = w < 4u ? vL0 : vL1; w &= 3u; uint q = w == 0u ? v.x : w == 1u ? v.y : w == 2u ? v.z : v.w; return float((q >> s) & 15u) / 15.; }
// trời mà mặt kính thấy: chân trời, đỉnh trời, và dãy nhà bên kia phố
vec3 seen(vec3 r, float seed) {
  vec3 c = mix(uLow, uTop, smoothstep(0., .62, r.y)); float a = atan(r.x, r.z) * 4.6 + seed, h = h1(vec2(floor(a), 3.)) * .34 + .04;
  vec3 town = mix(uLow * .42, uEarth * .55, .5) + uNight * vec3(.05, .04, .03); c = mix(town, c, smoothstep(-.02, .03, r.y - h * step(-.4, r.y)));
  return c + uSun * (pow(max(dot(r, uDir), 0.), 240.) * 3. + pow(max(dot(r, uDir), 0.), 12.) * .12);
}
`;
const BODY = `
float kinh = 0., roughK = roughnessFactor; vec3 self = vec3(0.); vec2 wx_ = dFdx(vW), wy_ = dFdy(vW), ww = max(abs(wx_) + abs(wy_), vec2(1e-4)); vec3 N = normalize(vFace), see = normalize(vAt - cameraPosition); float far_ = distance(cameraPosition, vAt), px = length(fwidth(vAt)), py = fwidth(vAt.y) + 1e-4;
if (vAt.y > vE.x) BO;
if (vKind > .5 && vKind < 2.5 || vKind > 12.5 && vKind < 13.5 || vKind > 15.5 && vKind < 16.5) {
  // tường kính lùi: ở gần thì khung, cửa đã có hình thật nên thôi vẽ
  bool deepShop = vKind > 15.5, shop = deepShop || vKind > 1.5 && vKind < 2.5; float bare_ = deepShop ? 1. - smoothstep(.04, .07, max(ww.x * .5, ww.y)) : 0.;
  vec2 size = shop ? vec2(vA.x * 2., 4.4) : vA.xy, p = shop ? vec2(vW.x * .5, vW.y) : vW, w = shop ? ww * vec2(.5, 1.) : ww, cell = floor(p), f = p - cell; vec4 o = shop ? (bare_ > .5 ? vec4(.0, 1., .13, 1.) : vec4(.06, .94, .13, .7)) : vB; float store = floor(cell.x / 2. + h1(vec2(vId, 2.)) * 2.), hs = h1(vec2(store, vId * 3.1 + 1.)); bool door = shop && bare_ < .5 && h1(cell + vId * 1.7) > .8; if (door) { o.x = .27; o.y = .73; o.z = .0; o.w = .62; } float style = shop ? 0. : vA.z;
  vec3 T = vec3(N.z, 0., -N.x), v = vec3(dot(see, T), see.y, -dot(see, N)), s = vec3(dot(uDir, T), uDir.y, dot(uDir, N)), base = diffuseColor.rgb;
  float big = max(w.x, w.y), near = uDeep * (1. - smoothstep(.05, .11, big)), d = vA.w * near;
  vec2 par = v.xy / max(v.z, .12) / size, q = f + par * d;
  float wx = pulse(p.x, o.x, o.y, w.x), wy = pulse(p.y, o.z, o.w, w.y), win = wx * wy, hit = mix(1., step(o.x, q.x) * step(q.x, o.y) * step(o.z, q.y) * step(q.y, o.w), step(.001, near));
  vec3 wall = base;
  if (style > .5 && style < 1.5) wall = mix(wall, vD.rgb, wx * (1. - wy) * .92); // sọc đứng: tấm dưới cửa một màu khác
  else if (style > 2.5) { wall = mix(wall, vD.rgb, wx); if (style > 3.5) { vec2 g = vec2(p.x + p.y * .5, p.x - p.y * .5) / 4.; float gw = w.x / 4. + w.y / 8.; wall = mix(wall, base, max(pulse(g.x, .0, .07, gw), pulse(g.y, .0, .07, gw))); } }
  else if (!shop && style < .5) { float ring = pulse(p.x, o.x - .06, o.y + .06, w.x) * pulse(p.y, o.z - .05, o.w + .075, w.y) * (1. - win); wall = mix(wall, mix(vD.rgb, base, .25), ring * .85); } // lanh tô, bậu cửa
  if (vKind > 12.5 && vKind < 13.5) wall *= 1. - .2 * pulse(vAt.y / .22, 0., .24, px / .22); // ván ốp ngang
  else if (style < 1.5) wall *= 1. - .1 * pulse(p.y, .0, .035, w.y) + .05 * (soft(vAt.xz * .35 + vAt.y * .6) - .5);
  if (style < .5 && !shop && vKind < 12. && px < .04) { // hàng gạch: chỉ thấy khi đứng gần
    vec2 b = vec2(p.x * vA.x / .22, vAt.y / .075), bw = vec2(w.x * vA.x / .22, py / .075); b.x += .5 * mod(floor(b.y), 2.); float seam = max(pulse(b.x, 0., .06, bw.x), pulse(b.y, 0., .16, bw.y)), kb = (1. - smoothstep(.012, .04, px)) * (1. - win); wall *= mix(1., (.86 + .26 * h1(floor(b))) * mix(1., 1.22, seam), kb); }
  if (shop) { // dải biển trên cửa, mỗi tiệm hai nhịp một màu
    vec3 tint = hs < .2 ? vec3(.46, .08, .06) : hs < .4 ? vec3(.05, .2, .2) : hs < .55 ? vec3(.06, .12, .27) : hs < .7 ? vec3(.62, .4, .1) : hs < .85 ? vec3(.07, .2, .1) : vec3(.1, .09, .09); float band = (1. - bare_) * pulse(p.x * .5, .02, .98, w.x * .5) * pulse(p.y, .76, .93, w.y), word = band * pulse(p.x * .5, .24, .76, w.x * .5) * pulse(p.y, .81, .885, w.y) * step(.32, h1(vec2(floor(p.x * 9.), store))) * (1. - smoothstep(.1, .5, big));
    wall = mix(wall, tint, band * step(hs, .93)); wall = mix(wall, vec3(.8, .76, .66), word); self += (tint * .5 * band + vec3(1., .85, .6) * word * 1.2) * uNight; wall = mix(wall, tint * .8, (1. - bare_) * pulse(p.y, .0, .13, w.y) * pulse(p.x, .06, .94, w.x) * (door ? 0. : 1.)); }
  // nắng lọt vào hốc: phần kính khuất sau mép tường thì tối
  float sunIn = 1.; if (s.z > .02 && near > 0.) { vec2 c = q + s.xy / s.z * d / size; sunIn = step(o.x, c.x) * step(c.x, o.y) * step(c.y, o.w); }
  vec3 jamb = base * (q.y < o.z ? 1.02 : q.y > o.w ? .42 : .66);
  kinh = win * hit; wall = mix(wall, jamb, win * (1. - hit));
  // sáng tối trong nhà
  float seed = vId * 7.13 + dot(floor(N * 2.5 + .5), vec3(3., 5., 11.)), run = max(vD.w, 1.), zone = floor((cell.x + floor(h1(vec2(cell.y, seed)) * run)) / run), share = shop ? 1. : nib(cell.y), hz = h1(vec2(zone * 1.7 + seed, cell.y + seed * .3)), hc = h1(cell + seed * 1.31);
  float on = step(hz, share) * step(vE.y > .5 ? .07 : .0, hc), mean = share * .93; on = shop ? step(uNight * .1, hc) : mix(on, mean, smoothstep(.45, 1.3, big));
  vec3 tone = vE.y > .5 && !shop ? mix(vec3(1., .74, .43), vec3(.7, .74, .74), step(.78, h1(vec2(zone, seed + cell.y * .7)))) * (.5 + .7 * h1(vec2(zone + 3., seed + cell.y * 1.3))) : mix(vec3(1., .66, .34), vec3(1., .8, .54), hc);
  float drop = step(1. - vE.z, h1(cell * 1.9 + seed)) * (.25 + .6 * h1(cell * 2.7 + seed)), blind = near > 0. || big < .5 ? step(o.w - (o.w - o.z) * drop, q.y) * step(.001, drop) : vE.z * .5; if (shop) blind = 0.;
  vec3 room = vC.rgb * .3; float glow = mix(.5, 1.25, clamp((f.y - o.z) / (o.w - o.z), 0., 1.));
  if (near > .01) { // dò tia vào hộp phòng: rộng hai nhịp, sâu 5 m, trần có dải đèn
    vec2 r0 = vec2(mod(cell.x, 2.) + q.x, q.y) * size, rs = vec2(size.x * 2., size.y); vec3 dir = vec3(v.xy, max(v.z, .02));
    float tx = (dir.x > 0. ? rs.x - r0.x : r0.x) / max(abs(dir.x), 1e-3), ty = (dir.y > 0. ? rs.y - r0.y : r0.y) / max(abs(dir.y), 1e-3), tz = (shop ? 2.6 : 5.) / dir.z, t = min(min(tx, ty), tz); vec3 h = vec3(r0, 0.) + dir * t;
    vec2 sg = vec2(h.x / .19, h.y / .5); float it = h1(floor(sg) + hs * 91. + cell.x * 3.), iy = fract(sg.y), ix = fract(sg.x); // kệ hàng: từng món cao thấp, tấm ván, vách sẫm
    vec3 c = shop && t == tz ? (h.y > 2.5 ? vec3(.66, .58, .46) : iy < .09 ? vec3(.62, .47, .32) : iy < .2 + .68 * it && ix > .1 && it > .12 ? (.5 + .38 * cos(6.283 * (fract(it * 7.3) * .8 + vec3(0., .3, .56)))) * (iy < .16 + .4 * it ? 1. : .8) : vec3(.16, .13, .11)) : t == tz ? mix(vec3(.62, .57, .5), vec3(.4, .47, .52), hz) * (h.y < 1.1 + .9 * h1(vec2(floor(h.x / 1.1), hc)) ? .45 : 1.) : t == ty ? (dir.y > 0. ? vec3(.8) + 3. * step(abs(fract(h.z / 1.7) - .5), .12) * step(abs(fract(h.x / 1.8) - .5), .3) * on : vec3(.3, .25, .22)) : vec3(.56, .54, .5);
    float fall = 1.5 / (1. + h.z * .16); room = mix(room, c * (.1 + .12 * (1. - uNight)) * (shop ? 2.4 : 1.), near); glow = mix(glow, dot(c, vec3(.33)) * fall * 1.5, near);
  }
  // khung kính
  float bar = 0.; if (style < .5 && !shop) bar = max(pulse(p.x, .5 * (o.x + o.y) - .012, .5 * (o.x + o.y) + .012, w.x), pulse(p.y, .5 * (o.z + o.w) - .012, .5 * (o.z + o.w) + .012, w.y)) * step(big, .3); else if (shop) bar = (1. - bare_) * max(pulse(p.x * (door ? 2. : 3.), .0, door ? .06 : .05, w.x * 3.), pulse(p.y, .53, .55, w.y)); else if (style > 1.5 && style < 2.5) bar = pulse(p.x, 0., .035, w.x);
  kinh *= 1. - bar; if (win * hit > 0.) wall = mix(wall, mix(vD.rgb, vec3(.5), .3), win * hit * bar);
  // kính soi trời: mỗi tấm nghiêng một chút nên mảng phản chiếu vỡ ra như thật
  vec3 R = reflect(see, normalize(N + (vec3(h1(cell + 1.3), h1(cell + 7.7), h1(cell + 4.1)) - .5) * .022 * (1. - smoothstep(.4, 1., big)))); float F = (.16 + .84 * pow(1. - clamp(v.z, 0., 1.), 4.)) * vC.w;
  vec3 pane = mix(room, vec3(.62, .6, .55) * (.35 + .65 * sunIn), blind * (style > 1.5 ? .3 : .75)); if (style > 2.5) kinh = max(kinh, wx * (1. - wy) * .55 * hit);
  diffuseColor.rgb = mix(wall, mix(vC.rgb * .6, pane, style > 1.5 ? .32 : .6) * mix(.55, 1., sunIn), kinh); self += kinh * seen(R, vId) * F * mix(1., .8, uNight);
  self += kinh * on * tone * glow * (1. - blind * .45) * mix(.1, 1.05 * (1. + .7 * smoothstep(150., 600., far_)), uNight * uNight * (1.6 - .6 * uNight)) * (shop ? 1.1 : 1.); roughK = mix(roughK, .3, kinh);
} else if (vKind > 2.5 && vKind < 3.5) diffuseColor.rgb *= .93 + .12 * soft(vAt.xz * .5) - .1 * max(pulse(vAt.x / 4., 0., .02, px / 4.), pulse(vAt.z / 4., 0., .02, px / 4.));
else if (vKind > 3.5 && vKind < 4.5) self += diffuseColor.rgb * mix(.16, 2.1, uNight * uNight);
else if (vKind > 4.5 && vKind < 5.5) self += vec3(3.4, .16, .08) * (.12 + .88 * smoothstep(.55, .95, sin(uTime * 2.4 + vAt.x) * .5 + .5)) * mix(.25, 1., uNight);
else if (vKind > 5.5 && vKind < 6.5) { float k = pulse(vW.x / 9., 0., .36, ww.x / 9.); if (k < .02) BO; diffuseColor.rgb = mix(ROAD * .97, diffuseColor.rgb, k); }
else if (vKind > 6.5 && vKind < 7.5) { float k = pulse(vW.x / 1.1, 0., .5, ww.x / 1.1); if (k < .02) BO; diffuseColor.rgb = mix(ROAD * .97, diffuseColor.rgb, k); }
else if (vKind > 7.5 && vKind < 8.5) diffuseColor.rgb *= 1. + .1 * (h1(floor(vAt.xz / 1.5)) - .5) * (1. - smoothstep(.2, .8, px)) - .2 * max(pulse(vAt.x / 1.5, 0., .03, px / 1.5), pulse(vAt.z / 1.5, 0., .03, px / 1.5)) * (1. - smoothstep(.3, 1., px));
else if (vKind > 8.5 && vKind < 9.5) diffuseColor.rgb *= .86 + .28 * soft(vAt.xz * .16) + .16 * (soft(vAt.xz * 1.7) - .5) * (1. - smoothstep(.3, 1., px)) + (.3 * (soft(vAt.xz * vec2(7., 9.)) - .5) + .34 * (soft(vAt.xz * vec2(23., 31.)) - .5)) * (1. - smoothstep(.02, .12, px));
else if (vKind > 9.5 && vKind < 10.5) diffuseColor.rgb *= .9 + .22 * soft(vAt.xz * .13) + .14 * (soft(vAt.xz * vec2(.9, .9)) - .5);
else if (vKind > 10.5 && vKind < 11.5) diffuseColor.rgb *= 1. - .6 * pulse(vAt.y / .5, 0., .5, py / .5);
else if (vKind > 11.5 && vKind < 12.5) { vec3 R = reflect(see, N); self += diffuseColor.rgb * seen(R, 0.) * .9; diffuseColor.rgb *= .5; roughK = .35; }
else if (vKind > 18.5) { // kính tiệm: dò tia vào phòng 5,2 x 3,3 x 3,8 m; tủ bày sát kính, quầy, đèn thả, kệ cuối phòng
  float code = floor(vW.y * .1), door = step(9.5, code); int s = int(code - door * 10.); vec2 q = vec2(vW.x, mod(vW.y, 10.)); vec3 T = vec3(N.z, 0., -N.x), v = vec3(dot(see, T), see.y, max(-dot(see, N), .03)); v.xy += vec2(lessThan(abs(v.xy), vec2(1e-3))) * 2e-3;
  float gw = GW[s], tx = ((v.x > 0. ? 2.6 : -2.6) - q.x) / v.x, ty = ((v.y > 0. ? 3.3 : 0.) - q.y) / v.y, tz = 3.8 / v.z, t = min(min(tx, ty), tz); vec3 h = vec3(q, 0.) + v * t, wood = vec3(.36, .22, .12), wallC = mix(vec3(.72, .64, .5), GA[s], .12), c;
  float blur = smoothstep(.25, .9, px / gw); vec3 mean = (GA[s] * .4 + GB[s] * .32 + GC[s] * .28) * .62;
  if (t == tz) { vec2 g = vec2(h.x / gw, h.y / GH[s]), i = floor(g), f = g - i; float r = h1(i + float(s) * 17.), e = .34 + .5 * h1(i + 9.); c = h.y > 2.35 ? wallC : f.y < .07 ? wood * 1.5 : f.y < .07 + e && f.x > .05 && f.x < .95 && h1(i + 31.) > .1 ? ware(s, r, h1(i + 4.)) * (.72 + .36 * sin(3.14 * f.x)) : wood * .34; c = mix(c, h.y > 2.35 ? wallC : mean, blur); }
  else if (t == ty) c = v.y > 0. ? vec3(.78, .74, .66) : mix(vec3(.42, .3, .19), vec3(.3, .2, .12), step(.5, fract(h.x * 2.2))) * (.9 + .2 * h1(floor(vec2(h.x * 4.4, h.z * .8))));
  else c = wallC * (h.y < 1.1 ? .62 : .9);
  float tc = 2.3 / v.z; vec3 hc = vec3(q, 0.) + v * tc; if (tc < t && abs(hc.x + .4) < 1.5) { vec2 i = vec2(floor(hc.x / (gw * 1.2)), 71.); float up = .06 + .26 * h1(i); if (hc.y < 1.) { t = tc; c = mix(wood * 1.25, GB[s], .25) * (abs(fract(hc.x / .75) - .5) > .44 || hc.y > .94 ? 1.3 : 1.); } else if (hc.y < 1. + up && h1(i + 3.) > .3) { t = tc; c = mix(ware(s, h1(i + 5.), h1(i + 6.)), mean, blur); } }
  float td = .36 / v.z; vec3 hd = vec3(q, 0.) + v * td; if (td < t && door < .5) { float a = hd.x / (gw * 1.5), i = floor(a), f = a - i, top = .76 + (.12 + .34 * h1(vec2(i, 5.))) * sqrt(max(0., 1. - pow(abs(f * 2. - 1.), 3.))); if (hd.y < .76) { t = td; c = wood * 1.9; } else if (hd.y < top && h1(vec2(i, 8.)) > .22) { t = td; c = mix(ware(s, h1(vec2(i, 6.)), h1(vec2(i, 7.))) * (.74 + .34 * sin(3.14 * f)), mean, blur); } }
  float far2 = q.y > 0. ? t * v.z : 0.; vec3 light = vec3(.3, .29, .28) * exp(-far2 * .22) * (1. - .75 * uNight) + vec3(1., .74, .44) * mix(.24, 1.05, uNight) * exp(-abs(far2 - 1.6) * .3) * (.72 + .28 * smoothstep(0., 2.4, h.y));
  vec3 room = c * light; float tl = 1.6 / v.z; vec3 hl = vec3(q, 0.) + v * tl; if (tl < t) { vec2 e = vec2((fract(hl.x / 1.3) - .5) * 1.3, hl.y - 2.5); float d = length(e * vec2(1., 1.25)); room = e.y > 0. && abs(e.x) < .012 ? vec3(.03) : mix(room, vec3(1.5, 1.05, .6), 1. - smoothstep(.1, .13 + px, d)); room += vec3(1., .66, .32) * .2 * exp(-d * 3.4); }
  vec3 R = reflect(see, N); float F = .05 + .8 * pow(1. - clamp(v.z, 0., 1.), 4.5); self += room * (1. - F) + seen(R, vId + floor(q.x)) * F * mix(.9, .5, uNight); diffuseColor.rgb = vec3(.015); roughK = .3; kinh = 1.; }
else if (vKind > 17.5) { float a = vAt.z / .28; diffuseColor.rgb *= (.86 + .24 * h1(vec2(floor(a), 4.))) * (1. - .5 * pulse(a, 0., .07, px / .28)) * (.94 + .12 * soft(vAt.xz * vec2(1.4, 14.))); }
else if (vKind > 16.5) { diffuseColor.rgb *= textureGrad(uSigns, vW, wx_, wy_).rgb; self += diffuseColor.rgb * vec3(1., .82, .58) * uNight * uNight * .55; }
else if (vKind > 14.5) { // ruộng ngoài phố: thửa lệch nhau, luống chỉ thấy khi gần
  vec2 u = vec2(vAt.x * .97 + vAt.z * .23, vAt.z * .97 - vAt.x * .23) / vec2(150., 105.); u.x += h1(vec2(floor(u.y), 5.)) * .8; vec2 i = floor(u), f = u - i, w = fwidth(vAt.xz) / 110.; float k = h1(i + 3.), e = h1(i + 9.);
  vec3 c = k < .3 ? vec3(.36, .39, .16) : k < .52 ? vec3(.56, .46, .2) : k < .72 ? vec3(.24, .33, .13) : k < .86 ? vec3(.45, .34, .2) : vec3(.3, .4, .19); float hedge = max(pulse(f.x + .02, 0., .035, max(w.x, .002)), pulse(f.y + .02, 0., .045, max(w.y, .002)));
  c *= .9 + .2 * soft(vAt.xz * .05) + .12 * (soft(vAt.xz * .5) - .5) * (1. - smoothstep(.5, 2., px)) + .1 * sin((e > .5 ? vAt.x : vAt.z) * 2.1) * (1. - smoothstep(.4, 1., px)); diffuseColor.rgb = mix(c, vec3(.13, .2, .08), hedge * .8) * diffuseColor.rgb; }
else if (vKind > 13.5) { vec3 R = reflect(see, N); float F = .2 + .8 * pow(1. - abs(dot(see, N)), 4.); self += seen(R, vId) * F; diffuseColor.rgb *= .4; self += vec3(1., .72, .42) * uNight * uNight * (.16 + .3 * soft(vAt.xz * .3 + vAt.y * .12)); roughK = .25; }
if (uSnow > .001 && !(vKind > 3.5 && vKind < 5.5) && !(vKind > 13.5 && vKind < 14.5)) { // tuyết đọng mặt ngửa; đường và vỉa hè đã cào, còn vệt
  float up = smoothstep(.5, .82, N.y), wear = vKind > 9.5 && vKind < 10.5 || vKind > 5.5 && vKind < 7.5 ? .16 + .5 * smoothstep(.5, .75, soft(vAt.xz * .22) * .6 + soft(vAt.xz * 1.3) * .4) : vKind > 7.5 && vKind < 8.5 ? .3 + .6 * smoothstep(.42, .62, soft(vAt.xz * .45) * .7 + soft(vAt.xz * 2.1) * .3) : .97, k = up * wear * uSnow * (1. - kinh);
  diffuseColor.rgb = mix(diffuseColor.rgb, SNOW * (.94 + .06 * soft(vAt.xz * .9)), k); roughK = mix(roughK, .7, k); }
`;
const MORE = `
if (uNight > .01) { // đèn đường hắt lên mặt đất và chân tường, đèn sân khấu hắt lên bậc thụt
  float lamp = texture2D(uLamps, (vAt.xz - uSpan.xy) / uSpan.zw).r * exp(-max(vAt.y - .3, 0.) * .2); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .36) * lamp * uNight * mix(2.1, .95, smoothstep(80., 450., far_)) * (1. - kinh);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .76, .46) * vFlood * uNight * 1.5 * (1. - kinh * .8);
}
totalEmissiveRadiance += self;`;
const HAZE = `#ifdef USE_FOG
  { float k = smoothstep(fogNear, fogFar, vFogDepth) * mix(mix(.3, 1., smoothstep(fogNear, fogFar * .75, vFogDepth)), 1., exp(-max(vAt.y - 8., 0.) / uHaze)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, k); }
#endif`;
/** `extra`: mã thêm vào cuối bước chuẩn bị đỉnh (cây, xe) */
export function townMaterial(cut = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 }); if (cut) m.defines = { ...m.defines, CUT: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <begin_vertex>', `#include <begin_vertex>
  int row = int(aTag.x + .5); vKind = aTag.y; vId = aTag.x; vW = aWall; vFlood = color.a; 
#ifdef USE_BATCHING
  vFace = mat3(batchingMatrix) * normal;
#else
  vFace = normal;
#endif
  vA = texelFetch(uRow, ivec2(0, row), 0); vB = texelFetch(uRow, ivec2(1, row), 0); vC = texelFetch(uRow, ivec2(2, row), 0); vD = texelFetch(uRow, ivec2(3, row), 0); vE = texelFetch(uRow, ivec2(4, row), 0); vL0 = texelFetch(uLit, ivec2(0, row), 0); vL1 = texelFetch(uLit, ivec2(1, row), 0);`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a = 1.;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${BODY}\nroughnessFactor = roughK;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${MORE}`).replace('#include <fog_fragment>', HAZE);
  };
  m.customProgramCacheKey = () => 'troi-thanh-pho';
  return vivid(m, 0.98);
}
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform float uNight, uHaze, uSnow; uniform sampler2D uLamps; uniform vec4 uSpan;\n${head}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif (uSnow > .001) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .84, .9), uSnow * .85 * smoothstep(.45, .8, transformDirectionByInverseViewMatrix(normal, viewMatrix).y));\nif (uNight > .01) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .36) * texture2D(uLamps, (vAt.xz - uSpan.xy) / uSpan.zw).r * exp(-max(vAt.y - .3, 0.) * .2) * uNight * 1.5;\n${glow}`).replace('#include <fog_fragment>', HAZE);
  };
  m.customProgramCacheKey = () => `troi-${key}`;
  return vivid(m, tint);
}
/** Tán lá: mép răng cưa và đốm sáng tối theo cụm lá, khỏi thêm tam giác. Xa thì tắt dần. */
export const LEAF_HEAD = `float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
export const LEAF = `{ float px = length(fwidth(vAt)), near = 1. - smoothstep(.03, .11, px); if (near > 0. && vColor.a > .3 && vColor.a < .7) { float a = n3(vAt * 5.5), b = n3(vAt * 13.), e = abs(dot(normal, normalize(vViewPosition)));
  if (e < near * (.18 + .5 * b) * step(.25, b)) discard; diffuseColor.rgb *= mix(1., (.72 + .4 * a) * (.8 + .4 * b), near); normal = normalize(normal + (vec3(a, b, n3(vAt * 9. + 5.)) - .5) * .9 * near); } }`;

/** Tháp soi xuống nước: mỗi toà một hộp, tia cắt hộp bằng toán. Phép soi của core chỉ thấy thứ đang ở trong khung hình, còn đỉnh tháp thường nằm ngoài. */
const BOXES = 24, boxes = new Float32Array(BOXES * 2 * 4), boxTex = new THREE.DataTexture(boxes, 2, BOXES, THREE.RGBAFormat, THREE.FloatType);
export const MIRROR_U = { uBox: { value: boxTex }, uBoxes: { value: 0 }, uRow: U.uRow, uLit: U.uLit, uNight: U.uNight, uLow: U.uLow, uTop: U.uTop, uSun: U.uSun, uDir: U.uDir };
export function reflectTowers(list: readonly { x: number; z: number; w: number; d: number; top: number; row: number; color: readonly [number, number, number] }[]): void {
  list.slice(0, BOXES).forEach((t, i) => boxes.set([t.x, t.z, t.w / 2, t.d / 2, t.top, t.row, 0, 0], i * 8)); list.slice(0, BOXES).forEach((t, i) => { boxes[i * 8 + 6] = t.color[0] + Math.floor(t.color[1] * 255); boxes[i * 8 + 7] = t.color[2]; }); boxTex.needsUpdate = true; MIRROR_U.uBoxes.value = Math.min(BOXES, list.length);
}
export const MIRROR_TOWERS = `uniform highp sampler2D uBox, uRow; uniform highp usampler2D uLit; uniform int uBoxes; uniform float uNight; uniform vec3 uLow, uTop, uSun, uDir;
float tw(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 1.7); }
vec4 towers(vec3 o, vec3 d) { // rgb và 1 nếu trúng một toà cao hơn dãy nhà thấp ven bờ
  float best = 1e9; vec4 A = vec4(0.), B = A; vec3 n = vec3(0.), inv = 1. / (abs(d) + 1e-5) * sign(d + 1e-9);
  for (int i = 0; i < uBoxes; i++) { vec4 a = texelFetch(uBox, ivec2(0, i), 0), b = texelFetch(uBox, ivec2(1, i), 0); vec3 lo = (vec3(a.x - a.z, 0., a.y - a.w) - o) * inv, hi = (vec3(a.x + a.z, b.x, a.y + a.w) - o) * inv, s = min(lo, hi), e = max(lo, hi); float t = max(max(s.x, s.y), s.z), f = min(min(e.x, e.y), e.z); if (t > 0. && t < f && t < best) { best = t; A = a; B = b; n = s.x > s.z ? vec3(-sign(d.x), 0., 0.) : vec3(0., 0., -sign(d.z)); } }
  if (best > 1e8) return vec4(0.); vec3 h = o + d * best; if (h.y < 24.) return vec4(0.); int row = int(B.y + .5); vec4 r = texelFetch(uRow, ivec2(0, row), 0), w = texelFetch(uRow, ivec2(1, row), 0), g = texelFetch(uRow, ivec2(2, row), 0); vec2 p = vec2(n.x != 0. ? h.z : h.x, h.y) / r.xy, c = floor(p), f = p - c;
  float glass = clamp((w.y - w.x) * (w.w - w.z), 0., 1.), win = step(w.x, f.x) * step(f.x, w.y) * step(w.z, f.y) * step(f.y, w.w); vec3 wall = vec3(fract(B.z), floor(B.z) / 255., B.w), lit = wall * (uSun * max(dot(n, uDir), 0.) * .9 + mix(uLow, uTop, .5) * .55), sky = mix(uLow, uTop, .35) * .7; vec3 col = mix(lit, mix(g.rgb * mix(.8, .05, uNight), sky, .5), glass);
  uint fl = uint(clamp(c.y, 0., 63.)), k = fl >> 3u; uvec4 v = texelFetch(uLit, ivec2(k < 4u ? 0 : 1, row), 0); k &= 3u; float share = float(((k == 0u ? v.x : k == 1u ? v.y : k == 2u ? v.z : v.w) >> ((fl & 7u) * 4u)) & 15u) / 15.; col += mix(glass * share * .8, win * step(tw(vec2(floor(c.x / 4.) + B.y * 7., c.y)), share), .45) * vec3(1., .74, .43) * uNight * uNight * 1.25; return vec4(col, 1.); }
`;
