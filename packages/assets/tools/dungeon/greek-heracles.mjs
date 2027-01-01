// Heracles: to khoẻ, đầu sư tử Nemea trùm trán, bờm lọn dày, chân trước thắt nút trước ngực, da sư tử làm áo choàng, khố đỏ, chuỳ gỗ.
import { arm, hoop, body, face, fist, leg, lerp, limb, capsule, skull, ss, surf, tint, trunk } from './sculpt.mjs';
import { GOLD, GOLD_HI, HIDE, O, SKIN, TAU, band, beard, belt, bracer, cape, gem, gloss, hide, metal, sandals, skirt, stud, turned, thin } from './garb.mjs';

const FUR = 0xf0b448, FUR_HI = 0xf8d27a, FUR_LO = 0x8a5420, MANE = 0xc8681e, MANE_LO = 0x8a3a14, RED = 0xc4362a, RED_LO = 0x741c16, BEARD = 0x6e3a1e, IVORY = 0xfff4da, WOOD = 0x9a6234;
const fur = { matter: 0.04 };

/** khối bầu dục */
const egg = (rx, ry, rz, n = 18, m = 12) => surf(n, m, (u, v) => { const a = u * TAU, e = Math.PI * (0.5 - v); return [Math.sin(a) * Math.cos(e) * rx, Math.sin(e) * ry, Math.cos(a) * Math.cos(e) * rz]; }, { wrap: true });
/** lọn bờm mập, thon đuôi */
const tuft = (add, joint, pts, r, col, o = fur) => add(joint, limb(pts, (t, a) => r * (0.65 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1))) * (1 - 0.92 * ss(0.5, 1, t)) * (1 + 0.14 * Math.cos(a * 5)), { n: 5, k: 8, flat: [1, 0.62] }), (p) => tint(col, lerp(0.75, 1.15, ss(1.2, 2.5, p[1]))), O, undefined, 1, o);

function lion(add) {
  // mép chụp: hở cả mặt, hai bên rủ che tai
  const rim = (a) => lerp(lerp(0.52, -0.42, ss(0.72, 1.2, a)), -0.55, ss(1.6, 2.6, a));
  add('head', surf(48, 12, (u, v) => { const az = (u * 2 - 1) * Math.PI; return skull(az, lerp(Math.PI / 2, rim(Math.abs(az)), v), v >= 1 ? 0.03 : 0.085, true); }, { wrap: true }), FUR, O, undefined, 1, { ...hide, two: FUR_LO });
  add('head', limb(Array.from({ length: 49 }, (_, i) => { const az = (i / 24 - 1) * Math.PI; return skull(az, rim(Math.abs(az)), 0.075, true); }), 0.028, { n: 56, k: 6 }), FUR_HI, O, undefined, 1, hide);
  // mõm sư tử nhô trên trán
  add('head', egg(0.2, 0.13, 0.19), FUR, [0, 2.2, 0.44], [0.12, 0, 0], 1, hide);
  for (const s of [1, -1]) add('head', egg(0.11, 0.085, 0.1, 14, 8), IVORY, [s * 0.085, 2.13, 0.585], undefined, 1, hide);
  add('head', limb([[0, 2.39, 0.4], [0, 2.3, 0.54], [0, 2.215, 0.64]], (t) => 0.055 + 0.01 * t, { n: 8, k: 10, flat: [1.2, 0.7] }), FUR_HI, O, undefined, 1, hide);
  add('head', egg(0.075, 0.048, 0.05, 12, 8), 0x3a1a16, [0, 2.205, 0.66], undefined, 1, gloss);
  add('head', limb([[0, 2.17, 0.685], [0, 2.11, 0.67]], 0.011, { n: 3, k: 5 }), 0x3a1a16, O, undefined, 1, hide);
  for (const s of [1, -1]) {
    for (const [x, y] of [[0.07, 2.13], [0.12, 2.14], [0.1, 2.1]]) add('head', stud(0.011), 0x5a2c18, [s * x, y, 0.68 - (x - 0.07) * 0.5], undefined, 1, hide);
    // mắt và gờ mày
    add('head', egg(0.062, 0.045, 0.035, 12, 8), 0xffd21c, [s * 0.165, 2.33, 0.475], [-0.4, s * 0.35, 0], 1, gloss);
    add('head', egg(0.017, 0.036, 0.014, 8, 6), 0x1a0c08, [s * 0.165, 2.328, 0.51], [-0.4, s * 0.35, 0], 1, gloss);
    add('head', limb([[s * 0.06, 2.345, 0.52], [s * 0.16, 2.39, 0.505], [s * 0.27, 2.39, 0.41]], (t) => 0.036 * (1 - 0.5 * t), { n: 8, k: 8 }), FUR_LO, O, undefined, 1, hide);
    // nanh
    add('head', limb([[s * 0.135, 2.1, 0.62], [s * 0.15, 2.02, 0.625], [s * 0.14, 1.94, 0.59]], (t) => 0.032 * (1 - t) + 0.002, { n: 7, k: 7 }), IVORY, O, undefined, 1, gloss);
    for (const x of [0.04, 0.085]) add('head', limb([[s * x, 2.085, 0.64], [s * x, 2.04, 0.635]], (t) => 0.018 * (1 - t) + 0.001, { n: 3, k: 5 }), IVORY, O, undefined, 1, gloss);
    // tai tròn
    add('head', egg(0.125, 0.125, 0.06, 16, 10), FUR, [s * 0.37, 2.33, 0.17], [0, s * 0.3, 0], 1, hide);
    add('head', egg(0.072, 0.072, 0.03, 14, 8), 0x9a4a30, [s * 0.384, 2.33, 0.224], [0, s * 0.3, 0], 1, hide);
  }
  // bờm: hai vòng lọn liền khối quanh mặt, vuốt ra sau
  for (const [n, az, k0, len, r, col, off] of [[15, 1.12, 0.07, 0.16, 0.12, MANE, 0], [13, 1.6, 0.08, 0.22, 0.15, MANE_LO, 0.5]]) for (let i = 0; i < n; i++) {
    // vòng quanh trục trước sau; th = 0 là đỉnh
    const th = lerp(-2.45, 2.45, (i + off * 0.6) / (n - 1 + off * 0.6));
    const ring = (a, k, dth = 0) => { const s = Math.sin(a), d = [s * Math.sin(th + dth), s * Math.cos(th + dth), Math.cos(a)]; return skull(Math.atan2(d[0], d[2]), Math.asin(d[1]), k, true); };
    const L = len * (1 + 0.22 * (i % 2));
    tuft(add, 'head', [ring(az - 0.12, k0), ring(az + 0.1, k0 + 0.1, 0.03), ring(az + 0.34, k0 + L, 0.07 * Math.sin(th || 1))], r, col);
  }
  // lọn bờm rủ sau đầu, ba hàng so le
  for (const [el, n, drop, col] of [[1.0, 5, 0.6, MANE], [0.55, 6, 0.66, MANE_LO], [0.05, 6, 0.62, MANE]]) for (let i = 0; i < n; i++) {
    const az = lerp(2.1, TAU - 2.1, i / (n - 1));
    const d = drop * (0.8 + 0.18 * ((i * 5) % 3)), sway = 0.13 * Math.sin(i * 2.3 + el * 4);
    tuft(add, 'head', [skull(az, el + 0.16, 0.07, true), skull(az + sway, el - d * 0.4, 0.17 + 0.015 * (i % 3), true), skull(az - sway * 0.6, el - d, 0.13, true)], 0.13, col);
  }
}

