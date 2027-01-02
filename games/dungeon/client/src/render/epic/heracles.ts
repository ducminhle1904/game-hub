// Heracles: vệt chùy và đất nảy, cú ném chạm đất, quái bị hất tung rơi xuống, khe Chẻ Núi, vòm trời đêm Gánh Trời.
// Đá và đất văng, đá trồi chung một InstancedMesh; mỗi khe, mỗi vòm một lưới trong bể bốn cái. Lúc rảnh không vẽ gì.
import * as THREE from 'three';
import { CLASSES, HERCULES, cleave } from '../../../../shared/config.ts';
import type { GameEvent } from '../../../../shared/types.ts';
import { SH } from '@hub/core/render/particles.ts';
import type { FxCtx } from '../../contracts.ts';
import { DE } from '../fx-decals.ts';
import { fadeOver, inkStd } from '../tele.ts';
import type { FxPort } from './index.ts';

const POOL = 4, STONES = 320;
/** khe còn mở bao lâu sau khi mũi tới nơi, và khép trong bao lâu (giây) */
const STAY = 2.5, CLOSE = 0.6;
/** giây từ lúc đội trời tới lúc gồng hết cỡ */
const GATHER = 1.5;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), H = new THREE.Vector3();

interface Stone { on: boolean; t: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; sx: number; sy: number; sz: number; rx: number; ry: number; rz: number; spin: number; /** trồi tại chỗ rồi thụt, không bay */ rise: boolean; color: number }

const CRACK_VERT = /* glsl */ `
uniform float len, wide;
varying vec2 p;
void main(){
  p = vec2(position.x * wide, position.z * len);
  vec4 w = modelMatrix * vec4(position.x * wide, 0., position.z * len, 1.);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CRACK_FRAG = /* glsl */ `
