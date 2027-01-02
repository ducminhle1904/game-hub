// Cây cỏ mềm của rừng chương 3: khối lá, đá bo cạnh, dương xỉ, vỏ cây, vân đất. Toàn bộ dựng bằng code, tô màu đỉnh (màu thật do màu từng món nhân vào).
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '@hub/core/math.ts';
import { merge, smoothByAngle } from '@hub/core/render/geometry.ts';
import { round } from '@hub/core/render/round.ts';
import { DETAIL } from './cutaway.ts';

export type Lobe = [x: number, y: number, z: number, r: number];
type Rand = () => number;
const V = () => new THREE.Vector3();
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** đáy tối lạnh, đỉnh sáng ấm (chênh khoảng 1 : 2,2) */
const COLD = new THREE.Color(0.5, 0.6, 0.72), WARM = new THREE.Color(1.34, 1.25, 0.95);

/** nhiễu giá trị mềm -1..1 trong không gian */
function noise3(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), w = smooth(0, 1, z - k);
  const h = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const mix = (a: number, b: number, t: number) => a + (b - a) * t, face = (c: number) => mix(mix(h(i, j, c), h(i + 1, j, c), u), mix(h(i, j + 1, c), h(i + 1, j + 1, c), u), v);
  return mix(face(k), face(k + 1), w) * 2 - 1;
}

function geometry(pos: number[], nor: number[], col: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  return g;
}
const push = (out: number[], v: THREE.Vector3 | THREE.Color) => (v instanceof THREE.Color ? out.push(v.r, v.g, v.b) : out.push(v.x, v.y, v.z));

