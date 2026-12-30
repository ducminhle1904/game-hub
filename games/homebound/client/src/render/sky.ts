// Trời theo giờ: bảng màu từng mốc trong ngày, vòm trời (sao, mây, cực quang, bão) và ba hành tinh từ sky.glb.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { U, bake, block } from './materials.ts';

/** hướng tới mặt trời (đêm là trăng). Gfx.sky ghi, mọi shader đọc chung. */
export const SUN = new THREE.Vector3(-0.72, 0.62, 0.22).normalize();
/** màu trời hiện tại, nước và hành tinh cũng đọc */
export const SKY = {
  horizon: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, top: { value: new THREE.Color() }, sun: { value: new THREE.Color() },
  dir: { value: SUN }, /** 0..1 ban ngày sáng rõ: sao mờ, hành tinh nhạt */ day: { value: 0 }, flash: { value: 0 },
};

export interface Tone {
  horizon: THREE.Color; mid: THREE.Color; top: THREE.Color; sun: THREE.Color; hemiSky: THREE.Color; hemiGround: THREE.Color;
  sunI: number; hemiI: number; envI: number; rimI: number; fillI: number; near: number; far: number; /** tím trong bóng */ shade: number; day: number;
  /** phương vị (rad, 0 = +Z) và độ cao của nắng hoặc trăng */ az: number; el: number;
}
const C = (h: number) => new THREE.Color(h);
type Row = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
const tone = (r: Row): Tone => ({ horizon: C(r[0]), mid: C(r[1]), top: C(r[2]), sun: C(r[3]), hemiSky: C(r[4]), hemiGround: C(r[5]), sunI: r[6], hemiI: r[7], envI: r[8], rimI: r[9], fillI: r[10], near: r[11], far: r[12], shade: r[13], day: r[14], az: r[15], el: r[16] });
//        chân trời, giữa, đỉnh, nắng, trời bán cầu, đất bán cầu, nắng, bán cầu, môi trường, viền, đỡ, sương gần, xa, bóng tím, ngày, phương vị, độ cao
const DAWN = tone([0xffb3b0, 0xc99ad0, 0x4f62b0, 0xffd2b8, 0xbfb0ff, 0x6f8a6c, 2.4, 1.4, 0.35, 0.5, 0.2, 40, 220, 0.8, 0.4, 0.5, 0.36]);
const NOON = tone([0xc4f0e4, 0x74d0dc, 0x2f7cc8, 0xfff3dc, 0xbfe0ff, 0x86a066, 3.4, 1.25, 0.4, 0.3, 0, 60, 260, 0.25, 1, -0.7, 1.05]);
const GOLD = tone([0xffd9a0, 0xa8cbd0, 0x4a74bc, 0xffce82, 0xc8c4f0, 0x8a8a58, 3.5, 1.25, 0.35, 0.35, 0, 46, 235, 0.5, 0.8, -1.2, 0.72]);
const DUSK = tone([0xf7a58e, 0xc77bb4, 0x3a418f, 0xffd6aa, 0xa79cff, 0x6f8a5c, 3.4, 1.4, 0.3, 0.45, 0, 34, 195, 1, 0.3, -1.28, 0.68]);
const NIGHT = tone([0x4a3f92, 0x262a68, 0x0e1440, 0xbac4ff, 0x9092d8, 0x45466a, 1.3, 1.7, 0.6, 1, 0.7, 24, 165, 1, 0, -2.3, 0.85]);
const KEYS: readonly [number, Tone][] = [[0, DAWN], [0.1, NOON], [0.34, NOON], [0.47, GOLD], [0.56, DUSK], [0.62, DUSK], [0.71, NIGHT], [0.93, NIGHT], [1, DAWN]];
const STORM = tone([0xbcc65a, 0x838f34, 0x38452a, 0xe8f08a, 0xc4d46a, 0x55602c, 1.1, 1.45, 0.3, 0.5, 0.45, 3, 30, 0.2, 0.2, 0, 0]);

