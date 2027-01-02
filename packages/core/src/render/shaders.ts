// GLSL của hậu kỳ. Quy ước: màu trong bộ đệm là tuyến tính (HDR), `z` là khoảng cách tới camera tính bằng mét.
// `uOff` là độ lệch tâm của ống kính (`setViewOffset`): bỏ quên thì quầng đèn và bóng khuất nằm lệch khỏi vật.
// Không đọc mảng uniform bằng chỉ số biến: GPU iPhone sập (issue #35).

/** Hạ màu cảnh xuống nửa độ phân giải: nguồn cho ánh sáng dội, bloom và làm mờ. */
export const HALF_COLOR = `uniform sampler2D tCol; out vec4 o;
void main() { o = vec4(min(textureLod(tCol, uv, 0.).rgb, vec3(24.)), 1.); }`;

/** Độ sâu thật ở nửa độ phân giải, lấy đúng một điểm chứ không trung bình: trung bình sinh ra mặt không có thật ở mép vật. */
export const HALF_DEPTH = `uniform sampler2D tDepth; uniform vec3 uNF; out float o;
void main() { ivec2 p = min(ivec2(gl_FragCoord.xy) * 2, textureSize(tDepth, 0) - 1); o = uNF.x / (uNF.y - texelFetch(tDepth, p, 0).r * uNF.z); }`;

/** Một bậc của tháp độ sâu: mỗi ô giữ điểm GẦN ống kính nhất của các ô bậc dưới. Cạnh lẻ thì ô cuối gánh thêm hàng thừa, không thì vật mảnh ở mép rơi mất. `mirror.ts` nhờ nó mà nhảy qua cả mảng trống. */
export const MIN_Z = `uniform sampler2D tZ; uniform float uLod; out float o;
void main() {
  int l = int(uLod + .5); ivec2 size = textureSize(tZ, l), p = ivec2(gl_FragCoord.xy) * 2, top = size - 1, more = ivec2(size.x & 1, size.y & 1) + 2; o = 1e9;
  for (int y = 0; y < 3; y++) for (int x = 0; x < 3; x++) if (x < more.x && y < more.y) o = min(o, texelFetch(tZ, min(p + ivec2(x, y), top), l).r);
}`;

/** Trả một điểm về thế giới phẳng của luật chơi và của các bản đồ bóng, khi game uốn cong mặt đất lúc vẽ. `up`: trục đứng trong không gian camera. */
const UNBEND = `
#ifdef BEND
vec3 unbend(vec3 p, vec3 up) { float h = dot(p, up); return p + up * (dot(p, p) - h * h) * BEND; }
#else
#define unbend(p, up) (p)
#endif
`;

/**
 * Bóng khuất so le (`CHECKER`, chỉ khi gộp khung): mỗi khung chỉ tính nửa số điểm theo ô bàn cờ, khung sau tính nửa kia, `AO_KEEP` ghép lại.
 * Bộ đệm hẹp đi một nửa chứ không bỏ qua điểm ngay trong shader: GPU chạy theo cụm điểm kề nhau nên bỏ xen kẽ không bớt được gì. `spot`: ô của bộ đệm hẹp là điểm nào ở nửa độ phân giải.
 */
export const CHECKER = `
#ifdef CHECKER
uniform float uPhase;
ivec2 spot(ivec2 q) { return ivec2(q.x * 2 + ((q.y + int(uPhase)) & 1), q.y); }
#else
ivec2 spot(ivec2 q) { return q; }
#endif
`;

/**
 * Che khuất, ánh sáng dội và mép lồi trong một lượt (visibility bitmask, Therrien 2023, arXiv 2301.11376; khung GTAO của XeGTAO).
 * Nửa vòng quanh pháp tuyến chia 32 ô, mỗi điểm lấy mẫu che một dải ô; ô vừa bị che thì nhận màu của điểm đó.
 * Ô chia theo sin nên mỗi ô nặng như nhau theo cosin, và không phải gọi acos.
 * Ra: rgb = ánh sáng dội, a = phần còn thoáng (0..1) + độ lồi của mép. rgb âm = không tính ở đây (trời, mặt nước), hai bước lọc cũng bỏ qua.
 *
 * Bóng của đèn (`LAMPS_ON`, lớp `s`): mỗi điểm dò một tia về phía một trong bốn đèn mạnh nhất, bốn điểm kề nhau chia nhau bốn đèn rồi hai bước lọc gộp lại.
 * Đèn là quả cầu 20 cm chứ không phải một chấm: mỗi tia nhắm một chỗ khác trên đó nên bóng càng xa chân càng mềm.
 * Bóng chỉ đậm bằng phần sáng mà đèn đó góp ở chỗ này, nên chỗ có trăng hay nắng rọi thì bóng của đuốc tự nhạt đi.
 * `MAPS` ngọn đầu có bản đồ độ sâu thật (`lampmap.ts`): dò vật che rồi lọc rộng theo khoảng cách từ vật che tới sàn (PCSS), chân thì sắc, đầu thì nhoè. Các ngọn sau vẫn dò tia trên màn hình.
 * `CONTACT` bước ngắn về phía nắng hay trăng, trên màn hình: lấp khe hở giữa chân vật và bóng của bản đồ bóng (bản đồ phải nhích bóng ra một đoạn để mặt khỏi tự che).
 * Chỗ bản đồ đã tối thì bỏ qua, chỗ còn sáng thì tối đi đúng bằng phần của nắng. uKey = (độ dài tia, độ đậm, tầm xa nhất, bề dày vật), uKeyAt.w = độ rọi của đèn đó.
 * Lớp `s` = phần tối chung của bóng đèn và bóng chạm / 4.
 * `CHECKER`: xem ở trên.
 * `uTurn` 0..1 xoay hướng dò, mỗi khung một khác để gộp khung (`RESOLVE`) lọc nốt phần lấm tấm; 0 = đứng yên.
 */
