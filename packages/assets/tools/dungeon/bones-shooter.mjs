// Xạ Thủ xương: mũ trùm đỏ rượu chóp rủ, áo choàng ngắn rách, ống tên, nỏ thép lớn. Kèm bộ xương rút gọn cho các quái khoác giáp kín thân.
import * as THREE from 'three';
import { BONE, OLD, aged, cranium, knob, long, mandible } from './bones.mjs';
import { MATTER } from './polish.mjs';
import { capsule, lerp, limb, ss, surf, tint } from './sculpt.mjs';

export const O = [0, 0, 0], bone = { matter: MATTER.bone }, cloth = { matter: MATTER.cloth }, steel = { matter: MATTER.metal }, hide = { matter: MATTER.leather }, glow = { matter: MATTER.glow };
export const STEEL = 0xaebbd0, IRON = 0x6c7488, WOOD = 0x8a5634, LEATHER = 0x6a4028, IVORY = 0xfff4dc;
/** núm vuông tám mặt: đinh, ngọc, gai nhỏ */
export const gem = (r) => new THREE.OctahedronGeometry(r, 0);
/** gai nhọn từ a tới b, gốc r */
export const spike = (a, b, r, k = 5, n = 1) => limb([a, b], (t) => r * (1 - t) + 0.001, { n, k });

/** Sọ gọn: đầu lâu có hốc mắt, mắt sáng, hàm răng. Cỡ đúng như bộ xương chung. shade(p) = độ tối thêm (bóng mũ) */
export function skull(add, { eye = 0x8dff5a, nu = 18, nv = 12, shade = () => 1, angry = 0 } = {}) {
  const skin = aged(1.35, 1.75);
  add('head', surf(nu, nv, (u, v) => { const s = u * 2 - 1; return cranium(Math.PI * (0.46 * s + 0.54 * s ** 3), Math.PI * (0.5 - v)).slice(0, 3); }, { wrap: true }), (p) => {
    const az = Math.atan2(p[0], p[2]), el = Math.atan2(p[1] - 1.78, Math.hypot(p[0], p[2])), dark = Math.min(1, cranium(az, el)[3] * 9), c = skin(p);
    return c.map((x, i) => x * (1 - dark * [0.82, 0.9, 0.9][i]) * shade(p));
  }, O, undefined, 1, bone);
  for (const s of [1, -1]) add('head', knob(0.076), eye, [s * 0.147, 1.735, 0.305], [0, 0, s * angry], [1.08, angry ? 0.7 : 0.95, 0.7], glow);
  for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.165, [x, , z] = cranium(a, -0.72, 0.012); add('head', capsule([[x, 1.48, z], [x * 1.03, 1.4, z * 1.02]], 0.038, { n: 2, k: 4, cap: 0.3 }), tint(IVORY, shade([x, 1.44, z])), O, undefined, 1, bone); }
  mandible(add, { shade, teeth: 0 });
}

/** Tay chân gọn: xương hai đầu khớp, bàn tay ba ngón, bàn chân hai ngón. k = độ to */
export function limbs(add, { k = 1, wraps = LEATHER, arms = true, legs = true } = {}) {
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r', at = (x, y = 1.107, z = 0) => [s * x, y, z], x = s * 0.171;
    if (arms) {
      add(`upperarm.${q}`, long(at(0.21), at(0.46), 0.064 * k, 4), BONE, O, undefined, 1, bone);
      add(`lowerarm.${q}`, long(at(0.46), at(0.74), 0.056 * k, 4), BONE, O, undefined, 1, bone);
      add(`hand.${q}`, knob(0.082 * k), BONE, at(0.8), undefined, [1, 0.8, 1.15], bone);
      for (let i = 0; i < 3; i++) { const z = (0.062 - i * 0.062) * k; add(`hand.${q}`, capsule([at(0.83, 1.135, z), at(0.94, 1.11, z), at(0.93, 0.995, z), at(0.87, 0.985, z)], 0.036 * k, { n: 3, k: 3 }), i === 1 ? 0xe2d2ae : BONE, O, undefined, 1, bone); }
      if (wraps !== null) add(`lowerarm.${q}`, limb([at(0.55), at(0.72)], (t) => (0.082 + 0.008 * Math.sin(t * 19)) * k, { n: 2, k: 7 }), wraps, O, undefined, 1, hide);
    }
    if (legs) {
      add(`upperleg.${q}`, long([x, 0.5, 0], [x, 0.29, 0.01], 0.074 * k, 3), BONE, O, undefined, 1, bone);
      add(`lowerleg.${q}`, long([x, 0.29, 0.005], [x, 0.09, -0.015], 0.064 * k, 3), OLD, O, undefined, 1, bone);
      for (const e of [-0.052, 0.052]) add(`foot.${q}`, capsule([[x + e * 0.4, 0.08, -0.07], [x + e, 0.085, 0.1], [x + e * 1.5, 0.035, 0.23]], 0.048 * k, { n: 3, k: 4 }), BONE, O, undefined, 1, { ...bone, bind: { joint: `toes.${q}`, mix: (p) => ss(0.07, 0.15, p.z) } });
    }
  }
}

