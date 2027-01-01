// Đất và rừng quanh thành phố: một lưới, một lệnh vẽ. Hình ở build/quanh.ts; ở đây là vật liệu và màu theo mùa.
// Thửa ruộng tính trong shader từ bảng tâm thửa (cùng công thức với `plot` ở build/quanh.ts) nên ranh, tường đá nét ở mọi khoảng cách mà không tốn ảnh to. Tán rừng đọc từ một ảnh lát được có mipmap.
import * as THREE from 'three';
import type { Packed } from '../build/kit.ts';
import { CELL, CROWN, MASK, NEAR, REACH, SITES, type Quanh } from '../build/quanh.ts';
import { U } from './gfx.ts';
import { paint } from './paint.ts';

type Four = [number, number, number, number];
/** xuân, hạ, thu, đông */
const SOIL: Four[] = [
  /* nền rừng */ [0x6f6e4d, 0x606848, 0x84603f, 0x6e6252], /* cày */ [0x70523b, 0x7b6547, 0x80634a, 0x6f5d4c], /* cỏ khô */ [0x93a568, 0xa9a56e, 0xac9a68, 0x9c8f70], /* hoa màu */ [0x80684a, 0x758b56, 0xb09a5e, 0x8d7c62], /* đồng thả */ [0x93b06c, 0x869a66, 0x959862, 0x928b6e],
  /* vườn cây */ [0x8ba46a, 0x809562, 0x91955f, 0x8f896c], /* gốc đốn */ [0x8a7a5a, 0x8d8458, 0x8f7850, 0x80735f], /* đồng hoang */ [0x969768, 0x949866, 0xa5895a, 0x958566], /* đầm mặn */ [0x99a06a, 0x92a262, 0xb59253, 0xa18d66],
];
const LEAF: Four[] = [[0xa9c070, 0x70905a, 0xa8482f, 0x85776a], [0xb9c97c, 0x7f985f, 0xc77a38, 0x7a6d62], [0x9db76d, 0x668554, 0xcea24a, 0x8f8276], [0xc0b083, 0x8a9e65, 0x946a40, 0x6f6358]];
/** cỏ sân, công viên nhân thêm */ const TURF: [number, number, number][] = [[0.98, 1.14, 0.84], [1, 1, 1], [1.06, 0.95, 0.78], [1.16, 0.93, 0.82]], /** lá đổi sang màu mùa bao nhiêu */ TURN = [0.72, 0.12, 0.9, 1];
const vec = (n: number) => Array.from({ length: n }, () => new THREE.Color()), own = { uDat: { value: vec(SOIL.length) }, uTan: { value: null as THREE.Texture | null }, uThua: { value: null as THREE.Texture | null }, uNen: { value: null as THREE.Texture | null } };
/** `k`: 0 xuân, 1 hạ, 2 thu, 3 đông; số lẻ là đang chuyển mùa */
export function season(k: number): void {
  const a = ((Math.floor(k) % 4) + 4) % 4, b = (a + 1) % 4, t = k - Math.floor(k), c = new THREE.Color(), set = (o: THREE.Color, f: Four) => { o.set(f[a]).lerp(c.set(f[b]), t); }; SOIL.forEach((f, i) => { set(own.uDat.value[i], f); }); LEAF.forEach((f, i) => { set(U.uLa.value[i], f); });
  U.uLaK.value = TURN[a] + (TURN[b] - TURN[a]) * t; U.uHoa.value = (a === 0 ? 1 - t : 0) + (b === 0 ? t : 0); U.uCo.value.setRGB(...([0, 1, 2].map((i) => TURF[a][i] + (TURF[b][i] - TURF[a][i]) * t) as [number, number, number]));
}
const f = (v: number) => v.toFixed(3), DEEP = (REACH * 2).toFixed(1);
const PARS = `uniform sampler2D uTan, uThua, uNen; uniform vec3 uDat[${SOIL.length}], uLa[4]; varying float vLoai; vec3 tanN = vec3(0.); float tanK = 0.;
vec2 warpOf(vec2 p) { return p + vec2(9. * sin(p.y * .021 + 1.3) + 4. * sin(p.y * .053 + .4), 9. * sin(p.x * .019 + 2.1) + 4. * sin(p.x * .047 + 1.7)); }
vec4 siteOf(ivec2 c) { return texelFetch(uThua, clamp(c, ivec2(0), ivec2(${SITES - 1})), 0); }
/** một mảng tán: màu theo mùa, thông xanh quanh năm mọc thành vạt; ghi pháp tuyến vào tanN */
vec3 tanOf(vec2 uv, vec2 p, vec3 wn, float side) {
  vec4 T = mix(texture2D(uTan, uv / 56.), texture2D(uTan, vec2(uv.x * .79 + uv.y * .61, uv.y * .79 - uv.x * .61) / 73.), smoothstep(.44, .56, soft(p * .019 + 40.))); vec2 n = T.xy * 2. - 1.; /* hai lượt lát lệch hướng, xen vạt: nhìn xa không thấy ô lặp */ float stand = soft(p * .0085 + 3.) * .7 + soft(p * .031) * .3, id = clamp(T.w * .62 + soft(p * .021 + 8.) * .5 + soft(p * .0047 + 1.) * .5 - .32, 0., .999);
  float q = id * 3.; vec3 c = q < 1. ? mix(uLa[0], uLa[1], q) : q < 2. ? mix(uLa[1], uLa[2], q - 1.) : mix(uLa[2], uLa[3], q - 2.); float pine = max(smoothstep(.56, .66, stand), smoothstep(.84, .9, T.w) * .85); c = mix(c, vec3(.056, .112, .072), pine); c = mix(c, vec3(.74, .78, .86), uSnow * (1. - pine) * (.2 + .62 * smoothstep(.95, .3, T.z))); /* rừng trơ cành: từ trên thấy tuyết dưới gốc qua kẽ tán */
  tanN = side > .5 ? vec3(0., n.y, 0.) : vec3(n.x, 0., -n.y); tanK = 1.15; return c * mix(1., T.z, .8 - .5 * uSnow) * (.86 + .28 * soft(p * .012 + 5.)); }
`;
const FRAG = `{ vec2 p = vec2(vAt.x, -vAt.z); float px = length(fwidth(vAt.xz)), ao = vColor.r, eye_ = distance(cameraPosition, vAt); bool can = vLoai > .5 && vLoai < 1.5; vec3 wn = normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz);
  if (vLoai > 2.5) diffuseColor.rgb *= .72 + .5 * soft(vAt.xz * .5 + vAt.y * .8);
  else if (can) { bool side = wn.y < .55; vec2 uv = side ? vec2(abs(wn.x) > abs(wn.z) ? vAt.z : vAt.x, vAt.y * 1.25) : p; diffuseColor.rgb = tanOf(uv, p, wn, side ? 1. : 0.) * ao; }
  else {
    vec4 M = texture2D(uNen, p / ${DEEP} + .5); vec2 w = warpOf(p), g = (w + ${f(REACH)}) / ${f(CELL)}; ivec2 gi = ivec2(floor(g)); vec4 S[9]; int best = 0; float d = 1e9;
    for (int i = 0; i < 9; i++) { ivec2 c = gi + ivec2(i % 3 - 1, i / 3 - 1); vec4 s = siteOf(c); s.xy += vec2(c); S[i] = s; vec2 v = s.xy - g; float k = dot(v, v); if (k < d) { d = k; best = i; } }
    vec4 A = S[best]; float wall = 60.; for (int i = 0; i < 9; i++) if (i != best) { vec2 v = S[i].xy - A.xy; wall = min(wall, dot((A.xy + S[i].xy) * .5 - g, normalize(v)) * ${f(CELL)}); }
    int kind = int(A.z * 10.2 + .5); float id = A.w, a = id * 6.2832, u = dot(p, vec2(cos(a), sin(a))), v = dot(p, vec2(-sin(a), cos(a))), near_ = 1. - smoothstep(.35, 1.1, px), deep = vLoai > 1.5 || max(abs(p.x), abs(p.y)) > ${f(NEAR - 6)} ? 1. : 0.;
    vec3 c = uDat[min(kind, 7)] * (.86 + .28 * hash1(vec2(id * 91., 3.))) * (.9 + .2 * soft(p * .045)) * (1. + .14 * (soft(p * .6) - .5) * near_);
    if (kind == 1 || kind == 3) c *= 1. + (kind == 1 ? .16 : .24) * sin(u * (kind == 1 ? 4.6 : 5.4)) * (1. - smoothstep(.25, .75, px)) + .05 * sin(u * .7);
    else if (kind == 2) c *= 1. + .07 * sin(u * 1.1) * near_;
    else if (kind == 5) { vec2 q = vec2(u / 8., v / 7.); float r = length((fract(q) - .5) * vec2(8., 7.)); c = mix(c, uLa[1] * .55, .75 * (1. - smoothstep(1.9, 2.5 + px, r)) + .24 * smoothstep(2., 6., px)); }
    else if (kind == 6) { float s = hash1(floor(p / 3.1)), r = length((fract(p / 3.1) - .5) * 3.1 + (s - .5)); c = mix(c, vec3(.42, .33, .22), step(.55, s) * (1. - smoothstep(.34, .42 + px, r)) * (1. - smoothstep(.5, 1.6, px))); c *= .82 + .36 * soft(p * .21); }
    else if (kind == 7) c = mix(c, uLa[1] * .6, smoothstep(.55, .72, soft(p * .19) * .6 + soft(p * .05 + 9.) * .4) * .75);
    float tree = kind == 0 ? smoothstep(.3, .6, M.r) : 0.; // bờ thửa: tường đá xám, bụi rậm hai bên
    float scrub = (1. - smoothstep(1.2, 3.4 + 2.2 * soft(p * .13), wall + px * .3)) * smoothstep(.3, .62, soft(p * .083 + 2.)) * (1. - M.b); c = mix(c, uLa[2] * .5, scrub * .7);
    c = mix(c, vec3(.36, .345, .325) * (.75 + .5 * soft(p * 2.7)), clamp((.62 - wall) / max(px, .05) + .5, 0., 1.) * min(1., 1.1 / max(px, .1)) * .85 * (1. - M.b * .6) * step(.02, M.r + M.g + .1));
    if (tree > 0. && deep > .5) c = mix(c, tanOf(p, p, wn, 0.), tree); tanK *= tree;
    if (M.g > .02) { // đầm mặn: cỏ cao uốn theo lạch nước
      float l = abs(soft(p * .021 + 4.) - .5 + .12 * (soft(p * .09) - .5)), creek = 1. - smoothstep(.012, .03 + px * .004, l); vec3 q = uDat[8] * (.8 + .34 * soft(p * .05 + 6.)) * (1. + .2 * (soft(vec2(p.x * .5 + p.y * .3, p.y * 1.7)) - .5) * near_); c = mix(c, mix(q, vec3(.05, .1, .12), creek * .9), smoothstep(.15, .6, M.g)); }
    c = mix(c, uDat[4] * (.88 + .2 * soft(p * .07)), M.b * .75); diffuseColor.rgb = c;
  }
  diffuseColor.rgb *= (1. - .22 * uWet.x) * mix(vec3(1.), vec3(.66, .58, .62), uNight * uNight); }`;
