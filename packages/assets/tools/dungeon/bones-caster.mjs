// Pháp Sư xương: mũ phù thuỷ vành mềm chóp gập, áo dài rách gấu cổ cao, sách phép ở hông, trượng đầu lâu sừng ngọc tím.
import * as THREE from 'three';
import { BONE, knob } from './bones.mjs';
import { O, IVORY, LEATHER, bone, cloth, gem, glow, hide, limbs, skull, spike, steel } from './bones-shooter.mjs';
import { capsule, lerp, limb, ss, surf, tint } from './sculpt.mjs';

const PU = 0x8a4cd0, PU_LO = 0x241040, ROBE = 0x66349c, TRIM = 0xd9a441, HAT = 0x7a3cc4;

export default function caster(add, hand) {
  skull(add, { eye: 0xd46bff, nv: 11, shade: (p) => 1 - 0.35 * ss(1.82, 2.05, p[1]) });
  // ── mũ: vành rộng gợn sóng, trước hếch lên để lộ mắt ──
  const brim = (u, v) => {
    const a = u * Math.PI * 2, r = lerp(0.43, 0.82, v), wave = Math.sin(a * 3 + 0.8) * 0.06 * v;
    return [Math.sin(a) * r, 2.02 + 0.1 * Math.cos(a) * v - 0.1 * v * v + wave, Math.cos(a) * r * 0.97 - 0.04];
  };
  add('head', surf(22, 3, brim, { wrap: true }), (p) => tint(HAT, lerp(1.1, 0.8, ss(0.45, 0.8, Math.hypot(p[0], p[2])))), O, undefined, 1, { ...cloth, two: PU_LO });
  add('head', limb(Array.from({ length: 25 }, (_, i) => brim(i / 24, 1)), 0.026, { n: 28, k: 4 }), 0x9a5ae0, O, undefined, 1, cloth);
  // chóp cao gập ra sau
  add('head', limb([[0, 1.98, -0.04], [0, 2.28, -0.05], [0.02, 2.55, -0.12], [0.1, 2.68, -0.32], [0.2, 2.56, -0.54]], (t, a) => (0.45 * (1 - t) ** 1.15 + 0.012) * (1 + 0.09 * Math.sin(a * 5 + t * 8) * (1 - t) * ss(0.1, 0.4, t)), { n: 10, k: 10, crease: 55 }), (p) => tint(HAT, lerp(0.7, 1.15, ss(2.0, 2.6, p[1]))), O, undefined, 1, cloth);
  add('head', limb(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.sin(a) * 0.425, 2.08, Math.cos(a) * 0.425 - 0.045]; }), 0.055, { n: 18, k: 4, flat: [1, 1] }), 0x2a1838, O, undefined, 1, hide);
  add('head', limb([[-0.09, 2.15, 0.39], [0.09, 2.15, 0.39], [0.09, 2.01, 0.41], [-0.09, 2.01, 0.41], [-0.09, 2.15, 0.39]], 0.024, { n: 8, k: 4 }), TRIM, O, undefined, 1, steel);
  add('head', gem(0.055), 0xd46bff, [0, 2.08, 0.41], undefined, [1, 1, 0.6], glow);
  // ── áo dài: xoè, rách gấu, viền vàng giữa ──
  const robe = (u, v) => {
    const a = (u * 2 - 1) * Math.PI, y = lerp(1.2, 0.12, v), r = [0.2, 0.31, 0.27, 0.32, 0.4, 0.47][Math.round(v * 5)] * (1 + (v > 0.5 ? 0.08 * Math.cos(a * 9) * v : 0));
    const cut = v > 0.99 ? [0, 0.14, 0.04, 0.18][Math.round(u * 20) % 4] : 0;
    return [Math.sin(a) * r, y + cut, Math.cos(a) * r * 0.84];
  };
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r', bind = { joint: `upperleg.${q}`, mix: (v) => 0.6 * ss(0.62, 0.15, v.y) * Math.min(1, Math.abs(v.x) / 0.22 + 0.25) };
    add('hips', surf(10, 3, (u, v) => robe(0.5 + s * 0.25 + (u - 0.5) * 0.5, 0.4 + 0.6 * v)), (p) => tint(ROBE, lerp(0.6, 1.15, ss(0.15, 0.75, p[1]))), O, undefined, 1, { ...cloth, two: PU_LO, bind });
  }
  add('chest', surf(20, 2, (u, v) => robe(u, 0.4 * v), { wrap: true }), (p) => tint(PU, lerp(0.75, 1.1, ss(0.75, 1.15, p[1]))), O, undefined, 1, cloth);
  add('chest', limb([[0, 1.14, 0.22], [0, 0.98, 0.27], [0, 0.72, 0.24]], 0.045, { n: 4, k: 4, flat: [1.4, 0.5] }), TRIM, O, undefined, 1, steel);
  add('hips', limb([[0, 0.68, 0.235], [0, 0.45, 0.3], [0, 0.22, 0.38]], 0.04, { n: 4, k: 4, flat: [1.5, 0.4] }), TRIM, O, undefined, 1, steel);
  add('hips', surf(14, 1, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.295, lerp(0.74, 0.62, v), Math.cos(a) * 0.255]; }, { wrap: true }), LEATHER, O, undefined, 1, hide);
  add('hips', gem(0.065), TRIM, [0, 0.68, 0.265], undefined, [1, 1, 0.5], steel);
  // cổ áo dựng sau gáy
  add('chest', surf(14, 2, (u, v) => { const a = lerp(0.75, Math.PI * 2 - 0.75, u), r = lerp(0.46, 0.24, v), y = lerp(1.46 - 0.1 * Math.cos(a) ** 2, 1.12, v) + (v === 0 ? 0.05 * (Math.round(u * 14) % 2) : 0); return [Math.sin(a) * r, y, Math.cos(a) * r * 0.86]; }), HAT, O, undefined, 1, { ...cloth, two: PU_LO });
  // tay áo loe
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r';
    add(`upperarm.${q}`, surf(10, 3, (u, v) => { const a = u * Math.PI * 2 * s, r = lerp(0.12, 0.17, v), x = lerp(0.14, 0.52, v) + (v === 1 ? 0.04 * (Math.round(u * 10) % 2) : 0); return [s * x, 1.107 + Math.sin(a) * r - (v === 1 && Math.sin(a) < 0 ? 0.08 : 0), Math.cos(a) * r]; }, { wrap: true }), (p) => tint(PU, lerp(1.1, 0.7, ss(0.15, 0.52, Math.abs(p[0])))), O, undefined, 1, { ...cloth, two: PU_LO, bind: { joint: `lowerarm.${q}`, mix: (p) => ss(0.42, 0.52, Math.abs(p.x)) } });
  }
  limbs(add, { wraps: 0x4a2a5a });
  // sách phép đeo hông trái
  const slab = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.userData.crease = 30; return g; };
  add('hips', slab(0.11, 0.26, 0.21), IVORY, [0.34, 0.5, 0.04], [0, 0.3, 0.12], 1, bone);
  for (const d of [-0.07, 0.07]) add('hips', slab(0.035, 0.29, 0.235), 0x2f6aa8, [0.34 + d * 0.955, 0.5 - d * 0.1, 0.04 - d * 0.29], [0, 0.3, 0.12], 1, hide);
  add('hips', gem(0.05), TRIM, [0.44, 0.49, 0.01], undefined, [0.5, 1, 1], steel);
  // ── trượng: đầu lâu sừng ôm ngọc tím ──
  const h = hand('r'), w = { m: h.m }, put = (geo, c, o, p = O, rot, s = 1) => add(h.j, geo, c, p, rot, s, { ...w, ...o });
  put(limb([[0, -0.85, 0], [0.01, -0.3, 0], [-0.01, 0.35, 0], [0, 0.86, 0]], (t, a) => 0.042 * (1 + 0.15 * Math.sin(a * 2 + t * 40)), { n: 10, k: 5 }), 0x6a4430, hide);
  for (const y of [-0.8, -0.16, 0.16, 0.74]) put(limb([[0, y - 0.035, 0], [0, y + 0.035, 0]], 0.063, { n: 1, k: 7, crease: 40 }), TRIM, steel);
  put(knob(0.15, 1), IVORY, bone, [0, 0.94, 0], undefined, [1, 0.95, 0.95]);
  put(knob(0.085), BONE, bone, [0, 0.83, 0.06], undefined, [1, 0.8, 0.9]);
  for (const s of [1, -1]) {
    put(knob(0.042), 0xd46bff, glow, [s * 0.062, 0.945, 0.128]);
    put(limb([[s * 0.1, 1.0, 0], [s * 0.27, 1.07, 0], [s * 0.28, 1.25, 0], [s * 0.15, 1.38, 0]], (t) => 0.06 * (1 - t) + 0.003, { n: 6, k: 5 }), 0xc9a878, bone);
  }
  put(new THREE.OctahedronGeometry(0.115, 0), 0xc060ff, glow, [0, 1.22, 0], [0, 0.6, 0], [0.9, 1.35, 0.9]);
}
