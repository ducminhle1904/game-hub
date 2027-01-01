// Lính xương nặn mới: sọ có hốc mắt, gò má, hàm răng; lồng ngực, xương tay chân có đầu khớp; khăn rách, giáp vai gỉ, đao mẻ.
// Cùng bộ khớp và toạ độ dáng nghỉ với sculpt.mjs, nên mọi clip đang có dùng được ngay.
import * as THREE from 'three';
import { MATTER } from './polish.mjs';
import { capsule, lerp, limb, ss, surf, tint } from './sculpt.mjs';

export const BONE = 0xf0e4c8, OLD = 0xb08c5c, O = [0, 0, 0], bone = { matter: MATTER.bone }, cloth = { matter: MATTER.cloth }, steel = { matter: MATTER.metal }, hide = { matter: MATTER.leather };
const B = (x, s) => Math.exp(-(x / s) * (x / s));
/** xương ngả nâu dần xuống dưới và ở đầu khớp */
export const aged = (y0, y1) => (p) => { const a = new THREE.Color(BONE), b = new THREE.Color(OLD), k = ss(y1, y0, p[1]); return [lerp(a.r, b.r, k), lerp(a.g, b.g, k), lerp(a.b, b.b, k)]; };
const C = [0, 1.78, 0];
export function cranium(az, el, k = 0) {
  const d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], low = ss(0.05, -0.95, d[1]), f = ss(0, 0.5, d[2]);
  const G = (a, e, sa, se) => B(az - a, sa) * B(el - e, se), two = (a, e, sa, se) => G(a, e, sa, se) + G(-a, e, sa, se);
  const hole = 0.17 * two(0.37, -0.1, 0.19, 0.19) + 0.09 * G(0, -0.37, 0.075, 0.1);
  const h = k + 0.05 * two(0.4, 0.17, 0.3, 0.08) + 0.065 * two(0.72, -0.36, 0.2, 0.13) + 0.05 * G(0, -0.62, 0.3, 0.16) - 0.03 * two(1.25, -0.05, 0.3, 0.25) + 0.03 * B(Math.PI - Math.abs(az), 0.7) * B(el - 0.1, 0.5) - hole * f;
  return [d[0] * (0.445 * (1 - 0.34 * low) + h), C[1] + d[1] * (0.45 - 0.1 * low + h), d[2] * (0.455 * (1 - 0.16 * low) + h), hole];
}
/** xương dài hai đầu phình */
export const long = (a, b, r, n = 5) => limb([a, [0, 1, 2].map((k) => (a[k] + b[k]) / 2), b], (t) => r * (0.62 + 0.55 * (B(t - 0.07, 0.11) + B(t - 0.93, 0.11))) * (t <= 0 || t >= 1 ? 0.35 : 1), { n, k: 4 });
/** núm tròn: hai mươi mặt bóng mượt là đủ, chỗ to hoặc nhìn gần thì d = 1 */
export const knob = (r, d = 0) => { const g = new THREE.IcosahedronGeometry(r, d); g.userData.crease = 180; return g; };

/** Hàm dưới: bản xương dẹt ôm dưới gò má, hai nhánh sau dâng lên chui vào sọ, cằm nhô; răng dưới mọc sát răng trên. shade(p) = độ tối thêm (bóng mũ) */
export function mandible(add, { shade = () => 1, teeth = 6 } = {}) {
  const skin = aged(1.24, 1.44);
  const A = 1.95, at = (az) => { const t = Math.abs(az) / A; return [Math.sin(az) * lerp(0.2, 0.25, t), 1.335 + 0.2 * ss(0.45, 1, t), 0.045 + Math.cos(az) * 0.265 + 0.02 * B(az, 0.35), lerp(0.05, 0.1, ss(0.4, 1, t))]; };
  add('head', surf(10, 5, (u, v) => { const az = (u * 2 - 1) * A, [x, y, z, h] = at(az), e = v * 6.2832, n = Math.cos(e) * 0.036; return [x + Math.sin(az) * n, y - Math.sin(e) * h, z + Math.cos(az) * n]; }), (p) => skin(p).map((x) => x * shade(p)), O, undefined, 1, bone);
  for (let i = 0; i < teeth; i++) { const a = (i - (teeth - 1) / 2) * 0.24, [x, y, z] = at(a); add('head', capsule([[x, y + 0.03, z], [x * 1.02, y + 0.085, z + 0.004]], 0.03, { n: 2, k: 4, cap: 0.3 }), i === 1 ? OLD : 0xfff4dc, O, undefined, 1, bone); }
}

