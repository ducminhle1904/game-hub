// Bể hạt chung: mọi hạt là một tấm vuông instanced, hình vẽ bằng shader (không texture): lửa, khói, quầng, tia, mảnh, sao.
// Cả game chỉ tốn 2 draw call (cộng sáng và trộn thường), không có hạt thì không vẽ, không cấp phát khi đang chạy.
import * as THREE from 'three';
import { PAST } from './mirror.ts';

/** hình hạt */
export const SH = { GLOW: 0, SPARK: 1, SHARD: 2, SMOKE: 3, RING: 4, STAR: 5, FLAME: 6, PLUS: 7 } as const;

/** số đèn rọi vào khói */ const LAMPS = 8;
/**
 * Ánh sáng rọi vào khói, bụi: `post.ts` ghi mỗi khung, ở mọi mức, khi trang có bể hạt (`used`). Mỗi đèn một uniform riêng: không dùng mảng, GPU iPhone sập (issue #35).
 * `at` = (toạ độ thế giới, tầm), `color` = màu nhân độ sáng, `sky` = ánh sáng chung, 1 = khói giữ đúng màu game đặt.
 */
export const LIT = {
  used: false, at: Array.from({ length: LAMPS }, () => ({ value: new THREE.Vector4(0, 0, 0, 1) })), color: Array.from({ length: LAMPS }, () => ({ value: new THREE.Color(0) })), sky: { value: new THREE.Color(1, 1, 1) },
};
const EACH = LIT.at.map((_, i) => i);
/** đèn rọi vào khói mạnh tới đâu */ const LIT_GAIN = 0.09;
/** đèn kề sát cũng chỉ làm khói sáng gấp chừng này */ const MOST = 2.4;

const VERT = /* glsl */ `
#ifdef LIT_ON
${EACH.map((i) => `uniform vec4 uPL${i}; uniform vec3 uPC${i};`).join(' ')} uniform vec3 uPSky;
/** đám khói coi như quả cầu: phía quay về đèn sáng hơn phía kia, nên nhìn ra khối. Đèn rất gần thì cả đám cùng sáng */
vec3 lampOn(vec4 L, vec3 C, vec3 at, vec3 n) { vec3 d = L.xyz - at; float q = dot(d, d), k = max(1. - q * q / (L.w * L.w * L.w * L.w), 0.); return C * k * k / (q + .6) * (.6 + .4 * dot(n, d) / sqrt(q + .05)); }
#endif
varying vec3 vLit;
attribute vec4 iPos, iDir, iColor; attribute vec2 iSize;
varying vec2 vUv; varying vec4 vColor; varying float vShape, vSeed; varying vec3 vEye;
void main(){
  vUv = position.xy * 2.; vColor = iColor; vShape = iPos.w; vSeed = iDir.w;
  vec3 transformed = iPos.xyz;
  #include <project_vertex>
  vec2 p = position.xy * iSize;
  if (dot(iDir.xyz, iDir.xyz) > 0.) {
    vec2 d = (viewMatrix * vec4(iDir.xyz, 0.)).xy; float l = length(d);
    d = l > 1e-4 ? d / l : vec2(0., 1.);
    p = vec2(d.y, -d.x) * p.x + d * p.y;
  } else {
    float a = iDir.w * 6.2831; if (iPos.w > 0.5) { float c = cos(a), s = sin(a); p = mat2(c, s, -s, c) * p; }
  }
  mvPosition.xy += p; vEye = mvPosition.xyz;
  vLit = vec3(1.);
#ifdef LIT_ON
  // tính ở bốn góc rồi nội suy: khói chồng nhiều lớp nên từng điểm ảnh không được làm gì nặng
  if (abs(iPos.w - 3.) < .5) {
    vec3 at = iPos.xyz, n = normalize(vec3(p, .35 * length(p)) * mat3(viewMatrix)); vLit = vec3(0.);
${EACH.map((i) => `    vLit += lampOn(uPL${i}, uPC${i}, at, n);`).join('\n')}
    vLit = uPSky + vLit * LIT_ON; float top = max(vLit.r, max(vLit.g, vLit.b)); vLit *= min(1., MOST / max(top, 1e-3));
  }
#endif
  gl_Position = projectionMatrix * mvPosition;
}`.replace('MOST', MOST.toFixed(1));
const FRAG = /* glsl */ `
varying vec2 vUv; varying vec4 vColor; varying float vShape, vSeed; varying vec3 vEye, vLit;
uniform highp sampler2D tPastZ; uniform highp mat4 uPast; uniform float uDeepOn;
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 q = vUv; float r = length(q), a = 0.; vec3 c = vColor.rgb;
  int s = int(vShape + .5);
  if (s == 0) { a = max(0., 1. - r); a *= a; }
  else if (s == 1) { a = max(0., 1. - abs(q.x)) * max(0., 1. - q.y*q.y); a *= a; c += .6 * pow(a, 3.); }
  else if (s == 2) { float d = abs(q.x)*1.9 + abs(q.y); a = smoothstep(1., .86, d); c *= .75 + .7*step(0., q.x) ; c += .5*smoothstep(.55, 1., d); }
  else if (s == 3) { float n = noise(q*2.3 + vSeed*31.) * .65 + noise(q*5. + vSeed*7.) * .35; a = smoothstep(1., .25, r + (n - .5)*.8); c *= .8 + .4*n; }
  else if (s == 4) { a = smoothstep(.16, 0., abs(r - .82)); }
  else if (s == 5) { float d = pow(abs(q.x), .55) + pow(abs(q.y), .55); a = smoothstep(1.05, .7, d) + max(0., .5 - r); c += .5*max(0., .4 - r); }
  else if (s == 6) { float n = noise(vec2(q.x*2.5, q.y*2. - vSeed*9.) + vSeed*13.); vec2 p = vec2(q.x*(1.3 + max(0., q.y)*1.5), q.y*.9 + .1);
    a = smoothstep(1., .35, length(p) + (n - .5)*.7); c += vec3(.9, .65, .2) * smoothstep(.6, 0., length(p + vec2(0., .25))) * step(.5, c.r); }
  else { float d = min(max(abs(q.x)*3., abs(q.y)), max(abs(q.x), abs(q.y)*3.)); a = smoothstep(1., .75, d); }
  a *= smoothstep(1., .72, max(abs(q.x), abs(q.y)));
  a *= vColor.a;
  // khói, lửa, quầng chạm sàn thì mờ dần chứ không bị sàn cắt thành vạch thẳng. Cần độ sâu khung trước: có ở mọi mức giữ độ sâu (che khuất, không khí, phản chiếu hay gộp khung)
  if (uDeepOn > .5 && (s == 0 || s == 3 || s == 6)) { vec4 e = uPast * vec4(vEye, 1.); a *= clamp((textureLod(tPastZ, e.xy / e.w * .5 + .5, 0.).r - e.w) * 2.5, 0., 1.); }
  if (a < .003) discard;
  gl_FragColor = vec4(c * vLit, a);
}`;

