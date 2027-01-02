// Mặt nước (một mesh) + thành kính của sa bàn. Độ sâu nướng sẵn vào texture, không cần lượt vẽ phụ.
// Mặt nước chỉ lo phản chiếu, lấp lánh, bọt; màu nước sâu nông là của vật chìm (undersea.ts). Sa bàn và chuyển đảo vẫn là lớp màu cũ.
import * as THREE from 'three';
import { DIORAMA_R, ISLE, SEA_STATE, WAVES, heightAt, setSea, type IsleId } from '../sim/island.ts';
import { SKY, SKY_GLSL } from './skylight.ts';
import { SEA, SWASH_GLSL } from './undersea.ts';
import { ATMOS } from './atmos.ts';
import { MIRROR_GLSL, PAST } from '@hub/core/render/mirror.ts';

const EXT = 56, TEX = 256, MAXP = 20;
function bakeDepth(d: Uint16Array): void {
  for (let j = 0; j < TEX; j++) for (let i = 0; i < TEX; i++) {
    const x = ((i + 0.5) / TEX) * 2 * EXT - EXT, z = ((j + 0.5) / TEX) * 2 * EXT - EXT;
    d[j * TEX + i] = THREE.DataUtils.toHalfFloat(-heightAt(x, z));
  }
}

const f = (n: number) => n.toFixed(6);
/** độ hấp thụ R, G, B mỗi mét (đỏ mất trước) và độ đục theo đảo: băng trong, xanh lạnh; lửa hơi đục */
const CLARITY: Record<IsleId, [number, number, number, number]> = { bay: [0.35, 0.07, 0.05, 0.16], frost: [0.42, 0.07, 0.035, 0.12], ember: [0.45, 0.14, 0.12, 0.24], ruins: [0.38, 0.08, 0.08, 0.18] };
/** biểu thức độ cao sóng (chưa giảm theo độ sâu); xuất ra để test so với waveY bên JS */
export const WAVE_EXPR = `uAmp * (${WAVES.map((w) => `${f(w.a)} * crest(p.x * ${f(w.ax)} + p.y * ${f(w.az)} + uT * ${f(w.s)})`).join(' + ')})`;
export const WATER_COMMON = `
uniform float uT, uClip, uK, uSwap, uAmp; uniform sampler2D uDepth;
float crest(float q){ return sin(q) - .2 * cos(2. * q); }
float depthRaw(vec2 p){ vec2 uv = p / ${f(EXT * 2)} + .5; if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return 11.; return texture2D(uDepth, uv).r; }
float depthAt(vec2 p){ return mix(depthRaw(p), 11., uSwap); }
float waveY(vec2 p){ return ${WAVE_EXPR} * smoothstep(0., 1.3, depthAt(p)); }`;

