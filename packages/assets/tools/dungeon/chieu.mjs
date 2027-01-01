// Đồ của chiêu, nạp theo tướng: ngựa gỗ và bẫy của Odysseus, thú của Circe. Toạ độ: mét, Y lên, mặt trước +Z, gốc ở tâm đáy.
// Chân thú là một node riêng, gốc ở khớp hông; bốn khớp ghi ở `extras.hips` của node thân (trái trước, phải trước, trái sau, phải sau).
import { ball, box, cyl, gem, kit, lathe, ring, slab, tube } from './greek.mjs';

const part = (fn) => { const { add, out } = kit(); fn((geo, col, p, rot, s, o) => add('', geo, col, p, rot, s, o)); return out; };
const glow = (list) => list.map((e) => ({ ...e, col: [1, 1, 1], glow: 1 }));

// ── Ngựa gỗ: cao 2,2 m, đứng trên sàn bánh xe, cửa bụng bên hông ──
const horse = part((add) => {
  const W = 0xc8904e, W2 = 0xb87c3c, D = 0x7a4e2c, IRON = 0x4a3a34;
  add(box(0.72, 0.68, 1.34), W, [0, 1.07, 0]);
  for (let i = 0; i < 5; i++) add(box(0.76, 0.028, 1.37), D, [0, 0.82 + i * 0.125, 0]);
  for (const z of [-0.55, 0.55]) add(box(0.775, 0.7, 0.07), W2, [0, 1.07, z]);
  // cửa bụng
  for (const s of [1, -1]) {
    add(box(0.04, 0.42, 0.46), 0x3c2618, [s * 0.375, 1.04, 0]);
    for (const z of [-0.14, 0, 0.14]) add(box(0.03, 0.38, 0.11), W2, [s * 0.395, 1.04, z]);
    for (const y of [0.92, 1.17]) add(box(0.035, 0.05, 0.42), IRON, [s * 0.405, y, 0]);
    add(ring(0.04, 0.012, 8, 4), 0xffc84a, [s * 0.43, 1.04, 0.16], [0, Math.PI / 2, 0]);
  }
  for (const x of [-0.25, 0.25]) for (const z of [-0.48, 0.48]) add(box(0.19, 0.58, 0.21), D, [x, 0.5, z]);
  add(box(0.86, 0.1, 1.46), W2, [0, 0.24, 0]);
  for (const x of [-0.46, 0.46]) for (const z of [-0.5, 0.5]) {
    add(cyl(0.2, 0.2, 0.1, 12), 0x5c3a22, [x, 0.2, z], [0, 0, Math.PI / 2]);
    add(ring(0.185, 0.022, 14, 4), IRON, [x * 1.11, 0.2, z], [0, Math.PI / 2, 0]);
    add(cyl(0.05, 0.05, 0.14, 8), 0xffc84a, [x * 1.08, 0.2, z], [0, 0, Math.PI / 2]);
  }
  add(box(0.36, 0.86, 0.46), W, [0, 1.6, 0.66], [0.45, 0, 0]);
  add(box(0.35, 0.37, 0.76), W, [0, 1.96, 1.06], [0.3, 0, 0]);
  add(box(0.37, 0.06, 0.7), D, [0, 1.86, 1.09], [0.3, 0, 0]);
  for (let i = 0; i < 6; i++) add(box(0.11, 0.2, 0.14), D, [0, 1.46 + i * 0.12, 0.4 + i * 0.072], [0.45, 0, 0]);
  for (const s of [1, -1]) {
    add(cyl(0, 0.075, 0.24, 4), D, [s * 0.12, 2.22, 0.9], [-0.1, 0, -s * 0.15]);
    add(ball(0.035, 0), 0x2a1a10, [s * 0.1, 1.86, 1.43]);
  }
  add(tube([[0, 1.3, -0.68], [0, 1.2, -0.92], [0, 0.88, -0.98], [0, 0.6, -0.9]], (t) => 0.09 * (1 - t * 0.6), 10, 6), D);
});
const horseGlow = glow(part((add) => { for (const s of [1, -1]) add(gem(0.065), 0xffffff, [s * 0.185, 2.03, 1.18], undefined, [0.45, 1, 1]); }));