/** Khối cầu biến dạng theo `shape`, đỉnh hàn lại nên pháp tuyến mượt. */
function ball(detail: number, shape: (u: THREE.Vector3) => THREE.Vector3): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(1, detail);
  ico.deleteAttribute('normal'); ico.deleteAttribute('uv');
  const g = mergeVertices(ico), p = g.attributes.position, u = V();
  for (let i = 0; i < p.count; i++) { const q = shape(u.fromBufferAttribute(p, i).normalize()); p.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** một chiếc lá hình thoi hai mặt mọc ở `at`, nghiêng theo pháp tuyến `n`; mặt sau lùi 2 mm cho khỏi giành nhau với mặt trước */
function blade(pos: number[], nor: number[], col: number[], at: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, size: number, rand: Rand): void {
  const tan = V().set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(n).normalize(), axis = n.clone().multiplyScalar(0.85).add(tan).normalize(), side = V().crossVectors(axis, n).normalize();
  const a = at.clone().addScaledVector(axis, -size * 0.15), b = at.clone().addScaledVector(axis, size), m = at.clone().addScaledVector(axis, size * 0.3), l = m.clone().addScaledVector(side, size * 0.34), r = m.clone().addScaledVector(side, -size * 0.34);
  const back = n.clone().multiplyScalar(-0.002), k = 0.94 + rand() * 0.2, tint = c.clone().multiplyScalar(k), tip = c.clone().multiplyScalar(k * 1.28);
  const face = V().crossVectors(l.clone().sub(a), b.clone().sub(a)).dot(n) > 0 ? [a, l, b, a, b, r] : [a, b, l, a, r, b];
  for (const v of face) { push(pos, v); push(nor, n); push(col, v === b ? tip : tint); }
  for (const i of [0, 2, 1, 3, 5, 4]) { pos.push(face[i].x + back.x, face[i].y + back.y, face[i].z + back.z); push(nor, n); push(col, face[i] === b ? tip : tint); }
}

/** màu theo độ cao trong khối */
const shade = (c: THREE.Color, y: number, lo: number, hi: number) => c.copy(COLD).lerp(WARM, smooth(0, 1, (y - lo) / (hi - lo)));

/** Khối lá mềm: hợp của vài quả cầu, phồng bằng nhiễu tần số thấp, pháp tuyến pha 60% hướng từ tâm khối ra, thêm chùm lá ở viền. */
export function puff(lobes: Lobe[], seed: number, o: { flat?: number; detail: number[]; leaves: number; size: number }): THREE.BufferGeometry {
  const rand = rng(seed), flat = o.flat ?? 0.8, mid = V(), pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color();
  let lo = Infinity, hi = -Infinity, sum = 0;
  for (const [x, y, z, r] of lobes) { const w = r * r * r; mid.addScaledVector(V().set(x, y, z), w); sum += w; lo = Math.min(lo, y - r * flat); hi = Math.max(hi, y + r * flat); }
  mid.divideScalar(sum);
  /** khoảng cách (theo bán kính) tới tâm quả cầu gần nhất khác */
  const other = (p: THREE.Vector3, me: number) => lobes.reduce((m, [x, y, z, r], j) => (j === me ? m : Math.min(m, Math.hypot(p.x - x, (p.y - y) / flat, p.z - z) / r)), 9);
  const swell = (u: THREE.Vector3, [x, y, z, r]: Lobe) => {
    const p = V().set(x + u.x * r, y + u.y * r * flat, z + u.z * r), k = 1 + noise3(p.x * 3 + seed, p.y * 3, p.z * 3) * 0.22;
    return p.set(x + u.x * r * k, y + u.y * r * flat * k, z + u.z * r * k);
  };
  const blend = (p: THREE.Vector3, n: THREE.Vector3) => n.lerp(p.clone().sub(mid).normalize(), 0.6).normalize();
  /** hốc giữa hai quả cầu tối lại */
  const paint = (p: THREE.Vector3, i: number) => shade(c, p.y, lo, hi).multiplyScalar(0.78 + 0.22 * smooth(0.9, 1.35, other(p, i)));
  const p = V(), n = V();
  lobes.forEach((lobe, i) => {
    const g = ball(o.detail[i] ?? o.detail[o.detail.length - 1], (u) => swell(u, lobe)), at = g.attributes.position, nn = g.attributes.normal;
    for (let t = 0; t < at.count; t += 3) {
      // mặt nằm hẳn trong quả khác thì bỏ
      if ([0, 1, 2].every((k) => other(p.fromBufferAttribute(at, t + k), i) < 0.86)) continue;
      for (let k = t; k < t + 3; k++) { p.fromBufferAttribute(at, k); push(pos, p); push(nor, blend(p, n.fromBufferAttribute(nn, k))); push(col, paint(p, i)); }
    }
  });
  for (let k = 0, tries = 0; k < o.leaves && tries < o.leaves * 6; tries++) {
    const i = Math.floor(rand() * lobes.length), u = V().set(rand() * 2 - 1, rand() * 1.5 - 0.35, rand() * 2 - 1);
    if (u.length() > 1 || u.length() < 0.2) continue;
    const at = swell(u.normalize(), lobes[i]);
    if (other(at, i) < 1) continue;
    const out = blend(at, u.clone());
    blade(pos, nor, col, at, out, paint(at, i), o.size * (0.75 + rand() * 0.5), rand); k++;
  }
  return geometry(pos, nor, col);
}

/** Tán cây nạp từ forest.glb (gốc ở tâm tán): làm tròn, hàn pháp tuyến, chuyển màu theo độ cao, thêm chùm lá. */
export function soften(src: THREE.BufferGeometry, o: { budget: number; leaves: number; size: number }, seed = 5): THREE.BufferGeometry {
  /** pháp tuyến phải ngả hẳn theo khối cầu, không thì lộ từng mặt phẳng của model */ const ball = 0.88;
  const g = o.budget ? round(src, { budget: o.budget, crease: 80 }) : smoothByAngle(src, 80), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, rand = rng(seed);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!, a = V(), b = V(), d = V(), m = V(), t = new THREE.Color(), pos: number[] = [], nor: number[] = [], col: number[] = [], area: number[] = [];
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(n, i).lerp(d.copy(a).normalize(), ball).normalize(); n.setXYZ(i, b.x, b.y, b.z);
    shade(t, a.y, min.y, max.y); c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b);
  }
  let total = 0;
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); total += b.fromBufferAttribute(p, i + 1).sub(a).cross(d.fromBufferAttribute(p, i + 2).sub(a)).length(); area.push(total); }
  for (let k = 0, tries = 0; k < o.leaves && tries < o.leaves * 6; tries++) {
    const r = rand() * total, i = area.findIndex((v) => v >= r) * 3;
    let u = rand(), w = rand();
    if (u + w > 1) { u = 1 - u; w = 1 - w; }
    const mix = (out: THREE.Vector3, at: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { out.fromBufferAttribute(at, i).multiplyScalar(1 - u - w); out.addScaledVector(d.fromBufferAttribute(at, i + 1), u).addScaledVector(d.fromBufferAttribute(at, i + 2), w); return out; };
    const at = mix(a, p), out = mix(b, n).normalize();
    if (out.y < -0.35) continue;
    mix(m, c); blade(pos, nor, col, at.clone(), out.clone(), t.setRGB(m.x, m.y, m.z), o.size * (0.75 + rand() * 0.5), rand); k++;
  }
  g.deleteAttribute('uv');
  return merge([g, geometry(pos, nor, col)]);
}

