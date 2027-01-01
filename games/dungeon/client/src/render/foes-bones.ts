// Đầu lâu nổ và đống xương của chương 1, cùng kiểu sọ với lính xương nặn mới (packages/assets/tools/dungeon/bones.mjs).
import * as THREE from 'three';
import { MATTER } from './actor-material.ts';
import { ball, blend, bone, bump, capsule, lathe, limb, mold, piece, rag, ss, surf, type V } from './mold.ts';

const IVORY = 0xf0e4c8, OLD = 0xb08c5c, TOOTH = 0xfff4dc, CRACK = 0x4a3424, WAX = 0xe8d5a8;

/** điểm trên sọ, gốc ở tâm sọ: az quanh trục Y (0 = mặt), el ngẩng, k nhô thêm; số thứ tư = độ sâu hốc */
export function cranium(az: number, el: number, k = 0): [number, number, number, number] {
  const d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], low = ss(0.05, -0.95, d[1]), f = ss(0, 0.5, d[2]);
  const G = (a: number, e: number, sa: number, se: number) => bump(az - a, sa) * bump(el - e, se), two = (a: number, e: number, sa: number, se: number) => G(a, e, sa, se) + G(-a, e, sa, se);
  const hole = 0.17 * two(0.37, -0.1, 0.19, 0.19) + 0.09 * G(0, -0.37, 0.075, 0.1);
  const h = k + 0.05 * two(0.4, 0.17, 0.3, 0.08) + 0.065 * two(0.72, -0.36, 0.2, 0.13) + 0.05 * G(0, -0.62, 0.3, 0.16) - 0.03 * two(1.25, -0.05, 0.3, 0.25) - hole * f;
  return [d[0] * (0.445 * (1 - 0.34 * low) + h), d[1] * (0.45 - 0.1 * low + h), d[2] * (0.455 * (1 - 0.16 * low) + h), hole];
}
const at3 = (az: number, el: number, k = 0): V => cranium(az, el, k).slice(0, 3) as V;

/** một cái sọ đủ hàm răng, tâm ở gốc; nu x nv = độ mịn */
function skull(nu: number, nv: number, eye: number | null): THREE.BufferGeometry[] {
  const out = [
    piece(surf(nu, nv, (u, v) => { const s = u * 2 - 1; return at3(Math.PI * (0.46 * s + 0.54 * s ** 3), Math.PI * (0.5 - v)); }, { wrap: true }), (p) => {
      const az = Math.atan2(p.x, p.z), el = Math.atan2(p.y, Math.hypot(p.x, p.z)), dark = ss(0.035, 0.1, cranium(az, el)[3]);
      return blend(OLD, IVORY, ss(-0.4, 0.1, p.y)).multiplyScalar(1 - dark * 0.85);
    }, MATTER.bone),
    // hàm dưới hình móng ngựa
    piece(limb([[-0.27, -0.2, 0.02], [-0.25, -0.36, 0.1], [-0.17, -0.42, 0.28], [0, -0.44, 0.35], [0.17, -0.42, 0.28], [0.25, -0.36, 0.1], [0.27, -0.2, 0.02]], 0.055, { n: 8, k: 4 }), blend(OLD, IVORY, 0.55), MATTER.bone),
    // vết nứt
    piece(limb([at3(0.5, 1.2, 0.003), at3(0.64, 0.95, 0.003), at3(0.42, 0.76, 0.003), at3(0.58, 0.54, 0.003)], (t) => 0.013 * (1 - t * 0.6), { n: 5, k: 3 }), CRACK, 0),
  ];
  // lòng hốc mắt, lỗ mũi tối cho rõ nét; khối hàm trên nối sọ với hàm dưới
  for (const s of [1, -1]) { const [x, y, z] = cranium(s * 0.37, -0.1, 0.115); out.push(piece(ball(0.115, 0), CRACK, 0, { at: [x, y, z - 0.012], rot: [0.1, s * 0.37, 0], size: [1, 0.95, 0.4] })); }
  out.push(
    piece(ball(0.045, 0), CRACK, 0, { at: at3(0, -0.38, 0.07), size: [0.8, 1.3, 0.5] }),
    piece(ball(0.2, 0), blend(OLD, IVORY, 0.7), MATTER.bone, { at: [0, -0.27, 0.14], size: [1.25, 0.72, 1.15] }),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) * 0.17, [x, , z] = cranium(a, -0.72, 0.012);
    out.push(piece(capsule([[x, -0.3, z], [x * 1.02, -0.385, z * 1.02]], 0.034, { n: 2, k: 4, cap: 0.3 }), i === 4 ? OLD : TOOTH, MATTER.bone));
  }
  if (eye !== null) for (const s of [1, -1]) out.push(piece(ball(0.07, 0), eye, 1, { at: at3(s * 0.37, -0.1, 0.13), size: [1, 0.92, 0.7] }));
  return out;
}
/** đặt cả cụm sọ vào chỗ: xoay (x, y, z) rồi dời */
function put(list: THREE.BufferGeometry[], at: V, rot: V, size: number): THREE.BufferGeometry[] {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(size, size, size));
  for (const g of list) g.applyMatrix4(m);
  return list;
}

