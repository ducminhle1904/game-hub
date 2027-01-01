// Vật liệu của mọi ngôi nhà: tường hai tam giác, cửa sổ vẽ bằng toán theo bảng ở build/facades.ts, đèn đọc theo từng ô cửa ở `uWin`.
// Cửa sổ lọc bằng tích phân nên xa bao nhiêu cũng không lấm tấm; gần thì có bề dày tường và phòng bên trong.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { ROWS, TEX, faceTable } from '../build/facades.ts';
import { K } from '../build/mesh.ts';

const rows = new THREE.DataTexture(faceTable(), TEX, ROWS, THREE.RGBAFormat, THREE.FloatType); rows.needsUpdate = true;
/** bảng nhà và bảng đèn: cạnh ảnh, điểm ảnh */ export const NHA = 64, WIN = 512;
const v4 = (n: number, w = 0) => Array.from({ length: n }, () => new THREE.Vector4(0, -99, 0, w));
/** Đọc lại ở mọi vật liệu, nên đổi là ăn ngay. Các tên từ `uNight` tới `uRim` trùng `U` của `render`: gọi `nhaPaint(U)` thì dùng chung giá trị của họ. */
export const U = {
  uNight: { value: 0 }, uTime: { value: 0 }, uSnow: { value: 0 }, uLampMap: { value: null as THREE.Texture | null }, uLampK: { value: 1 / 600 }, uGlow: { value: v4(12, 1) }, uGlowC: { value: v4(12) }, uGlowN: { value: 0 }, uSoot: { value: v4(4, 1) }, uSootN: { value: 0 }, uWet: { value: new THREE.Vector2() }, uRim: { value: 0 },
  uRow: { value: rows }, /** mỗi hình trong kho bốn số: gốc trong bảng đèn, số ô một tầng, cao tầng và cao nền (cm), độ cao cắt (âm: đang mở mái) */ uNha: { value: null as THREE.Texture | null }, uWin: { value: null as THREE.Texture | null }, /** chỗ máy quay, dùng chung cho lượt hình và lượt bóng: tường đã hạ thì bóng của nó cũng hạ */ uEye: { value: new THREE.Vector3() }, uSigns: { value: null as THREE.Texture | null },
  uRise: { value: 0.5 }, uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uEarth: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uDir: { value: new THREE.Vector3(0, 1, 0) }, /** 1: có hốc cửa và phòng */ uDeep: { value: 1 }, /** sương loãng dần theo độ cao, mét */ uHaze: { value: 90 },
};
/** Cắt nhà theo độ cao ở đỉnh, không `discard`: phần trên dẹt xuống thành nắp. Đang mở mái thì tường quay về phía máy quay thấp hơn 2,25 m và bỏ nắp. */
const CUT = `#ifdef USE_BATCHING
  int inst_ = int(getIndirectIndex(gl_DrawID)); vec4 H_ = texelFetch(uNha, ivec2(inst_ % ${NHA}, inst_ / ${NHA}), 0); mat3 turn_ = mat3(batchingMatrix); vec2 mid_ = batchingMatrix[3].xz;
#else
  vec4 H_ = vec4(-1., 1., 310., 9e3); mat3 turn_ = mat3(1.); vec2 mid_ = vec2(0.);
#endif
  float cut_ = abs(H_.w); bool gone_ = false; if (H_.w < 0.) { // mở mái: tường phía người xem hạ còn ngang hông; mảnh nào không bắt đầu từ sàn thì bỏ cả mảnh (xem hàm chia ở mesh.ts)
    int wall_ = int(_tag.y + .5) & 15; bool thap_ = wall_ == 10, canh_ = wall_ == 11; if (thap_) wall_ = 0; if (canh_) wall_ = 1; float own_ = _tag.z; vec2 c_ = normalize((transpose(turn_) * (uEye - vec3(mid_.x, 0., mid_.y))).xz + 1e-3); vec4 k_ = smoothstep(.05, .3, vec4(c_.y, c_.x, -c_.y, -c_.x)) * vec4(ivec4(wall_, wall_ >> 1, wall_ >> 2, wall_ >> 3) & 1); cut_ -= 2.25 * max(max(k_.x, k_.y), max(k_.z, k_.w));
    if (wall_ == 5) cut_ = 9e3; else gone_ = wall_ == 15 ? true : thap_ ? (floor(transformed.y * 2. + .513) - own_ + 1.) * .5 > cut_ - .8 : own_ < .5 ? transformed.y > cut_ + .001 && abs(normal.y) > .35 : (floor(transformed.y * 20. + .513) - own_ + 1.) * .05 > cut_ - (canh_ ? .7 : wall_ == 0 ? .8 : .42); }`;