export const AO = `uniform sampler2D tZ, tCol; uniform vec2 uPx, uOff; uniform vec4 uProj, uAo, uNear, uUp; uniform float uTurn; layout(location = 0) out vec4 o;${CHECKER}${UNBEND}
const float PI = 3.14159265;
vec3 at(vec2 u, float z) { return vec3((u * 2. - 1. + uOff) * uProj.xy * z, -z); }
#ifdef SHADE_ON
layout(location = 1) out float s; uniform float uAmb; float rest = 0.; // tổng độ rọi của các đèn điểm ở chỗ này
#endif
#ifdef CONTACT
uniform sampler2DShadow tKey; uniform mat4 uKeyMap; uniform vec4 uKeyAt, uKey; uniform float uKeyOn;
float contact(vec3 P, vec3 N, float slip) {
  float face = dot(N, uKeyAt.xyz), z = -P.z, px = z / uProj.z, far = (1. - smoothstep(.7, 1., z / uKey.z)) * smoothstep(3., 7., uKey.x / px);
  if (uKeyAt.w <= 0. || face < .06 || far <= 0.) return 0.;
  // chừa sai số: độ sâu nửa độ phân giải lệch nhiều nhất một điểm ảnh
  float skin = .006 + px * .9; vec3 from = P + N * skin; float lit = 1.;
  if (uKeyOn > .5) { vec3 m = (uKeyMap * vec4(P + N * .05, 1.)).xyz; if (min(m.x, m.y) > 0. && max(m.x, max(m.y, m.z)) < 1.) lit = textureLod(tKey, m, 0.); }
  if (lit < .02) return 0.;
  float hit = 0.;
  for (int i = 0; i < CONTACT; i++) {
    float t = (float(i) + slip) / float(CONTACT); vec3 q = from + uKeyAt.xyz * uKey.x * t; vec2 u = (q.xy / (uProj.xy * -q.z) - uOff + 1.) * .5;
    if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) break;
    float there = textureLod(tZ, u, 0.).r, gap = -q.z - there;
    // thứ che phải nhô hẳn khỏi mặt phẳng này: cùng mặt phẳng mà cũng tính thì sàn nghiêng lấm tấm
    if (gap > skin && gap < uKey.w && dot(at(u, there) - P, N) > skin * 1.5) hit = max(hit, 1. - t * t);
  }
  float sun = uKeyAt.w * face;
  return hit * lit * far * uKey.y * sun / (sun + uAmb + rest);
}
#endif
#ifdef CONTACT
#define KEY_LUX uKeyAt.w * .5
#else
#define KEY_LUX 0.
#endif
#ifdef LAMPS_ON
uniform vec4 uS0, uS1, uS2, uS3, uI;
/** độ rọi của một đèn, cùng công thức với three */
float lux(vec3 d, float range, float I, vec3 N) { float q = dot(d, d), l = sqrt(q), k = max(1. - q * q / (range * range * range * range), 0.); return I * max(dot(N, d) / l, 0.) * k * k * pow(max(l, .3), -1.6); }
#ifdef MAPS
uniform sampler2D tM0, tM1, tM2; uniform mat4 uM0, uM1, uM2; uniform vec4 uFade;
const float MA = MAP_FAR / (MAP_FAR - MAP_NEAR), MB = MAP_FAR * MAP_NEAR / (MAP_FAR - MAP_NEAR);
vec2 disk(int i, float n, float a) { float t = float(i) * 2.39996 + a; return vec2(cos(t), sin(t)) * sqrt((float(i) + .5) / n); }
/** phần bị che của một ngọn. Chỉ tính đủ cho mặt ngửa: mặt đứng song song với hướng nhìn của bản đồ nên dò ở đó toàn sai số */
float mapped(sampler2D map, mat4 M, vec3 P, vec3 N, float a) {
  float flat_ = smoothstep(.1, .75, dot(N, uUp.xyz)); vec4 c = M * vec4(unbend(P, uUp.xyz) + N * mix(.16, .05, flat_), 1.); float d = c.w - .04; vec2 u = c.xy / c.w, e = abs(u * 2. - 1.);
  float edge = (1. - smoothstep(.8, .97, max(e.x, e.y))) * mix(.3, 1., flat_); if (d < MAP_NEAR || edge <= 0.) return 0.;
  float wide = LAMP_SIZE * mix(.3, 1., flat_) / (2. * MAP_TAN), R = wide * (1. / max(d - 2.6, MAP_NEAR) - 1. / d), sum = 0., n = 0., hit = 0.;
  for (int i = 0; i < 6; i++) { float b = MB / (MA - textureLod(map, u + disk(i, 6., a) * R, 0.).r); if (b < d) { sum += b; n++; } }
  if (n < .5) return 0.;
  R = max(wide * (n / sum - 1. / d), 1.5 / MAP_SIZE);
  for (int i = 0; i < 9; i++) hit += step(MB / (MA - textureLod(map, u + disk(i, 9., a + 1.3) * R, 0.).r), d);
  return hit / 9. * edge;
}
#endif
float lampShade(ivec2 p, vec3 P, vec3 N) {
  vec3 a = uS0.xyz - P, b = uS1.xyz - P, c = uS2.xyz - P, e = uS3.xyz - P;
  vec4 E = vec4(lux(a, uS0.w, uI.x, N), lux(b, uS1.w, uI.y, N), lux(c, uS2.w, uI.z, N), lux(e, uS3.w, uI.w, N));
  rest = E.x + E.y + E.z + E.w;
  int k = (p.x & 1) + (p.y & 1) * 2; vec3 d = k == 0 ? a : k == 1 ? b : k == 2 ? c : e;
  float part = (k == 0 ? E.x : k == 1 ? E.y : k == 2 ? E.z : E.w) / (rest + uAmb + KEY_LUX), l = length(d), run = min(l - .4, 3.2), hit = 0.;
  if (part < .02) return 0.;
#ifdef MAPS
  float spin = (float((p.x >> 1 & 1) + (p.y >> 1 & 1) * 2) * .25 + uTurn) * 6.2832;
  if (k == 0 && uFade.x > 0.) return 4. * part * uFade.x * mapped(tM0, uM0, P, N, spin);
#if MAPS > 1
  if (k == 1 && uFade.y > 0.) return 4. * part * uFade.y * mapped(tM1, uM1, P, N, spin);
#endif
#if MAPS > 2
  if (k == 2 && uFade.z > 0.) return 4. * part * uFade.z * mapped(tM2, uM2, P, N, spin);
#endif
  if (k < MAPS) return 0.;
#endif
  if (run < .1) return 0.;
  float turn = float((p.x >> 1 & 1) + (p.y >> 1 & 1) * 2), slip = fract((turn + .5) / 4. + uTurn), a0 = turn * 1.5708 + float(k) * .7 + uTurn * 6.2832;
  vec3 aim = normalize(d + vec3(cos(a0), sin(a0 * 1.7), sin(a0)) * .2) * run;
  for (int i = 0; i < 9; i++) {
    float t = (float(i) + slip) / 9.; t = t * mix(t, 1., .35); vec3 q = P + N * .02 + aim * t; vec2 u = (q.xy / (uProj.xy * -q.z) - uOff + 1.) * .5;
    if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) break;
    float gap = -q.z - textureLod(tZ, u, 0.).r;
    if (gap > .015 + .03 * t && gap < .7) hit = max(hit, 1. - t * t * .8);
  }
  return 4. * part * hit;
}
#endif
uint low(uint n) { return n >= 32u ? 0xffffffffu : (1u << n) - 1u; }
float share(uint v) { v -= (v >> 1u) & 0x55555555u; v = (v & 0x33333333u) + ((v >> 2u) & 0x33333333u); return float((((v + (v >> 4u)) & 0x0f0f0f0fu) * 0x01010101u) >> 24u) / 32.; }
void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy), top = textureSize(tZ, 0) - 1, p = min(spot(cell), top); vec2 mid = (vec2(p) + .5) * uPx;
  float z = texelFetch(tZ, p, 0).r, m = uProj.z / z, R = min(uAo.x * m, uProj.w);
#ifdef SHADE_ON
  s = 0.;
#endif
  vec3 P = at(mid, z); float dry = dot(uUp, vec4(P, 1.));
  if (z > uAo.w || R < 1.5 || dry < -.9) { o = vec4(-1., 0., 0., 1.); return; }
  float zl = texelFetch(tZ, max(p - ivec2(1, 0), ivec2(0)), 0).r, zr = texelFetch(tZ, min(p + ivec2(1, 0), top), 0).r;
  float zd = texelFetch(tZ, max(p - ivec2(0, 1), ivec2(0)), 0).r, zu = texelFetch(tZ, min(p + ivec2(0, 1), top), 0).r;
  vec3 dx = abs(zl - z) < abs(zr - z) ? P - at(mid - vec2(uPx.x, 0.), zl) : at(mid + vec2(uPx.x, 0.), zr) - P;
  vec3 dy = abs(zd - z) < abs(zu - z) ? P - at(mid - vec2(0., uPx.y), zd) : at(mid + vec2(0., uPx.y), zu) - P;
  vec3 N = normalize(cross(dx, dy)), V = normalize(-P);
  vec3 lift = P * .0005; // nhích về phía mắt: sai số độ sâu không tự che chính nó
  float turn = fract(float((((cell.x + cell.y) & 3) << 2) + (cell.x & 3)) / 16. + uTurn), slip = fract((float((cell.y - cell.x) & 3) + .5) / 4. + uTurn * 3.);
  float rim = max(uNear.y, 2.5 / m); // mép: bề rộng thật tính bằng mét, ở xa thì ít nhất vài điểm ảnh
  vec2 edge = vec2(0.); float a = turn * PI;
  vec3 D = vec3(cos(a), sin(a), 0.), ortho = D - dot(D, V) * V, axis = normalize(cross(D, V)), pn = N - axis * dot(N, axis);
  float len = max(length(pn), 1e-4), cn = clamp(dot(pn, V) / len, 0., 1.), sn = sign(dot(ortho, pn)) * sqrt(1. - cn * cn), dark = 0.;
  uint occ = 0u; vec3 gi = vec3(0.);
  for (int i = 0; i < STEPS * 2; i++) {
    float side = (i & 1) == 0 ? 1. : -1., t = (float(i >> 1) + slip) / float(STEPS), r = max(t * t * R, float(i >> 1) + 1.3);
    vec2 su = mid + side * D.xy * r * uPx;
    if (su.x < 0. || su.y < 0. || su.x > 1. || su.y > 1.) continue;
    vec3 d = at(su, textureLod(tZ, su, 0.).r) - P; float l = length(d), close = 1. - smoothstep(rim * .5, rim, l);
    edge += vec2(max(-dot(d, N) / l - .08, 0.), 1.) * close; // thấp hơn mặt tiếp xúc = đang ở mép lồi
    d += lift; l = length(d); vec3 b = d - V * uAo.y;
    vec2 c = vec2(dot(d, V) / l, dot(b, V) / length(b)), q = side * sqrt(max(1. - c * c, 0.));
    vec2 x = q * cn - c * sn, y = c * cn + q * sn; // sin, cos của góc so với pháp tuyến
    // dưới chân trời thì kẹp vào mép CÙNG PHÍA: góc của mặt sau có thể quá 180 độ, lấy dấu của sin là che nhầm cả vòng
    x = clamp(mix(x, vec2(side), lessThan(y, vec2(0.))) * .5 + .5, 0., 1.);
    uint bits = low(uint(max(x.x, x.y) * 32. + .5)) & ~low(uint(min(x.x, x.y) * 32. + .5)), fresh = bits & ~occ;
    if (fresh != 0u) {
      float k = share(fresh);
      dark += k * (1. - smoothstep(uNear.x * .55, uNear.x, l));
      gi += min(textureLod(tCol, su, max(log2(r) - 2.5, 0.)).rgb, vec3(uAo.z)) * k;
    }
    occ |= bits;
  }
  o = vec4(gi, 1. - dark);
  o.a = mix(1., o.a, smoothstep(1.5, 5., uNear.x * m)); // quá xa thì bán kính chỉ còn vài điểm ảnh
  o.a += edge.x / max(edge.y, 1.) * smoothstep(8., 24., m);
#ifdef LAMPS_ON
  s = lampShade(cell, P, N) * .25 * LAMPS_ON;
#endif
#ifdef CONTACT
  s += contact(P, N, slip) * .25 * smoothstep(-.9, 0., dry);
#endif
  o = mix(vec4(0., 0., 0., 1.), o, smoothstep(-.9, 0., dry));
}`;