const COLORS = ['horizon', 'mid', 'top', 'sun', 'hemiSky', 'hemiGround'] as const, NUMS = ['sunI', 'hemiI', 'envI', 'rimI', 'fillI', 'near', 'far', 'shade', 'day', 'az', 'el'] as const;
/** bảng màu lúc `clock`, pha bão; ghi vào `out`, không cấp phát */
export function toneAt(clock: number, storm: number, out: Tone): Tone {
  let i = 0;
  while (i < KEYS.length - 2 && clock > KEYS[i + 1][0]) i++;
  const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1], k = THREE.MathUtils.smoothstep(clock, t0, t1);
  for (const n of COLORS) out[n].copy(a[n]).lerp(b[n], k);
  for (const n of NUMS) out[n] = a[n] + (b[n] - a[n]) * k;
  if (storm > 0) {
    // đêm bão thì tối theo, không sáng rực hơn trời đêm
    const dim = 1 - 0.55 * THREE.MathUtils.smoothstep(out.day, 0.3, 0) ;
    for (const n of COLORS) out[n].lerp(TMP.copy(STORM[n]).multiplyScalar(dim), storm);
    for (const n of NUMS) if (n !== 'az' && n !== 'el') out[n] += (STORM[n] - out[n]) * storm;
  }
  return out;
}
const TMP = new THREE.Color();
export const newTone = (): Tone => toneAt(0.3, 0, tone([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]));

export function createDome(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms: { ...SKY, uT: U.t, uNight: U.night, uStorm: U.storm }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.)).xyww; }',
    fragmentShader: `uniform vec3 horizon, mid, top, sun, dir; uniform float uT, uNight, uStorm, day, flash; varying vec3 vD;
float hash(vec3 g){ return fract(sin(dot(g, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(vec3(i, 1.)), hash(vec3(i + vec2(1,0), 1.)), f.x), mix(hash(vec3(i + vec2(0,1), 1.)), hash(vec3(i + vec2(1,1), 1.)), f.x), f.y); }
vec3 aurora(float az, float y){
  float w = .07 * sin(az * 3. + uT * .13) + .035 * sin(az * 7. - uT * .21);
  float up = y - (.2 + w);
  float band = smoothstep(-.015, .02, up) * exp(-max(up, 0.) * 7.);
  float ray = .82 + .18 * sin(az * 23. + sin(az * 7. + uT * .5) * 4.) * sin(az * 9. - uT * .3);
  return (vec3(.12, .9, .6) * band + vec3(.45, .2, .9) * band * smoothstep(.04, .2, up) * 2.) * ray;
}
void main(){
  vec3 d = normalize(vD); float y = d.y;
  // dưới chân trời tô đúng màu sương để mép đất cong không lộ
  vec3 c = mix(horizon, mid, smoothstep(.0, .2, y)); c = mix(c, top, smoothstep(.14, .62, y));
  float s = max(dot(d, dir), 0.), clear = 1. - uStorm, az = atan(d.z, d.x);
  c += sun * (pow(s, 6.) * .22 + pow(s, 60.) * .5) * (1. - .55 * uNight) * smoothstep(-.08, .06, y) * clear;
  c += sun * smoothstep(.9990, .9994, s) * (2.2 - .9 * uNight) * clear;
  // cực quang ở nửa trời phía -Z
  if (uNight > 0.) c += aurora(az, y) * uNight * uNight * uNight * clear * .42 * smoothstep(.2, -.6, d.z);
  // mây mỏng kéo ngang; bão thì dày, cuộn nhanh
  vec2 q = vec2(az * 3.2 + uT * mix(.006, .12, uStorm), y * mix(24., 11., uStorm));
  float cl = noise(q) * .65 + noise(q * vec2(2.7, 2.1) + 7.) * .35;
  float band = smoothstep(.56 - .2 * uStorm, .66, cl) * smoothstep(.015, .07, y) * (1. - smoothstep(.2 + .5 * uStorm, .34 + .6 * uStorm, y)) * smoothstep(0., .25, abs(abs(az) - 3.14159));
  vec3 cloud = mix(mix(mix(vec3(1., .66, .62), vec3(1., .99, .96), day * day), vec3(.24, .22, .52), uNight) + sun * pow(s, 4.) * .25, top * .7, uStorm);
  c = mix(c, cloud, band * (.55 + .2 * uStorm));
  // sao: thưa lúc hoàng hôn, đầy dần về đêm
  vec3 p = d * 130., g = floor(p), f = fract(p) - .5; float h = hash(g);
  float star = step(.975 - .012 * uNight, h) * smoothstep(.2, .04, length(f)) * (.7 + .3 * sin(uT * (1. + h * 3.) + h * 90.));
  c += star * (.4 + 1.6 * fract(h * 57.)) * smoothstep(.05, .35, y) * (.18 + .82 * uNight) * (1. - band) * (1. - smoothstep(.2, .6, day)) * clear;
  c += vec3(.9, 1., .7) * flash * (.4 + cl) * smoothstep(-.05, .2, y);
  gl_FragColor = vec4(c, 1.);
}`,
  }));
  dome.frustumCulled = false; dome.renderOrder = 100; // sau cùng trong lượt vẽ vật đặc, nằm ở mặt cắt xa: chỉ tô chỗ còn trống
  return dome;
}

