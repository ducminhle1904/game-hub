// Báo trước đòn đánh: đúng hình `Shape` server dùng để tính trúng, đầy dần từ t0 tới t1.
// Mỗi loại khác cả màu lẫn hoa văn để người mù màu vẫn đọc được.
import * as THREE from 'three';
import type { GameEvent, Shape, TeleKind } from '../../../shared/types.ts';

const MAX = 48;
const KIND: Record<TeleKind, number> = { danger: 0, stack: 1, spread: 2, ally: 3 };
/** roll: m/giây của vật đang lăn dọc vùng này (đá của Kẻ Lăn Đá): vùng ngắn dần từ phía sau, chỉ còn khúc nó sắp lăn tới */
export type Tele = Extract<GameEvent, { k: 'tele' }> & { roll?: number };

const VERT = /* glsl */ `
attribute vec4 iA, iB, iC;
varying vec2 p; varying vec4 vB, vC;
void main(){
  vB = iB; vC = iC;
  float shape = iC.x, ext = shape == 2. ? iB.x : (shape == 3. ? iB.y : iB.x);
  vec2 q = position.xz * (ext + .25);
  if (shape == 2.) q = vec2(position.x * (iB.y*.5 + .25), (position.z*.5 + .5) * (iB.x + .5) - .25);
  p = q;
  float c = cos(iA.z), s = sin(iA.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + q.x*c + q.y*s, .07 + iA.w, iA.y - q.x*s + q.y*c, 1.);
}`;
/** GLSL: sọc lặp, sáng ở phần từ c tới 1 của mỗi nhịp x, mép mượt đúng một điểm ảnh */
export const BARS = 'float bars(float c, float x){ float h = (1. - c)*.5, w = fwidth(x); return smoothstep(h + w, h - w, abs(fract(x - c*.5) - .5)); }';
// B: tham số hình (r | r,a | l,w | r0,r1); C: x hình, y loại, z độ đầy, w hiện. Dùng chung cho tấm trên sàn và cho lửa, băng nằm đè lên nó.
const INK = /* glsl */ `
${BARS}
vec3 teleEdge(vec2 p, vec4 B, int shape){ // (cách mép: âm là trong, phần đường từ gốc, quãng từ gốc)
  float r = length(p);
  if (shape == 0) return vec3(r - B.x, r / B.x, r);
  if (shape == 1) { float half_ = B.y*.5, an = abs(atan(p.x, p.y)), side = r * sin(clamp(an - half_, -1.5708, 1.5708)); return vec3(max(r - B.x, side), r / B.x, r); }
  if (shape == 2) return vec3(max(abs(p.x) - B.y*.5, max(-p.y, p.y - B.x)), p.y / B.x, p.y);
  return vec3(max(B.x - r, r - B.y), (r - B.x) / max(.001, B.y - B.x), r); }
float telePat(vec2 p, vec3 e, vec4 B, vec4 C, float t){ // 1 = trên sọc, 0 = kẽ
  int shape = int(C.x + .5), kind = int(C.y + .5); float along = e.z, r = length(p);
  float pat = 0.;
  if (kind == 0) pat = bars(.55, (p.x + p.y) * 1.15 - t*.6);
  else if (kind == 3) pat = bars(.86, along*1.4 - t);
  else if (kind == 4) pat = bars(.68, p.x*2.2) * .3 + bars(.8, (along - abs(p.x))*.6) * .6;
  else {
    // mũi tên chữ V chạy vào tâm (stack) hoặc ra ngoài (spread)
    float an = atan(p.x, p.y), seg = 6.2832 / 6.;
    float side = (mod(an + seg*.5, seg) - seg*.5) * max(r, .001);
    float dir = kind == 1 ? -1. : 1.;
    float v = (r*dir + abs(side)*.9*1.) * 1.25 - t*1.6;
    float R = shape == 2 ? B.x : (shape == 3 ? B.y : B.x);
    pat = bars(.62, v) * smoothstep(.42 + fwidth(r), .42 - fwidth(r), abs(side)) * smoothstep(.3, .55, r) * step(r, R - .2);
  }
  return pat;
}
vec4 teleInk(vec2 p, vec3 e, vec4 B, vec4 C, float aa, float t){
  int shape = int(C.x + .5), kind = int(C.y + .5); float k = C.z, d = e.x, f = e.y;
  float inside = smoothstep(aa, -aa, d);
  float border = smoothstep(aa, -aa, abs(d + .06) - .07);
  float shadow = smoothstep(aa, -aa, abs(d - .07) - .07);
  if (inside + shadow < .01) return vec4(0.);
  vec3 c = kind == 0 ? vec3(1., .2, .02) : kind == 1 ? vec3(1., .72, .02) : kind == 2 ? vec3(.55, .12, 1.) : kind == 3 ? vec3(.05, .55, 1.) : vec3(1., .66, .06);
  float pat = telePat(p, e, B, C, t);
  float filled = smoothstep(.012, -.012, f - k);
  float front = smoothstep(.07, 0., abs(f - k)) * step(.02, k);
  float rim = smoothstep(.45, 0., -d);
  float a = inside * (.13 + .22*filled + .3*pat + .22*rim + .5*front);
  vec3 col = c * (.85 + .6*front + .35*pat);
  // dải vàng của xe rồng dài và sáng: không nhấp nháy lúc đầy, cú xuất phát đã là chớp
  float flash = kind == 4 ? 0. : step(.92, k) * (.5 + .5*sin(t*30.));
  col = mix(col, vec3(1.), flash*.35*filled);
  a = max(a, border);
  col = mix(col, mix(c, vec3(1.), .55) * 1.6, border);
  float sh = shadow * (1. - inside) * .7;
  col = mix(col, vec3(0.), sh > 0. ? 1. : 0.);
  // dải 14 m của xe rồng phủ rộng: nhạt hơn vòng báo thường để lúc tắt không thành chớp
  // không có mép đầy quét qua: nó đổi sáng tối thêm một lượt trên cả dải
  if (kind == 4) a = inside * (.16 + .16*filled + .3*pat + .2*rim);
  if (kind == 4) a = max(a, border * .8);
  return vec4(col, max(a, sh) * C.w);
}`;
/** (vùng báo của đòn quái đặc tới đâu, ngả sáng bao nhiêu), 0 = như thường; `Gfx` đặt theo diện mạo của tầng (`Look.bold`) */
export const BOLD = { value: new THREE.Vector2() };
const FRAG = /* glsl */ `
uniform float uTime; uniform vec2 uBold;
varying vec2 p; varying vec4 vB, vC;
${INK}
void main(){
  vec3 e = teleEdge(p, vB, int(vC.x + .5)); float aa = fwidth(e.x) * 1.2 + .001;
  vec4 o = teleInk(p, e, vB, vC, aa, uTime);
  if (o.a <= 0.) discard;
  // mắt mù đỏ thấy cam ra vàng tối, gần bằng sàn đá ngả lục: cả vùng phải đặc và sáng hơn mới tách ra. Kẽ cũng đặc theo sọc: sọc sáng hơn kẽ quá 0,1 thì lúc máy lia, sọc lướt qua bị tính là nháy
  if (uBold.x > 0. && vC.y < .5) {
    float in_ = smoothstep(aa, -aa, e.x + .13) * (1. - .8 * smoothstep(.07, 0., abs(e.y - vC.z))), s = telePat(p, e, vB, vC, uTime);
    o.rgb = mix(o.rgb, vec3(1.3, .5, .06), in_ * mix(.5, 1., s) * uBold.y); o.a = max(o.a, in_ * uBold.x * mix(.6, 1., s) * (e.y < vC.z ? 1. : .8) * vC.w);
  }
  // sàn dưới đuốc sáng và ngả cam gần bằng sọc: tối nền trong vùng đi thì sọc mới nổi
  if (vC.y < 3.5) { float a = o.a / vC.w, deep = 1. - (1. - a) * (1. - .34 * smoothstep(aa, -aa, e.x)); o = vec4(o.rgb * a / deep, deep * vC.w); }
  gl_FragColor = o;
}`;

