// Trời, biển (sóng thoải, bọt quanh bờ, đường trăng), mây và đá ngầm.
import * as THREE from 'three';
import { blob, merge, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { rng } from '@hub/core/math.ts';
import { vivid } from '@hub/core/render/env.ts';
import { MIRROR_GLSL, PAST } from '@hub/core/render/mirror.ts';
import { CLOUD } from '@hub/core/render/shadow.ts';

export const SUN = new THREE.Vector3(-0.66, 0.47, 0.56).normalize();
export const MOON = new THREE.Vector3(0.1, 0.064, -0.993).normalize();
export const MAX_ISLES = 6;
/** số ngọn đèn kéo vệt trên mặt nước */
export const MAX_LAMPS = 12;
/** đảo, năm mỏm đá, một thuyền */
export const MAX_SOLIDS = MAX_ISLES + 6;

export function buildSea() {
  const u = {
    uT: { value: 0 }, uNight: { value: 0 }, uMoon: { value: MOON }, uSun: { value: SUN },
    uIsle: { value: Array.from({ length: MAX_ISLES }, () => new THREE.Vector3(0, 0, -1)) },
    /** vật soi xuống nước (đảo, đá, thuyền): x, z, bán kính, độ cao; bán kính 0 = không có */ uSolid: { value: Array.from({ length: MAX_SOLIDS }, () => new THREE.Vector4()) },
    /** 1 = mức nhẹ: bỏ gợn nhỏ, gương, lấp lánh */ uLow: { value: 0 }, uCloud: { value: CLOUD },
    uLampP: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector3()) }, uLampC: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector3()) },
    ...PAST,
  };
  const c = (day: number, night: number) => `mix(vec3(${new THREE.Color(day).toArray().map((v) => v.toFixed(4))}), vec3(${new THREE.Color(night).toArray().map((v) => v.toFixed(4))}), uNight)`;
  const HORIZON = c(0xffc7a4, 0x3b2d66);

  const NOISE = `// cùng công thức với bóng mây của core (render/shadow.ts) để vệt râm liền từ biển lên đảo
float ch(vec2 p){ p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + 1.), f.x), f.y); }`;
  // Lưới chia đều theo màn hình của camera đứng ở z = 70: hàng nào cũng cao chừng ấy điểm ảnh, không có tam giác dẹt ở chân trời (mép tam giác nào cũng bị tô lặp khi khử răng cưa).
  // Đỉnh xô lệch cho dáng sóng bớt đều
  const rand = rng(7), P: number[] = [], I: number[] = [], NX = 40, NZ = 44;
  for (let j = 0; j <= NZ; j++) {
    const far = 1 / (1 / 22 + (j / NZ) * (1 / 1000 - 1 / 22)), w = far + 25;
    for (let i = 0; i <= NX; i++) P.push((i / NX - 0.5) * 2 * w + (rand() - 0.5) * (w / NX), 0, 70 - far + (rand() - 0.5) * Math.min(1.3, far * 0.01));
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wg.setIndex(I);
  const water = new THREE.Mesh(wg, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `uniform float uT; uniform vec4 uSolid[${MAX_SOLIDS}]; uniform vec3 uLampP[${MAX_LAMPS}], uLampC[${MAX_LAMPS}], uSun; uniform vec4 uCloud; varying vec3 vW; varying vec4 vBlot; varying vec2 vNear;
${NOISE}
void main(){ vec3 p = position;
  p.y = .26 * sin(p.x * .21 + p.z * .13 + uT * 1.1) + .2 * sin(p.z * .34 - p.x * .09 + uT * .8) + .12 * sin(p.x * .55 + p.z * .47 + uT * 1.7) - .1;
  // các mảng loang rộng cả chục mét, tính ở đỉnh lưới là đủ mịn: vạt gió, bóng mây, chỗ nước lấp lánh, cuộn sương
  vec2 q = p.xz, cp = (q - uSun.xz / max(uSun.y, .15) * p.y + uCloud.xy) * uCloud.z;
  vBlot = vec4(cn(q * vec2(.035, .06) + uT * vec2(.05, .02)) * .7 + cn(q * .11 - uT * .06) * .3, cn(cp) * .7 + cn(cp * 2.7 + 5.3) * .3, cn(q * .09 + uT * .05), cn(q * vec2(.045, .09) + uT * vec2(.07, .01)) * .65 + cn(q * .16 - uT * .09) * .35);
  // vùng nước mà ảnh soi của vật, vệt đèn có thể rơi vào (dương = có thể, mét): ngoài vùng đó điểm ảnh khỏi chạy vòng lặp. Tia soi đi tiếp hướng nhìn, sóng bẻ lệch thì nới theo khoảng cách
  vec2 eye = p.xz - cameraPosition.xz; float far = length(eye), rise = max((cameraPosition.y - p.y) / far - .35, .05); eye /= far; vNear = vec2(-1e3);
  for (int i = 0; i < ${MAX_SOLIDS}; i++) { vec4 q = uSolid[i]; if (q.z <= 0.) continue; vec2 e = q.xy - p.xz; float t = dot(e, eye); vNear.x = max(vNear.x, min(min(q.z + 2. + max(t, 0.) * .17 - abs(e.x * eye.y - e.y * eye.x), t + q.z + 2.), q.w / rise + 2. - t + q.z)); }
  for (int i = 0; i < ${MAX_LAMPS}; i++) { if (uLampC[i].r <= 0.) continue; vec2 e = uLampP[i].xz - p.xz; float t = dot(e, eye); vNear.y = max(vNear.y, min(min(4. + max(t, 0.) * .3 - abs(e.x * eye.y - e.y * eye.x), t + 4.), 62. - t)); }
  vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float uT, uNight, uLow; uniform vec3 uMoon, uSun; uniform vec3 uIsle[${MAX_ISLES}]; uniform vec3 uLampP[${MAX_LAMPS}], uLampC[${MAX_LAMPS}]; uniform vec4 uSolid[${MAX_SOLIDS}], uCloud; varying vec3 vW; varying vec4 vBlot; varying vec2 vNear;
#define MIRROR_STEPS 9
${MIRROR_GLSL}
${NOISE}
// độ dốc của một tầng gợn (đạo hàm nhiễu giá trị); gợn bé hơn vài điểm ảnh thì tắt
vec2 ripple(vec2 p, float freq, float px){
  float fade = 1. - smoothstep(.2, .55, px * freq); if (fade <= 0.) return vec2(0.);
  vec2 q = p * freq, i = floor(q), f = fract(q), u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);
  float a = ch(i), b = ch(i + vec2(1, 0)), c = ch(i + vec2(0, 1)), d = ch(i + 1.);
  return du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx) * fade;
}
// vệt sáng mềm: mỗi ô một nét thoi ngắn; ô bé hơn vài điểm ảnh thì tắt để xa không lấp lánh nhiễu
float dash(vec2 p, vec2 fw, float rare, float speed){
  vec2 cell = p; cell.x += floor(cell.y) * .37;
  float h = fract(sin(dot(floor(cell), vec2(12.9, 78.2))) * 43758.5);
  vec2 lf = (fract(cell) - .5) / vec2(.42, .17);
  float shape = 1. - smoothstep(.3, 1. + fw.y * 3., length(lf));
  return shape * step(rare, h) * (.5 + .5 * sin(uT * speed + h * 40.)) * (1. - smoothstep(.12, .4, max(fw.x, fw.y)));
}
void main(){
  vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam / dist;
  // Biển phủ hai phần ba màn hình: lớp nào chỉ hiện ở một vùng (gần bờ, ban đêm, ở xa) thì chỉ tính trong vùng đó. Đạo hàm phải lấy ngoài mọi nhánh
  vec2 p = vW.xz, fp = fwidth(p); float px = max(fp.x, fp.y);
  // pháp tuyến lấy từ đạo hàm công thức sóng (khớp vertex shader) nên mặt nước liền mạch, không lộ tam giác
  vec2 w = p + 1.6 * vec2(sin(p.y * .31 + uT * .3), sin(p.x * .27 - uT * .25)), fq = fwidth(w);
  vec2 g = .26 * cos(p.x * .21 + p.y * .13 + uT * 1.1) * vec2(.21, .13) + .2 * cos(p.y * .34 - p.x * .09 + uT * .8) * vec2(-.09, .34)
    + .09 * cos(w.x * .55 + w.y * .47 + uT * 1.7) * vec2(.55, .47);
  // gợn nhỏ, uốn cong cho khỏi thành ô đều; nhạt dần khi một gợn chỉ còn vài điểm ảnh
  float fine = 1. - smoothstep(.06, .24, px);
  g += fine * (.035 * cos(w.x * .9 + w.y * .55 + uT * 1.5) * vec2(.85, .52) + .028 * cos(w.y * 1.35 - w.x * .6 + uT * 1.9) * vec2(-.4, .92));
  vec2 big = g;
  float calm = 1. - smoothstep(120., 420., dist); bool hi = uLow < .5;
  // vạt gió: chỗ có gió thì mặt nước sẫm và gợn dày, chỗ lặng thì phẳng và sáng
  float wind = hi ? smoothstep(.38, .68, vBlot.x) : 0.;
  if (hi) g += (ripple(w + uT * vec2(.7, .35), .55, px) * .07 + ripple(mat2(.8, -.6, .6, .8) * w - uT * vec2(.5, -.6), 1.25, px) * .045 + ripple(p + uT * vec2(-.4, .8), 2.7, px) * .025) * (.35 + wind);
  vec3 n = normalize(vec3(-g.x * 1.6 * calm, 1., -g.y * 1.6 * calm));
  // d: khoảng cách tới mép bờ gần nhất, tính theo bán kính đảo
  float d = 9.;
  for (int i = 0; i < ${MAX_ISLES}; i++) { vec3 q = uIsle[i]; if (q.z > 0.) d = min(d, length(p - q.xy) / q.z - 1.); }
  // nước nông trong: đáy cát và đá ngầm lượn theo sóng khúc xạ
  float bed = d < .5 ? d + (cn(p * .45 + g * 3.) - .5) * .16 : d, aa = min(fwidth(d), .03) + 1e-4;
  vec3 col = mix(${c(0x7cf0d2, 0x1f6480)}, ${c(0x23c2bc, 0x164066)}, smoothstep(.02, .42, bed));
  col = mix(col, ${c(0x12718c, 0x0f1d44)}, smoothstep(.25, 1.9, d));
  if (hi && bed < .3) col = mix(col, col * vec3(.5, .66, .72), smoothstep(.46, .66, cn(p * .8 + g * 4.)) * smoothstep(.3, .1, bed) * .85);
  // chân đảo in bóng xuống nước, lệch về phía khuất nắng
  if (d < .7) {
    float foot = 9.;
    for (int i = 0; i < ${MAX_ISLES}; i++) { vec3 q = uIsle[i]; if (q.z > 0.) foot = min(foot, length(p + uSun.xz * q.z * .26 + g * 5. - q.xy) / q.z - 1.); }
    col *= 1. - .3 * (1. - smoothstep(-.03, .16, foot));
  }
  col *= .74 + .5 * max(dot(n, uSun), 0.);
  col *= 1. - .12 * wind * (1. - smoothstep(55., 130., dist));
  // ngọn sóng sáng hơn chân sóng một chút: khối tròn kiểu đồ chơi
  col *= 1. + (vW.y + .1) * .16 * calm;
  float fres = pow(1. - max(dot(n, V), 0.), 4.);
  col = mix(col, ${c(0xf7a9a0, 0x35306e)}, fres * .55);
  // đảo, thuyền, đá soi xuống nước: tia dựng theo pháp tuyến nên sóng xé ảnh thành vệt dọc
  vec3 nr = normalize(vec3(-big.x * .55, 1., -big.y * .55)), sky = reflect(-V, nr); float t0 = 1e3, t1 = 0.;
  if (hi && vNear.x > 0.) {
    // phần lớn mặt biển chỉ soi trời: tia chỉ dò trong đoạn nó đi qua trụ bao của các vật (đo theo mặt nước), ngoài đoạn đó không có gì để trúng
    float run = max(length(sky.xz), 1e-3); vec2 rd = sky.xz / run;
    for (int i = 0; i < ${MAX_SOLIDS}; i++) {
      vec4 q = uSolid[i]; vec2 e = q.xy - p; float t = dot(e, rd), in2 = q.z * q.z - dot(e, e) + t * t; if (in2 <= 0.) continue;
      in2 = sqrt(in2); float from = max(t - in2, 0.), to = min(t + in2, q.w * run / max(sky.y, 1e-3));
      if (to > from) { t0 = min(t0, from); t1 = max(t1, to); }
    }
  }
  if (t1 > 0.) {
    // nhấc gốc tia khỏi mặt nước để nó không đụng ngọn sóng bên cạnh (lấm tấm)
    vec3 from = (viewMatrix * vec4(vW.x, max(vW.y, 0.) + .45, vW.z, 1.)).xyz;
    // tia dốc hơn hướng soi thật một chút: ảnh bị kéo dài xuống như soi trên nước gợn
    vec3 ray = reflect(-V, normalize(nr - vec3(V.x, 0., V.z) * .05)); float far = 1. / max(length(ray.xz), 1e-3);
    vec4 hit = mirror(from, mat3(viewMatrix) * ray, t0 * far, t1 * far, 48., .75);
    col = mix(col, hit.rgb * vec3(.88, .97, 1.), hit.a * min(.66 + fres, .85));
  }
  // bóng mây
  if (uCloud.w > 0.) col *= 1. - uCloud.w * smoothstep(.47, .58, vBlot.y) * vec3(1., .86, .72) * (1. - .7 * smoothstep(80., 170., dist));
  // bọt: viền sát bờ cộng một vành loang ra rồi tan; mép khử răng cưa theo điểm ảnh
  float foam = 0., day = 1. - uNight;
  if (d < .5) {
    float wob = .025 * sin(p.x * 1.7 + uT * 1.3) + .025 * sin(p.y * 2.1 - uT), ring = fract(uT * .16), rw = .014 * (1. - ring);
    foam = 1. - smoothstep(.035 - aa, .035 + aa, abs(d + wob - .015));
    // bọt ren: lớp mỏng rách lỗ chỗ ngoài viền đặc
    if (hi) foam += smoothstep(.5, .72, cn(p * 1.6 + uT * vec2(.3, -.2))) * (1. - smoothstep(.04, .15, abs(d + wob - .06))) * .55;
    foam += (1. - smoothstep(rw - aa, rw + aa, abs(d + wob * 1.6 - .06 - ring * .26))) * (1. - ring);
  }
  // nắng chiều: vài nét sáng thưa trên lưng sóng
  if (day > 0.) col += vec3(1., .82, .68) * dash(w * vec2(.3, .95), fq * vec2(.3, .95), .8, 1.3) * smoothstep(-.05, .25, vW.y) * .2 * day;
  col = mix(col, ${c(0xfff6ea, 0x8ea6d8)}, clamp(foam, 0., 1.) * .9);
  // vệt nắng vỡ thành đốm mềm phía mặt trời (bên trái, chừa dải xa dưới tiêu đề)
  float glint = smoothstep(10., -35., p.x) * (1. - smoothstep(72., 100., dist)) * day;
  if (hi && glint > 0.) col += vec3(1., .86, .62) * (dash(w * vec2(.75, 1.9), fq * vec2(.75, 1.9), .62, 2.2) + dash(w * vec2(.4, 1.1) + 7.3, fq * vec2(.4, 1.1), .72, 1.6)) * smoothstep(.35, .75, vBlot.z) * glint * .75;
  // đường trăng: những vệt ngang lấp lánh, hẹp dần về phía trăng
  vec3 r = reflect(-V, n);
  float lane = uNight > 0. ? pow(max(dot(normalize(-toCam.xz), normalize(uMoon.xz)), 0.), 320.) : 0.;
  if (lane > .0004) {
    // ô nhỏ cho gần, ô to cho xa: đường trăng kéo tới chân trời mà không lấp lánh nhiễu
    float moonlit = dash(p * vec2(.32, 1.1), fp * vec2(.32, 1.1), .55, 2.5) * 1.3 + dash(p * vec2(.11, .34), fp * vec2(.11, .34), .5, 1.6) * smoothstep(60., 110., dist) * .7;
    col += vec3(.7, .8, 1.) * (moonlit * lane + lane * .06) * uNight;
  }
  col += vec3(1., .8, .55) * pow(max(dot(r, uSun), 0.), 40.) * .5 * day;
  // lửa, hải đăng, cửa sổ kéo vệt dài: hẹp theo ngang, rộng theo góc ngẩng nên gợn sóng bẻ thành từng khúc
  vec3 rl = reflect(-V, normalize(vec3(n.x * .7, 1., n.z * .7))); float flatR = max(length(rl.xz), 1e-3);
  if (hi && vNear.y > 0.) for (int i = 0; i < ${MAX_LAMPS}; i++) {
    vec3 lc = uLampC[i]; if (lc.r <= 0.) continue;
    vec3 to = uLampP[i] - vW; float side = (rl.x * to.z - rl.z * to.x) / flatR;
    if (abs(side) > 2.7 || dot(rl.xz, to.xz) <= 0.) continue;
    float h = max(length(to.xz), .1), el = rl.y / flatR - to.y / h;
    col += lc * exp(-side * side * .8 - el * el * 9.) * (1. - smoothstep(30., 60., h)) * (.65 + .35 * sin(vW.z * 2.3 - uT * 2.6 + float(i))) * min(vNear.y * .5, 1.);
  }
  // sương mỏng là là quanh đảo về đêm, và một dải ở chân trời
  float haze = uNight * .2 * smoothstep(.12, .5, d) * (1. - smoothstep(70., 110., dist)) + .14 * smoothstep(85., 150., dist) * (1. - smoothstep(200., 330., dist));
  if (hi && haze > 0.) col = mix(col, ${c(0xffd9c8, 0x6c6aae)}, haze * smoothstep(.42, .82, vBlot.w));
  col = mix(col, ${HORIZON}, smoothstep(mix(190., 80., uNight), mix(640., 300., uNight), dist));
  gl_FragColor = vec4(col, 1.);
}`,
  }));
  water.frustumCulled = false;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.)).xyww; }',
    fragmentShader: `uniform float uNight, uT; uniform vec3 uMoon; varying vec3 vD;
void main(){
  vec3 d = normalize(vD); float y = max(d.y, 0.);
  vec3 col = mix(${HORIZON}, ${c(0xd79ac0, 0x362a66)}, smoothstep(0., .035, y));
  col = mix(col, ${c(0x7f8fd6, 0x241d50)}, smoothstep(.03, .1, y));
  col = mix(col, ${c(0x4a7fd0, 0x151238)}, smoothstep(.09, .4, y));
  vec3 g = floor(d * 170.), f = fract(d * 170.) - .5; float h = fract(sin(dot(g, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  col += step(.982, h) * smoothstep(.24, .06, length(f)) * (.7 + .3 * sin(uT * (1. + h * 3.) + h * 90.)) * uNight * smoothstep(.015, .08, y);
  float m = max(dot(d, uMoon), 0.);
  // quầng trăng tắt hẳn ở một góc cố định, không kéo đuôi mờ tới mép nào
  float halo = max(1. - acos(min(m, 1.)) / .12, 0.);
  col += vec3(.45, .55, .9) * halo * halo * halo * .4 * uNight;
  float wide = max(1. - acos(min(m, 1.)) / .24, 0.);
  col += vec3(.14, .18, .38) * wide * wide * smoothstep(0., .07, d.y) * uNight;
  float disc = smoothstep(.99974, .99978, m) * (1. - .2 * smoothstep(.3, .7, sin(d.x * 420.) * sin(d.y * 390.)));
  col = mix(col, vec3(.86, .9, 1.02), disc * uNight);
  gl_FragColor = vec4(col, 1.);
}`,
  }));
  sky.frustumCulled = false; sky.renderOrder = 100; // sau cùng trong lượt vẽ vật đặc, nằm ở mặt cắt xa: chỉ tô chỗ còn trống

  // mây khối đáy phẳng, trôi chậm sát chân trời
  const puffs: THREE.BufferGeometry[] = [];
  for (const [dx, dy, r, dz] of [[0, 0.45, 1, 0], [-1.05, 0.08, 0.72, 0.2], [1.05, 0.12, 0.8, 0.1], [-1.85, -0.12, 0.44, 0], [1.9, -0.08, 0.5, 0], [0.45, 0.95, 0.66, -0.1], [-0.55, 0.78, 0.6, 0.25], [0.6, 0.05, 0.62, 0.7], [-0.45, 0, 0.55, 0.75]]) {
    const g = blob(r, 2, 0xffffff, rand, 0.05, 0).translate(dx, dy * 0.85, dz + (rand() - 0.5) * 0.3), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) if (p.getY(v) < -0.14) p.setY(v, -0.14 + (p.getY(v) + 0.14) * 0.1);
    puffs.push(smoothByAngle(g)); // làm mượt từng cụm: các cụm xuyên nhau, gộp rồi mới làm thì hàn dính
  }
  const cg = merge(puffs);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec3 vN; varying float vY; void main(){ vN = normalize(mat3(instanceMatrix) * normal); vY = position.y; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uNight; varying vec3 vN; varying float vY; void main(){ float k = dot(normalize(vN), vec3(-.62, .62, .48));
  vec3 col = mix(${c(0x9d86c8, 0x231f4c)}, ${c(0xf2b4bc, 0x3a3570)}, smoothstep(-.35, .3, k));
  col = mix(col, ${c(0xfff0d8, 0x6a64a6)}, smoothstep(.35, .8, k));
  gl_FragColor = vec4(mix(${c(0xe7a8b8, 0x332c62)}, col, smoothstep(-.2, .35, vY)), 1.); }`,
  });
  // [x, cao, z, cỡ]
  const AT = [[-290, 52, -620, 18], [-120, 44, -650, 11], [40, 68, -640, 17], [215, 50, -560, 24], [370, 68, -640, 15], [-420, 80, -640, 13], [130, 45, -470, 9], [-500, 42, -520, 13], [480, 46, -520, 16]];
  const clouds = new THREE.InstancedMesh(cg, cloudMat, AT.length), dummy = new THREE.Object3D();
  clouds.frustumCulled = false;
  const drift = (t: number) => {
    for (let i = 0; i < AT.length; i++) {
      const [x, y, z, s] = AT[i];
      dummy.position.set(((x + t * 1.6 + 560) % 1120) - 560, y, z); dummy.scale.setScalar(s); dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
  };

  /** mỏm đá rải ở chỗ biển trống, đặt theo toạ độ thế giới do cảnh tính */
  const rockGeo = merge([[0, 0, 0, 1], [1.3, -0.25, 0.5, 0.6], [-1, -0.35, 0.9, 0.45]].map(([x, y, z, r]) => place(smoothByAngle(blob(r, 1, 0xb08f8a, rand, 0.18, 0.08), 45), x, y, z)));
  const rocks = new THREE.InstancedMesh(rockGeo, vivid(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })), 5);
  rocks.frustumCulled = false;

  return { u, water, sky, clouds, rocks, drift };
}