/** tên node, phương vị (rad, 0 = -Z, dương = về +X), độ cao (rad), đường kính trên trời (ở quãng 100), nghiêng */
const PLANETS: readonly [string, number, number, number, number, number][] = [
  ['planetRing', 0.5, 0.3, 30, 0.42, -0.3], ['planetLava', -0.55, 0.42, 7, 0.3, 0.1], ['moon', 1.25, 0.55, 5, 0.1, 0],
];

/** Hành tinh ở vô cực: bỏ tịnh tiến của camera nên không uốn cong, không parallax; nắng chiếu đúng phía; ban ngày và sát chân trời thì chìm vào trời. */
export async function loadPlanets(): Promise<THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>> {
  const gltf = await loadGltf('/models/homebound/sky.glb').catch(() => null);
  const all: THREE.BufferGeometry[] = [];
  for (const [name, az, el, size, tilt, roll] of PLANETS) {
    const node = gltf?.scene.getObjectByName(name);
    const parts = node ? bake(node) : [block(1, 0.8, name === 'planetLava' ? 0x8a3b52 : 0xe0a070)];
    const at = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(100);
    const m = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0.5, roll)), new THREE.Vector3(size, size, size));
    // model đặt gốc ở đáy, đường kính 1: dời tâm về gốc trước khi xoay
    const box = new THREE.Box3();
    for (const g of parts) { g.computeBoundingBox(); box.union(g.boundingBox!); }
    const c = box.getCenter(new THREE.Vector3());
    for (const g of parts) all.push(g.translate(-c.x, -c.y, -c.z).applyMatrix4(m));
  }
  const geo = mergeGeometries(all)!;
  for (const g of all) g.dispose();
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexColors: true, uniforms: { ...SKY, uNight: U.night, uStorm: U.storm },
    vertexShader: `varying vec3 vC, vN, vD; void main(){ vC = color; vN = normal; vD = normalize(position);
  vec4 v = vec4(mat3(viewMatrix) * position, 1.); gl_Position = projectionMatrix * v;
  // luôn nằm sau mọi thứ trong cảnh nhưng vẫn tự che đúng
  gl_Position.z = gl_Position.w * (.9999 + (-v.z) * 2e-7); }`,
    fragmentShader: `uniform vec3 dir, horizon, mid; uniform float uStorm, day; varying vec3 vC, vN, vD;
void main(){ float k = smoothstep(-.15, .65, dot(normalize(vN), dir));
  vec3 c = vC * mix(vec3(.3, .22, .55), vec3(1.25, 1.02, .9), k);
  vec3 air = mix(horizon, mid, smoothstep(0., .25, vD.y));
  c = mix(c, air, min(1., .16 + .45 * day * day + .6 * (1. - smoothstep(.02, .3, vD.y)) + uStorm));
  gl_FragColor = vec4(c, 1.); }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
