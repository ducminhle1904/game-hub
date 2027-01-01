// Báo trước đòn đánh: đúng hình `Shape` server dùng để tính trúng, đầy dần từ t0 tới t1.
// Mỗi loại khác cả màu lẫn hoa văn để người mù màu vẫn đọc được.
import * as THREE from 'three';
import type { GameEvent, Shape, TeleKind } from '../../../shared/types.ts';

const MAX = 48;
const KIND: Record<TeleKind, number> = { danger: 0, stack: 1, spread: 2, ally: 3 };
type Tele = Extract<GameEvent, { k: 'tele' }>;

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
// vB: tham số hình (r | r,a | l,w | r0,r1); vC: x hình, y loại, z độ đầy, w hiện
const FRAG = /* glsl */ `
uniform float uTime;
varying vec2 p; varying vec4 vB, vC;
void main(){
  int shape = int(vC.x + .5), kind = int(vC.y + .5); float k = vC.z;
  float d, f, along; float r = length(p);
  if (shape == 0) { d = r - vB.x; f = r / vB.x; along = r; }
  else if (shape == 1) { float half_ = vB.y*.5, an = abs(atan(p.x, p.y)); float side = r * sin(clamp(an - half_, -1.5708, 1.5708));
    d = max(r - vB.x, side); f = r / vB.x; along = r; }
  else if (shape == 2) { d = max(abs(p.x) - vB.y*.5, max(-p.y, p.y - vB.x)); f = p.y / vB.x; along = p.y; }
  else { d = max(vB.x - r, r - vB.y); f = (r - vB.x) / max(.001, vB.y - vB.x); along = r; }
  float aa = fwidth(d) * 1.2 + .001;
  float inside = smoothstep(aa, -aa, d);
  float border = smoothstep(aa, -aa, abs(d + .06) - .07);
  float shadow = smoothstep(aa, -aa, abs(d - .07) - .07);
  if (inside + shadow < .01) discard;
  vec3 c = kind == 0 ? vec3(1., .2, .02) : kind == 1 ? vec3(1., .72, .02) : kind == 2 ? vec3(.55, .12, 1.) : kind == 3 ? vec3(.05, .55, 1.) : vec3(1., .66, .06);
  float pat = 0.;
  if (kind == 0) pat = step(.55, fract((p.x + p.y) * 1.15 - uTime*.6));
  else if (kind == 3) pat = step(.86, fract(along*1.4 - uTime));
  else if (kind == 4) pat = step(.68, fract(p.x*2.2)) * .3 + step(.8, fract((along - abs(p.x))*.6)) * .6;
  else {
    // mũi tên chữ V chạy vào tâm (stack) hoặc ra ngoài (spread)
    float an = atan(p.x, p.y), seg = 6.2832 / 6.;
    float t = (mod(an + seg*.5, seg) - seg*.5) * max(r, .001);
    float dir = kind == 1 ? -1. : 1.;
    float v = fract((r*dir + abs(t)*.9*1.) * 1.25 - uTime*1.6);
    float R = shape == 2 ? vB.x : (shape == 3 ? vB.y : vB.x);
    pat = step(.62, v) * step(abs(t), .42) * smoothstep(.3, .55, r) * step(r, R - .2);
  }
  float filled = smoothstep(.012, -.012, f - k);
  float front = smoothstep(.07, 0., abs(f - k)) * step(.02, k);
  float rim = smoothstep(.45, 0., -d);
  float a = inside * (.13 + .22*filled + .3*pat + .22*rim + .5*front);
  vec3 col = c * (.85 + .6*front + .35*pat);
  // dải vàng của xe rồng dài và sáng: không nhấp nháy lúc đầy, cú xuất phát đã là chớp
  float flash = kind == 4 ? 0. : step(.92, k) * (.5 + .5*sin(uTime*30.));
  col = mix(col, vec3(1.), flash*.35*filled);
  a = max(a, border);
  col = mix(col, mix(c, vec3(1.), .45), border);
  float sh = shadow * (1. - inside) * .55;
  col = mix(col, vec3(0.), sh > 0. ? 1. : 0.);
  // dải 14 m của xe rồng phủ rộng: nhạt hơn vòng báo thường để lúc tắt không thành chớp
  // không có mép đầy quét qua: nó đổi sáng tối thêm một lượt trên cả dải
  if (kind == 4) a = inside * (.16 + .16*filled + .3*pat + .2*rim);
  if (kind == 4) a = max(a, border * .8);
  a = max(a, sh) * vC.w;
  gl_FragColor = vec4(col, a);
}`;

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
      vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: this.time }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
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
    this.time.value = now % 1000;
    let n = 0;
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
      C[k] = s.k === 'circle' ? 0 : s.k === 'cone' ? 1 : s.k === 'line' ? 2 : 3;
      // đường xe Helios: vệt nắng vàng thay cho màu phe mình
      C[k + 1] = e.kind === 'ally' && e.el === 'fire' ? 4 : KIND[e.kind];
      // dưới 0,92 thì vòng không nhấp nháy sáng như sắp nổ
      if (!it.out) it.k = Math.min(1, Math.max(0, (now - e.t0) / Math.max(0.05, e.t1 - e.t0)));
      C[k + 2] = it.out > 0 ? (it.hit ? 1 : Math.min(0.9, it.k)) : it.k;
      C[k + 3] = Math.min(1, Math.max(0, (now - e.t0) / 0.1 + 0.2)) * Math.max(0, 1 - it.out / fade) ** (it.hit ? 1 : 2);
    }
    this.geo.instanceCount = n;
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
  clear(): void { for (const i of this.items) i.e = null; this.geo.instanceCount = 0; }
}
