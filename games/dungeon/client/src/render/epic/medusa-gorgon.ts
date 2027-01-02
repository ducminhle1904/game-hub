// Tháo Khăn: bóng gorgon khổng lồ (thân trong mờ, mắt) và vòng ánh nhìn trên sàn. Ba lệnh vẽ cho cả bốn Medusa.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fadeOver } from '../tele.ts';

const CAP = 4;
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), TILT = new THREE.Euler(-0.3, 0, 0, 'YXZ'), face = new THREE.Quaternion(), fwd = new THREE.Vector3();
const time = { value: 0 };

/** gắn cho mỗi đỉnh: độ ngọ nguậy (0 ở gốc), pha, tâm dọc của con mắt, và độ sáng tối đục của khối */
function tag(g: THREE.BufferGeometry, along: number | ((i: number) => number), seed: number, tone: number | ((i: number) => number), mid = 0): THREE.BufferGeometry {
  const x = g.index ? g.toNonIndexed() : g, n = x.attributes.position.count, a = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { a.set([typeof along === 'number' ? along : along(i), seed, mid], i * 3); s[i] = typeof tone === 'number' ? tone : tone(i); }
  x.setAttribute('aW', new THREE.BufferAttribute(a, 3)); x.setAttribute('aS', new THREE.BufferAttribute(s, 1)); x.deleteAttribute('uv');
  return x;
}
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
/** nửa bề ngang khuôn mặt ở độ cao y: trán rộng, cằm nhọn */
const wide = (y: number) => 0.92 * Math.sqrt(Math.max(0, 1 - ((y - 0.05) / 1.3) ** 2)) * (y < -0.35 ? 1 - (-0.35 - y) * 0.2 : 1);
/** độ nổi và sáng tối của mặt đàn bà đang giận: mày xếch, hốc mắt, sống mũi, gò má, miệng há, cằm */
function relief(x: number, y: number): [z: number, tone: number] {
  const ax = Math.abs(x), w = Math.max(0.01, wide(y)), dome = 0.55 * Math.sqrt(Math.max(0, 1 - (x / w) ** 2));
  const brow = Math.exp(-(((y - (0.2 + ax * 0.42)) / 0.075) ** 2)) * bump(ax, 0, 0.36, 0, 0.34, 9);
  const socket = bump(ax, y, 0.37, 0.1, 0.23, 0.13), nose = bump(x, y, 0, -0.06, 0.07, 0.27) + 0.8 * bump(x, y, 0, -0.27, 0.13, 0.08);
  const cheek = bump(ax, y, 0.52, -0.27, 0.19, 0.14), chin = bump(x, y, 0, -1.07, 0.2, 0.13);
  const mouth = Math.min(1, 1.6 * bump(ax, y, 0, -0.62, 0.3, 0.16) ** 2), lips = bump(x, y, 0, -0.43, 0.27, 0.05) + bump(x, y, 0, -0.84, 0.23, 0.055);
  const z = dome + brow * 0.26 - socket * 0.15 + nose * 0.3 + cheek * 0.16 + chin * 0.2 + lips * 0.1 - mouth * 0.18;
  const tone = 0.55 + brow * 0.5 - socket * 0.5 + nose * 0.4 + cheek * 0.28 + chin * 0.25 + lips * 0.35 - mouth * 0.75 - bump(ax, y, 0.13, -0.33, 0.06, 0.05) * 0.4 - bump(ax, y, 0.4, -0.5, 0.1, 0.18) * 0.22;
  return [z, Math.max(0.02, Math.min(1.1, tone))];
}
function faceGeo(nx: number, ny: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(2, 2, nx, ny), P = g.attributes.position, tone = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const y = 0.05 + P.getY(i) * 1.3, x = P.getX(i) * wide(y), [z, t] = relief(x, y);
    P.setXYZ(i, x, y, z); tone[i] = t;
  }
  g.computeVertexNormals();
  const idx = g.index!;
  // pha -1 đánh dấu mặt: đường nét vẽ theo từng điểm ảnh; mặt phóng to hơn tóc
  return tag(g.scale(1.14, 1.12, 1.14), 0, -1, (i) => tone[idx.getX(i)]);
}
/** một con rắn làm tóc: gốc mập, đuôi thon, đầu hình nêm */
function hair(i: number, count: number, seg: number, rad: number, body: THREE.BufferGeometry[], eyes: THREE.BufferGeometry[]): void {
  const a = -0.55 + (i / (count - 1)) * (Math.PI + 1.1), dx = Math.cos(a), dy = Math.sin(a), pts: THREE.Vector3[] = [], len = i % 2 ? 1.5 : 1.15;
  for (let k = 0; k <= 6; k++) { const u = k / 6, r = 0.72 + u * len, w = Math.sin(u * 7.5 + i * 2.2) * 0.22 * u; pts.push(new THREE.Vector3(dx * r * 0.95 - dy * w, 0.2 + dy * r + dx * w, -0.1 + Math.sin(u * 5 + i) * 0.16)); }
  const curve = new THREE.CatmullRomCurve3(pts), tube = new THREE.TubeGeometry(curve, seg, 1, rad), P = tube.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  const along = new Float32Array(P.count), tone = new Float32Array(P.count), seed = i * 2.1;
  for (let j = 0; j < P.count; j++) {
    const ring = Math.floor(j / (rad + 1)), u = ring / seg;
    curve.getPointAt(u, c); v.fromBufferAttribute(P, j).sub(c).multiplyScalar(0.17 - 0.11 * u).add(c); P.setXYZ(j, v.x, v.y, v.z);
    along[j] = u; tone[j] = (ring % 2 ? 0.75 : 0.42) * (i % 2 ? 1 : 0.8);
  }
  const idx = tube.index!;
  body.push(tag(tube, (j) => along[idx.getX(j)], seed, (j) => tone[idx.getX(j)]));
  // đầu nêm: sọ dẹt nhọn mõm, quay theo hướng ngọn
  const e = curve.getPointAt(1), dir = curve.getTangentAt(1), q2 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const put = (g: THREE.BufferGeometry) => g.applyQuaternion(q2).translate(e.x, e.y, e.z);
  body.push(tag(put(new THREE.SphereGeometry(0.15, 6, 5).scale(1.05, 1.55, 0.72).translate(0, 0.14, 0)), 1, seed, 0.9));
  for (const k of [-1, 1]) { const eye = put(new THREE.OctahedronGeometry(0.045).translate(k * 0.08, 0.1, 0.1)); eye.computeBoundingBox(); eyes.push(tag(eye, 1, seed, 1, (eye.boundingBox!.min.y + eye.boundingBox!.max.y) / 2)); }
}
function shapes(hi: boolean): [body: THREE.BufferGeometry, eyes: THREE.BufferGeometry] {
  const body = [faceGeo(hi ? 24 : 16, hi ? 34 : 22)], eyes: THREE.BufferGeometry[] = [];
  // mắt xếch, dữ: hai hình thoi dẹt nghiêng theo mày
  for (const k of [-1, 1]) eyes.push(tag(new THREE.OctahedronGeometry(1, 1).scale(0.23, 0.075, 0.06).rotateZ(k * 0.36).translate(k * 0.42, 0.125, 0.66), 0, 0, 1, 0.125));
  // bốn nanh trong miệng há
  for (const [x, y, h, down] of [[-0.17, -0.5, 0.24, 1], [0.17, -0.5, 0.24, 1], [-0.11, -0.75, 0.15, 0], [0.11, -0.75, 0.15, 0]]) {
    const f = new THREE.ConeGeometry(0.045, h, 5);
    if (down) f.rotateX(Math.PI);
    body.push(tag(f.translate(x * 1.14, y * 1.12, relief(x, y)[0] * 1.14 + 0.15), 0, 0, 2));
  }
  const n = hi ? 17 : 13;
  for (let i = 0; i < n; i++) hair(i, n, hi ? 14 : 8, hi ? 6 : 4, body, eyes);
  return [mergeGeometries(body), mergeGeometries(eyes)];
}
const VERT = /* glsl */ `
attribute vec3 aW; attribute float aS; attribute vec2 iK; uniform float t; varying vec3 vN, vV, vP; varying vec2 vK; varying float vS, vF;
void main(){
  vF = step(aW.y, -.5);
  vec3 p = position;
  p.y = aW.z + (p.y - aW.z) * mix(1., mix(.12, 1., iK.y), step(.0001, abs(aW.z)));
  p.x += sin(t * 5. + aW.y + aW.x * 7.) * .14 * aW.x; p.y += cos(t * 4. + aW.y * 1.7 + aW.x * 6.) * .1 * aW.x;
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
  vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vV = cameraPosition - w.xyz; vP = position; vK = iK; vS = aS;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BODY = /* glsl */ `
