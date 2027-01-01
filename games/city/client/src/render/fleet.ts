// Xe tỷ lệ thật (`looks=b|c`): vật liệu sơn bóng, kính, đèn, bánh quay. Hình nướng ở tools/bake-xe.mjs.
import * as THREE from 'three';
import { SPECS, type RealCar } from '../drive.ts';
import type { Sim } from '../sim.ts';
import { U, type Kit } from './gfx.ts';
import { Herd, herded, type Field } from './herd.ts';
import { paint } from './paint.ts';
import { beamMaterial } from './traffic.ts';

/** loại mặt ở `_tag.x`, trùng với tools/xe-luoi.mjs */
const TURN = 'vec3 turn(vec3 v) { float c = cos(iA.w), s = sin(iA.w); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }';
/** bánh: lăn quanh trục X ở tâm `_hub`, bánh trước bẻ lái quanh trục Y. iC.x góc lăn tính theo mét đường, iC.y góc lái, iC.z tốc độ.
    Xe ngựa: càng và ngựa xoay quanh trục trước (gốc 0). Chân ngựa uốn theo độ cao nên không cần xương: bàn chân đứng yên trên đất trong 62% nhịp, rồi co gối đưa lên; nhịp tính theo mét đường nên không trượt. */
const ROLL = `vec3 roll(vec3 p, float pivot) { float g = _tag.y; if (g < .5) return p; vec3 h = _hub * pivot; float c, s;
  if (g < 2.5 || g > 7.5) { float a = iC.x / max(_hub.y, .1); c = cos(a); s = sin(a); p -= h; p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); if (g > 1.5 && g < 2.5) { c = cos(iC.y); s = sin(iC.y); p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); } p += h; }
  else if (g > 3.5) { float hind = step(5.5, g), u = fract(iC.x / 1.7 + (g < 4.5 ? .25 : g < 5.5 ? .75 : g < 6.5 ? 0. : .5)), go = clamp(iC.z * 2., 0., 1.), w = clamp((u - .62) / .38, 0., 1.), k = u < .62 ? 1. - 2. * u / .62 : 2. * smoothstep(0., 1., w) - 1., H = _hub.y, leg = (1. - smoothstep(H - .45, H - .02, position.y)) * smoothstep(.02, .12, abs(position.x)), a = -atan(k * .5 / H) * go * leg, b = sin(w * 3.1416) * go * mix(1.05, -.6, hind) * (1. - smoothstep(H * .52 - .09, H * .52 + .09, position.y));
    vec2 q = p.yz, n = vec2(H * .52, _hub.x) * pivot, o = vec2(H, _hub.z) * pivot; q -= n; q = vec2(cos(b) * q.x - sin(b) * q.y, sin(b) * q.x + cos(b) * q.y) + n - o; a += sin(w * 3.1416) * go * mix(-.12, .22, hind) * leg; q = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y); q.x *= mix(1., 1. / cos(a), pivot * (1. - step(.001, w))); p.yz = q + o; }
  if (g > 2.5) { c = cos(iC.y); s = sin(iC.y); p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); } return p; }`;