/** Model có vài cụm lá rời (cổng, cây câu đố): cụm nào là lá thì làm mềm quanh tâm của chính nó, gỗ và đèn giữ nguyên. `all`: cụm nào cũng là lá (hình tô trắng). */
export function softenParts(src: THREE.BufferGeometry, o: { budget: number; leaves: number; size: number }, all = false): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src, p = g.attributes.position, c = g.attributes.color, own = Int32Array.from({ length: p.count }, (_, i) => i), at = new Map<string, number>();
  const find = (i: number): number => { while (own[i] !== i) i = own[i] = own[own[i]]; return i; };
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`, j = at.get(k);
    if (j === undefined) at.set(k, i); else own[find(i)] = find(j);
    if (i % 3) own[find(i)] = find(i - 1);
  }
  const lumps = new Map<number, number[]>();
  for (let i = 0; i < p.count; i += 3) { const r = find(i), l = lumps.get(r); if (l) l.push(i); else lumps.set(r, [i]); }
  let big = 0; for (const l of lumps.values()) big = Math.max(big, l.length);
  return merge([...lumps.values()].map((tris, n) => {
    const q = new THREE.BufferGeometry(), mid = V(); let red = 0, green = 0;
    for (const k of ['position', 'normal', 'color']) { const a = g.attributes[k]; q.setAttribute(k, new THREE.Float32BufferAttribute(tris.flatMap((i) => [0, 1, 2].flatMap((e) => [a.getX(i + e), a.getY(i + e), a.getZ(i + e)])), 3)); }
    for (const i of tris) { red += c.getX(i); green += c.getY(i); }
    if (!all && green < red * 1.06) return smoothByAngle(q, 50);
    q.computeBoundingBox(); q.boundingBox!.getCenter(mid);
    const k = Math.max(0.6, tris.length / big);
    return soften(q.translate(-mid.x, -mid.y, -mid.z), { budget: Math.round(o.budget * k), leaves: Math.round(o.leaves * k), size: o.size }, 5 + n).translate(mid.x, mid.y, mid.z);
  }));
}

/** Đá: khối nhiều mặt phẳng lớn, mép bo tròn; mặt ngửa phủ rêu. */
export function stone(r: number, detail: number, seed: number, scale: [number, number, number] = [1, 1, 1]): THREE.BufferGeometry {
  const rand = rng(seed), cuts = [V().set(0, 1, 0), V().set(1, 0.2, 0), V().set(-1, 0.1, 0.2), V().set(0.1, 0.25, 1), V().set(-0.2, 0.15, -1), V().set(0.7, 0.7, 0.5), V().set(-0.6, 0.6, -0.6), V().set(-0.7, 0.5, 0.7), V().set(0.6, 0.4, -0.8), V().set(0, -1, 0)]
    .map((n) => ({ n: n.add(V().set(rand() - 0.5, (rand() - 0.5) * 0.4, rand() - 0.5).multiplyScalar(0.4)).normalize(), d: 0.8 + rand() * 0.2 }));
  return ball(detail, (u) => {
    let s = 1 / 1.08 ** 16;
    for (const c of cuts) s += (Math.max(0, u.dot(c.n)) / c.d) ** 16;
    const k = r * s ** (-1 / 16);
    return V().set(u.x * k * scale[0], u.y * k * scale[1], u.z * k * scale[2]);
  });
}
const MOSS = new THREE.Color(0.62, 1.08, 0.5);
/** tô đá sau khi đã đặt: sáng dần lên, rêu theo pháp tuyến y */
export function mossy(src: THREE.BufferGeometry, top: number): THREE.BufferGeometry {
  const g = smoothByAngle(src, 38);
  const p = g.attributes.position, n = g.attributes.normal, col: number[] = [], c = new THREE.Color(), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = smooth(0.62, 0.9, n.getY(i) + noise3(x * 3.5, y * 3.5, z * 3.5) * 0.22);
    c.setScalar(0.55 + 0.6 * smooth(0, top, y)).lerp(t.copy(MOSS).multiplyScalar(0.95), m * 0.85);
    push(col, c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Bụi dương xỉ: lá cong ba đốt, mũi nhọn, gân sáng ở giữa. */
export function fernClump(fronds: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], rand = rng(5), UP = V().set(0, 1, 0);
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * 6.283 + rand() * 0.5, out = V().set(Math.sin(a), 0, Math.cos(a)), side = V().crossVectors(out, UP), len = 0.8 + rand() * 0.25;
    const rows = ([[0.05, 0.04, 0.04], [0.34, 0.42, 0.17], [0.66, 0.5, 0.13], [1, 0.22, 0]] as const).map(([d, h, w], k) => {
      const m = out.clone().multiplyScalar(d * len).setY(h * len), n = out.clone().multiplyScalar(-0.2 + k * 0.3).add(UP).normalize();
      const rib = new THREE.Color().copy(COLD).lerp(WARM, 0.45 + k * 0.2), edge = rib.clone().multiplyScalar(0.66);
      return [{ p: m.clone().addScaledVector(side, -w).setY(m.y - w * 0.3), n, c: edge }, { p: m, n, c: rib }, { p: m.clone().addScaledVector(side, w).setY(m.y - w * 0.3), n, c: edge }];
    });
    const tri = (v: (typeof rows)[number]) => {
      const front = V().crossVectors(v[1].p.clone().sub(v[0].p), v[2].p.clone().sub(v[0].p)).dot(UP) > 0 ? v : [v[0], v[2], v[1]];
      for (const q of front) { push(pos, q.p); push(nor, q.n); push(col, q.c); }
      for (const q of [front[0], front[2], front[1]]) { pos.push(q.p.x, q.p.y - 0.003, q.p.z); push(nor, q.n); push(col, q.c); }
    };
    for (let k = 0; k < 3; k++) for (const s of [0, 1]) {
      const [p0, q0] = [rows[k][s], rows[k][s + 1]], [p1, q1] = [rows[k + 1][s], rows[k + 1][s + 1]];
      // đốt cuối chụm về mũi: hai điểm mép trùng gân nên mỗi nửa chỉ một tam giác
      if (k === 2) tri([p0, q0, rows[3][1]]); else { tri([p0, q0, q1]); tri([p0, q1, p1]); }
    }
  }
  return geometry(pos, nor, col);
}

/** Thân cây: pháp tuyến mượt, sọc vỏ dọc, chân tối phủ rêu. Gốc thân ở y = 0. */
export function barked(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = smoothByAngle(src, 70), p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), streak = noise3(Math.round(p.getX(i) * 14) * 3.7, y * 0.2, Math.round(p.getZ(i) * 14) * 3.7), base = 1 - smooth(0.1, 2, y + streak * 0.4), k = 1 + streak * 0.34;
    c.setXYZ(i, c.getX(i) * k * (1 - base * 0.52), c.getY(i) * k * (1 - base * 0.26), c.getZ(i) * k * (1 - base * 0.5));
  }
  return g;
}

/** lá mỏng cho nắng xuyên qua (`LEAFY` trong core) */
export function leafy<M extends THREE.Material>(m: M, amount = 0.35): M { (m as M & { defines: Record<string, string> }).defines = { ...(m as M & { defines?: Record<string, string> }).defines, LEAFY: amount.toFixed(2) }; return m; }

/** chỉ mức có cỏ dày (`high`, `ultra`) mới vẽ vân đất */
const SOIL = { get value(): number { return DETAIL.grass >= 1 ? 1 : 0; } };
const SOIL_PARS = /* glsl */ `
uniform float uSoil;
float soilHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soilNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(soilHash(i), soilHash(i + vec2(1, 0)), f.x), mix(soilHash(i + vec2(0, 1)), soilHash(i + vec2(1, 1)), f.x), f.y); }`;
const SOIL_MAIN = /* glsl */ `
if (uSoil > .5) {
  vec2 p = vWp.xz;
  float big = soilNoise(p * .45) * .65 + soilNoise(p * 1.3 + 7.) * .35, fine = soilNoise(p * 5.5);
  // loang ẩm và hạt đất
  diffuseColor.rgb *= mix(vec3(.66, .72, .8), vec3(1.14, 1.1, 1.), smoothstep(.3, .7, big)) * (.9 + fine * .2);
  // sỏi nhỏ: sáng phía trên, viền tối phía dưới
  vec2 c = floor(p * 3.6), d = fract(p * 3.6) - .5 - (vec2(soilHash(c + 3.), soilHash(c + 9.)) - .5) * .5;
  float s = .09 + soilHash(c + 1.) * .1, on = step(.9, soilHash(c)) * smoothstep(.35, .65, big), r = length(d * vec2(1., 1.35));
  diffuseColor.rgb *= 1. - on * .34 * (1. - smoothstep(s, s + .12, length((d - vec2(0., .09)) * vec2(1., 1.35))));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (1.45 - d.y * 1.6), on * (1. - smoothstep(s - .03, s + .02, r)));
  // rễ
  float root = abs(soilNoise(p * .8 + soilNoise(p * 2.1) * .9) - .5);
  diffuseColor.rgb *= 1. - (1. - smoothstep(.006, .05, root)) * smoothstep(.68, .84, soilNoise(p * .23 + 31.)) * smoothstep(.3, .6, soilNoise(p * 1.9)) * .2;
  // lá rụng thưa
  c = floor(p * 2.3 + 17.); d = fract(p * 2.3 + 17.) - .5 - (vec2(soilHash(c + 5.), soilHash(c + 11.)) - .5) * .45;
  float a = soilHash(c + 2.) * 6.283; d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
  float fall = step(.87, soilHash(c + 13.)) * (1. - smoothstep(.8, 1., length(d * vec2(5., 10.))));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(1.65, 1.25, .65), vec3(1.25, 1.35, .75), soilHash(c + 4.)) * (.9 + step(0., d.y) * .25), fall);
}`;
const LEAF_PARS = /* glsl */ `
uniform float uSoil;
vec3 leafHash(vec3 p){ p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`;
const LEAF_MAIN = /* glsl */ `
if (uSoil > .5) {
  // đốm lá: mỗi ô là một chiếc lá sáng tối riêng, mép dưới tối, để khối lá khỏi trơn như bóng bay; chỉ soi 4 ô. Trải theo mặt thật của tam giác (pháp tuyến đã làm tròn thì lệch), không thì mặt đứng bị kéo thành sọc
  vec3 side = abs(cross(dFdx(vWp), dFdy(vWp)));
  vec2 q = (side.y > max(side.x, side.z) ? vWp.xz : vec2(side.x > side.z ? vWp.z : vWp.x, -vWp.y)) * 6.5, c = floor(q), f = fract(q);
  float sum = 0., tone = 0., up = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(i & 1, i >> 1) - step(f, vec2(.5)), at = c + o;
    vec3 h = leafHash(vec3(at, 1.));
    vec2 d = f - o - h.xy;
    // trộn theo trọng số để mép lá mềm, không thành vảy
    float w = exp(-14. * dot(d, d));
    sum += w; tone += w * h.z; up -= w * d.y;
  }
  tone /= sum; up /= sum;
  diffuseColor.rgb *= (.74 + tone * .52) * (1. + clamp(up, -.5, .5) * .34);
}`;
function inject<M extends THREE.Material>(m: M, tag: string, pars: string, main: string): M {
  const patched = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    patched.call(m, s, r);
    s.uniforms.uSoil = SOIL;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${pars}`).replace('#include <color_fragment>', `#include <color_fragment>\n${main}`);
  };
  m.customProgramCacheKey = () => `${key.call(m)}${tag}`;
  return m;
}
/** Bọc vật liệu đất đã vá bởi `patch` (dùng `vWp` của nó); gọi trước `shiny`. */
export function soil<M extends THREE.Material>(m: M): M {
  return inject(m, 'soil', SOIL_PARS, SOIL_MAIN);
}
/** Đốm lá cho vật liệu tán, bụi. */
export function dapple<M extends THREE.Material>(m: M): M {
  return inject(m, 'leaf', LEAF_PARS, LEAF_MAIN);
}
