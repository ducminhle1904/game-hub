// Bàn tay nắm (trục vật cầm = +Y, gốc ở tâm) và cẳng tay áo xắn.
import * as THREE from 'three';
import { bone, merge, paint } from './geo.ts';

const SKIN = 0xf0b48a, SKIN2 = 0xe6a57c, CORAL = 0xe8614f, CREAM = 0xf6e7c6;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** mirror = tay trái. Lòng bàn tay ở +X (tay phải), ngón cái ở phía +Z. */
export function handGeometry(mirror: boolean, grip = 0.043): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 4; f++) { // 4 ngón, mỗi ngón 4 đốt ôm quanh cán
    const y = -0.048 + f * 0.031, R = grip - (f === 0 ? 0.002 : 0);
    const at = (deg: number) => V(Math.cos((deg * Math.PI) / 180) * R, y, -Math.sin((deg * Math.PI) / 180) * R);
    const a = grip < 0.035 ? [15, 85, 155, 225, 295] : [15, 70, 125, 180, 232]; // nắm nhỏ thì cuộn ngón kín hơn
    for (let s = 0; s < 4; s++) parts.push(bone(at(a[s]), at(a[s + 1]), 0.0158 - s * 0.0006, f % 2 ? SKIN2 : SKIN));
  }
  const palm = new THREE.IcosahedronGeometry(1, 1);
  palm.scale(0.033, 0.066, 0.046); palm.translate(grip + 0.007, -0.006, 0.006);
  parts.push(paint(palm, SKIN));
  const d = grip - 0.043; // ngón cái + cổ tay đi theo lòng bàn tay
  parts.push(bone(V(0.052 + d, -0.035, 0.036), V(0.022 + d * 0.6, 0.012, 0.052 + d * 0.6), 0.022, SKIN));
  parts.push(bone(V(0.022 + d * 0.6, 0.012, 0.052 + d * 0.6), V(-0.012 - d * 0.2, 0.062, 0.038 + d), 0.017, SKIN2));
  parts.push(bone(V(0.048 + d, -0.02, 0.008), V(0.078 + d, -0.052, 0.02), 0.033, SKIN));
  const g = merge(parts);
  if (mirror) {
    g.scale(-1, 1, 1);
    // lật gương đảo chiều tam giác, đổi lại
    for (const k of ['position', 'color']) {
      const a = g.getAttribute(k) as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i += 3) for (let j = 0; j < 3; j++) {
        const p = a.getComponent(i + 1, j); a.setComponent(i + 1, j, a.getComponent(i + 2, j)); a.setComponent(i + 2, j, p);
      }
    }
    g.computeVertexNormals();
  }
  return g;
}
export const WRIST = V(0.078, -0.052, 0.02);

/** Cẳng tay dọc +Y từ cổ tay (0) về khuỷu. */
export function armGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tube = (y0: number, y1: number, r0: number, r1: number, hex: number) => {
    const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 8, 1, false); g.translate(0, (y0 + y1) / 2, 0); parts.push(paint(g, hex));
  };
  tube(-0.012, 0.11, 0.033, 0.044, SKIN);
  tube(0.095, 0.125, 0.056, 0.059, CREAM); // gấu tay áo xắn
  tube(0.125, 0.15, 0.064, 0.064, CORAL);
  tube(0.15, 0.172, 0.059, 0.057, CREAM);
  for (let i = 0; i < 7; i++) tube(0.172 + i * 0.055, 0.172 + (i + 1) * 0.055, 0.054 + i * 0.004, 0.058 + i * 0.004, i % 2 ? CREAM : CORAL);
  return merge(parts);
}