/** màu sơn xe hay gặp ở Mỹ, trắng đen xám bạc chiếm quá nửa */ export const PAINTS = [0xe8e9ea, 0x17191d, 0x6d727a, 0xb4b9c0, 0x23406e, 0x9c1f1f, 0x2c4a3c, 0x8a7a62, 0x3f7fb0, 0xd9d2c0].map((h) => new THREE.Color(h));
/** màu lông ngựa: hạt dẻ, nâu đỏ, đen, xám, vàng cát */ export const COATS = [0x7a5a44, 0x5a3a2a, 0x37322f, 0xb4b0a8, 0xa58a66].map((h) => new THREE.Color(h));
const WHITE = [new THREE.Color(1, 1, 1)], paletteOf = (s: { name: string; dyed: boolean }) => (s.name === 'wagon' || s.name === 'horse' ? COATS : s.dyed ? PAINTS : WHITE);
/** mức c: chữ lấy theo uv, còn vân đèn, ghế sau kính, bụi, lốp lặp theo vị trí trên xe */
const SKIN = `if (kind(11.) || (kind(10.) && vText > .5)) { vec4 t = texture2D(uSkin, vUvC); if (kind(11.) && vText < .5) { // biển số: ba chữ, một quãng, bốn số, bốc theo số hiệu xe
      vec2 p = vUvC * vec2(4., 6.), g = vec2((p.x - .06) / .88 * 7.6, (p.y - .27) / .66), d = vec2(length(vec2(dFdx(g.x), dFdy(g.x))), length(vec2(dFdx(g.y), dFdy(g.y)))); if (g.x > 3.3) g.x -= .6; float n = floor(g.x); if (n > -.5 && n < 6.5 && g.y > 0. && g.y < 1. && !(g.x > 3. && p.x < .47)) { float h = fract(sin((vPlate + 1.) * 12.9898 + n * 78.233) * 43758.5453), i = n < 2.5 ? 10. + floor(h * 18.) : floor(h * 10.); vec4 q = textureGrad(uSkin, vec2((i + fract(g.x)) * 36., 450. + g.y * 60.) / vec2(1024., 768.), vec2(d.x * 36. / 1024., 0.), vec2(0., d.y * 60. / 768.)); t = vec4(mix(t.rgb, q.rgb / max(q.a, .01), q.a), 1.); } }
    if (t.a < .5) discard; diffuseColor.rgb = t.rgb * mix(.5, 1., vAo); }
  else if (!kind(10.)) { vec2 side = abs(vOwnN.x) > .6 ? vOwn.zy : abs(vOwnN.y) > .75 ? vOwn.xz : vOwn.xy; float cell = kind(2.) || kind(3.) || kind(8.) || kind(4.) ? 0. : kind(5.) ? 1. : kind(7.) ? 3. : 2.; vec2 k = cell < .5 ? vec2(5.) : cell < 1.5 ? vec2(.95, 1.9) : cell > 2.5 ? vec2(2.) : vec2(1.3), q = side * k; if (cell > .5 && cell < 1.5) q.y = clamp((vOwn.y - vText * .02) * 1.9, .02, .98);
    vec2 f = fract(q); f.y = 1. - f.y; vec3 t = textureGrad(uSkin, (vec2(cell * 256., 512.) + 2. + f * 252.) / vec2(1024., 768.), vec2(length(dFdx(vOwn)) * k.x * .246, 0.), vec2(0., length(dFdy(vOwn)) * k.y * .328)).rgb;
    if (cell > .5 && cell < 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, t * 1.3, .9); else if (cell > 1.5) { diffuseColor.rgb *= kind(1.) ? .93 + .16 * t : .5 + t; if (kind(1.)) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .17, .13), smoothstep(.55, .2, vOwn.y) * .9 * t.r); } else diffuseColor.rgb *= .45 + .85 * t; }`;