/** Lọc nhiễu 4x4 (trùng ô nhiễu của AO). 1/z biến thiên đều trên một mặt phẳng nên so với giá trị dự đoán: mặt nghiêng không bị coi là mép. */
export const AO_BLUR = `uniform sampler2D tZ, tAo; layout(location = 0) out vec4 o;${CHECKER}
#ifdef SHADE_ON
uniform sampler2D tShade; layout(location = 1) out float s;
#endif
void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy), top = textureSize(tZ, 0) - 1, end = textureSize(tAo, 0) - 1, p = min(spot(cell), top);
#ifdef SHADE_ON
  s = 0.;
#endif
  o = texelFetch(tAo, cell, 0);
  if (o.r < 0.) return;
  float w = 1. / texelFetch(tZ, p, 0).r;
  float l = 1. / texelFetch(tZ, max(p - ivec2(1, 0), ivec2(0)), 0).r, r = 1. / texelFetch(tZ, min(p + ivec2(1, 0), top), 0).r;
  float d = 1. / texelFetch(tZ, max(p - ivec2(0, 1), ivec2(0)), 0).r, u = 1. / texelFetch(tZ, min(p + ivec2(0, 1), top), 0).r;
  vec2 g = vec2(abs(r - w) < abs(w - l) ? r - w : w - l, abs(u - w) < abs(w - d) ? u - w : w - d);
  vec4 sum = vec4(0.); float all = 0., dim = 0.;
  for (int j = -2; j < 2; j++) for (int i = -2; i < 2; i++) {
    ivec2 q = clamp(cell + ivec2(i, j), ivec2(0), end), r2 = min(spot(q), top);
    float k = max(1e-3, 1. - 60. * abs(1. / texelFetch(tZ, r2, 0).r - w - dot(g, vec2(r2 - p))) / w);
    sum += max(texelFetch(tAo, q, 0), 0.) * k; all += k;
#ifdef SHADE_ON
    dim += texelFetch(tShade, q, 0).r * k;
#endif
  }
  o = sum / all;
#ifdef SHADE_ON
  s = dim / all;
#endif
}`;

/** Vòng lọc thứ hai trên cùng mặt phẳng: ánh sáng dội và bóng của đèn thay đổi chậm nên lọc rộng, bóng khuất (alpha) chỉ lấy các điểm gần để chân vật còn đậm. */
export const GI_BLUR = `uniform sampler2D tZ, tAo; layout(location = 0) out vec4 o;${CHECKER}
#ifdef SHADE_ON
uniform sampler2D tShade; layout(location = 1) out float s;
#endif
// ô của bộ đệm hẹp rộng gấp đôi theo chiều ngang
#ifdef CHECKER
#define WIDE vec2(.5, 1.)
#else
#define WIDE 1.
#endif
void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy), top = textureSize(tZ, 0) - 1, end = textureSize(tAo, 0) - 1, p = min(spot(cell), top); vec4 c = texelFetch(tAo, cell, 0);
#ifdef SHADE_ON
  s = 0.;
#endif
  if (c.r < 0.) { o = vec4(0., 0., 0., 1.); return; }
  float w = 1. / texelFetch(tZ, p, 0).r, all = 1., turn = float((cell.x & 1) + (cell.y & 1) * 2) * .4;
  float l = 1. / texelFetch(tZ, max(p - ivec2(2, 0), ivec2(0)), 0).r, r = 1. / texelFetch(tZ, min(p + ivec2(2, 0), top), 0).r;
  float d = 1. / texelFetch(tZ, max(p - ivec2(0, 2), ivec2(0)), 0).r, u = 1. / texelFetch(tZ, min(p + ivec2(0, 2), top), 0).r;
  vec2 g = vec2(abs(r - w) < abs(w - l) ? r - w : w - l, abs(u - w) < abs(w - d) ? u - w : w - d) * .5;
  vec3 sum = c.rgb; vec2 open = vec2(c.a, 1.);
#ifdef SHADE_ON
  float dim = texelFetch(tShade, cell, 0).r;
#endif
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996 + turn; ivec2 e = ivec2(round(vec2(cos(a), sin(a)) * (1.5 + float(i) * .6) * WIDE)), q = clamp(cell + e, ivec2(0), end), r2 = min(spot(q), top);
    float k = max(0., 1. - 90. * abs(1. / texelFetch(tZ, r2, 0).r - w - dot(g, vec2(r2 - p))) / w); vec4 t = max(texelFetch(tAo, q, 0), 0.); sum += t.rgb * k; all += k; open += vec2(t.a, 1.) * k * max(0., 1. - float(i) / 8.);
#ifdef SHADE_ON
    dim += texelFetch(tShade, q, 0).r * k;
#endif
  }
  o = vec4(sum / all, open.x / open.y);
#ifdef SHADE_ON
  s = dim / all;
#endif
}`;

/**
 * Gộp bóng khuất, ánh sáng dội và bóng đèn với khung trước, ở nửa độ phân giải. Ra: o = như `GI_BLUR`, s = (bóng đèn, độ sâu) để khung sau biết hình cũ là của mặt nào.
 * Chống bóng ma bằng ba lớp: bốn điểm cũ quanh chỗ này, điểm nào khác độ sâu thì bỏ; không còn điểm nào thì lấy trọn khung mới; còn lại kẹp vào dải của chín điểm mới quanh đây.
 * tVel: quãng đường của vật tự đi (x > 9 = đứng yên, theo camera). uNudge = (độ nhích khung này, khung trước), uKeep = (phần của khung mới, 0 = bỏ hình cũ).
 */
