// Đồ dùng chung cho các đảo mới: đổi màu model, cây khô, chóp nhọn, hạt bay (tuyết lấp lánh, tàn lửa, đom đóm).
import * as THREE from 'three';
import { V } from '../kit.ts';
import { beam, merge, paint } from '@hub/core/render/geometry.ts';
import { clamp } from '@hub/core/math.ts';

/** tô lại model sang một tông, giữ chênh sáng tối giữa các mảng (sửa trực tiếp) */
export function tint(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const c = g.attributes.color, t = new THREE.Color(hex);
  let avg = 0;
  for (let i = 0; i < c.count; i++) avg += c.getX(i) + c.getY(i) + c.getZ(i);
  avg = avg / c.count || 1;
  for (let i = 0; i < c.count; i++) {
    const k = 0.45 + 0.55 * Math.min(2, (c.getX(i) + c.getY(i) + c.getZ(i)) / avg);
    c.setXYZ(i, t.r * k, t.g * k, t.b * k);
  }
  return g;
}

/** chóp đa giác méo, đổi màu dần từ chân lên ngọn: băng, đá bazan, tinh thể */
export function shard(r: number, h: number, seg: number, base: number, top: number, rand: () => number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * (0.12 + rand() * 0.25), r, h, seg, 2).translate(0, h / 2, 0), p = g.attributes.position, seed = rand() * 100;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 12.9 + y * 7.8 + z * 37.7 + seed) * 43758.5, k = 0.75 + (n - Math.floor(n)) * 0.55;
    p.setXYZ(i, x * k, y, z * k);
  }
  const out = paint(g, 0xffffff), a = new THREE.Color(base), b = new THREE.Color(top), c = out.attributes.color, q = out.attributes.position;
  const m = new THREE.Color();
  for (let i = 0; i < c.count; i += 3) {
    const k = clamp((q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3 / h, 0, 1);
    m.copy(a).lerp(b, k).multiplyScalar(0.9 + rand() * 0.2);
    for (let v = i; v < i + 3; v++) c.setXYZ(v, m.r, m.g, m.b);
  }
  return out;
}

/** cây khô tự dựng (~100 tam giác thay cho model 6 nghìn) */
export function deadTree(x: number, y: number, z: number, h: number, hex: number, rand: () => number): THREE.BufferGeometry {
  const top = V(x + (rand() - 0.5) * 0.5, y + h * 0.65, z + (rand() - 0.5) * 0.5);
  const parts = [beam(V(x, y - 0.15, z), top, h * 0.055, hex, 5)];
  const spin = rand() * 6;
  for (let i = 0; i < 5; i++) {
    const a = spin + i * 2.4, from = V(x, y, z).lerp(top, 0.45 + i * 0.13), len = h * (0.34 - i * 0.03);
    const to = from.clone().add(V(Math.cos(a) * len, len * (0.5 + rand() * 0.6), Math.sin(a) * len));
    parts.push(beam(from, to, h * 0.022, hex, 4));
    const mid = from.clone().lerp(to, 0.6);
    parts.push(beam(mid, mid.clone().add(V(Math.cos(a + 1.3) * len * 0.35, len * 0.45, Math.sin(a + 1.3) * len * 0.35)), h * 0.011, hex));
  }
  return merge(parts);
}

/** đám hạt: một draw call, vị trí do hàm move ghi lại mỗi khung (không cấp phát) */
export function particles(n: number, size: number, blending: THREE.Blending = THREE.AdditiveBlending) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size, blending, transparent: true, depthWrite: false });
  // bo tròn hạt
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (length(gl_PointCoord - .5) > .5) discard;'); };
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, pos, mat, dirty: () => { geo.attributes.position.needsUpdate = true; } };
}
