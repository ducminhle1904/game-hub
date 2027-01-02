// Mặt bóng phản chiếu cảnh (sàn đá ướt, gỗ đánh bóng, mặt nước). Mỗi điểm bắn một tia rồi dò trong màu và độ sâu của KHUNG TRƯỚC mà post.ts giữ lại,
// nên không vẽ cảnh thêm lượt nào và chỉ điểm ảnh của mặt bóng mới tốn công. Thứ nằm ngoài màn hình thì không phản chiếu được, chỗ đó mờ dần về không.
import * as THREE from 'three';

/** `post.ts` ghi mỗi khung. `uPastOn` = 0 thì mọi mặt bóng trở lại như thường. */
export const PAST = {
  tPast: { value: new THREE.ExternalTexture() }, tPastZ: { value: new THREE.ExternalTexture() },
  /** lớp bloom của khung trước: chỉ còn lửa, phép, đèn, đã nhoè sẵn */ tGlow: { value: new THREE.ExternalTexture() },
  /** không gian camera bây giờ -> khung hình trước */ uPast: { value: new THREE.Matrix4() }, uEyeW: { value: new THREE.Matrix4() }, uPastOn: { value: 0 },
  /** 1 = có độ sâu khung trước (`tPastZ`, `uPast`), kể cả ở mức không bật `mirror`: hạt, luồng sáng mờ dần khi chạm vật */ uDeepOn: { value: 0 },
  /** 0..1, mỗi khung một số: có gộp khung (`taa`) thì tia soi lệch ngẫu nhiên, trộn lại thành nhoè mềm. 0 = không lệch */ uStir: { value: 0 },
};
/** số bậc của tháp độ sâu trong `tPastZ`: post.ts dựng đúng chừng này */ export const HIZ = 6;
/** tia lệch nhiều nhất chừng này (tang của góc) khi `blur` = 1 */ const SCATTER = 0.16;