export const AO_KEEP = `uniform sampler2D tZ, tAo, tShade, tOld, tOldS, tVel; uniform mat4 uBack; uniform vec3 uNF; uniform vec4 uNudge; uniform vec2 uKeep; layout(location = 0) out vec4 o; layout(location = 1) out vec2 s;${CHECKER}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(tZ, 0), top = size - 1; float z = texelFetch(tZ, p, 0).r;
  ivec2 end = textureSize(tAo, 0) - 1; float late = 1.;
#ifdef CHECKER
  ivec2 cell = min(ivec2(p.x >> 1, p.y), end); vec4 c; float d;
  if (spot(cell).x == p.x) { c = texelFetch(tAo, cell, 0); d = texelFetch(tShade, cell, 0).r; }
  else { // khung này bỏ trống: bốn điểm kề đều vừa tính, lấy theo độ sâu; hình cũ của chính chỗ này đáng tin hơn nên nghe khung mới ít lại
    float sum = 0.; c = vec4(0.); d = 0.; late = .5;
    for (int i = 0; i < 4; i++) { ivec2 q = clamp(p + ivec2(i == 0 ? -1 : i == 1 ? 1 : 0, i == 2 ? -1 : i == 3 ? 1 : 0), ivec2(0), top), e = min(ivec2(q.x >> 1, q.y), end); float k = 1. / (.004 + abs(1. - texelFetch(tZ, q, 0).r / z)); c += texelFetch(tAo, e, 0) * k; d += texelFetch(tShade, e, 0).r * k; sum += k; }
    c /= sum; d /= sum;
  }
#else
  ivec2 cell = p; vec4 c = texelFetch(tAo, p, 0); float d = texelFetch(tShade, p, 0).r;
#endif
  o = c; s = vec2(d, z);
  if (uKeep.y < .5) return;
  vec2 u = uv - uNudge.xy, v = texelFetch(tVel, min(p * 2, textureSize(tVel, 0) - 1), 0).xy;
  vec4 b = uBack * vec4(vec3(u, (uNF.y - uNF.x / z) / uNF.z) * 2. - 1., 1.); // b.w = độ sâu cũ / độ sâu mới của một điểm đứng yên
  vec2 was = (v.x > 9. ? b.xy / b.w * .5 + .5 : u - v) + uNudge.zw;
  if (was.x < 0. || was.y < 0. || was.x > 1. || was.y > 1.) return;
  float want = z * b.w, room = .04 + z * .008, all = 0., oldS = 0.; vec4 old = vec4(0.); vec2 h = was * vec2(size) - .5, f = fract(h); ivec2 at = ivec2(floor(h));
  for (int i = 0; i < 4; i++) {
    ivec2 e = ivec2(i & 1, i >> 1), q = clamp(at + e, ivec2(0), top); vec2 m = mix(1. - f, f, vec2(e)), t = texelFetch(tOldS, q, 0).xy;
    float k = m.x * m.y * (1. - smoothstep(room, room * 2., abs(t.y - want))); old += texelFetch(tOld, q, 0) * k; oldS += t.x * k; all += k;
  }
  if (all < .05) return;
  old /= all; oldS /= all;
  vec4 m = vec4(0.), mm = m; float n = 0., nn = 0.;
  for (int i = 0; i < 9; i++) { ivec2 q = clamp(cell + ivec2(i % 3, i / 3) - 1, ivec2(0), end); vec4 t = texelFetch(tAo, q, 0); float e = texelFetch(tShade, q, 0).r; m += t; mm += t * t; n += e; nn += e * e; }
  m /= 9.; n /= 9.; vec4 sd = sqrt(max(mm / 9. - m * m, 0.)) * 1.5 + .015; float sn = sqrt(max(nn / 9. - n * n, 0.)) * 1.5 + .006;
  old = clamp(old, min(c, m - sd), max(c, m + sd)); oldS = clamp(oldS, min(d, n - sn), max(d, n + sn));
  float k = mix(1., uKeep.x * late, min(all * 2., 1.)); o = mix(old, c, k); s.x = mix(oldS, d, k);
}`;

/**
 * Mắt quen dần với sáng tối: một điểm ảnh giữ hệ số nhân vào độ phơi sáng, mỗi khung nhích dần tới mức hợp với độ sáng trung bình của khung (bậc nhỏ nhất của `tHalf`).
 * uEye = (độ sáng chuẩn, phần bù 0..1, hệ số nhỏ nhất, lớn nhất), uPace = (phần đi được trong khung này khi sáng lên, khi tối đi, 1 = đã có giá trị cũ). Tính trên thang log: sáng gấp đôi và tối một nửa là hai bước bằng nhau.
 */
export const EYE = `uniform sampler2D tHalf, tOld; uniform vec4 uEye; uniform vec3 uPace; out float o;
void main() {
  float l = dot(textureLod(tHalf, vec2(.5), 99.).rgb, vec3(.2126, .7152, .0722)), want = clamp(pow(uEye.x / max(l, 1e-3), uEye.y), uEye.z, uEye.w), was = texelFetch(tOld, ivec2(0), 0).r;
  o = uPace.z < .5 || !(was > 0.) ? want : exp2(mix(log2(was), log2(want), want > was ? uPace.x : uPace.y));
}`;

/** Chỉ giữ phần sáng quá ngưỡng, hạ một nửa. Trọng số theo độ sáng (Karis) để một điểm quá chói không nháy khi camera nhích. */
export const BLOOM_PICK = `uniform sampler2D tSrc; uniform vec2 uPx; uniform vec4 uCut; out vec4 o;
void main() {
  vec4 sum = vec4(0.);
  for (int i = 0; i < 4; i++) {
    vec3 c = textureLod(tSrc, uv + (vec2(i & 1, i >> 1) * 2. - 1.) * uPx, 0.).rgb;
    float l = dot(c, vec3(.2126, .7152, .0722)), k = 1. / (1. + l);
    sum += vec4(c * smoothstep(uCut.x, uCut.x + uCut.y, l), 1.) * k;
  }
  o = vec4(sum.rgb / sum.a, 1.);
}`;
/** Hạ một nửa bằng 13 điểm (Jimenez 2014): không nhấp nháy như lấy 4 điểm. */
export const BLOOM_DOWN = `uniform sampler2D tSrc; uniform vec2 uPx; out vec4 o;
vec3 s(float x, float y) { return textureLod(tSrc, uv + vec2(x, y) * uPx, 0.).rgb; }
void main() {
  vec3 c = s(0., 0.) * .125 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * .125;
  c += (s(0., -2.) + s(-2., 0.) + s(2., 0.) + s(0., 2.)) * .0625 + (s(-2., -2.) + s(2., -2.) + s(-2., 2.) + s(2., 2.)) * .03125;
  o = vec4(c, 1.);
}`;
/** Phóng gấp đôi bằng lưới 3x3 rồi trộn với tầng cùng cỡ. */
export const BLOOM_UP = `uniform sampler2D tSrc, tBase; uniform vec2 uPx; uniform float uMix; out vec4 o;
vec3 s(float x, float y) { return textureLod(tSrc, uv + vec2(x, y) * uPx, 0.).rgb; }
void main() {
  vec3 c = s(0., 0.) * .25 + (s(-1., 0.) + s(1., 0.) + s(0., -1.) + s(0., 1.)) * .125 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * .0625;
  o = vec4(mix(textureLod(tBase, uv, 0.).rgb, c, uMix), 1.);
}`;

/**
 * Không khí: quầng sáng quanh đèn điểm (tích phân đúng của ánh đèn dọc tia nhìn, dừng ở bề mặt) và sương bị vật che thành vệt tối theo bản đồ bóng.
 * Khung càng sáng thì quầng càng mờ, như mắt quen nắng không thấy đèn đường ban ngày: độ sáng trung bình lấy ở bậc nhỏ nhất của `tHalf`.
 * Sương chỉ làm TỐI chỗ khuất nắng chứ không phủ thêm màu: cộng sáng đều thì trời trống bạc màu.
 * uFog = (đặc mỗi mét, tầm xa, độ cao bắt đầu loãng, tốc độ loãng), uSun.w = độ dồn về phía mặt trời. uMist = (độ cao đáy, bề dày, đặc mỗi mét, 1 / cỡ cuộn sương), uMistC.w = đã trôi bao xa, uEven = phần sương trải đều.
 * Ra: rgb = sáng thêm, a = phần màu cũ giữ lại.
 */