// ── Bẫy dây: vòng thừng đường kính 2,2 m, hai cọc, thấp hơn 0,25 m ──
const snare = part((add) => {
  const ROPE = 0xf0cc86, ROPE_LO = 0xb88e52, WOOD = 0x8a5a36;
  add(ring(1.06, 0.042, 28, 4), ROPE, [0, 0.05, 0], [Math.PI / 2, 0, 0]);
  add(ring(0.92, 0.02, 24, 3), ROPE_LO, [0, 0.03, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; add(box(0.035, 0.05, 0.13), ROPE_LO, [Math.sin(a) * 1.06, 0.06, Math.cos(a) * 1.06], [0, a + 0.6, 0]); }
  for (const s of [1, -1]) {
    add(cyl(0.065, 0.075, 0.22, 7), WOOD, [s * 1.0, 0.11, 0], [0, 0, -s * 0.12]);
    add(cyl(0.07, 0.07, 0.025, 7), 0xd8a870, [s * 1.013, 0.225, 0], [0, 0, -s * 0.12]);
    add(ring(0.08, 0.024, 8, 3), ROPE, [s * 1.0, 0.13, 0], [Math.PI / 2, 0, 0]);
    add(tube([[s * 0.98, 0.13, 0], [s * 0.65, 0.04, s * 0.22], [s * 0.3, 0.035, -s * 0.06], [0, 0.035, 0]], 0.024, 9, 3), ROPE);
  }
  add(ring(0.16, 0.036, 10, 4), ROPE, [0, 0.045, 0], [Math.PI / 2, 0, 0]);
});

// ── Thú ──
const legPart = (h, r, col, paw) => part((add) => {
  add(cyl(r * 1.15, r * 0.85, h - 0.04, 8), col, [0, -(h - 0.04) / 2, 0]);
  add(ball(r * 1.15, 1), col, [0, 0, 0]);
  add(ball(r * 1.15, 0), paw, [0, -h + r * 0.55, r * 0.35], undefined, [1, 0.6, 1.35]);
});
const hips = (x, y, z0, z1) => [[x, y, z0], [-x, y, z0], [x, y, z1], [-x, y, z1]];

const pig = part((add) => {
  const P = 0xffaab4, P2 = 0xf08894, INK = 0x1c1a22;
  add(ball(0.3, 2), P, [0, 0.4, -0.06], undefined, [0.95, 0.9, 1.15]);
  add(ball(0.22, 2), P, [0, 0.54, 0.24], undefined, [1, 0.94, 0.92]);
  add(cyl(0.1, 0.11, 0.1, 10), P2, [0, 0.5, 0.45], [Math.PI / 2, 0, 0]);
  for (const s of [1, -1]) {
    add(ball(0.022, 0), 0x6b2b36, [s * 0.038, 0.505, 0.505]);
    add(ball(0.032, 1), INK, [s * 0.095, 0.6, 0.425]);
    add(slab([[-0.08, 0], [0.08, 0], [s * 0.04, 0.15]], 0.035, 0.012), P2, [s * 0.14, 0.69, 0.22], [-0.15, 0, -s * 0.5]);
  }
  add(tube([[0, 0.46, -0.38], [0.05, 0.52, -0.46], [-0.04, 0.56, -0.44], [0.01, 0.5, -0.41], [0.05, 0.55, -0.49]], 0.02, 14, 4), P2);
});
const wolf = part((add) => {
  const G = 0xa8aec0, L = 0xe4e8f0, D = 0x6e7488, INK = 0x1c1a22;
  add(ball(0.27, 1), G, [0, 0.62, 0.17], undefined, [0.98, 1.05, 1.15]);
  add(ball(0.22, 1), G, [0, 0.58, -0.22], undefined, [0.95, 0.95, 1.35]);
  add(ball(0.2, 1), L, [0, 0.54, 0.22], undefined, [0.9, 0.9, 1.1]);
  add(ball(0.2, 1), G, [0, 0.87, 0.45], undefined, [1, 0.92, 0.95]);
  add(ball(0.11, 1), L, [0, 0.82, 0.63], undefined, [0.9, 0.75, 1.45]);
  add(ball(0.04, 0), INK, [0, 0.85, 0.79]);
  for (const s of [1, -1]) {
    add(cyl(0, 0.085, 0.2, 4), D, [s * 0.12, 1.08, 0.4], [-0.1, 0, -s * 0.25]);
    add(ball(0.03, 0), 0xffd24a, [s * 0.09, 0.92, 0.62]);
    add(cyl(0, 0.07, 0.18, 4), L, [s * 0.17, 0.79, 0.44], [0, 0, -s * 2]);
  }
  for (let i = 0; i < 5; i++) add(cyl(0, 0.08, 0.17, 4), D, [0, 0.87 - i * 0.035, 0.22 - i * 0.12], [-1, 0, 0]);
  add(tube([[0, 0.62, -0.46], [0, 0.6, -0.62], [0, 0.72, -0.76], [0, 0.88, -0.8]], (t) => 0.06 + 0.07 * Math.sin(t * 2.7), 10, 7), G);
  add(ball(0.06, 0), L, [0, 0.9, -0.8]);
});
const lion = part((add) => {
  const F = 0xf4b848, L = 0xffdc98, M = 0xd87424, M2 = 0xb45418, INK = 0x3a1f1a;
  add(ball(0.34, 1), F, [0, 0.78, 0.18], undefined, [1.05, 1.05, 1.15]);
  add(ball(0.28, 1), F, [0, 0.74, -0.36], undefined, [0.95, 0.95, 1.4]);
  add(ball(0.24, 1), F, [0, 1.1, 0.62], undefined, [1, 0.94, 0.92]);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + k * 0.22, x = Math.sin(a), y = Math.cos(a), r = 0.22 - k * 0.01;
    add(slab([[-0.085, 0], [0.085, 0], [0.04, 0.17], [0, 0.25 + 0.04 * (i % 2)], [-0.04, 0.17]], 0.07, 0), k ? M2 : M, [x * r, 1.08 + y * r, 0.54 - k * 0.14], [-0.3 - k * 0.2, 0, -a, 'ZYX']);
  }
  add(ball(0.13, 1), L, [0, 1.02, 0.83], undefined, [1.1, 0.75, 0.9]);
  add(ball(0.05, 0), INK, [0, 1.07, 0.94], undefined, [1.3, 0.8, 0.7]);
  for (const s of [1, -1]) {
    add(ball(0.032, 0), INK, [s * 0.1, 1.18, 0.82]);
    add(ball(0.075, 1), F, [s * 0.2, 1.33, 0.62], undefined, [1, 1, 0.5]);
  }
  add(tube([[0, 0.82, -0.72], [0, 0.66, -0.92], [0, 0.72, -1.08], [0, 0.96, -1.1]], 0.04, 12, 6), F);
  add(ball(0.09, 0), M2, [0, 1.0, -1.1], undefined, [1, 1.35, 1]);
});

export const HIPS = { pig: hips(0.16, 0.25, 0.14, -0.24), wolf: hips(0.17, 0.5, 0.25, -0.34), lion: hips(0.23, 0.62, 0.27, -0.5) };
const beast = (name, body, leg) => [{ name: `${name}_body`, pieces: body, extras: { hips: HIPS[name] } }, { name: `${name}_leg`, pieces: leg }];
export const ODYSSEUS = [{ name: 'horse', pieces: horse }, { name: 'horse_glow', pieces: horseGlow }, { name: 'snare', pieces: snare }];
export const CIRCE = [
  ...beast('pig', pig, legPart(0.25, 0.062, 0xf08894, 0x8a4450)),
  ...beast('wolf', wolf, legPart(0.5, 0.072, 0xa8aec0, 0xe4e8f0)),
  ...beast('lion', lion, legPart(0.62, 0.095, 0xf4b848, 0xffdc98)),
];
