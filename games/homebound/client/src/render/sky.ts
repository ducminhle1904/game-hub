// Trời hoàng hôn tới đêm: vòm chuyển màu, sao, mây mỏng, quầng nắng, và ba hành tinh từ sky.glb.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { U, bake, block } from './materials.ts';

/** hướng tới mặt trời (đêm là trăng): bên trái lối mòn, thấp cho bóng dài */
export const SUN = new THREE.Vector3(-0.72, 0.62, 0.22).normalize();

/** [hoàng hôn, đêm] */
export const TONES = {
  horizon: [new THREE.Color(0xf7a58e), new THREE.Color(0x4a3f92)], mid: [new THREE.Color(0xc77bb4), new THREE.Color(0x262a68)],
  top: [new THREE.Color(0x3a418f), new THREE.Color(0x0e1440)], sun: [new THREE.Color(0xffd6aa), new THREE.Color(0xbac4ff)],
  hemiSky: [new THREE.Color(0xa79cff), new THREE.Color(0x9092d8)], hemiGround: [new THREE.Color(0x6f8a5c), new THREE.Color(0x45466a)],
};

export function createDome(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const u = { horizon: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, top: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: SUN }, uT: U.t, uNight: U.night };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); }',
    fragmentShader: `uniform vec3 horizon, mid, top, sun, dir; uniform float uT, uNight; varying vec3 vD;
float hash(vec3 g){ return fract(sin(dot(g, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(vec3(i, 1.)), hash(vec3(i + vec2(1,0), 1.)), f.x), mix(hash(vec3(i + vec2(0,1), 1.)), hash(vec3(i + vec2(1,1), 1.)), f.x), f.y); }
void main(){
  vec3 d = normalize(vD); float y = d.y;
  // dưới chân trời tô đúng màu sương để mép đất cong không lộ
  vec3 c = mix(horizon, mid, smoothstep(.0, .2, y)); c = mix(c, top, smoothstep(.14, .62, y));
  float s = max(dot(d, dir), 0.);
  c += sun * (pow(s, 6.) * .22 + pow(s, 60.) * .5) * (1. - .55 * uNight) * smoothstep(-.08, .06, y);
  c += sun * smoothstep(.9990, .9994, s) * (2.2 - .9 * uNight);
  // mây mỏng kéo ngang, cạnh gọn kiểu low poly
  float az = atan(d.z, d.x);
  vec2 q = vec2(az * 3.2 + uT * .006, y * 24.);
  float cl = noise(q) * .65 + noise(q * vec2(2.7, 2.1) + 7.) * .35;
  float band = smoothstep(.56, .66, cl) * smoothstep(.015, .07, y) * (1. - smoothstep(.2, .34, y)) * smoothstep(0., .25, abs(abs(az) - 3.14159));
  c = mix(c, mix(vec3(1., .66, .62), vec3(.24, .22, .52), uNight) + sun * pow(s, 4.) * .25, band * .55);
  // sao: thưa lúc hoàng hôn, đầy dần về đêm
  vec3 p = d * 130., g = floor(p), f = fract(p) - .5; float h = hash(g);
  float star = step(.975 - .012 * uNight, h) * smoothstep(.2, .04, length(f)) * (.7 + .3 * sin(uT * (1. + h * 3.) + h * 90.));
  c += star * (.4 + 1.6 * fract(h * 57.)) * smoothstep(.05, .35, y) * (.18 + .82 * uNight) * (1. - band);
  gl_FragColor = vec4(c, 1.);
}`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -100;
  return dome;
}

/** tên node, phương vị (rad, 0 = -Z, dương = về +X), độ cao (rad), đường kính trên trời (ở quãng 100), nghiêng */
const PLANETS: readonly [string, number, number, number, number, number][] = [
  ['planetRing', 0.5, 0.3, 30, 0.42, -0.3], ['planetLava', -0.55, 0.42, 7, 0.3, 0.1], ['moon', 1.25, 0.55, 5, 0.1, 0],
];

/** Hành tinh ở vô cực: bỏ tịnh tiến của camera nên không uốn cong, không parallax; nắng chiếu đúng phía; sương chỉ phủ phần sát chân trời. */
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
    vertexColors: true, uniforms: { dir: { value: SUN }, uNight: U.night },
    vertexShader: `varying vec3 vC, vN, vD; void main(){ vC = color; vN = normal; vD = normalize(position);
  vec4 v = vec4(mat3(viewMatrix) * position, 1.); gl_Position = projectionMatrix * v;
  // luôn nằm sau mọi thứ trong cảnh nhưng vẫn tự che đúng
  gl_Position.z = gl_Position.w * (.9999 + (-v.z) * 2e-7); }`,
    fragmentShader: `uniform vec3 dir; uniform float uNight; varying vec3 vC, vN, vD;
void main(){ float k = smoothstep(-.15, .65, dot(normalize(vN), dir));
  vec3 c = vC * mix(vec3(.3, .22, .55), vec3(1.25, 1.02, .9), k);
  vec3 air = mix(vec3(.78, .45, .62), vec3(.2, .17, .45), uNight);
  c = mix(c, air, .16 + .6 * (1. - smoothstep(.02, .3, vD.y)));
  gl_FragColor = vec4(c, 1.); }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