/** Bộ xương trần: sọ, hàm, lồng ngực, tay chân. Quái nào cũng khoác đồ riêng lên đây. wraps: màu băng da cổ tay, null = bỏ. */
export function skeleton(add, { wraps = 0x6a4630 } = {}) {
  const skin = aged(1.35, 1.75);
  // ── sọ ──
  add('head', surf(20, 14, (u, v) => { const s = u * 2 - 1; return cranium(Math.PI * (0.46 * s + 0.54 * s ** 3), Math.PI * (0.5 - v)).slice(0, 3); }, { wrap: true }), (p) => {
    const az = Math.atan2(p[0], p[2]), el = Math.atan2(p[1] - C[1], Math.hypot(p[0], p[2])), dark = Math.min(1, cranium(az, el)[3] * 9), c = skin(p);
    return c.map((x, i) => x * (1 - dark * [0.8, 0.88, 0.9][i]));
  }, O, undefined, 1, bone);
  for (const s of [1, -1]) add('head', knob(0.074), 0xffffff, [s * 0.147, 1.735, 0.3], undefined, [1, 0.92, 0.7], { matter: MATTER.glow });
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.155, [x, , z] = cranium(a, -0.72, 0.012); add('head', capsule([[x, 1.475, z * 1.0], [x * 1.03, 1.4, z * 1.02]], 0.036, { n: 2, k: 5, cap: 0.3, flat: [1, 0.8] }), i === 4 ? OLD : 0xfff4dc, O, undefined, 1, bone); }
  // vết nứt và miếng vá thép
  for (const P of [[[0.5, 1.2], [0.62, 0.95], [0.42, 0.78], [0.6, 0.55], [0.5, 0.4]], [[0.62, 0.95], [0.9, 0.85], [1.02, 0.66]]]) add('head', limb(P.map(([a, e]) => cranium(a, e, 0.002).slice(0, 3)), (t) => 0.013 * (1 - t * 0.6), { n: 5, k: 3 }), 0x4a3424, O, undefined, 1, cloth);
  mandible(add);
  // ── thân ──
  for (let i = 0; i < 6; i++) add(i < 3 ? 'hips' : 'chest', knob(0.062), aged(0.4, 1.2), [0, 0.5 + i * 0.125, -0.05 - 0.03 * Math.sin(i * 0.6)], undefined, [1, 0.8, 1], bone);
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) {
    const y = 1.08 - i * 0.105, w = [0.235, 0.27, 0.262, 0.215][i], z = [0.18, 0.215, 0.2, 0.15][i];
    add('chest', limb([[0, y + 0.03, -0.11], [s * w * 0.72, y + 0.035, -0.12], [s * w, y, 0.03], [s * w * 0.72, y - 0.045, z * 0.86], [s * 0.05, y - 0.06, z]], (t) => 0.036 * (1 - 0.3 * t), { n: 5, k: 4 }), aged(0.66, 1.05), O, undefined, 1, bone);
  }
  add('chest', capsule([[0, 1.1, 0.17], [0, 0.95, 0.225], [0, 0.78, 0.19]], (t) => 0.045 - 0.014 * t, { n: 3, k: 5 }), BONE, O, undefined, 1, bone);
  for (const s of [1, -1]) add('chest', long([s * 0.03, 1.135, 0.16], [s * 0.27, 1.16, 0.02], 0.04), BONE, O, undefined, 1, bone);
  add('hips', surf(12, 4, (u, v) => { const a = (u * 2 - 1) * Math.PI, y = lerp(0.56, 0.4, v), r = 0.15 + 0.1 * Math.sin(v * 2.2 + 0.5), w = 1 + 0.25 * Math.abs(Math.sin(a)); return [Math.sin(a) * r * w, y + 0.035 * Math.abs(Math.sin(a)) * (1 - v), Math.cos(a) * r * 0.82]; }, { wrap: true }), aged(0.36, 0.6), O, undefined, 1, bone);
  // ── tay chân ──
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r', at = (x, y = 1.107, z = 0) => [s * x, y, z];
    add(`upperarm.${q}`, long(at(0.21), at(0.45), 0.062), BONE, O, undefined, 1, bone);
    add(`lowerarm.${q}`, long(at(0.46, 1.13), at(0.72, 1.125), 0.046), BONE, O, undefined, 1, bone); add(`lowerarm.${q}`, long(at(0.46, 1.08), at(0.72, 1.085), 0.04), OLD, O, undefined, 1, bone);
    add(`hand.${q}`, knob(0.075), BONE, at(0.79, 1.107), undefined, [1, 0.75, 1.15], bone);
    for (let i = 0; i < 4; i++) { const z = 0.075 - i * 0.05; add(`hand.${q}`, capsule([at(0.83, 1.135, z), at(0.935, 1.12, z), at(0.96, 1.05, z), at(0.925, 0.99, z), at(0.875, 0.985, z)], 0.034, { n: 4, k: 3 }), i % 2 ? BONE : 0xe2d2ae, O, undefined, 1, bone); }
    add(`hand.${q}`, capsule([at(0.78, 1.07, 0.075), at(0.82, 1.01, 0.11), at(0.885, 0.985, 0.08)], 0.036, { n: 3, k: 3 }), BONE, O, undefined, 1, bone);
    const x = s * 0.171;
    add(`upperleg.${q}`, long([x, 0.5, 0], [x, 0.3, 0.01], 0.07), BONE, O, undefined, 1, bone); add(`lowerleg.${q}`, long([x, 0.29, 0.005], [x, 0.1, -0.015], 0.06), BONE, O, undefined, 1, bone);
    add(`lowerleg.${q}`, knob(0.055), BONE, [x, 0.3, 0.05], undefined, [1, 1, 0.7], bone);
    add(`foot.${q}`, knob(0.075), OLD, [x, 0.06, -0.05], undefined, [0.95, 0.8, 1.15], bone);
    for (let i = 0; i < 3; i++) { const e = (i - 1) * 0.062; add(`foot.${q}`, capsule([[x + e * 0.5, 0.085, -0.02], [x + e, 0.085, 0.1], [x + e * 1.35, 0.035, 0.25 - Math.abs(i - 1) * 0.035]], (t) => 0.036 - 0.006 * t, { n: 3, k: 4 }), BONE, O, undefined, 1, { ...bone, bind: { joint: `toes.${q}`, mix: (p) => ss(0.07, 0.15, p.z) } }); }
    if (wraps !== null) add(`lowerarm.${q}`, limb([at(0.56), at(0.7)], (t) => 0.074 + 0.006 * Math.sin(t * 22), { n: 2, k: 7 }), wraps, O, undefined, 1, hide);
  }
}