// ── Hiệu ứng nhường chỗ cho vùng báo ──
// Quái chỉ báo trước nửa giây nên không gì được che vùng sắp bị đánh. Mỗi điểm ảnh của lửa, khói, chớp dò xuống sàn: rơi trên vùng báo thì mờ đi (hạt, tia) hoặc tối lại và mang luôn sọc của vùng đó (khối đặc).
// Không có vùng báo thì hiệu ứng y nguyên. Vùng của phe mình không tính: nó là chỗ nên nhìn hiệu ứng.
const NEAR = 12;
const four = () => Array.from({ length: NEAR }, () => new THREE.Vector4());
/** vùng đang báo, `Teles.update` ghi: A = (x, z, cos, sin), B và C như trên */
export const ZONES = { uTeleT: { value: 0 }, uTeleN: { value: 0 }, uTeleA: { value: four() }, uTeleB: { value: four() }, uTeleC: { value: four() } };
const YIELD = /* glsl */ `
uniform float uTeleT; uniform int uTeleN; uniform vec4 uTeleA[${NEAR}], uTeleB[${NEAR}], uTeleC[${NEAR}];
varying vec4 vTeleW;
${INK}
vec2 teleFloor(){ vec3 d = vTeleW.xyz - cameraPosition; return cameraPosition.xz + d.xz * ((.07 - cameraPosition.y) / min(d.y, -1e-3)); }
vec2 teleAt(vec2 g, vec4 A){ g -= A.xy; return vec2(g.x * A.z - g.y * A.w, g.x * A.w + g.y * A.z); }
// mờ dần từ ngoài mép 2,6 m: chói sát mép thì quầng của nó tràn vào kẽ sọc
float teleHole(){ float k = 0.; vec2 g = teleFloor();
  for (int i = 0; i < ${NEAR}; i++) { if (i >= uTeleN) break; k = max(k, smoothstep(2.6, .02, teleEdge(teleAt(g, uTeleA[i]), uTeleB[i], int(uTeleC[i].x + .5)).x) * uTeleC[i].w); }
  return k; }
vec3 teleOver(vec3 c){ vec2 g = teleFloor(), w = fwidth(g); float aa = max(w.x, w.y) * 1.2 + .001; c /= max(1., max(c.r, max(c.g, c.b)) * .8);
  for (int i = 0; i < ${NEAR}; i++) { if (i >= uTeleN) break;
    vec2 p = teleAt(g, uTeleA[i]); vec3 e = teleEdge(p, uTeleB[i], int(uTeleC[i].x + .5)); vec4 o = teleInk(p, e, uTeleB[i], uTeleC[i], aa, uTeleT);
    // kẽ tối hẳn, sọc giữ màu lửa pha màu vùng báo: lửa vẫn ra khối, chỉ bị cắt thành sọc
    float in_ = smoothstep(.02, -.02, e.x);
    c = mix(c, mix(c * .08 + vec3(.01, .011, .05), c * .4 + o.rgb * .85, telePat(p, e, uTeleB[i], uTeleC[i], uTeleT)), in_ * uTeleC[i].w);
    c = mix(c, o.rgb, (1. - in_ + step(-.13, e.x) * in_) * o.a); }
  return c; }`;
