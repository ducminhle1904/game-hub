// Cầu lửa có khối: mỗi cụm là một quả cầu nhiễu, mặt ngoài nguội dần từ lõi trắng sang cam, đỏ rồi thành khói, và bị ăn mòn từng mảng tới khi hết.
// Vẽ đặc (không trong suốt) nên các cụm đè nhau đúng thứ tự, mọi vụ nổ chung hai lệnh vẽ (cụm to, cụm nhỏ). Trống thì không vẽ.
import * as THREE from 'three';
import { inkOver } from './tele.ts';

const NOISE = /* glsl */ `
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }`;
const VERT = /* glsl */ `
attribute vec4 iAt, iLook; // tâm và bán kính; nhiệt, phần đã bị ăn mòn, hạt giống, giây đã sống
attribute vec4 iAway; // hướng từ tâm nổ ra, độ kéo dài theo hướng đó
varying vec3 vN, vV, vP, vAway; varying vec4 vLook; varying float vPuff;
${NOISE}
// múi tròn như bông: lấy trị tuyệt đối của nhiễu nên rãnh giữa các múi sắc
float puffy(vec3 p){ vec3 q = p * 1.5 + iLook.z * 17. - vec3(0., iLook.w * .9, 0.); return 1. - abs(n3(q) * 2. - 1.) * .42 + (n3(q * 2.3 + 5.) - .5) * .2; }
void main(){
  vec3 d = normalize(position), t = normalize(cross(d, abs(d.y) > .9 ? vec3(1,0,0) : vec3(0,1,0))), b = cross(d, t);
  float e = .09; vec3 p0 = d * puffy(d), p1 = normalize(d + t*e), p2 = normalize(d + b*e);
  vPuff = length(p0); p1 *= puffy(p1); p2 *= puffy(p2);
  p0 += iAway.xyz * dot(p0, iAway.xyz) * iAway.w; p1 += iAway.xyz * dot(p1, iAway.xyz) * iAway.w; p2 += iAway.xyz * dot(p2, iAway.xyz) * iAway.w; vAway = iAway.xyz;
  vN = normalize(cross(p1 - p0, p2 - p0)); vP = d; vLook = iLook;
  vec4 w = vec4(iAt.xyz + p0 * iAt.w, 1.);
  vV = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
varying vec3 vN, vV, vP, vAway; varying vec4 vLook; varying float vPuff;
${NOISE}
vec3 ramp(float h){ // nguội tới nóng: khói, than hồng, đỏ, cam, vàng, trắng
  vec3 c = mix(vec3(.05,.035,.05), vec3(.34,.03,.015), smoothstep(.02, .2, h));
  c = mix(c, vec3(.9,.085,.008), smoothstep(.18, .36, h)); c = mix(c, vec3(1.45,.36,.015), smoothstep(.36, .58, h));
  c = mix(c, vec3(1.9,1.0,.12), smoothstep(.62, .84, h)); return mix(c, vec3(2.5,2.1,1.2), smoothstep(.92, 1.2, h)); }
void main(){
  vec3 n = normalize(vN), v = normalize(vV); float heat = vLook.x, gone = vLook.y;
  vec3 q = vP * 2.1 + vLook.z * 31. - vec3(0., vLook.w * 1.4, 0.);
  float a = n3(q) * .62 + n3(q * 2.6) * .38, rest = a - gone * 1.06;
  if (rest < 0.) discard;
  float face = max(dot(n, v), 0.), rim = 1. - face;
  // mặt quay vào tâm nổ và kẽ giữa các múi còn nóng, đỉnh múi và mặt ngoài nguội trước: nhìn ra một khối liền có lõi
  float core = dot(n, -vAway) * .5 + .5, seam = smoothstep(.98, .66, vPuff);
  float h = heat * (.42 + .5 * core + .5 * seam + .16 * face) - .2 * rim * rim + (a - .5) * .42 * min(1., heat * 2.);
  // mép đang cháy dở còn hồng, chỉ khi cụm chưa nguội hẳn
  h = max(h, (1. - smoothstep(0., .09, rest)) * step(.001, gone) * smoothstep(.0, .3, heat + .22) * .5);
  vec3 c = ramp(h);
  // khói: sẫm, đỉnh múi bắt ánh xanh tím của phòng, bụng và kẽ còn hắt màu than
  float cold = 1. - smoothstep(.04, .3, h), lit = smoothstep(-.2, .95, n.y * .75 + n.z * .25), lump = smoothstep(.66, 1.02, vPuff);
  c += cold * (mix(vec3(.008,.005,.012), vec3(.062,.05,.085), lit * lump) + vec3(.5,.07,.01) * (1. - lit) * (1. - lump * .6) * (.12 + heat * .9));
  gl_FragColor = vec4(c, 1.);
}`;