/** thân chung cho quái tự gắn đồ bằng code ở client (Thợ Kéo Chài, Mõ Canh, bóng dài...) */
export const bare = (add) => skeleton(add);

export function minion(add, hand) {
  const CLOTH = 0xa8323e, CLOTH_LO = 0x541820, RUST = 0x8a7468, EDGE = 0xb9c2cc;
  skeleton(add);
  // khăn đỏ buộc chéo đầu, hai đuôi rách: nhìn từ trên xuống vẫn nhận ra lính thường
  const wrap = (az) => 0.5 + 0.2 * Math.cos(az - 0.7);
  add('head', surf(18, 3, (u, v) => { const a = (u * 2 - 1) * Math.PI, e = v * 2 - 1; return cranium(a, wrap(a) - e * 0.13, 0.046 - 0.03 * Math.abs(e) ** 3 + 0.006 * Math.sin(a * 9 + e * 3)).slice(0, 3); }, { wrap: true }), (p) => tint(CLOTH, 0.72 + 0.4 * ss(1.85, 2.15, p[1])), O, undefined, 1, cloth);
  const K = cranium(2.7, wrap(2.7), 0.04); add('head', knob(0.06), CLOTH, K.slice(0, 3), undefined, [1, 0.9, 0.9], cloth);
  for (const [dx, dy] of [[0.1, -0.3], [-0.06, -0.38]]) add('head', limb([[K[0], K[1], K[2]], [K[0] + dx * 0.7, K[1] + dy * 0.4, K[2] - 0.13], [K[0] + dx, K[1] + dy, K[2] - 0.12]], (t) => 0.05 * (0.6 + t) * (t >= 1 ? 0.2 : 1), { n: 4, k: 4, flat: [1, 0.3] }), CLOTH, O, undefined, 1, cloth);
  // ── đồ mặc: khăn rách quanh cổ, khố, dây lưng, giáp vai gỉ một bên ──
  add('chest', limb([[0, 1.15, 0.24], [-0.24, 1.17, 0.12], [-0.27, 1.2, -0.1], [0, 1.21, -0.22], [0.27, 1.2, -0.1], [0.24, 1.17, 0.12], [0.02, 1.13, 0.25]], (t) => 0.072 + 0.016 * Math.sin(t * 31), { n: 14, k: 5 }), CLOTH, O, undefined, 1, cloth);
  const rag = (joint, x0, w, y0, y1, z0, z1, teeth, k) => add(joint, surf(5, 4, (u, v) => { const x = (u * 2 - 1) * k, cut = [0, 0.05, 0.015, 0.07, 0.03][Math.round(u * 5) % 5] * teeth; return [x0 + x * w * (1 - 0.15 * v), lerp(y0, y1 + cut, v), lerp(z0, z1, v) + 0.022 * Math.sin(u * 15) * v]; }), (p) => tint(CLOTH, lerp(0.55, 1.1, ss(y1, y0, p[1]))), O, undefined, 1, { ...cloth, two: CLOTH_LO });
  rag('hips', 0, 0.17, 0.53, 0.2, 0.225, 0.27, 1, 1); rag('hips', 0, 0.2, 0.53, 0.17, -0.2, -0.27, 1, -1); rag('chest', -0.1, 0.17, 1.18, 0.66, -0.24, -0.36, 1.4, -1);
  add('hips', surf(12, 4, (u, v) => { const a = (u * 2 - 1) * Math.PI, b = v * 6.2832, r = Math.cos(b) * 0.022; return [Math.sin(a) * (0.255 + r), 0.545 - Math.sin(b) * 0.042, Math.cos(a) * (0.215 + r)]; }, { wrap: true }), 0x5a3a28, O, undefined, 1, hide);
  add('hips', knob(0.055), RUST, [0, 0.545, 0.238], undefined, [1.1, 1, 0.5], steel);
  const dome = (x0, x1, r, c) => add('upperarm.l', surf(8, 3, (u, v) => { const a = lerp(-0.35, Math.PI + 0.35, u), k = r * Math.sqrt(Math.max(0.03, 1 - ((1 - v) * 0.93) ** 2)); return [lerp(x0, x1, v), 1.12 + Math.sin(a) * k, Math.cos(a) * k]; }), c, O, undefined, 1, { ...steel, two: 0x3a302c });
  dome(0.13, 0.31, 0.185, RUST); dome(0.24, 0.4, 0.165, 0x75645a);
  for (let i = 0; i < 3; i++) { const a = lerp(0.7, Math.PI - 0.7, i / 2); add('upperarm.l', limb([[0.25, 1.12 + Math.sin(a) * 0.165, Math.cos(a) * 0.165], [0.29, 1.12 + Math.sin(a) * 0.3, Math.cos(a) * 0.27]], (t) => 0.04 * (1 - t) + 0.002, { n: 1, k: 5 }), EDGE, O, undefined, 1, steel); }
  // ── đao cong mẻ lưỡi ──
  const h = hand('r'), w = { m: h.m.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(1.5, 1.08, 1.25)) };
  add(h.j, limb([[0, -0.17, 0], [0, 0.17, 0]], (t) => 0.036 + 0.006 * Math.sin(t * 40), { n: 3, k: 5 }), 0x5a3a28, O, undefined, 1, { ...w, ...hide });
  add(h.j, knob(0.052), RUST, [0, -0.19, 0], undefined, 1, { ...w, ...steel });
  add(h.j, capsule([[-0.13, 0.2, 0], [0, 0.175, 0], [0.15, 0.215, 0]], 0.036, { n: 4, k: 5 }), RUST, O, undefined, 1, { ...w, ...steel });
  const chip = (t) => 0.034 * (B(t - 0.3, 0.022) + B(t - 0.56, 0.03) + 0.7 * B(t - 0.74, 0.018));
  add(h.j, surf(6, 13, (u, v) => {
    // vòng quanh lưỡi: sống dày phía -X, mép mài phía +X
    const t = 1 - v, a = -u * 6.2832, c = Math.cos(a), z = Math.sin(a), bend = 0.16 * t * t, sharp = 0.075 + 0.075 * Math.sin(t * 2.5) - chip(t), back = 0.055 - 0.03 * ss(0.7, 1, t), tip = 1 - ss(0.86, 1, t);
    return [bend + (c > 0 ? c * lerp(0.0, sharp, tip) : c * back * lerp(0.1, 1, tip)), 0.21 + t * 0.92, Math.sign(z) * Math.abs(z) ** 1.3 * 0.024 * lerp(0.3, 1, tip)];
  }, { wrap: true, crease: 50 }), (p) => (p[0] - 0.16 * ((p[1] - 0.21) / 0.92) ** 2 > 0.045 ? EDGE : tint(0x85787a, 0.9)), O, undefined, 1, { ...w, ...steel });
}