/** Một lô tấm instanced, dựng lại nội dung mỗi khung: begin, push..., end. */
export class Sprites {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private pos: THREE.InstancedBufferAttribute; private dir: THREE.InstancedBufferAttribute; private col: THREE.InstancedBufferAttribute; private size: THREE.InstancedBufferAttribute;
  private n = 0; private cap: number;
  /** `patch`: game vá thêm vào vật liệu (uốn cong thế giới chẳng hạn), qua `#include <project_vertex>` */
  constructor(cap: number, additive: boolean, order = 10, patch: <M extends THREE.Material>(m: M) => M = (m) => m) {
    this.cap = cap; LIT.used = true;
    // lửa, tia, quầng (cộng sáng) tự phát sáng nên không ăn đèn
    const uniforms: Record<string, THREE.IUniform> = { tPastZ: PAST.tPastZ, uPast: PAST.uPast, uDeepOn: PAST.uDeepOn };
    if (!additive) { uniforms.uPSky = LIT.sky; for (const i of EACH) { uniforms[`uPL${i}`] = LIT.at[i]; uniforms[`uPC${i}`] = LIT.color[i]; } }
    const q = new THREE.PlaneGeometry(1, 1);
    this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position);
    const make = (name: string, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * size), size); a.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(name, a); return a; };
    this.pos = make('iPos', 4); this.dir = make('iDir', 4); this.col = make('iColor', 4); this.size = make('iSize', 2);
    this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, patch(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, ...(additive ? {} : { defines: { LIT_ON: LIT_GAIN.toFixed(3) } }), transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.userData.quick = `abs(vShape - ${SH.SPARK}.) < .5`;
  }
  begin(): void { this.n = 0; }
  push(x: number, y: number, z: number, shape: number, w: number, h: number, r: number, g: number, b: number, a: number, seed = 0, dx = 0, dy = 0, dz = 0): void {
    if (this.n >= this.cap) return;
    const i = this.n++, p = this.pos.array, d = this.dir.array, c = this.col.array, s = this.size.array, k = i * 4;
    p[k] = x; p[k + 1] = y; p[k + 2] = z; p[k + 3] = shape;
    d[k] = dx; d[k + 1] = dy; d[k + 2] = dz; d[k + 3] = seed;
    c[k] = r; c[k + 1] = g; c[k + 2] = b; c[k + 3] = a;
    s[i * 2] = w; s[i * 2 + 1] = h;
  }
  end(): void {
    this.geo.instanceCount = this.n;
    for (const a of [this.pos, this.dir, this.col, this.size]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
  }
}

