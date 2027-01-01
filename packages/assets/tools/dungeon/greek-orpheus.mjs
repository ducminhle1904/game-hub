// Orpheus: nhạc sĩ mơ mộng, tóc hạt dẻ lượn sóng, mũ Phrygia hồng cánh sen, áo dài hồng tay trắng phồng, choàng tím, đàn lia vàng.
import * as THREE from 'three';
import { arm, face, fist, foot, hoop, lerp, limb, skull, ss, surf, tint, trunk, capsule } from './sculpt.mjs';
import { GOLD, GOLD_HI, GOLD_LO, O, SKIN, TAU, band, belt, bodice, cap, cape, cloth, gloss, hair, hide, leaf, lock, metal, ring, sash, skirt, sleeve, stud, turned, LEAN, thin } from './garb.mjs';

const ROSE = 0xe8508e, ROSE_LO = 0x8a2458, HAT = 0xd81f78, HAT_LO = 0x70103e, NUT = 0x8a4a22, PU = 0x7a3aa8, PU_LO = 0x42205e, WHITE = 0xfff0d8;

export default function orpheus(put, hand) {
  const add = thin(put, LEAN);
  face(add, { skin: SKIN, iris: 0xe09a22, brow: 0x5a2e14, lash: 0x24100a, lid: 0.34, slant: -0.05, size: 1.08, thick: 0.7, smile: 0.72, lip: 0xb44e52, ears: false });
  for (const s of [1, -1]) for (const [x, y] of [[0.1, 0.0], [0.115, 0.035]]) add('head', limb([skull(s * (0.5 + x * 0.6), 0.1 + y, 0.026), skull(s * (0.57 + x * 0.6), 0.15 + y * 1.3, 0.035)], (t) => 0.01 * (1 - t * 0.8), { n: 4, k: 5 }), 0x24100a, O, undefined, 1, hair);
  cap(add, NUT, { edge: (a) => lerp(lerp(0.66, 0.2, ss(0.4, 0.95, a)), -0.62, ss(1.1, 2.0, a)), n: 20, part: 0.03, thick: 0.07, wave: 1.6 });
  // mái lượn hai bên
  for (const s of [1, -1]) {
    lock(add, [skull(s * 0.05, 0.86, 0.07, true), skull(s * 0.42, 0.62, 0.11, true), skull(s * 0.82, 0.52, 0.09, true), skull(s * 1.05, 0.22, 0.08, true), skull(s * 1.0, -0.05, 0.1, true)], 0.075, NUT, { n: 18, curl: 0.016, shine: 1.15 });
  }
  // tóc lượn sóng ngang vai: lọn dày quanh hai bên và gáy, đuôi cuộn ra
  const N = 12;
  add('head', surf(30, 8, (u, v) => { const a = lerp(1.25, TAU - 1.25, u), r = lerp(0.5, 0.53, v) + 0.02 * Math.cos(a * 11); return [Math.sin(a) * r, lerp(1.86, 1.34, v), Math.cos(a) * r * 0.9]; }), tint(NUT, 0.75), O, undefined, 1, { ...hair, two: tint(NUT, 0.5) });
  for (let i = 0; i < N; i++) {
    const a = lerp(1.12, TAU - 1.12, i / (N - 1)), side = Math.abs(Math.sin(a)), front = Math.cos(a) > 0.2;
    const at = (r, y, w) => [Math.sin(a + w) * r, y, Math.cos(a + w) * r * 0.94];
    const ph = i % 2 ? 1 : -1;
    lock(add, [skull(a, 0.22, 0.0, true), at(0.52, 1.66, 0.05 * ph), at(0.54, 1.48, -0.04 * ph), at(0.58, 1.31 + (i % 3) * 0.025, 0.04 * ph), at(front ? 0.54 : 0.66, 1.25 + (i % 3) * 0.04, -0.04 * ph)], 0.125, i % 3 === 1 ? 0xa85c2a : NUT, { n: 14, flat: 0.55, tip: 0.18 });
  }
  // mũ Phrygia: đẩy cao ra sau, trán để lộ; chóp mềm đổ về trước
  const rim = (a) => lerp(lerp(0.8, 0.52, ss(0.4, 1.4, a)), 0.08, ss(1.5, 2.8, a));
  const shell = (az, v, k = 0) => { const el = lerp(Math.PI / 2, rim(Math.abs(az)), v); return skull(az, el, 0.105 + 0.012 * Math.cos(az * 9) * ss(0.2, 0.7, v) * (1 - v) + k, true); };
  put('head', surf(30, 9, (u, v) => shell((u * 2 - 1) * Math.PI, v), { wrap: true }), (p) => tint(HAT, lerp(0.8, 1.12, ss(1.8, 2.35, p[1]))), O, undefined, 1, { ...cloth, two: HAT_LO });
  add('head', limb([[0, 2.18, -0.16], [0, 2.46, -0.14], [0, 2.66, 0.05], [0, 2.65, 0.3], [0, 2.52, 0.45], [0, 2.38, 0.48]], (t, a) => lerp(0.31, 0.07, ss(0, 0.9, t)) * (1 + 0.07 * Math.sin(t * 24) * ss(0.2, 0.5, t) * (1 - t) + 0.02 * Math.cos(a * 5)), { n: 24, k: 14 }), (p) => tint(HAT, lerp(0.85, 1.15, ss(2.2, 2.7, p[1]))), O, undefined, 1, cloth);
  add('head', stud(0.085), HAT, [0, 2.37, 0.48], undefined, 1, cloth);
  add('head', limb(Array.from({ length: 49 }, (_, i) => shell((i / 48) * TAU - Math.PI, 1, 0.012)), 0.028, { n: 48, k: 6 }), GOLD_HI, O, undefined, 1, metal);
  add('head', stud(0.055), 0x9a5cf0, shell(0, 0.94, 0.045), undefined, [1, 1.25, 0.6], gloss);
  for (const s of [1, -1]) for (let i = 1; i <= 3; i++) add('head', stud(0.022), GOLD_HI, shell(s * i * 0.28, 0.9, 0.02), undefined, 1, metal);

  // thân
  add('chest', limb([[0, 1.08, 0], [0, 1.2, 0], [0, 1.32, 0.01]], (t) => lerp(0.2, 0.15, t), { n: 4, k: 14 }), SKIN, O, undefined, 1, { matter: 0.02 });
  bodice(add, ROSE, { y1: 1.19, neck: 0.03, fold: 0.016 });
  add('chest', hoop(1.185, 0.032, 0.022, { dip: 0.035 }), GOLD_HI, O, undefined, 1, metal);
  sash(add, 1, PU, { w: 0.055, edge: GOLD_HI });
  skirt(add, ROSE, ROSE_LO, { r0: 0.3, r1: 0.52, y0: 0.64, y1: 0.09, n: 13, deep: 0.04, hem: GOLD, hemH: 0.055 });
  add('hips', limb(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU, r = 0.47 + 0.028 * Math.cos(a * 13) + 0.012; return [Math.sin(a) * r, 0.22 + 0.02 * Math.cos(a * 8), Math.cos(a) * r * 0.89]; }), 0.009, { n: 52, k: 4 }), GOLD_HI, O, undefined, 1, metal);
  belt(add, GOLD, { y: 0.63, k: 0.025, r: 0.036, buckle: GOLD_HI, stone: 0x9a5cf0, matter: metal });
  cape(add, PU, PU_LO, { w0: 0.34, w1: 0.56, y0: 1.22, y1: 0.12, z0: 0.31, trim: GOLD_HI, folds: 12 });
  for (const s of [1, -1]) {
    add('chest', stud(0.055), GOLD_HI, [s * 0.27, 1.18, 0.18], undefined, [1, 1, 0.6], metal);
    add('chest', stud(0.026), 0x9a5cf0, [s * 0.275, 1.182, 0.215], undefined, 1, gloss);
    arm(add, s, SKIN, 0.85); fist(add, s, SKIN);
    // tay trắng phồng, bóp lại ở cổ tay
    const j = `upperarm.${s > 0 ? 'l' : 'r'}`, puff = (u, v) => { const a = u * TAU * s, x = lerp(0.14, 0.68, v), r = (0.11 + 0.065 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.08)) + 0.03 * Math.sin(Math.PI * ss(0.55, 1, v))) * (1 + 0.07 * Math.cos(a * 8) * Math.sin(Math.PI * v)) * (v > 0.98 ? 0.8 : 1); return [s * x, 1.105 + Math.sin(a) * r - 0.025 * Math.sin(Math.PI * v) * Math.max(0, -Math.sin(a)), Math.cos(a) * r]; };
    add(j, surf(24, 12, puff, { wrap: true }), WHITE, O, undefined, 1, { ...cloth, two: 0xc8b8a8, bind: { joint: `lowerarm.${s > 0 ? 'l' : 'r'}`, mix: (p) => ss(0.42, 0.52, Math.abs(p.x)) } });
    band(add, s, 0.44, 0.125, 0.018, GOLD_HI);
    band(add, s, 0.69, 0.1, 0.025, GOLD_HI);
    foot(add, s, ROSE_LO, { sole: GOLD_LO });
  }

  // đàn lia: thùng mai rùa, hai càng hình sừng, thanh ngang, bảy dây
  const l = hand('l'), o = { m: l.m.clone().multiply(new THREE.Matrix4().makeTranslation(0.04, -0.04, 0.12)).multiply(new THREE.Matrix4().makeScale(1.12, 1.08, 1)) };
  const dome = (u, v, z, k) => { const a = -u * TAU, r = v; return [Math.sin(a) * r * 0.27, Math.cos(a) * r * 0.22 + 0.02, z + k * Math.sqrt(Math.max(0, 1 - r * r * 0.9))]; };
  // mai rùa: ô lục giác sẫm viền sáng
  const shellCol = (p) => { const x = p[0] * l.m.elements[0] + p[1] * l.m.elements[1] + p[2] * l.m.elements[2], y = p[0] * l.m.elements[4] + p[1] * l.m.elements[5] + p[2] * l.m.elements[6]; const c = Math.sin(x * 38) + Math.sin(x * 19 + y * 33) + Math.sin(x * 19 - y * 33); return tint(0xd8802a, c > 1 ? 1.4 : c < -0.4 ? 0.45 : 0.85); };
  add(l.j, surf(32, 8, (u, v) => dome(u, v, 0.005, 0.085), { wrap: true }), shellCol, O, undefined, 1, { ...o, ...gloss });
  add(l.j, surf(24, 4, (u, v) => dome(1 - u, v, -0.005, -0.07), { wrap: true }), 0x6a3412, O, undefined, 1, { ...o, ...hide });
  const edge = (r, z, t, col) => add(l.j, limb(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [Math.sin(a) * 0.27 * r, Math.cos(a) * 0.22 * r + 0.02, z]; }), t, { n: 40, k: 6 }), col, O, undefined, 1, { ...o, ...metal });
  edge(1.02, 0.018, 0.028, GOLD_HI); edge(0.4, 0.09, 0.011, GOLD_HI);
  add(l.j, capsule([[-0.11, -0.07, 0.085], [0.11, -0.07, 0.085]], 0.02, { n: 5, k: 8 }), GOLD_HI, O, undefined, 1, { ...o, ...metal });
  for (const s of [1, -1]) {
    const horn = [[s * 0.18, 0.1, 0], [s * 0.35, 0.28, 0], [s * 0.34, 0.5, 0], [s * 0.23, 0.68, 0], [s * 0.25, 0.84, 0], [s * 0.38, 0.95, 0.01]];
    add(l.j, limb(horn, (t, a) => (0.058 - 0.038 * t) * (1 + 0.16 * Math.abs(Math.sin(t * 34)) ** 8 * (1 - t)), { n: 32, k: 9 }), (p) => tint(GOLD, 1.05), O, undefined, 1, { ...o, ...metal });
    add(l.j, stud(0.032), GOLD_HI, [s * 0.38, 0.95, 0.01], undefined, 1, { ...o, ...metal });
    add(l.j, limb(Array.from({ length: 14 }, (_, i) => { const t = i / 13, a = t * 8, r = 0.075 * (1 - t * 0.75); return [s * (0.3 + Math.cos(a) * r), 0.2 + Math.sin(a) * r, 0.035]; }), 0.012, { n: 24, k: 5 }), GOLD_HI, O, undefined, 1, { ...o, ...metal });
    add(l.j, stud(0.044), GOLD_HI, [s * 0.3, 0.73, 0], undefined, 1, { ...o, ...metal });
  }
  add(l.j, capsule([[-0.34, 0.73, 0.005], [0.34, 0.73, 0.005]], 0.03, { n: 10, k: 9 }), 0x8a4a22, O, undefined, 1, { ...o, ...hide });
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.043;
    add(l.j, limb([[x * 0.7, -0.07, 0.108], [x, 0.73, 0.04]], 0.0055, { n: 2, k: 4 }), 0xfffbe8, O, undefined, 1, { ...o, ...metal });
    add(l.j, stud(0.017), GOLD_HI, [x, 0.765, 0.02], undefined, 1, { ...o, ...metal });
  }
}
