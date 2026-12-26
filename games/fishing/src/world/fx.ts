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

export function buildSplash() {
  const ND = 240, NR = 28;
  const drops = instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.3, 1.35) }), ND);
  // đêm xuống giọt và vòng nước tối theo, không loá như đèn
  const glow = { value: 1 };
  const d = new Float32Array(ND * 8); // x y z vx vy vz đời cỡ
  const rg = new THREE.RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(NR), 1).setUsage(THREE.DynamicDrawUsage);
  rg.setAttribute('aA', alpha);
  const rings = instanced(rg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uK: glow },
    vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uK; varying float vA; void main(){ gl_FragColor = vec4(vec3(1.1, 1.15, 1.12) * uK, vA * (.4 + .6 * uK)); }',
  }), NR);
  rings.renderOrder = 3;
  const r = new Float32Array(NR * 5); // x z tuổi thời_lượng cỡ
  let di = 0, ri = 0, now = 0, busy = 0;
  drops.visible = rings.visible = false;
  const zero = () => { dummy.scale.setScalar(0); dummy.position.set(0, -50, 0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); return dummy.matrix; };
  for (let i = 0; i < ND; i++) drops.setMatrixAt(i, zero());
  for (let i = 0; i < NR; i++) { rings.setMatrixAt(i, zero()); r[i * 5 + 3] = 0; }

  const ripple = (x: number, z: number, size: number, delay = 0) => {
    busy = 3; drops.visible = rings.visible = true;
    r.set([x, z, -delay, 0.7 + size * 0.45, size], ri * 5); ri = (ri + 1) % NR;
  };
  const splash = (x: number, z: number, power: number) => {
    const p = clamp(power, 0, 1), n = Math.round(10 + p * 34);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, out = (0.3 + Math.random()) * (0.6 + p * 1.3), crown = i < n * 0.3;
      d.set([x + Math.cos(a) * 0.08, surfaceY(x, z, now), z + Math.sin(a) * 0.08, Math.cos(a) * out * (crown ? 0.35 : 1), (crown ? 3 + p * 3 : 1.6 + p * 2) * (0.6 + Math.random() * 0.6), Math.sin(a) * out * (crown ? 0.35 : 1), 1, (0.025 + Math.random() * 0.05) * (0.7 + p)], di * 8);
      di = (di + 1) % ND;
    }
    // cột nước giữa: vài giọt to phóng thẳng, kéo dài
    for (let i = 0, m = p > 0.4 ? Math.round(p * 14) : 0; i < m; i++) {
      const up = i / m;
      d.set([x + (Math.random() - 0.5) * 0.12, surfaceY(x, z, now), z + (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.3, 2 + up * p * 3.6, (Math.random() - 0.5) * 0.3, 1, 0.05 + (1 - up) * 0.09 * p], di * 8);
      di = (di + 1) % ND;
    }
    ripple(x, z, 0.5 + p * 1.1); ripple(x, z, 0.3 + p * 0.8, 0.18); ripple(x, z, 0.2 + p * 0.5, 0.36);
  };
  const update = (dt: number, t: number) => {
    now = t;
    if (busy <= 0) return;
    glow.value = 1 - ATMOS.night * 0.68;
    drops.material.color.setRGB(1.15, 1.3, 1.35).multiplyScalar(glow.value);
    if ((busy -= dt) <= 0) drops.visible = rings.visible = false;
    for (let i = 0; i < ND; i++) {
      const o = i * 8;
      if (d[o + 6] <= 0) continue;
      d[o + 4] -= 9.8 * dt;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      if (d[o + 4] < 0 && d[o + 1] < surfaceY(d[o], d[o + 2], t)) { d[o + 6] = 0; drops.setMatrixAt(i, zero()); continue; }
      dummy.position.set(d[o], d[o + 1], d[o + 2]);
      dummy.rotation.set(0, 0, 0);
      const s = d[o + 7];
      dummy.scale.set(s, s * (1 + Math.min(1.2, Math.abs(d[o + 4]) * 0.22)), s);
      dummy.updateMatrix(); drops.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < NR; i++) {
      const o = i * 5, dur = r[o + 3];
      if (!dur) continue;
      r[o + 2] += dt;
      const k = r[o + 2] / dur;
      if (k >= 1) { r[o + 3] = 0; alpha.setX(i, 0); rings.setMatrixAt(i, zero()); continue; }
      const e = 1 - (1 - Math.max(0, k)) ** 2;
      dummy.position.set(r[o], surfaceY(r[o], r[o + 1], t) + 0.025, r[o + 1]); dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(k < 0 ? 0 : r[o + 4] * (0.15 + 0.85 * e));
      dummy.updateMatrix(); rings.setMatrixAt(i, dummy.matrix);
      alpha.setX(i, (1 - k) * 0.85);
    }
    drops.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true; alpha.needsUpdate = true;
  };
  return { meshes: [drops, rings], splash, ripple: (x: number, z: number, size: number) => ripple(x, z, size), update };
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
        dummy.position.set(at.x + Math.sin(i * 2.4 + age * 2) * (0.1 + k * 0.2), at.y + 0.5 + k * 0.9, at.z + Math.cos(i * 1.7) * 0.18);
        dummy.quaternion.copy(cam.quaternion);
        dummy.scale.setScalar(on ? 0.09 * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.08)) : 0);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (age > 2.6) mesh.visible = false;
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
