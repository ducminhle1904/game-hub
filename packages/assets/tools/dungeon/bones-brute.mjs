// Đại Xương: thân to, giáp vai gai, xích quấn ngực, lõi đỏ rực, mũ trụ sứt một sừng, rìu hai lưỡi khổng lồ.
import * as THREE from 'three';
import { O, IRON, IVORY, LEATHER, STEEL, bone, cloth, gem, glow, hide, limbs, rag, skull, spike, steel } from './bones-shooter.mjs';
import { capsule, lerp, limb, ss, surf, tint } from './sculpt.mjs';

const RED = 0x9c2a2c, RED_LO = 0x3a0c10, PLATE = 0x7a7282, RUST = 0x9a6a4a, CHAIN = 0x8f96a6, CORE = 0xff4a2a, HORN = 0xf0dba0;

/** lưỡi rìu trăng khuyết phía s (±X), tâm cán tại y; mép mỏng và sáng */
export function blade(add, j, w, s, y, R, { body, edge, dy = 1 }) {
  const at = (u, v, z) => {
    // u: từ mũi dưới lên mũi trên; v: từ cán ra mép
    const a = lerp(-1.2, 1.2, u), ex = R * (0.28 + 0.62 * Math.cos(a * 0.8) ** 0.9), ey = R * 0.82 * Math.sin(a) * dy, ix = 0.05, iy = R * 0.2 * (u * 2 - 1);
    return [s * lerp(ix, ex, v), y + lerp(iy, ey, v), z * lerp(0.07, 0.006, v ** 0.6)];
  };
  for (const z of [1, -1]) {
    const face = (v0, v1, c) => add(j, surf(8, 1, (u, v) => at(s * z > 0 ? u : 1 - u, lerp(v0, v1, v), z), { crease: 30 }), c, O, undefined, 1, { ...steel, ...w, two: c });
    face(0, 0.74, body); face(0.74, 1, edge);
  }
  // sống gờ chạy giữa lưỡi
  add(j, limb([at(0.5, 0, 0), at(0.5, 0.72, 0)], (t) => 0.085 - 0.06 * t, { n: 1, k: 4, crease: 20, flat: [1, 1] }), body, O, undefined, 1, { ...w, ...steel });
}

