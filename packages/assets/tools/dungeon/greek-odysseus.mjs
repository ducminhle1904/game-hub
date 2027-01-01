// Odysseus: mũ pilos viền ngọc, râu tóc nâu xoăn gọn, áo kem, giáp da, áo choàng ngọc viền sóng, cung lớn, ống tên, dây thừng và bình đất.
import * as THREE from 'three';
import { arm, hoop, body, face, fist, leg, lerp, limb, capsule, skull, ss, surf, tint, trunk } from './sculpt.mjs';
import { GOLD, GOLD_HI, HIDE, O, SKIN, TAU, beard, belt, bodice, bow, bracer, cap, cape, cloth, gem, gloss, hide, metal, ring, sandals, skirt, sleeve, stud, turned, thin } from './garb.mjs';

const CREAM = 0xfff0c8, CREAM_LO = 0xc0a880, TEAL = 0x1ca8b0, TEAL_LO = 0x0e626e, HAIR = 0x8a4e28, LEATHER = 0xb06c3a, LEATHER_LO = 0x6a3a1c, FELT = 0xd8bc88, BROW = 0x4a2814, LIP = 0x8a3a34, ROPE = 0xe0bc7c;

function curl(add, az, el, k) {
  const pts = Array.from({ length: 6 }, (_, i) => { const t = i / 5, a = t * 4.4 * Math.sign(Math.sin(az) || 1) + az * 5, r = 0.18 * (1 - 0.6 * t); return skull(az + Math.cos(a) * r, el + Math.sin(a) * r, k + 0.04 * t, true); });
  add('head', limb(pts, (t) => 0.088 * Math.sin(Math.PI * (0.14 + 0.8 * t)) * (t >= 1 ? 0.2 : 1), { n: 6, k: 8 }), (p) => tint(HAIR, lerp(0.8, 1.25, ss(1.35, 2.0, p[1]))), O, undefined, 1, { matter: 0.04 });
}

function hat(add) {
  const m = new THREE.Matrix4().makeTranslation(0, 2.03, -0.02).multiply(new THREE.Matrix4().makeRotationX(-0.13));
  const P = [[0.555, 0], [0.535, 0.09], [0.47, 0.21], [0.37, 0.34], [0.25, 0.45], [0.12, 0.53], [0.001, 0.56]];
  add('head', turned(P, 28, 70), (p) => tint(FELT, lerp(0.86, 1.12, ss(2.05, 2.45, p[1]))), O, undefined, 1, { ...cloth, m, two: LEATHER_LO });
  add('head', ring(0.56, 0.046, 'y', 40, 8), TEAL, O, undefined, 1, { ...cloth, m });
  add('head', ring(0.548, 0.014, 'y', 40, 5), GOLD_HI, [0, 0.055, 0], undefined, 1, { ...metal, m });
  // hoa văn sóng quanh vành
  add('head', limb(Array.from({ length: 113 }, (_, i) => { const a = (i / 112) * TAU, y = 0.115 + 0.032 * Math.sin(a * 14), r = lerp(0.535, 0.47, Math.max(0, y - 0.09) / 0.11) + 0.008; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), 0.014, { n: 100, k: 4 }), TEAL, O, undefined, 1, { ...cloth, m });
  // đường may dọc
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; add('head', limb(P.slice(2).map(([r, y]) => [Math.sin(a) * (r + 0.004), y + 0.004, Math.cos(a) * (r + 0.004)]), 0.009, { n: 12, k: 4 }), LEATHER, O, undefined, 1, { ...hide, m }); }
  add('head', stud(0.042), GOLD_HI, [0, 0.565, 0], undefined, [1, 0.8, 1], { ...metal, m });
  add('head', stud(0.052), GOLD_HI, [0, 0.07, 0.555], undefined, [1, 1, 0.55], { ...metal, m });
  add('head', gem(0.03), 0x40e8e8, [0, 0.07, 0.592], undefined, 1, { ...gloss, m });
}

/** ria đắp nổi hẳn ra ngoài râu để không bị bóng khe làm đen */
function stache(add) {
  for (const s of [1, -1]) add('head', limb(Array.from({ length: 6 }, (_, i) => { const t = i / 5; return skull(s * lerp(0.02, 0.44, t), -0.365 - 0.14 * t * t + (t > 0.8 ? 0.035 : 0) + (s > 0 ? 0.045 * t : -0.01 * t), 0.08 + 0.018 * Math.sin(t * Math.PI), true); }), (t) => 0.036 * lerp(1, 0.15, ss(0.45, 1, t)), { n: 8, k: 6, flat: [1, 0.7] }), 0x9c5a30, O, undefined, 1, { matter: 0.04 });
}