varying vec3 vN, vV, vP; varying vec2 vK; varying float vS, vF;
float oval(vec2 p, vec2 c, vec2 r){ return 1. - smoothstep(.8, 1.15, length((p - c) / r)); }
float band(float d, float w){ return 1. - smoothstep(w, w + .025, abs(d)); }
void main(){
  vec3 n = normalize(vN), v = normalize(vV);
  if (!gl_FrontFacing) n = -n;
  float rim = pow(1. - abs(dot(n, v)), 2.), lit = .35 + .75 * max(0., dot(n, normalize(vec3(-.4, .75, .55))));
  vec3 c = mix(vec3(.01, .06, .05), vec3(.22, .62, .24), clamp(vS, 0., 1.)) * lit + vec3(.45, .95, .18) * rim * .6;
  float ink = 0.;
  if (vF > .5) {
    // mày xếch chữ V, hốc mắt, sống mũi, gò má, môi, miệng há (toạ độ trước khi phóng)
    float x = vP.x / 1.14, y = vP.y / 1.12, ax = abs(x);
    float brow = band(y - (.16 + ax * .46), .06) * smoothstep(.03, .09, ax) * (1. - smoothstep(.68, .78, ax));
    float socket = oval(vec2(ax, y), vec2(.37, .1), vec2(.31, .18));
    float ridge = band(x, .035) * step(-.28, y) * step(y, .2), side = band(ax - .095, .028) * step(-.28, y) * step(y, .14);
    float nostril = oval(vec2(ax, y), vec2(.08, -.31), vec2(.06, .04));
    float cheek = band(y - (-.18 - (ax - .35) * .6), .03) * smoothstep(.3, .4, ax) * (1. - smoothstep(.66, .74, ax));
    float mouth = oval(vec2(x, y), vec2(0., -.63), vec2(.32, .2)), lips = clamp(oval(vec2(x, y), vec2(0., -.63), vec2(.41, .29)) - mouth, 0., 1.);
    float dark = max(max(brow, mouth), max(max(socket * .8, nostril), side * .85)), glow = max(max(ridge, cheek), lips * .85);
    c = mix(c, vec3(.62, .95, .45) * (.65 + .35 * lit), glow * .85);
    c = mix(c, vec3(0., .025, .03), dark);
    ink = max(dark, glow);
  }
  if (vS > 1.5) { c = vec3(.85, 1., .7); ink = 1.; }
  // đục ở viền và phần trên, trong dần xuống dưới để còn thấy quái
  float a = mix(.42, .86, smoothstep(-1.1, .1, vP.y)) + rim * .25 + ink * .45;
  gl_FragColor = vec4(c, min(.97, a) * vK.x);
}`;
const EYES = /* glsl */ `
varying vec3 vN, vV, vP; varying vec2 vK;
void main(){ gl_FragColor = vec4(vec3(.95, 1., .5) * (.55 + 1.5 * vK.y), vK.x); }`;
const FLOOR_VERT = /* glsl */ `
attribute vec2 iK; varying vec2 vU, vK; varying vec3 vW;
void main(){ vU = position.xy; vK = iK; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FLOOR = /* glsl */ `
uniform float t; varying vec2 vU, vK;
void main(){
  float r = length(vU), g = atan(vU.y, vU.x); if (r > 1.) discard;
  float ray = pow(.5 + .5 * sin(g * 22. + sin(g * 7.) * 3.), 5.), front = smoothstep(vK.y - .14, vK.y, r) * step(r, vK.y);
  float a = smoothstep(.985, .988, r) * smoothstep(1., .996, r) * .75 * step(.999, vK.y) + front * .3 + step(r, vK.y) * (ray * .12 * smoothstep(.08, .5, r) + .012);
  gl_FragColor = vec4(mix(vec3(.4, .85, .08), vec3(.8, .95, .35), smoothstep(.98, 1., r)), a * vK.x);
}`;

export class Gorgon {
  readonly root = new THREE.Group();
  private meshes: THREE.InstancedMesh[]; private k: THREE.InstancedBufferAttribute[]; private n = 0;
  /** bộ nét và bộ thưa (từ ba bóng trở lên) */ private sets: [THREE.BufferGeometry, THREE.BufferGeometry][];
  constructor() {
    const full = shapes(true), thin = shapes(false), [body, eyes] = full, disc = new THREE.PlaneGeometry(2, 2);
    this.sets = [full, thin];
    const mat = (vertexShader: string, fragmentShader: string, world: string, add: boolean) => fadeOver(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { t: time }, vertexShader, fragmentShader }), world);
    this.k = [body, eyes, disc].map((g) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iK', a); return a; });
    thin[0].setAttribute('iK', this.k[0]); thin[1].setAttribute('iK', this.k[1]);
    this.meshes = [
      new THREE.InstancedMesh(body, mat(VERT, BODY, 'w.xyz', false), CAP),
      new THREE.InstancedMesh(eyes, mat(VERT, EYES, 'w.xyz', true), CAP),
      new THREE.InstancedMesh(disc, mat(FLOOR_VERT, FLOOR, 'vW', true), CAP),
    ];
    this.meshes.forEach((x, i) => { x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.count = 0; x.frustumCulled = false; x.renderOrder = [6, 7, 4][i]; this.root.add(x); });
  }
  begin(t: number, cam?: THREE.Camera, count = 0): void {
    this.n = 0; time.value = t;
    const set = this.sets[count >= 3 ? 1 : 0];
    this.meshes[0].geometry = set[0]; this.meshes[1].geometry = set[1];
    // "phía trên màn hình" theo camera (camera trận nhìn chéo), bóng quay mặt về người xem
    if (!cam) return;
    cam.getWorldDirection(fwd).setY(0).normalize();
    TILT.y = Math.atan2(-fwd.x, -fwd.z); face.setFromEuler(TILT);
  }
  /** bóng đứng sau (x, z): grow 0..1 mọc, alpha độ hiện, open 0..1 mở mắt, sweep 0..1 ánh nhìn lan tới bán kính r (0 = chưa) */
  add(x: number, z: number, grow: number, alpha: number, open: number, sweep: number, glare: number, r: number): void {
    if (this.n >= CAP) return;
    const i = this.n++, size = 1.12 * (0.35 + 0.65 * grow);
    m.compose(p.set(x + fwd.x * 3.8, 0.6 + 2.9 * grow, z + fwd.z * 3.8), face, s.setScalar(size));
    this.meshes[0].setMatrixAt(i, m); this.meshes[1].setMatrixAt(i, m);
    this.k[0].setXY(i, alpha, open); this.k[1].setXY(i, alpha, open);
    this.meshes[2].setMatrixAt(i, m.compose(p.set(x, 0.06, z), q.setFromAxisAngle(s.set(1, 0, 0), -Math.PI / 2), s.setScalar(r)));
    this.k[2].setXY(i, glare, sweep);
  }
  end(): void {
    this.meshes.forEach((x, i) => { x.count = this.n; if (this.n) { x.instanceMatrix.needsUpdate = true; this.k[i].needsUpdate = true; } });
  }
}