export const AIR = (lamps: number, sun: boolean, mist: boolean) => { const all = Array.from({ length: lamps }, (_, i) => i); return `uniform sampler2D tZ, tHalf; uniform vec2 uOff; uniform vec4 uProj; out vec4 o;
${all.map((i) => `uniform vec4 uL${i}; uniform vec3 uC${i};`).join(' ')}
${sun ? 'uniform sampler2DShadow tSun; uniform mat4 uShadow; uniform vec4 uFog, uSun, uUp; uniform vec3 uSunAt;' + UNBEND : ''}
${mist ? `uniform mat4 uEye; uniform vec4 uMist, uMistC; uniform float uEven;
float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(41.3, 289.1)), dot(i + vec2(1, 0), vec2(41.3, 289.1)), dot(i + vec2(0, 1), vec2(41.3, 289.1)), dot(i + 1., vec2(41.3, 289.1)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }` : ''}
vec3 halo(vec3 d, float far, vec4 L, vec3 C) {
  float b = dot(d, L.xyz), q = max(dot(L.xyz, L.xyz) - b * b, 0.), r = 1. - sqrt(q) / L.w;
  if (r <= 0.) return vec3(0.);
  float h = sqrt(q + .12); return C * r * r * (atan((far - b) / h) + atan(b / h)) / h;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec3 ray = vec3((uv * 2. - 1. + uOff) * uProj.xy, -1.); float z = textureLod(tZ, uv, 0.).r, len = length(ray), keep = 1.; vec3 d = ray / len, add = vec3(0.);
${all.map((i) => `  add += halo(d, z * len, uL${i}, uC${i});`).join('\n')}
${lamps ? '  float day = dot(textureLod(tHalf, vec2(.5), 99.).rgb, vec3(.2126, .7152, .0722)); add /= 1. + day * day * 60.;' : ''}
${sun ? `  if (uFog.x > 0.) {
  // nhìn từ trên cao xuống thì đoạn đầu của tia chỉ có không khí loãng: bắt đầu dò từ lúc chạm lớp sương, kẻo 12 bước phí hết ở chỗ trống
  float end = min(z, uFog.y), ceil_ = uFog.z + 3. / max(uFog.w, 1e-3), fall = dot(uUp.xyz, ray), from = uUp.w > ceil_ && fall < 0. ? min((ceil_ - uUp.w) / fall, end) : 0., n = (float((((p.x + p.y) & 3) << 2) + (p.x & 3)) + .5) / 16., lit = 0., all = 0.;
  for (int i = 0; i < 12; i++) {
    vec4 at = vec4(unbend(ray * mix(from, end, (float(i) + n) / 12.), uUp.xyz), 1.); vec3 s = (uShadow * at).xyz; float thick = exp(-max(dot(uUp, at) - uFog.z, 0.) * uFog.w);
    lit += thick * (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1. || s.z > 1. ? 1. : textureLod(tSun, s, 0.)); all += thick;
  }
  float g = uSun.w, ph = (1. - g * g) / pow(max(1. + g * g - 2. * g * dot(d, uSunAt), 1e-3), 1.5), haze = .4 - .4 * exp(-uFog.x * (end - from) * len * all / 4.8 * min(ph, 6.)); // chặn ở 0,4: đục hơn thì vật ở xa trông như trong suốt
  lit /= max(all, 1e-3); keep = 1. - haze * (1. - lit); add += uSun.rgb * haze * lit * (1. - lit) * 4.;
  }` : ''}
${mist ? `  // sương là là mặt đất: chỉ dò trong lớp dày uMist.y tính từ độ cao uMist.x, đèn ở gần thì nhuộm màu
  if (uMist.z > 0.) {
    vec3 eye = uEye[3].xyz, w = mat3(uEye) * d; w.y = abs(w.y) < 1e-3 ? -1e-3 : w.y;
    float a = (uMist.x + uMist.y - eye.y) / w.y, b = (uMist.x - .3 - eye.y) / w.y, t0 = max(min(a, b), 0.), t1 = min(max(a, b), min(z * len, 90.)), sum = 0.;
    if (t1 > t0) {
      float k = (float((((p.x + p.y) & 3) << 2) + (p.x & 3)) + .5) / 16.;
      for (int i = 0; i < 4; i++) {
        vec3 q = eye + w * mix(t0, t1, (float(i) + k) / 4.); float h = clamp((q.y - uMist.x) / uMist.y, 0., 1.);
        vec2 g = q.xz * uMist.w; sum += (1. - h) * (1. - h) * mix(smoothstep(.28, .8, mn(g + uMistC.w * vec2(.5, .28)) * .65 + mn(g * 2.3 - uMistC.w * vec2(.37, .6)) * .35), .5, uEven);
      }
      float fog = 1. - exp(-uMist.z * sum * .25 * (t1 - t0)); vec3 tint = uMistC.rgb, at = d * mix(t0, t1, .6);
${all.map((i) => `      { vec3 e = uL${i}.xyz - at; float r = max(1. - length(e) / (uL${i}.w * 1.6), 0.); tint += uC${i} * r * r * 6.; }`).join('\n')}
      add = add * (1. - fog) + tint * fog; keep *= 1. - fog;
    }
  }` : ''}
  o = vec4(add, keep);
}`; };
/** Khử nhiễu 4x4 (trùng ô nhiễu của `AIR`), chỉ gộp những điểm cùng độ sâu: sương sau thân cây không tràn lên thân cây. */
export const SOFT = `uniform sampler2D tSrc, tZ; out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(tSrc, 0), top = size - 1; float z = textureLod(tZ, uv, 0.).r, all = 0.; o = vec4(0.);
  for (int i = 0; i < 16; i++) {
    ivec2 q = clamp(p + ivec2(i & 3, i >> 2) - 2, ivec2(0), top); float y = textureLod(tZ, (vec2(q) + .5) / vec2(size), 0.).r, k = 1. / (1. + 90. * max(abs(y - z) / min(y, z) - .012, 0.));
    k *= k; o += texelFetch(tSrc, q, 0) * k; all += k;
  }
  o /= all;
}`;

/** màu nén về dưới 1 rồi mở ra lại */
const SQUASH = `vec3 squash(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); }
vec3 swell(vec3 c) { return c / max(1. - max(c.r, max(c.g, c.b)), .002); }`;
/**
 * Bước cuối của hình: AO + ánh sáng dội + mép, ánh chớp, không khí, bloom, độ nổi khối, nén sáng (Khronos Neutral), chỉnh màu của game, khử vệt chuyển màu.
 * Ánh chớp và sóng ép (`flare.ts`) nằm sau `if` theo uniform: không có cú nào thì cả khung bỏ qua. uReact = (có chớp, tỉ lệ khung, độ sâu mà vật đứng trước thì không méo),
 * uBox = (1/P0, 1/P5, lệch tâm), uB = (tâm trong không gian camera, tầm), uWave = (tâm trên màn hình, bán kính, độ méo) theo phần của chiều cao.
 * `grade` là hàm `mainImage(vec4 sRGB, vec2 uv, out vec4)` của game.
 *
 * Có gộp khung thì shader này chạy hai lượt, `PART` 1 và 2: lượt đầu đắp bóng khuất, ánh dội, chớp, không khí lên cảnh rồi ghi ra cho `RESOLVE`;
 * lượt sau nhận hình đã gộp ở cỡ canvas, làm nét, nhoè chuyển động rồi chỉnh màu. `PART` 0 = làm hết một lượt.
 * Giữa hai lượt màu để ở dạng nén (`SQUASH`): gộp hay lọc trên màu nén thì đốm lửa không lấn át, mà `RESOLVE` khỏi đổi qua đổi lại ở từng điểm của màn hình lớn.
 * uNudge: ống kính đang nhích đi đâu. Hình đã gộp thì đứng yên, còn bloom và hình nửa cỡ là của riêng khung này nên phải dò lệch theo.
 */
