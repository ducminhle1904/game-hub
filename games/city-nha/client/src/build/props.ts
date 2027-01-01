// Người thước tỷ lệ: chỉ để đo cỡ nhà bằng mắt. Bộ người thật là việc của `art`.
import { rng } from '@hub/core/math.ts';
import { Mesh, lin, mul, type V3 } from './mesh.ts';
import { clump } from './street.ts';

/** sáu người 1,75 m tỷ lệ thật, dáng bước, màu áo khác nhau */
export function people(): Mesh[] {
  const S = [0xe3b48f, 0xa8714c, 0xf0c9a6, 0x6f4a35, 0xc98f66, 0xe8bc98], T = [0x3f6e9a, 0xc4513f, 0xe9e2d2, 0x55765a, 0x2f3440, 0xd9a441], B = [0x2f3a4c, 0x4a4038, 0x31445f, 0x6b6459, 0x3c3c44, 0x27303c], H = [0x3a2a20, 0x1e1a18, 0x8a5a34, 0x15110f, 0x5a3c28, 0xb08a58];
  return S.map((skin, i) => {
    const g = new Mesh(), s = lin(skin), t = lin(T[i]), b = lin(B[i]), h = lin(H[i]), step = 0.16 + (i % 3) * 0.05, limb = (a: V3, c: V3, r0: number, r1: number, col: V3) => { const n = 5, d: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = Math.hypot(...d), k = g.p.length / 3; for (let q = 0; q <= n; q++) { const w = (q / n) * Math.PI * 2, X = Math.cos(w), Z = Math.sin(w), Y = -(Z * d[2]) / l; for (const [p, r] of [[a, r0], [c, r1]] as const) g.vert([p[0] + X * r, p[1] + Y * r, p[2] + Z * r], [X, Y, Z], col, 0, 0, 0); } for (let q = 0; q < n; q++) { const e = k + q * 2; if (d[1] > 0) g.i.push(e, e + 1, e + 3, e, e + 3, e + 2); else g.i.push(e, e + 3, e + 1, e, e + 2, e + 3); } };
    for (const [x, z] of [[-0.09, step], [0.09, -step]]) { limb([x, 0.92, 0], [x, 0.48, z * 0.62 + 0.03], 0.085, 0.062, b); limb([x, 0.48, z * 0.62 + 0.03], [x, 0.06, z], 0.06, 0.045, b); g.box(x - 0.05, x + 0.05, 0, 0.09, z - 0.08, z + 0.18, lin(0x2a2624), 'xXYzZ'); }
    limb([0, 0.88, 0], [0, 1.18, 0.005], 0.145, 0.135, t); limb([0, 1.18, 0.005], [0, 1.44, 0], 0.14, 0.175, t); limb([0, 1.44, 0], [0, 1.5, 0], 0.175, 0.06, t); limb([0, 1.47, 0], [0, 1.58, 0.01], 0.05, 0.05, s); for (const [x, z] of [[-0.21, -step * 0.8], [0.21, step * 0.8]]) { limb([x, 1.42, 0], [x * 1.12, 1.14, z * 0.4], 0.05, 0.042, t); limb([x * 1.12, 1.14, z * 0.4], [x * 1.1, 0.88, z], 0.038, 0.03, i % 2 ? s : t); }
    const k = rng(3); clump(g, [0, 1.655, 0.01], [0.085, 0.115, 0.1], false, mul(s, 1.05), () => 0.53, [0, 1.655, 0]); clump(g, [0, 1.69, -0.018], [0.095, i % 2 ? 0.1 : 0.12, 0.1], false, h, () => 0.53, [0, 1.69, 0]); void k; return g;
  });
}