export default function odysseus(add, hand) {
  // mày trái nhướng, miệng nhếch một bên
  const sly = (j, g, col, ...rest) => {
    if (col === BROW || col === LIP) {
      const p = g.attributes.position;
      let mx = 0; for (let i = 0; i < p.count; i++) mx += p.getX(i) / p.count;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (col === LIP ? p.getX(i) * 0.2 : mx > 0 ? 0.065 : -0.014));
    }
    add(j, g, col, ...rest);
  };
  face(sly, { skin: SKIN, iris: 0x5a8aa8, brow: BROW, lash: 0x24140c, lid: 0.34, slant: 0.28, thick: 1.15, size: 0.93, smile: 0.55, lip: LIP });
  add = thin(add);
  cap(add, HAIR, { edge: (a) => lerp(0.66, -0.6, ss(0.75, 1.5, a)), thick: 0.065, n: 11 });
  for (const [el, n, from] of [[-0.4, 5, 1.9], [-0.04, 6, 1.55], [0.3, 7, 1.25]]) for (let i = 0; i < n; i++) curl(add, lerp(from, TAU - from, i / (n - 1)), el, 0.065);
  for (const x of [-0.45, 0, 0.45]) curl(add, x, 0.62, 0.05);
  beard(add, HAIR, { drop: 0.09, full: 0.065, n: 6, stache: 0 });
  stache(add);
  hat(add);

  // áo kem ngắn, giáp da che ngực
  bodice(add, CREAM, { y1: 1.23 });
  skirt(add, CREAM, CREAM_LO, { r0: 0.31, r1: 0.45, y0: 0.62, y1: 0.28, n: 9, hem: 0xb0704a, hemH: 0.045 });
  add('chest', body(0.04, 0.8, 0.68, 1.12), (p) => tint(LEATHER, lerp(0.8, 1.15, ss(0.68, 1.12, p[1]))), O, undefined, 1, hide);
  add('chest', hoop(1.12, 0.045, 0.02), GOLD, O, undefined, 1, metal);
  add('chest', hoop(0.69, 0.045, 0.022), LEATHER_LO, O, undefined, 1, hide);
  add('chest', limb([[-0.3, 1.13, 0.17], [-0.05, 0.97, 0.335], [0.22, 0.74, 0.27]], 0.036, { n: 16, k: 7, flat: [1, 0.6] }), LEATHER_LO, O, undefined, 1, hide);
  for (const t of [-0.17, 0, 0.16]) add('chest', stud(0.02), GOLD_HI, [t, 0.93 - t * 0.75, 0.355 - Math.abs(t) * 0.25], undefined, [1, 1, 0.6], metal);
  belt(add, LEATHER_LO, { y: 0.62, k: 0.04, r: 0.042, buckle: GOLD_HI, stone: 0x40e0e0 });
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * TAU, s = Math.sin(a), x = s * 0.4, z = Math.cos(a) * 0.35;
    add('hips', limb([[x * 0.86, 0.58, z * 0.86], [x, 0.5, z * 1.02], [x * 1.07, 0.4, z * 1.09]], (t) => 0.06 * (t >= 1 ? 0.35 : 1), { n: 6, k: 8, flat: [1, 0.25] }), i % 2 ? LEATHER : LEATHER_LO, O, undefined, 1, { ...hide, bind: { joint: `upperleg.${s > 0 ? 'l' : 'r'}`, mix: (p) => 0.65 * ss(0.58, 0.38, p.y) } });
  }

  // áo choàng ngọc viền sóng, vắt qua vai
  cape(add, TEAL, TEAL_LO, { w0: 0.32, w1: 0.5, y0: 1.23, y1: 0.2, trim: GOLD_HI, folds: 9 });
  add('chest', limb([[-0.3, 1.16, 0.18], [-0.31, 1.25, -0.04], [-0.14, 1.23, -0.23], [0.14, 1.23, -0.23], [0.31, 1.25, -0.04], [0.3, 1.16, 0.18]], (t) => 0.068 + 0.012 * Math.sin(t * 38), { n: 26, k: 8 }), TEAL, O, undefined, 1, cloth);
  for (const s of [1, -1]) { add('chest', stud(0.055), GOLD_HI, [s * 0.3, 1.15, 0.21], undefined, [1, 1, 0.6], metal); add('chest', gem(0.028), 0x40e8e8, [s * 0.302, 1.152, 0.25], undefined, 1, gloss); }
  const wave = Array.from({ length: 97 }, (_, i) => { const x = 1 - i / 48, f = Math.sin(x * 9 + 0.6) * 0.6 + Math.sin(x * 9 * 1.73 - 1) * 0.3, v = 0.83 + 0.028 * Math.sin(i * 0.52); return [x * lerp(0.32, 0.5, ss(0, 0.9, v)), lerp(1.23, 0.2, v) + 0.02 * Math.cos(x * 9 + 0.6) * ss(0.7, 1, v) - 0.05 * x * x * (1 - v), -lerp(0.3, 0.46, ss(0, 0.8, v)) - 0.05 * f * (0.25 + v) + 0.2 * x * x * (1 - 0.35 * v) - 0.012]; });
  add('chest', limb(wave, 0.014, { n: 64, k: 4 }), 0xf4ecd0, O, undefined, 1, { ...cloth, bind: { joint: 'hips', mix: (p) => ss(1.1, 0.45, p.y) } });

  // ống tên chéo sau lưng
  const q = { m: new THREE.Matrix4().makeTranslation(-0.02, 0.98, -0.52).multiply(new THREE.Matrix4().makeRotationZ(0.62)) };
  add('chest', turned([[0.001, -0.34], [0.095, -0.32], [0.12, 0.3], [0.13, 0.33], [0.105, 0.33]], 16), LEATHER, O, undefined, 1, { ...q, ...hide });
  for (const y of [-0.24, 0.02, 0.29]) add('chest', ring(0.108 + y * 0.03, 0.019, 'y', 18, 5), GOLD, [0, y, 0], undefined, 1, { ...q, ...metal });
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.045, z = (i % 2) * 0.06 - 0.03, y = 0.5 + ((i * 2) % 3) * 0.045;
    add('chest', limb([[x * 0.7, 0.25, z], [x, y + 0.1, z]], 0.012, { n: 3, k: 5 }), 0xd8b98a, O, undefined, 1, { ...q, ...hide });
    for (const a of [0, 2.1, 4.2]) add('chest', surf(2, 5, (u, v) => { const w = (u) * 0.055 * Math.sin(Math.PI * Math.min(1, v * 0.85 + 0.12)); return [x + Math.sin(a + i) * w, y + 0.14 - v * 0.17 - u * 0.03, z + Math.cos(a + i) * w]; }), i % 2 ? 0x30c8c8 : 0xf8f0dc, O, undefined, 1, { ...q, ...cloth, two: 0x708890 });
  }

  for (const s of [1, -1]) {
    arm(add, s, SKIN, 1.02); fist(add, s, SKIN);
    sleeve(add, s, CREAM, CREAM_LO, { x1: 0.4, r0: 0.16, r1: 0.168, folds: 5, trim: TEAL });
    bracer(add, s, LEATHER, { edge: GOLD });
    leg(add, s, SKIN); sandals(add, s, SKIN, HIDE, { to: 0.28, turns: 3 });
  }
  // cuộn dây thừng và bình đất bên hông
  for (let i = 0; i < 4; i++) add('hips', ring(0.115 - i * 0.008, 0.026, 'z', 22, 6), i % 2 ? ROPE : 0xc49a5a, [-0.43 - i * 0.012, 0.45 - i * 0.006, 0.12 + (i % 2) * 0.02], [0, -1.1 + i * 0.05, 0], 1, hide);
  add('hips', limb([[-0.38, 0.62, 0.12], [-0.44, 0.57, 0.13], [-0.46, 0.5, 0.13]], 0.026, { n: 6, k: 7 }), LEATHER_LO, O, undefined, 1, hide);
  add('hips', turned([[0.001, -0.13], [0.07, -0.12], [0.12, -0.01], [0.105, 0.05], [0.045, 0.11], [0.042, 0.15], [0.068, 0.17], [0.001, 0.17]], 18), 0xcc5c34, [0.42, 0.43, 0.17], undefined, 1, hide);
  add('hips', ring(0.117, 0.014, 'y', 22, 5), 0xf2c890, [0.42, 0.43, 0.17], undefined, 1, hide);
  add('hips', limb([[0.36, 0.61, 0.15], [0.42, 0.6, 0.17]], 0.022, { n: 4, k: 6 }), LEATHER_LO, O, undefined, 1, hide);

  bow(add, hand('l'), 0xa0582c, { L: 1.0, deep: 0.34, r: 0.044, tip: GOLD_HI, wrap: TEAL });
}
