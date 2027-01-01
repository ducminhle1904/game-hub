// Dải sáng (tia sét, dây sáng, đuôi đạn, tia câu đố) gộp chung một lưới, và vệt chém cong.
import * as THREE from 'three';
import { fadeOver, fromView } from './tele.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PTS = 20, MAX = 192;
export class Ribbons {
  readonly mesh: THREE.Mesh;
  /** đường đang dựng: ghi x,y,z rồi gọi add */ readonly path = new Float32Array(PTS * 3);
  readonly points = PTS;
  private pos = new THREE.BufferAttribute(new Float32Array(MAX * PTS * 2 * 3), 3);
  private col = new THREE.BufferAttribute(new Float32Array(MAX * PTS * 2 * 4), 4);
  private geo = new THREE.BufferGeometry();
  private n = 0; private eye = new THREE.Vector3(); private tmp = new THREE.Color();
  constructor() {
    const uv = new Float32Array(MAX * PTS * 2), idx: number[] = [];
    for (let r = 0; r < MAX; r++) for (let i = 0; i < PTS; i++) {
      const v = (r * PTS + i) * 2;
      uv[v] = -1; uv[v + 1] = 1;
      if (i < PTS - 1) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
    this.pos.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.pos).setAttribute('color', this.col).setAttribute('side', new THREE.BufferAttribute(uv, 1)).setIndex(idx);
    this.geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(this.geo, fadeOver(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute float side; attribute vec4 color; varying vec4 vC; varying float s; void main(){ float keep = step(2., color.a); vC = vec4(color.rgb, color.a - keep * 4.); s = side; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec4 vC; varying float s; void main(){ float k = 1. - abs(s); if (vC.a < 0.) { gl_FragColor = vec4(vC.rgb, -vC.a * k * k); return; } float core = smoothstep(.55, .95, k); vec3 c = mix(vC.rgb, vec3(1.), core*.75); gl_FragColor = vec4(c, vC.a * (k*k*.7 + core)); }',
    }), 'position', '1. - keep'));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 13;
  }
  begin(cam: THREE.Camera): void { this.n = 0; this.eye.setFromMatrixPosition(cam.matrixWorld); }
  /** taper: 1 = thon hai đầu, 2 = thon về đầu danh sách (đuôi đạn), 0 = đều. keep: thứ phải thấy (đạn, đường ngắm, dây nối) nên không mờ đi trên vùng báo */
  add(width: number, color: number, alpha: number, taper: 0 | 1 | 2 = 1, keep = false): void {
    const path = this.path;
    if (this.n >= MAX) return;
    const base = this.n++ * PTS * 2, P = this.pos.array, C = this.col.array, e = this.eye;
    this.tmp.setHex(color);
    for (let i = 0; i < PTS; i++) {
      const k = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(PTS - 1, i + 1) * 3;
      const tx = path[b] - path[a], ty = path[b + 1] - path[a + 1], tz = path[b + 2] - path[a + 2];
      const vx = e.x - path[k], vy = e.y - path[k + 1], vz = e.z - path[k + 2];
      let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx;
      const u = i / (PTS - 1), w = width * (taper === 1 ? 0.25 + 0.75 * Math.sin(u * Math.PI) : taper === 2 ? u : 1) / (Math.hypot(sx, sy, sz) || 1);
      sx *= w; sy *= w; sz *= w;
      const v = (base + i * 2) * 3;
      P[v] = path[k] + sx; P[v + 1] = path[k + 1] + sy; P[v + 2] = path[k + 2] + sz;
      P[v + 3] = path[k] - sx; P[v + 4] = path[k + 1] - sy; P[v + 5] = path[k + 2] - sz;
      const al = alpha * (taper === 2 ? u : 1) + (keep ? 4 : 0), c = (base + i * 2) * 4;
      for (let j = 0; j < 8; j += 4) { C[c + j] = this.tmp.r; C[c + j + 1] = this.tmp.g; C[c + j + 2] = this.tmp.b; C[c + j + 3] = al; }
    }
  }
  end(): void {
    this.geo.setDrawRange(0, this.n * (PTS - 1) * 6);
    for (const a of [this.pos, this.col]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * PTS * 2 * a.itemSize); a.needsUpdate = true; }
  }
  /** tia sét: chia đôi liên tiếp, mỗi lần lệch bớt đi, vào `path` */
  fractal(ax: number, ay: number, az: number, bx: number, by: number, bz: number, jag: number, seed: number): void {
    const p = this.path, e = (PTS - 1) * 3;
    p[0] = ax; p[1] = ay; p[2] = az; p[e] = bx; p[e + 1] = by; p[e + 2] = bz;
    this.split(0, PTS - 1, jag, seed);
  }
  private split(a: number, b: number, amp: number, seed: number): void {
    if (b - a < 2) return;
    const m = (a + b) >> 1, u = (m - a) / (b - a), p = this.path;
    for (let k = 0; k < 3; k++) p[m * 3 + k] = p[a * 3 + k] + (p[b * 3 + k] - p[a * 3 + k]) * u + (hash(seed + m * 3.17 + k * 11.3) - 0.5) * amp * (k === 1 ? 0.5 : 1.3);
    this.split(a, m, amp * 0.55, seed); this.split(m, b, amp * 0.55, seed);
  }
  /** tia gãy khúc từ a tới b vào `path` */
  zigzag(ax: number, ay: number, az: number, bx: number, by: number, bz: number, jag: number, seed: number): void {
    const p = this.path;
    for (let i = 0; i < PTS; i++) {
      const u = i / (PTS - 1), j = i === 0 || i === PTS - 1 ? 0 : jag * (i % 3 === 0 ? 1 : 0.35);
      p[i * 3] = ax + (bx - ax) * u + (hash(seed + i * 3.1) - 0.5) * j;
      p[i * 3 + 1] = ay + (by - ay) * u + (hash(seed + i * 5.7) - 0.5) * j;
      p[i * 3 + 2] = az + (bz - az) * u + (hash(seed + i * 7.9) - 0.5) * j;
    }
  }
}

