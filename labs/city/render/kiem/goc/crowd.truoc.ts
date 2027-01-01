// Người. Bốn dáng x ba bậc, mỗi cặp một lưới lặp; khớp xương đọc từ texture đã nướng nên CPU chỉ ghi 10 số mỗi người.
// Rất xa thì mỗi người còn hai tam giác tự vẽ đầu, áo, quần bằng công thức: vẫn đúng màu tóc, màu áo của người đó và chân vẫn bước.
import * as THREE from 'three';
import { clamp, rng } from '@hub/core/math.ts';
import { ACTS, CURB, INSIDE, PLACED, WALKING, along, type Sim } from '../sim.ts';
import type { Kit } from './gfx.ts';
import { Herd, herded, type Field } from './herd.ts';
import { paint } from './paint.ts';
import type { Photos } from './photos.ts';

export interface Clip { row: number; frames: number; sec: number; stride: number }
/** `looks`, `props` chỉ có ở người tỷ lệ thật (`looks=b|c`): mỗi dáng một khối hàng riêng trong texture xương, bước dài ngắn khác nhau; đồ đội, đồ cầm theo dáng */
/** một người mẫu: khối hàng trong texture xương, cách đi, và ở mức C thì cả ảnh, giới, tuổi, nghề, màu mặc định */
export interface Bones { width: number; height: number; clips: Record<string, Clip>; data: Uint16Array<ArrayBuffer>; looks?: Record<string, { photo?: string; sex?: 'm' | 'f'; age?: 'child' | 'adult' | 'elder'; job?: string; /** tám màu của người mẫu gốc, theo vùng */ mau?: string[]; /** màu tóc hợp với da người này */ toc?: string[]; rows: number; stride: number; /** nhịp đi */ sec: number; /** nhịp từng động tác khác, không ghi là 1 */ secOf?: Record<string, number>; /** dáng thô dùng chung ở bậc `~2` */ far?: string; /** bảng động tác riêng, khi dáng này lấy từ bộ khác */ clips?: Record<string, Clip> }>; props?: Record<string, { for?: string }> }
/** Xếp texture xương của bộ `more` xuống dưới bộ `base`. Dáng trùng tên thì lấy của `more`. */
export function joinBones(base: Bones, more: Bones): Bones {
  if (base.width !== more.width) throw new Error(`Hai bộ người khác số xương: ${base.width} và ${more.width}`); const data = new Uint16Array(base.data.length + more.data.length); data.set(base.data); data.set(more.data, base.data.length);
  return { ...base, height: base.height + more.height, data, props: { ...base.props, ...more.props }, looks: { ...base.looks, ...Object.fromEntries(Object.entries(more.looks ?? {}).map(([k, l]) => [k, { ...l, rows: l.rows + base.height, clips: more.clips }])) } };
}
export const LOOKS = ['m1', 'f1', 'm2', 'f2'];
/** mũ nghề theo thời, kèm màu áo quần đồng phục và tỉ lệ người đội */
const HATS: Record<number, [hat: string, top: number, leg: number, part: number][]> = { 0: [['hat-straw', 0xb98a3a, 0x4a3626, 0.16], ['hat-hood', 0x6f5a8c, 0x3a2f2a, 0.12]], 1: [['hat-police', 0x2a55b8, 0x1c2233, 0.02], ['hat-fire', 0xc8342a, 0x23262e, 0.012], ['hat-nurse', 0xf2f4f2, 0x1f8f7a, 0.02], ['hat-worker', 0xe07a28, 0x2c4a78, 0.05]], 2: [['hat-visor', 0xe9ecf6, 0x3a4668, 0.22], ['hat-worker', 0xe07a28, 0x2c4a78, 0.03]] };
const MEDIC: (typeof HATS)[number][number] = ['hat-medic', 0x24406e, 0x1c2233, 0.012];
/** số mỗi người gửi lên GPU mỗi khung */ const STRIDE = 10;
/** cao mỗi người trên màn hình (điểm ảnh) để đổi bậc: 0 đủ, 1 vừa, 2 thô, dưới nữa là hai tam giác */ const PX = [100, 34, 13];
/** người tỷ lệ thật thêm bậc cận cảnh `~c` */ const REAL_PX = [250, 105, 38, 14];
/** Nghìn tam giác dành cho người, tính cả bóng. Đám đông vượt số này thì mọi bậc cùng lùi xa dần cho vừa; phố thường ngày không chạm tới */ export const PEOPLE = { high: 480, medium: 250, low: 75 } as const;
/** động tác chưa có clip riêng thì mượn */ const LEND: Record<string, string> = { sleep: 'lie', work: 'talk', eat: 'sit', treat: 'talk', pray: 'idle', cheer: 'talk', wave: 'talk', argue: 'talk', dance: 'talk', nod: 'idle', run: 'walk' };
/** dáng theo thời: nam, nữ, trẻ, già, y tá. Thời không có trẻ và già riêng thì dùng người lớn của thời đó: trẻ thu nhỏ, già tóc bạc */ const CAST = [['settler', 'goodwife'], ['m', 'f', 'child', 'elder', 'nurse'], ['future', 'future']];
/** mặt ghế: dáng ngồi của `art` đặt theo mặt đỡ */ const SEAT = 0.48;

