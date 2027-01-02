// Đất chia mảng trong một BatchedMesh (dày gần lối và nơi đến, mảng khuất thì bỏ), vòng sáng khi có điện, và cỏ 3D quanh camera.
import * as THREE from 'three';
import { clamp, rng, smooth } from '@hub/core/math.ts';
import { CAMP_R, CRATER, POND, RIM, WORLD_R, type MapData } from '../../../shared/map.ts';
import type { V3 } from '../../../shared/types.ts';
import { Culler, FINE, U, patch, solid } from './materials.ts';
import { bend } from './bend.ts';
import { slicer } from './slice.ts';
import { vivid } from '@hub/core/render/env.ts';

const CHUNK = 24, SPAN = 10; // phủ ±240 m: xa hơn chân trời cong nên không bao giờ thấy mép
/** vòng sáng từ ổ cắm (bán kính, độ sáng) và đèn hắt lên đất (x, z, bán kính, độ sáng) */
export const POWER = { wave: { value: new THREE.Vector2(-9, 0) }, pools: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) } };

const C = (h: number) => new THREE.Color(h);
const G = [C(0x2f8466), C(0x55a052), C(0x8fbc4c)], PATH = C(0xc2ae82), YARD = C(0x6fb489), ROCK = [C(0x4f5590), C(0x6a69a2), C(0x8a7fb0)], TOP = C(0x3f8a78);
const noise = (x: number, z: number) => Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13 - 0.4) + 0.5 * Math.sin(x * 0.27 + z * 0.23 + 2) + 0.25 * Math.sin(x * 0.61 - z * 0.53);

/** màu đất (chưa kể lối mòn, shader tô) theo chỗ, độ dốc; cỏ dùng chung để liền một tông */
function tone(map: MapData, x: number, z: number, y: number, slope: number, out: THREE.Color): THREE.Color {
  const n = noise(x, z), m = noise(z * 2.1 + 40, x * 1.9 - 17), r = Math.hypot(x, z);
  out.copy(G[1]).lerp(G[0], smooth(0.05, 0.9, n)).lerp(G[2], smooth(0.1, 0.95, m) * 0.85 + smooth(2, 5, y) * 0.3 * (1 - smooth(RIM - 8, RIM, r)));
  const reg = regions(map, x, z), pick = smooth(0.05, 0.9, n);
  for (const key of ['swamp', 'turtle', 'old'] as const) if (reg[key] > 0) out.lerp(TMP.copy(AREA[key][0]).lerp(AREA[key][1], pick).lerp(AREA[key][2], smooth(0.1, 0.95, m) * 0.8), reg[key]);
  out.lerp(YARD, (1 - smooth(CAMP_R - 4, CAMP_R + 1, r + n * 1.6)) * 0.75);
  const rock = Math.max(smooth(0.55, 0.95, slope), smooth(RIM - 1, RIM + 4, r + n * 2.5));
  if (rock > 0) {
    const band = (Math.sin(x * 0.17 - z * 0.14 + n) + 1) / 2; // lưới xa thưa: vân theo độ cao sẽ răng cưa thành vảy
    const c = TMP.copy(ROCK[0]).lerp(ROCK[1], smooth(0.2, 0.8, band)).lerp(ROCK[2], smooth(0.8, 1, band));
    c.lerp(TOP, (1 - smooth(0.25, 0.6, slope)) * smooth(RIM + 9, WORLD_R + 6, r) * 0.7);
    out.lerp(c, rock);
  }
  return out;
}
const TMP = new THREE.Color();

/** mức thuộc từng vùng 0..1, để mỗi nơi một sắc thái: đầm, đồi Rùa, trại cũ */
export function regions(map: MapData, x: number, z: number): { swamp: number; turtle: number; old: number } {
  const { swamp, turtle, old } = map.spots, k = (c: { x: number; z: number }) => 1 - smooth(24, 56, Math.hypot(x - c.x, z - c.z) + noise(x, z) * 7);
  REG.swamp = k(swamp); REG.turtle = k(turtle); REG.old = k(old);
  return REG;
}
const REG = { swamp: 0, turtle: 0, old: 0 };
const AREA = {
  swamp: [C(0x3b3470), C(0x56407e), C(0x2f5a70)], turtle: [C(0xc9b65a), C(0xa9a84e), C(0xe0cc74)], old: [C(0x5f7f9a), C(0x4f6890), C(0x8098a8)],
} as const;