export const FINAL = (grade: string) => `uniform sampler2D tCol, tDepth, tZ, tAo, tShade, tBloom, tHalf, tAir; uniform vec3 uNF, uTint; uniform vec4 uMix; uniform float uExposure; layout(location = 0) out vec4 o;
#ifdef EYE_ON
uniform sampler2D tEye;
#endif
uniform vec4 uBox, uWave, uB0, uB1, uB2; uniform vec3 uReact, uC0, uC1, uC2;
${SQUASH}
#if PART != 0
uniform vec2 uNudge;
#endif
#if PART == 2
#define RAW(u) ((u) + uNudge)
#else
#define RAW(u) (u)
#endif
float zAt(vec2 u) { return uNF.x / (uNF.y - textureLod(tDepth, u, 0.).r * uNF.z); }
vec3 posAt(vec2 u) { float z = zAt(u); return vec3((u * 2. - 1. + uBox.zw) * uBox.xy * z, -z); }
/** một chớp: phần rọi lên bề mặt và phần sáng trong không khí dọc tia nhìn, dừng ở bề mặt. Nguồn to bằng 1/8 tầm nên sát tâm không cháy trắng. */
void flash(vec4 B, vec3 C, vec3 P, vec3 N, inout vec3 lit, inout vec3 haze) {
  if (B.w <= 0.) return;
  vec3 d = B.xyz - P; float q = dot(d, d), l = sqrt(q), k = max(1. - q / (B.w * B.w), 0.), far = length(P), b = dot(P / far, B.xyz), h = sqrt(max(dot(B.xyz, B.xyz) - b * b, 0.));
  lit += C * k * k * (.3 + .7 * max(dot(N, d) / max(l, 1e-3), 0.)) * pow(q + B.w * B.w * .015, -.7);
  float r = max(1. - h / (B.w * .6), 0.); h = sqrt(h * h + .3); haze += C * r * r * (atan((far - b) / h) + atan(b / h)) / h;
}
vec3 neutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b)); c -= x < .08 ? x - 6.25 * x * x : .04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < .76) return c;
  float n = 1. - .0576 / (peak - .52); c *= n / peak;
  return mix(c, vec3(n), 1. - 1. / (.15 * (peak - n) + 1.));
}
#if PART != 2 && defined(AIR_ON)
/** Lớp không khí ở một phần tư cỡ: nội suy theo độ sâu, nên quầng và vệt nắng dừng đúng ở mép cột, mép thân cây. */
vec4 airAt(vec2 u) {
  vec2 size = vec2(textureSize(tAir, 0)), h = u * size - .5, f = fract(h); ivec2 b = ivec2(floor(h)), top = ivec2(size) - 1; float z = zAt(u), all = 0.; vec4 g = vec4(0.);
  for (int i = 0; i < 4; i++) {
    ivec2 e = ivec2(i & 1, i >> 1), q = clamp(b + e, ivec2(0), top); vec2 m = mix(1. - f, f, vec2(e));
    float y = textureLod(tZ, (vec2(q) + .5) / size, 0.).r, k = (m.x * m.y + .002) / (.006 + max(abs(1. - y / z) - .004, 0.)); g += texelFetch(tAir, q, 0) * k; all += k;
  }
  return g / all;
}
#endif
#if PART == 1
layout(location = 1) out vec2 go; uniform sampler2D tVel, tPast; uniform mat4 uBack;
/** Điểm này ở khung trước nằm cách đây bao xa. Lấy theo điểm gần ống kính nhất quanh đây: mép vật phải đi theo vật đứng trước, không thì viền gãy răng cưa. */
vec2 stir() {
  ivec2 mid = ivec2(gl_FragCoord.xy), size = textureSize(tDepth, 0), near = mid; float z = texelFetch(tDepth, mid, 0).r;
  for (int i = 0; i < 4; i++) { ivec2 q = clamp(mid + ivec2(i & 1, i >> 1) * 2 - 1, ivec2(0), size - 1); float e = texelFetch(tDepth, q, 0).r; if (e < z) { z = e; near = q; } }
  vec2 v = texelFetch(tVel, mid, 0).xy, u = (vec2(near) + .5) / vec2(size) - uNudge; if (v.x > 9. && v.x < 90.) return v; v = texelFetch(tVel, near, 0).xy; // 50 = vật mảnh bay nhanh
  if (v.x < 9.) return v;
  vec4 p = uBack * vec4(vec3(u, z) * 2. - 1., 1.); v = u - (p.xy / p.w * .5 + .5);
  // khung trước chỗ này là một vật chạy nhanh hơn cảnh: vừa lộ ra, hình cũ là của vật đó
  ivec2 old = ivec2((u - v) * vec2(size));
  for (int i = 0; i < 5; i++) { vec2 e = texelFetch(tPast, clamp(old + (i < 4 ? ivec2(i & 1, i >> 1) * 2 - 1 : ivec2(0)), ivec2(0), size - 1), 0).xy; if (e.x < 9. && length((e - v) * vec2(size)) > 2.) return vec2(30., 0.); }
  return v;
}
#endif
#if PART == 2
#define T(x, y) textureLod(tCol, u + vec2(x, y) * e, 0.).rgb
/** gộp khung làm hình mềm đi một chút: nét lại, kẹp trong bốn điểm kề nên không sinh viền sáng */
vec3 crisp(vec2 u) {
  vec2 e = 1. / vec2(textureSize(tCol, 0)); vec3 c = T(0., 0.), l = T(-1., 0.), r = T(1., 0.), d = T(0., -1.), t = T(0., 1.);
  return swell(clamp(c + (c - (l + r + d + t) * .25) * SHARP, min(c, min(min(l, r), min(d, t))), max(c, max(max(l, r), max(d, t)))));
}
#undef T
#ifdef BLUR_ON
uniform sampler2D tFlow, tSpread;
/** Nhoè chuyển động (McGuire 2012, Jimenez 2014): rải mẫu dọc hướng đi nhanh nhất quanh đây. Mẫu không quét qua điểm này thì thay bằng chính màu ở đây. */
vec3 smear(vec2 at, vec3 c) {
  vec2 res = vec2(textureSize(tCol, 0)), f = vec2(textureSize(tFlow, 0)); float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  ivec2 cell = ivec2((at * f + (vec2(n, fract(n * 57.)) - .5) * float(TILE) * .7) / float(TILE)); vec4 t = texelFetch(tSpread, clamp(cell, ivec2(0), textureSize(tSpread, 0) - 1), 0);
  float far = length(t.xy * res); if (far < 1.2) return c;
  int count = int(clamp(far + 1., 4., float(BLUR_ON))); vec3 sum = vec3(0.);
  n = mix(.5, n, clamp(far / float(count) - .9, 0., 1.)); // mẫu sát nhau rồi thì thôi rắc nhiễu, kẻo mạch gạch thành răng cưa
  if (length((t.xy - t.zw) * res) < 1.5) { // cả vùng trôi như nhau: chỉ việc rải
    for (int i = 0; i < BLUR_ON; i++) { if (i >= count) break; sum += swell(textureLod(tCol, at + t.xy * ((float(i) + n) / float(count) - .5), 0.).rgb); }
    return sum / float(count);
  }
  float z = textureLod(tZ, RAW(at), 0.).r, own = length(textureLod(tFlow, RAW(at), 0.).xy * res) * .5;
  for (int i = 0; i < BLUR_ON; i++) {
    if (i >= count) break;
    float k = (float(i) + n) / float(count) - .5, d = abs(k) * far; vec2 u = at + t.xy * k; float y = textureLod(tZ, RAW(u), 0.).r, its = length(textureLod(tFlow, RAW(u), 0.).xy * res) * .5;
    // mẫu ở trước và đi đủ xa để quét tới đây, hoặc mẫu ở sau và chính điểm này đang quét qua nó
    float w = clamp(1. + (z - y) * 3., 0., 1.) * clamp(its - d + 1., 0., 1.) + clamp(1. + (y - z) * 3., 0., 1.) * clamp(own - d + 1., 0., 1.);
    sum += mix(c, swell(textureLod(tCol, u, 0.).rgb), min(w, 1.));
  }
  return sum / float(count);
}
#endif
#endif
${grade}
void main() {
  vec2 at = uv;
#if PART != 1
  if (uWave.w > 0.) {
    vec2 d = (uv - uWave.xy) * vec2(uReact.y, 1.); float l = length(d), k = 1. - abs(l - uWave.z) / (uWave.z * .4 + .01);
    if (k > 0. && zAt(uv) > uReact.z) at -= d / max(l, 1e-4) / vec2(uReact.y, 1.) * k * k * uWave.w;
  }
#endif
#if PART == 2
  vec3 c = crisp(at);
#ifdef BLUR_ON
  c = smear(at, c);
#endif
#else
  vec3 c = textureLod(tCol, at, 0.).rgb;
#endif
#if PART != 1 && defined(TILT)
  // mép trên và dưới mờ dần như chụp mô hình
  float far = smoothstep(.7, 1., abs(uv.y * 2. - 1.));
  if (far > 0.) {
    vec2 k = far * 3. / vec2(textureSize(tHalf, 0)); vec3 s = vec3(0.);
    for (int i = 0; i < 8; i++) { float a = float(i) * .7854; s += textureLod(tHalf, RAW(at) + vec2(cos(a), sin(a)) * k * (.6 + .4 * float(i & 1)), far).rgb; }
    c = mix(c, s / 8., min(far * 2., 1.));
  }
#endif
#if PART != 2
#ifdef AO_ON
  // bốn điểm nửa độ phân giải quanh đây, điểm khác mặt thì gần như bỏ
  float raw = textureLod(tDepth, at, 0.).r;
  if (raw < 1.) { // trời thì không có gì để che
  float z = uNF.x / (uNF.y - raw * uNF.z);
  ivec2 top = textureSize(tZ, 0) - 1; vec2 h = at * vec2(textureSize(tZ, 0)) - .5, f = fract(h); ivec2 b = ivec2(floor(h));
  vec4 g = vec4(0.); float all = 0., dim = 0.;
  for (int i = 0; i < 4; i++) {
    ivec2 e = ivec2(i & 1, i >> 1), q = clamp(b + e, ivec2(0), top); vec2 m = mix(1. - f, f, vec2(e));
    float k = (m.x * m.y + .01) / (.004 + abs(1. - texelFetch(tZ, q, 0).r / z));
    g += texelFetch(tAo, q, 0) * k; all += k;
#ifdef SHADE_ON
    dim += texelFetch(tShade, q, 0).r * k;
#endif
  }
  g /= all;
  // không có bộ đệm màu gốc: lấy sắc của chính điểm này làm màu bề mặt. Chỗ tự sáng thì không bị che
  float lum = dot(c, vec3(.2126, .7152, .0722)), own = smoothstep(1.2, 3., lum); vec3 skin = mix(vec3(.55), min(c / max(max(c.r, max(c.g, c.b)), 1e-3), 1.), .75);
#ifdef SHADE_ON
  c *= 1. - min(dim / all * 4., .85) * (1. - own);
#endif
  c = c * mix(uTint, vec3(1.), mix(pow(min(g.a, 1.), uMix.x), 1., own)) * (1. + max(g.a - 1., 0.) * uMix.w * (1. - own)) + g.rgb * skin * uMix.y;
  }
#endif
  if (uReact.x > 0.) {
    // pháp tuyến từ độ sâu, lấy phía gần hơn nên không sai ở mép vật
    vec2 e = 1. / vec2(textureSize(tDepth, 0)), ex = vec2(e.x, 0.), ey = vec2(0., e.y);
    vec3 P = posAt(at), l = posAt(at - ex), r = posAt(at + ex), d = posAt(at - ey), u = posAt(at + ey), lit = vec3(0.), haze = vec3(0.);
    vec3 N = normalize(cross(abs(l.z - P.z) < abs(r.z - P.z) ? P - l : r - P, abs(d.z - P.z) < abs(u.z - P.z) ? P - d : u - P));
    flash(uB0, uC0, P, N, lit, haze); flash(uB1, uC1, P, N, lit, haze); flash(uB2, uC2, P, N, lit, haze);
    // không có màu gốc của bề mặt: chỗ đang sáng nhận theo màu của nó, chỗ tối nhận theo sắc; chỗ tự sáng (lửa, đèn) thì thôi
    float top = max(c.r, max(c.g, c.b)); lit *= (min(c, 1.) * .3 + mix(vec3(.6), c / max(top, 1e-3), .5) * .05) * (1. - smoothstep(.5, 1.5, top));
    // ép theo kênh mạnh nhất: chớp mạnh tới đâu vẫn giữ sắc, lửa và khói nằm trong chớp không bạc thành một mảng
    c += lit / (1. + max(lit.r, max(lit.g, lit.b)) / 1.2) + haze * .002;
  }
#endif
#if PART != 1 && defined(CLARITY)
  // so với độ sáng trung bình của vùng quanh đó: chỗ sáng hơn thì sáng thêm, chỗ tối hơn thì tối thêm, khối nổi lên mà không đổi tông cả khung
  vec3 wide = textureLod(tHalf, RAW(at), 5.).rgb; c *= clamp(pow((dot(c, vec3(.2126, .7152, .0722)) + .03) / (dot(wide, vec3(.2126, .7152, .0722)) + .03), CLARITY), .75, 1.3);
#endif
#if PART != 2 && defined(AIR_ON)
  vec4 air = airAt(at); c = c * air.a + air.rgb;
#endif
#if PART == 1
  o = vec4(squash(max(c, 0.)), 1.); go = stir();
#else
#ifdef BLOOM_ON
  vec3 glow = textureLod(tBloom, RAW(at), 0.).rgb * uMix.z; c += glow - min(c * glow, 1.);
#endif
#ifdef EYE_ON
  c *= texelFetch(tEye, ivec2(0), 0).r;
#endif
  c = clamp(neutral(c * uExposure), 0., 1.);
  c = mix(1.055 * pow(c, vec3(1. / 2.4)) - .055, 12.92 * c, lessThanEqual(c, vec3(.0031308)));
  mainImage(vec4(c, 1.), uv, o);
  // nhiễu dưới một nấc màu: trời và sương không còn vệt
  o = vec4(o.rgb + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 1.);
#endif
}`;

