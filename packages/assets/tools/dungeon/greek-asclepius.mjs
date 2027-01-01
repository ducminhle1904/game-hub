// Asclepius: thầy thuốc già, tóc râu bạc xoăn, nguyệt quế vàng, áo trắng, khăn ngọc, gậy rắn quấn.
import * as THREE from 'three';
import { arm, hoop, face, fist, limb, skull, ss, tint, capsule, lerp } from './sculpt.mjs';
import { GOLD, GOLD_HI, GOLD_LO, HIDE, O, SKIN, TAU, band, beard, belt, bodice, cape, cap, cloth, gloss, hide, lock, metal, flesh, ring, sandals, sash, skirt, sleeve, stud, turned, wreath, thin } from './garb.mjs';

const WHITE = 0xfffaee, WHITE_LO = 0xc4bcc4, TEAL = 0x22a58a, TEAL_LO = 0x126654, SILVER = 0xf0ebe6, SILVER_LO = 0x9a9ab4, SNAKE = 0x58e070, SNAKE_LO = 0x1b7040, BELLY = 0xe4f08a, WOOD = 0x8a5a36;

/** lọn xoăn: ống cuộn tròn ôm trên mặt sọ */
function curl(add, az, el, R, k, col, turn = 1) {
  const pts = Array.from({ length: 7 }, (_, i) => { const t = i / 6, a = t * 4.2 * turn + az * 3, r = R * (1 - 0.62 * t); return skull(az + (Math.cos(a) * r) / Math.max(0.35, Math.cos(el)), el + Math.sin(a) * r, k + 0.055 * t, true); });
  // hai đầu khép về 0: để hở là nhìn thấy lòng ống
  add('head', limb(pts, (t) => 0.118 * Math.max(0.004, Math.sin(Math.PI * t)) ** 0.55 * lerp(1, 0.72, t), { n: 7, k: 6 }), (p) => tint(col, lerp(0.74, 1.08, ss(1.45, 2.3, p[1])) * lerp(0.72, 1.06, ss(0.56, 0.7, Math.hypot(p[0], p[1] - 1.72, p[2])))), O, undefined, 1, { matter: 0.04 });
}

/** ria đắp nổi hẳn ra ngoài râu để không bị bóng khe làm đen */
function stache(add) {
  for (const s of [1, -1]) add('head', limb(Array.from({ length: 6 }, (_, i) => { const t = i / 5; return skull(s * lerp(0.02, 0.44, t), -0.375 - 0.17 * t * t + (t > 0.8 ? 0.035 : 0), 0.08 + 0.018 * Math.sin(t * Math.PI), true); }), (t) => 0.05 * lerp(1, 0.15, ss(0.45, 1, t)), { n: 8, k: 6, flat: [1, 0.7] }), 0xf6f6ff, O, undefined, 1, { matter: 0.04 });
}