/** rãnh trượt sau khoang: gốc và hướng; chạy theo tiếp tuyến vòng tròn quanh trại */
export function skidOf(map: MapData): THREE.Vector4 {
  const w = map.props.find((c) => c.m === 'wreck')!, r = Math.hypot(w.x, w.z), side = w.x < 0 ? -1 : 1;
  return new THREE.Vector4(w.x, w.z, (-w.z / r) * side, (w.x / r) * side);
}
/** đường người hay đi trong trại: từ ổ cắm tới cửa khoang, kho, bàn, nhà vòm, vườn */
const trailsOf = (map: MapData) => [map.bed, map.store, map.sites.bench, map.sites.dome].map((p) => new THREE.Vector2(p.x * 0.85, p.z * 0.85));

/** độ cao đất kể cả núi xa sau vách (chỗ không ai tới được) */
export function ground(map: MapData, x: number, z: number): number {
  const r = Math.hypot(x, z), far = smooth(WORLD_R + 4, WORLD_R + 24, r);
  return map.height(x, z) + far * Math.max(0, Math.sin(x * 0.07 + 2) * Math.cos(z * 0.06 - 1) + 0.6 * Math.sin((x + z) * 0.13)) * 9;
}

// cỡ ô của từng mảng: 1 m gần lối mòn và nơi đến, 2 m trong vùng chơi, 4 m ở vách, 8 m ngoài xa
const sizes = new WeakMap<MapData, Map<number, number>>();
function cellSize(map: MapData, i: number, k: number): number {
  if (i < -SPAN || i >= SPAN || k < -SPAN || k >= SPAN) return 8;
  let memo = sizes.get(map);
  if (!memo) sizes.set(map, (memo = new Map()));
  const key = (i + SPAN) * 64 + k + SPAN;
  let s = memo.get(key);
  if (s === undefined) {
    const x = (i + 0.5) * CHUNK, z = (k + 0.5) * CHUNK, r = Math.hypot(x, z), by = (c: { x: number; z: number }, d: number) => Math.hypot(x - c.x, z - c.z) < d + 14;
    s = r < CAMP_R + 16 || map.pathDist(x, z) < 15 || by(map.spots.old, CRATER) || by(map.spots.swamp, POND) || by(map.spots.turtle, 8) ? 1 : r < RIM - 12 ? 2 : r < WORLD_R + 30 ? 4 : 8;
    memo.set(key, s);
  }
  return s;
}
/** độ cao của chính mặt lưới đang vẽ (khác map.height ở chỗ lưới thưa) */
export function meshHeight(map: MapData, x: number, z: number): number {
  const s = cellSize(map, Math.floor(x / CHUNK), Math.floor(z / CHUNK)), x0 = Math.floor(x / s) * s, z0 = Math.floor(z / s) * s, u = (x - x0) / s, v = (z - z0) / s;
  const a = ground(map, x0 + s, z0), b = ground(map, x0, z0 + s);
  if (u + v <= 1) { const o = ground(map, x0, z0); return o + (a - o) * u + (b - o) * v; }
  const o = ground(map, x0 + s, z0 + s);
  return o + (b - o) * (1 - u) + (a - o) * (1 - v);
}