/**
 * Gộp khung: trộn khung này vào hình của các khung trước, kéo theo vận tốc từng điểm, ra ở cỡ canvas. Alpha = đã gộp mấy khung.
 * Hình cũ bị kẹp trong dải màu của chín điểm quanh đây (trung bình ± độ lệch, không gian YCoCg) nên chỗ vừa lộ ra hay vừa đổi sáng không để lại bóng ma.
 * tNew, tOld: màu đã nén. tGo: từng điểm đi bao xa từ khung trước (`stir` ở trên). uNudge = (độ nhích của ống kính, điểm ảnh; 0 = bỏ hình cũ).
 */
export const RESOLVE = `uniform sampler2D tNew, tOld, tGo; uniform vec3 uNudge; out vec4 o;
vec3 enc(vec3 c) { return vec3(dot(c, vec3(.25, .5, .25)), dot(c, vec3(.5, 0., -.5)), dot(c, vec3(-.25, .5, -.25))); }
vec3 dec(vec3 y) { return max(vec3(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z), 0.); }
void main() {
  ivec2 size = textureSize(tNew, 0), top = size - 1; vec2 out2 = vec2(textureSize(tOld, 0)), at = uv * vec2(size) + uNudge.xy; ivec2 mid = ivec2(floor(at));
  vec3 sum = vec3(0.), soft = sum, m = sum, mm = sum, lo = vec3(9.), hi = -lo; float all = 0., many = 0., most = 0.;
  for (int i = 0; i < 9; i++) {
    ivec2 q = clamp(mid + ivec2(i % 3, i / 3) - 1, ivec2(0), top); vec3 c = enc(texelFetch(tNew, q, 0).rgb); vec2 d = vec2(q) + .5 - at; float w = exp(-2.29 * dot(d, d)), wide = sqrt(w);
    sum += c * w; all += w; soft += c * wide; many += wide; most = max(most, w); m += c; mm += c * c; lo = min(lo, c); hi = max(hi, c);
  }
  vec3 c = sum / max(all, 1e-4); soft /= many;
  vec2 v = texelFetch(tGo, clamp(mid, ivec2(0), top), 0).xy; bool quick = v.x > 40., bare = v.x > 9. && !quick; if (v.x > 9.) v = vec2(0.); // bare: vừa lộ ra, chưa có hình cũ
  vec2 was = uv - v, in2 = step(vec2(0.), was) * step(was, vec2(1.));
  if (uNudge.z < .5 || bare || in2.x * in2.y < .5) { o = vec4(dec(soft), 1.); return; }
  // hình cũ lấy bằng Catmull-Rom năm điểm: nội suy thường thì cứ mỗi khung di chuyển lại nhoè thêm một chút
  vec2 p = was * out2, b = floor(p - .5) + .5, f = p - b, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w3 = f * f * (-.5 + .5 * f), w2 = 1. - w0 - w1 - w3, w12 = w1 + w2;
  vec2 a0 = (b - 1.) / out2, a1 = (b + w2 / w12) / out2, a3 = (b + 2.) / out2; vec4 mc = textureLod(tOld, a1, 0.); float k0 = w12.x * w12.y, kl = w0.x * w12.y, kr = w3.x * w12.y, kd = w12.x * w0.y, ku = w12.x * w3.y;
  vec3 h = (mc.rgb * k0 + textureLod(tOld, vec2(a0.x, a1.y), 0.).rgb * kl + textureLod(tOld, vec2(a3.x, a1.y), 0.).rgb * kr + textureLod(tOld, vec2(a1.x, a0.y), 0.).rgb * kd + textureLod(tOld, vec2(a1.x, a3.y), 0.).rgb * ku) / (k0 + kl + kr + kd + ku);
  h = enc(max(h, 0.));
  float speed = length(v * out2), n = mc.a; m /= 9.;
  vec3 sd = sqrt(max(mm / 9. - m * m, 0.)) * mix(1.5, 1., min(speed * .5, 1.)) + .002, a = max(lo, m - sd), g = min(hi, m + sd), e = (g - a) * .5 + 1e-4, mid3 = (a + g) * .5, r = h - mid3; float off = max(abs(r.x) / e.x, max(abs(r.y) / e.y, abs(r.z) / e.z));
  if (off > 1.) { h = mid3 + r / off; n = min(n, 3. / max(off - 1.5, .01)); } // lệch càng xa càng quên nhiều: sàn vừa lộ ra sau lưng nhân vật thì coi như chưa có gì
  c = mix(soft, c, min(n * .25, 1.)); // mới có ít khung (vừa lộ ra, mặt đang cháy) thì lấy rộng hơn, không thì lộ từng ô vuông của bộ đệm vẽ
  // gộp đều cho tới khi đủ khung, rồi giữ một phần nhỏ cho khung mới; lệch sáng càng nhiều thì nghe khung mới càng nhiều
  float like = 1. - abs(c.x - h.x) / max(max(c.x, h.x), .2), k = max(1. / (n + 1.), mix(.12, .04, like * like));
  if (quick) { o = vec4(dec(mix(h, sum / max(all, 1e-4), .85)), 1.); return; }
  o = vec4(dec(mix(h, c, k * mix(1., most, min(n * .25, 1.)))), min(n + most, 40.));
}`;
/** Vận tốc để nhoè, nửa độ phân giải. tGo đã lấy theo điểm gần ống kính nhất nên điểm ở mép vật cũng nhoè cùng vật, không sót lại một viền sắc. uRun = (màn trập mở mấy khung, phần giữ lại khi chỉ camera dời, xa nhất, tỉ lệ khung). */
export const FLOW = `uniform sampler2D tZ, tGo; uniform mat4 uBack; uniform vec3 uNF; uniform vec4 uRun; uniform vec2 uNudge; out vec2 o;
void main() {
  float z = textureLod(tZ, uv, 0.).r; vec2 k = vec2(uRun.w, 1.), u = uv - uNudge; vec4 p = uBack * vec4(vec3(u, (uNF.y - uNF.x / z) / uNF.z) * 2. - 1., 1.);
  vec2 pan = (u - (p.xy / p.w * .5 + .5)) * k, v = texelFetch(tGo, min(ivec2(gl_FragCoord.xy) * 2, textureSize(tGo, 0) - 1), 0).xy * k; if (v.x > 9.) v = pan;
  // vật tự đi thì nhoè trọn quãng nó đi trên màn hình; cảnh đứng yên chỉ nhoè một phần, kẻo cứ chạy là cả sân mờ
  v *= uRun.x * mix(uRun.y, 1., smoothstep(.0006, .003, length(v - pan)));
  o = v * min(1., uRun.z / max(length(v), 1e-6)) / k;
}`;
/** Vận tốc nhanh nhất (xy) và chậm nhất (zw) trong mỗi ô rộng `TILE` điểm ảnh. */
export const TILES = `uniform sampler2D tFlow; out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) * TILE, top = textureSize(tFlow, 0) - 1; float hi = -1., lo = 99.;
  for (int i = 0; i < TILE * TILE; i++) { vec2 v = texelFetch(tFlow, min(p + ivec2(i % TILE, i / TILE), top), 0).xy; float l = dot(v, v); if (l > hi) { hi = l; o.xy = v; } if (l < lo) { lo = l; o.zw = v; } }
}`;
/** Như trên, trong chín ô quanh đây: điểm đứng yên cạnh vật bay qua cũng phải biết có vật đó. */
export const SPREAD = `uniform sampler2D tTile; out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(tTile, 0) - 1; o = texelFetch(tTile, p, 0);
  for (int i = 0; i < 9; i++) { vec4 t = texelFetch(tTile, clamp(p + ivec2(i % 3, i / 3) - 1, ivec2(0), top), 0); if (dot(t.xy, t.xy) > dot(o.xy, o.xy)) o.xy = t.xy; if (dot(t.zw, t.zw) < dot(o.zw, o.zw)) o.zw = t.zw; }
}`;