/** Vải rách một tấm hai mặt: từ y0 xuống y1, rộng w0→w1, lượn z0→z1, gấu lởm chởm */
export function rag(add, joint, col, lo, { x = 0, w0, w1, y0, y1, z0, z1, nu = 8, nv = 4, jag = 0.08, bow = 0.08, bind }) {
  add(joint, surf(nu, nv, (u, v) => {
    const s = u * 2 - 1, cut = v > 0.99 ? jag * [0, 1.3, 0.25, 1.7, 0.5][Math.round(u * nu) % 5] : 0;
    return [x + s * lerp(w0, w1, v), lerp(y0, y1, v) + cut, lerp(z0, z1, v) + 0.035 * Math.sin(u * 17) * v + (z0 > 0 ? -1 : 1) * bow * s * s];
  }), (p) => tint(col, lerp(0.62, 1.12, ss(y1, y0, p[1]))), O, undefined, 1, { ...cloth, two: lo, bind });
}

export default function shooter(add, hand) {
  const RED = 0xa42a4a, RED_LO = 0x3a0c1c, TRIM = 0xd46a50;
  // mặt nằm sâu trong bóng mũ: trán tối, cằm còn sáng
  skull(add, { eye: 0x8dff5a, nv: 11, angry: 0.28, shade: (p) => 1 - 0.55 * ss(1.72, 2.0, p[1]) - 0.3 * ss(0.25, 0, p[2]) });
  // ── mũ trùm: vòng quanh trục nhìn thẳng, mép trước hở mặt ──
  const hood = (u, v, k = 0) => {
    const f = u * Math.PI * 2, th = lerp(0.82, Math.PI - 0.02, v ** 0.9), fold = 1 + 0.1 * Math.sin(f * 7 + v * 2.5) * ss(0.05, 0.4, v) * (1 - ss(0.5, 0.95, v)), r = (0.575 + k) * fold;
    const x = Math.cos(f) * Math.sin(th) * r * 1.02, y = 1.78 + Math.sin(f) * Math.sin(th) * r * (Math.sin(f) > 0 ? 1.04 : 0.86), z = Math.cos(th) * r * (th < 1.57 ? 1.0 : 0.95);
    // đỉnh mũ nhọn ra sau
    const peak = Math.max(0, Math.sin(f)) ** 3 * Math.sin(Math.PI * ss(0.15, 1, v));
    return [x, Math.max(1.27, y + 0.12 * peak), z + 0.06 * Math.sin(f) - 0.08 * peak];
  };
  add('head', surf(21, 7, hood, { wrap: true, crease: 60 }), (p) => tint(RED, lerp(0.7, 1.2, ss(1.35, 2.3, p[1]))), O, undefined, 1, { ...cloth, two: RED_LO });
  add('head', limb(Array.from({ length: 17 }, (_, i) => hood(i / 16, 0, 0.012)), 0.032, { n: 24, k: 4 }), TRIM, O, undefined, 1, cloth);
  add('head', limb([[0, 2.24, -0.28], [0, 2.26, -0.56], [0.03, 2.02, -0.74], [0.05, 1.72, -0.76]], (t) => 0.2 * (1 - t) ** 0.8 + 0.004, { n: 6, k: 6, flat: [1, 0.75] }), (p) => tint(RED, lerp(0.75, 1.15, ss(1.7, 2.25, p[1]))), O, undefined, 1, cloth);
  // cổ áo và áo choàng ngắn
  add('chest', surf(16, 2, (u, v) => { const a = u * Math.PI * 2, r = lerp(0.18, 0.36, v), cut = v === 1 ? 0.05 * (Math.round(u * 16) % 2) : 0; return [Math.sin(a) * r * 1.12, lerp(1.27, 1.04, v) - cut, Math.cos(a) * r * 0.82]; }, { wrap: true }), (p) => tint(RED, lerp(0.8, 1.15, ss(1.05, 1.3, p[1]))), O, undefined, 1, { ...cloth, two: RED_LO });
  rag(add, 'chest', RED, RED_LO, { w0: 0.28, w1: 0.43, y0: 1.18, y1: 0.46, z0: -0.25, z1: -0.46 });
  // ngực: áo da, đai chéo đeo ống tên
  add('chest', surf(12, 4, (u, v) => { const a = u * Math.PI * 2, y = lerp(1.12, 0.55, v), r = [0.2, 0.26, 0.23, 0.18, 0.22][Math.round(v * 4)]; return [Math.sin(a) * r, y, Math.cos(a) * r * 0.75]; }, { wrap: true }), 0x33202c, O, undefined, 1, hide);
  // yếm da và khoá ghim cổ áo cho ngực có chỗ sáng tối
  add('chest', gem(0.075), 0xd9a441, [0, 1.09, 0.3], undefined, [1, 1, 0.6], steel);
  add('chest', limb([[-0.22, 1.13, 0.13], [-0.05, 0.96, 0.22], [0.18, 0.7, 0.19]], 0.04, { n: 4, k: 4, flat: [1, 0.5] }), 0xb07a40, O, undefined, 1, hide);
  add('hips', surf(12, 1, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.235, lerp(0.64, 0.54, v), Math.cos(a) * 0.18]; }, { wrap: true }), LEATHER, O, undefined, 1, hide);
  add('hips', gem(0.06), 0xd9a441, [0, 0.59, 0.19], undefined, [1, 1, 0.6], steel);
  rag(add, 'hips', RED, RED_LO, { w0: 0.13, w1: 0.16, y0: 0.56, y1: 0.24, z0: 0.19, z1: 0.24, nu: 4, nv: 2, bow: 0.02 });
  // ống tên chéo sau lưng, nhô qua vai phải
  const qa = [0.16, 0.6, -0.5], qb = [-0.46, 1.25, -0.64];
  add('chest', capsule([qa, qb], 0.105, { n: 5, k: 7, cap: 0.08 }), LEATHER, O, undefined, 1, hide);
  for (const t of [0.12, 0.86]) add('chest', limb([0, 1].map((i) => qa.map((c, j) => lerp(c, qb[j], t + i * 0.07))), 0.118, { n: 1, k: 7 }), 0xd9a441, O, undefined, 1, steel);
  for (const [dx, dz, h] of [[-0.06, 0.02, 0.2], [0.04, -0.04, 0.25], [0.02, 0.05, 0.15]]) {
    const b = [qb[0] + dx, qb[1], qb[2] + dz], t = [b[0] - 0.69 * h * 1.3, b[1] + 0.72 * h * 1.3, b[2]];
    add('chest', limb([b, t], 0.022, { n: 1, k: 3 }), IVORY, O, undefined, 1, hide);
    add('chest', capsule([[lerp(b[0], t[0], 0.5), lerp(b[1], t[1], 0.5), b[2]], t], 0.07, { n: 2, k: 4, flat: [1, 0.35] }), 0x8dff5a, O, undefined, 1, cloth);
  }
  limbs(add);
  // ── nỏ: +Z chĩa tới, +Y lên, cánh nỏ theo X ──
  const h = hand('r'), w = { m: h.m }, put = (geo, c, o, p = O, rot, s = 1) => add(h.j, geo, c, p, rot, s, { ...w, ...o });
  put(capsule([[0, 0.07, -0.28], [0, 0.085, 0.4], [0, 0.085, 1.04]], (t) => 0.085 - 0.025 * t, { n: 5, k: 6, flat: [1, 0.85], cap: 0.08 }), WOOD, hide);
  put(capsule([[0, 0.07, 0.04], [0, -0.17, -0.06]], 0.05, { n: 2, k: 5 }), LEATHER, hide);
  for (const s of [1, -1]) {
    const arm = [[0, 0.12, 0.98], [s * 0.24, 0.13, 0.96], [s * 0.44, 0.14, 0.84], [s * 0.57, 0.15, 0.64]];
    put(limb(arm, (t) => 0.072 - 0.035 * t, { n: 7, k: 6, flat: [1, 0.65] }), STEEL, steel);
    put(gem(0.06), 0xd9a441, steel, arm[3]);
    put(limb([arm[3], [0, 0.15, 0.36]], 0.012, { n: 1, k: 3 }), IVORY, cloth);
  }
  for (const z of [0.4, 0.98]) put(capsule([[0, 0.085, z - 0.07], [0, 0.085, z + 0.07]], 0.095, { n: 2, k: 6 }), IRON, steel);
  put(limb([[0, 0.185, 0.36], [0, 0.185, 1.18]], 0.024, { n: 1, k: 4 }), IVORY, bone);
  put(limb([[0, 0.185, 1.12], [0, 0.185, 1.2], [0, 0.185, 1.38]], (t) => [0.03, 0.09, 0.001][Math.round(t * 2)], { n: 2, k: 4, crease: 30, flat: [1, 1] }), 0xdfe8f4, steel);
  for (const r of [0, 1]) put(capsule([[0, 0.19, 0.38], [0, 0.19, 0.56]], 0.065, { n: 3, k: 4, flat: r ? [1, 0.18] : [0.18, 1] }), 0x8dff5a, cloth);
}