let head: THREE.BufferGeometry | null = null, heap: THREE.BufferGeometry | null = null;
/** Đầu lâu nổ: sọ cao gần 1 m đội ngọn nến chảy; đỉnh nến ở y ≈ 1,05 cho khớp ngọn lửa */
export const skullBody = (): THREE.BufferGeometry => (head ??= mold([
  ...put(skull(16, 10, 0xff6a3a), [0, 0.47, 0], [-0.32, 0, 0], 1),
  // vũng sáp trên đỉnh
  piece(ball(0.17, 1), WAX, MATTER.skin, { at: [0, 0.9, -0.02], size: [1.15, 0.32, 1.15] }),
  piece(lathe([[0.17, 0.87], [0.13, 0.93], [0.085, 0.94], [0.08, 1.05], [0.05, 1.07], [0, 1.065]], 9), (p) => blend(0xc9a86a, WAX, ss(0.9, 1.04, p.y)), MATTER.skin),
  // sáp chảy tràn xuống trán và hai bên
  ...[[0.25, 0.9], [1.9, 0.72], [-1.5, 0.8]].map(([az, el]) => {
    const p = (e: number): V => { const q = at3(az, e + (az > -1 && az < 1 ? -0.32 : 0), 0); return [q[0], q[1] * 0.98 + 0.47, q[2]]; };
    return piece(limb([[0, 0.93, 0], p(1.22), p((1.22 + el) / 2), p(el)], (t) => 0.06 - 0.03 * t + 0.022 * bump(t - 0.9, 0.09), { n: 4, k: 3, flat: [1, 1] }), WAX, MATTER.skin);
  }),
  piece(limb([[0, 1.06, 0], [0.015, 1.12, 0]], 0.014, { n: 1, k: 4 }), 0x2a1a12, 0),
]));

/** Đống xương: lồng ngực đổ, hai cái sọ, xương dài chĩa ra */
export const pileBody = (): THREE.BufferGeometry => (heap ??= mold([
  ...put(skull(15, 10, null), [0.3, 0.9, -0.12], [-0.42, 0.45, -0.14], 1.06),
  ...put(skull(12, 8, null), [-0.5, 0.33, 0.46], [-0.35, -0.55, 0.3], 0.82),
  // lồng ngực nằm nghiêng: xương sống và bốn đôi sườn
  ...[0, 1, 2, 3].flatMap((i) => [
    piece(ball(0.09, 0), OLD, MATTER.bone, { at: [0, 0.22 + i * 0.1, -0.3 + i * 0.03], size: [1.1, 0.8, 1] }),
    ...[-1, 1].map((s) => { const w = 0.5 - i * 0.04, y = 0.16 + i * 0.13; return piece(limb([[0, y + 0.06, -0.3], [s * w, y + 0.04, -0.14], [s * w * 0.88, y - 0.04, 0.22], [s * 0.1, y - 0.08, 0.34]], (t) => 0.042 * (1 - 0.35 * t), { n: 5, k: 4 }), blend(OLD, IVORY, 0.4 + i * 0.2), MATTER.bone); }),
  ]),
  ...([[[-1.05, 0.08, -0.5], [-0.2, 0.3, 0.05]], [[1.02, 0.08, 0.5], [0.15, 0.32, 0]], [[-0.85, 0.07, 0.15], [-0.15, 0.1, -0.85]], [[0.85, 0.07, -0.7], [0.4, 0.3, 0.1]],
    [[-0.2, 0.07, 1.05], [0.55, 0.14, 0.7]], [[0.4, 0.08, -1.0], [-0.35, 0.22, -0.6]], [[0.95, 0.08, 0.05], [0.5, 0.08, 0.95]]] as [V, V][]).map(([a, b], i) => piece(bone(a, b, 0.07), i % 2 ? IVORY : blend(OLD, IVORY, 0.65), MATTER.bone)),
  piece(ball(0.62, 0), 0x4a3a30, 0, { at: [0, 0.02, 0], size: [1.2, 0.3, 1.15] }),
], { foot: 0.6 }));

let cape: THREE.BufferGeometry | null = null;
/** Quái giả dạng: mảnh áo choàng rách vắt sau lưng, ôm vai, rủ thành nếp (theo xương ngực) */
export function dressMimic(chest: THREE.Object3D): void {
  cape ??= mold([piece(rag(1, 0.24, -0.72, (x, v) => -0.33 - 0.2 * v + (0.2 - 0.08 * v) * x * x + 0.13 * Math.sqrt(v) * Math.sin(x * 10.5), 0.24, 18, 6), 0x2a1226, MATTER.cloth, { size: [0.44, 1, 1], two: (p) => blend(0x35142c, 0x8a3a68, ss(-0.75, 0.2, p.y)).multiplyScalar(1 + 0.5 * Math.sin((p.x / 0.44) * 10.5 + 0.8)) })], { belly: 0, foot: 0.9 });
  const m = new THREE.Mesh(cape);
  m.name = 'dress'; m.userData.skin = true; m.castShadow = false; chest.add(m);
}