/** Cho shader tự viết: thêm `PAST` vào uniform rồi gọi. `at`, `dir` ở không gian camera, `blur` 0 = gương. Trả màu tuyến tính và độ tin 0..1. */
export const MIRROR_GLSL = `
uniform highp sampler2D tPast, tPastZ; uniform sampler2D tGlow; uniform highp mat4 uPast, uEyeW; uniform float uPastOn, uStir;
/** bốn điểm độ sâu quanh u, \`k\` là phần của từng điểm */
vec4 pastQuad(vec2 u, out vec4 k) {
  vec2 h = u * vec2(textureSize(tPastZ, 0)) - .5, f = fract(h); ivec2 b = ivec2(floor(h)), top = textureSize(tPastZ, 0) - 1;
  k = vec4(1. - f.x, f.x, 1. - f.x, f.x) * vec4(1. - f.y, 1. - f.y, f.y, f.y);
#define Z(x, y) texelFetch(tPastZ, clamp(b + ivec2(x, y), ivec2(0), top), 0).r
  return vec4(Z(0, 0), Z(1, 0), Z(0, 1), Z(1, 1));
#undef Z
}
// nội suy tay: bản đồ độ sâu chỉ cho lấy điểm gần nhất, dò bằng nó thì ảnh phản chiếu bị răng lược
float pastZ(vec2 u) { vec4 k, z = pastQuad(u, k); return dot(z, k); }
#ifndef MIRROR_STEPS
#define MIRROR_STEPS 14
#endif
/** chỉ dò đoạn \`near\` tới \`far\` của tia; ảnh mờ dần, hết hẳn ở \`fade\` */
vec4 mirror(vec3 at, vec3 dir, float near, float far, float fade, float blur) {
  if (uPastOn < .5) return vec4(0.);
  vec4 A = uPast * vec4(at, 1.), D = uPast * vec4(dir, 0.); float a = near; bool behind = false;
  // mắt cao hơn mặt gương bao nhiêu, tia dốc lên bao nhiêu, một điểm của bản đồ độ sâu rộng bao nhiêu ở cách mắt 1 m
  vec3 up = (vec4(0., 1., 0., 0.) * uEyeW).xyz; float eye = -dot(at, up), rise = dot(dir, up), px = 2. / (length(vec3(uPast[0].y, uPast[1].y, uPast[2].y)) * float(textureSize(tPastZ, 0).y));
  // Dò theo tháp độ sâu (Hi-Z). Mỗi chặng hỏi bậc mà bốn ô phủ kín cả chặng: điểm gần mắt nhất trong đó còn nằm sau tia thì chắc chắn trống, đi tiếp ngay.
  // Chặng có vật mới dò kỹ từng khúc ở bậc nhỏ nhất, nên cột, lan can mảnh không lọt giữa hai bước như khi bước thưa. Chia chặng theo độ dài chứ không nhảy theo ô:
  // nhảy theo ô thì hai điểm kề nhau trên mặt nước dừng ở hai chỗ khác nhau, ảnh soi thành lấm tấm, mà tia đi sát mặt thì hết lượt trước khi tới đâu.
  vec2 full = vec2(textureSize(tPastZ, 0)); float from = near; vec4 c0 = A + D * near; vec2 p0 = (c0.xy / c0.w * .5 + .5) * full;
  for (int i = 1; i <= MIRROR_STEPS; i++) {
    float k = float(i) / float(MIRROR_STEPS), b = near + (far - near) * k * k, span = b - from, begin = from; vec4 c = A + D * b;
    vec2 u = c.xy / c.w * .5 + .5, p1 = u * full, lo2 = min(p0, p1), hi2 = max(p0, p1); float deep = max(c0.w, c.w), wide = max(hi2.x - lo2.x, hi2.y - lo2.y);
    if (c.w <= 0. || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) break;
    p0 = p1; c0 = c; from = b;
    int lod = int(ceil(log2(max(wide, 1.))));
    if (lod < ${HIZ}) {
      ivec2 top = textureSize(tPastZ, lod) - 1, q0 = clamp(ivec2(lo2) >> lod, ivec2(0), top), q1 = clamp(ivec2(hi2) >> lod, ivec2(0), top);
      float z = min(min(texelFetch(tPastZ, q0, lod).r, texelFetch(tPastZ, q1, lod).r), min(texelFetch(tPastZ, ivec2(q0.x, q1.y), lod).r, texelFetch(tPastZ, ivec2(q1.x, q0.y), lod).r));
      if (deep <= z) { a = b; behind = false; continue; }
    }
   for (int n = 1; n <= 2; n++) {
    float e = begin + span * float(n) / 2., step = e - a; c = A + D * e; u = c.xy / c.w * .5 + .5;
    float z = textureLod(tPastZ, u, 0.).r, gap = c.w - z;
    // Bản đồ độ sâu có cả chính mặt gương. Nhìn xiên thì một điểm của nó trải dài cả gang tay, tia đi sát mặt bị tính là đã lún và cả mặt nước thành sọc ngang.
    // Nên hỏi độ cao của thứ vừa đọc được: ngang mặt gương thì đó là mặt gương, tia vẫn thoáng.
    if (gap <= 0. || eye + (rise * e - eye) * z / c.w < c.w * px + .01) { a = e; behind = false; continue; } // đã lún nhẹ thì giữ mốc trước đó, để bước dò đôi còn khoanh đúng chỗ cắt
    // chừa sai số của độ sâu nửa độ phân giải, không thì tia vừa rời mặt sàn đã "chạm" chính sàn
    if (behind || gap < .02 + c.w * .002 || gap > step * 1.2 + .3) continue;
    float lo = a, hi = e;
    for (int j = 0; j < 5; j++) { float m = (lo + hi) * .5; c = A + D * m; u = c.xy / c.w * .5 + .5; if (c.w > pastZ(u)) hi = m; else lo = m; }
    // Đi thêm vài phân: chạm thật thì tia vẫn sát mặt vật; hở hẳn ra tức là nó chui SAU rìa vật (gầm bàn, sau ghế), camera không thấy chỗ đó nên không được bịa.
    // Hỏi ngay tại chỗ chạm thì không phân biệt được: nội suy biến rìa vật thành một dốc liền.
    // ngưỡng nới theo sai số của bước dò: tia đi xa bước dài cả chục mét, ngưỡng cứng thì điểm trúng điểm trượt thành lấm tấm
    float slack = span / 40.; c = A + D * (hi + .05); u = c.xy / c.w * .5 + .5;
    vec4 part, z4 = pastQuad(u, part); float real = 1. - smoothstep(.07 + slack, .2 + slack * 2., c.w - dot(z4, part));
    if (real <= 0.) { behind = true; continue; }
    // sát rìa vật thì vài điểm trong bốn điểm đã là nền phía sau: mờ dần theo phần còn trúng, không thì rìa ảnh soi là bậc thang
    real *= clamp(dot(vec4(lessThan(abs(c.w - z4), vec4(.2 + slack * 2. + c.w * .012))), part) * 2. - 1., 0., 1.);
    vec2 rim = smoothstep(vec2(0.), vec2(.1), u) * smoothstep(vec2(0.), vec2(.1), 1. - u);
    return vec4(textureLod(tPast, u, blur * log2(1. + hi * 4.)).rgb, rim.x * rim.y * max(1. - hi / fade, 0.) * real);
   }
  }
  return vec4(0.);
}
vec4 mirror(vec3 at, vec3 dir, float far, float blur) { return mirror(at, dir, 0., far, far, blur); }
/** vệt sáng của lửa, phép, đèn: chúng không ghi độ sâu nên tia ở trên đi xuyên qua. Hỏi lớp bloom ở bốn độ cao. \`rise\` = độ dốc lên của tia */
vec3 shine(vec3 at, vec3 dir, float rise) {
  vec3 s = vec3(0.);
  if (uPastOn < .5 || rise < .05) return s;
  for (int i = 0; i < 4; i++) {
    float h = .25 + float(i * i) * .22 + float(i) * .2; vec4 c = uPast * vec4(at + dir * h / rise, 1.); vec2 u = c.xy / c.w * .5 + .5, e = smoothstep(vec2(0.), vec2(.06), u) * smoothstep(vec2(0.), vec2(.06), 1. - u);
    s += textureLod(tGlow, u, 0.).rgb * e.x * e.y * step(0., c.w);
  }
  return min(s * .5, 2.);
}`;

