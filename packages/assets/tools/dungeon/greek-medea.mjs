// Medea: phù thuỷ của Hecate. Váy tím nếp dài viền vàng, khăn voan trùm sau đầu, tóc đen rẽ ngôi dài, vương miện trăng khuyết, đuốc.
import { arm, face, fist, foot, hoop, lerp, limb, skull, ss, surf, tint, trunk } from './sculpt.mjs';
import { GOLD, GOLD_HI, GOLD_LO, O, SKIN, TAU, band, belt, bodice, cap, cape, cloth, gem, gloss, glow, haft, leaf, lock, metal, ring, sash, skirt, sleeve, stud, turned } from './garb.mjs';

const PU = 0x7a45d8, PU_LO = 0x34206a, VEIL = 0xa070f0, VEIL_LO = 0x5a34a8, INK = 0x3a2c52, MOON = 0xffe27a, ROSE = 0xd0a8ff;

export default function medea(add, hand) {
  face(add, { skin: SKIN, iris: 0x9a5cf0, brow: 0x2a2036, lash: 0x1a1020, lid: 0.28, slant: 0.28, size: 1.02, thick: 0.72, smile: 0.5, lip: 0xb0455a, ears: false });
  // tóc rẽ ngôi: mái vén hai bên trán, che tai, xoã xuống ngực
  cap(add, INK, { edge: (a) => lerp(lerp(0.78, 0.3, ss(0.05, 0.75, a)), -0.72, ss(0.72, 1.2, a)), n: 24, part: 0.035, thick: 0.065 });
  const bind = { joint: 'chest', mix: (p) => ss(1.38, 1.12, p.y) };
  for (const s of [1, -1]) {
    lock(add, [skull(s * 0.95, 0.35, 0.05, true), skull(s * 1.02, -0.2, 0.07, true), [s * 0.43, 1.36, 0.2], [s * 0.37, 1.16, 0.28], [s * 0.3, 0.96, 0.33], [s * 0.27, 0.8, 0.33]], 0.085, INK, { n: 16, curl: 0.012, bind });
    lock(add, [skull(s * 1.3, 0.1, 0.05, true), [s * 0.49, 1.45, 0.05], [s * 0.45, 1.22, 0.14], [s * 0.39, 1.02, 0.24]], 0.08, INK, { n: 12, bind });
  }
  // khăn voan: vỏ nửa sau đầu, mép viền vàng, rủ liền xuống áo choàng
  const veil = (u, v) => {
    const a = lerp(1.38, TAU - 1.38, u), d = Math.max(0, (v - 0.62) / 0.38), f = (0.012 + 0.03 * ss(0.3, 1, v)) * Math.cos(a * 13) * ss(0.12, 0.6, v), p = skull(a, lerp(1.5, -0.05, Math.min(1, v / 0.62)), 0.1 + f, true);
    return [p[0] * (1 - 0.2 * d), p[1] - 0.56 * d, p[2] * (1 - 0.16 * d)];
  }, drape = { joint: 'chest', mix: (p) => ss(1.55, 1.2, p.y) };
  add('head', surf(54, 12, veil), (p) => tint(VEIL, lerp(0.7, 1.15, ss(1.3, 2.1, p[1]))), O, undefined, 1, { ...cloth, two: VEIL_LO, bind: drape });
  for (const u of [0, 1]) add('head', limb(Array.from({ length: 13 }, (_, i) => veil(u, i / 12)), 0.017, { n: 22, k: 6 }), GOLD_HI, O, undefined, 1, { ...metal, bind: drape });
  cape(add, VEIL, VEIL_LO, { w0: 0.34, w1: 0.56, y0: 1.32, y1: 0.1, z0: 0.36, trim: GOLD_HI, folds: 12 });
  // vương miện: dải vàng, ngọc trán, trăng khuyết trên đỉnh, tia nhỏ
  add('head', limb(Array.from({ length: 25 }, (_, i) => skull(lerp(-1.5, 1.5, i / 24), 0.5 + 0.1 * Math.cos(lerp(-1.5, 1.5, i / 24)), 0.082, true)), 0.02, { n: 36, k: 6 }), GOLD_HI, O, undefined, 1, metal);
  add('head', stud(0.055), ROSE, skull(0, 0.58, 0.1, true), undefined, [0.85, 1.25, 0.6], gloss);
  for (const s of [1, -1]) for (let i = 1; i <= 3; i++) add('head', leaf(0.12 - i * 0.018, 0.024), GOLD_HI, skull(s * i * 0.26, 0.62 - i * 0.012, 0.085, true), [-0.15, 0, -s * i * 0.16], 1, metal);
  add('head', surf(10, 30, (u, v) => {
    // tiết diện thoi bầu, dày ở giữa, nhọn hai sừng
    const a = lerp(-2.15, 2.15, v) - Math.PI / 2, w = Math.sin(Math.PI * v) ** 0.75, b = u * TAU, r = 0.235 - 0.075 * w * (0.5 - 0.5 * Math.cos(b)) + 0.012 * w;
    return [Math.cos(a) * r, 2.57 + Math.sin(a) * r, 0.14 + Math.sin(b) * 0.042 * w];
  }, { wrap: true, crease: 50 }), MOON, O, undefined, 1, metal);
  add('head', turned([[0.05, 2.24], [0.07, 2.27], [0.035, 2.31], [0.05, 2.35]], 10), GOLD, [0, 0, 0.14], undefined, 1, metal);
  // thân
  add('chest', limb([[0, 1.08, 0], [0, 1.2, 0], [0, 1.34, 0.01]], (t) => lerp(0.2, 0.15, t), { n: 4, k: 14 }), SKIN, O, undefined, 1, { matter: 0.02 });
  bodice(add, PU, { slim: 1, y1: 1.17, neck: 0.04 }); sash(add, 1, PU_LO, { edge: GOLD_HI, w: 0.055 });
  add('chest', hoop(1.165, 0.03, 0.02, { dip: 0.04 }), GOLD_HI, O, undefined, 1, metal);
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.22; add('chest', stud(i === 3 ? 0.045 : 0.026), i === 3 ? ROSE : GOLD_HI, trunk(a, 1.1 + 0.02 * Math.abs(i - 3) ** 1.2 - 0.02, 0.05), undefined, [1, i === 3 ? 1.3 : 1, 0.7], i === 3 ? gloss : metal); }
  skirt(add, PU, PU_LO, { r0: 0.3, r1: 0.53, y0: 0.64, y1: 0.07, n: 13, hem: GOLD, hemH: 0.055 });
  belt(add, GOLD, { y: 0.63, k: 0.02, r: 0.034, buckle: GOLD_HI, stone: ROSE, matter: metal });
  // dải lụa buông trước váy có trăng thêu
  const panel = (u, v) => { const x = u * 2 - 1, y = lerp(0.6, 0.13, v); return [x * lerp(0.075, 0.12, v), y, lerp(0.315, 0.52, v ** 0.85) + 0.008 * Math.sin(x * 7)]; };
  add('hips', surf(6, 7, panel), VEIL, O, undefined, 1, { ...cloth, two: VEIL_LO });
  add('hips', ring(0.05, 0.014, 'z', 16), GOLD_HI, [0, 0.3, 0.475], [-0.35, 0, 0], 1, metal);
  for (const u of [0, 1]) add('hips', limb(Array.from({ length: 6 }, (_, i) => panel(u, i / 5)), 0.01, { n: 8, k: 5 }), GOLD_HI, O, undefined, 1, metal);
  for (const s of [1, -1]) {
    arm(add, s, SKIN, 0.88); fist(add, s, SKIN);
    sleeve(add, s, PU, PU_LO, { x1: 0.5, r0: 0.15, r1: 0.2, drop: 0.09, trim: GOLD_HI });
    add(`upperarm.${s > 0 ? 'l' : 'r'}`, stud(0.05), GOLD_HI, [s * 0.24, 1.265, 0.03], undefined, [1, 0.6, 1], metal);
    band(add, s, 0.6, 0.107, 0.014, GOLD_HI); band(add, s, 0.7, 0.088, 0.02, GOLD_HI);
    foot(add, s, PU_LO, { sole: GOLD_LO });
  }
  // đuốc: cán quấn da, chén lửa hình hoa, ba lưỡi lửa lồng nhau
  const t = hand('r'), w = { m: t.m };
  haft(add, t, -0.6, 1.1, 0.034, 0x5a3f78, { rings: [-0.2, 0.2, 0.62, 0.98] });
  add(t.j, turned([[0.001, -0.74], [0.03, -0.68], [0.045, -0.62], [0.034, -0.58]]), GOLD, O, undefined, 1, { ...w, ...metal });
  add(t.j, turned([[0.036, 1.06], [0.06, 1.1], [0.05, 1.14], [0.1, 1.22], [0.125, 1.3], [0.105, 1.3], [0.05, 1.22], [0.001, 1.2]], 18), GOLD, O, undefined, 1, { ...w, ...metal });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; add(t.j, leaf(0.17, 0.035, 0.05), GOLD_HI, [Math.sin(a) * 0.1, 1.18, Math.cos(a) * 0.1], [0.25, a, 0, 'YXZ'], 1, { ...w, ...metal }); }
  const flame = (h, r, y, sway, lean = 0) => surf(10, 12, (u, v) => { const a = u * -TAU, k = 1 - v, R = r * lerp(0.55, 1, ss(0, 0.24, k)) * (1 - k) ** 0.85 * (1 + 0.55 * k) * (1 + 0.14 * Math.cos(a * 3 + k * 4)), b = sway * Math.sin(k * 5.2) * k; return [Math.cos(a) * R + b + lean * k, y + h * k, Math.sin(a) * R + b * 0.5]; }, { wrap: true });
  add(t.j, flame(0.56, 0.12, 1.22, 0.05), 0xff6a14, O, undefined, 1, { ...w, matter: 0.5 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; add(t.j, flame(0.24 + 0.06 * (i % 2), 0.055, 1.23, 0.03, 0.035), 0xff8a1c, [Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075], undefined, 1, { ...w, matter: 0.6 }); }
  add(t.j, flame(0.36, 0.08, 1.24, 0.035), 0xffc040, [0, 0, 0.05], undefined, 1, { ...w, matter: 0.8 });
  add(t.j, flame(0.2, 0.05, 1.25, 0.02), 0xfff0b0, [0, 0, 0.092], undefined, 1, { ...w, ...glow });
}