const BODY = `attribute vec4 _bone; attribute vec4 iA, iB; attribute vec2 iC;
uniform highp sampler2D uBones; uniform vec2 uBoneSize;
mat3x4 rig(float b, float row) { vec2 k = 1. / uBoneSize; float x = b * 3. + .5, y = (row + .5) * k.y; return mat3x4(textureLod(uBones, vec2(x * k.x, y), 0.), textureLod(uBones, vec2((x + 1.) * k.x, y), 0.), textureLod(uBones, vec2((x + 2.) * k.x, y), 0.)); }
mat3x4 pose(float b) { mat3x4 m = rig(b, iB.x); if (iB.z > .004) m += (rig(b, iB.y) - m) * iB.z; return m; }
vec3 turn(vec3 v) { float c = cos(iA.w), s = sin(iA.w); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
`;
/** bố cục của lưới gộp */ const LAYOUT: Field[] = [['position', 3, 'f32', false], ['normal', 4, 'i8', true], ['color', 4, 'u16', true], ['_bone', 4, 'u8', false], ['uv', 2, 'u16', true]];
const RIG = `mat3x4 B = pose(_bone.x); if (_bone.z < 254.) B = B * (_bone.z / 255.) + pose(_bone.y) * (1. - _bone.z / 255.);`;

/** nghề có đồng phục, theo tên ở `job` của người mẫu */ const JOB = (hat: string) => hat.slice(4);
/** Ai đóng vai ai: đúng giới, tuổi, nghề. Người mẫu có ghi `sex` được lấy trước, rải đều; vai nào chưa có người mẫu thì dùng dáng chung của thời. */
function casting(real: NonNullable<Bones['looks']>, era: 0 | 1 | 2, ages: number[], jobOf: (i: number) => string | null, r: () => number, girl: (i: number) => number, /** thà mặc đồ thường nhuộm màu đồng phục chứ không đổi giới */ strict = false): string[] {
  const models = era === 1 ? Object.keys(real).filter((n) => real[n].sex) : [], pool = new Map<string, string[]>(), want = (sex: string, age: string, job: string) => { const k = `${sex} ${age} ${job}`; let l = pool.get(k); if (!l) { l = models.filter((n) => real[n].sex === sex && (real[n].age ?? 'adult') === age && (real[n].job ?? '') === job); pool.set(k, l); } return l; };
  return ages.map((a, i) => {
    const kid = a < 15, old = a > 60, job = jobOf(i) ?? '', sex = girl(i) ? 'f' : 'm', age = kid ? 'child' : old ? 'elder' : 'adult'; let l = job ? want(sex, age, job) : []; if (!l.length && job && !strict) l = want(sex === 'f' ? 'm' : 'f', age, job); const n = CAST[era][kid ? 2 : old ? 3 : job === 'nurse' ? 4 : girl(i)] ?? CAST[era][girl(i)];
    if (!l.length && !(job === 'nurse' && real[n])) l = want(sex, age, ''); return l.length ? l[Math.floor(r() * l.length)] : real[n] ? n : girl(i) && real.f ? 'f' : 'm';
  });
}