export interface Gloss {
  /** phần phản chiếu khi nhìn thẳng xuống; nhìn càng xiên càng rõ, tối đa `rim` */ amount: number; rim: number;
  /** 0 = gương, 1 = nhoè dần theo khoảng cách */ blur: number; /** tia đi xa nhất, mét. 0 = mặt nhám ướt: không soi hình, chỉ kéo vệt sáng của lửa và đèn */ far: number;
  /** 0 = bóng đều; lớn hơn = loang thành vũng, 1 là gần nửa sàn ướt */ wet?: number;
  /** mặt có vân sần: tia soi bỏ bớt độ gợn đó, 0..1, không thì ảnh soi vỡ thành mảnh vụn */ calm?: number;
  /** số chặng dò của tia, mặc định 14. Mặt nhoè, tia ngắn mà có gộp khung thì 8 là đủ */ steps?: number;
  /** ngoài trời: tia không gặp gì thì soi trời, 0..1. Trong nhà để trống */ sky?: number;
  /** chỉ mặt thấp hơn độ cao này (mét) mới bóng: dùng khi sàn gộp chung lưới với đồ đạc */ under?: number;
}
/** Làm bóng một vật liệu three chuẩn. Bọc ngoài `onBeforeCompile` sẵn có như `vivid`: gọi SAU khi đã vá xong. Chỉ mặt ngửa lên trời mới bóng. */
export function gloss<M extends THREE.MeshStandardMaterial>(m: M, o: Gloss): M {
  const patch = m.onBeforeCompile, key = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? patch.toString() : m.customProgramCacheKey();
  const f = (v: number) => v.toFixed(4);
  m.onBeforeCompile = (s, r) => {
    patch.call(m, s, r); Object.assign(s.uniforms, PAST);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${o.steps ? `#define MIRROR_STEPS ${o.steps}\n` : ''}${MIRROR_GLSL}
float wetN(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3. - 2. * q); vec4 h = fract(sin(vec4(dot(i, vec2(41.3, 289.1)), dot(i + vec2(1, 0), vec2(41.3, 289.1)), dot(i + vec2(0, 1), vec2(41.3, 289.1)), dot(i + vec2(1), vec2(41.3, 289.1)))) * 43758.5); return mix(mix(h.x, h.y, q.x), mix(h.z, h.w, q.x), q.y); }`)
      .replace('#include <opaque_fragment>', `if (uPastOn > .5) {
  vec3 up = (vec4(0., 1., 0., 0.) * uEyeW).xyz, view = normalize(vViewPosition), nrm = ${o.calm ? `normalize(mix(normal, up, ${f(o.calm)}))` : 'normal'}; float flatK = smoothstep(.8, .97, dot(nrm, up)), k = flatK;
  ${o.under === undefined ? '' : `k *= step((uEyeW * vec4(-vViewPosition, 1.)).y, ${f(o.under)});`}
  ${o.wet ? `vec2 wp = (uEyeW * vec4(-vViewPosition, 1.)).xz; float pud = smoothstep(${f(0.72 - o.wet * 0.36)}, ${f(0.8 - o.wet * 0.36)}, wetN(wp * .42) * .7 + wetN(wp * 1.3) * .3); k *= mix(.22, 1., pud); nrm = normalize(mix(nrm, up, pud * .85)); outgoingLight *= 1. - pud * .22 * flatK;` : ''}
  if (k > .01) {
    float cosV = clamp(dot(nrm, view), 0., 1.); k *= mix(${f(o.amount)}, ${f(o.rim)}, pow(1. - cosV, 4.));
    vec3 ray = reflect(-view, nrm);
    if (uStir > 0.) { float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uStir), b = fract(dot(gl_FragCoord.xy, vec2(.7548776, .5698403)) + uStir * 7.); vec3 s = normalize(cross(ray, up)); ray = normalize(ray + (s * cos(a) + cross(ray, s) * sin(a)) * sqrt(b) * ${f(SCATTER * o.blur)}); }
   ${o.far > 0 ? ` vec4 hit = mirror(-vViewPosition, ray, ${f(o.far)}, ${f(o.blur)});` : ''}
${o.far <= 0 ? '' : o.sky ? `    vec3 air = hit.rgb;
#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
    air = mix(textureLod(envMap, envMapRotation * transformDirectionByInverseViewMatrix(ray, viewMatrix), 1.).rgb * ${f(o.sky)}, hit.rgb, hit.a); hit.a = 1.;
#endif
    outgoingLight = mix(outgoingLight, air, k * hit.a * ${o.wet ? 'pud' : '1.'});` : `    outgoingLight = outgoingLight * (1. - k * hit.a * .3) + hit.rgb * k * hit.a * .75; // cộng sáng là chính: vật tối soi xuống không được khoét đen mặt sàn`}
    outgoingLight += shine(-vViewPosition, ray, dot(ray, up)) * k;
  }
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}|gloss${JSON.stringify(o)}`;
  return m;
}
