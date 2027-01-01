// Perseus: mũ có cánh Hermes, tóc đen xoăn, giáp ngực bạc viền vàng, choàng xanh trời, gươm cong harpe, khiên gương mặt Medusa, dép có cánh.
import * as THREE from 'three';
import { arm, body, face, fist, hoop, lerp, limb, skull, ss, surf, tint, trunk, capsule } from './sculpt.mjs';
import { GOLD, GOLD_HI, GOLD_LO, HIDE, O, SKIN, TAU, band, belt, bodice, bracer, cap, cape, cloth, flesh, gloss, hair, hide, leaf, lock, metal, ring, sandals, skirt, sleeve, stud, turned, LEAN, thin } from './garb.mjs';

const WHITE = 0xfff8e8, WHITE_LO = 0xbcb4a0, SKY = 0x2ea8ee, SKY_LO = 0x14609c, INK = 0x2a2238, SILVER = 0xc6d4e6, FEATHER = 0xffffff;

/** cánh ba lớp lông xếp chồng, cong dần ra ngoài; gốc ở `base`, s = bên, k = cỡ */
function wing(add, joint, base, s, k, yaw = 0.3) {
  const root = new THREE.Matrix4().makeTranslation(...base).multiply(new THREE.Matrix4().makeRotationY(s * yaw));
  // [số lông, dài nhất, ngắn nhất, rộng, góc đầu, góc cuối, nhô trước, màu]
  for (const [n, l0, l1, w, a0, a1, z, col] of [[6, 0.62, 0.34, 0.105, 0.16, 1.6, -0.035, 0x9cc4f4], [5, 0.43, 0.24, 0.1, 0.24, 1.56, 0.012, 0xd4e8ff], [3, 0.25, 0.18, 0.1, 0.36, 1.44, 0.055, FEATHER]]) for (let i = 0; i < n; i++) {
    const t = i / (n - 1), a = lerp(a0, a1, t), len = lerp(l0, l1, t) * k;
    // lông cong: đầu lông hất lên trên
    const f = surf(8, 7, (u, v) => { const b = -u * TAU, c = Math.cos(b), p = w * k * Math.sin(Math.PI * Math.min(1, 0.08 + 0.92 * v) ** 0.75), bend = s * len * 0.2 * v * v; return [c * p + bend, len * v, Math.sin(b) * 0.018 * k * (1 - Math.abs(c) * 0.7) * Math.sin(Math.PI * v)]; }, { wrap: true, crease: 40 });
    const m = root.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z * k + i * 0.004)).multiply(new THREE.Matrix4().makeRotationZ(-s * a));
    add(joint, f, col, O, undefined, 1, { matter: 0.16, m }); // tự sáng nhẹ: lông xếp chồng bị bóng khe làm sẫm xanh
  }
  add(joint, stud(0.075 * k), GOLD_HI, base, undefined, [1, 1, 0.8], metal);
  add(joint, ring(0.085 * k, 0.018 * k, 'z', 20, 6), GOLD, [base[0], base[1], base[2] + 0.025 * k], [0, s * yaw, 0], 1, metal);
}