export const STRIDE = 12, ATTRS = [['iA', 0], ['iB', 4], ['iC', 8]] as const;
/** iA: x, y, z, hướng; iB: màu sơn, cờ (1 phanh, 2 hú còi, 4 xi nhan trái, 8 phải); iC: quãng đã lăn, góc lái, tốc độ, số hiệu xe (để ra biển số) */
export function carPaint(map: THREE.Texture | null = null): THREE.MeshStandardMaterial {
  const m = paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 }), {
    key: `xe${map ? '-c' : '-b'}`, vivid: 1, pars: `attribute vec4 iA, iB, iC; attribute vec3 _hub; uniform float uTime; ${TURN} ${ROLL} varying vec4 vLamp; flat varying float vKind; varying float vAo; varying vec3 vOwn; ${map ? 'varying vec2 vUvC; flat varying float vText, vPlate; varying vec3 vOwnN;' : ''} flat varying float vGone;`,
    normal: 'vec3 objectNormal = turn(roll(normal, 0.));',
    vertex: `transformed = iA.xyz + turn(roll(position, 1.)); vKind = _tag.x; vAo = _tag.z / 255.; vOwn = position; vColor.rgb *= vColor.rgb; ${map ? '' : 'if (_tag.x > 9.5 && _tag.w > .5) transformed = vec3(0.);'} ${map ? 'vUvC = uv; vText = _tag.w; vPlate = floor(iC.w); vOwnN = normal;' : ''} vGone = fract(iC.w);
  if ((_tag.x > .5 && _tag.x < 1.5) || _tag.x > 11.5) vColor.rgb *= iB.rgb;
  { float f = mod(iB.w, 16.), off = step(15.5, iB.w), /* xe đậu thì tắt đèn */ brake = mod(f, 2.), siren = step(1.5, mod(f, 4.)), left = step(3.5, mod(f, 8.)), right = step(7.5, f), beat = sin(uTime * 9.4 + iA.x), blink = step(0., sin(uTime * 8.2 + iA.z)); vLamp = vec4(0.);
    if (_tag.x > 1.5 && _tag.x < 2.5) vLamp = vec4(1., .93, .78, 2.4); else if (_tag.x > 2.5 && _tag.x < 3.5) vLamp = vec4(1., .03, .01, .55 + brake * 2.4);
    else if (_tag.x > 3.5 && _tag.x < 4.5) { float on = _tag.w > .5 ? max(beat, 0.) : max(-beat, 0.); vLamp = vec4(vColor.rgb / max(max(vColor.r, vColor.g), max(vColor.b, .01)), on * siren * 7.); }
    else if (_tag.x > 7.5 && _tag.x < 8.5) vLamp = vec4(1., .42, .05, blink * (position.x > 0. ? left : right) * 5.); else if (_tag.x > 9.5 && _tag.x < 10.5) vLamp = vec4(vColor.rgb, 1.1); vLamp.w *= 1. - off; }`,
    fragPars: `varying vec4 vLamp; flat varying float vKind; varying float vAo; varying vec3 vOwn; ${map ? 'varying vec2 vUvC; flat varying float vText, vPlate; varying vec3 vOwnN; uniform sampler2D uSkin;' : ''} flat varying float vGone;
bool kind(float k) { return abs(vKind - k) < .5; }`,
    frag: `if (vGone > .001 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) < vGone * 1.02) discard; /* xe tới bến thì tan dần, vì bản đồ chưa có chỗ đậu */ diffuseColor.rgb *= mix(.32, 1., vAo);
  // thấu kính: gân dọc và chụp phản quang, tính theo vị trí nên không cần ảnh
  if (kind(2.) || kind(3.) || kind(8.)) { float d = max(length(cameraPosition - vAt) * .004, .0004), rib = smoothstep(.3, .7, abs(fract(vOwn.x * 42.) * 2. - 1.)) * clamp(.004 / d, 0., 1.); diffuseColor.rgb *= mix(1., .62, rib) * (kind(2.) ? .55 + .45 * smoothstep(0., .5, abs(fract(vOwn.x * 5.2 + .2) * 2. - 1.)) : .85); }
  ${map ? SKIN : ''}`,
    snow: '.55', glow: `totalEmissiveRadiance += vLamp.rgb * vLamp.w * (vLamp.w > 2.95 ? 1. : max(uNight, .03));
  if (uRim > 0. && uNight > .01) { vec3 n = normalize(vNormal); float up = max((vec4(n, 0.) * viewMatrix).y, 0.), f = pow(1. - abs(dot(n, normalize(vViewPosition))), 2.5); totalEmissiveRadiance += uRim * uNight * (vec3(.2, .25, .36) * f + vec3(.03, .037, .055) * (.35 + up)) * mix(.3, 1., vAo); } // trời đêm hắt lên nóc và viền xe, để xe sẫm tách khỏi mặt đường`,
  });
  const base = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => {
    base(s, r); if (map) s.uniforms.uSkin = { value: map };
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `float roughnessFactor = kind(1.) ? .34 : kind(5.) ? .08 : kind(6.) ? .24 : kind(2.) || kind(3.) || kind(8.) || kind(4.) ? .18 : .78;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kind(6.) ? .75 : 0.;')
      // lớp bóng: trời, đường chân trời có nhà, mặt đường soi lên sơn và kính. Tính thẳng nên mức `low` cũng có
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if (kind(1.) || kind(5.) || kind(6.) || kind(2.)) {
    vec3 R = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix); float nv = saturate(dot(normal, geometryViewDir)), F = pow(1. - nv, 5.);
    float town = .1 + .05 * sin(atan(R.x, R.z) * 5. + 1.) + .03 * sin(atan(R.x, R.z) * 13.); vec3 low = fogColor, top = hemisphereLights[0].skyColor / max(max(hemisphereLights[0].skyColor.r, hemisphereLights[0].skyColor.g), max(hemisphereLights[0].skyColor.b, .001)) * max(low.b, .02);
    vec3 sky = mix(low, top, smoothstep(.05, .7, R.y)), ground = low * .16; float soft = kind(5.) ? .05 : .12; vec3 back = mix(ground, mix(low * .38, sky, smoothstep(town - soft, town + soft, R.y)), smoothstep(-soft, soft * .5, R.y));
    float f0 = kind(5.) ? .1 : kind(6.) ? .5 : .045; reflectedLight.indirectSpecular += back * (f0 + (1. - f0) * F) * mix(.5, 1., vAo) * (kind(5.) ? 1. : .85); }`);
  };
  m.customProgramCacheKey = () => `${key()}|xe`; return m;
}
export async function carSkin(): Promise<THREE.Texture> { const t = await new THREE.TextureLoader().loadAsync('/games/city/assets/xe/c.webp'); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t; }
export function carDepth(): THREE.MeshDepthMaterial { const d = new THREE.MeshDepthMaterial(); d.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iA, iC; attribute vec4 _tag; attribute vec3 _hub; ${TURN} ${ROLL}`).replace('#include <begin_vertex>', 'vec3 transformed = iA.xyz + turn(roll(position, 1.));'); }; d.customProgramCacheKey = () => 'city-depth-xe'; return d; }
/** một lưới lặp dùng chung bố cục iA, iB, iC */
export function fleetMesh(name: string, base: THREE.BufferGeometry, m: THREE.Material, count: number) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(count * STRIDE), STRIDE); buf.setUsage(THREE.DynamicDrawUsage); for (const [k, o] of ATTRS) g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, o)); g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, m); mesh.name = name; mesh.frustumCulled = false; return { mesh, g, buf, a: buf.array as Float32Array, n: 0 };
}

const LAYOUT: Field[] = [['position', 3, 'f32', false], ['normal', 4, 'i8', true], ['color', 4, 'u8', true], ['_tag', 4, 'u8', false], ['_hub', 3, 'f32', false], ['uv', 2, 'u16', true]];
/** cỡ trên màn hình (điểm ảnh, tính cho 4,6 m) để đổi bậc */ const PX = [200, 92, 34, 13], FAR = 4;
/** Bậc xa nhất: thân và khoang, hai khối hộp, 20 tam giác. Cỡ, màu, loại mặt lấy theo diện tích từ bậc 3 nên đổi bậc không thấy xe đổi màu. */
function crude(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const P = g.attributes.position, C = g.attributes.color, T = g.attributes._tag, I = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), top = (() => { let y = 0; for (let i = 0; i < P.count; i++) y = Math.max(y, P.getY(i)); return y; })(), mid = top * 0.58, tall = top > 2.1, pos: number[] = [], nor: number[] = [], col: number[] = [], tag: number[] = [], idx: number[] = [];
  const half = (up: boolean) => { const box = new THREE.Box3(), by = new Map<number, [number, number, number, number]>(); for (let t = 0; t < I.count; t += 3) { const [i, j, k] = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, j); c.fromBufferAttribute(P, k); const y = (a.y + b.y + c.y) / 3; if (T.getY(i) > 0.5 || (up ? y < mid : y > mid && !tall)) continue; box.expandByPoint(a).expandByPoint(b).expandByPoint(c); const s = b.clone().sub(a).cross(c.clone().sub(a)).length(), q = Math.round(T.getX(i)), kind = q === 1 || q > 11 ? 1 : q === 5 ? 5 : 0, w = by.get(kind) ?? [0, 0, 0, 0]; w[0] += s; w[1] += C.getX(i) * s; w[2] += C.getY(i) * s; w[3] += C.getZ(i) * s; by.set(kind, w); } return { box, by }; };
  const put = (box: THREE.Box3, y0: number, y1: number, look: (top: boolean) => [number, [number, number, number, number]]) => { const { min: m, max: x } = box, F: [number[], number[][]][] = [[[1, 0, 0], [[x.x, y0, x.z], [x.x, y0, m.z], [x.x, y1, m.z], [x.x, y1, x.z]]], [[-1, 0, 0], [[m.x, y0, m.z], [m.x, y0, x.z], [m.x, y1, x.z], [m.x, y1, m.z]]], [[0, 0, 1], [[m.x, y0, x.z], [x.x, y0, x.z], [x.x, y1, x.z], [m.x, y1, x.z]]], [[0, 0, -1], [[x.x, y0, m.z], [m.x, y0, m.z], [m.x, y1, m.z], [x.x, y1, m.z]]], [[0, 1, 0], [[m.x, y1, x.z], [x.x, y1, x.z], [x.x, y1, m.z], [m.x, y1, m.z]]]]; for (const [n, q] of F) { const k = pos.length / 3, [kind, w] = look(n[1] > 0); for (const v of q) { pos.push(...v); nor.push(...n); col.push(w[1] / w[0], w[2] / w[0], w[3] / w[0], 1); tag.push(kind, 0, 235, 0); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); } };
  const lo = half(false), hi = half(true), most = (m: typeof lo.by, no5 = false) => [...m].filter(([k]) => !no5 || k !== 5).sort((p, q) => q[1][0] - p[1][0])[0] ?? [...m][0]; put(lo.box, 0.24, tall ? top : mid, () => most(lo.by, true)); if (!tall && hi.by.size) put(hi.box, mid, top, (roof) => (roof ? most(lo.by, true) : hi.by.has(5) ? [5, hi.by.get(5)!] : most(hi.by)));
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); o.setAttribute('_tag', new THREE.Float32BufferAttribute(tag, 4)); o.setIndex(idx); return o;
}
/** Cùng giao diện với `buildTraffic`, cho xe cỡ thật của drive.ts */
/** Trần tam giác của xe đậu, kể cả bóng, đơn vị nghìn: đứng giữa hai hàng xe đậu thì lùi bậc dần cho vừa. `k`: đang lùi mấy lần */ export const PARKED = { cap: Infinity, k: 1 };
export interface Parked { x: number; z: number; yaw: number; kind: number; paint: number }
export function buildFleet(kit: Kit, count: number, skin: THREE.Texture | null, /** xe đậu ven đường, đứng yên; trang sống thay từng chỗ khi xe ra vào ô */ parked: readonly (Parked | null)[] = [], /** nhiều nhất mấy chỗ */ stalls = parked.length) {
  const group = new THREE.Group(), LODS = [0, 1, 2, 3, FAR], names = ['iA', 'iB', 'iC'], /** kiểu chưa nạp hình thì không vẽ: ngựa ở thời chưa dùng tới, tốp người chạy bộ */ seen = SPECS.map((s) => kit.has(`${s.name}~3`)), hulls = new Map(LODS.flatMap((l) => SPECS.filter((_, i) => seen[i]).map((s) => [`${s.name}~${l}`, l === FAR ? (s.name === 'party' || s.name === 'barrow' ? kit.get(`${s.name}~3`)!.clone() : crude(kit.get(`${s.name}~3`)!)) : kit.get(`${s.name}~${l}`)!] as const))), /** một tam giác rỗng: xe đậu ở bậc xa nhất thì thôi đổ bóng */ none = hulls.get(`${SPECS[0].name}~${FAR}`)!.clone(), herd = new Herd('xe', (none.setIndex([0, 0, 0]), new Map([...hulls, ['trống', none]])), LAYOUT, herded(carPaint(skin), names), herded(carDepth(), names), Math.max(64, count + stalls), 3), shape = LODS.map((l) => SPECS.map((s, i) => (seen[i] ? herd.shape(`${s.name}~${l}`) : -1))), tri = LODS.map((l) => SPECS.map((s, i) => (seen[i] ? hulls.get(`${s.name}~${l}`)!.index!.count / 3 : 0))); group.add(herd); const blank = herd.shape('trống');
  const quad = new THREE.PlaneGeometry(2, 2); quad.deleteAttribute('uv'); quad.deleteAttribute('normal'); const beam = fleetMesh('đèn pha trên đường', quad, beamMaterial(true), count); beam.mesh.renderOrder = 4; group.add(beam.mesh);
  const vp = new THREE.Matrix4(), stats = { drawn: 0, lod: [0, 0, 0, 0, 0], ms: 0, /** tam giác kể cả bóng: xe chạy, xe đậu */ tris: [0, 0] }, at = new Float32Array(count * 3), lod = new Int8Array(count + stalls).fill(FAR), dyes = SPECS.map(paletteOf);
  return {
    group, stats, at,
    update(sim: Sim, t: number, camera: THREE.PerspectiveCamera, px: number, near: number, _big: number) {
      const t0 = performance.now(), e = vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, u = Math.min(1, Math.max(0, 1 - (sim.carTime - t) / sim.DT)), u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2, night = U.uNight.value > 0.02;
      herd.begin(); beam.n = 0; stats.lod.fill(0); stats.tris.fill(0);
      for (const c of sim.fleet as RealCar[]) {
        const s0 = c.pv * sim.DT, s1 = c.v * sim.DT, x = h0 * c.px + h1 * Math.sin(c.pyaw) * s0 + h2 * c.x + h3 * Math.sin(c.yaw) * s1, z = h0 * c.pz + h1 * Math.cos(c.pyaw) * s0 + h2 * c.z + h3 * Math.cos(c.yaw) * s1, yaw = c.pyaw + Math.atan2(Math.sin(c.yaw - c.pyaw), Math.cos(c.yaw - c.pyaw)) * u; at[c.id * 3] = x; at[c.id * 3 + 1] = yaw; at[c.id * 3 + 2] = z; if (!seen[c.kind] || c.bare) continue;
        const w = e[3] * x + e[11] * z + e[15], cx = e[0] * x + e[8] * z + e[12], cy = e[1] * x + e[9] * z + e[13], pad = 22; if (w < 0.1 || Math.abs(cx) > w + pad || Math.abs(cy) > w + pad) continue;
        const h = (4.6 * px) / w; let l = 0; while (l < FAR && h < (PX[l] / near) * (lod[c.id] > l ? 1.04 : 0.96)) l++; lod[c.id] = l; stats.lod[l]++; stats.tris[0] += tri[l][c.kind] + tri[Math.min(FAR, l + 1)][c.kind];
        /* bóng dùng hình thô hơn một bậc */ const S = SPECS[c.kind], k = herd.take(shape[l][c.kind], shape[Math.min(FAR, l + 1)][c.kind]), D = dyes[c.kind], p = D[Math.floor(c.paint * D.length)], a = herd.a; if (k < 0) continue; a[k] = x; a[k + 1] = (c.plift ?? 0) + ((c.lift ?? 0) - (c.plift ?? 0)) * u; a[k + 2] = z; a[k + 3] = yaw; a[k + 4] = p.r; a[k + 5] = p.g; a[k + 6] = p.b; a[k + 7] = (c.brake ? 1 : 0) + (c.siren ? 2 : 0) + (c.blink > 1 ? 12 : c.blink < 0 ? 4 : c.blink > 0 ? 8 : 0); a[k + 8] = c.proll + (c.roll - c.proll) * u; a[k + 9] = S.name === 'horse' ? 0 : c.psteer + (c.steer - c.psteer) * u; a[k + 10] = c.pv + (c.v - c.pv) * u; a[k + 11] = c.id + (c.gone ?? 0) * 0.99;
        if (night && S.name !== 'wagon' && S.name !== 'horse' && S.name !== 'party' && S.name !== 'barrow' && !c.lift) { const j = beam.n++ * STRIDE, b = beam.a, f = c.siren ? 0 : S.len / 2 - 2.3; b[j] = x + Math.sin(yaw) * f; b[j + 1] = 0; b[j + 2] = z + Math.cos(yaw) * f; b[j + 3] = yaw; b[j + 7] = c.siren ? 2 : 0; }
      }
      const pk = near / PARKED.k; parked.forEach((c, i) => { if (!c) return; const w = e[3] * c.x + e[11] * c.z + e[15], pad = 9; if (w < 0.1 || Math.abs(e[0] * c.x + e[8] * c.z + e[12]) > w + pad || Math.abs(e[1] * c.x + e[9] * c.z + e[13]) > w + pad) return; const h = (4.6 * px) / w, q = count + i; let l = 0; while (l < FAR && h < (PX[l] / pk) * (lod[q] > l ? 1.04 : 0.96)) l++; lod[q] = l; stats.lod[l]++; stats.tris[1] += tri[l][c.kind] + (l === FAR ? 1 : tri[l + 1][c.kind]); const k = herd.take(shape[l][c.kind], l === FAR ? blank : shape[l + 1][c.kind]), D = dyes[c.kind], p = D[Math.floor(c.paint * D.length)], a = herd.a; if (k < 0) return; a[k] = c.x; a[k + 1] = 0; a[k + 2] = c.z; a[k + 3] = c.yaw; a[k + 4] = p.r; a[k + 5] = p.g; a[k + 6] = p.b; a[k + 7] = 16; a[k + 8] = i; a[k + 9] = (c.paint - 0.5) * 0.3; a[k + 10] = 0; a[k + 11] = q; });
      { const over = stats.tris[1] / (PARKED.cap * 1000); if (over > 1.12) PARKED.k = Math.min(5, PARKED.k * Math.sqrt(over)); else if (over > 1) PARKED.k = Math.min(5, PARKED.k * 1.03); else if (over < 0.8) PARKED.k = Math.max(1, PARKED.k / 1.02); }
      herd.end(); stats.drawn = herd.n; beam.g.instanceCount = beam.n; if (beam.n) { beam.buf.clearUpdateRanges(); beam.buf.addUpdateRange(0, beam.n * STRIDE); beam.buf.needsUpdate = true; }
      stats.ms = performance.now() - t0;
    },
  };
}