export function buildWater() {
  const SEG = 112, rr: number[] = [0.05, 2.5, 4.8]; // tâm biển: lộ ra khi đảo chìm
  for (let r = 7; r < 40; r += 0.82) rr.push(r);
  for (let r = 40; r < DIORAMA_R - 1; r += 1.5) rr.push(r);
  rr.push(DIORAMA_R);
  for (let r = DIORAMA_R * 1.12; r < 460; r *= 1.2) rr.push(r);
  rr.push(520);
  const P: number[] = [], I: number[] = [];
  for (let i = 0; i < rr.length; i++) for (let j = 0; j < SEG; j++) {
    const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5, q = h - Math.floor(h) - 0.5, edge = rr[i] === DIORAMA_R;
    const a = ((j + (i % 2) * 0.5 + q * 0.4) / SEG) * Math.PI * 2, r = rr[i] + (edge ? 0 : q * 0.3);
    P.push(Math.cos(a) * r, 0, Math.sin(a) * r);
  }
  for (let i = 0; i < rr.length - 1; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + ((j + 1) % SEG), c = a + SEG, d = b + SEG;
    I.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);

  const pv = Array.from({ length: MAXP }, () => new THREE.Vector2(999, 999));
  const lin = (h: number) => ({ value: new THREE.Color(h) });
  const depth = new Uint16Array(TEX * TEX);
  const tex = new THREE.DataTexture(depth, TEX, TEX, THREE.RedFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  const uniforms = {
    ...SKY, ...PAST, seDeep: SEA.seDeep, seShal: SEA.seShal, seRun: SEA.seRun, uAmp: { value: 1 },
    uT: { value: 0 }, uClip: { value: 600 }, uK: { value: 0 }, uSwap: { value: 0 }, uDepth: { value: tex },
    uSun: { value: ATMOS.light }, uHorizon: { value: ATMOS.fogColor }, uLight: { value: ATMOS.water },
    uFogR: { value: new THREE.Vector2(55, 330) }, uWind: { value: 0.2 }, uMist: { value: 0 }, uLow: { value: 0 },
    uPosts: { value: pv }, uBox: { value: new THREE.Vector4() },
    c0: lin(0x7df5d4), c1: lin(0x22c4bc), c2: lin(0x1b8f98), c3: lin(0x0f6f80), uFoam: lin(0xfff6ea),
  };
  const sea = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: `${WATER_COMMON}
${SWASH_GLSL}
uniform float seRun;
varying vec3 vW;
void main(){
  vec3 p = position; float r = length(p.xz); if (r > uClip) p.xz *= uClip / r;
  p.y = waveY(p.xz);
  // sát mép, mực nước dâng rút theo nhịp sóng vỗ: nước leo lên bãi rồi rút đi
  p.y += seRun * (.5 + .5 * sin(swashPhase(p.xz, uT))) * (1. - smoothstep(0., .45, depthAt(p.xz))) * (1. - uK);
  vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: `${WATER_COMMON}
${SKY_GLSL}
${SWASH_GLSL}
${MIRROR_GLSL}
uniform vec3 seDeep, seShal; uniform float seRun;
uniform vec3 uSun, uHorizon, c0, c1, c2, c3, uFoam, uLight; uniform float uWind, uMist, uLow; uniform vec2 uFogR; uniform vec4 uBox; uniform vec2 uPosts[${MAXP}];
varying vec3 vW;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y); }
// độ dốc của nhiễu trơn
vec2 ripple(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.), v = 30.*f*f*(f*(f-2.)+1.); float a = hash(i), b = hash(i+vec2(1,0)), c = hash(i+vec2(0,1)), d = hash(i+1.); return v * (vec2(b-a, c-a) + (a-b-c+d) * u.yx); }
// độ dốc của một lớp sóng a * sin(p·k + pha); sóng ngắn hơn vài điểm ảnh thì tắt dần để xa không nhiễu
vec2 slope(vec2 p, vec2 k, float a, float ph, float px){ float fade = clamp(1.47 - px * (abs(k.x) + abs(k.y)) * .55, 0., 1.), q = dot(p, k) + ph; return fade > 0. ? k * a * (cos(q) + .4 * sin(2. * q)) * fade : vec2(0.); }
// Cox-Munk: độ dốc mặt sóng phân bố gần chuẩn quanh mặt trung bình, phương sai s2 theo gió. Trả lượng nắng/trăng dội về mắt.
float coxMunk(vec3 L, vec3 V, vec2 g, float s2){
  vec3 h = normalize(L + V);
  vec2 need = -h.xz / max(h.y, .05) - g;
  float P = exp(-dot(need, need) / s2) / (3.14159 * s2), F = .02 + .98 * pow(1. - max(dot(V, h), 0.), 5.), c = h.y * h.y;
  float v = F * P / (4. * max(V.y, .05) * c * c);
  return 1. - exp(-v * 1.1);
}
// nét nắng mềm: mỗi ô một nét thoi, lúc tỏ lúc tắt; ô bé hơn vài điểm ảnh thì tắt
float dash(vec2 p, vec2 fw, float rare){
  vec2 cell = vec2(p.x + floor(p.y) * .37, p.y), id = floor(cell);
  float h = hash(id);
  float shape = 1. - smoothstep(.35, 1. + min(fw.y * 2., .22), length((fract(cell) - .5) / vec2(.4, .2)));
  return shape * step(rare, h) * max(0., sin(uT * (1.5 + h * 2.5) + h * 40.)) * (1. - smoothstep(.25, .7, max(fw.x, fw.y)));
}
void main(){
  vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam / dist;
  vec2 p = vW.xz, fp = fwidth(p); float px = max(fp.x, fp.y), d = depthAt(p), shore = smoothstep(0., 1.3, d);
  float far = smoothstep(60., 220., dist) * (1. - uK);
  // pháp tuyến lấy từ đạo hàm công thức sóng nên không lộ tam giác của lưới; sát bờ sóng hạ theo độ sâu như waveY
  vec2 g = (${WAVES.map((w) => `slope(p, vec2(${f(w.ax)}, ${f(w.az)}), ${f(w.a)}, uT * ${f(w.s)}, px)`).join(' + ')}) * uAmp;
  // gợn nhỏ uốn cong cho khỏi thành sọc đều, gió to thì rõ hơn
  vec2 w = p + 1.4 * sin(p.yx * vec2(.37, .31) + uT * vec2(.3, -.25));
  if (uLow < .5) g += (slope(w, vec2(.93, .61), .022, uT * 1.6, px) + slope(w, vec2(-.74, 1.27), .015, uT * 2.1, px)) * (.4 + uWind * 1.6);
  // gợn lăn tăn theo gió: ba cỡ nhiễu kéo dài theo ngọn sóng. Sóng sin thì giao nhau thành ô lưới như vân tay.
  // rõ dần từ 12 m trở ra: gần hơn nước phải phẳng thì mới thấy bóng cá
  float gust = 0.;
  if (uLow < .5) {
    vec2 gp = p * vec2(.055, .09) - uT * vec2(.07, .045);
    gust = smoothstep(.32, .68, noise(gp) * .7 + noise(gp * 2.7 + 9.) * .3); // vạt có gió xen vạt phẳng
    const mat2 W = mat2(.83, -.56, .56, .83), T = mat2(.92, .39, -.39, .92); // trục gió, góc lệch giữa các cỡ
    const vec2 s1 = vec2(1.5, .5), s2 = vec2(3.4, 1.3), s3 = vec2(7.1, 3.1);
    vec3 fit = clamp(1.3 - px * vec3(s1.x, s2.x, s3.x) * 2., 0., 1.); // còn vài điểm ảnh thì tắt
    vec2 q = W * p; q += .35 * sin(q.yx * .9 + uT * .4);
    vec2 h = ripple(q * s1 - vec2(uT * .8, 0.)) * s1 * .022 * fit.x + (ripple(T * q * s2 - uT * vec2(1.4, .2)) * s2 * .01 * fit.y) * T + T * (ripple(q * T * s3 - uT * vec2(2.2, -.3)) * s3 * .004 * fit.z);
    g += h * W * mix(.45, 3.2, smoothstep(12., 34., dist)) * (.15 + gust) * smoothstep(0., 2.5, d);
  }
  g *= shore * (1. - far);
  vec3 n = normalize(vec3(-g.x * 1.8, 1., -g.y * 1.8));
  float lit = dot(n, uSun), r = length(p);

  // phản chiếu Fresnel (Schlick, F0 = 0,02) lấy đúng màu trời phía phản xạ
  vec3 R = reflect(-V, n); R.y = abs(R.y);
  // xa quá thì gợn bé hơn điểm ảnh: vạt có gió soi phần trời cao hơn nên sẫm hơn vạt phẳng.
  // chỉ lệch màu trời: lệch cả tia soi thì đĩa trăng bị kéo thành mảng trắng
  vec3 sky = skyLight(normalize(R + vec3(0., gust * .11 * smoothstep(12., 45., dist) * (1. - uK) * shore, 0.)));
  // cảnh thật soi xuống nước: đảo, thuyền, cầu, hải đăng. Sóng làm nhoè dọc nên tia lệch theo pháp tuyến
  // vật soi theo sóng lớn là chính: theo trọn gợn lăn tăn thì ảnh bị xé vụn thành từng vòng
  if (uK < .5) { vec3 Rm = reflect(-V, normalize(vec3(n.xz * .45, 1.).xzy)); Rm.y = abs(Rm.y); vec4 hit = mirror((viewMatrix * vec4(vW, 1.)).xyz, (viewMatrix * vec4(Rm, 0.)).xyz, 70., .35); sky = mix(sky, hit.rgb, hit.a); }
  float F = .02 + .98 * pow(1. - max(dot(n, V), .04), 5.);
  // xa thì nước đặc hẳn: phần không phản chiếu là màu nước sâu
  float a = max(F, smoothstep(45., 150., dist));
  vec3 col = sky * F + seDeep * (a - F); // đã nhân alpha

  // ngọn sóng ngược nắng thấp: ánh sáng xuyên qua lớp nước mỏng thành xanh ngọc
  vec2 toSun = normalize(skSun.xz + 1e-5);
  float thin = smoothstep(.04, .2 * uAmp, vW.y) * pow(max(dot(-V.xz, toSun), 0.), 3.) * (1. - smoothstep(.2, .7, skSun.y)) * smoothstep(-.02, .08, skSun.y) * skClear;
  col += seShal * thin * .5 * (1. - a);

  // vệt nắng, vệt trăng (Cox-Munk, U = tốc độ gió m/s); nét lấp lánh mềm nằm trong vùng đó
  float U = 1.5 + uWind * 12., s2 = .003 + .00512 * U;
  float sunUp = smoothstep(-.02, .05, skSun.y) * skClear * (1. - skNight), moonUp = smoothstep(-.02, .05, skMoon.y) * skClear * skNight * skLit;
  vec3 spec = vec3(0.);
  // về xa: mép vệt lượn theo các dải sóng lớn và nở rộng, rồi tan vào sương chân trời thay vì cụt ngang
  float horizon = smoothstep(30., 120., dist) * (1. - uK);
  vec2 gs = g + (vec2(noise(p * vec2(.05, .11) + uT * .06), noise(p * vec2(.11, .05) - uT * .05)) - .5) * .16 * horizon;
  s2 *= 1. + horizon;
  if (sunUp > 0.) spec += skSunC * coxMunk(skSun, V, gs, s2) * sunUp;
  if (moonUp > 0.) spec += vec3(.6, .72, 1.) * coxMunk(skMoon, V, gs, s2) * moonUp * .7;
  spec *= 1. - .92 * smoothstep(45., 230., dist) * (1. - uK);
  float amount = max(spec.r, max(spec.g, spec.b)) * (1. - uK);
  if (amount > .01) {
    float dist0 = smoothstep(14., 34., dist), tw = 0.;
    vec2 sp = w, sf = fp * vec2(1.);
    if (uLow > .5) dist0 = 1.; // mức low: chỉ một lớp nét (lớp thưa)
    if (dist0 < 1.) tw += dash(sp * vec2(1.6, 2.2), sf * vec2(1.6, 2.2), .6) * (1. - dist0);
    if (dist0 > 0.) tw += dash(sp * vec2(.65, .9), sf * vec2(.65, .9), .6) * dist0;
    col += spec * (.28 + 2.4 * tw * smoothstep(3., 8., dist)) * min(1., d * 1.5) * (1. - uK);
  }

  // bọt: viền sát bờ + 2 dải tiến vào
  // nhiễu bọt chỉ dùng sát bờ và quanh cọc: nước sâu khỏi tính, bù lại phần pháp tuyến theo điểm ảnh
  bool posts = vW.x > uBox.x && vW.x < uBox.z && vW.z > uBox.y && vW.z < uBox.w, surf = d < 1. || posts;
  float wob = surf ? noise(vW.xz * .9 + uT * .25) - .5 : 0., br = surf ? noise(vW.xz * 1.7 - uT * .15) : 0.;
  float e = d + wob * .09;
  // mép sóng vỗ: bọt ở chỗ lớp nước chỉ còn mỏng vài phân; các dải sóng song song bờ chạy vào
  float run = .5 + .5 * sin(swashPhase(p, uT)), thick = d + seRun * run;
  float foam = (1. - smoothstep(.015, .05 + .03 * br, thick)) * (1. - uK) + (1. - smoothstep(.045, .07, e)) * uK;
  float band = fract(e * 2.6 + uT * .17);
  foam = max(foam, smoothstep(.0, .06, band) * (1. - smoothstep(.1, .2 + uWind * .14, band)) * smoothstep(.3, .42, br + uWind * .14) * (1. - smoothstep(.35, .9, e)) * .8);
  // gió to: bạc đầu ngoài khơi (độ phủ tăng theo U^3,4, Monahan) và vệt bọt kéo theo chiều gió
  float cap = smoothstep(.45, 1., uWind), capF = 0.;
  if (cap > 0. && uLow < .5) {
    vec2 q = vec2(dot(p, vec2(.83, .56)), dot(p, vec2(-.56, .83))); // trục theo hướng sóng lớn
    // cụm bọt bám ngọn sóng: hai lớp nhiễu xoay chéo nhau cho mép tan dần, lớp thưa trôi chậm làm cụm nổi lên rồi tan
    float ridge = smoothstep(.0, .2, vW.y / uAmp);
    float puff = noise(q * vec2(1.1, .55) - vec2(uT * 1.3, 0.)) * .65 + noise(mat2(1.9, 1.4, -1.4, 1.9) * p - uT * .8) * .35;
    float top = smoothstep(.45, .74, puff) * smoothstep(.34, .62, noise(p * .17 - uT * .22)) * (.35 + .65 * ridge);
    float streak = smoothstep(.6, .95, noise(q * vec2(.18, 1.5) - vec2(uT * .45, 0.))) * .12;
    capF = min(top * 1.15 + streak, .92) * cap * step(1.5, d) * smoothstep(6., 16., dist) * (1. - smoothstep(40., 90., dist));
  }
  // vòng bọt quanh cọc cầu; mép rộng cỡ một điểm ảnh, không thì gãy bậc khi mặt nước trôi
  float pw = clamp(px * .5, .004, .06);
  if (posts) {
    for (int i = 0; i < ${MAXP}; i++) {
      float pd = length(vW.xz - uPosts[i]) + wob * .12;
      float ring = 1. - smoothstep(.27 - pw, .27 + pw, pd) + (1. - smoothstep(.025, .025 + pw * 2., abs(pd - .42 - .06 * sin(uT * 1.6 + float(i))))) * smoothstep(.42, .48, br);
      foam = max(foam, min(ring, 1.) * .9 * (1. - step(.3, uSwap)));
    }
  }
  foam *= 1. - smoothstep(40., 90., dist) * (1. - uK);
  vec3 foamC = uFoam * uLight * (.85 + .25 * max(lit, 0.));
  // lân quang: đêm tối trời, chỗ nước động ánh xanh lam (sinh vật phù du); có trăng thì chìm đi
  foamC += vec3(.05, .55, .9) * skNight * (1. - .75 * moonUp);
  col = col * (1. - foam) + foamC * foam; a = mix(a, 1., foam * .93);
  // bạc đầu: trắng ngà ăn theo ánh sáng bão (màu chân trời), không dùng màu bọt nắng ấm
  capF *= 1. - uK;
  col = mix(col, mix(foamC, uHorizon * 1.6, .7), capF); a = mix(a, 1., capF);

  // sa bàn và chuyển đảo: lớp màu nước theo độ sâu như cũ (vật chìm không tự nhuộm lúc này)
  float old = max(uK, uSwap);
  if (old > 0.) {
    vec3 c = mix(c0, c1, smoothstep(.2, 1.8, d)); c = mix(c, c2, smoothstep(1.5, 5., d)); c = mix(c, c3, smoothstep(4., 14., d));
    c *= (.76 + .46 * max(lit, 0.)) * uLight;
    float oa = max(mix(.5, .9, smoothstep(0., 2.6, d)), smoothstep(43., 50.5, r));
    oa = mix(oa, max(oa, .93), uK * smoothstep(2., 9., d));
    c = mix(c, foamC, foam); oa = max(oa, foam * .93);
    col = mix(col, c * oa, old); a = mix(a, oa, old);
  }
  float fog = smoothstep(uFogR.x, uFogR.y, dist) * (1. - uK) * (1. - uK) * (1. - uK);
  col = mix(col, uHorizon, fog); a = mix(a, 1., fog);
  // sa bàn ngày mù: những dải sương trôi trên mặt biển
  float mist = smoothstep(.45, .8, noise(vW.xz * .055 + vec2(uT * .08, 0.))) * uMist * uK;
  col = mix(col, uHorizon * max(a, mist * .5), mist * .42); a = max(a, mist * .5);
  gl_FragColor = vec4(col, a);
}`,
  }));
  sea.frustumCulled = false; sea.renderOrder = 1;

  // thành kính: trụ tròn, mép trên theo sóng
  const WS = SEG * 2, WP: number[] = [], WI: number[] = [];
  for (let j = 0; j <= WS; j++) { const a = (j / WS) * Math.PI * 2; WP.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a)); }
  for (let j = 0; j < WS; j++) { const a = j * 2; WI.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(WP, 3)); wg.setIndex(WI);
  const wall = new THREE.Mesh(wg, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `${WATER_COMMON}