export function buildCrowd(kit: Kit, bones: Bones, count: number, ages: number[], era: 0 | 1 | 2 = 1, seed = 21, /** ảnh dán của người mức C */ photos: Photos | null = null, /** giới (1 là nữ) và nghề có đồng phục (`police`, `fire`, `medic`, `nurse`, `worker`) của từng người, khi đã biết từ mô phỏng */ known: { sex: ArrayLike<number>; job: (i: number) => string | null } | null = null) {
  const real = bones.looks, r = rng(seed), jobs = real && era === 1 ? [...HATS[1], MEDIC] : HATS[era], hatOf = new Int8Array(count).fill(-1);
  for (let i = 0; i < count; i++) if (ages[i] > 15 && ages[i] < 60) { let k = r(); hatOf[i] = known ? jobs.findIndex((j) => JOB(j[0]) === known.job(i)) : jobs.findIndex((j) => (k -= j[3]) < 0); }
  const who = real ? casting(real, era, ages, (i) => (hatOf[i] >= 0 ? JOB(jobs[hatOf[i]][0]) : null), rng(seed + 1), (i) => (known ? known.sex[i] : i & 1), !!known) : [], NAMES = real ? [...new Set(who)].sort() : LOOKS, TIERS = real ? ['c', '0', '1', '2'] : ['0', '1', '2'], FAR = TIERS.length, near0 = real ? 2 : 1, /** mấy bậc đầu vẽ gộp một lệnh */ NEAR = real ? 3 : 0, far2 = (n: string) => real?.[n]?.far ?? n, FARS = [...new Set(NAMES.map(far2))], farOf = NAMES.map((n) => FARS.indexOf(far2(n)));
  const group = new THREE.Group(), tex = new THREE.DataTexture(bones.data, bones.width, bones.height, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  // ── tủ quần áo: mỗi người một hàng tám ô màu ──
  const wear = new Uint8Array(8 * count * 4), col = new THREE.Color(), pick = (a: number[]) => a[Math.floor(r() * a.length)];
  const SKIN = [0xf1c7a3, 0xe8b48c, 0xd79c72, 0xb97a52, 0x8a5637, 0x6a4028], HAIR = [0x2b2320, 0x3b2a22, 0x5b3a24, 0x8a5a34, 0xc08a4a, 0x9b9a98, 0x7c3324, 0x1d1c22], TOP = [0xc8503f, 0x3e6fa8, 0xe4b04a, 0x4d8a63, 0xe9e4da, 0x7a5a96, 0x2f3c52, 0xd98aa0, 0x5fb0b0, 0xb06a3c, 0x8f9aa5, 0xf0d9b0], LEG = [0x2f3a52, 0x4a4e58, 0x6b5843, 0x23262e, 0x7f8794, 0x394b3c, 0xa08c6c], SHOE = [0x2a2624, 0x5a3a28, 0xe6e2da, 0x3c4250];
  /** ai mặc nguyên bộ của người mẫu */ const more = rng(seed + 2), plain = Uint8Array.from({ length: count }, () => (more() < 0.3 ? 1 : 0)), pickOf = (a: string[], i: number) => a[(i * 7919) % a.length];
  /** da sẫm thì tóc đen hoặc nâu đen; bản cũ giữ nguyên cách bốc cũ */ let da = 0; const tone = (h: number) => (da = h), hair = (h: number) => (real && SKIN.indexOf(da) > 2 && ![0, 1, 7].includes(HAIR.indexOf(h)) ? HAIR[7] : h);
  for (let i = 0; i < count; i++) [0xffffff, tone(pick(SKIN)), ages[i] > 60 ? pick([0x9b9a98, 0xc9c7c2, 0xe4e2dc]) : hair(pick(HAIR)), hatOf[i] >= 0 ? jobs[hatOf[i]][1] : pick(TOP), hatOf[i] >= 0 ? jobs[hatOf[i]][2] : pick(LEG), pick(SHOE), real ? pick([0xf3efe6, 0xe9e4da, 0xc9d6e2, 0xf0d9b0]) : 0xffffff, real ? pick(TOP) : 0xffffff].forEach((h, k) => { const L = real?.[who[i]]; col.set(L?.mau ? (k < 2 || L.job || (k > 2 && plain[i] && !(known && hatOf[i] >= 0)) ? L.mau[k] : k === 2 ? L.toc?.length && ages[i] <= 60 ? pickOf(L.toc, i) : L.mau[2] : h) : h); if (k === 1 && L?.mau) col.multiplyScalar(0.92 + 0.14 * ((i * 0.618) % 1)); col.convertLinearToSRGB(); wear.set([Math.min(255, col.r * 255), Math.min(255, col.g * 255), Math.min(255, col.b * 255), 255], (i * 8 + k) * 4); });
  const wearTex = new THREE.DataTexture(wear, 8, count, THREE.RGBAFormat, THREE.UnsignedByteType); wearTex.colorSpace = THREE.SRGBColorSpace; wearTex.minFilter = wearTex.magFilter = THREE.NearestFilter; wearTex.generateMipmaps = false; wearTex.needsUpdate = true;
  const own = { uBones: { value: tex }, uBoneSize: { value: new THREE.Vector2(bones.width, bones.height) }, uWear: { value: wearTex } };
  const bind = <M extends THREE.Material>(m: M) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s, g) => { Object.assign(s.uniforms, own); f.call(m, s, g); }; return m; };
  const skin = paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), {
    key: 'folk', snow: '0.', pars: `${BODY}uniform sampler2D uWear;`,
    normal: `${RIG}\n vec3 objectNormal = turn(vec3(dot(normal, B[0].xyz), dot(normal, B[1].xyz), dot(normal, B[2].xyz)));`,
    vertex: `transformed = iA.xyz + turn(vec4(position, 1.) * B) * iB.w; if (_bone.w > .5) vColor.rgb = texelFetch(uWear, ivec2(int(_bone.w + .5), int(iC.x)), 0).rgb * (color.r / .6);`,
  });
  // màu đỉnh tính trước `begin_vertex` trong mã của three, nên ghi đè được ngay ở `vertex`
  bind(skin);
  const depth = new THREE.MeshDepthMaterial(); depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, own); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${BODY}`).replace('#include <begin_vertex>', `${RIG}\n vec3 transformed = iA.xyz + turn(vec4(position, 1.) * B) * iB.w;`); }; depth.customProgramCacheKey = () => 'city-depth-folk';

  const make = (name: string, base: THREE.BufferGeometry, m: THREE.Material, share?: THREE.InstancedInterleavedBuffer) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    const buf = share ?? new THREE.InstancedInterleavedBuffer(new Float32Array(count * STRIDE), STRIDE); buf.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 4, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(buf, 2, 8)); g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, m); mesh.name = name; mesh.frustumCulled = false; group.add(mesh); return { mesh, g, buf, a: buf.array as Float32Array, n: 0 };
  };
  const sets = TIERS.map((l, i) => (i < NEAR ? [] : FARS).map((k) => { const o = make(`người bậc ${l} ${k}`, kit.get(`${k}~${l}`)!, skin); o.mesh.castShadow = o.mesh.receiveShadow = true; o.mesh.customDepthMaterial = depth; return o; }));

  /** đồ theo dáng; mũ nghề của người cũ. `wears`: dáng hay nghề nào dùng món nào */
  const things = real ? Object.entries(bones.props ?? {}).filter(([k, d]) => d.for && NAMES.some((n) => n === d.for || real[n].job === d.for) && k !== 'tool-baby' && kit.has(`${k}~0`)) : [], thingsOf = NAMES.map((n) => things.flatMap(([, d], j) => (n === d.for || real?.[n].job === d.for ? [j] : [])));
  // người ở gần, mọi dáng, và đồ đội, đồ cầm: một lệnh. Có ảnh thì màu lấy từ lớp ảnh của người đó, không thì từ màu đỉnh
  let herd: Herd | null = null; const shapes: number[][] = [], thingShape: number[] = [], /** lớp ảnh theo bậc và dáng; bậc nào không có UV thì dùng màu đỉnh */ layerOf = TIERS.map((l) => NAMES.map((n) => (kit.get(`${n}~${l}`)?.attributes.uv ? photos?.layer[n] ?? -1 : -1)));
  if (real) {
    const near = herded(bind(paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), { key: 'folk-near', snow: '0.', pars: `${BODY}uniform sampler2D uWear; varying vec2 vPic; flat varying float vLayer; varying vec3 vAlt;`,
      normal: `${RIG}\n vec3 objectNormal = turn(vec3(dot(normal, B[0].xyz), dot(normal, B[1].xyz), dot(normal, B[2].xyz)));`,
      vertex: `transformed = iA.xyz + turn(vec4(position, 1.) * B) * iB.w; vPic = uv; vLayer = iC.z; /* alpha dưới 1 là phần không theo màu của vùng: ở da là tóc, râu, chân mày; ở quần áo là cà vạt, cúc, chữ in, giữ màu gốc */ vAlt = abs(_bone.w - 1.) < .5 ? texelFetch(uWear, ivec2(2, int(iC.x)), 0).rgb / max(texelFetch(uWear, ivec2(1, int(iC.x)), 0).rgb, vec3(.01)) : vec3(1.); vec3 dye = _bone.w > .5 ? texelFetch(uWear, ivec2(int(_bone.w + .5), int(iC.x)), 0).rgb / .6 : vec3(1.); if (_bone.w > 2.5) vAlt = 1. / max(dye, vec3(.01));
  if (vLayer > -.5) vColor = vec4(dye, 1.); /* ảnh đã chia cho màu trung bình của vùng, nhân lại màu của người này */ else if (_bone.w > .5) vColor.rgb = dye * color.r;`,
      fragPars: 'varying vec2 vPic; flat varying float vLayer; varying vec3 vAlt; uniform sampler2DArray uPics;', frag: '{ vec4 t = texture(uPics, vec3(vPic, max(vLayer, 0.))); if (vLayer > -.5) { if (t.a < .5) discard; diffuseColor.rgb *= t.rgb * mix(vec3(1.), vAlt, clamp((1. - t.a) * 2.5, 0., 1.)); } }' })), ['iA', 'iB', 'iC']);
    const f = near.onBeforeCompile; near.onBeforeCompile = (s, g) => { f.call(near, s, g); s.uniforms.uPics = { value: photos?.tex ?? null }; };
    const dark = new THREE.MeshDepthMaterial(); dark.onBeforeCompile = depth.onBeforeCompile; dark.customProgramCacheKey = depth.customProgramCacheKey; herded(dark, ['iA', 'iB', 'iC']);
    const all = new Map<string, THREE.BufferGeometry>(); for (const l of TIERS.slice(0, NEAR)) for (const n of NAMES) all.set(`${n}~${l}`, kit.get(`${n}~${l}`)!); for (const [k] of things) all.set(`${k}~0`, kit.get(`${k}~0`)!);
    for (const n of FARS) all.set(`${n}~2`, kit.get(`${n}~2`)!); /* chỉ để đổ bóng cho bậc 1 */ herd = new Herd('người ở gần', all, LAYOUT, near, dark, Math.min(count * 2, 1536), 3); group.add(herd); for (const l of TIERS.slice(0, NEAR)) shapes.push(NAMES.map((n) => herd!.shape(`${n}~${l}`))); shapes.push(NAMES.map((n) => herd!.shape(`${far2(n)}~2`))); for (const [k] of things) thingShape.push(herd.shape(`${k}~0`));
  }
  const hats = real ? [] : jobs.map((j) => { const o = make(`mũ ${j[0]}`, kit.get(`${j[0]}~0`)!, skin); o.mesh.castShadow = o.mesh.receiveShadow = true; o.mesh.customDepthMaterial = depth; return o; });

  // ── người ở rất xa ──
  const quad = new THREE.PlaneGeometry(2, 2); quad.deleteAttribute('uv'); { const c = new Uint16Array(16).fill(65535); quad.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); quad.setAttribute('_bone', new THREE.BufferAttribute(new Uint8Array(16), 4)); }
  const dot = bind(paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, transparent: true, depthWrite: false }), {
    key: 'dot', snow: '0.', pars: `attribute vec4 iA, iB; attribute vec2 iC; uniform sampler2D uWear; flat varying vec3 vSkin, vHair, vTop, vLeg; varying vec3 vM; flat varying vec4 vFace; flat varying vec2 vRun;`,
    normal: `vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), camB = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vec3 objectNormal = normalize(vec3(0., .8, 0.) + camB * .6);`,
    vertex: `float H = ${real ? '1.74' : '1.52'} * iB.w, L = .5 * H * camU.y + ${real ? '.3' : '.46'}; int who = int(iC.x);
  vec3 f = vec3(sin(iA.w), 0., cos(iA.w)); vFace = vec4(dot(f, camR), dot(f, camU), dot(f, camB), iC.y); vRun = iB.xy; // vệt mờ khi tua nhanh: nửa chiều dài, độ đậm
  vec2 ext = vec2(${real ? '.46' : '.62'}, L) + abs(vFace.xy) * iB.x; transformed = iA.xyz + vec3(0., H * .5, 0.) + camR * position.x * ext.x + camU * position.y * ext.y; vM = vec3(position.xy * ext, H);
  vSkin = texelFetch(uWear, ivec2(1, who), 0).rgb; vHair = texelFetch(uWear, ivec2(2, who), 0).rgb; vTop = texelFetch(uWear, ivec2(3, who), 0).rgb; vLeg = texelFetch(uWear, ivec2(4, who), 0).rgb;
  vColor = vec4(1.);`,
    fragPars: `flat varying vec3 vSkin, vHair, vTop, vLeg; varying vec3 vM; flat varying vec4 vFace; flat varying vec2 vRun;`,
    // đầu, thân, hai chân: ba khối tròn chiếu lên mặt phẳng nhìn, chân vung theo nhịp bước
    frag: `{ float up = viewMatrix[1][1], aa = fwidth(vM.y) * .8, sw = sin(vFace.w * 6.2832) * .24 * step(0., vFace.w); vec2 p = vM.xy, f = vFace.xy; if (vRun.x > .01) { float fl = max(length(f), .05); vec2 ax = f / fl; p -= ax * clamp(dot(p, ax), -vRun.x * fl, vRun.x * fl); } vec4 c = vec4(vLeg, 0.);
${real ? `float S = vM.z / 1.74; vec2 side = vec2(f.y, -f.x) * .09 * S, hip = vec2(0., (.86 * S - vM.z * .5) * up), foot = vec2(0., (.06 * S - vM.z * .5) * up);
    vec2 la = p - hip - side, lb = foot + f * sw * 1.3 - hip; float d1 = length(la - lb * clamp(dot(la, lb) / max(dot(lb, lb), .001), 0., 1.)) - .085 * S; la = p - hip + side; lb = foot - f * sw * 1.3 - hip; float d2 = length(la - lb * clamp(dot(la, lb) / max(dot(lb, lb), .001), 0., 1.)) - .085 * S; c.a = 1. - smoothstep(-aa, aa, min(d1, d2));
    float t = length((p - vec2(0., (1.16 * S - vM.z * .5) * up)) / (vec2(.25, .3 * up + .13 * (1. - up)) * S)) - 1.; float k = 1. - smoothstep(-aa * 3., aa * 3., t); c = vec4(mix(c.rgb, vTop, k), max(c.a, k));
    vec2 h = p - vec2(0., (1.58 * S - vM.z * .5) * up); float e = 1. - smoothstep(-aa, aa, length(h) - .135 * S); vec3 face = mix(vHair, vSkin, smoothstep(-.03, .05, dot(h, f) + vFace.z * .09 - .04 + (.03 - h.y) * .35 * step(0., vFace.z)));
    c = vec4(mix(c.rgb, face, e), max(c.a, e));` : `vec2 a = vec2(0., (.16 - vM.z * .5) * up); vec2 side = vec2(f.y, -f.x) * .13; float d1 = length(p - a - side - f * sw) - .14, d2 = length(p - a + side + f * sw) - .14; c.a = 1. - smoothstep(-aa, aa, min(d1, d2));
    float t = length((p - vec2(0., (.6 - vM.z * .5) * up)) / vec2(.36, .27 + .06 * up)) - 1.; float k = 1. - smoothstep(-aa * 3., aa * 3., t); c = vec4(mix(c.rgb, vTop, k), max(c.a, k));
    vec2 h = p - vec2(0., (1.13 - vM.z * .5) * up); float e = 1. - smoothstep(-aa, aa, length(h) - .36); vec3 face = mix(vHair, vSkin, smoothstep(-.05, .12, dot(h, f) + vFace.z * .22 - .1 + (.12 - h.y) * .35 * step(0., vFace.z)));
    c = vec4(mix(c.rgb, face, e), max(c.a, e));`} if (c.a < .02) discard; diffuseColor = vec4(c.rgb, c.a * vRun.y); }`,
  }));
  const far = make('người ở xa', quad, dot); far.mesh.renderOrder = 6; far.mesh.receiveShadow = true;
  // bóng của người ở xa: bản đồ bóng lúc đó quá thưa
  const spot = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uDir: { value: new THREE.Vector3() }, uDark: { value: 0.4 } }, vertexShader: `attribute vec4 iA, iB; uniform vec3 uDir; varying vec2 vP; void main() { vP = position.xy; vec2 d = normalize(uDir.xz + 1e-4), l = vec2(d.y, -d.x); float k = min(1.6, .8 / max(uDir.y, .3)); vec2 o = iA.xz - d * k * .5 + (d * position.y * (k * .5 + .3) + l * position.x * .34) * iB.w; gl_Position = projectionMatrix * viewMatrix * vec4(o.x, iA.y + .03, o.y, 1.); }`, fragmentShader: `uniform float uDark; varying vec2 vP; void main() { gl_FragColor = vec4(.02, .02, .05, uDark * (1. - smoothstep(.35, 1., dot(vP, vP)))); }` });
  const under = make('bóng người ở xa', quad, spot); under.mesh.renderOrder = 5;
  /** tam giác trung bình của một người ở từng bậc, và lúc đổ bóng */ const heft = TIERS.map((l) => NAMES.reduce((n, k) => n + (kit.get(`${l === '2' ? far2(k) : k}~${l}`)?.index?.count ?? 0) / 3, 0) / NAMES.length), sizes = new Float32Array(112); let tight = 1;

  // ── trạng thái hình của từng người ──
  const N = count, phase = new Float32Array(N), clipA = new Int8Array(N).fill(-1), clipB = new Int8Array(N), since = new Float32Array(N), yaw = new Float32Array(N), last = new Float32Array(N * 2), lod = new Int8Array(N).fill(FAR), tall = new Float32Array(N), clipsOf = NAMES.map((n) => { const L = real?.[n]?.clips ?? bones.clips; return ACTS.map((k) => L[k] ?? L[LEND[k]]); }), IDLE = ACTS.indexOf('idle'), SITS = [ACTS.indexOf('sit'), ACTS.indexOf('eat')];
  /** dáng của từng người, hàng đầu của dáng đó trong texture xương, bước dài mấy lần dáng gốc */
  const lookOf = new Uint8Array(N), rowOf = new Uint16Array(N), stepOf = new Float32Array(N).fill(1), /** nhịp của từng động tác, theo dáng */ beatOf = NAMES.map((n) => ACTS.map((k) => real?.[n]?.secOf?.[bones.clips[k] ? k : LEND[k]] ?? 1));
  for (let i = 0; i < N; i++) { const kid = ages[i] < 15; let small = kid; lookOf[i] = i & 3; if (real) { const n = who[i], L = real[n]; lookOf[i] = NAMES.indexOf(n); rowOf[i] = L.rows; stepOf[i] = L.stride * L.sec; small = kid && n !== 'child' && L.age !== 'child'; } tall[i] = (small ? 0.66 : 0.95) + r() * (real ? 0.09 : 0.12); phase[i] = r(); }
  const out = new Float64Array(5), vp = new THREE.Matrix4(), stats = { drawn: 0, lod: new Array<number>(FAR + 1).fill(0), ms: 0, /** đang lùi bậc mấy lần */ tight: 1 }, walk = bones.clips.walk, run = bones.clips.run ?? walk, /** chạy: dáng lấy từ bộ khác thì mượn dáng đi của bộ đó */ runOf = NAMES.map((n) => real?.[n]?.clips?.walk ?? run);
  /** chỗ của người trong công trình đang mở mái: do `roof.ts` điền */ let indoor: ((id: number, t: number) => { x: number; y: number; z: number; yaw: number; move: boolean; sit: number } | null) | null = null;
  const at = new Float32Array(N * 3);
  return {
    group, stats, at, wear: wearTex, spot,
    setIndoor(f: typeof indoor) { indoor = f; }, hatOf, /** người này đang mang dáng nào */ lookOfName: (i: number) => who[i] ?? "", /** cỡ từng người so với lưới gốc */ tall, /** hướng mặt đang vẽ */ yaw,
    /** `t`: giờ mô phỏng, `dt`: giây thật của khung này, `px`: điểm ảnh trên một mét ở quãng 1 m, `near`: hệ số quãng theo mức đồ hoạ, `big`: phóng người lên khi nhìn từ rất xa */
    update(sim: Sim, t: number, dt: number, camera: THREE.PerspectiveCamera, px: number, near: number, big: number, openHouse: number, speed = 1, /** nghìn tam giác cho người */ limit = Infinity, /** máy yếu: người ở bậc thô chỉ có vệt tối dưới chân */ flat = false) {
      const t0 = performance.now(), e = vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, cut = (real ? REAL_PX : PX).map((v) => v / near), folk = sim.folk;
      if (real) { // số đo của khung trước: tìm mức lùi nhỏ nhất đủ vừa ngân sách, rồi trượt dần tới đó để không ai đổi hình hàng loạt
        const cost = (k: number) => { let n = 0; for (let b = 0; b < sizes.length; b++) if (sizes[b]) { const h = 2 ** (b / 8); let l = 0; while (l < FAR && h < cut[l] * k) l++; if (l < FAR) n += sizes[b] * (heft[l] + (l === FAR - 1 ? (flat ? 0 : heft[l]) : heft[l + 1])); } return n / 1000; };
        let k = 1; while (k < 8 && cost(k) > limit * 1.05) k *= 1.05; /* lùi dần cho khỏi thấy nhảy hình, nhưng quá ngân sách 5% thì lùi ngay */ const least = k; while (k < 8 && cost(k) > limit) k *= 1.05; tight = Math.max(least, tight + (k - tight) * (dt ? 1 - Math.exp(-dt * 4) : 1)); for (let l = 0; l < cut.length; l++) cut[l] *= tight; sizes.fill(0); for (const l of sets) for (const o of l) o.mesh.castShadow = !flat;
      }
      // tua trên 8 lần: chân không theo kịp nữa, người đang đi thành vệt mờ dài đúng bằng quãng họ đi trong 1/8 giây, tối đa 5 m
      const lilt = clamp((speed - 1.2) / 3, 0, 1), reach = walk.stride * walk.sec * (1 - lilt) + run.stride * run.sec * lilt; const rush = clamp((speed - 8) / 8, 0, 1), trail = Math.min(5, 1.15 * speed * 0.125) * 0.5 * rush;
      for (const l of sets) for (const o of l) o.n = 0; for (const o of hats) o.n = 0; far.n = under.n = 0; herd?.begin(); stats.lod.fill(0);
      for (let i = 0; i < N; i++) {
        const p = folk[i]; let x: number, z: number, y = CURB, to: number, want: number;
        if (p.state === WALKING) { along(p, t, out); x = out[0]; z = out[1]; to = out[2]; y = out[4]; want = out[3] ? 0 : IDLE; }
        else if (p.state === PLACED) { x = p.x; z = p.z; to = p.yaw; want = Math.max(0, p.act); }
        else { if (p.state !== INSIDE || p.inside !== openHouse || !indoor) { lod[i] = FAR; at[i * 3 + 1] = -1; continue; } const s = indoor(i, t); if (!s) { lod[i] = FAR; at[i * 3 + 1] = -1; continue; } x = s.x; y = s.y; z = s.z; to = s.yaw; want = Math.max(0, p.act); if (SITS.includes(want)) y += SEAT * tall[i] * s.sit; if (s.move) want = 0; }
        // quãng vừa đi, theo hình đã vẽ: tua nhanh hay dừng thì nhịp chân vẫn khớp đất
        const dx = x - last[i * 2], dz = z - last[i * 2 + 1], moved = Math.hypot(dx, dz); last[i * 2] = x; last[i * 2 + 1] = z; at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z;
        // ngoài khung hình thì chỉ giữ nhịp, khỏi tính tiếp
        const w = e[3] * x + e[7] * y + e[11] * z + e[15], cx = e[0] * x + e[4] * y + e[8] * z + e[12], cy = e[1] * x + e[5] * y + e[9] * z + e[13], pad = 2.4 * big;
        if (w < 0.1 || Math.abs(cx) > w + pad * 2.5 || cy > w + pad * 2.5 || cy < -w - pad * 5) { yaw[i] = to; clipA[i] = want; since[i] = 9; continue; }
        if (moved > 3) { yaw[i] = to; } else yaw[i] += Math.atan2(Math.sin(to - yaw[i]), Math.cos(to - yaw[i])) * (1 - Math.exp(-dt * 9));
        if (want !== clipA[i]) { if (clipA[i] >= 0) { clipB[i] = clipA[i]; since[i] = 0; } clipA[i] = want; } since[i] += dt;
        const clip = clipsOf[lookOf[i]], c = clip[want]; phase[i] += want === 0 ? Math.min(moved / (reach * tall[i] * stepOf[i]), dt * 2.6) : dt / (c.sec * beatOf[lookOf[i]][want]); phase[i] -= Math.floor(phase[i]);
        // bậc chi tiết theo cỡ trên màn hình, lên và xuống lệch nhau 8% để không nhấp nháy
        const h = (1.7 * tall[i] * big * px) / w; if (real) sizes[Math.max(0, Math.min(sizes.length - 1, Math.round(Math.log2(h) * 8)))]++; let l = 0; while (l < FAR && h < cut[l] * (lod[i] > l ? 1.04 : 0.96)) l++; if (rush > 0 && want === 0) l = FAR; // bóng của người ở gần dùng hình thô hơn một bậc
        let slot = -1; const look = lookOf[i]; if (l < NEAR) { slot = herd!.take(shapes[l][look], shapes[l + 1][look]); if (slot < 0) l = NEAR; } lod[i] = l; stats.lod[l]++;
        const o = slot >= 0 ? null : l === FAR ? far : sets[l][farOf[look]], a = o ? o.a : herd!.a, k = o ? o.n++ * STRIDE : slot, f = phase[i]; if (!o) a[k + 10] = layerOf[l][look];
        a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = yaw[i]; a[k + 4] = rowOf[i] + c.row + f * c.frames; const fade = clamp(1 - since[i] / 0.22, 0, 1);
        if (fade > 0) { const b = clip[clipB[i]]; a[k + 5] = rowOf[i] + b.row + f * b.frames; a[k + 6] = fade; } else if (want === 0) { const g = runOf[lookOf[i]]; a[k + 5] = rowOf[i] + g.row + f * g.frames; a[k + 6] = lilt; } else { a[k + 5] = 0; a[k + 6] = 0; }
        if (real && l < near0) for (const j of thingsOf[look]) { const q = herd!.take(thingShape[j], thingShape[j]); if (q < 0) break; for (let g = 0; g < 7; g++) a[q + g] = a[k + g]; a[q + 7] = tall[i] * big; a[q + 8] = i; a[q + 9] = f; a[q + 10] = -1; }
        if (!real && l === 0 && hatOf[i] >= 0) { const H = hats[hatOf[i]], q = H.n++ * STRIDE; for (let j = 0; j < 7; j++) H.a[q + j] = a[k + j]; H.a[q + 7] = tall[i] * big; H.a[q + 8] = i; H.a[q + 9] = f; }
        if (l === FAR || (flat && l === FAR - 1)) { const q = under.n++ * STRIDE; for (let g = 0; g < 4; g++) under.a[q + g] = a[k + g]; under.a[q + 7] = tall[i] * big; }
        if (l === FAR) { const go = want === 0 ? trail : 0; a[k + 4] = go; a[k + 5] = go ? 1 - 0.45 * rush : 1; } a[k + 7] = tall[i] * big; a[k + 8] = i; a[k + 9] = want === 0 ? f : -1;
      }
      herd?.end(); stats.drawn = far.n + stats.lod.slice(0, NEAR).reduce((n, v) => n + v, 0) - hats.reduce((n, o) => n + o.n, 0); for (const l of [...sets, hats]) for (const o of l) { stats.drawn += o.n; o.g.instanceCount = o.n; if (o.n) { o.buf.clearUpdateRanges(); o.buf.addUpdateRange(0, o.n * STRIDE); o.buf.needsUpdate = true; } }
      for (const o of [far, under]) { o.g.instanceCount = o.n; if (o.n) { o.buf.clearUpdateRanges(); o.buf.addUpdateRange(0, o.n * STRIDE); o.buf.needsUpdate = true; } }
      stats.tight = tight; stats.ms = performance.now() - t0;
    },
  };
}
export type Crowd = ReturnType<typeof buildCrowd>;