/** số giả ngẫu nhiên 0..1 theo hạt giống */
export const hash = (n: number): number => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

// ── Vệt chém ──
/** luồng đâm: position = (dọc 0..1, góc hoặc mép ±1, pha); kind 0 lõi, 1 vỏ khí, 2 dải xoáy */
function lance(): THREE.BufferGeometry {
  const pos: number[] = [], kind: number[] = [], idx: number[] = [];
  const sheet = (k: number, rows: number, cols: number, at: (u: number, v: number) => number[]) => {
    const base = kind.length;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { pos.push(...at(i / rows, j / cols)); kind.push(k); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = base + i * (cols + 1) + j, b = a + cols + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  };
  for (const k of [0, 1]) sheet(k, 14, 10, (u, v) => [u, v * 6.28319, 0]);
  for (const phase of [0, Math.PI]) sheet(2, 40, 1, (u, v) => [u, v * 2 - 1, phase]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); g.setIndex(idx);
  return g;
}
const LANCE_VERT = /* glsl */ `
attribute float kind; uniform float k, wide; varying float vU, vKind, vFace;
void main(){
  float u = position.x; vU = u; vKind = kind;
  // mũi lao hết tầm trong 1/4 đầu, đuôi đuổi theo
  float tip = 1. - pow(1. - min(1., k * 4.), 3.), from = smoothstep(.25, 1., k) * .75;
  float z = mix(from, tip, u), r, a;
  vec3 n = vec3(0.);
  if (kind < 1.5) {
    a = position.y; n = vec3(cos(a), sin(a), 0.);
    r = wide * (kind < .5 ? .11 : .27) * smoothstep(0., .6, u) * clamp((1. - u) / (kind < .5 ? .2 : .34), 0., 1.) * (1. - .6 * k);
  } else {
    a = u * 9. + position.z - k * 9.;
    r = wide * (.16 + .26 * sin(u * 3.14159) + .25 * k);
    z += position.y * .028 * sin(u * 3.14159);
  }
  vec4 mv = modelViewMatrix * vec4(cos(a) * r, sin(a) * r, z, 1.);
  vFace = kind < 1.5 ? abs(dot(normalize(normalMatrix * n), normalize(-mv.xyz))) : 1.;
  gl_Position = projectionMatrix * mv;
}`;
const LANCE_FRAG = /* glsl */ `
uniform float k; uniform vec3 color; varying float vU, vKind, vFace;
void main(){
  float fade = 1. - smoothstep(.4, 1., k), a; vec3 c;
  if (vKind < .5) { c = mix(color, vec3(1.35), smoothstep(.15, .7, vU)); a = smoothstep(0., .45, vU) * .95; }
  else if (vKind < 1.5) { c = color; a = (.12 + .5 * pow(1. - vFace, 2.)) * smoothstep(0., .6, vU); }
  else { c = mix(color, vec3(1.), .3 + .4 * vU); a = .75 * sin(vU * 3.14159); }
  gl_FragColor = vec4(c, a * fade);
}`;

interface Arc { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; dur: number }
/** hai mặt trên, dưới của lưỡi vệt; `face` = ±1 để shader phồng chúng ra thành bề dày */
function blade(): THREE.BufferGeometry {
  return mergeGeometries([1, -1].map((face) => {
    const g = new THREE.RingGeometry(0.42, 1, 40, 6, 0, 1), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      uv.setXY(i, Math.min(1, Math.max(0, Math.atan2(y, x))), (Math.hypot(x, y) - 0.42) / 0.58);
    }
    g.setAttribute('face', new THREE.BufferAttribute(new Float32Array(p.count).fill(face), 1));
    return g.rotateX(Math.PI / 2);
  }));
}
/** Lưỡi liềm quanh người chém: uv.x chạy theo góc, uv.y từ trong ra ngoài. */
export class Slashes {
  readonly root = new THREE.Group();
  private list: Arc[] = []; private next = 0;
  /** vài khung đầu vẽ thử (trong suốt) để shader biên dịch trước nhát chém đầu tiên */ private warm = 3;
  constructor(n = 14) {
    const g = blade(), spear = lance();
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(spear, fadeOver(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { k: { value: 0 }, wide: { value: 0.4 }, color: { value: new THREE.Color() } }, vertexShader: LANCE_VERT, fragmentShader: LANCE_FRAG,
      }), fromView('mv')));
      m.visible = i === 0; m.frustumCulled = false; m.renderOrder = 14;
      this.root.add(m); this.lances.push({ mesh: m, t: 1, dur: 1 });
    }
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(g, fadeOver(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { k: { value: 0 }, color: { value: new THREE.Color() }, arc: { value: 2 }, flip: { value: 1 } },
        vertexShader: `attribute float face; uniform float arc, flip; varying vec2 v; void main(){ v = uv;
  float r = length(position.xz), a = (uv.x - .5) * arc * flip;
  vec3 q = vec3(sin(a)*r, position.y, cos(a)*r);
  q.y += face * .075 * smoothstep(0., .8, uv.y) * (1. - smoothstep(.82, 1., uv.y)) * sin(uv.x * 3.14159);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
        fragmentShader: `uniform float k; uniform vec3 color; varying vec2 v;
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
void main(){
  float head = min(1., k*2.2), tail = max(0., k*1.7 - .7);
  float u = v.x, y = v.y; if (u > head || u < tail) discard;
  float s = (u - tail) / max(.001, head - tail);
  // sợi chạy theo chiều vung: đuôi và mép trong rách trước
  float fibre = ns(vec2(y * 17., u * 4.)) * .7 + ns(vec2(y * 41., u * 9.)) * .3;
  float gone = clamp((1. - s) * .75 + (1. - y) * .25 + smoothstep(.45, 1., k) * .45 - .1, 0., 1.);
  float strand = smoothstep(gone - .05, gone + .05, fibre);
  float body = smoothstep(0., .7, y) * smoothstep(1., .96, y) * pow(s, .8);
  float rim = smoothstep(.84, .91, y) * smoothstep(1., .97, y) * pow(s, 1.5);
  float front = smoothstep(.9, .98, s) * smoothstep(.2, .6, y) * smoothstep(1., .96, y) * (1. - smoothstep(.5, .75, k));
  float white = clamp(rim * 1.2 + front + pow(s, 6.) * y * .5 - k * .9, 0., 1.);
  float al = (body * strand * .75 + rim * .8 + front * .7) * (1. - smoothstep(.72, 1., k));
  gl_FragColor = vec4(mix(color * mix(1.15, .6, k), vec3(1.25), white), al); }`,
      }), '(modelMatrix * vec4(q, 1.)).xyz'));
      m.visible = i === 0; m.frustumCulled = false; m.renderOrder = 14;
      this.root.add(m); this.list.push({ mesh: m, t: 1, dur: 1 });
    }
  }
  private lances: Arc[] = []; private nextLance = 0;
  play(x: number, y: number, z: number, yaw: number, o: { r: number; arc: number; color: number; dur: number; roll?: number; pitch?: number; flip?: 1 | -1 }): void {
    const a = this.list[this.next++ % this.list.length], m = a.mesh;
    m.position.set(x, y, z); m.rotation.set(o.pitch ?? 0, yaw, o.roll ?? 0, 'YXZ'); m.scale.setScalar(o.r);
    const u = m.material.uniforms; u.color.value.setHex(o.color); u.arc.value = o.arc; u.flip.value = o.flip ?? 1; u.k.value = 0;
    a.t = 0; a.dur = o.dur; m.visible = true;
  }
  /** luồng đâm thẳng dài `l`, rộng `w` */
  thrust(x: number, y: number, z: number, yaw: number, o: { l: number; w: number; color: number; dur: number }): void {
    const a = this.lances[this.nextLance++ % this.lances.length], m = a.mesh;
    m.position.set(x, y, z); m.rotation.set(0, yaw, 0, 'YXZ'); m.scale.setScalar(o.l);
    const u = m.material.uniforms; u.color.value.setHex(o.color); u.wide.value = o.w / o.l; u.k.value = 0;
    a.t = 0; a.dur = o.dur; m.visible = true;
  }
  update(dt: number): void {
    if (this.warm > 0) {
      if (--this.warm === 0) { if (this.next === 0) this.list[0].mesh.visible = false; if (this.nextLance === 0) this.lances[0].mesh.visible = false; }
      return;
    }
    this.run(this.list, dt); this.run(this.lances, dt);
  }
  private run(list: Arc[], dt: number): void {
    for (const a of list) {
      if (!a.mesh.visible) continue;
      a.t += dt; const k = a.t / a.dur;
      if (k >= 1) a.mesh.visible = false; else a.mesh.material.uniforms.k.value = k;
    }
  }
  clear(): void { for (const a of [...this.list, ...this.lances]) a.mesh.visible = false; }
}