export default function brute(add, hand) {
  skull(add, { eye: CORE, nv: 11, angry: 0.4, shade: (p) => 1 - 0.4 * ss(1.78, 1.98, p[1]) });
  // ── mũ trụ thấp, một sừng lành, một sừng gãy ──
  add('head', surf(16, 4, (u, v) => { const a = (u * 2 - 1) * Math.PI, y0 = lerp(1.9, 1.62, ss(1.0, 2.0, Math.abs(a))), k = Math.sin((v * Math.PI) / 2); return [Math.sin(a) * 0.53 * Math.max(0.02, k) ** 0.75, y0 + (2.35 - y0) * Math.cos((v * Math.PI) / 2), Math.cos(a) * 0.53 * Math.max(0.02, k) ** 0.75]; }, { wrap: true, crease: 60 }), (p) => tint(PLATE, lerp(0.6, 1.0, ss(1.8, 2.3, p[1]))), O, undefined, 1, { ...steel, two: 0x2a2630 });
  add('head', limb(Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * Math.PI * 2 - Math.PI; return [Math.sin(a) * 0.54, lerp(1.9, 1.62, ss(1.0, 2.0, Math.abs(a))), Math.cos(a) * 0.54]; }), 0.055, { n: 20, k: 4 }), RUST, O, undefined, 1, steel);
  add('head', limb([-1.2, -0.6, 0, 0.6, 1.2].map((a) => [0, 1.84 + 0.53 * Math.cos(a), 0.53 * Math.sin(a)]), 0.06, { n: 8, k: 4 }), IRON, O, undefined, 1, steel);
  for (const a of [-0.75, -0.25, 0.25, 0.75]) add('head', spike([0, 1.84 + 0.55 * Math.cos(a), 0.55 * Math.sin(a)], [0, 1.84 + 0.72 * Math.cos(a), 0.72 * Math.sin(a)], 0.055, 4), STEEL, O, undefined, 1, steel);
  add('head', capsule([[0, 1.97, 0.53], [0, 1.74, 0.54]], 0.05, { n: 2, k: 4 }), RUST, O, undefined, 1, steel);
  add('head', limb([[0.4, 2.05, 0], [0.68, 2.1, 0.02], [0.84, 2.34, 0.05], [0.76, 2.62, 0.09]], (t) => 0.15 * (1 - t) ** 0.75 + 0.004, { n: 7, k: 7 }), (p) => tint(HORN, lerp(0.65, 1.1, ss(2.05, 2.5, p[1]))), O, undefined, 1, bone);
  add('head', limb([[-0.4, 2.05, 0], [-0.63, 2.1, 0.02], [-0.72, 2.22, 0.03]], 0.13, { n: 3, k: 7, crease: 45 }), tint(HORN, 0.75), O, undefined, 1, bone);
  for (const [x, y] of [[-0.69, 2.25], [-0.76, 2.2]]) add('head', spike([x, y - 0.06, 0.03], [x - 0.05, y + 0.08, 0.04], 0.06, 3), HORN, O, undefined, 1, bone);
  for (const s of [1, -1]) add('head', limb([[s * 0.43, 2.055, 0], [s * 0.57, 2.075, 0.01]], 0.17, { n: 1, k: 8, crease: 40 }), RUST, O, undefined, 1, steel);
  // ── thân to: giáp tròn, lõi đỏ giữa ngực ──
  const R = [0.24, 0.47, 0.44, 0.3], torso = (u, v) => { const a = (u * 2 - 1) * Math.PI, r = R[Math.round(v * 3)]; return [Math.sin(a) * r, lerp(1.27, 0.64, v), Math.cos(a) * r * 0.68]; };
  add('chest', surf(14, 3, torso, { wrap: true, crease: 55 }), (p) => tint(PLATE, lerp(0.55, 1.05, ss(0.7, 1.2, p[1]))), O, undefined, 1, steel);
  add('chest', limb(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.sin(a) * 0.17, 0.95 + Math.cos(a) * 0.17, 0.33 - 0.03 * Math.sin(a) ** 2]; }), 0.05, { n: 14, k: 5 }), RUST, O, undefined, 1, steel);
  add('chest', knob(0.135), CORE, [0, 0.95, 0.31], undefined, [1, 1, 0.6], glow);
  // xích chéo hai vòng
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) {
    const t = i / 8, x = s * lerp(-0.34, 0.36, t), y = lerp(1.18, 0.72, t);
    if (Math.hypot(x, y - 0.95) < 0.2) continue;
    const z = 0.68 * Math.sqrt(Math.max(0.01, (y > 1.06 ? lerp(0.47, 0.24, (y - 1.06) / 0.21) : 0.45) ** 2 - x * x)) + 0.035;
    const g = new THREE.TorusGeometry(0.06, 0.022, 4, 6); g.userData.crease = 180;
    add('chest', g, CHAIN, [x, y, z], [i % 2 ? 1.1 : 0, 0, -s * 0.9], [1.25, 0.85, 1], steel);
  }
  // giáp vai gai
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r', dome = (u, v) => { const a = lerp(-0.4, Math.PI + 0.4, u), x = lerp(0.2, 0.58, v), r = 0.29 * Math.sqrt(1 - ((1 - v) * 0.85) ** 2); return [s * x, 1.1 + Math.sin(a) * r, Math.cos(a) * r * s]; };
    add(`upperarm.${q}`, surf(8, 3, dome, { crease: 50 }), RUST, O, undefined, 1, { ...steel, two: 0x3a2822 });
    add(`upperarm.${q}`, limb(Array.from({ length: 9 }, (_, i) => dome(i / 8, 1)), 0.045, { n: 8, k: 4 }), IRON, O, undefined, 1, steel);
    for (const [x, a, l] of [[0.34, 1.57, 0.3], [0.48, 0.8, 0.24], [0.48, 2.34, 0.24]]) add(`upperarm.${q}`, spike([s * x, 1.1 + Math.sin(a) * 0.24, Math.cos(a) * 0.24], [s * (x + 0.1), 1.1 + Math.sin(a) * (0.24 + l), Math.cos(a) * (0.24 + l)], 0.085), IVORY, O, undefined, 1, bone);
  }
  add('hips', surf(12, 1, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.35, lerp(0.7, 0.53, v), Math.cos(a) * 0.25]; }, { wrap: true }), LEATHER, O, undefined, 1, hide);
  add('hips', knob(0.1), IVORY, [0, 0.62, 0.26], undefined, [1, 0.95, 0.6], bone);
  for (const s of [1, -1]) add('hips', gem(0.028), 0x1a0808, [s * 0.04, 0.635, 0.325], undefined, 1, cloth);
  rag(add, 'hips', RED, RED_LO, { w0: 0.15, w1: 0.2, y0: 0.56, y1: 0.18, z0: 0.25, z1: 0.31, nu: 4, nv: 2, bow: 0.02 });
  rag(add, 'hips', RED, RED_LO, { w0: 0.32, w1: 0.42, y0: 0.58, y1: 0.18, z0: -0.24, z1: -0.34, nu: 8, nv: 2 });
  limbs(add, { k: 1.4 });
  // ── rìu hai lưỡi ──
  const h = hand('r'), p = new THREE.Vector3().setFromMatrixPosition(h.m), w = { m: new THREE.Matrix4().makeTranslation(p.x, p.y, p.z) }, j = h.j;
  add(j, limb([[0, -0.38, 0], [0, 1.28, 0]], (t, a) => 0.062 * (1 + 0.1 * Math.sin(a * 2 + t * 30)), { n: 8, k: 6 }), 0x6a4430, O, undefined, 1, { ...w, ...hide });
  for (const y of [-0.34, 0.2, 0.72]) add(j, limb([[0, y - 0.04, 0], [0, y + 0.04, 0]], 0.085, { n: 1, k: 7, crease: 40 }), RUST, O, undefined, 1, { ...w, ...steel });
  for (const s of [1, -1]) blade(add, j, w, s, 0.98, 0.72, { body: 0x6c6878, edge: 0xe8eef8 });
  add(j, limb([[0, 0.8, 0], [0, 1.18, 0]], 0.11, { n: 1, k: 8, crease: 40 }), RUST, O, undefined, 1, { ...w, ...steel });
  for (const z of [1, -1]) add(j, gem(0.07), CORE, [0, 0.98, z * 0.11], undefined, [1, 1, 0.6], { ...w, ...glow });
  add(j, spike([0, 1.18, 0], [0, 1.6, 0], 0.09, 4), 0xe8eef8, O, undefined, 1, { ...w, ...steel });
}
function knob(r) { const g = new THREE.IcosahedronGeometry(r, 1); g.userData.crease = 180; return g; }
//X (r) => { const g = new THREE.IcosahedronGeometry(r, 1); g.userData.crease = 180; return g; };