export default function perseus(put, hand) {
  const add = thin(put, LEAN);
  face(add, { skin: SKIN, iris: 0x35b8f4, brow: 0x1c1626, lash: 0x140e1a, lid: 0.2, slant: 0.46, size: 1.04, thick: 1.25, smile: 0.78, lip: 0x9a3a38, ears: true });
  cap(add, INK, { edge: (a) => lerp(lerp(0.66, 0.24, ss(0.45, 1.1, a)), -0.7, ss(1.4, 2.2, a)), n: 24, thick: 0.06, wave: 1.8 });
  // lọn xoăn: xoắn ốc nhỏ ló quanh mép mũ
  const curl = (az, el, k, r, turn) => put('head', limb(Array.from({ length: 10 }, (_, i) => { const t = i / 9, a = t * 6 * turn, q = r * (1 - 0.65 * t); return skull(az + Math.sin(a) * q * 2, el + Math.cos(a) * q * 2, k + 0.03 * t, true); }), (t) => 0.07 * Math.max(0.004, Math.sin(Math.PI * t)) ** 0.5 * lerp(1, 0.7, t), { n: 8, k: 6 }), tint(INK, 1.35), O, undefined, 1, hair);
  for (const [a, e] of [[-0.46, 0.62], [-0.16, 0.66], [0.16, 0.63], [0.46, 0.6]]) curl(a, e, 0.06, 0.055, a > 0 ? 1 : -1);
  for (const s of [1, -1]) {
    for (const [a, e] of [[0.82, 0.38], [1.05, 0.16], [1.15, -0.12], [1.9, -0.25], [2.25, -0.48], [2.75, -0.52]]) curl(s * a, e, 0.07, 0.07, s);
  }
  curl(Math.PI, -0.5, 0.07, 0.07, 1);
  // mũ: chỏm thấp ôm đầu, vành vàng mỏng, sống giữa
  const rim = (a) => lerp(lerp(0.72, 0.4, ss(0.4, 1.5, a)), 0.02, ss(1.7, 2.8, a));
  const shell = (az, v, k = 0) => skull(az, lerp(Math.PI / 2, rim(Math.abs(az)), v), 0.11 + k, true);
  put('head', surf(28, 8, (u, v) => shell((u * 2 - 1) * Math.PI, v), { wrap: true }), SILVER, O, undefined, 1, { ...metal, two: 0x5a6a80 });
  add('head', limb(Array.from({ length: 49 }, (_, i) => shell((i / 48) * TAU - Math.PI, 1, 0.015)), 0.034, { n: 72, k: 8 }), GOLD_HI, O, undefined, 1, metal);
  add('head', limb(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return t < 0.6 ? shell(0, 1 - t / 0.6 * 0.999, 0.012) : shell(Math.PI, (t - 0.6) / 0.4, 0.012); }), 0.03, { n: 30, k: 7 }), GOLD, O, undefined, 1, metal);
  add('head', stud(0.055), SKY, shell(0, 0.86, 0.035), undefined, [1, 1.2, 0.6], gloss);
  for (const s of [1, -1]) wing(add, 'head', [s * 0.57, 2.03, 0.02], s, 1, 0.28);

  // thân: áo trắng, giáp ngực bạc
  add('chest', limb([[0, 1.08, 0], [0, 1.2, 0], [0, 1.32, 0.01]], (t) => lerp(0.2, 0.155, t), { n: 4, k: 14 }), SKIN, O, undefined, 1, { matter: 0.02 });
  bodice(add, WHITE, { y1: 1.19, fold: 0.012 });
  add('chest', body(0.045, 1, 0.72, 1.18), SILVER, O, undefined, 1, metal);
  add('chest', hoop(1.17, 0.048, 0.026, { dip: 0.035 }), GOLD_HI, O, undefined, 1, metal);
  add('chest', hoop(0.735, 0.05, 0.024, { dip: 0.035 }), GOLD_HI, O, undefined, 1, metal);
  add('chest', stud(0.06), GOLD_HI, trunk(0, 1.04, 0.09, 1), undefined, [1, 1, 0.55], metal);
  add('chest', stud(0.032), SKY, trunk(0, 1.04, 0.12, 1), undefined, [1, 1, 0.6], gloss);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) add('chest', leaf(0.17 - i * 0.03, 0.028), GOLD_HI, trunk(s * 0.22, 1.04 - i * 0.012, 0.085 - i * 0.004, 1), [0, s * 0.22, -s * (1.15 + i * 0.4)], 1, metal);
  skirt(add, WHITE, WHITE_LO, { r0: 0.3, r1: 0.46, y0: 0.62, y1: 0.28, n: 14, deep: 0.035, hem: GOLD, hemH: 0.05 });
  belt(add, SKY, { y: 0.63, k: 0.05, r: 0.042, buckle: GOLD_HI, stone: SKY, matter: cloth });
  for (const a of [-0.3, 0.3]) add('hips', leaf(0.24, 0.045), SKY, trunk(a * 0.6, 0.6, 0.09), [-0.25, a, Math.PI - a * 0.5, 'YXZ'], 1, cloth);
  cape(add, SKY, SKY_LO, { w0: 0.33, w1: 0.55, y0: 1.22, y1: 0.2, z0: 0.36, trim: GOLD_HI, folds: 11 });
  for (const s of [1, -1]) {
    add('chest', stud(0.062), GOLD_HI, [s * 0.28, 1.18, 0.18], undefined, [1, 1, 0.6], metal);
    add('chest', stud(0.03), SKY, [s * 0.285, 1.182, 0.22], undefined, 1, gloss);
    arm(add, s, SKIN, 0.98); fist(add, s, SKIN);
    sleeve(add, s, WHITE, WHITE_LO, { x0: 0.13, x1: 0.3, r0: 0.15, r1: 0.165, drop: 0.03, trim: GOLD_HI });
    bracer(add, s, SILVER, { x0: 0.55, edge: GOLD_HI, o: metal });
    const q = s > 0 ? 'l' : 'r';
    add(`upperleg.${q}`, limb([[s * 0.171, 0.55, 0], [s * 0.171, 0.4, 0], [s * 0.171, 0.28, 0]], (t) => lerp(0.128, 0.098, t), { n: 8, k: 12 }), SKIN, O, undefined, 1, { matter: 0.02 });
    add(`lowerleg.${q}`, limb([[s * 0.171, 0.3, 0], [s * 0.171, 0.22, -0.012], [s * 0.171, 0.09, 0]], (t) => 0.098 + 0.012 * Math.sin(Math.PI * t * 1.3) - 0.025 * t, { n: 10, k: 12 }), SKIN, O, undefined, 1, { matter: 0.02 });
    sandals(add, s, SKIN, 0x8a5230, { to: 0.28, turns: 2 });
    wing(add, `foot.${q}`, [s * 0.27, 0.16, -0.03], s, 0.4, 0.5);
  }

  // harpe: giữ đúng đường bao và chiều dài cũ; lưỡi mặt cắt thoi, gờ sống, mép mài sáng
  const h = hand('r'), w = { m: h.m.clone().multiply(new THREE.Matrix4().makeRotationY(-0.5)) };
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y + 0.21, 0)), false, 'centripetal');
  const back = curve([[-0.055, 0], [-0.055, 0.4], [-0.045, 0.76], [0.07, 0.93], [0.25, 0.96], [0.43, 0.84], [0.47, 0.62]]), belly = curve([[0.055, 0], [0.055, 0.35], [0.065, 0.54], [0.16, 0.69], [0.34, 0.73], [0.43, 0.69], [0.47, 0.62]]);
  const blade = (u, v) => {
    const a = back.getPoint(v), b = belly.getPoint(v), i = Math.round(u * 8) % 8, f = [0, 0.18, 0.5, 0.82, 1, 0.82, 0.5, 0.18][i], z = [0, 0.012, 0.032, 0.012, 0, -0.012, -0.032, -0.012][i] * (1 - ss(0.8, 1, v));
    return [lerp(a.x, b.x, f), lerp(a.y, b.y, f), z];
  };
  // một mặt liền (rời từng dải thì bộ dựng rút mất cái móc); mép sáng, sống sẫm hơn
  put(h.j, surf(8, 18, blade, { wrap: true, crease: 30 }), (p) => { const e = w.m.elements, d = [p[0] - e[12], p[1] - e[13], p[2] - e[14]], z = Math.abs(d[0] * e[8] + d[1] * e[9] + d[2] * e[10]); return tint(0xffffff, z > 0.022 ? 0.55 : z > 0.006 ? 0.8 : 1); }, O, undefined, 1, { ...w, matter: 0.14 });
  add(h.j, capsule([[0.002, 0.23, 0.033], [0.002, 0.65, 0.033], [0.012, 0.9, 0.028]], 0.009, { n: 14, k: 5 }), SILVER, O, undefined, 1, { ...w, ...metal });
  add(h.j, limb([[0, -0.17, 0], [0, 0, 0], [0, 0.17, 0]], 0.038, { n: 4, k: 10 }), HIDE, O, undefined, 1, { ...w, ...hide });
  for (let i = -3; i <= 3; i++) add(h.j, ring(0.043, 0.014, 'y', 12, 4), i % 2 ? HIDE : 0x9a6038, [0, i * 0.04, 0], undefined, 1, { ...w, ...hide });
  add(h.j, capsule([[-0.15, 0.225, 0], [-0.08, 0.185, 0], [0, 0.18, 0], [0.08, 0.185, 0], [0.15, 0.225, 0]], (t) => 0.034 + 0.014 * Math.sin(Math.PI * t), { n: 14, k: 10 }), GOLD, O, undefined, 1, { ...w, ...metal });
  for (const x of [-0.15, 0.15]) add(h.j, stud(0.035), GOLD_HI, [x, 0.225, 0], undefined, 1, { ...w, ...metal });
  add(h.j, stud(0.032), SKY, [0, 0.185, 0.05], undefined, 1, { ...w, ...gloss });
  add(h.j, turned([[0.001, -0.25], [0.04, -0.235], [0.056, -0.2], [0.035, -0.17]]), GOLD_HI, O, undefined, 1, { ...w, ...metal });

  // khiên gương: mặt bạc lồi, vành vàng chạm, tia, mặt Medusa nhỏ
  const l = hand('l'), at = { m: l.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.04, 0.11)) }, R = 0.43;
  const dome = (r) => 0.085 * (1 - (r / R) ** 2), on = (a, r, k = 0) => [Math.sin(a) * r, Math.cos(a) * r, dome(r) + k];
  const m4 = l.m.elements;
  add(l.j, surf(40, 8, (u, v) => on(-u * TAU, lerp(0.001, R, v)), { wrap: true }), (p) => { const x = p[0] * m4[0] + p[1] * m4[1] + p[2] * m4[2], y = p[0] * m4[4] + p[1] * m4[5] + p[2] * m4[6]; return tint(0xc8def4, 0.75 + 0.55 * Math.exp(-(((x + y * 0.8 - 0.02) / 0.09) ** 2))); }, O, undefined, 1, { ...at, ...metal });
  add(l.j, surf(40, 3, (u, v) => { const a = u * TAU, r = lerp(0.001, R, v); return [Math.sin(a) * r, Math.cos(a) * r, -0.05 * (1 - v * v) - 0.004]; }, { wrap: true }), GOLD_LO, O, undefined, 1, { ...at, ...metal });
  const hoopAt = (r, t, col, z) => add(l.j, ring(r, t, 'z', 36, 6), col, [0, 0, z], undefined, 1, { ...at, ...metal });
  hoopAt(R, 0.042, GOLD, 0); hoopAt(R + 0.028, 0.016, GOLD_HI, 0.012); hoopAt(R - 0.055, 0.012, GOLD_HI, dome(R - 0.055) + 0.004);
  for (let i = 0; i < 20; i++) add(l.j, stud(0.019), i % 5 ? GOLD_HI : SKY, on((i / 20) * TAU, R, 0.042), undefined, 1, { ...at, ...metal });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r1 = i % 2 ? 0.31 : 0.36; add(l.j, surf(2, 4, (u, v) => { const r = lerp(0.275, r1, v), x = 1 - u * 2, h = 0.028 * (1 - v); return on(a + (x * h) / r, r, 0.006 + 0.012 * (1 - Math.abs(x)) * (1 - v)); }, { crease: 40 }), GOLD_HI, O, undefined, 1, { ...at, ...metal }); }
  // mặt Medusa: mặt xanh to, tóc rắn toả tròn có đầu
  add(l.j, surf(24, 5, (u, v) => { const a = -u * TAU, r = v * 0.135; return [Math.sin(a) * r, Math.cos(a) * r * 1.08, 0.08 + 0.065 * Math.sqrt(1 - v * v * 0.95)]; }, { wrap: true }), 0x9ad27a, O, undefined, 1, { ...at, ...flesh });
  for (let i = 0; i < 7; i++) {
    const a = lerp(-2.2, 2.2, i / 6), P = (r, d = 0) => [Math.sin(a + d) * r, Math.cos(a + d) * r, dome(r) + 0.035];
    add(l.j, limb([P(0.115), P(0.17, 0.15), P(0.215, -0.04), P(0.25, 0.06)], (t) => 0.034 * (1 - 0.35 * t), { n: 6, k: 6 }), i % 2 ? 0x2e9a52 : 0x1f6e4a, O, undefined, 1, { ...at, ...hide });
    add(l.j, stud(0.042), i % 2 ? 0x3ab464 : 0x2a8a5e, P(0.255, 0.06), undefined, 1, { ...at, ...hide });
  }
  for (const s of [1, -1]) {
    add(l.j, stud(0.03), 0xffe040, [s * 0.05, 0.025, 0.158], undefined, [1, 0.75, 0.5], { ...at, ...gloss });
    add(l.j, stud(0.012), 0x301020, [s * 0.05, 0.025, 0.174], undefined, [0.6, 1.3, 0.5], { ...at, ...gloss });
    add(l.j, capsule([[s * 0.015, 0.055, 0.17], [s * 0.095, 0.082, 0.145]], 0.012, { n: 4, k: 5 }), 0x1f5a34, O, undefined, 1, { ...at, ...hide });
  }
  add(l.j, capsule([[-0.045, -0.07, 0.146], [0, -0.048, 0.162], [0.045, -0.07, 0.146]], 0.013, { n: 6, k: 5 }), 0x8a1a30, O, undefined, 1, { ...at, ...hide });
}