const VERT = `attribute vec4 _tag; uniform highp sampler2D uRow, uNha; uniform vec3 uEye;
varying vec3 vAt, vFace; varying vec2 vW; varying float vFlood, vOver; flat varying float vKind, vId, vCode; flat varying vec3 vR; flat varying vec4 vA, vB, vC, vD, vE;
`;
const FRAG = `varying vec3 vAt, vFace; varying vec2 vW; varying float vFlood, vOver; flat varying float vKind, vId, vCode; flat varying vec3 vR; flat varying vec4 vA, vB, vC, vD, vE;
uniform float uNight, uTime, uDeep, uHaze, uSnow, uLampK; uniform sampler2D uSigns, uLampMap; uniform highp sampler2D uWin; uniform vec3 uTop, uLow, uEarth, uSun, uDir; uniform vec2 uWet; uniform vec4 uGlow[12], uGlowC[12], uSoot[4]; uniform int uGlowN, uSootN;
const vec3 ROAD = vec3(.168, .156, .146), SNOW = vec3(.8, .84, .9);
float h1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 1.7); }
float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }
// phần của điểm ảnh rộng w nằm trong đoạn [a, b] của mỗi ô: đúng ở mọi khoảng cách
float pulse(float x, float a, float b, float w) { vec2 t = vec2(x + .5 * w, x - .5 * w), q = floor(t) * (b - a) + clamp(fract(t) - a, 0., b - a); return clamp((q.x - q.y) / w, 0., 1.); }
// đèn của ô cửa thứ i, tầng f; i = -1: trung bình cả tầng; f = -1: trung bình cả nhà
float lampOf(float f, float i) { if (vR.x < 0.) return 0.; int k = int(vR.x + (f < -.5 ? 0. : 1. + f * (vR.y + 1.) + mod(i, vR.y) * step(-.5, i) + step(-.5, i)) + .5); return texelFetch(uWin, ivec2(k % ${WIN}, k / ${WIN}), 0).r; }
// hàng trong tiệm, theo thứ tự SHOPS ở signs.ts: ba màu, bề ngang một món, cao một ngăn kệ
const vec3 GA[10] = vec3[10](vec3(0.62, 0.16, 0.08), vec3(0.34, 0.08, 0.07), vec3(0.62, 0.34, 0.13), vec3(0.78, 0.72, 0.6), vec3(0.62, 0.72, 0.78), vec3(0.76, 0.17, 0.3), vec3(0.62, 0.7, 0.72), vec3(0.72, 0.5, 0.08), vec3(0.62, 0.1, 0.06), vec3(0.14, 0.19, 0.32)), GB[10] = vec3[10](vec3(0.8, 0.42, 0.06), vec3(0.07, 0.17, 0.28), vec3(0.78, 0.54, 0.27), vec3(0.3, 0.15, 0.07), vec3(0.1, 0.27, 0.5), vec3(0.86, 0.6, 0.12), vec3(0.08, 0.16, 0.32), vec3(0.28, 0.32, 0.35), vec3(0.84, 0.72, 0.5), vec3(0.6, 0.54, 0.44)), GC[10] = vec3[10](vec3(0.24, 0.42, 0.1), vec3(0.66, 0.52, 0.28), vec3(0.42, 0.2, 0.08), vec3(0.06, 0.28, 0.28), vec3(0.76, 0.3, 0.18), vec3(0.2, 0.42, 0.14), vec3(0.56, 0.09, 0.08), vec3(0.52, 0.09, 0.06), vec3(0.2, 0.32, 0.12), vec3(0.36, 0.1, 0.16)); const float GW[10] = float[10](0.17, 0.055, 0.2, 0.13, 0.26, 0.2, 0.14, 0.22, 0.24, 0.12), GH[10] = float[10](0.42, 0.36, 0.4, 0.36, 0.46, 0.5, 0.44, 0.46, 0.42, 0.62);
vec3 ware(int s, float a, float b) { return (a < .4 ? GA[s] : a < .72 ? GB[s] : GC[s]) * (.72 + .5 * b); }
// trời mà mặt kính thấy: chân trời, đỉnh trời, và dãy nhà bên kia phố
vec3 seen(vec3 r, float seed) {
  vec3 c = mix(uLow, uTop, smoothstep(0., .62, r.y)); float a = atan(r.x, r.z) * 4.6 + seed, h = h1(vec2(floor(a), 3.)) * .34 + .04;
  vec3 town = mix(uLow * .42, uEarth * .55, .5) + uNight * vec3(.05, .04, .03); c = mix(town, c, smoothstep(-.02, .03, r.y - h * step(-.4, r.y)));
  return c + uSun * (pow(max(dot(r, uDir), 0.), 240.) * 3. + pow(max(dot(r, uDir), 0.), 12.) * .12);
}
// hàng gạch xây so le, chỉ thấy khi đứng gần
float bricks(vec2 m, vec2 w, float px) { vec2 b = m / vec2(.22, .075), bw = w / vec2(.22, .075); b.x += .5 * mod(floor(b.y), 2.); float seam = max(pulse(b.x, 0., .06, bw.x), pulse(b.y, 0., .16, bw.y)); return mix(1., (.86 + .26 * h1(floor(b))) * mix(1., 1.22, seam), 1. - smoothstep(.012, .04, px)); }
`;
const BODY = `
int kd = int(vKind + .5); float kinh = 0., roughK = roughnessFactor; vec3 self = vec3(0.); vec2 wx_ = dFdx(vW), wy_ = dFdy(vW), ww = max(abs(wx_) + abs(wy_), vec2(1e-4)); vec3 N = normalize(vFace), see = normalize(vAt - cameraPosition); float far_ = distance(cameraPosition, vAt), px = length(fwidth(vAt)), py = fwidth(vAt.y) + 1e-4;
vec3 T = vec3(N.z, 0., -N.x), v = vec3(dot(see, T), see.y, -dot(see, N)); float along = dot(vAt, T);
if (vOver > .99) diffuseColor.rgb = vec3(.36, .35, .33); // nắp ở chỗ nhà bị cắt
else if (kd == ${K.wall} || kd == ${K.siding} || kd == ${K.stone} || kd == ${K.smooth}) {
  vec2 size = vec2(vA.x, vR.z), p = vW, w = ww, cell = floor(p), f = p - cell; vec4 o = vB; float style = vA.y, rim = vE.w; vec3 s = vec3(dot(uDir, T), uDir.y, dot(uDir, N)), base = diffuseColor.rgb;
  float big = max(w.x, w.y), near = uDeep * (1. - smoothstep(.05, .11, big)), d = vA.z * near; vec2 par = v.xy / max(v.z, .12) / size, q = f + par * d, open_ = vec2(o.y - o.x, o.w - o.z);
  float wx = pulse(p.x, o.x, o.y, w.x), wy = pulse(p.y, o.z, o.w, w.y), win = wx * wy, hit = mix(1., step(o.x, q.x) * step(q.x, o.y) * step(o.z, q.y) * step(q.y, o.w), step(.001, near));
  if (rim > 2.5 && rim < 3.5 && big < .5) { float hw = open_.x * .5 * size.x; vec2 a = (f - vec2(.5 * (o.x + o.y), o.w)) * size + vec2(0., hw); if (a.y > 0.) win *= 1. - smoothstep(hw - px, hw + px * .5, length(a)); a = (q - vec2(.5 * (o.x + o.y), o.w)) * size + vec2(0., hw); if (near > 0. && a.y > 0.) hit *= step(length(a), hw); } // đỉnh vòm
  vec3 wall = base;
  if (kd == ${K.siding}) wall *= 1. - .2 * pulse(vAt.y / .15, 0., .22, px / .15); // ván ốp ngang
  else if (style < 1.5) wall *= 1. - .08 * pulse(p.y, .0, .03, w.y) + .05 * (soft(vec2(along * .35, vAt.y * .5) + vId) - .5);
  if (px < .04) { if (kd == ${K.wall}) wall *= mix(1., bricks(vec2(along, vAt.y), vec2(px, py), px), 1. - win); else if (kd == ${K.stone}) { vec2 b = vec2(along / 1.1, vAt.y / .52); b.x += .5 * mod(floor(b.y), 2.); wall *= mix(1., (.94 + .1 * h1(floor(b))) * (1. - .28 * max(pulse(b.x, 0., .012, px / 1.1), pulse(b.y, 0., .025, py / .52))), (1. - smoothstep(.02, .04, px)) * (1. - win)); } }
  if (style > .5 && style < 1.5) wall = mix(wall, vD.rgb, wx * (1. - wy) * .92); // sọc đứng: tấm dưới cửa một màu khác
  else if (style > 2.5) { wall = mix(wall, vD.rgb, wx); if (style > 3.5) { vec2 g = vec2(p.x + p.y * .5, p.x - p.y * .5) / 4.; float gw = w.x / 4. + w.y / 8.; wall = mix(wall, base, max(pulse(g.x, .0, .07, gw), pulse(g.y, .0, .07, gw))); } }
  else if (style < .5 && rim > .5) { // bậu cửa, lanh tô, khung gỗ
    vec2 e = vec2(.1, .1) / size; float all = pulse(p.x, o.x - e.x, o.y + e.x, w.x), arc = rim > 2.5 && rim < 3.5 ? open_.x * .5 * size.x / size.y : 0., side = arc > 0. ? all * pulse(p.y, o.z - e.y, o.w - arc, w.y) + step(o.w - arc, f.y) * (1. - smoothstep(.1, .1 + px, length((f - vec2(.5 * (o.x + o.y), o.w - arc)) * size) - arc * size.y)) : rim < 1.5 || rim > 3.5 ? all * (pulse(p.y, o.z - e.y * 1.3, o.z, w.y) + pulse(p.y, o.w, o.w + e.y * (rim > 3.5 ? 3.2 : 2.2), w.y)) : all * pulse(p.y, o.z - e.y, o.w + e.y * (rim > 2.5 ? 2.2 : 1.3), w.y); wall = mix(wall, mix(vD.rgb, base, rim > 2.5 && rim < 3.5 ? .45 : .12), clamp(side, 0., 1.) * (1. - win)); }
  // nắng lọt vào hốc: phần kính khuất sau mép tường thì tối
  float sunIn = 1.; if (s.z > .02 && near > 0.) { vec2 c = q + s.xy / s.z * d / size; sunIn = step(o.x, c.x) * step(c.x, o.y) * step(c.y, o.w); }
  vec3 jamb = base * (q.y < o.z ? 1.02 : q.y > o.w ? .42 : .66); kinh = win * hit; wall = mix(wall, jamb, win * (1. - hit));
  // sáng tối trong nhà: mỗi ô cửa một số, xa thì trung bình tầng, xa nữa thì trung bình nhà
  float seed = vId * 7.13, run = max(vD.w, 1.), zone = floor(cell.x / run), hz = h1(vec2(zone * 1.7 + seed, cell.y + seed * .3)), hc = h1(cell + seed * 1.31), on = big > .45 ? mix(lampOf(cell.y, -1.), lampOf(-1., 0.), smoothstep(.7, 1.6, w.y)) : 0.; if (big < 1.3) on = mix(lampOf(cell.y, cell.x), on, smoothstep(.45, 1.3, big));
  vec3 tone = vE.x > .5 ? mix(vec3(1., .74, .43), vec3(.7, .74, .74), step(.78, h1(vec2(zone, seed + cell.y * .7)))) * (.6 + .6 * h1(vec2(zone + 3., seed + cell.y * 1.3))) : mix(vec3(1., .66, .34), vec3(1., .8, .54), hc);
  float drop = step(1. - vC.w, h1(cell * 1.9 + seed)) * (.25 + .6 * h1(cell * 2.7 + seed)), blind = near > 0. || big < .5 ? step(o.w - open_.y * drop, q.y) * step(.001, drop) : vC.w * .5;
  vec3 room = vC.rgb * .3; float glow = mix(.5, 1.25, clamp((f.y - o.z) / open_.y, 0., 1.));
  if (near > .01) { // dò tia vào hộp phòng: rộng hai nhịp, sâu 5 m, trần có dải đèn
    vec2 r0 = vec2(mod(cell.x, 2.) + q.x, q.y) * size, rs = vec2(size.x * 2., size.y); vec3 dir = vec3(v.xy, max(v.z, .02));
    float tx = (dir.x > 0. ? rs.x - r0.x : r0.x) / max(abs(dir.x), 1e-3), ty = (dir.y > 0. ? rs.y - r0.y : r0.y) / max(abs(dir.y), 1e-3), tz = 5. / dir.z, t = min(min(tx, ty), tz); vec3 h = vec3(r0, 0.) + dir * t;
    vec3 c = t == tz ? mix(vec3(.62, .57, .5), vec3(.4, .47, .52), hz) * (h.y < 1.1 + .9 * h1(vec2(floor(h.x / 1.1), hc)) ? .45 : 1.) : t == ty ? (dir.y > 0. ? vec3(.8) + 3. * step(abs(fract(h.z / 1.7) - .5), .12) * step(abs(fract(h.x / 1.8) - .5), .3) * on * vE.x : vec3(.3, .25, .22)) : vec3(.56, .54, .5);
    float fall = 1.5 / (1. + h.z * .16); room = mix(room, c * (.1 + .12 * (1. - uNight)), near); glow = mix(glow, dot(c, vec3(.33)) * fall * 1.5, near);
  }
  // khung kính và nan
  float bar = 0.; if (style < .5) { vec2 n = vE.yz, m = n / (open_ * size), t = (q - o.xz) / open_ * n, tw_ = w * n / open_, hb = .017 * m, e = abs(t - floor(t + .5)), edge = step(.5, floor(t + .5)) * step(floor(t + .5), n - .5); hb = mix(m * .045, hb, edge); vec2 c = clamp((hb - e) / max(tw_, 1e-4) + .5, 0., 1.); bar = mix(max(c.x, c.y), .16 + .03 * (n.x + n.y), smoothstep(.25, .8, max(tw_.x, tw_.y))); } else if (style > 1.5 && style < 2.5) bar = pulse(p.x, 0., .035, w.x);
  wall = mix(wall, mix(vD.rgb, vec3(.5), .12) * (near > 0. ? .92 : 1.), kinh * bar); kinh *= 1. - bar;
  // kính soi trời: mỗi tấm nghiêng một chút nên mảng phản chiếu vỡ ra như thật
  vec3 R = reflect(see, normalize(N + (vec3(h1(cell + 1.3), h1(cell + 7.7), h1(cell + 4.1)) - .5) * .022 * (1. - smoothstep(.4, 1., big)))); float F = (.16 + .84 * pow(1. - clamp(v.z, 0., 1.), 4.)) * vA.w;
  vec3 pane = mix(room, vec3(.62, .6, .55) * (.35 + .65 * sunIn), blind * (style > 1.5 ? .3 : .75)); if (style > 2.5) kinh = max(kinh, wx * (1. - wy) * .55 * hit);
  diffuseColor.rgb = mix(wall, mix(vC.rgb * .6, pane, style > 1.5 ? .32 : .6) * mix(.55, 1., sunIn), kinh); self += kinh * seen(R, vId) * F * mix(1., .8, uNight);
  self += kinh * on * tone * glow * (1. - blind * .45) * mix(.1, 1.05 * (1. + .7 * smoothstep(150., 600., far_)), uNight * uNight * (1.6 - .6 * uNight)); roughK = mix(roughK, .3, kinh);
}
else if (kd == ${K.brick}) diffuseColor.rgb *= (px < .04 ? bricks(vec2(along, vAt.y), vec2(px, py), px) : 1.) * (1. + .05 * (soft(vec2(along * .35, vAt.y * .5)) - .5));
else if (kd == ${K.board}) diffuseColor.rgb *= 1. - .2 * pulse(vAt.y / .15, 0., .22, px / .15);
else if (kd == ${K.shingle}) { vec2 b = vec2(along / .3, vAt.y / .17); b.x += .5 * mod(floor(b.y), 2.); float k = 1. - smoothstep(.03, .12, px); diffuseColor.rgb *= (1. - .16 * pulse(b.y, 0., .16, py / .17)) * mix(1., .84 + .3 * h1(floor(b)), k) * (.96 + .08 * soft(vec2(along, vAt.y) * .4)); }
else if (kd == ${K.roof}) diffuseColor.rgb *= .93 + .12 * soft(vAt.xz * .5) - .1 * max(pulse(vAt.x / 4., 0., .02, px / 4.), pulse(vAt.z / 4., 0., .02, px / 4.));
else if (kd == ${K.glow}) self += diffuseColor.rgb * mix(.16, 2.1, uNight * uNight);
else if (kd == ${K.beacon}) self += vec3(3.4, .16, .08) * (.12 + .88 * smoothstep(.55, .95, sin(uTime * 2.4 + vAt.x) * .5 + .5)) * mix(.25, 1., uNight);
else if (kd == ${K.louvre}) diffuseColor.rgb *= 1. - .6 * pulse(vAt.y / .5, 0., .5, py / .5);
else if (kd == ${K.metal}) { vec3 R = reflect(see, N); self += diffuseColor.rgb * seen(R, 0.) * .9; diffuseColor.rgb *= .5; roughK = .35; }
else if (kd == ${K.glass}) { vec3 R = reflect(see, N); float F = .2 + .8 * pow(1. - abs(dot(see, N)), 4.); self += seen(R, vId) * F; diffuseColor.rgb *= .4; self += vec3(1., .72, .42) * uNight * uNight * (.16 + .3 * soft(vAt.xz * .3 + vAt.y * .12)); roughK = .25; }
else if (kd == ${K.sign}) { diffuseColor.rgb = textureGrad(uSigns, vW, wx_, wy_).rgb; self += diffuseColor.rgb * vec3(1., .82, .58) * uNight * uNight * .55; }
else if (kd == ${K.pane}) { // kính tiệm: dò tia vào phòng 17 x 3,3 x 3,8 m (rộng hơn mọi mặt tiệm: kính nằm ngoài vách thì khoảng cách ra số âm, đèn nổ trắng); tủ bày sát kính, quầy, đèn thả, kệ cuối phòng
  float door = step(9.5, vCode); int s = int(vCode - door * 10. + .5); vec2 q = vW; v.z = max(v.z, .03); v.xy += vec2(lessThan(abs(v.xy), vec2(1e-3))) * 2e-3; float on = vR.x < 0. ? 1. : lampOf(0., -1.);
  float gw = GW[s], tx = ((v.x > 0. ? 8.5 : -8.5) - q.x) / v.x, ty = ((v.y > 0. ? 3.3 : 0.) - q.y) / v.y, tz = 3.8 / v.z, t = min(min(tx, ty), tz); vec3 h = vec3(q, 0.) + v * t, wood = vec3(.36, .22, .12), wallC = mix(vec3(.72, .64, .5), GA[s], .12), c;
  float blur = smoothstep(.25, .9, px / gw); vec3 mean = (GA[s] * .4 + GB[s] * .32 + GC[s] * .28) * .62;
  if (t == tz) { vec2 g = vec2(h.x / gw, h.y / GH[s]), i = floor(g), f = g - i; float r = h1(i + float(s) * 17.), e = .34 + .5 * h1(i + 9.); c = h.y > 2.35 ? wallC : f.y < .07 ? wood * 1.5 : f.y < .07 + e && f.x > .05 && f.x < .95 && h1(i + 31.) > .1 ? ware(s, r, h1(i + 4.)) * (.72 + .36 * sin(3.14 * f.x)) : wood * .34; c = mix(c, h.y > 2.35 ? wallC : mean, blur); }
  else if (t == ty) c = v.y > 0. ? vec3(.78, .74, .66) : mix(vec3(.42, .3, .19), vec3(.3, .2, .12), step(.5, fract(h.x * 2.2))) * (.9 + .2 * h1(floor(vec2(h.x * 4.4, h.z * .8))));
  else c = wallC * (h.y < 1.1 ? .62 : .9);
  float tc = 2.3 / v.z; vec3 hc = vec3(q, 0.) + v * tc; if (tc < t && abs(hc.x + .4) < 1.5) { vec2 i = vec2(floor(hc.x / (gw * 1.2)), 71.); float up = .06 + .26 * h1(i); if (hc.y < 1.) { t = tc; c = mix(wood * 1.25, GB[s], .25) * (abs(fract(hc.x / .75) - .5) > .44 || hc.y > .94 ? 1.3 : 1.); } else if (hc.y < 1. + up && h1(i + 3.) > .3) { t = tc; c = mix(ware(s, h1(i + 5.), h1(i + 6.)), mean, blur); } }
  float td = .36 / v.z; vec3 hd = vec3(q, 0.) + v * td; if (td < t && door < .5) { float a = hd.x / (gw * 1.5), i = floor(a), f = a - i, top = .76 + (.12 + .34 * h1(vec2(i, 5.))) * sqrt(max(0., 1. - pow(abs(f * 2. - 1.), 3.))); if (hd.y < .76) { t = td; c = wood * 1.9; } else if (hd.y < top && h1(vec2(i, 8.)) > .22) { t = td; c = mix(ware(s, h1(vec2(i, 6.)), h1(vec2(i, 7.))) * (.74 + .34 * sin(3.14 * f)), mean, blur); } }
  float far2 = q.y > 0. ? t * v.z : 0.; vec3 light = vec3(.3, .29, .28) * exp(-far2 * .22) * (1. - .75 * uNight) + vec3(1., .74, .44) * mix(.24, 1.05, uNight) * mix(.12, 1., on) * exp(-abs(far2 - 1.6) * .3) * (.72 + .28 * smoothstep(0., 2.4, h.y));
  vec3 room = c * light; float tl = 1.6 / v.z; vec3 hl = vec3(q, 0.) + v * tl; if (tl < t) { vec2 e = vec2((fract(hl.x / 1.3) - .5) * 1.3, hl.y - 2.5); float d = length(e * vec2(1., 1.25)); room = e.y > 0. && abs(e.x) < .012 ? vec3(.03) : mix(room, vec3(1.5, 1.05, .6) * mix(.2, 1., on), 1. - smoothstep(.1, .13 + px, d)); room += vec3(1., .66, .32) * .2 * on * exp(-d * 3.4); }
  vec3 R = reflect(see, N); float F = .05 + .8 * pow(1. - clamp(v.z, 0., 1.), 4.5); self += room * (1. - F) + min(seen(R, vId + floor(q.x)), vec3(1.3)) * F * mix(.9, .5, uNight); diffuseColor.rgb = vec3(.015); roughK = .3; kinh = 1.; }
else if (kd == ${K.dash}) diffuseColor.rgb = mix(ROAD * .97, diffuseColor.rgb, pulse(vW.x / 9., 0., .36, ww.x / 9.));
else if (kd == ${K.zebra}) diffuseColor.rgb = mix(ROAD * .97, diffuseColor.rgb, pulse(vW.x / 1.1, 0., .5, ww.x / 1.1));
else if (kd == ${K.tile}) diffuseColor.rgb *= 1. + .1 * (h1(floor(vAt.xz / 1.5)) - .5) * (1. - smoothstep(.2, .8, px)) - .2 * max(pulse(vAt.x / 1.5, 0., .03, px / 1.5), pulse(vAt.z / 1.5, 0., .03, px / 1.5)) * (1. - smoothstep(.3, 1., px));
else if (kd == ${K.grass}) diffuseColor.rgb *= .86 + .28 * soft(vAt.xz * .16) + .16 * (soft(vAt.xz * 1.7) - .5) * (1. - smoothstep(.3, 1., px)) + (.3 * (soft(vAt.xz * vec2(7., 9.)) - .5) + .34 * (soft(vAt.xz * vec2(23., 31.)) - .5)) * (1. - smoothstep(.02, .12, px));
else if (kd == ${K.road}) diffuseColor.rgb *= .9 + .22 * soft(vAt.xz * .13) + .14 * (soft(vAt.xz * .9) - .5);
else if (kd == ${K.plank}) { float a = vAt.z / .28; diffuseColor.rgb *= (.86 + .24 * h1(vec2(floor(a), 4.))) * (1. - .5 * pulse(a, 0., .07, px / .28)) * (.94 + .12 * soft(vAt.xz * vec2(1.4, 14.))); }
else if (kd == ${K.field}) { // ruộng ngoài phố: thửa lệch nhau, luống chỉ thấy khi gần
  vec2 u = vec2(vAt.x * .97 + vAt.z * .23, vAt.z * .97 - vAt.x * .23) / vec2(150., 105.); u.x += h1(vec2(floor(u.y), 5.)) * .8; vec2 i = floor(u), f = u - i, w = fwidth(vAt.xz) / 110.; float k = h1(i + 3.), e = h1(i + 9.);
  vec3 c = k < .3 ? vec3(.36, .39, .16) : k < .52 ? vec3(.56, .46, .2) : k < .72 ? vec3(.24, .33, .13) : k < .86 ? vec3(.45, .34, .2) : vec3(.3, .4, .19); float hedge = max(pulse(f.x + .02, 0., .035, max(w.x, .002)), pulse(f.y + .02, 0., .045, max(w.y, .002)));
  c *= .9 + .2 * soft(vAt.xz * .05) + .12 * (soft(vAt.xz * .5) - .5) * (1. - smoothstep(.5, 2., px)) + .1 * sin((e > .5 ? vAt.x : vAt.z) * 2.1) * (1. - smoothstep(.4, 1., px)); diffuseColor.rgb = mix(c, vec3(.13, .2, .08), hedge * .8) * diffuseColor.rgb; }
if (uSnow > .001 && kd != ${K.glow} && kd != ${K.beacon} && kd != ${K.glass}) { // tuyết đọng mặt ngửa; đường và vỉa hè đã cào, còn vệt
  float up = smoothstep(.5, .82, N.y), wear = kd == ${K.road} || kd == ${K.dash} || kd == ${K.zebra} ? .16 + .5 * smoothstep(.5, .75, soft(vAt.xz * .22) * .6 + soft(vAt.xz * 1.3) * .4) : kd == ${K.tile} ? .3 + .6 * smoothstep(.42, .62, soft(vAt.xz * .45) * .7 + soft(vAt.xz * 2.1) * .3) : .97, k = up * wear * uSnow * (1. - kinh);
  diffuseColor.rgb = mix(diffuseColor.rgb, SNOW * (.94 + .06 * soft(vAt.xz * .9)), k); roughK = mix(roughK, .7, k); }
diffuseColor.rgb *= 1. - .16 * uWet.x * smoothstep(.6, .9, N.y);
for (int i = 0; i < uSootN; i++) { vec3 e = (vAt - uSoot[i].xyz) * vec3(1., vAt.y > uSoot[i].y ? .5 : 1.4, 1.); float k = 1. - smoothstep(.25, 1., length(e) / uSoot[i].w + .35 * (soft(vAt.xy * 1.4 + vAt.z) - .5)); diffuseColor.rgb *= 1. - .88 * k; self *= 1. - .8 * k; }
`;
const MORE = `
if (uNight > .01) { // đèn đường hắt lên chân tường, đèn sân khấu hắt lên bậc thụt
  float lamp = texture2D(uLampMap, vAt.xz * uLampK + .5).r * exp(-max(vAt.y - .3, 0.) * .2); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .36) * lamp * uNight * mix(2.1, .95, smoothstep(80., 450., far_)) * (1. - kinh);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .76, .46) * vFlood * uNight * 1.5 * (1. - kinh * .8);
}
for (int i = 0; i < uGlowN; i++) { vec3 e = uGlow[i].xyz - vAt; float k = dot(e, e) / (uGlow[i].w * uGlow[i].w); if (k < 1.) { float g = 1. - k; totalEmissiveRadiance += (diffuseColor.rgb + .025) * uGlowC[i].rgb * g * g * (.3 + .7 * clamp(dot(N, normalize(e)) * .7 + .3, 0., 1.)); } } // lửa, còi hú: cùng cách tính với phố của \`render\`
totalEmissiveRadiance += self;`;
export const HAZE = `#ifdef USE_FOG
  { float k = smoothstep(fogNear, fogFar, vFogDepth) * mix(mix(.3, 1., smoothstep(fogNear, fogFar * .75, vFogDepth)), 1., exp(-max(vAt.y - 8., 0.) / uHaze)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, k); }
#endif`;
/** vật liệu nhà. `share`: bảng uniform của trang chủ, trùng tên thì lấy của họ */
export function nhaPaint(share: Record<string, { value: unknown }> = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); for (const k in U) if (k in share) s.uniforms[k] = share[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <begin_vertex>', `#include <begin_vertex>
  ${CUT}
  int row_ = int(_tag.x + .5), kind_ = int(_tag.w + .5); float rise_ = mod(H_.z, 1024.) * .01, base_ = floor(H_.z / 1024.) * .01; vOver = step(cut_ + .001, transformed.y); transformed.y = min(transformed.y, cut_);
  vKind = _tag.w; vFlood = floor(_tag.y / 16.) / 15.; vCode = floor(color.b * 32. + .5); vFace = turn_ * normal; vR = vec3(H_.x, mod(H_.y, 1024.), rise_); vId = mod(H_.x, 977.) + 1.;
  vW = kind_ == ${K.sign} ? color.rg : kind_ == ${K.pane} ? vec2(color.r * 16. - 8., color.g * 10.) : vec2(color.a * 256., (transformed.y - base_) / rise_);
  vA = texelFetch(uRow, ivec2(0, row_), 0); vB = texelFetch(uRow, ivec2(1, row_), 0); vC = texelFetch(uRow, ivec2(2, row_), 0); vD = texelFetch(uRow, ivec2(3, row_), 0); vE = texelFetch(uRow, ivec2(4, row_), 0);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 w = vec4(transformed, 1.);
#ifdef USE_BATCHING
    w = batchingMatrix * w;
#endif
    vAt = (modelMatrix * w).xyz; } if (gone_) gl_Position = vec4(2., 2., 2., 1.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a = 1.;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${BODY}\nroughnessFactor = roughK;`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(.45));') /* nắng dội vào kính phẳng không được cháy thành đốm trắng */
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${MORE}`).replace('#include <fog_fragment>', HAZE);
  };
  m.customProgramCacheKey = () => 'nha';
  return vivid(m, 0.98);
}
/** bản độ sâu cho lượt bóng: cùng cách cắt */
export function nhaDepth(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = (s) => { s.uniforms.uNha = U.uNha; s.uniforms.uEye = U.uEye; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _tag; uniform highp sampler2D uNha; uniform vec3 uEye;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${CUT}\n  transformed.y = min(transformed.y, cut_);`).replace('#include <project_vertex>', '#include <project_vertex>\nif (gone_) gl_Position = vec4(2., 2., 2., 1.);'); };
  m.customProgramCacheKey = () => 'nha-sau'; return m;
}
