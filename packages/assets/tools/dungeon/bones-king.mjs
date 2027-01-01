// Vua Xương (trùm): vương miện vàng cao nạm ngọc sáng, sọ nứt ánh tím, giáp đen viền vàng, vai gai xương, áo choàng tím lót lông dài chạm đất, rìu nghi lễ.
import * as THREE from 'three';
import { cranium, knob } from './bones.mjs';
import { O, IVORY, bone, cloth, gem, glow, hide, limbs, skull, spike, steel } from './bones-shooter.mjs';
import { blade } from './bones-brute.mjs';
import { capsule, lerp, limb, ss, surf, tint } from './sculpt.mjs';

const GOLD = 0xf0b43c, GOLD_LO = 0x9a6420, BLACK = 0x35304a, PU = 0x6a2a9a, PU_LO = 0x22083a, MAGIC = 0xc66bff, ROSE = 0xff5a8a, FUR = 0xf4ecf8, BONE2 = 0xe8dcc0;
const ball = (r) => knob(r, 1);

export default function king(add, hand) {
  skull(add, { eye: 0xd27aff, nu: 28, nv: 18, angry: 0.38, shade: (p) => 1 - 0.3 * ss(1.84, 2.0, p[1]) });
  // mày xương gồ lên cho sọ rắn
  for (const s of [1, -1]) {
    add('head', limb([[0.04, 1.825], [0.17, 1.87], [0.3, 1.86]].map(([x, y]) => [s * x, y, Math.sqrt(0.215 - x * x * 0.9 - (y - 1.78) ** 2) - 0.012]), (t) => 0.035 * (1 - 0.6 * t), { n: 5, k: 7, flat: [1, 1] }), 0xc8b698, O, undefined, 1, bone);
  }
  // vết nứt phát sáng tím
  for (const P of [[[0.25, 0.75], [0.42, 0.52], [0.3, 0.38], [0.45, 0.22]], [[0.42, 0.52], [0.68, 0.42], [0.75, 0.25]], [[-0.55, -0.15], [-0.72, -0.3], [-0.62, -0.5]], [[-1.9, 0.6], [-2.1, 0.3], [-1.85, 0.05], [-2.05, -0.2]]]) add('head', limb(P.map(([a, e]) => cranium(a, e, 0.006).slice(0, 3)), (t) => 0.016 * (1 - t * 0.7), { n: 8, k: 3 }), MAGIC, O, undefined, 1, glow);
  // ── vương miện ──
  const CY = 2.1, CR = 0.4, cp = (a, y, r = CR) => [Math.sin(a) * r, y + 0.04 * Math.cos(a), Math.cos(a) * r];
  add('head', surf(28, 3, (u, v) => { const a = u * Math.PI * 2; return cp(a, lerp(CY + 0.18, CY - 0.06, v), CR + [0.035, 0, 0.005, 0.03][Math.round(v * 3)]); }, { wrap: true }), (p) => tint(GOLD, lerp(0.75, 1.15, ss(2.0, 2.25, p[1]))), O, undefined, 1, { ...steel, two: GOLD_LO });
  for (const y of [CY - 0.05, CY + 0.18]) add('head', limb(Array.from({ length: 29 }, (_, i) => cp((i / 28) * Math.PI * 2, y, CR + 0.035)), 0.028, { n: 32, k: 5 }), 0xffd886, O, undefined, 1, steel);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, tall = i % 2 ? 0.22 : i === 0 ? 0.6 : 0.44, w = i % 2 ? 0.06 : 0.1;
    add('head', limb([cp(a, CY + 0.17), cp(a, CY + 0.17 + tall * 0.55, CR + 0.035), cp(a, CY + 0.17 + tall, CR + 0.14)], (t) => w * (1 - t) ** 0.8 + 0.003, { n: 4, k: 4, crease: 30, flat: [1, 1] }), GOLD, O, undefined, 1, steel);
    if (!(i % 2)) add('head', ball(0.032), 0xffd886, cp(a, CY + 0.17 + tall, CR + 0.14), undefined, 1, steel);
    add('head', gem(i % 2 ? 0.05 : 0.075), i === 0 ? ROSE : i % 2 ? MAGIC : ROSE, cp(a, CY + 0.06, CR + 0.04), [0, a, 0], [1, 1.25, 0.7], glow);
  }
  // ── giáp ngực đen vàng ──
  const R = [0.22, 0.4, 0.37, 0.26], torso = (u, v, k = 0) => { const a = (u * 2 - 1) * Math.PI, r = R[Math.round(v * 3)] + k; return [Math.sin(a) * r, lerp(1.26, 0.66, v), Math.cos(a) * r * 0.72]; };
  add('chest', surf(20, 3, torso, { wrap: true, crease: 55 }), (p) => tint(BLACK, lerp(0.7, 1.25, ss(0.75, 1.2, p[1]))), O, undefined, 1, steel);
  for (const v of [0.34, 1]) add('chest', limb(Array.from({ length: 25 }, (_, i) => torso(i / 24, v, 0.008)), 0.028, { n: 28, k: 5 }), GOLD, O, undefined, 1, steel);
  for (const s of [1, -1]) {
    add('chest', limb([[s * 0.28, 1.2, 0.14], [s * 0.18, 1.05, 0.27], [s * 0.02, 0.76, 0.26]], 0.032, { n: 8, k: 5 }), GOLD, O, undefined, 1, steel);
    add('chest', limb([[s * 0.34, 0.92, 0.17], [s * 0.2, 0.84, 0.25], [s * 0.08, 0.86, 0.28]], 0.02, { n: 5, k: 4 }), GOLD, O, undefined, 1, steel);
  }
  add('chest', ball(0.12), MAGIC, [0, 0.98, 0.31], undefined, [1, 1.1, 0.65], glow);
  const ringGeo = new THREE.TorusGeometry(0.14, 0.032, 6, 18); ringGeo.userData.crease = 180;
  add('chest', ringGeo, GOLD, [0, 0.98, 0.31], undefined, [1, 1.1, 1], steel);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add('chest', spike([Math.sin(a) * 0.16, 0.98 + Math.cos(a) * 0.17, 0.31], [Math.sin(a) * 0.27, 0.98 + Math.cos(a) * 0.28, 0.27], 0.042, 4), GOLD, O, undefined, 1, steel); }
  // ── vai: giáp đen viền vàng, sọ nhỏ, gai xương ──
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r', dome = (u, v) => { const a = lerp(-0.45, Math.PI + 0.45, u), x = lerp(0.2, 0.56, v), r = 0.27 * Math.sqrt(1 - ((1 - v) * 0.85) ** 2); return [s * x, 1.11 + Math.sin(a) * r, Math.cos(a) * r * s]; };
    add(`upperarm.${q}`, surf(12, 4, dome, { crease: 60 }), BLACK, O, undefined, 1, { ...steel, two: PU_LO });
    for (const v of [0.6, 1]) add(`upperarm.${q}`, limb(Array.from({ length: 13 }, (_, i) => dome(i / 12, v)), v === 1 ? 0.042 : 0.022, { n: 14, k: 5 }), GOLD, O, undefined, 1, steel);
    for (const [x, a, l, r] of [[0.33, 1.4, 0.44, 0.09], [0.46, 0.75, 0.3, 0.07], [0.46, 2.25, 0.34, 0.07]]) add(`upperarm.${q}`, limb([[s * x, 1.11 + Math.sin(a) * 0.23, Math.cos(a) * 0.23], [s * (x + 0.07), 1.11 + Math.sin(a) * (0.23 + l * 0.6), Math.cos(a) * (0.23 + l * 0.6)], [s * (x + 0.2), 1.11 + Math.sin(a) * (0.23 + l), Math.cos(a) * (0.23 + l)]], (t) => r * (1 - t) + 0.003, { n: 5, k: 6 }), (p) => tint(IVORY, lerp(0.7, 1.05, ss(1.3, 1.7, p[1]))), O, undefined, 1, bone);
  }
  // ── váy giáp và đai ──
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r', bind = { joint: `upperleg.${q}`, mix: (v) => 0.55 * ss(0.6, 0.12, v.y) * Math.min(1, Math.abs(v.x) / 0.22 + 0.25) };
    const robe = (u, v) => { const a = s * lerp(0, Math.PI, s > 0 ? u : 1 - u), y = lerp(0.72, 0.12, v), r = lerp(0.3, 0.47, v) * (1 + 0.07 * Math.cos(a * 9) * v); return [Math.sin(a) * r, y, Math.cos(a) * r * 0.82]; };
    add('hips', surf(12, 3, robe), (p) => tint(PU, lerp(0.45, 0.9, ss(0.15, 0.7, p[1]))), O, undefined, 1, { ...cloth, two: PU_LO, bind });
    add('hips', limb(Array.from({ length: 13 }, (_, i) => robe(i / 12, 0.97)), 0.026, { n: 12, k: 4 }), GOLD, O, undefined, 1, { ...steel, bind });
  }
  add('hips', surf(20, 2, (u, v) => { const a = u * Math.PI * 2, r = [0.31, 0.34, 0.32][Math.round(v * 2)]; return [Math.sin(a) * r, lerp(0.76, 0.6, v), Math.cos(a) * r * 0.82]; }, { wrap: true }), GOLD, O, undefined, 1, steel);
  add('hips', ball(0.085), IVORY, [0, 0.68, 0.29], undefined, [1, 0.95, 0.7], bone);
  for (const s of [1, -1]) add('hips', gem(0.026), MAGIC, [s * 0.034, 0.695, 0.35], undefined, 1, glow);
  add('hips', surf(3, 4, (u, v) => { const x = (u * 2 - 1) * lerp(0.13, 0.1, v); return [x, lerp(0.62, 0.14, v) - (v === 1 && u > 0.2 && u < 0.8 ? 0.08 : 0), lerp(0.28, 0.43, v)]; }), BLACK, O, undefined, 1, { ...cloth, two: PU_LO });
  for (const s of [1, -1]) add('hips', limb([[s * 0.135, 0.62, 0.285], [s * 0.12, 0.38, 0.36], [s * 0.105, 0.13, 0.435]], 0.02, { n: 4, k: 4 }), GOLD, O, undefined, 1, steel);
  limbs(add, { k: 1.3, wraps: 0x3a2050 });
  // ── áo choàng hoàng gia ──
  const at = (u, v) => { const x = 1 - u * 2, f = Math.sin(x * 11 + 0.6) * 0.6 + Math.sin(x * 19 - 1) * 0.3; return [x * lerp(0.46, 0.9, ss(0, 0.9, v)), lerp(1.3, 0.03, v) - 0.06 * x * x * (1 - v), -lerp(0.3, 0.68, ss(0, 0.85, v)) - 0.07 * f * (0.25 + v) + 0.22 * x * x * (1 - 0.4 * v)]; };
  const bind = { joint: 'hips', mix: (p) => ss(1.1, 0.45, p.y) };
  add('chest', surf(28, 8, at), (p) => tint(PU, lerp(0.6, 1.2, ss(0.05, 1.25, p[1]))), O, undefined, 1, { ...cloth, two: PU_LO, bind });
  for (const u of [0, 1]) add('chest', limb(Array.from({ length: 9 }, (_, i) => at(u, i / 8)), 0.032, { n: 8, k: 5 }), GOLD, O, undefined, 1, { ...steel, bind });
  add('chest', limb(Array.from({ length: 29 }, (_, i) => at(i / 28, 0.9)), 0.028, { n: 30, k: 4 }), GOLD, O, undefined, 1, { ...steel, bind });
  add('chest', limb(Array.from({ length: 29 }, (_, i) => { const p = at(i / 28, 0.985); return [p[0], p[1] + 0.02, p[2] - 0.01]; }), 0.055, { n: 30, k: 6 }), FUR, O, undefined, 1, { ...cloth, bind });
  // huy hiệu vàng giữa lưng
  add('chest', gem(0.14), GOLD, [0, 0.82, at(0.5, 0.39)[2] - 0.02], undefined, [1, 1.35, 0.3], steel);
  add('chest', gem(0.065), MAGIC, [0, 0.82, at(0.5, 0.39)[2] - 0.06], undefined, [1, 1.3, 0.5], glow);
  // cổ lông chồn trắng đốm đen
  const fur = (t) => { const a = lerp(0.85, Math.PI * 2 - 0.85, t); return [Math.sin(a) * 0.4, 1.2 - 0.09 * Math.cos(a), Math.cos(a) * 0.29 - 0.05]; };
  add('chest', limb(Array.from({ length: 21 }, (_, i) => fur(i / 20)), (t, a) => 0.075 * (1 + 0.18 * Math.sin(t * 90) * Math.sin(a * 3)) * Math.min(1, 0.4 + 6 * Math.min(t, 1 - t)), { n: 30, k: 7, crease: 60 }), FUR, O, undefined, 1, cloth);
  for (let i = 1; i < 10; i++) { const p = fur(i / 10), k = 1.22; add('chest', gem(0.027), 0x181020, [p[0] * k, p[1] + 0.03, (p[2] + 0.04) * k - 0.04], undefined, [0.8, 1.6, 0.8], cloth); }
  // ── rìu nghi lễ ──
  const h = hand('r'), p = new THREE.Vector3().setFromMatrixPosition(h.m), w = { m: new THREE.Matrix4().makeTranslation(p.x, p.y, p.z) }, j = h.j;
  const put = (geo, c, o, q = O, rot, s = 1) => add(j, geo, c, q, rot, s, { ...w, ...o });
  put(limb([[0, -0.38, 0], [0, 1.6, 0]], 0.062, { n: 6, k: 7 }), 0x3a2430, hide);
  for (const y of [-0.34, -0.14, 0.16, 0.55, 0.85]) put(limb([[0, y - 0.035, 0], [0, y + 0.035, 0]], 0.085, { n: 1, k: 8, crease: 40 }), GOLD, steel);
  put(ball(0.1), MAGIC, glow, [0, -0.45, 0]);
  for (const s of [1, -1]) {
    blade(add, j, w, s, 1.2, 0.86, { body: 0x524468, edge: 0xd8c4ff });
    put(limb([[s * 0.08, 1.34, 0], [s * 0.3, 1.48, 0], [s * 0.44, 1.72, 0]], (t) => 0.055 * (1 - t) + 0.003, { n: 6, k: 5 }), GOLD, steel);
  }
  put(limb([[0, 0.96, 0], [0, 1.45, 0]], 0.13, { n: 1, k: 8, crease: 40 }), GOLD, steel);
  for (const z of [1, -1]) put(ball(0.095), MAGIC, glow, [0, 1.2, z * 0.12], undefined, [1, 1.2, 0.6]);
  put(spike([0, 1.45, 0], [0, 1.98, 0], 0.11, 4), 0xd8c4ff, steel);
}
