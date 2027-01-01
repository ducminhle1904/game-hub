// Dải sáng (tia sét, dây sáng, đuôi đạn, tia câu đố) gộp chung một lưới, và vệt chém cong.
import * as THREE from 'three';

const PTS = 20, MAX = 64;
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
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute float side; attribute vec4 color; varying vec4 vC; varying float s; void main(){ vC = color; s = side; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec4 vC; varying float s; void main(){ float k = 1. - abs(s); float core = smoothstep(.55, .95, k); vec3 c = mix(vC.rgb, vec3(1.), core*.75); gl_FragColor = vec4(c, vC.a * (k*k*.7 + core)); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 13;
  }
  begin(cam: THREE.Camera): void { this.n = 0; this.eye.setFromMatrixPosition(cam.matrixWorld); }
  /** taper: 1 = thon hai đầu, 2 = thon về đầu danh sách (đuôi đạn), 0 = đều */
  add(width: number, color: number, alpha: number, taper: 0 | 1 | 2 = 1, path = this.path): void {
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
      const al = alpha * (taper === 2 ? u : 1), c = (base + i * 2) * 4;
      for (let j = 0; j < 8; j += 4) { C[c + j] = this.tmp.r; C[c + j + 1] = this.tmp.g; C[c + j + 2] = this.tmp.b; C[c + j + 3] = al; }
    }
  }
  end(): void {
    this.geo.setDrawRange(0, this.n * (PTS - 1) * 6);
    for (const a of [this.pos, this.col]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * PTS * 2 * a.itemSize); a.needsUpdate = true; }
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
interface Arc { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; dur: number }
/** Cung quạt phẳng quanh người chém: uv.x chạy theo góc, uv.y từ trong ra ngoài. */
export class Slashes {
  readonly root = new THREE.Group();
  private list: Arc[] = []; private next = 0;
  /** vài khung đầu vẽ thử (trong suốt) để shader biên dịch trước nhát chém đầu tiên */ private warm = 3;
  constructor(n = 14) {
    const g = new THREE.RingGeometry(0.42, 1, 40, 1, 0, 1);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      uv.setXY(i, Math.min(1, Math.max(0, Math.atan2(y, x))), (Math.hypot(x, y) - 0.42) / 0.58);
    }
    g.rotateX(Math.PI / 2);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { k: { value: 0 }, color: { value: new THREE.Color() }, arc: { value: 2 }, flip: { value: 1 }, line: { value: 0 } },
        vertexShader: `uniform float arc, flip, line; varying vec2 v; void main(){ v = uv;
  float r = length(position.xz), a = (uv.x - .5) * arc * flip;
  // line: đâm thẳng, arc là bề rộng (theo cỡ đã thu bằng chiều dài)
  vec3 q = line > .5 ? vec3((uv.x - .5) * arc, position.y, uv.y) : vec3(sin(a)*r, position.y, cos(a)*r);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
        fragmentShader: `uniform float k, line; uniform vec3 color; varying vec2 v; void main(){
  if (line > .5) {
    // mũi phóng hết tầm trong 1/4 đầu rồi rút về
    float tip = k < .25 ? 1. - pow(1. - k*4., 3.) : 1. - smoothstep(.5, 1., k)*.65;
    float from = smoothstep(.3, 1., k) * .7, y = v.y, x = abs(v.x - .5) * 2.;
    if (y > tip || y < from) discard;
    float barb = tip - y, half_ = barb < .3 ? barb / .3 : .22;
    float body = smoothstep(half_, half_ * .5, x), core = smoothstep(half_ * .45, 0., x);
    float glow = (1. - x) * .16;
    float al = (body * .9 + glow) * smoothstep(from, from + .35, y) * (1. - smoothstep(.7, 1., k));
    gl_FragColor = vec4(mix(color, vec3(1.), core*.85), al); return;
  }
  float head = min(1., k*2.2), tail = max(0., k*1.7 - .7);
  float u = v.x; if (u > head || u < tail) discard;
  float s = (u - tail) / max(.001, head - tail);
  float edge = smoothstep(0., .75, v.y) * smoothstep(1., .9, v.y);
  float core = smoothstep(.6, .88, v.y) * smoothstep(1., .9, v.y) * pow(s, 3.);
  float a = (pow(s, 1.1) * edge * 1.3 + core) * (1. - smoothstep(.75, 1., k));
  gl_FragColor = vec4(mix(color, vec3(1.), core*.85 + pow(s, 8.)*.4), a); }`,
      }));
      m.visible = i === 0; m.frustumCulled = false; m.renderOrder = 14;
      this.root.add(m); this.list.push({ mesh: m, t: 1, dur: 1 });
    }
  }
  play(x: number, y: number, z: number, yaw: number, o: { r: number; arc: number; color: number; dur: number; roll?: number; pitch?: number; flip?: 1 | -1 }): void {
    const a = this.list[this.next++ % this.list.length], m = a.mesh;
    m.position.set(x, y, z); m.rotation.set(o.pitch ?? 0, yaw, o.roll ?? 0, 'YXZ'); m.scale.setScalar(o.r);
    const u = m.material.uniforms; u.color.value.setHex(o.color); u.line.value = 0; u.arc.value = o.arc; u.flip.value = o.flip ?? 1; u.k.value = 0;
    a.t = 0; a.dur = o.dur; m.visible = true;
  }
  /** vệt đâm thẳng dài `l`, rộng `w`, cùng bể và shader với vệt chém */
  thrust(x: number, y: number, z: number, yaw: number, o: { l: number; w: number; color: number; dur: number }): void {
    const a = this.list[this.next++ % this.list.length], m = a.mesh;
    m.position.set(x, y, z); m.rotation.set(0, yaw, 0, 'YXZ'); m.scale.setScalar(o.l);
    const u = m.material.uniforms; u.color.value.setHex(o.color); u.line.value = 1; u.arc.value = o.w / o.l; u.k.value = 0;
    a.t = 0; a.dur = o.dur; m.visible = true;
  }
  update(dt: number): void {
    if (this.warm > 0) { if (--this.warm === 0 && this.next === 0) this.list[0].mesh.visible = false; return; }
    for (const a of this.list) {
      if (!a.mesh.visible) continue;
      a.t += dt; const k = a.t / a.dur;
      if (k >= 1) a.mesh.visible = false; else a.mesh.material.uniforms.k.value = k;
    }
  }
  clear(): void { for (const a of this.list) a.mesh.visible = false; }
}