/**
 * Phóng hình theo hướng cạnh (EASU của AMD FSR 1, giấy phép MIT), viết gộp theo nhóm bốn điểm.
 * Chỗ bốn điểm kề nhau lệch dưới một phần hai mươi thì nội suy thường: mắt không phân biệt được, mà đồ low poly phần lớn là vùng như vậy.
 */
export const UPSCALE = `uniform sampler2D tSrc; uniform float uSharp; out vec4 o;
float L(vec3 c) { return dot(c, vec3(.5, 1., .5)); }
void main() {
  ivec2 top = textureSize(tSrc, 0) - 1; vec2 p = uv * vec2(top + 1) - .5, fl = floor(p); p -= fl; ivec2 at = ivec2(fl);
#define T(x, y) texelFetch(tSrc, clamp(at + ivec2(x, y), ivec2(0), top), 0).rgb
  //   b c
  // e f g h     điểm cần tính nằm giữa f g j k
  // i j k l
  //   n q
  vec3 f = T(0, 0), g = T(1, 0), j = T(0, 1), k = T(1, 1), lo = min(min(f, g), min(j, k)), hi = max(max(f, g), max(j, k)), gap = hi - lo;
  if (max(gap.r, max(gap.g, gap.b)) < .05) { o = vec4(mix(mix(f, g, p.x), mix(j, k, p.x), p.y), 1.); return; }
  vec3 b = T(0, -1), c = T(1, -1), e = T(-1, 0), h = T(2, 0), i = T(-1, 1), l = T(2, 1), n = T(0, 2), q = T(1, 2);
  // độ dốc ngang, dọc quanh từng điểm f g j k, gộp theo độ gần
  vec4 C = vec4(L(f), L(g), L(j), L(k)), W = vec4(L(e), C.x, L(i), C.z), E = vec4(C.y, L(h), C.w, L(l)), N = vec4(L(b), L(c), C.xy), S = vec4(C.zw, L(n), L(q));
  vec4 near = vec4(1. - p.x, p.x, 1. - p.x, p.x) * vec4(1. - p.y, 1. - p.y, p.y, p.y), X = E - W, Y = S - N;
  vec4 lx = min(abs(X) / max(max(abs(E - C), abs(C - W)), 1e-5), 1.), ly = min(abs(Y) / max(max(abs(S - C), abs(C - N)), 1e-5), 1.);
  vec2 dir = vec2(dot(X, near), dot(Y, near)); float len = dot(lx * lx + ly * ly, near) * .5, r = dot(dir, dir);
  dir = r < 3e-5 ? vec2(1., 0.) : dir * inversesqrt(r); len *= len;
  // nhân lọc xoay theo hướng cạnh: dài dọc cạnh, ngắn ngang cạnh
  float lob = .5 - .29 * len, clp = 1. / lob; vec2 sz = vec2(1. + (1. / max(abs(dir.x), abs(dir.y)) - 1.) * len, 1. - .5 * len), dx = vec2(dir.x, -dir.y) * sz, dy = vec2(dir.y, dir.x) * sz, o0 = -p.x * dx - p.y * dy;
#define TAPS(w, xs, ys) vec4 w; { vec4 vx = o0.x + xs * dx.x + ys * dy.x, vy = o0.y + xs * dx.y + ys * dy.y, d = min(vx * vx + vy * vy, clp), m = .4 * d - 1., a = lob * d - 1.; w = (1.5625 * m * m - .5625) * a * a; }
  TAPS(w0, vec4(0., 1., 0., 1.), vec4(0., 0., 1., 1.)) TAPS(w1, vec4(0., 1., -1., 2.), vec4(-1., -1., 0., 0.)) TAPS(w2, vec4(-1., 2., 0., 1.), vec4(1., 1., 2., 2.))
  vec3 c0 = (f * w0.x + g * w0.y + j * w0.z + k * w0.w + b * w1.x + c * w1.y + e * w1.z + h * w1.w + i * w2.x + l * w2.y + n * w2.z + q * w2.w) / dot(w0 + w1 + w2, vec4(1.));
  // làm nét ngay tại đây, kẹp trong bốn điểm gần nhất nên không sinh viền sáng
  o = vec4(clamp(c0 + (c0 - (f + g + j + k) * .25) * uSharp, lo, hi), 1.);
}`;
