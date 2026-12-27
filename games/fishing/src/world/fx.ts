// Toé nước, vòng gợn, tim, lửa trại, hải âu.
import * as THREE from 'three';
import { wrap } from '@hub/core/math.ts';
import { ATMOS } from './atmos.ts';
import { depthAt, waveY } from '../sim/island.ts';
import { merge, paint, place } from '@hub/core/render/geometry.ts';
import { clamp, rng, smooth } from '@hub/core/math.ts';

const dummy = new THREE.Object3D();
const instanced = <M extends THREE.Material>(g: THREE.BufferGeometry, m: M, n: number) => {
  const mesh = new THREE.InstancedMesh(g, m, n);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false;
  return mesh;
};
export const surfaceY = (x: number, z: number, t: number) => waveY(x, z, t % 3600) * smooth(0, 1.3, depthAt(x, z));

// Nước bắn: mọi thứ là billboard / lưới mỏng tô bằng shader, chỉ nạp phần còn sống (tắt hẳn thì không tốn lượt vẽ).
const NOISE = `float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }`;
// vương miện: vành loe, mép là các thuỳ tròn không đều, nở ra rồi sụp
const SHEET_V = `attribute vec4 aP, aS; varying float vH, vA, vK, vF, vS;
void main(){
  float a = position.x * 6.28318, h = position.y, R = aS.x, k = aS.z, seed = aP.w;
  float rise = pow(max(sin(min(k * 1.1, 1.) * 3.14159), 0.), .7);
  float lobe = .66 + .22 * sin(a * 3. + seed) + .14 * sin(a * 7. + seed * 2.3) + .07 * sin(a * 11. - seed);
  float r = R * (.4 + .75 * (1. - (1. - k) * (1. - k))) * (1. + .07 * sin(a * 4. + seed * 1.7)) + R * .55 * h * h * (.35 + k);
  float y = aS.y * rise * h * lobe;
  vec3 w = aP.xyz + vec3(cos(a) * r, y, sin(a) * r);
  vF = abs(dot(normalize(vec3(cos(a), .25, sin(a))), normalize(cameraPosition - w)));
  vH = h; vA = a; vK = k; vS = seed;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
// sữa đục, rách dần từ mép trên thành giọt; mờ hẳn ở viền bên để không lộ mặt phẳng
const SHEET_F = `uniform float uK; varying float vH, vA, vK, vF, vS;
${NOISE}
void main(){
  vec2 c2 = vec2(cos(vA), sin(vA));
  float m = n(c2 * 7. + vec2(vS, vH * 4. - vK * 3.)) * .6 + n(c2.yx * 15. + vec2(vH * 9. - vK * 5., vS)) * .4;
  float t = vH * .62 + vK * .45 - .3;
  float al = smoothstep(t - .12, t + .28, m) * (1. - smoothstep(.45, 1., vH)) * smoothstep(0., .14, vH);
  al *= (1. - smoothstep(.55, 1., vK)) * smoothstep(0., .75, vF) * .9;
  vec3 c = mix(vec3(.6, .86, .92), vec3(1.1, 1.17, 1.18), clamp(vH * 1.3 + (m - .5), 0., 1.));
  gl_FragColor = vec4(c * uK * mix(vec3(.62, .9, 1.3), vec3(1.), uK), al * (.6 + .4 * uK));
}`;
const DROP_V = `attribute vec4 aP; attribute vec3 aV; varying vec2 vU, vL; varying float vA;
void main(){
  vec4 c = viewMatrix * vec4(aP.xyz, 1.);
  vec3 v = (viewMatrix * vec4(aV, 0.)).xyz;
  float sp = length(v.xy);
  vec2 d = sp > .05 ? v.xy / sp : vec2(0., 1.);
  float s = max(aP.w, -c.z * .0022), tail = 1. + min(1.6, sp * .22);
  c.xy += d * position.y * s * tail + vec2(d.y, -d.x) * position.x * s / sqrt(tail) * 1.15;
  // vL theo trục màn hình để phần sáng luôn nằm phía trên
  vU = position.xy; vL = d * position.y + vec2(d.y, -d.x) * position.x; vA = smoothstep(.25, 1.2, -c.z);
  gl_Position = projectionMatrix * c;
}`;
// giọt đặc: thân trắng ngà xanh đục, mép mềm, sáng dần lên trên, một đốm sáng nhỏ
const DROP_F = `uniform float uK; varying vec2 vU, vL; varying float vA;
void main(){
  float r = length(vU);
  if (r > 1.) discard;
  float spot = 1. - smoothstep(.08, .28, length(vL - vec2(-.22, .34)));
  vec3 c = mix(vec3(.62, .83, .88), vec3(1.08, 1.14, 1.14), smoothstep(-.7, .7, vL.y)) + spot * .3;
  gl_FragColor = vec4(c * uK * mix(vec3(.62, .9, 1.3), vec3(1.), uK), (1. - smoothstep(.55, 1., r)) * (.82 + .13 * spot) * vA);
}`;
const FOAM_V = `attribute vec4 aP, aS; varying vec2 vU; varying float vK, vS;
void main(){
  vU = position.xz; vK = aS.y; vS = aP.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(aP.xyz + position * aS.x * (.4 + .6 * (1. - (1. - vK) * (1. - vK))), 1.);
}`;
const FOAM_F = `uniform float uK; varying vec2 vU; varying float vK, vS;
${NOISE}
void main(){
  float r = length(vU), m = n(vU * 3.5 + vS) * .65 + n(vU * 8. - vS) * .35;
  float al = (1. - smoothstep(.55, 1., r + (m - .5) * .8)) * smoothstep(vK * .7 - .1, vK * .7 + .18, m);
  al *= mix(1., smoothstep(.15, .75, r), vK) * (1. - vK * vK) * .8;
  gl_FragColor = vec4(vec3(1.05, 1.14, 1.14) * uK * mix(vec3(.62, .9, 1.3), vec3(1.), uK), al * (.5 + .5 * uK));
}`;

/** lưới nhân bản chỉ mang thuộc tính riêng từng con, không dùng ma trận */
function cloud(base: THREE.BufferGeometry, max: number, sizes: Record<string, number>, vs: string, fs: string, uK: { value: number }, order: number) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.attributes.position);
  const at = Object.entries(sizes).map(([name, n]) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a); return a;
  });
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uK }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = order;
  return {
    mesh, at,
    flush(n: number) { g.instanceCount = n; mesh.visible = n > 0; if (n) for (const a of at) a.needsUpdate = true; },
  };
}

export function buildSplash() {
  const ND = 1700, NR = 28, NS = 10, NF = 8; // đủ cho bốn cú cá vọt (389 giọt, 2 màn mỗi cú) cùng cú trùm lao
  // đêm xuống giọt và vòng nước tối theo, không loá như đèn
  const glow = { value: 1 };
  const quad = new THREE.PlaneGeometry(2, 2);
  const drops = cloud(quad, ND, { aP: 4, aV: 3 }, DROP_V, DROP_F, glow, 5);
  const tube = new THREE.PlaneGeometry(1, 1, 40, 5).translate(0.5, 0.5, 0);
  const sheets = cloud(tube, NS, { aP: 4, aS: 4 }, SHEET_V, SHEET_F, glow, 4);
  const foam = cloud(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), NF, { aP: 4, aS: 4 }, FOAM_V, FOAM_F, glow, 2);
  const d = new Float32Array(ND * 10); // x y z vx vy vz sống cỡ chờ sàn
  const sh = new Float32Array(NS * 7); // x z bán_kính cao tuổi thời_lượng pha
  const fm = new Float32Array(NF * 6); // x z bán_kính tuổi thời_lượng pha
  const rg = new THREE.RingGeometry(0.68, 1.12, 32).rotateX(-Math.PI / 2);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(NR), 1).setUsage(THREE.DynamicDrawUsage);
  rg.setAttribute('aA', alpha);
  const rings = instanced(rg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uK: glow },
    // vòng gợn mép mềm, hơi méo, mỗi vòng một kiểu
    vertexShader: 'attribute float aA; varying float vA, vS; varying vec2 vP; void main(){ vA = aA; vP = position.xz; vS = instanceMatrix[3].x * 7. + instanceMatrix[0].x * 13.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uK; varying float vA, vS; varying vec2 vP; void main(){ float a = atan(vP.y, vP.x), d = (length(vP) - .9 - .045 * sin(a * 3. + vS) - .03 * sin(a * 5. - vS * 2.)) / .085; gl_FragColor = vec4(vec3(1.1, 1.15, 1.12) * uK, vA * exp(-d * d) * (.75 + .25 * sin(a * 2. + vS)) * (.4 + .6 * uK)); }',
  }), NR);
  rings.renderOrder = 3;
  const r = new Float32Array(NR * 6); // x z tuổi thời_lượng cỡ sàn
  /** sàn = mặt ván đỡ nước ở trên mặt biển; SEA = không có ván */
  const SEA = -99;
  let di = 0, ri = 0, si = 0, fi = 0, now = 0, busy = 0;
  rings.visible = false;
  const zero = () => { dummy.scale.setScalar(0); dummy.position.set(0, -50, 0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); return dummy.matrix; };
  for (let i = 0; i < NR; i++) rings.setMatrixAt(i, zero());

  const ripple = (x: number, z: number, size: number, delay = 0, floor = SEA) => {
    busy = 3; rings.visible = true;
    r.set([x, z, -delay, 0.7 + size * 0.45, size, floor], ri * 6); ri = (ri + 1) % NR;
  };
  const drop = (x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, wait = 0, floor = SEA) => {
    const o = di * 10; di = (di + 1) % ND;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = 1; d[o + 7] = size; d[o + 8] = wait; d[o + 9] = floor;
  };
  const sheet = (x: number, z: number, radius: number, height: number, dur: number, wait = 0) => {
    sh.set([x, z, radius, height, -wait, dur, Math.random() * 6.28], si * 7); si = (si + 1) % NS;
  };
  const froth = (x: number, z: number, radius: number, dur: number) => {
    fm.set([x, z, radius, 0, dur, Math.random() * 40], fi * 6); fi = (fi + 1) % NF;
  };
  /** giọt văng quanh tâm; out = tốc độ ngang, up = tốc độ dọc */
  const spray = (x: number, z: number, n: number, radius: number, out: number, up: number, size: number, floor = SEA) => {
    const y = Math.max(surfaceY(x, z, now), floor);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = (0.25 + Math.random()) * out, big = Math.random() ** 4; // đa số nhỏ, vài giọt to
      drop(x + Math.cos(a) * radius, y + 0.03, z + Math.sin(a) * radius, Math.cos(a) * v, up * (0.45 + Math.random() * 0.75), Math.sin(a) * v, size * (0.45 + 1.7 * big), 0, floor);
    }
  };
  /** tia nước giữa: chùm giọt phóng lên, chậm thì to và nằm dưới, nhanh thì nhỏ và tách ra trên đỉnh */
  const jet = (x: number, z: number, n: number, height: number, size: number, floor = SEA) => {
    const y = Math.max(surfaceY(x, z, now), floor), top = Math.sqrt(19.6 * height), lx = (Math.random() - 0.5) * 0.4, lz = (Math.random() - 0.5) * 0.4;
    for (let i = 0; i < n; i++) {
      const u = (i + Math.random()) / n, v = top * (0.3 + 0.7 * u);
      drop(x + (Math.random() - 0.5) * size, y + 0.05, z + (Math.random() - 0.5) * size, lx * u * u + (Math.random() - 0.5) * 0.12, v, lz * u * u + (Math.random() - 0.5) * 0.12, size * (1.5 - 1.1 * u) * (0.7 + Math.random() * 0.6), Math.random() * 0.09, floor);
    }
  };
  const splash = (x: number, z: number, power: number, floor = SEA) => {
    const p = clamp(power, 0, 1), sea = floor === SEA; // bọt và màn nước chỉ có trên mặt biển
    spray(x, z, Math.round(3 + p * p * 44), 0.08 + p * 0.2, 0.4 + p * 1.1, 1.3 + p * 2.8, 0.022 + p * 0.028, floor);
    if (sea && p >= 0.4) froth(x, z, 0.3 + p * 0.8, 0.9 + p * 0.5);
    if (sea && p >= 0.55) sheet(x, z, p * 0.55, p * p * 0.85, 0.65);
    if (p >= 0.7) jet(x, z, Math.round(p * 18), p * p * 1.3, 0.06, floor);
    ripple(x, z, 0.5 + p * 1.1, 0, floor); ripple(x, z, 0.3 + p * 0.8, 0.18, floor);
    if (p >= 0.4) ripple(x, z, 0.2 + p * 0.5, 0.36, floor);
  };
  /** cá vọt khỏi nước: màn nước kéo lên rồi vỡ thành mưa giọt */
  const burst = (x: number, z: number, k: number) => {
    const q = clamp(k, 0, 1), y = surfaceY(x, z, now);
    froth(x, z, 0.8 + q * 1.9, 1.4 + q * 0.9);
    sheet(x, z, 0.35 + q * 1.2, 0.55 + q * 1.5, 0.8 + q * 0.3);
    if (q > 0.6) sheet(x, z, 0.7 + q, 0.4 + q * 0.5, 0.9, 0.3);
    jet(x, z, Math.round(18 + q * 55), 0.7 + q * 1.9, 0.055 + q * 0.06);
    spray(x, z, Math.round(10 + q * 30), 0.35 + q * 1.1, 0.5 + q * 0.8, 1.6 + q * 2.4, 0.03 + q * 0.03); // giọt tan ra từ mép vương miện
    spray(x, z, Math.round(14 + q * 90), 0.2 + q * 0.6, 0.6 + q * 1.5, 2.6 + q * 4.2, 0.028 + q * 0.055);
    // cột nước vỡ: giọt hiện muộn ở trên cao rồi rơi lả tả
    for (let i = 0, n = Math.round(12 + q * 160); i < n; i++) {
      const a = Math.random() * 6.283, w = Math.random(), rad = w * (0.3 + q * 1.1);
      drop(x + Math.cos(a) * rad, y + (0.4 + q * 1.8) * (0.4 + Math.random() * 0.8), z + Math.sin(a) * rad, Math.cos(a) * w * (0.5 + q), 0.4 + Math.random() * (1 + q * 2), Math.sin(a) * w * (0.5 + q), 0.016 + Math.random() ** 4 * (0.05 + q * 0.06), 0.22 + Math.random() * (0.2 + q * 0.35));
    }
    ripple(x, z, 0.9 + q * 2); ripple(x, z, 0.6 + q * 1.4, 0.2); ripple(x, z, 0.4 + q, 0.45);
  };
  const update = (dt: number, t: number) => {
    now = t;
    if (busy <= 0) return;
    glow.value = 1 - ATMOS.night * 0.68;
    if ((busy -= dt) <= 0) { rings.visible = false; sheets.flush(0); foam.flush(0); drops.flush(0); d.fill(0); sh.fill(0); fm.fill(0); return; }
    let n = 0;
    const [dp, dv] = drops.at;
    for (let i = 0; i < ND; i++) {
      const o = i * 10;
      if (d[o + 6] <= 0) continue;
      if (d[o + 8] > 0) { d[o + 8] -= dt; continue; }
      d[o + 4] -= 9.8 * dt;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      if (d[o + 4] < 0 && d[o + 1] < Math.max(surfaceY(d[o], d[o + 2], t), d[o + 9])) { d[o + 6] = 0; continue; }
      dp.setXYZW(n, d[o], d[o + 1], d[o + 2], d[o + 7]); dv.setXYZ(n, d[o + 3], d[o + 4], d[o + 5]); n++;
    }
    drops.flush(n);
    n = 0;
    const [sp, ss] = sheets.at;
    for (let i = 0; i < NS; i++) {
      const o = i * 7, dur = sh[o + 5];
      if (!dur) continue;
      const age = (sh[o + 4] += dt);
      if (age >= dur) { sh[o + 5] = 0; continue; }
      if (age < 0) continue;
      sp.setXYZW(n, sh[o], surfaceY(sh[o], sh[o + 1], t) - 0.03, sh[o + 1], sh[o + 6]); ss.setXYZW(n, sh[o + 2], sh[o + 3], age / dur, 0); n++;
    }
    sheets.flush(n);
    n = 0;
    const [fp, fs] = foam.at;
    for (let i = 0; i < NF; i++) {
      const o = i * 6, dur = fm[o + 4];
      if (!dur) continue;
      const age = (fm[o + 3] += dt);
      if (age >= dur) { fm[o + 4] = 0; continue; }
      fp.setXYZW(n, fm[o], surfaceY(fm[o], fm[o + 1], t) + 0.05, fm[o + 1], fm[o + 5]); fs.setXYZW(n, fm[o + 2], age / dur, 0, 0); n++;
    }
    foam.flush(n);
    for (let i = 0; i < NR; i++) {
      const o = i * 6, dur = r[o + 3];
      if (!dur) continue;
      r[o + 2] += dt;
      const k = r[o + 2] / dur;
      if (k >= 1) { r[o + 3] = 0; alpha.setX(i, 0); rings.setMatrixAt(i, zero()); continue; }
      const e = 1 - (1 - Math.max(0, k)) ** 2;
      dummy.position.set(r[o], Math.max(surfaceY(r[o], r[o + 1], t), r[o + 5]) + 0.025, r[o + 1]); dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(k < 0 ? 0 : r[o + 4] * (0.15 + 0.85 * e));
      dummy.updateMatrix(); rings.setMatrixAt(i, dummy.matrix);
      alpha.setX(i, (1 - k) * 0.85);
    }
    rings.instanceMatrix.needsUpdate = true; alpha.needsUpdate = true;
  };
  return { meshes: [drops.mesh, sheets.mesh, foam.mesh, rings], splash, burst, ripple: (x: number, z: number, size: number, floor?: number) => ripple(x, z, size, 0, floor), update };
}

export function buildHearts(at: THREE.Vector3) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.9); s.bezierCurveTo(-1.4, 0.1, -0.9, 1.1, 0, 0.45); s.bezierCurveTo(0.9, 1.1, 1.4, 0.1, 0, -0.9);
  const N = 9;
  const mesh = instanced(new THREE.ShapeGeometry(s, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.22, 0.4), side: THREE.DoubleSide }), N);
  let age = 9;
  mesh.visible = false;
  return {
    mesh, start() { age = 0; mesh.visible = true; },
    update(dt: number, cam: THREE.Camera) {
      if (!mesh.visible) return;
      age += dt;
      for (let i = 0; i < N; i++) {
        const k = (age - i * 0.14) / 1.3, on = k > 0 && k < 1;
        dummy.position.set(at.x + Math.sin(i * 2.4 + age * 2) * (0.1 + k * 0.2), at.y + 0.62 + k * 0.9, at.z + Math.cos(i * 1.7) * 0.18);
        dummy.quaternion.copy(cam.quaternion);
        dummy.scale.setScalar(on ? 0.16 * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.08)) : 0);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (age > 2.6) mesh.visible = false;
    },
  };
}

/** tia sét ở chân trời: dựng sẵn từ lúc nạp, mỗi lần env.flash bật thì gấp khúc lại một hình rồi tàn */
export function buildBolt() {
  const TRUNK = 10, BRANCH = 4, N = TRUNK + BRANCH, LIFE = 0.26, DIST = 250;
  const pos = new THREE.BufferAttribute(new Float32Array(N * 12), 3);
  const g = new THREE.BufferGeometry().setAttribute('position', pos);
  g.setIndex(Array.from({ length: N }, (_, i) => [0, 1, 2, 2, 1, 3].map((v) => v + i * 4)).flat());
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.45, 1.9), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.visible = false; mesh.frustumCulled = false;
  let age = 0, last = 0;
  const seg = (i: number, x0: number, y0: number, x1: number, y1: number, w: number) => {
    pos.setXYZ(i * 4, x0 - w, y0, 0); pos.setXYZ(i * 4 + 1, x0 + w, y0, 0); pos.setXYZ(i * 4 + 2, x1 - w, y1, 0); pos.setXYZ(i * 4 + 3, x1 + w, y1, 0);
  };
  const strike = () => {
    let x = 0, y = 75, bx = 0, by = 0;
    for (let i = 0; i < TRUNK; i++) {
      const nx = x + (Math.random() - 0.5) * 11, ny = 75 * (1 - (i + 1) / TRUNK);
      seg(i, x, y, nx, ny, 0.9 - i * 0.05); x = nx; y = ny;
      if (i === 3) { bx = x; by = y; }
    }
    const side = Math.random() < 0.5 ? -1 : 1;
    for (let i = TRUNK; i < N; i++) {
      const nx = bx + side * (3 + Math.random() * 6), ny = by - 4 - Math.random() * 5;
      seg(i, bx, by, nx, ny, 0.4); bx = nx; by = ny;
    }
    pos.needsUpdate = true;
  };
  return {
    mesh,
    update(dt: number, flash: number, eye: THREE.Vector3, look: THREE.Vector3) {
      if (flash > last + 0.3) {
        // trong tầm nhìn, lệch hai bên; xa hơn mọi đảo đá nên đảo che được tia
        const a = Math.atan2(look.x, look.z) + (Math.random() - 0.5) * 0.9;
        mesh.position.set(eye.x + Math.sin(a) * DIST, -8, eye.z + Math.cos(a) * DIST); // mép biển thấp hơn chân trời, hạ xuống kẻo chân tia hở
        mesh.rotation.y = a + Math.PI;
        strike(); age = 0; mesh.visible = true;
      } else age += dt;
      last = flash;
      if (!mesh.visible) return;
      mat.opacity = Math.max(0, 1 - age / LIFE) * ATMOS.motion;
      if (age >= LIFE) mesh.visible = false;
    },
  };
}

/** lửa: các chóp nhọn phập phồng + tàn lửa bay lên, tất cả trong một mesh */
export function buildFire(pos: THREE.Vector3, time: { value: number }) {
  const rand = rng(5), parts: THREE.BufferGeometry[] = [];
  const tag = (g: THREE.BufferGeometry, ph: number, ember: number) => {
    const n = g.attributes.position.count, a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { a[i * 2] = ph; a[i * 2 + 1] = ember; }
    g.setAttribute('aP', new THREE.BufferAttribute(a, 2));
    return g;
  };
  const cone = (r: number, h: number, x: number, z: number, hex: number, ph: number) => parts.push(tag(place(paint(new THREE.ConeGeometry(r, h, 5).translate(0, h / 2, 0), hex, 0.15, rand), x, 0.1, z, ph), ph, 0));
  cone(0.3, 0.95, 0, 0, 0xff3d0a, 0); cone(0.18, 0.6, 0.22, 0.08, 0xff5a10, 2); cone(0.18, 0.55, -0.2, 0.12, 0xff480c, 4); cone(0.16, 0.5, 0, -0.22, 0xff6a12, 5.2);
  cone(0.17, 0.55, 0.02, 0.16, 0xffb020, 1.1); cone(0.12, 0.5, -0.08, -0.05, 0xffd860, 3.3);
  for (let i = 0; i < 14; i++) parts.push(tag(paint(new THREE.TetrahedronGeometry(0.028), 0xffa033), rand(), 1));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  m.color.setScalar(1.15);
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = 'attribute vec2 aP; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
if (aP.y > .5) {
  float k = fract(uT * (.35 + aP.x * .3) + aP.x * 7.);
  transformed = transformed * (1. - k) + vec3(sin(aP.x * 40. + k * 5.) * .35 * k, .4 + k * 2.1, cos(aP.x * 23. + k * 4.) * .35 * k);
} else {
  float f = sin(uT * 9. + aP.x * 3.) * .5 + sin(uT * 15.3 + aP.x) * .5;
  transformed.y *= 1. + .22 * f;
  transformed.x += sin(uT * 6. + aP.x * 2.) * .1 * transformed.y;
  transformed.z += cos(uT * 5. + aP.x) * .08 * transformed.y;
}`);
  };
  const mesh = new THREE.Mesh(merge(parts), m);
  mesh.position.copy(pos); mesh.frustumCulled = false;
  return mesh;
}