uniform float len, wide, front, open, t, seed, dim;
varying vec2 p;
float h(float n){ return fract(sin(n * 91.7 + seed) * 43758.5); }
float ns(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f); }
// đường gãy khúc: nội suy thẳng giữa các đỉnh, đoạn dài ngắn khác nhau
float bendAt(float y, float half_){ float q = y * 1.25 + ns(y * .8 + 31.) * .9; return (ns(q) - .5) * half_ * .9 + (ns(y * 3.1 + 5.) - .5) * .3 + (ns(y * 9.7) - .5) * .1; }
void main(){
  if (p.y > front) discard;
  float half_ = wide * .5, x = p.x, y = p.y;
  float bend = bendAt(y, half_);
  float ends = smoothstep(0., .6, y) * smoothstep(-.05, .35, len - y);
  // chỗ rộng chỗ hẹp, to dần về cuối
  float wob = ns(y * 2.1 + 7.); float g = half_ * (.03 + .52 * wob * wob * wob + .14 * y / len + .06 * ns(y * 8.)) * open * (.3 + .7 * ends);
  float d = abs(x - bend) - g;
  // nhánh phụ ngắn: mỗi mét một đoạn, có đoạn không, mọc chéo về phía trước
  float br = 0.;
  for (int i = 0; i < 2; i++) {
    float n = floor(y - float(i)); if (n < 0. || h(n + 50.) < .25) continue;
    float y0 = n + .15 + .6 * h(n + 60.), side = h(n + 70.) < .5 ? -1. : 1., L = half_ * (.55 + .6 * h(n + 80.));
    float u = (x - bendAt(y0, half_)) * side; if (u < 0. || u > L) continue;
    float yy = y0 + u * (.4 + .9 * h(n + 90.)) + (ns(u * 9. + n) - .5) * .14;
    br = max(br, (1. - smoothstep(.035, .13 * (1. - u / L) + .04, abs(y - yy))) * open);
  }
  vec3 c = mix(vec3(.05, .02, .015), vec3(.9, .18, .02) * dim, smoothstep(.75, 1., br)); float a = br * .92;
  // mép vùng trúng: quầng mờ đứt quãng, không kẻ vạch
  float eo = step(0., x) * 17., edge = smoothstep(.3, 0., abs(abs(x) - half_ + .12 + .1 * ns(y * 5.3 + eo))) * smoothstep(.25, .75, ns(y * 2.3 + eo)) * open * ends;
  edge = max(edge * step(abs(x), half_), 0.);
  c = mix(c, vec3(1., .45, .1), edge); a = max(a, edge * .3);
  float lip = smoothstep(.15, 0., d);
  if (lip > 0.) { c = mix(c, vec3(.045, .018, .012), lip); a = max(a, lip * .95); }
  if (d < 0.) {
    float deep = clamp(-d / max(g, .001), 0., 1.), flow = .7 + .3 * ns(y * 2.6 - t * 2.);
    vec3 glow = mix(vec3(.1, .01, .003), vec3(1.25, .22, .02), deep * deep * flow) + vec3(1.2, .75, .2) * pow(deep, 6.) * flow;
    c = mix(vec3(.08, .008, .003), glow, dim * dim * .7 + dim * .3); a = 1.;
  }
  float head = smoothstep(.9, 0., front - y) * step(front, len - .05) * smoothstep(.35, 0., d);
  c += vec3(1.3, .8, .3) * head; a = max(a, head);
  if (a < .01) discard;
  gl_FragColor = vec4(c, a);
}`;

const DOME_VERT = /* glsl */ `
attribute vec3 aC; attribute vec2 aUV; attribute float aR;
uniform float fall, sag;
varying vec3 vD, vW; varying vec2 vUV; varying float vFall;
void main(){
  vD = position; vUV = aUV; vFall = fall;
  vec3 p = position;
  // đỉnh trĩu xuống trước khi sập
  p.y *= 1. - sag * .2 * p.y * p.y * p.y;
  if (fall > 0.) {
    // mỗi mảng nghiêng một kiểu, rơi nhanh dần, chạm sàn đúng khung trời sập
    float u = fall * fall;
    vec3 c = aC; c.y *= 1. - sag * .2 * c.y * c.y * c.y;
    vec3 q = p - c;
    vec3 ax = normalize(vec3(-aC.z, (aR - .5) * .8, aC.x) + vec3(.001, 0., 0.));
    float an = (aR - .35) * 1.5 * sin(fall * 2.6);
    q = q * cos(an) + cross(ax, q) * sin(an) + ax * dot(ax, q) * (1. - cos(an));
    q *= 1. - .16 * min(1., fall * 3.); q.y *= 1. - .85 * u;
    c.xz *= 1. + .06 * u; c.y = mix(c.y, .03 + .05 * aR, u) + sin(fall * 3.14159) * (.12 + .3 * aR) * (1. - fall);
    p = c + q; p.y = max(p.y, .015);
  }
  vec4 w = modelMatrix * vec4(p, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const DOME_FRAG = /* glsl */ `
uniform float t, k, thin, hush, crack, rad, high, flash;
uniform vec3 mid;
uniform vec4 rip[3];
varying vec3 vD, vW; varying vec2 vUV; varying float vFall;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec3 sky(float az, float el){ return vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az)); }
// khoảng cách tới cung nối hai sao trên mặt cầu (x) và tới sao ở hai đầu (y)
vec2 arc(vec3 d, vec3 a, vec3 b){ vec3 ab = b - a; float s = clamp(dot(d - a, ab) / dot(ab, ab), 0., 1.);
  return vec2(distance(d, normalize(a + ab * s)), min(distance(d, a), distance(d, b))); }
void main(){
  // vòm đang đứng thì chỉ vẽ mặt ngoài
  if (vFall <= 0. && !gl_FrontFacing) discard;
  vec3 d = normalize(vD), v = normalize(cameraPosition - vW);
  vec3 n = normalize(d / vec3(rad, rad * high, rad));
  float rim = pow(1. - clamp(abs(dot(n, v)), 0., 1.), 1.7);
  // trời trôi chậm theo mặt cong
  float turn = t * .07, cs = cos(turn), sn = sin(turn);
  vec3 e = vec3(d.x * cs - d.z * sn, d.y, d.x * sn + d.z * cs);
  vec2 u = vec2(atan(e.z, e.x) / 6.28318 + .5, asin(clamp(e.y, 0., 1.)) / 1.5708);
  vec2 g = u * vec2(54., 14.), i = floor(g); float s = h2(i);
  vec2 o = (fract(g) - .5 - (vec2(h2(i + 3.), h2(i + 9.)) - .5) * .6) * vec2(max(.35, cos(u.y * 1.5708)) * 1.4, 1.);
  float tw = mix(.65 + .35 * sin(t * 3. + s * 40.), 1., hush);
  float star = smoothstep(.19, .04, length(o)) * step(.77, s) * tw + smoothstep(.42, 0., length(o)) * step(.955, s) * .55 * tw;
  float band = smoothstep(.34, 0., abs(dot(e, normalize(vec3(.62, -.45, .64)))));
  float milk = clamp(band * (.3 + 1.1 * ns(e.xz * 5. + e.y * 2.) * ns(e.xy * 9. + e.z * 6. + 9.)) + star * band * .3, 0., 1.);
  // chòm sao
  vec2 q = vec2(9.), w;
  vec3 A = sky(.3, .35), B = sky(.75, .62), C = sky(1.25, .5), D = sky(1.5, .85);
  w = arc(e, A, B); q = min(q, w); w = arc(e, B, C); q = min(q, w); w = arc(e, C, D); q = min(q, w);
  A = sky(2.5, .75); B = sky(2.95, .42); C = sky(3.5, .58); D = sky(3.05, .95);
  w = arc(e, A, B); q = min(q, w); w = arc(e, B, C); q = min(q, w); w = arc(e, C, D); q = min(q, w); w = arc(e, D, A); q = min(q, w);
  A = sky(4.3, .3); B = sky(4.75, .68); C = sky(5.35, .4); D = sky(5.75, .72);
  w = arc(e, A, B); q = min(q, w); w = arc(e, B, C); q = min(q, w); w = arc(e, C, D); q = min(q, w);
  float line = smoothstep(.011, .003, q.x), node = smoothstep(.034, .012, q.y);
  vec3 c = vec3(.09, .045, .3);
  c = mix(c, vec3(.75, .48, 1.22), milk);
  c = mix(c, vec3(.3, .5, 1.25), rim);
  float a = .09 + milk * (.14 + .22 * rim) + rim * .62;
  a *= 1. - .25 * hush;
  c = mix(c, vec3(.75, .85, 1.5), line); a = max(a, line * .6);
  c = mix(c, vec3(1.5, 1.5, 1.8), min(1., star + node)); a = max(a, min(1., star + node) * .95);
  float foot = smoothstep(.035, 0., u.y);
  c = mix(c, vec3(1.35, .85, .25), foot); a = max(a, foot * .6);
  // rạn vàng lan từ đỉnh
  if (crack > 0.) {
    float po = acos(clamp(d.y, -1., 1.)), az = atan(d.z, d.x), m = 9.;
    for (int j = 0; j < 6; j++) {
      float fj = float(j), a0 = fj * 1.047 + h2(vec2(fj, 2.)) * .7;
      float zig = (ns(vec2(po * 7., fj * 3.)) - .5) * .9 + (ns(vec2(po * 19., fj)) - .5) * .25;
      float diff = abs(mod(az - a0 - zig + 3.14159, 6.28318) - 3.14159) * sin(po);
      if (po < crack * (.7 + .6 * h2(vec2(fj, 5.)))) m = min(m, diff);
    }
    float dimf = 1. - .65 * min(1., vFall * 3.); float cr = smoothstep(.028, .006, m) * dimf, halo = smoothstep(.12, 0., m) * .45 * dimf;
    c = mix(c, vec3(1.35, .95, .35), halo); c = mix(c, vec3(1.7, 1.4, .7), cr); a = max(a, max(cr, halo * .8));
  }
  for (int j = 0; j < 3; j++) {
    float age = rip[j].w; if (age >= .5) continue;
    float l = distance(d, rip[j].xyz), r = smoothstep(.07, 0., abs(l - age * 1.4)) + smoothstep(.3, 0., l) * .7;
    r *= 1. - age * 2.;
    c = mix(c, vec3(1.3, 1.1, .7), clamp(r, 0., 1.)); a = max(a, r * .85);
  }
  if (vFall > 0.) {
    // mảng vỡ: đặc hơn, cạnh vàng
    float edge = smoothstep(.06, .012, min(min(vUV.x, 1. - vUV.x), min(vUV.y, 1. - vUV.y)));
    float f = min(1., vFall * 4.);
    a = max(a, .62 * f);
    float lit = .35 + .65 * vFall * vFall * vFall;
    c *= 1. - .3 * (1. - vFall * vFall) * f;
    c = mix(c, vec3(1.45, 1.05, .45), edge * f * lit); a = max(a, edge * f * lit);
    c = mix(c, vec3(1.7, 1.35, .7), flash * (.12 + .6 * edge)); a = min(1., a + .2 * flash);
  } else {
    // quanh người đội trời trong hẳn: đo từ tia nhìn tới thân anh ta
    vec3 ray = -v, to = mid - cameraPosition;
    float near = length(to - ray * dot(to, ray));
    a *= mix(.15, 1., smoothstep(1.1, 2.1, near));
  }
  gl_FragColor = vec4(c, clamp(a, 0., 1.) * k * thin);
}`;
/** vòm cắt sẵn thành các mảng mép gãy: lúc đứng ghép kín, lúc sập mỗi mảng rơi một kiểu */
function shell(): THREE.BufferGeometry {
  const pos: number[] = [], mid: number[] = [], uv: number[] = [], seed: number[] = [];
  const hash = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return x - Math.floor(x); };
  // mép gãy tính theo hướng, nên hai mảng kề nhau luôn khớp
  const dir = (az: number, el: number) => {
    const e = Math.max(0, Math.min(Math.PI / 2, el + (el > 0.01 && el < 1.56 ? Math.sin(az * 7 + el * 3) * 0.045 + Math.sin(az * 13) * 0.02 : 0)));
    const a = az + (el < 1.56 ? Math.sin(el * 11 + az * 3) * 0.05 : 0);
    return new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
  };
  const rings: [number, number, number][] = [[0, 0.5, 10], [0.5, 1.02, 7], [1.02, Math.PI / 2, 4]], N = 8;
  rings.forEach(([e0, e1, count], r) => {
    for (let s = 0; s < count; s++) {
      const a0 = ((s + r * 0.35) / count) * Math.PI * 2, a1 = ((s + 1 + r * 0.35) / count) * Math.PI * 2;
      const c = dir((a0 + a1) / 2, (e0 + e1) / 2), rnd01 = hash(s, r);
      const put = (i: number, j: number) => {
        const p = dir(a0 + ((a1 - a0) * i) / N, e0 + ((e1 - e0) * j) / N);
        pos.push(p.x, p.y, p.z); mid.push(c.x, c.y, c.z); seed.push(rnd01);
        // mảng chóp không có mép trên
        uv.push(i / N, r === 2 ? (j / N) * 0.5 : j / N);
      };
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { put(i, j); put(i, j + 1); put(i + 1, j); put(i + 1, j); put(i, j + 1); put(i + 1, j + 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(mid, 3));
  g.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aR', new THREE.Float32BufferAttribute(seed, 1));
  return g;
}
const RING_VERT = /* glsl */ `
varying vec2 p;
void main(){ p = position.xz; vec4 w = modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * w; }`;
const RING_FRAG = /* glsl */ `
uniform float k, wave, star;
varying vec2 p;
float h(float n){ return fract(sin(n * 91.7) * 43758.5); }
float ns(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f); }
void main(){
  float r = length(p); if (r > 1.01) discard;
  vec3 c = vec3(1.25, .82, .24);
  float a = (smoothstep(.972, .984, r) * smoothstep(1.003, .996, r) + .15 * smoothstep(.9, .99, r)) * k;
  // nứt hình sao: chín tia gãy khúc, dài ngắn khác nhau, có nhánh
  if (star > 0.) {
    float az = atan(p.y, p.x), m = 9., lit = 0.;
    for (int i = 0; i < 9; i++) {
      float fi = float(i), a0 = fi * .698 + h(fi) * .4, L = .68 + .3 * h(fi + 9.);
      float zig = (ns(r * 8. + fi * 7.) - .5) * .32 + (ns(r * 23. + fi) - .5) * .09;
      float diff = abs(mod(az - a0 - zig + 3.14159, 6.28318) - 3.14159) * r;
      if (r < min(L, wave)) m = min(m, diff - .013 * (1. - r / L));
      float rb = r - (.3 + .25 * h(fi + 4.));
      float side = abs(mod(az - a0 - zig - rb * 2.2 + 3.14159, 6.28318) - 3.14159) * r;
      if (rb > 0. && rb < .2 && r < wave) m = min(m, side - .006);
    }
    float dark = smoothstep(.01, .001, m), glow = smoothstep(.045, 0., m) * .65;
    float hot = smoothstep(.15, .9, star);
    vec3 sc = mix(vec3(.03, .015, .01), vec3(1.4, .8, .2), max(0., glow - dark * .5) * hot);
    float sa = max(dark * .92, glow * hot) * min(1., star * 2.);
    c = mix(c, sc, step(a, sa)); a = max(a, sa);
  }
  // sóng đất: mép trước đậm, đuôi mỏng dần
  if (wave > 0. && wave < 1.) {
    float back = wave - r, front = smoothstep(-.012, .004, back) * smoothstep(.17, .03, back);
    float tail = smoothstep(.42, 0., back) * step(0., back) * .38;
    float w = max(front * .9, tail) * (1. - smoothstep(.72, 1., wave));
    vec3 wc = mix(vec3(.75, .42, .14), vec3(1.65, 1.25, .5), smoothstep(.065, 0., back));
    c = mix(c, wc, step(a, w)); a = max(a, w);
  }
  if (a < .01) discard;
  gl_FragColor = vec4(c, min(a, 1.));
}`;

interface Crack { mesh: THREE.Mesh; u: Record<'len' | 'wide' | 'front' | 'open' | 't' | 'seed' | 'dim', { value: number }>; rand: () => number; on: boolean; t: number; dur: number; x: number; z: number; dx: number; dz: number; w: number; laid: number }
type Num = { value: number };
interface Dome { dome: THREE.Mesh; ring: THREE.Mesh; u: Record<'t' | 'k' | 'thin' | 'hush' | 'flash' | 'crack' | 'rad' | 'high' | 'fall' | 'sag', Num> & { mid: { value: THREE.Vector3 }; rip: { value: THREE.Vector4[] } }; g: Record<'k' | 'wave' | 'star', Num>; id: number; on: boolean; r: number; x: number; z: number; until: number; age: number; /** giây từ lúc sập, âm là chưa */ hit: number; /** giây từ lúc huỷ */ gone: number; next: number }
/** số ngẫu nhiên theo hạt giống (mulberry32): mọi máy thấy cùng một khe */
function seeded(a: number): () => number {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** giây các mảng trời rơi trước khi chạm đất */
const DROP = 0.18;

export class HeraclesFx {
  readonly root = new THREE.Group();
  private fx: FxPort;
  private ctx: FxCtx | null = null;
  private stones: Stone[] = Array.from({ length: STONES }, () => ({ on: false, t: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, sx: 1, sy: 1, sz: 1, rx: 0, ry: 0, rz: 0, spin: 0, rise: false, color: 0 }));
  private next = 0;
  private rocks: THREE.InstancedMesh;
  private cracks: Crack[] = [];
  private domes: Dome[] = [];
  /** quái đang bay vì bị hất, để bỏ bụi rơi khi bị đập xuống giữa chừng */ private tossed = new Map<number, number>();
  /** chỗ các cú ném sắp chạm đất */ private throws: { x: number; z: number; until: number }[] = [];
  private t = 0;

  constructor(fx: FxPort) {
    this.fx = fx;
    this.rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), inkStd(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true, emissive: 0x17110c })), STONES);
    this.rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < STONES; i++) this.rocks.setColorAt(i, C.set(0xffffff));
    this.rocks.count = 0; this.rocks.frustumCulled = false; this.rocks.visible = false;
    this.root.add(this.rocks);
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    const half = shell(), disc = new THREE.PlaneGeometry(2.05, 2.05).rotateX(-Math.PI / 2);
    for (let i = 0; i < POOL; i++) {
      const u = { len: { value: 1 }, wide: { value: 1 }, front: { value: 0 }, open: { value: 0 }, t: { value: 0 }, seed: { value: i * 17.3 }, dim: { value: 1 } };
      const mesh = new THREE.Mesh(plane, fadeOver(new THREE.ShaderMaterial({ uniforms: { ...u }, vertexShader: CRACK_VERT, fragmentShader: CRACK_FRAG, transparent: true, depthWrite: false }), 'w.xyz'));
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 3;
      this.cracks.push({ mesh, u, rand: Math.random, on: false, t: 0, dur: 0, x: 0, z: 0, dx: 0, dz: 1, w: 1, laid: 0 });
      const num = () => ({ value: 0 }), du = { t: num(), k: num(), thin: { value: 1 }, hush: num(), flash: num(), crack: num(), rad: { value: 1 }, high: { value: 0.5 }, fall: num(), sag: num(), mid: { value: new THREE.Vector3() }, rip: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 1, 0, 9)) } }, g = { k: num(), wave: num(), star: num() };
      const dome = new THREE.Mesh(half, fadeOver(new THREE.ShaderMaterial({ uniforms: { ...du }, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), 'w.xyz', '.75'));
      const ring = new THREE.Mesh(disc, fadeOver(new THREE.ShaderMaterial({ uniforms: { ...g }, vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false }), 'w.xyz'));
      dome.visible = ring.visible = false; dome.frustumCulled = false; dome.renderOrder = 14; ring.renderOrder = 15;
      this.domes.push({ dome, ring, u: du, g, id: 0, on: false, r: 1, x: 0, z: 0, until: 0, age: 0, hit: -1, gone: -1, next: 0 });
      this.root.add(mesh, dome, ring);
    }
  }

  private stone(x: number, y: number, z: number, size: number, life: number, color: number): Stone {
    const s = this.stones[this.next++ % STONES];
    s.on = true; s.t = 0; s.life = life; s.x = x; s.y = y; s.z = z; s.vx = s.vy = s.vz = 0; s.sx = s.sy = s.sz = size;
    s.rx = rnd(0, 6); s.ry = rnd(0, 6); s.rz = rnd(0, 6); s.spin = rnd(-9, 9); s.rise = false; s.color = color;
    return s;
  }
  /** đất đá bật lên quanh (x, z) */
  private hop(x: number, z: number, n: number, spread: number, up: number, out: number, size: number, color = 0xb09474): void {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * spread, s = this.stone(x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r, size * rnd(0.6, 1.25), rnd(0.55, 0.9), color);
      s.vx = Math.cos(a) * out * rnd(0.5, 1); s.vz = Math.sin(a) * out * rnd(0.5, 1); s.vy = up * rnd(0.55, 1.15);
    }
  }

  event(e: GameEvent, c: FxCtx): void {
    this.ctx = c;
    const fx = this.fx;
    if (e.k === 'skill' && c.clsOf(e.id) === 'heracles') {
      if (e.s === 'a') this.club(e.x, e.z, Math.atan2(e.ax - e.x, e.az - e.z), e.n % 2);
      else if (e.s === 'b' && e.n) this.hurled(e.x, e.z, e.ax, e.az);
    } else if (e.k === 'leap' && 'toss' in e) {
      // bị hất tung: rơi xuống thì bụi toả và đất nảy
      this.tossed.set(e.id, e.t1);
      fx.after(Math.max(0, e.t1 - c.now()), () => {
        if (this.tossed.get(e.id) !== e.t1) return;
        this.tossed.delete(e.id);
        fx.puff(SH.SMOKE, e.x, 0.12, e.z, 8, 0.3, 0xb8a690, 0x4a4038, 0.5, 0.55, { out: 2.6, add: false, a: 0.5 });
        this.hop(e.x, e.z, 4, 0.4, 2.6, 1.4, 0.07);
      });
    } else if (e.k === 'react') {
      if (e.kind === 'slam') this.tossed.delete(e.id);
      // khối băng, tượng đá bị ném: vỡ thành mảnh
      if (e.kind === 'shatter' && this.throws.some((t) => t.until > c.now() && Math.hypot(t.x - e.x, t.z - e.z) < 1.5)) {
        for (let i = 0; i < 22; i++) {
          const a = rnd(0, 6.283), v = rnd(1.5, 5), s = this.stone(e.x, rnd(0.3, 1.3), e.z, rnd(0.08, 0.2), rnd(0.7, 1.1), i % 3 ? 0xb8c4cc : 0x8fd0ec);
          s.vx = Math.cos(a) * v; s.vz = Math.sin(a) * v; s.vy = rnd(2, 6); s.sy *= 1.5; s.sx *= 0.7;
        }
      }
    } else if (e.k === 'quake') this.quake(e.x, e.z, e.yaw, e.l, e.w, e.speed);
    else if (e.k === 'dome') this.vault(e.id, e.x, e.z, e.r, e.until, c.now());
    else if (e.k === 'skyfall') this.skyfall(e.id, e.x, e.z, e.r);
    else if (e.k === 'hurt' && e.blocked && e.fx !== undefined && e.fz !== undefined) {
      for (const d of this.domes) {
        if (!d.on || d.hit >= 0 || Math.hypot(e.x - d.x, e.z - d.z) > d.r + 0.1) continue;
        // chỗ đòn chạm vòm: hướng từ tâm tới kẻ đánh, thấp ngang người
        const dx = e.fx - d.x, dz = e.fz! - d.z, l = Math.hypot(dx, dz) || 1, slot = d.u.rip.value[d.next++ % 3];
        slot.set((dx / l) * 0.92, 0.39, (dz / l) * 0.92, 0);
        break;
      }
    }
  }

  /** Chùy: nhịp một quét ngang, nhịp hai bổ xuống. */
  private club(x: number, z: number, yaw: number, n: number): void {
    const area = cleave(n, 'heracles');
    if (area.k !== 'cone') return;
    const heavy = n === 1, flip = heavy ? -1 : 1;
    // thêm hai lớp vệt dưới vệt của `fx.ts` cho dày như thân chùy
    this.fx.slash(x, 0.72, z, yaw, { r: area.r * 0.93, arc: area.a, color: 0xb86a28, dur: heavy ? 0.4 : 0.3, flip });
    this.fx.slash(x, 0.98, z, yaw, { r: area.r * 0.86, arc: area.a * 0.9, color: 0x7a3c16, dur: heavy ? 0.44 : 0.34, flip });
    this.fx.after(0.14, () => {
      if (heavy) { const d = area.r * 0.62; this.hop(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 22, 0.9, 6, 2.8, 0.22); return; }
      for (let i = 0; i < 12; i++) { const a = yaw + area.a * (i / 11 - 0.5), d = area.r * rnd(0.6, 0.85); this.hop(x + Math.sin(a) * d, z + Math.cos(a) * d, 1, 0.1, 3.2, 0.8, 0.09); }
    });
  }

  /** Ném: chạm đất thì thêm vành đá bật và cú rung nặng hơn vòng bụi sẵn có. */
  private hurled(x: number, z: number, ax: number, az: number): void {
    const def = CLASSES.heracles.skills.b, dur = 0.25 + (0.35 * Math.hypot(ax - x, az - z)) / def.range!, r = (def.shape as { r: number }).r;
    const now = this.ctx!.now();
    this.throws = this.throws.filter((t) => t.until > now);
    this.throws.push({ x: ax, z: az, until: now + dur + 0.5 });
    this.fx.after(dur, () => {
      const fx = this.fx;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.283 + rnd(-0.15, 0.15), s = this.stone(ax + Math.cos(a) * r * 0.55, 0.15, az + Math.sin(a) * r * 0.55, rnd(0.12, 0.24), rnd(0.6, 0.95), i % 2 ? 0x8a7660 : 0x6a5a4a);
        s.vx = Math.cos(a) * rnd(1.5, 3); s.vz = Math.sin(a) * rnd(1.5, 3); s.vy = rnd(3.5, 6);
      }
      fx.puff(SH.SMOKE, ax, 0.15, az, 14, r * 0.4, 0xc0ac8c, 0x4a3e32, 0.8, 0.6, { out: 5, add: false, a: 0.5 });
      fx.fire('slam', ax, az, 0xffa040, 0.7);
    });
  }

  private quake(x: number, z: number, yaw: number, l: number, w: number, speed: number): void {
    const k = this.cracks.find((q) => !q.on) ?? this.cracks.reduce((a, b) => (a.t > b.t ? a : b));
    k.on = true; k.t = 0; k.dur = l / speed; k.x = x; k.z = z; k.dx = Math.sin(yaw); k.dz = Math.cos(yaw); k.w = w; k.laid = 0.35;
    const seed = (Math.round(x * 100) * 73856093) ^ (Math.round(z * 100) * 19349663) ^ Math.round(yaw * 1000);
    k.rand = seeded(seed); k.u.seed.value = (seed >>> 0) % 997;
    k.u.len.value = l; k.u.wide.value = w; k.u.front.value = 0; k.u.open.value = 1; k.u.dim.value = 1;
    k.mesh.position.set(x, 0.045, z); k.mesh.rotation.y = yaw; k.mesh.visible = true;
  }

  /** đá trồi hai bên ở mét thứ d của khe, to dần về cuối; last: cú trồi ở mép cuối */
  private heave(k: Crack, d: number, left: number, last = false): void {
    const R = k.rand, grow = 0.65 + 0.6 * (d / k.u.len.value), yaw = Math.atan2(k.dx, k.dz);
    const put = (off: number, at: number, size: number, high: number, lean: number) => {
      const x = k.x + k.dx * at + k.dz * off, z = k.z + k.dz * at - k.dx * off;
      const s = this.stone(x, 0, z, 1, left, R() < 0.5 ? 0xc09a72 : 0x93705a);
      s.rise = true; s.sx = size * (0.7 + R() * 0.6); s.sz = size * (0.8 + R() * 0.9); s.sy = high;
      s.rx = (R() - 0.5) * 0.7; s.ry = yaw + (R() - 0.5) * 1.4; s.rz = lean; s.spin = 0;
    };
    if (last) {
      // mỏm đá cuối: to nhất, xoè ra phía trước, vẫn nằm trong bề rộng
      for (let i = 0; i < 5; i++) { const u = i / 4 - 0.5; put(u * k.w * 0.75 + (R() - 0.5) * 0.15, d - 0.15 - Math.abs(u) * 0.5, 0.24 + R() * 0.08, 0.95 - Math.abs(u) * 0.7 + R() * 0.15, -u * 1.2); }
    } else {
      for (const side of [-1, 1]) {
        if (R() < 0.18) continue;
        const size = (0.1 + R() * R() * 0.27) * grow;
        put(side * (k.w / 2) * (0.55 + R() * 0.35), d + (R() - 0.5) * 0.35, size, size * (1.2 + R() * 1.6), -side * (0.15 + R() * 0.7));
      }
    }
    const x = k.x + k.dx * d, z = k.z + k.dz * d;
    this.hop(x, z, last ? 10 : 2, k.w * 0.25, last ? 5.5 : 4, last ? 2.2 : 1.6, last ? 0.15 : 0.1);
    this.fx.puff(SH.SMOKE, x, 0.15, z, last ? 7 : 2, k.w * 0.4, 0xa89078, 0x3c2c22, last ? 0.9 : 0.55, 0.6, { up: 0.9, add: false, a: 0.4 });
    this.fx.sparks(x, 0.15, z, last ? 10 : 3, last ? 5 : 3.5, 0xffd080, 0xff4810, 0.07);
  }

  private vault(id: number, x: number, z: number, r: number, until: number, now: number): void {
    let d = this.domes.find((q) => q.on && q.id === id && q.hit < 0);
    if (until <= now) { if (d && d.gone < 0) d.gone = 0; return; }
    d ??= this.domes.find((q) => !q.on) ?? this.domes[0];
    d.on = true; d.id = id; d.r = r; d.x = x; d.z = z; d.until = until; d.hit = d.gone = -1; d.age = 0;
    for (const v of d.u.rip.value) v.w = 9;
    d.dome.visible = d.ring.visible = true;
    this.fx.mark(DE.SHOCK, x, z, 0.5, r, 0.35, 0x8a70ff, 0.5);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; this.fx.puff(SH.STAR, x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r, 1, 0.1, 0xffffff, 0xffd060, 0.3, 0.6, { up: 2 }); }
  }

  private skyfall(id: number, x: number, z: number, r: number): void {
    const fx = this.fx, d = this.domes.find((q) => q.on && q.id === id && q.hit < 0 && q.gone < 0);
    if (d) { d.hit = 0; d.x = x; d.z = z; }
    // sóng đất và nứt sao do vành sàn vẽ; ở đây là sao văng, đá bật
    for (let i = 0; i < 26; i++) {
      const a = rnd(0, 6.283), q = r * rnd(0.25, 0.95), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q;
      if (i % 2) fx.sparks(px, 0.2, pz, 3, 7, 0xffffff, i % 4 === 1 ? 0xffd060 : 0x8a9cff, 0.1);
      fx.after(rnd(0.1, 0.45), () => fx.puff(SH.STAR, px, rnd(1.6, 3), pz, 1, 0.3, 0xffffff, i % 3 ? 0x8a9cff : 0xffd060, rnd(0.3, 0.55), 1.1, { up: -1.8, drag: 0.3 }));
    }
    for (let i = 0; i < 40; i++) fx.after((i % 4) * 0.045, () => {
      const a = (i / 40) * 6.283, q = r * (0.3 + 0.22 * (i % 4));
      this.hop(x + Math.cos(a) * q, z + Math.sin(a) * q, 1, 0.3, 4.5, 0.8, 0.18, 0xc8a882);
    });
    fx.puff(SH.SMOKE, x, 0.2, z, 14, r * 0.75, 0xc0ac8c, 0x4a3e32, 0.9, 0.7, { up: 0.6, out: 2, add: false, a: 0.3 });
    fx.fire('slam', x, z, 0xffc060);
  }

  update(dt: number, now: number, _cam: THREE.PerspectiveCamera): void {
    this.t += dt;
    for (const k of this.cracks) {
      if (!k.on) continue;
      k.t += dt;
      const l = k.u.len.value, front = Math.min(l, k.t * HERCULES.quake), end = k.dur + STAY;
      k.u.front.value = front; k.u.t.value = this.t;
      // sau một giây ánh đỏ dịu còn một nửa, khỏi lấn vòng báo đòn
      k.u.dim.value = 1 - 0.5 * Math.min(1, Math.max(0, (k.t - 1) / 0.5));
      for (; k.laid <= Math.min(front, l - 0.5); k.laid += 0.42 + k.rand() * 0.5) this.heave(k, k.laid, end - k.t);
      if (front >= l && k.laid < Infinity) { this.heave(k, l, end - k.t, true); k.laid = Infinity; }
      k.u.open.value = Math.min(1, Math.max(0, (end - k.t) / CLOSE));
      if (k.t >= end) { k.on = false; k.mesh.visible = false; }
    }
    let live = 0;
    for (const d of this.domes) if (d.on) live++;
    for (const d of this.domes) {
      if (!d.on) continue;
      d.age += dt;
      for (const v of d.u.rip.value) v.w += dt;
      // vòm đi theo người đội
      if (d.hit < 0) {
        const p = this.ctx?.actors.head(d.id, false, H);
        if (p) { d.x = p.x; d.z = p.z; } else if (d.gone < 0) d.gone = 0;
        // quá giờ mà không có tin sập hay huỷ: tự tan
        if (d.gone < 0 && now > d.until + 0.4) d.gone = 0;
      }
      const dur = CLASSES.heracles.skills.r.dur!, age = dur - (d.until - now);
      const grow = 1 - (1 - Math.min(1, d.age / 0.25)) ** 3, hush = Math.min(1, Math.max(0, (age - GATHER) / 0.08));
      const sag = Math.min(1, Math.max(0, (age - GATHER) / (dur - GATHER)));
      // mảng bắt đầu rơi trước giờ sập để chạm đất đúng khung có sát thương
      let fall = d.gone < 0 ? Math.min(1, Math.max(0, (now - (d.until - DROP)) / DROP)) : 0;
      let r = d.r * (0.35 + 0.65 * grow), k = grow, ring = grow, wave = 0, star = 0;
      if (d.hit >= 0) {
        d.hit += dt; r = d.r; fall = 1;
        // mảng nằm trên sàn một chớp rồi tan; sóng chạy ra đúng r; nứt sao còn 2 giây rồi mờ
        k = Math.max(0, 1 - Math.max(0, d.hit - 0.03) / 0.22);
        ring = 0; wave = Math.min(1, 0.12 + d.hit / 0.4);
        star = Math.max(0, Math.min(1, (2.4 - d.hit) / 0.6));
        if (d.hit >= 2.4) this.drop(d);
      } else if (d.gone >= 0) {
        d.gone += dt;
        k = ring = Math.max(0, 1 - d.gone / 0.3);
        if (k <= 0) this.drop(d);
      }
      const high = 0.52;
      // hai cột sáng từ tay lên đỡ đỉnh; sống ba khung, bắn lại mỗi khung nên không nhấp nháy ở nhịp nào
      if (d.hit < 0 && d.gone < 0 && fall === 0) for (const side of [-1, 1]) {
        const ex = d.x + side * d.r * 0.24, ey = d.r * high * (0.97 - 0.2 * sag), ez = d.z - 1.5;
        this.fx.bolt(d.x + side * 0.4, 2.3, d.z, ex, ey, ez, dt * 3, 0.52 + 0.1 * hush, 0x8a5818, 0, -1);
        this.fx.bolt(d.x + side * 0.4, 2.3, d.z, ex, ey, ez, dt * 3, 0.22 + 0.05 * hush, 0xffd878, 0, -1);
      }
      const u = d.u;
      u.t.value = this.t; u.k.value = k; u.hush.value = hush; u.thin.value = 1 / Math.sqrt(live);
      u.flash.value = d.hit >= 0 ? Math.max(0, 1 - d.hit / 0.12) : 0; u.sag.value = sag; u.crack.value = sag * 1.25; u.fall.value = fall; u.rad.value = r; u.high.value = high;
      u.mid.value.set(d.x, 1.3, d.z);
      d.g.k.value = ring * (0.75 + 0.25 * hush); d.g.wave.value = wave; d.g.star.value = star;
      d.dome.visible = k > 0; d.dome.position.set(d.x, 0.02, d.z); d.dome.scale.set(r, r * high, r);
      d.ring.position.set(d.x, 0.06, d.z); d.ring.scale.set(r, 1, r);
    }
    this.fly(dt);
  }
  private drop(d: Dome): void { d.on = false; d.dome.visible = d.ring.visible = false; }

  private fly(dt: number): void {
    let n = 0;
    for (const s of this.stones) {
      if (!s.on) continue;
      s.t += dt;
      if (s.t >= s.life) { s.on = false; continue; }
      const left = s.life - s.t;
      let sy = s.sy, out = Math.min(1, left / 0.25), y = s.y;
      if (s.rise) {
        // bật lên quá đà một chút rồi đứng, lúc khe khép thì chìm
        const u = Math.min(1, s.t / 0.12), pop = u * (1 + 0.4 * Math.sin(u * Math.PI));
        sy = s.sy * pop * Math.min(1, left / CLOSE); out = 1; y = sy * 0.45;
      } else {
        s.vy -= 20 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        if (s.y < 0.06 && s.vy < 0) { s.y = 0.06; s.vy *= -0.3; s.vx *= 0.5; s.vz *= 0.5; s.spin *= 0.4; }
        s.rx += s.spin * dt; s.rz += s.spin * 0.6 * dt; y = s.y;
      }
      this.rocks.setMatrixAt(n, M.compose(P.set(s.x, y, s.z), Q.setFromEuler(E.set(s.rx, s.ry, s.rz, 'YXZ')), S.set(s.sx * out, sy * out, s.sz * out)));
      this.rocks.setColorAt(n++, C.setHex(s.color));
    }
    this.rocks.count = n; this.rocks.visible = n > 0;
    if (n) { this.rocks.instanceMatrix.needsUpdate = true; this.rocks.instanceColor!.needsUpdate = true; }
  }

  clear(): void {
    for (const s of this.stones) s.on = false;
    for (const k of this.cracks) { k.on = false; k.mesh.visible = false; }
    for (const d of this.domes) this.drop(d);
    this.rocks.count = 0; this.rocks.visible = false; this.tossed.clear(); this.throws.length = 0;
  }
}