/** ria đắp nổi hẳn ra ngoài râu để không bị bóng khe làm đen */
function stache(add) {
  for (const s of [1, -1]) add('head', limb(Array.from({ length: 6 }, (_, i) => { const t = i / 5; return skull(s * lerp(0.02, 0.44, t), -0.375 - 0.17 * t * t + (t > 0.8 ? 0.035 : 0), 0.08 + 0.018 * Math.sin(t * Math.PI), true); }), (t) => 0.052 * lerp(1, 0.15, ss(0.45, 1, t)), { n: 8, k: 6, flat: [1, 0.7] }), 0x8a4a2a, O, undefined, 1, { matter: 0.04 });
}

export default function heracles(add, hand) {
  face(add, { skin: SKIN, iris: 0xa8641e, brow: 0x4a2410, lash: 0x24120c, lid: 0.32, slant: 0.75, thick: 1.5, size: 0.94, smile: 0.12, ears: false });
  add = thin(add);
  beard(add, BEARD, { drop: 0.1, full: 0.095, n: 7, stache: 0 });
  stache(add);
  lion(add);

  // thân cơ bắp, vai nở
  add('chest', body(0.015, 1.5, 0.55, 1.25), SKIN, O, undefined, 1, { matter: 0.02 });
  for (const s of [1, -1]) {
    // chân trước sư tử vắt qua vai xuống ngực
    add('chest', limb([[s * 0.3, 1.2, -0.22], [s * 0.36, 1.27, 0.03], [s * 0.26, 1.18, 0.27], [s * 0.1, 1.06, 0.36], [0, 1.0, 0.36]], (t, a) => (0.105 - 0.035 * t) * (1 + 0.09 * Math.sin(t * 26 + a * 3)), { n: 24, k: 10, flat: [1, 0.65] }), FUR, O, undefined, 1, hide);
    add('chest', limb([[0, 1.0, 0.36], [-s * 0.09, 0.91, 0.36], [-s * 0.14, 0.83, 0.35]], 0.052, { n: 6, k: 9 }), FUR, O, undefined, 1, hide);
    add('chest', egg(0.082, 0.065, 0.055, 14, 8), FUR_HI, [-s * 0.155, 0.79, 0.35], [0, 0, -s * 0.5], 1, hide);
    for (let i = -1; i <= 1; i++) { const x = -s * 0.155 + i * 0.045; add('chest', limb([[x, 0.765, 0.385], [x - s * 0.012, 0.7, 0.39]], (t) => 0.018 * (1 - t) + 0.001, { n: 4, k: 6 }), IVORY, O, undefined, 1, gloss); }
    const q = s > 0 ? 'l' : 'r';
    arm(add, s, SKIN, 1.38); fist(add, s, SKIN);
    bracer(add, s, HIDE, { x0: 0.56, r0: 0.172, r1: 0.117, edge: GOLD });
    add(`upperarm.${q}`, turned([[0.17, -0.03], [0.185, -0.02], [0.185, 0.02], [0.17, 0.03]], 14).rotateZ(Math.PI / 2), GOLD, [s * 0.31, 1.105, 0], undefined, 1, metal);
    leg(add, s, SKIN, 1.18); sandals(add, s, SKIN, HIDE, { to: 0.27, turns: 3 });
  }
  add('chest', egg(0.082, 0.075, 0.07), FUR, [0, 1.01, 0.38], undefined, 1, hide);

  skirt(add, RED, RED_LO, { r0: 0.31, r1: 0.46, y0: 0.61, y1: 0.28, n: 8, deep: 0.045, hem: GOLD, hemH: 0.045 });
  belt(add, HIDE, { y: 0.6, k: 0.06, r: 0.062, buckle: GOLD_HI, stone: 0xe04030 });
  add('hips', hoop(0.6, 0.125, 0.012), GOLD_HI, O, undefined, 1, metal);
  for (const a of [-1.0, -0.55, 0.55, 1.0]) add('hips', stud(0.028), GOLD_HI, trunk(a, 0.6, 0.125), undefined, 1, metal);

  // da sư tử làm áo choàng, gấu lởm chởm, đuôi có chùm lông
  cape(add, 0xb07830, FUR_LO, { w0: 0.29, w1: 0.5, y0: 1.25, y1: 0.34, z0: 0.37, z1: 0.49, folds: 7, dark: 0.75 });
  const low = { joint: 'hips', mix: (p) => ss(1.1, 0.45, p.y) };
  for (let i = 0; i < 9; i++) { const x = (i - 4) / 4, px = x * 0.49, z = -0.49 + 0.13 * x * x; add('chest', limb([[px, 0.43, z], [px * 1.02, 0.31, z - 0.005], [px * 1.05, 0.21 + 0.05 * (i % 2), z]], (t) => 0.075 * (1 - t) + 0.003, { n: 5, k: 8, flat: [1, 0.3] }), 0xa87030, O, undefined, 1, { ...hide, bind: low }); }
  const tail = [[0, 0.95, -0.43], [0.02, 0.65, -0.54], [0.16, 0.4, -0.58], [0.33, 0.35, -0.54], [0.43, 0.46, -0.5]];
  add('hips', limb(tail, 0.045, { n: 24, k: 8 }), FUR, O, undefined, 1, hide);
  tuft(add, 'hips', [[0.41, 0.43, -0.5], [0.48, 0.55, -0.49], [0.49, 0.71, -0.48]], 0.11, MANE_LO);

  // chuỳ gỗ mấu, đinh đồng
  const c = hand('r'), w = { m: c.m };
  const R = [[0, 0.03], [0.05, 0.062], [0.28, 0.048], [0.52, 0.09], [0.78, 0.17], [0.93, 0.17], [1, 0.02]];
  const rad = (t) => { const i = Math.max(1, R.findIndex((r) => r[0] >= t - 1e-6)); return lerp(R[i - 1][1], R[i][1], ss(R[i - 1][0], R[i][0], t)); };
  add(c.j, limb([[0, -0.3, 0], [0, 0.3, 0], [0, 0.9, 0], [0, 1.47, 0]], (t, a) => rad(t) * (1 + 0.09 * Math.sin(a * 5 + t * 8) * ss(0.25, 0.5, t) + 0.05 * Math.sin(a * 2 - t * 17)), { n: 24, k: 12 }), (p) => WOOD, O, undefined, 1, { ...w, ...hide });
  for (let i = -3; i <= 3; i++) add(c.j, turned([[0.055, -0.018], [0.072, 0], [0.055, 0.018]], 12), i % 2 ? 0x4a2412 : 0x6b3a20, [0, i * 0.036, 0], undefined, 1, { ...w, ...hide });
  add(c.j, turned([[0.001, -0.37], [0.065, -0.34], [0.07, -0.29], [0.045, -0.26]], 12), GOLD, O, undefined, 1, { ...w, ...metal });
  add(c.j, turned([[0.105, 0.6], [0.125, 0.62], [0.135, 0.68], [0.115, 0.69]], 18), GOLD, O, undefined, 1, { ...w, ...metal });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, y = 0.8 + (i % 3) * 0.2 + i * 0.008, r = rad((y + 0.3) / 1.77);
    add(c.j, stud(0.046), 0x6b4022, [Math.sin(a) * r * 0.93, y, Math.cos(a) * r * 0.93], undefined, 1, { ...w, ...hide });
    add(c.j, stud(0.03), 0xf0b050, [Math.sin(a) * (r + 0.035), y, Math.cos(a) * (r + 0.035)], undefined, 1, { ...w, ...metal });
  }
}
