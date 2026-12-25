// Cây cỏ procedural (gộp một mesh, đung đưa trong vertex shader).
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { blob, cyl, merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';

/** gắn trọng số đung đưa theo độ cao */
export function sway(g: THREE.BufferGeometry, fn: (y: number, x: number, z: number) => number): THREE.BufferGeometry {
  const p = g.attributes.position, w = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) w[i] = fn(p.getY(i), p.getX(i), p.getZ(i));
  g.setAttribute('sway', new THREE.BufferAttribute(w, 1));
  return g;
}
/** biên độ lay, world/ chỉnh theo gió */
export const WIND = { value: 1 };
export function vegMaterial(time: { value: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = time; s.uniforms.uW = WIND;
    s.vertexShader = 'attribute float sway; uniform float uT, uW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float ph = position.x * .31 + position.z * .23, sw = sway * uW;
transformed.x += (sin(uT * 1.25 + ph) + .35 * sin(uT * 2.9 + ph * 3.)) * sw * .13;
transformed.z += cos(uT * 1.05 + ph * 1.4) * sw * .09;
transformed.y += sin(uT * 2.2 + ph * 4. + position.x * 2.) * sw * .045;`);
  };
  return vivid(m, 1.1);
}
/** lá: dải gập chữ V dọc sống lá, cong rủ xuống */
function frond(len: number, wid: number, lift: number, droop: number, hex: number, rand: () => number, seg = 5): THREE.BufferGeometry {
  const P: number[] = [];
  const at = (i: number, side: number) => {
    const t = i / seg, w = wid * Math.sin(Math.PI * Math.min(0.95, t * 0.85 + 0.08)) * (i % 2 ? 1 : 0.62) * side;
    return [w, lift * t - droop * t * t - Math.abs(w) * 0.35, len * t];
  };
  for (let i = 0; i < seg; i++) for (const s of [-1, 1]) {
    const a = at(i, 0), b = at(i + 1, 0), c = at(i, s), d = at(i + 1, s);
    if (s > 0) P.push(...a, ...c, ...b, ...b, ...c, ...d); else P.push(...a, ...b, ...c, ...b, ...d, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  return smoothByAngle(paint(g, hex, 0.08, rand), 65);
}
const LEAF = [0x4fae3c, 0x6cbf3a, 0x3d9a44, 0x86c93e];

export function palm(x: number, y: number, z: number, h: number, leanDir: number, lean: number, rand: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], SEG = 7;
  const dx = Math.cos(leanDir), dz = Math.sin(leanDir);
  const at = (t: number) => new THREE.Vector3(x + dx * lean * t * t, y - 0.2 + (h + 0.2) * t, z + dz * lean * t * t);
  for (let i = 0; i < SEG; i++) {
    const a = at(i / SEG), b = at((i + 1) / SEG), d = b.clone().sub(a), r = 0.26 - 0.13 * (i / SEG);
    const g = cyl(r * 0.82, r * 1.12, d.length() * 1.04, 6, i % 2 ? 0xa8714a : 0x8f5c3f, 0.04, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(sway(smoothByAngle(g, 65), (py) => Math.max(0, (py - y) / h) ** 2 * 0.7));
  }
  const top = at(1), n = 9, spin = rand() * 6, k = 0.75 + h * 0.06;
  for (let i = 0; i < n; i++) {
    const up = i % 3 === 0;
    const g = frond((up ? 2.1 : 2.9) * k, (up ? 0.45 : 0.6) * k, up ? 1.7 : 1, up ? 1.3 : 2.1, LEAF[(i + (spin | 0)) % 4], rand, 5);
    sway(g, (_, px, pz) => 0.7 + Math.hypot(px, pz) * 0.28);
    parts.push(place(g, top.x, top.y, top.z, spin + (i / n) * Math.PI * 2 + rand() * 0.3));
  }
  for (let i = 0; i < 3; i++) parts.push(sway(place(smoothByAngle(blob(0.17, 0, 0x8a5a2c, rand, 0.08, 0.03), 75), top.x + Math.cos(i * 2.1) * 0.19, top.y - 0.2, top.z + Math.sin(i * 2.1) * 0.19), () => 0.7));
  return merge(parts);
}
export function bush(x: number, y: number, z: number, s: number, rand: () => number): THREE.BufferGeometry {
  const hex = [0x4f9e3e, 0x6db640, 0x3c8a4a][(rand() * 3) | 0], parts: THREE.BufferGeometry[] = [];
  for (const [dx, dy, dz, r] of [[0, 0.28, 0, 0.55], [0.45, 0.15, 0.15, 0.38], [-0.4, 0.17, -0.2, 0.42]]) parts.push(place(smoothByAngle(blob(r * s, 0, hex, rand, 0.18, 0.05), 75), x + dx * s, y + dy * s, z + dz * s, rand() * 6));
  return sway(merge(parts), (py) => Math.max(0, py - y) * 0.12);
}
export function fern(x: number, y: number, z: number, s: number, rand: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const g = frond((0.8 + rand() * 0.4) * s, 0.24 * s, 1.0 * s, 0.85 * s, LEAF[i % 3], rand, 4);
    sway(g, (_, px, pz) => Math.hypot(px, pz) * 0.2);
    parts.push(place(g, x, y, z, i * 1.05 + rand() * 0.5));
  }
  return merge(parts);
}
export function tuft(x: number, y: number, z: number, s: number, hex: number, rand: () => number): THREE.BufferGeometry {
  const P: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = rand() * 6.28, r = rand() * 0.16 * s, bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r, h = (0.22 + rand() * 0.26) * s, w = 0.045 * s;
    P.push(bx - Math.sin(a) * w, y - 0.03, bz + Math.cos(a) * w, bx + Math.sin(a) * w, y - 0.03, bz - Math.cos(a) * w, bx + Math.cos(a) * h * 0.4, y + h, bz + Math.sin(a) * h * 0.4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  return sway(paint(g, hex, 0.2, rand), (py) => Math.max(0, py - y) * 0.45);
}
export function flower(x: number, y: number, z: number, hex: number, rand: () => number): THREE.BufferGeometry {
  const h = 0.14 + rand() * 0.14, P: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283, p = (q: number, r: number) => [Math.cos(q) * r, 0, Math.sin(q) * r];
    P.push(0, 0, 0, ...p(a + 0.55, 0.085), ...p(a - 0.55, 0.085));
  }
  const petals = new THREE.BufferGeometry();
  petals.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const head = merge([paint(petals, hex, 0.1, rand), place(paint(new THREE.OctahedronGeometry(0.03), 0xffd23f), 0, 0.012, 0)]);
  place(head, x, y + h, z, rand() * 6, 1, (rand() - 0.5) * 0.5);
  const stem = new THREE.BufferGeometry();
  stem.setAttribute('position', new THREE.Float32BufferAttribute([x - 0.012, y, z, x + 0.012, y, z, x, y + h, z], 3));
  return sway(merge([head, paint(stem, 0x3f8f3a)]), (py) => Math.max(0, py - y) * 0.35);
}