/** Cho một vật liệu hiệu ứng nhường vùng báo. `world`: toạ độ thế giới của đỉnh, `k`: 0..1 nhường bao nhiêu, đều viết bằng biến của chính vertex shader đó. */
function give<M extends THREE.ShaderMaterial>(m: M, world: string, k: string, out: string): M {
  m.vertexShader = `varying vec4 vTeleW;\n${m.vertexShader.trimEnd().slice(0, -1)} vTeleW = vec4(${world}, ${k}); }`;
  m.fragmentShader = `${YIELD}\n${m.fragmentShader.replace('void main()', 'void fxMain()')}\nvoid main(){ fxMain(); if (uTeleN > 0) ${out} }`;
  Object.assign(m.uniforms, ZONES);
  return m;
}
/** hạt, tia, vệt: mờ hẳn đi */
export const fadeOver = <M extends THREE.ShaderMaterial>(m: M, world: string, k = '1.'): M => give(m, world, k, 'gl_FragColor.a *= 1. - vTeleW.w * teleHole();');
/** khối đặc: tối lại, mang sọc của vùng báo */
export const inkOver = <M extends THREE.ShaderMaterial>(m: M, world: string): M => give(m, world, '1.', 'gl_FragColor.rgb = teleOver(gl_FragColor.rgb);');
/** như `inkOver`, cho mảnh vụn dùng vật liệu có sẵn của three */
export function inkStd(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, ZONES);
    s.vertexShader = `varying vec4 vTeleW;\n${s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvTeleW = vec4(${fromView('mvPosition')}, 1.);`)}`;
    s.fragmentShader = `${YIELD}\n${s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (uTeleN > 0) gl_FragColor.rgb = teleOver(gl_FragColor.rgb);')}`;
  };
  m.customProgramCacheKey = () => 'tele-ink';
  return m;
}
/** toạ độ thế giới từ `mvPosition` hay biến cùng nghĩa */
export const fromView = (mv: string): string => `cameraPosition + ${mv}.xyz * mat3(viewMatrix)`;