export default function asclepius(add, hand) {
  face(add, { skin: SKIN, iris: 0x2fae72, brow: 0xe8e8f2, lash: 0x50403c, lid: 0.35, slant: -0.18, thick: 1.5, size: 0.9, smile: 0.9, lip: 0x9a4a46 });
  add = thin(add);
  // nếp cười ở đuôi mắt và má
  for (const s of [1, -1]) {
    for (const [e0, e1] of [[0.05, 0.1], [-0.03, -0.06]]) add('head', limb([skull(s * 0.66, e0, 0.006), skull(s * 0.74, (e0 + e1) / 2, 0.007), skull(s * 0.83, e1, 0.004)], (t) => 0.0075 * (1 - 0.7 * t), { n: 5, k: 4 }), 0xb0705c, O, undefined, 1, flesh);
  }
  cap(add, SILVER, { edge: (a) => lerp(0.68, -0.55, ss(0.65, 1.5, a)), thick: 0.08, n: 12, shine: 0.92 });
  // tóc bồng: các lọn xoăn hai bên, sau gáy và đỉnh đầu
  // mỗi hàng lệch nửa lọn so với hàng dưới nên không hở da đầu sau gáy
  for (const [el, n, from, R] of [[-0.42, 6, 1.8, 0.2], [-0.05, 7, 1.5, 0.21], [0.34, 8, 1.2, 0.21], [0.76, 8, 0, 0.22], [1.2, 5, 0, 0.22]]) for (let i = 0; i < n; i++) {
    const az = from ? lerp(from, TAU - from, i / (n - 1)) : ((i + 0.5) / n) * TAU;
    curl(add, az, el, R, 0.05, SILVER, (i + n) % 2 ? 1 : -1);
  }
  wreath(add, [0xf4c04a, 0xffd878], { y: 0.255, R: 0.625, gap: 0.08, n: 7, len: 0.19, w: 0.052, o: metal });
  add('head', stud(0.055), 0x40e0b0, [0, 1.99, 0.62], undefined, [1, 1.2, 0.6], gloss);

  // râu dài nhiều lọn
  beard(add, SILVER, { drop: 0.16, full: 0.085, n: 6, stache: 0 });
  stache(add);
  const bind = { joint: 'chest', mix: (p) => ss(1.36, 1.15, p.y) };
  for (const [x, y1, r, z] of [[0, 0.82, 0.085, 0.44], [0.12, 0.92, 0.075, 0.43], [-0.12, 0.92, 0.075, 0.43], [0.23, 1.05, 0.062, 0.39], [-0.23, 1.05, 0.062, 0.39]]) {
    lock(add, [[x * 0.9, 1.35, 0.4], [x * 1.05, 1.24, z + 0.04], [x * 1.1 + 0.025, (1.2 + y1) / 2, z + 0.03], [x * 0.95 - 0.015, y1, z - 0.03]], r, SILVER, { n: 9, tip: 0.1, bind, shine: 0.96 });
  }

  // thân: áo trắng nếp dài
  bodice(add, WHITE, { y1: 1.23, fold: 0.016 });
  skirt(add, WHITE, WHITE_LO, { r0: 0.31, r1: 0.5, y0: 0.63, y1: 0.09, n: 9, deep: 0.045, hem: GOLD, hemH: 0.06 });
  // khăn choàng ngọc vắt vai trái
  sash(add, 1, TEAL, { w: 0.105, k: 0.06, a0: 0.9, a1: -0.95, edge: GOLD_HI });
  add('chest', limb([[0.2, 1.17, 0.24], [0.32, 1.25, 0.03], [0.24, 1.2, -0.22], [0, 1.14, -0.3]], (t) => 0.085 - 0.02 * t, { n: 14, k: 9, flat: [1, 0.75] }), TEAL, O, undefined, 1, cloth);
  cape(add, TEAL, TEAL_LO, { w0: 0.27, w1: 0.44, y0: 1.2, y1: 0.24, trim: GOLD_HI, folds: 9 });
  add('chest', stud(0.07), GOLD_HI, [0.27, 1.16, 0.24], undefined, [1, 1, 0.55], metal);
  add('chest', stud(0.036), 0x60ffd0, [0.277, 1.162, 0.285], undefined, [1, 1, 0.6], gloss);
  belt(add, TEAL, { y: 0.62, k: 0.04, r: 0.038, buckle: GOLD_HI, stone: 0x60ffd0, matter: cloth });
  // túi thuốc và lọ nhỏ
  add('hips', limb([[0.37, 0.59, 0.17], [0.4, 0.5, 0.2], [0.41, 0.38, 0.21]], (t) => 0.035 + 0.085 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.1)), { n: 10, k: 10, flat: [1, 0.85] }), 0x9a6236, O, undefined, 1, hide);
  add('hips', ring(0.06, 0.016, 'y', 12), GOLD, [0.375, 0.565, 0.175], undefined, 1, metal);
  add('hips', stud(0.026), GOLD_HI, [0.43, 0.44, 0.29], undefined, 1, metal);
  for (const [x, z, c] of [[-0.35, 0.22, 0x58d8ff], [-0.44, 0.09, 0xff7a6a]]) {
    add('hips', turned([[0.001, -0.08], [0.062, -0.065], [0.07, -0.01], [0.028, 0.045], [0.026, 0.085], [0.04, 0.095]], 10), c, [x, 0.46, z], undefined, 1, gloss);
    add('hips', stud(0.028), WOOD, [x, 0.57, z], undefined, 1, hide);
  }
  for (const s of [1, -1]) {
    arm(add, s, SKIN, 0.92); fist(add, s, SKIN);
    sleeve(add, s, WHITE, WHITE_LO, { x1: 0.54, r0: 0.16, r1: 0.185, drop: 0.07, folds: 5, trim: GOLD_HI });
    band(add, s, 0.735, 0.085, 0.024, GOLD);
    sandals(add, s, SKIN, HIDE, { to: 0.24, turns: 2 });
  }

  // gậy gỗ mấu, rắn quấn từ dưới lên
  const g = hand('r'), w = { m: g.m };
  add(g.j, limb([[0, -0.6, 0], [0.008, -0.2, 0], [-0.008, 0.4, 0.005], [0, 0.9, 0], [0, 1.16, 0]], (t, a) => (0.036 + 0.018 * ss(0.8, 1, t)) * (1 + 0.07 * Math.sin(a * 3 + t * 14)) * (t >= 1 || t <= 0 ? 0.3 : 1), { n: 24, k: 9 }), WOOD, O, undefined, 1, { ...w, ...hide });
  for (const [y, a] of [[-0.32, 0.8], [0.3, 3.4], [0.82, 1.9]]) add(g.j, stud(0.034), 0x6b4326, [Math.sin(a) * 0.036, y, Math.cos(a) * 0.036], undefined, 1, { ...w, ...hide });
  add(g.j, turned([[0.001, -0.66], [0.046, -0.62], [0.042, -0.55], [0.036, -0.54]]), GOLD, O, undefined, 1, { ...w, ...metal });
  const P = [[0.05, -0.54, 0.03]];
  for (let i = 0; i <= 30; i++) { const a = i * 0.46 + 1, y = -0.46 + i * 0.053, r = y > -0.1 && y < 0.1 ? 0.14 : 0.082; P.push([Math.sin(a) * r, y, Math.cos(a) * r]); }
  P.push([0.02, 1.19, 0.08], [0.07, 1.27, 0.04], [0.15, 1.295, 0.012], [0.2, 1.29, 0.01]);
  const fat = (t) => 0.02 + 0.042 * Math.min(1, t * 2.6) - 0.006 * ss(0.85, 1, t);
  add(g.j, limb(P, fat, { n: 54, k: 7 }), (p) => tint(SNAKE, 0.85 + 0.3 * Math.abs(Math.sin(p[1] * 38))), O, undefined, 1, { ...w, ...hide });
  const curve = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)));
  // vảy bụng sáng chạy mặt ngoài
  for (let i = 1; i < 14; i++) {
    const t = i / 15, p = curve.getPointAt(t), out = new THREE.Vector3(p.x, 0, p.z).normalize().multiplyScalar(fat(t) * 0.82);
    add(g.j, stud(0.026), BELLY, p.add(out).toArray(), undefined, [1, 0.75, 1], { ...w, ...hide });
  }
  // đầu rắn: sọ dẹt, mõm, hàm dưới sáng, mắt đá, lưỡi chẻ
  add(g.j, capsule([[0.15, 1.29, 0.01], [0.24, 1.312, 0.01], [0.36, 1.295, 0.01]], (t) => 0.09 - 0.035 * t, { n: 10, k: 12, flat: [1, 1], cap: 0.35 }), SNAKE, O, undefined, 1, { ...w, ...hide });
  add(g.j, capsule([[0.18, 1.255, 0.01], [0.27, 1.235, 0.01], [0.34, 1.245, 0.01]], (t) => 0.052 - 0.02 * t, { n: 8, k: 10, cap: 0.35 }), BELLY, O, undefined, 1, { ...w, ...hide });
  for (const s of [1, -1]) {
    add(g.j, stud(0.032), 0xffc420, [0.275, 1.34, 0.01 + s * 0.066], undefined, 1, { ...w, ...gloss });
    add(g.j, stud(0.013), 0x301008, [0.288, 1.343, 0.01 + s * 0.093], undefined, [0.7, 1.4, 0.7], { ...w, ...gloss });
    add(g.j, limb([[0.36, 1.27, 0.01], [0.42, 1.262, 0.01], [0.47, 1.275, 0.01 + s * 0.035]], 0.008, { n: 6, k: 4 }), 0xe83a4a, O, undefined, 1, { ...w, ...flesh });
  }
}