/** Mô tả một hạt. Dùng chung một đối tượng (`Particles.p`), đặt trường rồi gọi emit. */
export interface Spec {
  shape: number; add: boolean;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  life: number; delay: number; grav: number; drag: number;
  /** cỡ đầu, cỡ cuối, tỉ lệ cao/ngang */ s0: number; s1: number; tall: number;
  /** màu đầu và cuối (hex), độ đậm */ c0: number; c1: number; a: number;
  /** hạt quay dài theo vận tốc */ stretch: boolean;
  /** chạm sàn thì nảy */ bounce: boolean;
}

const tmp = new THREE.Color();
export class Particles {
  readonly root = new THREE.Group();
  readonly add: Sprites; readonly mix: Sprites;
  readonly p: Spec = { shape: 0, add: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, delay: 0, grav: 0, drag: 0, s0: 0.3, s1: 0, tall: 1, c0: 0xffffff, c1: 0xffffff, a: 1, stretch: false, bounce: false };
  private f: Float32Array; private n: number;
  private head = 0;
  constructor(n = 3000, patch?: <M extends THREE.Material>(m: M) => M) {
    this.n = n; this.f = new Float32Array(n * 24);
    this.add = new Sprites(Math.ceil(n * 0.87), true, 12, patch); this.mix = new Sprites(Math.ceil(n * 0.3), false, 11, patch);
    this.root.add(this.mix.mesh, this.add.mesh);
  }
  /** Đặt lại `p` về mặc định rồi trả ra để chỉnh. */
  spec(shape: number, c0: number, c1 = c0): Spec {
    const p = this.p;
    p.shape = shape; p.add = true; p.vx = p.vy = p.vz = 0; p.life = 0.5; p.delay = 0; p.grav = 0; p.drag = 0; p.s0 = 0.3; p.s1 = 0; p.tall = 1; p.c0 = c0; p.c1 = c1; p.a = 1; p.stretch = false; p.bounce = false;
    return p;
  }
  emit(): void {
    const p = this.p, f = this.f, k = this.head * 24;
    this.head = (this.head + 1) % this.n;
    f[k] = p.x; f[k + 1] = p.y; f[k + 2] = p.z; f[k + 3] = p.vx; f[k + 4] = p.vy; f[k + 5] = p.vz;
    f[k + 6] = -p.delay; f[k + 7] = p.life; f[k + 8] = p.grav; f[k + 9] = p.drag; f[k + 10] = p.s0; f[k + 11] = p.s1;
    tmp.setHex(p.c0); f[k + 12] = tmp.r; f[k + 13] = tmp.g; f[k + 14] = tmp.b;
    tmp.setHex(p.c1); f[k + 15] = tmp.r; f[k + 16] = tmp.g; f[k + 17] = tmp.b;
    f[k + 18] = p.a; f[k + 19] = p.shape; f[k + 20] = p.add ? 1 : 0; f[k + 21] = p.stretch ? p.tall : -p.tall; f[k + 22] = p.bounce ? 1 : 0; f[k + 23] = Math.random();
  }
  /** `extra` đẩy thêm sprite tức thời (đầu đạn, quầng sáng) vào cùng lô. */
  update(dt: number, extra?: (add: Sprites, mix: Sprites) => void): void {
    const f = this.f;
    this.add.begin(); this.mix.begin();
    for (let i = 0; i < this.n; i++) {
      const k = i * 24, life = f[k + 7];
      if (life <= 0) continue;
      const t = (f[k + 6] += dt);
      if (t < 0) continue;
      if (t >= life) { f[k + 7] = 0; continue; }
      const drag = Math.exp(-f[k + 9] * dt);
      f[k + 3] *= drag; f[k + 4] = f[k + 4] * drag - f[k + 8] * dt; f[k + 5] *= drag;
      f[k] += f[k + 3] * dt; f[k + 1] += f[k + 4] * dt; f[k + 2] += f[k + 5] * dt;
      if (f[k + 22] && f[k + 1] < 0.05 && f[k + 4] < 0) { f[k + 1] = 0.05; f[k + 4] *= -0.4; f[k + 3] *= 0.6; f[k + 5] *= 0.6; }
      const u = t / life, size = f[k + 10] + (f[k + 11] - f[k + 10]) * u, tall = Math.abs(f[k + 21]), st = f[k + 21] > 0;
      const alpha = f[k + 18] * Math.min(1, u * 12) * (1 - u * u);
      (f[k + 20] ? this.add : this.mix).push(f[k], f[k + 1], f[k + 2], f[k + 19], size, size * tall,
        f[k + 12] + (f[k + 15] - f[k + 12]) * u, f[k + 13] + (f[k + 16] - f[k + 13]) * u, f[k + 14] + (f[k + 17] - f[k + 14]) * u, alpha, f[k + 23],
        st ? f[k + 3] : 0, st ? f[k + 4] : 0, st ? f[k + 5] : 0);
    }
    extra?.(this.add, this.mix);
    this.add.end(); this.mix.end();
  }
  clear(): void { this.f.fill(0); this.add.begin(); this.mix.begin(); this.add.end(); this.mix.end(); }
}