/** 0..1: (x, z) gần một vùng đang báo tới đâu; từ 7 m trở ra là 0. Ánh chớp đọc để dịu lại. */
export function warned(x: number, z: number): number {
  let k = 0;
  for (let i = 0; i < ZONES.uTeleN.value; i++) {
    const A = ZONES.uTeleA.value[i], B = ZONES.uTeleB.value[i], C = ZONES.uTeleC.value[i], dx = x - A.x, dz = z - A.y, px = dx * A.z - dz * A.w, py = dx * A.w + dz * A.z;
    const d = C.x === 2 ? Math.hypot(Math.max(0, Math.abs(px) - B.y / 2), Math.max(0, -py, py - B.x)) : Math.max(0, Math.hypot(px, py) - (C.x === 3 ? B.y : B.x));
    k = Math.max(k, C.w * Math.min(1, Math.max(0, (7 - d) / 4)));
  }
  return k;
}

interface Item { e: Tele | null; x: number; z: number; out: number; hit: boolean; /** độ đầy, đứng lại khi đòn bị huỷ */ k: number }

function upload(x: THREE.InstancedBufferAttribute, n: number): void { x.clearUpdateRanges(); x.addUpdateRange(0, n * 4); x.needsUpdate = true; }

export class Teles {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute;
  private items: Item[] = Array.from({ length: MAX }, () => ({ e: null, x: 0, z: 0, out: 0, hit: false, k: 0 }));
  private time = { value: 0 };
  constructor() {
    const q = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position);
    const make = (name: string) => { const x = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); x.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(name, x); return x; };
    this.a = make('iA'); this.b = make('iB'); this.c = make('iC');
    this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: this.time, uBold: BOLD }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  add(e: Tele): void {
    const it = this.items.find((i) => !i.e) ?? this.items[0];
    it.e = e; it.x = e.x; it.z = e.z; it.out = 0; it.hit = false; it.k = 0;
  }
  end(tid: number, hit: boolean): { x: number; z: number; shape: Shape; yaw: number; kind: TeleKind; el: Tele['el']; hit: boolean } | null {
    const it = this.items.find((i) => i.e?.tid === tid);
    if (!it?.e) return null;
    it.out = 0.0001; it.hit = hit;
    return { x: it.x, z: it.z, shape: it.e.shape, yaw: it.e.yaw, kind: it.e.kind, el: it.e.el, hit };
  }
  /** follow: vị trí người bị bám theo, trả false nếu không thấy */
  update(dt: number, now: number, follow: (id: number, it: { x: number; z: number }) => void): void {
    this.time.value = ZONES.uTeleT.value = now % 1000;
    let n = 0, near = 0;
    for (const it of this.items) {
      const e = it.e;
      if (!e) continue;
      // đánh xong thì loé rồi tắt; quá hạn mà không có teleEnd thì tự dọn
      if (it.out > 0 || now > e.t1 + 0.4) it.out += dt;
      else if (e.follow !== undefined) follow(e.follow, it);
      // bị huỷ (không trúng) thì mờ lâu hơn chút, phần đầy đứng yên
      // vệt của xe rồng tắt chậm sau xe: sàn không tối sụp ngay dưới thân xe đang chạy
      const fade = it.hit ? (e.kind === 'ally' && e.el === 'fire' ? 0.6 : 0.18) : 0.25;
      if (it.out > fade) { it.e = null; continue; }
      const k = n++ * 4, s = e.shape;
      const A = this.a.array, B = this.b.array, C = this.c.array;
      A[k] = it.x; A[k + 1] = it.z; A[k + 2] = e.yaw; A[k + 3] = n * 0.0015;
      B[k] = s.k === 'line' ? s.l : s.k === 'ring' ? s.r0 : s.r;
      B[k + 1] = s.k === 'cone' ? s.a : s.k === 'line' ? s.w : s.k === 'ring' ? s.r1 : 0;
      if (e.roll && s.k === 'line') { const at = Math.min(s.l - 0.5, Math.max(0, (now - e.t0) * e.roll)); A[k] += Math.sin(e.yaw) * at; A[k + 1] += Math.cos(e.yaw) * at; B[k] = s.l - at; }
      C[k] = s.k === 'circle' ? 0 : s.k === 'cone' ? 1 : s.k === 'line' ? 2 : 3;
      // đường xe Helios: vệt nắng vàng thay cho màu phe mình
      C[k + 1] = e.kind === 'ally' && e.el === 'fire' ? 4 : KIND[e.kind];
      // dưới 0,92 thì vòng không nhấp nháy sáng như sắp nổ
      if (!it.out) it.k = Math.min(1, Math.max(0, (now - e.t0) / Math.max(0.05, e.t1 - e.t0)));
      if (e.roll) it.k = 0.9;
      C[k + 2] = it.out > 0 ? (it.hit ? 1 : Math.min(0.9, it.k)) : it.k;
      C[k + 3] = Math.min(1, Math.max(0, (now - e.t0) / 0.1 + 0.2)) * Math.max(0, 1 - it.out / fade) ** (it.hit ? 1 : 2);
      // đã đánh xuống thì thôi nhường ngay: cú trúng phải sáng hết cỡ
      if (e.kind === 'ally' || (it.out && it.hit) || near >= NEAR) continue;
      ZONES.uTeleA.value[near].set(A[k], A[k + 1], Math.cos(e.yaw), Math.sin(e.yaw)); ZONES.uTeleB.value[near].fromArray(B, k); ZONES.uTeleC.value[near++].fromArray(C, k);
    }
    this.geo.instanceCount = n; ZONES.uTeleN.value = near;
    upload(this.a, n); upload(this.b, n); upload(this.c, n);
  }
  /** Vùng đang báo, mỗi cái gói thành một đoạn thẳng có bề dày: lớp chỉnh màu không làm tối phần này (xem `HOT` ở gfx.ts). */
  hot(a: THREE.Matrix4, b: THREE.Matrix4, rad: THREE.Matrix4): void {
    let n = 0;
    rad.elements.fill(0);
    for (const { e, x, z } of this.items) {
      if (!e || n >= 8) continue;
      // quạt hẹp là đoạn loe dần từ gốc, quạt rộng hơn nửa vòng coi như hình tròn
      const s = e.shape, cone = s.k === 'cone' && s.a < 2 ? s : null, far = s.k === 'line' ? s.l : cone ? cone.r : 0, to = n < 4 ? a : b, k = (n % 4) * 4;
      to.elements[k] = x; to.elements[k + 1] = z; to.elements[k + 2] = x + Math.sin(e.yaw) * far; to.elements[k + 3] = z + Math.cos(e.yaw) * far;
      const wide = (cone ? cone.r * Math.sin(cone.a / 2) : s.k === 'line' ? s.w / 2 : s.k === 'ring' ? s.r1 : s.r) + 0.15;
      rad.elements[n] = cone ? 0.15 : wide; rad.elements[8 + n++] = wide;
    }
  }
  clear(): void { for (const i of this.items) i.e = null; this.geo.instanceCount = ZONES.uTeleN.value = 0; }
}