const CUT = 'if (tanK > .01) normal = normalize(normal + (viewMatrix * vec4(tanN * tanK, 0.)).xyz);';

const picture = (d: Uint8Array<ArrayBuffer>, n: number, mip: boolean) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = mip || n === MASK ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : t.magFilter; t.generateMipmaps = mip; if (mip) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; } t.needsUpdate = true; return t; };
function merge(l: Packed[]): THREE.BufferGeometry {
  const n = l.reduce((a, p) => a + p.pos.length / 3, 0), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), tag = new Uint8Array(n * 4), idx = new Uint32Array(l.reduce((a, p) => a + p.idx.length, 0)); let v = 0, i = 0; for (const p of l) { pos.set(p.pos, v * 3); nor.set(p.nor, v * 4); col.set(p.col, v * 4); tag.set(p.tag, v * 4); for (let k = 0; k < p.idx.length; k++) idx[i + k] = p.idx[k] + v; v += p.pos.length / 3; i += p.idx.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('_tag', new THREE.BufferAttribute(tag, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
/** Phần ngoài thành phố chia thành múi theo góc, chỉ số xếp liền hai vòng: mỗi lượt vẽ chỉ lấy đúng cung máy quay thấy, vẫn một lệnh. Đứng trong phố nhìn xuống thì gần như không vẽ gì ở vành này. */
const WEDGE = 24, CORE = 430;
function split(g: THREE.BufferGeometry): { near: THREE.BufferGeometry; ring: THREE.BufferGeometry; range: (camera: THREE.Camera) => void } {
  const P = g.getAttribute('position').array as Float32Array, I = g.index!.array as Uint32Array, core: number[] = [], part = Array.from({ length: WEDGE }, () => [] as number[]), box = part.map(() => new THREE.Box3()), v = new THREE.Vector3();
  for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]], x = t.reduce((a, k) => a + P[k * 3], 0) / 3, z = t.reduce((a, k) => a + P[k * 3 + 2], 0) / 3; if (Math.min(...t.map((k) => Math.hypot(P[k * 3], P[k * 3 + 2]))) < CORE) { core.push(...t); continue; } const w = Math.min(WEDGE - 1, Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * WEDGE)); part[w].push(...t); for (const k of t) box[w].expandByPoint(v.fromArray(P, k * 3)); }
  const near = g.clone(), ring = g.clone(), from = [0]; near.setIndex(core); for (let i = 0; i < WEDGE * 2; i++) from.push(from[i] + part[i % WEDGE].length); ring.setIndex(new THREE.BufferAttribute(new Uint32Array([...part, ...part].flat()), 1)); const F = new THREE.Frustum(), M = new THREE.Matrix4(), seen = new Array<boolean>(WEDGE);
  return { near, ring, range(camera) { F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let any = false; for (let i = 0; i < WEDGE; i++) any = (seen[i] = part[i].length > 0 && F.intersectsBox(box[i])) || any; if (!any) { ring.setDrawRange(0, 0); return; } /* khoảng không thấy dài nhất nằm ngoài cung cần vẽ */ let best = 0, end = 0, run = 0; for (let i = 0; i < WEDGE * 2; i++) { run = seen[i % WEDGE] ? 0 : run + 1; if (run > best && run < WEDGE) { best = run; end = i; } } const a = (end + 1) % WEDGE; ring.setDrawRange(from[a], from[a + WEDGE - best] - from[a]); } };
}
export function buildQuanh(q: Quanh): THREE.Group {
  own.uTan.value = picture(q.canopy, CROWN, true); own.uThua.value = picture(q.sites, SITES, false); own.uNen.value = picture(q.mask, MASK, false);
  const m = paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { key: 'quanh', pars: 'varying float vLoai;', vertex: 'vLoai = _tag.w;', fragPars: PARS, frag: FRAG, cut: CUT, snow: 'tanK > .5 ? .16 : .78 + .22 * smoothstep(.3, .6, soft(vAt.xz * .05))' }), was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, own); was.call(m, s, r); };
  const { near, ring, range } = split(merge([q.land, q.shell, q.far])), root = new THREE.Group(); for (const [g, name] of [[near, 'ven thành phố'], [ring, 'quanh thành phố']] as const) { const mesh = new THREE.Mesh(g, m); mesh.name = name; mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); if (g === ring) mesh.onBeforeRender = (_r, _s, camera) => { range(camera); }; } return root;
}