const V = new THREE.Vector3();

/** orbit: tâm x, z, bán kính, độ cao, tốc độ góc */
export function buildGulls(time: { value: number }, orbit = [[-6, -34, 9, 8, 0.24], [-3, -38, 13, 11, 0.19], [12, -20, 7, 9, -0.27], [-11, 9, 6, 19, 0.33], [-9, 8, 9, 17, 0.26], [18, -45, 12, 13, -0.17]], size = 0.85) {
  // thân, đầu tròn mượt: lúc đậu người chơi nhìn sát
  const ball = (r: number, sx: number, sy: number, sz: number, y: number, z: number) => paint(new THREE.SphereGeometry(r, 8, 6).scale(sx, sy, sz).translate(0, y, z), 0xfff6ee);
  const body = ball(0.11, 1, 0.95, 2.3, 0, 0), head = ball(0.075, 1, 1, 1.15, 0.085, 0.23), tail = ball(0.06, 1, 0.3, 2.4, 0.02, -0.28);
  const beak = place(paint(new THREE.ConeGeometry(0.028, 0.11, 6), 0xffb03a), 0, 0.075, 0.355, 0, 1, Math.PI / 2);
  const wing = (s: number) => {
    const g = new THREE.BufferGeometry();
    const a = [0, 0, 0.16], b = [s * 0.55, 0.04, 0.1], c = [0, 0, -0.12], d = [s * 0.5, 0.04, -0.08], e = [s * 1.05, 0, -0.14];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...c, ...b, ...d], 3));
    const tip = new THREE.BufferGeometry();
    tip.setAttribute('position', new THREE.Float32BufferAttribute([...b, ...e, ...d], 3));
    return [paint(g, 0xd9d6e2), paint(tip, 0x6e6a86)];
  };
  // hai chân: lúc bay ép sát bụng (khuất trong thân), đậu thì chống xuống mặt cọc
  const leg = (s: number) => place(paint(new THREE.CylinderGeometry(0.014, 0.02, 0.09, 5), 0xf09a2e), s * 0.045, -0.105, 0.02);
  const solid = [body, head, tail, beak, leg(1), leg(-1)], wings = [...wing(1), ...wing(-1)];
  const geo = merge([...solid, ...wings]);
  // đỉnh nào thuộc cánh, để lúc đậu gập riêng cánh vào lườn
  const nWing = wings.reduce((n, g) => n + g.attributes.position.count, 0), total = geo.attributes.position.count;
  geo.setAttribute('wing', new THREE.Float32BufferAttribute(Array.from({ length: total }, (_, i) => (i >= total - nWing ? 1 : 0)), 1));
  // 0 = đang bay, 1 = đậu (xếp cánh)
  const fold = new THREE.InstancedBufferAttribute(new Float32Array(orbit.length), 1);
  geo.setAttribute('fold', fold);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.color.setRGB(0.98, 0.9, 0.88);
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = 'uniform float uT; attribute float fold, wing;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float ph = float(gl_InstanceID) * 2.3, w = abs(transformed.x) * wing;
float flap = sin(uT * 6. + ph) * smoothstep(-.3, .6, sin(uT * .7 + ph));
transformed.y += (w * (flap * .5 + .12) - max(0., w - .55) * (.25 - flap * .25)) * (1. - fold);
// xếp cánh: áp đứng theo lườn, đầu cánh vắt về sau đuôi
vec3 shut = vec3(sign(transformed.x) * max(.012, .118 - w * .1), transformed.z * .45 + .01 + w * .02, transformed.z * .35 - w * .4);
transformed = mix(transformed, shut, fold * wing);`);
  };
  const N = orbit.length, mesh = instanced(geo, m, N);
  // mỗi con: mức theo đàn cá, mức muốn đậu, pha bổ nhào trước đó
  const join = new Float32Array(N), down = new Float32Array(N), was = new Float32Array(N), last = new THREE.Vector3();
  let prev = 0, fresh = true;
  return {
    mesh,
    /** hunt: cầu cá mồi để tụ lại và bổ xuống; roost: chỗ đậu khi trời tối, mưa to (perch = true); splash: toé nước khi lao xuống */
    update(t: number, hunt?: { x: number; z: number; k: number } | null, perch = false, roost: readonly (readonly [x: number, y: number, z: number])[] = [], splash?: (x: number, z: number, p: number) => void) {
      const dt = Math.min(0.1, Math.max(0, t - prev)); prev = t;
      if (hunt && hunt.k > 0.3) last.set(hunt.x, 0, hunt.z);
      for (let i = 0; i < N; i++) {
        const [cx, cz, R, y, w] = orbit[i], a = t * w + i * 1.9;
        join[i] += ((hunt && hunt.k > 0.5 && !perch && i < 4 ? 1 : 0) - join[i]) * Math.min(1, dt * 0.45);
        // khung đầu (mới vào lúc tối) thì đã đậu sẵn, không bay lượn rồi mới về
        // đều tay chừng bốn giây rồi chạm hẳn đỉnh cọc (tiệm cận dần thì cứ lơ lửng bên cạnh)
        down[i] = clamp(down[i] + (perch && roost.length ? 1 : -1) * (fresh ? 1 : dt * 0.25), 0, 1);
        dummy.position.set(cx + Math.cos(a) * R, y + Math.sin(t * 0.5 + i) * 0.8, cz + Math.sin(a) * R);
        let heading = Math.atan2(-Math.sin(a) * w, Math.cos(a) * w), pitch = 0, bank = Math.sign(w) * 0.25;
        const j = join[i];
        if (j > 0.001) {
          const b = t * 0.9 + i * 1.7, r = 2.2 + (i % 3) * 0.8, p = (t * 0.21 + i * 0.27) % 1;
          // bổ nhào: 28% chu kỳ lao xuống chạm nước rồi vọt lên
          const dive = j > 0.85 && p < 0.28 ? Math.sin((p / 0.28) * Math.PI) ** 2 : 0, rr = r * (1 - dive * 0.85);
          dummy.position.lerp(V.set(last.x + Math.cos(b) * rr, (3.6 + (i % 2)) * (1 - dive) + 0.02, last.z + Math.sin(b) * rr), j);
          heading += wrap(Math.atan2(-Math.sin(b), Math.cos(b)) - heading) * j;
          pitch = dive > 0 ? (p < 0.14 ? 1 : -0.7) * Math.min(1, dive * 2) : 0;
          if (dive > 0 && was[i] < 0.14 && p >= 0.14) splash?.(dummy.position.x, dummy.position.z, 0.45);
          was[i] = p;
        }
        const g = THREE.MathUtils.smoothstep(down[i], 0, 1);
        if (g > 0.001) {
          const [px, py, pz] = roost[(i * 3) % roost.length];
          // gốc thân cao hơn bàn chân 0,15 m (nhân cỡ chim)
          dummy.position.lerp(V.set(px, py + 0.15 * size, pz), g);
          heading += wrap(i * 1.3 - heading) * g; bank *= 1 - g;
        }
        fold.array[i] = THREE.MathUtils.smoothstep(g, 0.85, 1);
        dummy.rotation.set(pitch, heading, bank, 'YXZ');
        dummy.scale.setScalar(size);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      dummy.rotation.order = 'XYZ'; if (dt > 0) fresh = false; // createWorld gọi thử một lần với giờ mặc định
      mesh.instanceMatrix.needsUpdate = true; fold.needsUpdate = true;
    },
    /** tối đi ban đêm */ tint(k: number) { m.color.setRGB(0.98 * k, 0.9 * k, 0.88 * k); },
  };
}