export async function buildTerrain(map: MapData): Promise<THREE.BatchedMesh> {
  const rest = slicer();
  const step = (i: number, k: number) => cellSize(map, i, k);
  const chunks: { g: THREE.BufferGeometry; x: number; z: number; lo: number; hi: number }[] = [], c = new THREE.Color(), n = new THREE.Vector3();
  // độ cao được hỏi lặp nhiều lần ở cùng điểm
  const memo = new Map<number, number>(), H = (x: number, z: number) => {
    const key = Math.round(x * 2) * 4096 + Math.round(z * 2);
    let h = memo.get(key);
    if (h === undefined) memo.set(key, (h = ground(map, x, z)));
    return h;
  };
  for (let i = -SPAN; i < SPAN; i++) for (let k = -SPAN; k < SPAN; k++) {
    if (Math.hypot((i + 0.5) * CHUNK, (k + 0.5) * CHUNK) > SPAN * CHUNK) continue;
    const s = step(i, k), N = CHUNK / s, x0 = i * CHUNK, z0 = k * CHUNK;
    const side = [step(i - 1, k), step(i + 1, k), step(i, k - 1), step(i, k + 1)];
    const pos: number[] = [], nor: number[] = [], col: number[] = [], path: number[] = [], stone: number[] = [], idx: number[] = [];
    let lo = 1e9, hi = -1e9;
    for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) {
      const x = x0 + a * s, z = z0 + b * s;
      let y = H(x, z);
      // mép giáp mảng thưa hơn: nằm đúng trên cạnh của nó để không hở khe
      const t = a === 0 ? side[0] : a === N ? side[1] : 0, q = b === 0 ? side[2] : b === N ? side[3] : 0;
      if (t > s && z % t !== 0) { const z1 = Math.floor(z / t) * t; y = H(x, z1) + (H(x, z1 + t) - H(x, z1)) * ((z - z1) / t); }
      else if (q > s && x % q !== 0) { const x1 = Math.floor(x / q) * q; y = H(x1, z) + (H(x1 + q, z) - H(x1, z)) * ((x - x1) / q); }
      const e = s === 1 ? 0.5 : s * 0.5, dx = (H(x + e, z) - H(x - e, z)) / (2 * e), dz = (H(x, z + e) - H(x, z - e)) / (2 * e);
      n.set(-dx, 1, -dz).normalize();
      pos.push(x, y, z); nor.push(n.x, n.y, n.z); lo = Math.min(lo, y); hi = Math.max(hi, y);
      tone(map, x, z, y, Math.hypot(dx, dz), c); col.push(c.r, c.g, c.b);
      path.push(Math.min(9, map.pathDist(x, z)));
      stone.push(Math.max(smooth(RIM - 1, RIM + 4, Math.hypot(x, z)), smooth(0.9, 1.5, Math.hypot(dx, dz))));
      if (a < N && b < N) { const v = b * (N + 1) + a; idx.push(v, v + N + 1, v + 1, v + 1, v + N + 1, v + N + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aPath', new THREE.Float32BufferAttribute(path, 1));
    g.setAttribute('aStone', new THREE.Float32BufferAttribute(stone, 1));
    g.setIndex(idx);
    chunks.push({ g, x: x0 + CHUNK / 2, z: z0 + CHUNK / 2, lo, hi });
    await rest();
  }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 });
  patch(m, 'homeGround', (s) => {
    Object.assign(s.uniforms, { uPath: { value: PATH }, uWave: POWER.wave, uPools: POWER.pools, uSkid: { value: skidOf(map) }, uTrail: { value: trailsOf(map) } });
    s.vertexShader = `attribute float aPath, aStone; varying float vPath, vStone; varying vec2 vW;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPath = aPath; vStone = aStone; vW = position.xz;')}`;
    s.fragmentShader = `uniform vec3 uPath; uniform vec2 uWave, uTrail[4]; uniform vec4 uSkid; uniform vec4 uPools[6]; varying float vPath, vStone; varying vec2 vW;
float hn(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hn(i), hn(i+vec2(1,0)), f.x), mix(hn(i+vec2(0,1)), hn(i+vec2(1,1)), f.x), f.y); }
// mép mảng màu rộng chừng một điểm ảnh: cắt cứng thì mép gãy khi camera đi. w: một điểm ảnh rộng bao nhiêu trên ô nhiễu
float edge(float at, float n, float w){ w = clamp(w, .012, .3); return smoothstep(at - w, at + w, n); }
${s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ float fine = vn(vW * 2.6), px = length(fwidth(vW));
  diffuseColor.rgb *= .92 + .16 * fine;
  // mép lối: lệch bằng hai tầng nhiễu rồi chuyển trong chừng 0,3 m. Nhiễu lệch nhiều nhất 0,53 m nên xa hơn 1,9 m chắc chắn không phải lối: khỏi tính năm tầng nhiễu
  if (vPath < 1.9) {
    float d = vPath + (vn(vW * 1.1) - .5) * .7 + (vn(vW * 4.3) - .5) * .35;
    float lane = 1. - smoothstep(1.05, 1.35, d);
    vec3 pc = uPath * mix(.78, 1., edge(.46, vn(vW * .75 + 7.), px * .75));
    pc = mix(pc, uPath * vec3(1.14, 1.12, 1.08), (1. - smoothstep(.2, .6, d)) * edge(.4, vn(vW * 1.9), px * 1.9));
    pc *= mix(1., .72, smoothstep(.75, 1.15, d)) * (.94 + .12 * vn(vW * 7.));
    diffuseColor.rgb = mix(diffuseColor.rgb, pc, lane * (1. - smoothstep(128., 138., length(vW))));
  }
  float yard = 1. - smoothstep(15., 19., length(vW));
  if (yard > 0.) {
    diffuseColor.rgb *= 1. + yard * (edge(.62, vn(vW * 1.6 + 3.), px * 1.6) * .09 - edge(.66, vn(vW * .9 + 11.), px * .9) * .12);
    float print = 0.;
    for (int i = 0; i < 4; i++) { vec2 e = uTrail[i]; float len = length(e); vec2 f = e / len, q = vec2(dot(vW, f), dot(vW, vec2(-f.y, f.x)) + sin(dot(vW, f) * .7 + float(i)) * .35);
      if (q.x > 1.6 && q.x < len) { float n = floor(q.x / .42), side = mod(n, 2.) * .36 - .18; print = max(print, 1. - smoothstep(.7, 1., length(vec2((q.x - (n + .5) * .42) / .15, (q.y - side) / .09)))); } }
    diffuseColor.rgb *= 1. - .3 * print;
  }
  // rãnh khoang trượt: lòng cháy sém, hai bờ đất hất lên
  vec2 sk = vW - uSkid.xy; float along = dot(sk, uSkid.zw), across = dot(sk, vec2(-uSkid.w, uSkid.z));
  if (along > -1. && along < 16. && abs(across) < 5.) {
    across += (vn(vW * 1.3) - .5) * .7;
    float w = 2. * (1. - smoothstep(5., 16., along) * .75), k = abs(across) / w, ends = smoothstep(-1., .5, along) * (1. - smoothstep(12., 16., along));
    float burn = (1. - smoothstep(.7, 1., k)) * ends, berm = exp(-pow((k - 1.15) * 4., 2.)) * ends;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .022, .045) * (.6 + 1.6 * edge(.6, vn(vW * 3.1), px * 3.1)), burn * (.75 + .25 * fine));
    diffuseColor.rgb = mix(diffuseColor.rgb, uPath * .7, berm * .8);
  } }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (vStone > 0.) { // khối đá vát: ô Voronoi lệch nhau, mỗi ô nghiêng một phía
  vec2 g = vW / 3.4, i = floor(g), id = i; float best = 9.;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 c = i + vec2(a, b), o = vec2(hn(c), hn(c + 17.)); float l = length(g - c - o); if (l < best) { best = l; id = c; } }
  vec3 tilt = vec3(hn(id + 3.) - .5, 0., hn(id + 9.) - .5) * 1.5;
  normal = normalize(normal + (viewMatrix * vec4(tilt, 0.)).xyz * vStone);
  diffuseColor.rgb *= 1. + (hn(id + 29.) - .5) * .5 * vStone;
}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float r = length(vW), ring = exp(-pow((r - uWave.x) * 1.4, 2.)) * uWave.y;
  totalEmissiveRadiance += vec3(1.6, .95, .35) * ring;
  for (int i = 0; i < 6; i++) { vec4 p = uPools[i]; if (p.w > 0.) { float k = max(0., 1. - length(vW - p.xy) / p.z); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.5, .85, .35) * k * k * p.w; } } }`)}`;
  });
  bend(m); vivid(m, 1.18);
  let v = 0, ix = 0;
  for (const ch of chunks) { v += ch.g.attributes.position.count; ix += ch.g.index!.count; }
  const mesh = new THREE.BatchedMesh(chunks.length, v, ix, m), culler = new Culler();
  for (const ch of chunks) {
    const geo = mesh.addGeometry(ch.g), id = mesh.addInstance(geo);
    ch.g.dispose();
    culler.add({ x: ch.x, y: (ch.lo + ch.hi) / 2, z: ch.z, rad: Math.hypot(CHUNK * 0.71, (ch.hi - ch.lo) / 2), hide: 1e9, lod: 1e9, parts: [{ mesh, id, near: geo, far: geo }] });
  }
  culler.attach(mesh);
  mesh.receiveShadow = true; // đất không đổ bóng: sườn xiên tự đổ sinh vân sọc
  return mesh;
}

// ── Cỏ: một lưới khóm lặp quanh camera, độ cao và màu đọc từ ảnh dữ liệu của bản đồ ──
const TEX = 448, EXT = 156, WIN = 40, SIDE = 112;
/** mức high thêm: lưới dày cửa sổ hẹp quanh máy (cỏ gần quyết định cái đẹp) và lưới thưa khóm hoa, nấm sáng */
const NEAR_WIN = 17, NEAR_SIDE = 160, BLOOM_WIN = 34, BLOOM_SIDE = 44;
export interface Grass { mesh: THREE.Group; update(walkers: readonly V3[]): void; dispose(): void }

export async function buildGrass(map: MapData): Promise<Grass> {
  const rest = slicer(), CELL = (EXT * 2) / TEX, at = (i: number) => (i + 0.5) * CELL - EXT;
  const data = new Uint16Array(TEX * TEX * 4), hd = new Uint16Array(TEX * TEX * 2), c = new THREE.Color(), half = THREE.DataUtils.toHalfFloat, skid = skidOf(map);
  /** chỗ trụi cỏ: công trình, đồ đứng yên */
  const bare: [{ x: number; z: number }, number][] = [
    ...Object.values(map.sites).map((p): [{ x: number; z: number }, number] => [p, p.rad + 0.5]), [map.dock, 2.4], [map.store, 1.5], [map.bed, 1.2],
    ...map.plots.map((p): [{ x: number; z: number }, number] => [p, 1.1]),
    ...map.props.map((p): [{ x: number; z: number }, number] => [p, p.m === 'turtle' ? 7 : p.m === 'ruinDome' ? 4 : p.m.startsWith('ruin') || p.m === 'wreck' || p.m === 'pod' ? 2.4 : 0.9]),
  ];
  // độ cao hàng này và hàng sau: độ dốc lấy từ điểm kề, khỏi hỏi lại
  let row = new Float32Array(TEX + 1), below = new Float32Array(TEX + 1);
  const heights = (j: number, to: Float32Array) => { for (let i = 0; i <= TEX; i++) to[i] = map.height(at(i), at(j)); };
  heights(0, below);
  for (let j = 0; j < TEX; j++) {
    [row, below] = [below, row]; heights(j + 1, below);
    await rest();
    for (let i = 0; i < TEX; i++) {
      const x = at(i), z = at(j), y = row[i], r = Math.hypot(x, z);
      const slope = Math.hypot(row[i + 1] - y, below[i] - y) / CELL;
      tone(map, x, z, y, slope, c);
      const patchy = smooth(-0.7, 0.5, noise(x * 1.7 + 9, z * 1.7));
      let dens = smooth(1.15, 1.65, map.pathDist(x, z)) * (1 - smooth(0.8, 1.2, slope)) * (1 - smooth(RIM - 3, RIM, r)) * (0.75 + 0.25 * patchy) * (0.3 + 0.7 * smooth(CAMP_R - 3, CAMP_R + 3, r));
      if (bare.some(([b, d]) => Math.abs(x - b.x) < d && Math.abs(z - b.z) < d && Math.hypot(b.x - x, b.z - z) < d)) dens = 0;
      // đầm: dưới nước không có cỏ; trại cũ đất đá thưa cỏ
      const reg = regions(map, x, z);
      if (map.water && y < map.water.y + 0.08 && Math.hypot(x - map.water.x, z - map.water.z) < map.water.r) dens = 0;
      dens *= 1 - 0.6 * reg.old;
      // lòng rãnh trượt cháy trụi
      const along = (x - skid.x) * skid.z + (z - skid.y) * skid.w, across = Math.abs((x - skid.x) * -skid.w + (z - skid.y) * skid.z);
      if (along > -2 && along < 13 && across < 2.3 * (1 - smooth(5, 16, along) * 0.75)) dens = 0;
      const o = j * TEX + i;
      data.set([half(c.r), half(c.g), half(c.b), half(1)], o * 4);
      // độ cao và mật độ ở ảnh riêng
      hd.set([half(y), half(dens < 0.04 ? 0 : clamp(dens, 0, 1))], o * 2);
    }
  }
  const tex = (d: Uint16Array, format: THREE.PixelFormat) => {
    const t = new THREE.DataTexture(d, TEX, TEX, format, THREE.HalfFloatType);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  };
  const colTex = tex(data, THREE.RGBAFormat), hTex = tex(hd, THREE.RGFormat);

  const walk = { value: Array.from({ length: 4 }, () => new THREE.Vector3(999, 0, 999)) };
  const root = new THREE.Group(), own: { dispose(): void }[] = [colTex, hTex];
  /** một lưới khóm `side` x `side` lặp trong ô `win` mét quanh máy; `bloom`: khóm hoa, nấm thay cho lá cỏ */
  const ring = (win: number, side: number, seed: number, bloom: boolean): THREE.InstancedMesh => {
    const p: number[] = [], tip: number[] = [], cap: number[] = [];
    const tri = (v: number[], t: number[], c: number) => { p.push(...v); tip.push(...t); cap.push(c, c, c); };
    if (bloom) {
      // cuống mảnh đội mũ chóp bốn mặt
      tri([-0.012, 0, 0, 0.012, 0, 0, 0, 0.24, 0], [0, 0, 1], 0);
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, b = a + Math.PI / 3, r = 0.048; tri([Math.cos(b) * r, 0.23, Math.sin(b) * r, Math.cos(a) * r, 0.23, Math.sin(a) * r, 0, 0.275, 0], [1, 1, 1], 1); }
    } else for (let b = 0; b < 3; b++) { // khóm ba lá, mỗi lá một tam giác
      const a = b * 2.2, dx = Math.cos(a), dz = Math.sin(a), ox = dz * 0.09, oz = -dx * 0.09, h = 0.3 - b * 0.05;
      tri([ox - dx * 0.035, 0, oz - dz * 0.035, ox + dx * 0.035, 0, oz + dz * 0.035, ox * 2.1, h, oz * 2.1], [0, 0, 1], 0);
    }
    const geo = new THREE.InstancedBufferGeometry();
    // pháp tuyến hướng lên để ăn sáng như mặt đất
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(tip.flatMap(() => [0, 1, 0]), 3));
    geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1)); geo.setAttribute('aCap', new THREE.Float32BufferAttribute(cap, 1));
    const rand = rng(map.seed + seed), off = new Float32Array(side * side * 4), cell = win / side;
    for (let j = 0, k = 0; j < side; j++) for (let i = 0; i < side; i++, k += 4) off.set([(i + rand()) * cell, (j + rand()) * cell, rand() * Math.PI * 2, 0.7 + rand() * 0.7], k);
    geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
    const mat = solid({ vertexColors: false, roughness: 0.93, side: THREE.DoubleSide }, 1.18);
    mat.defines = { ...mat.defines, LEAFY: '0.3' };
    const inner = mat.onBeforeCompile, key = `homeGrass|${win}|${bloom}`;
    mat.onBeforeCompile = (s, r) => {
      inner.call(mat, s, r);
      Object.assign(s.uniforms, { uCol: { value: colTex }, uH: { value: hTex }, uWalk: walk, uT: U.t, uFine: FINE, uNight: U.night });
      s.vertexShader = `attribute vec4 aOff; attribute float aTip, aCap; uniform sampler2D uCol, uH; uniform vec3 uWalk[4]; uniform float uT, uFine; varying vec3 vG; varying float vCap;
float gh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(gh(i), gh(i+vec2(1,0)), f.x), mix(gh(i+vec2(0,1)), gh(i+vec2(1,1)), f.x), f.y); }
${s.vertexShader.replace('#include <begin_vertex>', `
vec2 fw = normalize(vec2(-viewMatrix[0][2], -viewMatrix[2][2]) + 1e-5);
vec2 centre = cameraPosition.xz + fw * ${(win * 0.25).toFixed(1)};
vec2 wp = centre + mod(aOff.xy - centre + ${(win / 2).toFixed(2)}, ${win.toFixed(1)}) - ${(win / 2).toFixed(2)};
vec2 uvT = wp / ${(EXT * 2).toFixed(1)} + .5;
vec2 hd = textureLod(uH, uvT, 0.).rg; vec3 base = textureLod(uCol, uvT, 0.).rgb;
float fade = (1. - smoothstep(${(win * (win === WIN ? 0.41 : 0.36)).toFixed(2)}, ${(win * 0.49).toFixed(2)}, length(wp - centre))) * smoothstep(.02, .22, hd.g - fract(aOff.z * 7.31) * .28);
// mảng rộng: chỗ cao chỗ thấp, chỗ ngả vàng chỗ ngả xanh lam
float tall = smoothstep(.28, .72, gn(wp * .22)), hue = gn(wp * .13 + 31.);
${bloom ? 'fade *= step(.57, gn(wp * .13 + 7.)) * step(.5, hd.g);' : ''}
float cs = cos(aOff.z), sn = sin(aOff.z), k = aOff.w * fade * mix(.5, 1., smoothstep(10., 16., length(wp))) * mix(1., ${win === WIN ? '.85 + .7' : '.5 + 1.15'} * tall, uFine);
vec3 transformed = vec3(cs * position.x - sn * position.z, position.y, sn * position.x + cs * position.z) * k;
vec2 lean = vec2(sin(uT * 1.6 + wp.x * .5 + wp.y * .3), cos(uT * 1.2 + wp.y * .6)) * .06;
// lâu lâu một luồng gió quét ngang: cả vạt rạp xuống và sáng lên
float gust = uFine * smoothstep(.25, 1., sin(dot(wp, vec2(.31, .19)) - uT * 1.5) * .6 + sin(dot(wp, vec2(-.17, .27)) + uT * .6) * .5);
lean += vec2(.8, .5) * gust * .17;
float flat_ = 0.;
for (int i = 0; i < 4; i++) { vec2 d = wp - uWalk[i].xz; float l = length(d), near = 1. - smoothstep(.25, .9, l); lean += d / max(l, .05) * near * .3; flat_ = max(flat_, near); }
transformed.xz += lean * aTip * k; transformed.y *= 1. - .7 * flat_;
transformed += vec3(wp.x, hd.r - .02, wp.y);
// cỏ vàng (đồi Rùa) thì không ngả lam và ngọn bớt sáng, kẻo thành vàng chanh bạc màu
float gold = smoothstep(.6, .9, base.r / max(base.g, .01));
vec3 tint = mix(mix(vec3(.8, 1.02, 1.12), vec3(1.), gold), vec3(1.18, 1.04, .76), smoothstep(.3, .72, hue));
vG = base * mix(vec3(1.), tint * (.86 + .26 * tall), uFine) * mix(mix(.92, .78, uFine), mix(1.45, 1.48 - .26 * gold, uFine), aTip) * (.9 + .2 * fract(aOff.z * 3.7)) * (1. + .28 * gust * aTip);
vCap = aCap;
if (aCap > .5) { float c = fract(aOff.z * 5.17); vG = c < .4 ? vec3(.2, .7, .68) : c < .72 ? vec3(.75, .24, .5) : vec3(.85, .58, .12); }`)}`;
      s.fragmentShader = `uniform float uNight; varying vec3 vG; varying float vCap;\n${s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vG;').replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); nonPerturbedNormal = normal;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vG * vCap * (.04 + 1.2 * uNight);`)}`;
    };
    mat.customProgramCacheKey = () => key;
    const mesh = new THREE.InstancedMesh(geo, mat, side * side), id = new THREE.Matrix4();
    for (let i = 0; i < side * side; i++) mesh.setMatrixAt(i, id);
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    own.push(geo, mat, mesh); root.add(mesh);
    return mesh;
  };
  ring(WIN, SIDE, 5, false);
  const extra = [ring(NEAR_WIN, NEAR_SIDE, 6, false), ring(BLOOM_WIN, BLOOM_SIDE, 7, true)];
  return {
    mesh: root,
    update(walkers) {
      for (const m of extra) m.visible = FINE.value > 0;
      for (let i = 0; i < 4; i++) { const w = walkers[i]; if (w) walk.value[i].set(w.x, w.y, w.z); else walk.value[i].set(999, 0, 999); }
    },
    dispose() { for (const o of own) o.dispose(); },
  };
}