varying vec3 vW; varying float vTop;
void main(){
  vec2 xz = position.xz * min(uClip, 600.) * .9995;
  float top = waveY(xz);
  vec3 p = vec3(xz.x, position.y > .5 ? top : -7.05, xz.y);
  vW = p; vTop = top; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: `uniform float uT, uK; uniform vec3 uSun, c1, c2, c3, uFoam, uLight;
varying vec3 vW; varying float vTop;
void main(){
  float d = vTop - vW.y; vec3 n = normalize(vec3(vW.x, 0., vW.z));
  vec3 col = mix(c1, c2, smoothstep(0., 3.5, d)); col = mix(col, c3, smoothstep(3.5, 10., d));
  col *= (.85 + .3 * max(dot(n, uSun), 0.)) * uLight;
  float ang = atan(vW.z, vW.x);
  float ray = smoothstep(.55, 1., sin(ang * 46. + d * .35 + sin(ang * 17. + uT * .4) * 2.)) * (1. - smoothstep(0., 8., d));
  col += c1 * ray * .28;
  float rim = 1. - smoothstep(.16, .24, d), line = step(abs(d - .7 - .12 * sin(ang * 60. + uT)), .06);
  col = mix(col, uFoam * uLight * 1.05, max(rim, line * .55));
  float a = mix(.52, .9, smoothstep(0., 10., d)); a = max(a, rim);
  gl_FragColor = vec4(col, a * smoothstep(0., .25, uK));
}`,
  }));
  wall.frustumCulled = false; wall.renderOrder = 2; wall.visible = false;

  const deep = new THREE.Color(), shallow = new THREE.Color(), tmp = new THREE.Color();
  let clear: number[] = [...CLARITY.bay];
  return {
    sea, wall, uniforms,
    /** đảo mới: nướng lại độ sâu, màu nước, cọc cầu */
    rebuild(colors: readonly number[], posts: [number, number][]) {
      bakeDepth(depth); tex.needsUpdate = true;
      const [r, g, b, turb] = CLARITY[ISLE];
      SEA.seAbs.value.set(r, g, b); SEA.seTurb.value = turb; clear = [r, g, b, turb];
      deep.set(colors[2]).lerp(tmp.set(colors[3]), 0.5); shallow.set(colors[1]);
      [uniforms.c0, uniforms.c1, uniforms.c2, uniforms.c3].forEach((u, i) => u.value.set(colors[i]));
      const box = uniforms.uBox.value.set(999, 999, -999, -999);
      pv.forEach((v, i) => {
        const p = posts[i];
        if (!p) { v.set(999, 999); return; }
        v.set(p[0], p[1]);
        box.set(Math.min(box.x, p[0] - 1), Math.min(box.y, p[1] - 1), Math.max(box.z, p[0] + 1), Math.max(box.w, p[1] + 1));
      });
    },
    update(t: number) {
      uniforms.uT.value = t % 3600;
      setSea(ATMOS.wind); uniforms.uAmp.value = SEA_STATE.amp;
      SEA.seT.value = t % 3600; SEA.seK.value = 1 - Math.max(uniforms.uK.value, uniforms.uSwap.value);
      SEA.seDeep.value.copy(deep).multiply(ATMOS.water); SEA.seShal.value.copy(shallow).multiply(ATMOS.water);
      // mưa bão khuấy bùn: đục hơn
      const murk = 1 + ATMOS.rain * 0.7 + Math.max(0, ATMOS.wind - 0.5) * 0.8;
      SEA.seAbs.value.set(clear[0], clear[1] * murk, clear[2] * murk); SEA.seTurb.value = clear[3] * murk;
      SEA.seRun.value = 0.04 + 0.07 * Math.min(1, ATMOS.wind);
      uniforms.uLow.value = ATMOS.lowFx ? 1 : 0; uniforms.uWind.value = ATMOS.wind; uniforms.uMist.value = ATMOS.fog; uniforms.uFogR.value.set(ATMOS.fogNear * 0.8, ATMOS.fogFar);
    },
    set(k: number) {
      uniforms.uK.value = k;
      uniforms.uClip.value = k <= 0 ? 600 : 420 * Math.pow(DIORAMA_R / 420, k);
      wall.visible = k > 0.001;
    },
  };
}
export type Water = ReturnType<typeof buildWater>;
