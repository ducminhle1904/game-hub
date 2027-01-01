// Atalanta: thợ săn tóc đỏ buộc đuôi ngựa cao, vòng ô liu, chiton vàng nghệ, da hươu trên vai, cung, ống tên, táo vàng.
import * as THREE from 'three';
import { arm, face, fist, lerp, limb, skull, ss, surf, tint, trunk, capsule } from './sculpt.mjs';
import { GOLD, GOLD_HI, GOLD_LO, HIDE, O, SKIN, TAU, band, belt, bodice, bracer, cap, cloth, gloss, hair, hide, leaf, lock, metal, ring, sandals, sash, skirt, sleeve, stud, turned, wreath, LEAN, thin } from './garb.mjs';

const RED = 0xd9541f, SAF = 0xf4a51e, SAF_LO = 0x9a5c12, LEA = 0x7a4226, DEER = 0xd2924e, GREEN = 0xb4e04a, GREEN_LO = 0x7cb832;

export default function atalanta(put, hand) {
  const add = thin(put, LEAN);
  face(add, { skin: SKIN, iris: 0x2fbf62, brow: 0x8a2c10, lash: 0x2a120c, lid: 0.12, slant: 0.72, size: 1.08, thick: 0.85, smile: 0.62, lip: 0xb8483c, ears: true });
  for (const s of [1, -1]) {
    for (const [a, e] of [[0.5, -0.22], [0.6, -0.19], [0.69, -0.24], [0.57, -0.28], [0.43, -0.26]]) add('head', stud(0.0095), 0xb8683a, skull(s * a, e, 0.006), undefined, [1, 1, 0.5], { matter: 0.02 });
    add('head', ring(0.035, 0.009, 'x', 12, 4), GOLD_HI, [s * 0.52, 1.57, -0.02], undefined, 1, metal);
  }
  cap(add, RED, { edge: (a) => lerp(lerp(0.74, 0.28, ss(0.35, 0.95, a)), -0.6, ss(1.5, 2.3, a)), n: 22, thick: 0.065 });
  // mái lệch: các lọn đổ từ ngôi bên phải sang trái, dừng trên mày
  for (const [e0, a1, e1, r] of [[1.02, 0.9, 0.42, 0.085], [1.18, 1.12, 0.42, 0.08], [0.9, 0.5, 0.5, 0.065]]) lock(add, [skull(-0.55, e0, 0.05, true), skull(0.05, e0 - 0.08, 0.11, true), skull(a1 * 0.65, (e0 + e1) / 2, 0.11, true), skull(a1, e1, 0.07, true)], r, RED, { n: 14, shine: 1.12 });
  lock(add, [skull(-0.55, 1.0, 0.05, true), skull(-0.85, 0.62, 0.1, true), skull(-1.05, 0.25, 0.07, true)], 0.075, RED);
  // vài sợi buông bên má
  for (const s of [1, -1]) {
    lock(add, [skull(s * 1.02, 0.42, 0.06, true), skull(s * 1.02, 0.02, 0.09, true), skull(s * 1.0, -0.36, 0.075, true), [s * 0.45, 1.3, 0.25], [s * 0.5, 1.22, 0.27]], 0.04, RED, { n: 16, curl: 0.016, shine: 1.15 });
    lock(add, [skull(s * 1.22, 0.3, 0.05, true), skull(s * 1.28, -0.12, 0.08, true), [s * 0.49, 1.42, 0.05], [s * 0.54, 1.3, 0.1]], 0.05, RED, { n: 12 });
  }
  // đuôi ngựa cao: dựng lên rồi đổ cong sang trái, nhiều lọn xoè dần
  const tail = [[0.02, 2.18, -0.28], [0.1, 2.52, -0.4], [0.34, 2.46, -0.52], [0.55, 2.12, -0.54], [0.62, 1.72, -0.48], [0.56, 1.42, -0.42], [0.74, 1.22, -0.34]];
  add('head', limb(tail.slice(0, 5), (t) => 0.19 * Math.sin(Math.PI * (0.2 + 0.65 * t)), { n: 18, k: 12 }), tint(RED, 0.8), O, undefined, 1, hair);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU, end = 5 + (k % 3 === 0 ? 2 : k % 3 === 1 ? 1 : 0);
    const pts = tail.slice(0, end).map(([x, y, z], i) => { const r = [0.03, 0.1, 0.135, 0.15, 0.13, 0.1, 0.07][i], w = a + i * 0.42; return [x + Math.cos(w) * r, y + Math.sin(w) * r * 0.55, z + Math.sin(w) * r * 0.75]; });
    lock(add, pts, 0.095, k % 2 ? 0xee6a24 : RED, { n: 18, flat: 0.72, tip: 0.08 });
  }
  add('head', ring(0.105, 0.04, 'y', 20, 8), GOLD, [0.04, 2.3, -0.3], [-0.6, 0, -0.3], 1, metal);
  wreath(add, [GREEN, GREEN_LO, 0xd8f070], { y: 0.3, R: 0.565, gap: 0.16, n: 8, len: 0.2, w: 0.062, berry: 0xffd24a });
  // lọn gáy chải ngược lên chỗ buộc
  for (let i = -4; i <= 4; i++) lock(add, [skull(Math.PI + i * 0.34, -0.5, 0.05, true), skull(Math.PI + i * 0.3, -0.05, 0.095, true), skull(Math.PI + i * 0.2, 0.45, 0.095, true), [0.02 + i * 0.015, 2.2, -0.3]], 0.062, i % 2 ? 0xee6a24 : RED, { n: 10 });

  // thân
  add('chest', limb([[0, 1.08, 0], [0, 1.2, 0], [0, 1.32, 0.01]], (t) => lerp(0.2, 0.15, t), { n: 4, k: 14 }), SKIN, O, undefined, 1, { matter: 0.02 });
  bodice(add, SAF, { slim: 1, y1: 1.19, neck: 0.05, fold: 0.018 });
  add('chest', surf(36, 2, (u, v) => trunk((u * 2 - 1) * Math.PI, lerp(1.19, 1.14, v) - 0.05 * Math.exp(-(((u * 2 - 1) * Math.PI / 0.5) ** 2)), 0.036), { wrap: true }), 0xfff0cc, O, undefined, 1, cloth);
  sash(add, -1, LEA, { w: 0.032, k: 0.055, edge: undefined });
  skirt(add, SAF, SAF_LO, { r0: 0.3, r1: 0.47, y0: 0.64, y1: 0.28, n: 13, deep: 0.04, hem: 0xc0542a, hemH: 0.045 });
  belt(add, LEA, { y: 0.63, k: 0.03, r: 0.04, buckle: GOLD_HI, stone: 0x3fae5a });
  // dây ngang ngực và da hươu đốm trên vai trái
  add('chest', stud(0.05), GOLD_HI, trunk(0.4, 1.05, 0.075), undefined, [1, 1, 0.55], metal);
  const pelt = (u, v) => {
    const a = lerp(0.35, 2.75, u), ragged = 0.035 * Math.abs(Math.sin(u * 22)) + 0.06 * Math.sin(u * Math.PI), y = lerp(1.235, 1.0 - ragged, v), p = trunk(a, y, 0.06 + 0.07 * ss(0, 0.5, v) * Math.sin(Math.PI * u));
    return [p[0] + 0.05 * Math.sin(Math.PI * v) * Math.sin(Math.PI * u), p[1], p[2]];
  };
  put('chest', surf(20, 7, pelt), (p) => tint(DEER, lerp(0.75, 1.15, ss(0.95, 1.22, p[1]))), O, undefined, 1, { ...hide, two: tint(DEER, 0.5) });
  for (const [u, v] of [[0.14, 0.4], [0.24, 0.7], [0.3, 0.3], [0.42, 0.55], [0.5, 0.25], [0.56, 0.75], [0.68, 0.45], [0.78, 0.7], [0.84, 0.3]]) { const p = pelt(u, v), l = Math.hypot(p[0], p[2]); put('chest', stud(0.024), 0xfff2d8, [p[0] * (1 + 0.012 / l), p[1], p[2] * (1 + 0.012 / l)], [0, Math.atan2(p[0], p[2]), 0], [1, 1, 0.3], hide); }
  add('chest', limb(Array.from({ length: 41 }, (_, i) => pelt(i / 40, 1)), 0.018, { n: 60, k: 5 }), 0xe8c894, O, undefined, 1, hair);
  add('hips', stud(0.085), 0xffc632, [0.36, 0.52, 0.2], undefined, [1, 0.95, 1], metal);
  add('hips', capsule([[0.36, 0.58, 0.2], [0.37, 0.65, 0.21]], 0.012, { n: 3, k: 5 }), 0x5a3418, O, undefined, 1, hide);
  add('hips', leaf(0.11, 0.038), 0x6fae3c, [0.37, 0.62, 0.22], [0, 0, -1], 1, cloth);
  for (const s of [1, -1]) {
    arm(add, s, SKIN, 0.86); fist(add, s, SKIN);
    sleeve(add, s, SAF, SAF_LO, { x0: 0.14, x1: 0.28, r0: 0.14, r1: 0.155, drop: 0.02, trim: 0xc0542a });
    bracer(add, s, LEA, { x0: 0.54, edge: GOLD });
    band(add, s, 0.34, 0.108, 0.013, GOLD_HI);
    // chân trần, dép quấn dây
    const q = s > 0 ? 'l' : 'r';
    add(`upperleg.${q}`, limb([[s * 0.171, 0.55, 0], [s * 0.171, 0.4, 0], [s * 0.171, 0.28, 0]], (t) => lerp(0.125, 0.094, t), { n: 8, k: 12 }), SKIN, O, undefined, 1, { matter: 0.02 });
    add(`lowerleg.${q}`, limb([[s * 0.171, 0.3, 0], [s * 0.171, 0.22, -0.012], [s * 0.171, 0.09, 0]], (t) => 0.095 + 0.012 * Math.sin(Math.PI * t * 1.3) - 0.025 * t, { n: 10, k: 12 }), SKIN, O, undefined, 1, { matter: 0.02 });
    sandals(add, s, SKIN, LEA, { to: 0.32, turns: 2.5 });
  }

  // ống tên đeo chéo, đầu ống nhô qua vai phải
  const A = new THREE.Vector3(0.1, 0.66, -0.47), B = new THREE.Vector3(-0.36, 1.34, -0.5), d = B.clone().sub(A), len = d.length();
  const m = new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)), q = { m };
  add('chest', turned([[0.001, -0.02], [0.08, 0], [0.095, 0.05], [0.115, len], [0.095, len]], 18), 0xa86034, O, undefined, 1, { ...q, ...hide });
  for (const y of [0.06, len * 0.5, len]) add('chest', ring(0.098 + 0.02 * (y / len), 0.018, 'y', 20, 6), GOLD, [0, y, 0], undefined, 1, { ...q, ...metal });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, x = Math.cos(a) * 0.055, z = Math.sin(a) * 0.055, y = len + 0.26 + (i % 3) * 0.05;
    add('chest', capsule([[x * 0.5, len - 0.1, z * 0.5], [x, y, z]], 0.012, { n: 4, k: 5 }), 0xd8b98a, O, undefined, 1, { ...q, ...hide });
    for (let f = 0; f < 3; f++) add('chest', leaf(0.23, 0.062), i % 2 ? 0xffffff : 0xff6a4a, [x, y - 0.17, z], [0.14, f * 2.09 + a, 0, 'YXZ'], 1, { ...q, ...cloth });
  }

  // cung cong kép: cánh bụng về -Y, đầu ngoắt ra, dây ở phía +Y (giữ đúng chiều và chiều dài cũ)
  const w = hand('l'), o = { m: w.m }, half = [[0, 0.07], [-0.07, 0.19], [-0.055, 0.31], [0.07, 0.43], [0.2, 0.54], [0.31, 0.6], [0.27, 0.66]].map(([y, z]) => [y, z]);
  const pts = [...half.slice(1).reverse().map(([y, z]) => [0, y, -z]), [0, 0.07, 0], ...half.slice(1).map(([y, z]) => [0, y, z])];
  add(w.j, limb(pts, (t) => { const k = Math.abs(t * 2 - 1); return 0.046 - 0.026 * k; }, { n: 56, k: 10, flat: [1.2, 0.85] }), 0xd8823a, O, undefined, 1, { ...o, ...hide });
  for (let i = -3; i <= 3; i++) add(w.j, ring(0.056, 0.016, 'z', 14, 5), i % 2 ? 0xfff0c8 : 0xd8b070, [0, 0.07, i * 0.032], undefined, 1, { ...o, ...hide });
  for (const s of [1, -1]) {
    for (const [y, z, r] of [[-0.07, 0.19, 0.046], [0.07, 0.43, 0.038]]) add(w.j, ring(r, 0.013, 'z', 14, 5), GOLD_HI, [0, y, s * z], [s * (y > 0 ? -0.8 : 0), 0, 0], 1, { ...o, ...metal });
    add(w.j, stud(0.032), GOLD_HI, [0, 0.27, s * 0.66], undefined, 1, { ...o, ...metal });
  }
  add(w.j, limb([[0, 0.31, -0.6], [0, 0.31, 0.6]], 0.006, { n: 2, k: 4 }), 0xfff8e8, O, undefined, 1, { ...o, ...cloth });
}