interface Lump { ax: number; ay: number; az: number; /** kéo dài theo hướng văng */ long: number; t: number; wait: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; drag: number; r0: number; r1: number; heat: number; /** phần đời bắt đầu tan */ melt: number; seed: number }
const rnd = (a: number, b: number) => a + Math.random() * (b - a), CAP = 140;

/** chỗ đang có lửa che người: actors.ts đọc để bật viền xuyên lửa */
const COVER = Array.from({ length: 8 }, () => ({ x: 0, z: 0, r: 0, t: 9 }));
let coverAt = 0;
export function covered(x: number, z: number): boolean {
  for (const c of COVER) if (c.t > 0.04 && c.t < 0.48 && Math.hypot(x - c.x, z - c.z) < c.r) return true;
  return false;
}

/** các cụm cùng một độ mịn: một lệnh vẽ */
class Puffs {
  readonly geo = new THREE.InstancedBufferGeometry(); n = 0;
  readonly at = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage);
  readonly look = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage);
  readonly away = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage);
  constructor(detail: number) {
    this.geo.setAttribute('position', new THREE.IcosahedronGeometry(1, detail).attributes.position);
    this.geo.setAttribute('iAt', this.at); this.geo.setAttribute('iLook', this.look); this.geo.setAttribute('iAway', this.away); this.geo.instanceCount = 0;
  }
  end(): void {
    this.geo.instanceCount = this.n;
    if (this.n) for (const a of [this.at, this.look, this.away]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}
/** cụm nở to hơn ngần này mét mới cần lưới mịn; tàn lửa, cụm nhỏ chiếm quá nửa số cụm mà chỉ vài chục điểm ảnh */
const FINE = 0.7;

export class Blast {
  readonly mesh: THREE.Mesh;
  private big = new Puffs(5); private small = new Puffs(3);
  private list: Lump[] = Array.from({ length: CAP }, () => ({ ax: 0, ay: 1, az: 0, long: 0, t: 1, wait: 0, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, drag: 0, r0: 0, r1: 0, heat: 1, melt: 0.5, seed: 0 }));
  private head = 0;
  constructor() {
    const mat = inkOver(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG }), 'w.xyz'), small = new THREE.Mesh(this.small.geo, mat);
    this.mesh = new THREE.Mesh(this.big.geo, mat); this.mesh.add(small);
    this.mesh.frustumCulled = small.frustumCulled = false;
  }
  private lump(x: number, y: number, z: number, r0: number, r1: number, life: number, o: { vx?: number; vy?: number; vz?: number; drag?: number; heat?: number; melt?: number; wait?: number; long?: number } = {}): void {
    const l = this.list[this.head]; this.head = (this.head + 1) % CAP;
    l.t = 0; l.wait = o.wait ?? 0; l.life = life; l.x = x; l.y = y; l.z = z; l.vx = o.vx ?? 0; l.vy = o.vy ?? 0; l.vz = o.vz ?? 0; l.drag = o.drag ?? 5; l.r0 = r0; l.r1 = r1; l.heat = o.heat ?? 1; l.melt = o.melt ?? 0.35; l.seed = Math.random();
    const v = Math.hypot(l.vx, l.vy, l.vz); l.ax = v ? l.vx / v : 0; l.ay = v ? l.vy / v : 1; l.az = v ? l.vz / v : 0; l.long = o.long ?? 0;
  }
  /** Nổ bán kính r: chớp lõi, vành cụm lửa phụt ra sát đất, cột bốc lên, vài tàn lửa kéo đuôi. `less`: bớt cụm khi chơi chung màn hình. */
  burst(x: number, z: number, r: number, less = false): void {
    const turn = rnd(0, 6.283), ring = less ? 9 : 13, top = less ? 3 : 5, tails = less ? 3 : 5;
    const c = COVER[coverAt]; coverAt = (coverAt + 1) % COVER.length;
    c.x = x; c.z = z; c.r = r * 1.4; c.t = 0;
    this.lump(x, r * 0.22, z, r * 0.36, r * 0.56, 0.15, { heat: 1.5, melt: 0.25 });
    // thân giữa: nối các cụm thành một khối, tan sớm cho người chơi hiện lại
    for (let i = 0; i < 3; i++) { const a = turn + i * 2.094, c = Math.cos(a), s = Math.sin(a); this.lump(x + c * r * 0.2, r * 0.12, z + s * r * 0.2, r * 0.2, r * 0.34, 0.27, { vx: c * r * 1.3, vz: s * r * 1.3, vy: r * 0.5, drag: 5, heat: 1.4, melt: 0.4 }); }
    for (let i = 0; i < ring; i++) {
      // xen cụm to, chậm với cụm nhỏ, nhanh
      const a = turn + ((i + rnd(-0.32, 0.32)) / ring) * 6.283, big = i % 3 === 0 ? rnd(0.3, 0.36) : rnd(0.14, 0.24), v = r * (5.6 - big * 6.2), c = Math.cos(a), s = Math.sin(a);
      this.lump(x + c * r * 0.18, r * 0.1, z + s * r * 0.18, r * big * 0.5, r * big, 0.34 + big * 0.8, { vx: c * v, vz: s * v, vy: r * rnd(0.3, 1.1), drag: 6.4, heat: rnd(0.95, 1.15), melt: 0.3, long: 1.1 - big * 1.6 });
    }
    for (let i = 0; i < top; i++) {
      const a = turn + i * 2.4, d = r * 0.14 * (i ? 1 : 0), out = r * rnd(0.5, 1.2);
      this.lump(x + Math.cos(a) * d, r * 0.25, z + Math.sin(a) * d, r * 0.15, r * (i ? rnd(0.16, 0.26) : 0.3), rnd(0.5, 0.68), { vy: r * rnd(2.8, 4.4), vx: Math.cos(a) * out, vz: Math.sin(a) * out, drag: 3.6, heat: 1.1, melt: 0.3, long: 0.35 });
    }
    for (let i = 0; i < tails; i++) {
      const a = turn + 0.5 + (i / tails) * 6.283, v = r * rnd(1.5, 2), up = r * rnd(1.9, 2.5);
      for (let k = 0; k < 5; k++) { const t = 0.05 + k * 0.055, d = v * t * 1.5; this.lump(x + Math.cos(a) * d, r * 0.15 + up * t - r * 2.3 * t * t, z + Math.sin(a) * d, r * 0.1 * (1 - k * 0.13), r * 0.075 * (1 - k * 0.1), 0.34, { wait: t, heat: 1.05, melt: 0.2, vy: 0.4 }); }
    }
  }
  clear(): void { for (const l of this.list) l.life = 0; for (const c of COVER) c.t = 9; this.big.geo.instanceCount = this.small.geo.instanceCount = 0; }
  update(dt: number): void {
    for (const c of COVER) c.t += dt;
    this.big.n = this.small.n = 0;
    for (const l of this.list) {
      if (l.life <= 0) continue;
      if (l.wait > 0) { l.wait -= dt; continue; }
      l.t += dt;
      const k = l.t / l.life;
      if (k >= 1) { l.life = 0; continue; }
      const f = Math.exp(-l.drag * dt), go = l.drag > 0 ? (1 - f) / l.drag : dt;
      l.x += l.vx * go; l.y += l.vy * go; l.z += l.vz * go; l.vx *= f; l.vy *= f; l.vz *= f;
      const p = l.r1 >= FINE ? this.big : this.small, A = p.at.array, L = p.look.array, W = p.away.array;
      const i = p.n++ * 4, grow = 1 - (1 - k) ** 3, melt = Math.max(0, (k - l.melt) / (1 - l.melt));
      A[i] = l.x; A[i + 1] = l.y; A[i + 2] = l.z; A[i + 3] = l.r0 + (l.r1 - l.r0) * grow;
      L[i] = l.heat * Math.max(0, 1 - k * 1.38) ** 0.8; L[i + 1] = melt ** 1.2; L[i + 2] = l.seed; L[i + 3] = l.t; W[i] = l.ax; W[i + 1] = l.ay; W[i + 2] = l.az; W[i + 3] = l.long * (1 - k);
    }
    this.big.end(); this.small.end();
  }
}
