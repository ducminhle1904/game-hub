// Circe: nữ phù thuỷ hoàng gia. Tóc cam búi cao nhiều lọn, vương miện tia nắng, váy đỏ vang hở vai, choàng vàng nghệ, đũa pha lê, chén thuốc.
import * as THREE from 'three';
import { arm, body, face, fist, foot, hoop, lerp, limb, skull, ss, surf, tint, trunk } from './sculpt.mjs';
import { GOLD, GOLD_HI, GOLD_LO, O, SKIN, TAU, band, belt, bodice, cap, cape, cloth, cord, flesh, gem, gloss, glow, hair, leaf, lock, metal, ring, skirt, sleeve, stud, turned } from './garb.mjs';

const WINE = 0xff2a54, WINE_LO = 0x841030, ORANGE = 0xff7a1c, ORANGE_HI = 0xff9a30, SAF = 0xffbc2c, SAF_LO = 0x8a4a14, VIO = 0xb048f0, VIO_HI = 0xe8a8ff;

export default function circe(add, hand) {
  face(add, { skin: SKIN, iris: 0xd03cc0, brow: 0xa04a14, lash: 0x2a0c18, lid: 0.3, slant: 0.5, size: 1.06, thick: 0.66, smile: 0.3, lip: 0xc01848, ears: true });
  // cười nhếch một bên, nốt ruồi, đuôi mi dày
  add('head', cord([skull(0.2, -0.452, 0.012), skull(0.29, -0.43, 0.014), skull(0.34, -0.39, 0.012)], 0.012, 8, 5), 0xa0143c, O, undefined, 1, flesh);
  add('head', stud(0.017), 0x4a2018, skull(0.34, -0.55, 0.012), undefined, 1, flesh);
  for (const s of [1, -1]) {
    for (const [a, b] of [[0.6, 0.15], [0.61, 0.09]]) add('head', cord([skull(s * 0.56, b - 0.015, 0.02), skull(s * (a + 0.04), b + 0.01, 0.028), skull(s * (a + 0.08), b + 0.055, 0.026)], 0.01, 6, 5), 0x2a0c18, O, undefined, 1, hair);
    add('head', stud(0.028), GOLD_HI, [s * 0.5, 1.6, 0], undefined, 1, metal);
    add('head', gem(0.045), VIO, [s * 0.515, 1.52, 0.01], undefined, [0.75, 1.35, 0.75], gloss);
  }
  // tóc: chỏm kín, mái vén chéo
  cap(add, ORANGE, { edge: (a) => lerp(lerp(0.76, 0.28, ss(0.2, 0.9, a)), -0.75, ss(1.15, 1.75, a)), n: 22, part: 0.02, thick: 0.065 });
  lock(add, [skull(0.5, 0.95, 0.09, true), skull(-0.05, 0.75, 0.1, true), skull(-0.6, 0.55, 0.095, true), skull(-1.05, 0.2, 0.08, true), skull(-1.25, -0.2, 0.07, true)], 0.085, ORANGE_HI, { n: 18, flat: 0.5 });
  lock(add, [skull(0.45, 0.93, 0.09, true), skull(0.85, 0.6, 0.095, true), skull(1.12, 0.22, 0.08, true), skull(1.24, -0.2, 0.07, true)], 0.07, ORANGE_HI, { n: 14, flat: 0.5 });
  // hai lọn xoắn dài buông trước vai
  const bind = { joint: 'chest', mix: (p) => ss(1.38, 1.1, p.y) };
  for (const s of [1, -1]) for (const ph of [0, Math.PI]) {
    const guide = [skull(s * 1.2, 0.25, 0.05, true), [s * 0.53, 1.52, 0.13], [s * 0.45, 1.32, 0.24], [s * 0.38, 1.14, 0.31], [s * 0.36, 0.96, 0.34], [s * 0.38, 0.82, 0.33]];
    const pts = Array.from({ length: 31 }, (_, i) => { const t = i / 30, j = Math.min(guide.length - 2, Math.floor(t * 5)), f = t * 5 - j, w = 0.042 * ss(0.1, 0.4, t), a = t * 15 + ph; return [0, 1, 2].map((k) => lerp(guide[j][k], guide[j + 1][k], f) + [Math.cos(a) * w, 0, Math.sin(a) * w][k]); });
    add('head', limb(pts, (t) => 0.056 * (1 - 0.72 * ss(0.45, 1, t)), { n: 40, k: 7 }), (p) => tint(ph ? ORANGE_HI : ORANGE, lerp(0.8, 1.15, ss(0.8, 1.7, p[1]))), O, undefined, 1, { ...hair, bind });
  }
  // búi cao: lõi và các lọn cuộn
  const B = [0, 2.38, -0.26];
  add('head', stud(0.29), tint(ORANGE, 1.1), B, undefined, [1.08, 0.98, 1.06], hair);
  for (let i = 0; i < 7; i++) {
    const tilt = -1.2 + i * 0.4;
    const pts = Array.from({ length: 15 }, (_, j) => { const t = j / 14, a = t * 4.6 + i * 1.9, R = 0.26 + 0.025 * Math.sin(t * 3), x = Math.cos(a) * R, y = Math.sin(a) * R; return [B[0] + x * Math.cos(tilt) + (t - 0.5) * 0.14 * Math.sin(tilt), B[1] + y * 0.95, B[2] + x * Math.sin(tilt) - (t - 0.5) * 0.14 * Math.cos(tilt)]; });
    add('head', limb(pts, (t) => 0.092 * Math.sin(Math.PI * (0.08 + 0.86 * t)), { n: 18, k: 7 }), (p) => tint(i % 2 ? ORANGE_HI : ORANGE, lerp(0.8, 1.2, ss(2.15, 2.65, p[1]))), O, undefined, 1, hair);
  }
  // xoáy tóc phủ mặt sau búi
  add('head', limb(Array.from({ length: 25 }, (_, i) => { const t = i / 24, an = t * TAU * 2, R = 0.2 * (1 - t) + 0.01; return [B[0] + Math.cos(an) * R, B[1] + Math.sin(an) * R, B[2] - 0.25 - 0.09 * t]; }), (t) => 0.085 - 0.03 * t, { n: 24, k: 6 }), (p) => tint(ORANGE_HI, lerp(0.85, 1.15, ss(2.2, 2.6, p[1]))), O, undefined, 1, hair);
  lock(add, [[0.03, 2.55, -0.26], [0.02, 2.68, -0.14], [0.14, 2.69, -0.06], [0.2, 2.59, -0.08], [0.14, 2.54, -0.1]], 0.05, ORANGE_HI, { n: 16 });
  // lọn sau gáy rủ xuống
  for (const x of [-0.22, 0, 0.22]) lock(add, [skull(Math.PI - x, 0, 0.06, true), [x * 1.3, 1.4, -0.52], [x * 0.9, 1.16, -0.46], [x * 1.4, 0.98, -0.5]], 0.1, ORANGE, { n: 14, curl: 0.03, bind });
  add('head', ring(0.17, 0.032, 'y', 22), GOLD, [0, 2.21, -0.16], [-0.45, 0, 0], 1, metal);
  // vương miện tia nắng dựng trước búi: tia dài ngắn xen kẽ
  const C = [0, 2.17, 0.14], R = 0.36, tipAt = (a, r, dz = 0) => [C[0] + Math.sin(a) * r, C[1] + Math.cos(a) * r, C[2] - 0.22 * (Math.cos(a) * r) + dz];
  for (const dr of [0, -0.055]) add('head', limb(Array.from({ length: 25 }, (_, i) => tipAt(lerp(-1.95, 1.95, i / 24), R + dr)), dr ? 0.016 : 0.03, { n: 36, k: 7 }), GOLD, O, undefined, 1, metal);
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.33, long = i % 2 === 0, len = long ? 0.4 - Math.abs(i) * 0.014 : 0.2;
    add('head', leaf(len, long ? 0.078 : 0.056, 0, 0.022), long ? GOLD_HI : GOLD, tipAt(a, R - 0.01), [-0.22 * Math.cos(a), 0, -a], 1, metal);
    if (long) add('head', stud(0.02), VIO_HI, tipAt(a, R - 0.028, 0.028), undefined, 1, gloss);
  }
  add('head', gem(0.07), VIO, tipAt(0, R + 0.015, 0.045), undefined, [0.9, 1.25, 0.6], { matter: 0.2 });
  add('head', ring(0.062, 0.015, 'z', 16), GOLD_HI, tipAt(0, R + 0.015, 0.045), undefined, [1, 1.25, 1], metal);

  // thân: vai trần, áo quây ngực, viền vàng
  add('chest', limb([[0, 1.08, 0], [0, 1.2, 0], [0, 1.34, 0.01]], (t) => lerp(0.2, 0.14, t), { n: 4, k: 14 }), SKIN, O, undefined, 1, flesh);
  add('chest', body(0, 0, 1.0, 1.24, 40, 10), SKIN, O, undefined, 1, flesh);
  bodice(add, WINE, { slim: 1, y1: 1.07, neck: 0.055, k: 0.03, fold: 0.015 });
  add('chest', hoop(1.07, 0.06, 0.028, { dip: -0.0 }), GOLD_HI, O, undefined, 1, metal);
  add('chest', stud(0.046), VIO, trunk(0, 1.035, 0.085), undefined, [1, 1.3, 0.65], gloss);
  // vòng cổ hạt hai lớp
  for (let i = -6; i <= 6; i++) add('chest', stud(0.028), i % 2 ? VIO_HI : GOLD_HI, trunk(i * 0.17, 1.17 - 0.035 * Math.cos(i * 0.25), 0.022), undefined, 1, i % 2 ? gloss : metal);
  add('chest', gem(0.044), VIO, trunk(0, 1.095, 0.045), undefined, [0.8, 1.3, 0.6], gloss);
  skirt(add, WINE, WINE_LO, { r0: 0.3, r1: 0.55, y0: 0.64, y1: 0.07, n: 14, deep: 0.048, hem: GOLD, hemH: 0.06 });
  // tà giữa vàng nghệ
  const panel = (u, v) => { const x = u * 2 - 1, y = lerp(0.6, 0.12, v); return [x * lerp(0.07, 0.13, v), y, lerp(0.318, 0.545, v ** 0.85) + 0.012 * Math.sin(x * 8)]; };
  add('hips', surf(8, 7, panel), SAF, O, undefined, 1, { ...cloth, two: SAF_LO });
  for (const u of [0, 1]) add('hips', limb(Array.from({ length: 6 }, (_, i) => panel(u, i / 5)), 0.011, { n: 8, k: 5 }), GOLD_HI, O, undefined, 1, metal);
  belt(add, GOLD, { y: 0.65, k: 0.03, r: 0.042, buckle: GOLD_HI, stone: VIO, matter: metal });
  for (const s of [1, -1]) add('hips', stud(0.026), VIO, trunk(s * 0.6, 0.65, 0.065), undefined, 1, gloss);
  cape(add, SAF, SAF_LO, { w0: 0.36, w1: 0.62, y0: 1.18, y1: 0.08, z0: 0.3, z1: 0.52, folds: 12, trim: GOLD_HI });
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r';
    add('chest', stud(0.056), GOLD_HI, [s * 0.31, 1.15, 0.13], undefined, [1, 1, 0.6], metal);
    add('chest', stud(0.027), VIO, [s * 0.31, 1.15, 0.168], undefined, 1, gloss);
    arm(add, s, SKIN, 0.86); fist(add, s, SKIN);
    sleeve(add, s, WINE, WINE_LO, { x0: 0.27, x1: 0.5, r0: 0.132, r1: 0.185, drop: 0.08, trim: GOLD_HI });
    band(add, s, 0.275, 0.138, 0.022, GOLD_HI);
    band(add, s, 0.64, 0.104, 0.016, GOLD_HI); band(add, s, 0.72, 0.086, 0.022, GOLD);
    foot(add, s, GOLD, { sole: GOLD_LO });
  }
  // đũa phép: cán xoắn, ba ngạnh kẹp pha lê ở đúng tip (y = 0,9)
  const r = hand('r'), w = { m: r.m }, mt = { ...w, ...metal };
  add(r.j, limb([[0, -0.26, 0], [0, 0.25, 0], [0, 0.74, 0]], 0.028, { n: 6, k: 8 }), 0x6a3018, O, undefined, 1, { ...w, ...cloth });
  for (const ph of [0, Math.PI]) add(r.j, limb(Array.from({ length: 41 }, (_, i) => { const y = lerp(0.1, 0.72, i / 40), a = y * 22 + ph; return [Math.cos(a) * 0.028, y, Math.sin(a) * 0.028]; }), 0.014, { n: 48, k: 5 }), GOLD_HI, O, undefined, 1, mt);
  add(r.j, turned([[0.001, -0.33], [0.04, -0.3], [0.05, -0.27], [0.032, -0.23]]), GOLD, O, undefined, 1, mt);
  add(r.j, turned([[0.028, 0.69], [0.055, 0.72], [0.048, 0.75], [0.03, 0.77]]), GOLD, O, undefined, 1, mt);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5, P = (rr, y) => [Math.sin(a) * rr, y, Math.cos(a) * rr]; add(r.j, limb([P(0.025, 0.74), P(0.11, 0.8), P(0.125, 0.91), P(0.075, 1.01)], (t) => 0.024 * (1 - 0.8 * t), { n: 10, k: 6 }), GOLD_HI, O, undefined, 1, mt); }
  add(r.j, turned([[0.001, 0.76], [0.085, 0.86], [0.09, 0.93], [0.001, 1.07]], 6, 20), (p) => VIO, O, undefined, 1, { ...w, matter: 0.4 });
  // chén vàng chạm, thuốc tím sủi bọt
  // xoay ngược dáng Idle của tay trái để chén đứng thẳng
  const c = hand('l'), at = { m: c.m.clone().multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(0.562, 0.562, 0.429, -0.429).normalize()).scale(new THREE.Vector3(1.18, 1.18, 1.18))) }, cm = { ...at, ...metal };
  add(c.j, turned([[0.001, -0.17], [0.11, -0.17], [0.105, -0.14], [0.04, -0.11], [0.032, -0.04], [0.055, 0], [0.032, 0.03], [0.06, 0.06], [0.14, 0.1], [0.175, 0.21], [0.153, 0.215], [0.12, 0.12], [0.001, 0.1]], 20), GOLD, O, undefined, 1, cm);
  for (const [rr, y] of [[0.167, 0.18], [0.176, 0.213], [0.108, -0.155]]) add(c.j, ring(rr, 0.012, 'y', 22, 5), GOLD_HI, [0, y, 0], undefined, 1, cm);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; add(c.j, stud(0.022), i % 2 ? GOLD_HI : VIO, [Math.sin(a) * 0.152, 0.14, Math.cos(a) * 0.152], undefined, 1, { ...at, ...(i % 2 ? metal : gloss) }); }
  add(c.j, turned([[0.158, 0.19], [0.09, 0.215], [0.001, 0.228]], 20, 180), VIO, O, undefined, 1, { ...at, matter: 0.45 });
  for (const [x, y, z, q] of [[0.05, 0.235, 0.03, 0.045], [-0.07, 0.225, -0.02, 0.036], [-0.01, 0.23, -0.08, 0.028], [0.0, 0.29, 0.06, 0.028], [-0.05, 0.34, 0.0, 0.022], [0.03, 0.39, -0.02, 0.015]]) add(c.j, stud(q), VIO_HI, [x, y, z], undefined, 1, { ...at, matter: 0.65 });
}
