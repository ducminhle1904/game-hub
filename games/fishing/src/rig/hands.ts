// Bàn tay nắm (trục vật cầm = +Y, gốc ở tâm) và cẳng tay áo xắn.
import * as THREE from 'three';
import { blob, type Seg } from './blob.ts';
import { merge, paint } from './geo.ts';

const SKIN = 0xf0b48a, NAIL = 0xffd2b8, CORAL = 0xe8614f, CREAM = 0xf6e7c6;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** một ngón qua các khớp, thon dần từ r tới r1 */
function chain(pts: THREE.Vector3[], r: number, r1: number): Seg[] {
  const n = pts.length - 1, at = (i: number) => r + ((r1 - r) * i) / n;
  return pts.slice(1).map((b, i) => ({ a: pts[i], b, ra: at(i), rb: at(i + 1) }));
}
/** móng tay: miếng bầu dục dẹt, `out` = hướng mặt móng, `along` = hướng đầu ngón */
function nail(at: THREE.Vector3, out: THREE.Vector3, along: THREE.Vector3, r: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 14, 10), y = along.clone().normalize(), z = out.clone().addScaledVector(y, -out.dot(y)).normalize();
  g.scale(r * 0.72, r, r * 0.28);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, 0).crossVectors(y, z), y, z).setPosition(at));
  return paint(g, NAIL);
}

/** Tay phải nắm cán cần: trục cán = +Y, gốc ở tâm. Lòng bàn tay ở +X, ngón cái ở phía +Z. */
export function gripHand(): THREE.BufferGeometry {
  const fingers: Seg[][] = [];
  for (let f = 0; f < 4; f++) {
    const y = -0.048 + f * 0.031, R = f === 0 ? 0.042 : 0.044;
    const pts = [15, 70, 125, 180, 232].map((d) => V(Math.cos((d * Math.PI) / 180) * R, y, -Math.sin((d * Math.PI) / 180) * R));
    fingers.push(chain(pts, f === 0 ? 0.0145 : 0.016, 0.0125));
  }
  const tip = V(-0.012, 0.062, 0.038), mid = V(0.022, 0.012, 0.052);
  fingers.push(chain([V(0.048, -0.028, 0.034), mid, tip], 0.021, 0.0145));
  const palm: Seg[] = [
    { a: V(0.05, 0.036, 0.0), b: V(0.056, -0.034, 0.012), ra: 0.025, rb: 0.031 },
    { a: V(0.05, -0.02, 0.022), b: WRIST_R, ra: 0.031, rb: 0.033 },
  ];
  return merge([blob(palm, fingers, SKIN), nail(V(-0.0105, 0.062, 0.0515), V(-0.1, 0.1, 1), V(-0.034, 0.05, -0.014), 0.0115)]);
}
export const WRIST_R = V(0.078, -0.052, 0.02);

/** Tay trái cầm núm quay: gốc = giữa núm, trục như trục cần (Y dọc cần, X sang phải, Z về phía mắt), núm nằm dọc X.
 *  Cổ tay tới từ dưới trái, ngón trỏ và giữa vòng sau núm, ngón cái đè phía trước, hai ngón còn lại khép hờ. */
export function crankHand(): THREE.BufferGeometry {
  const tip = V(-0.006, 0.006, 0.031), mid = V(-0.034, -0.012, 0.045);
  const fingers = [
    chain([V(-0.082, 0.022, -0.008), V(-0.05, 0.038, -0.03), V(-0.014, 0.027, -0.034), V(0.004, 0.01, -0.03)], 0.0165, 0.0125),
    chain([V(-0.092, -0.006, -0.016), V(-0.058, 0.006, -0.046), V(-0.022, -0.002, -0.045), V(-0.006, -0.013, -0.031)], 0.0165, 0.0125),
    chain([V(-0.097, -0.034, -0.016), V(-0.062, -0.027, -0.047), V(-0.034, -0.034, -0.036), V(-0.042, -0.038, -0.016)], 0.0155, 0.012),
    chain([V(-0.1, -0.06, -0.01), V(-0.07, -0.057, -0.034), V(-0.05, -0.061, -0.022), V(-0.058, -0.063, -0.006)], 0.014, 0.011),
    chain([V(-0.088, -0.05, 0.02), mid, tip], 0.021, 0.0135),
  ];
  const palm: Seg[] = [
    { a: V(-0.09, 0.008, -0.004), b: V(-0.112, -0.07, 0.006), ra: 0.024, rb: 0.03 },
    { a: V(-0.1, -0.05, -0.002), b: V(-0.112, -0.078, 0.008), ra: 0.026, rb: 0.031 },
    { a: V(-0.108, -0.066, 0.008), b: WRIST_L, ra: 0.031, rb: 0.032 },
  ];
  return merge([blob(palm, fingers, SKIN), nail(V(-0.0085, 0.0085, 0.0435), V(0, 0.25, 1), tip.clone().sub(mid), 0.0115)]);
}
export const WRIST_L = V(-0.128, -0.112, 0.014);

/** Cẳng tay dọc +Y từ cổ tay (0) về khuỷu. */
export function armGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tube = (y0: number, y1: number, r0: number, r1: number, hex: number) => {
    const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 16, 1, false); g.translate(0, (y0 + y1) / 2, 0); parts.push(paint(g, hex));
  };
  tube(-0.03, 0.03, 0.026, 0.038, SKIN); tube(0.03, 0.11, 0.038, 0.044, SKIN); // đầu nhỏ chui trong cổ tay để không lộ mối nối
  tube(0.095, 0.125, 0.056, 0.059, CREAM); // gấu tay áo xắn
  tube(0.125, 0.15, 0.064, 0.064, CORAL);
  tube(0.15, 0.172, 0.059, 0.057, CREAM);
  for (let i = 0; i < 7; i++) tube(0.172 + i * 0.055, 0.172 + (i + 1) * 0.055, 0.054 + i * 0.004, 0.058 + i * 0.004, i % 2 ? CREAM : CORAL);
  return merge(parts);
}
