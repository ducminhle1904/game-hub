// Hộ Vệ xương: mũ trụ thép tròn sống đinh, hai sừng ngà có khoen, giáp ngực mẻ, khiên tròn lớn, đao rộng bản.
import * as THREE from 'three';
import { O, STEEL, IRON, LEATHER, IVORY, bone, cloth, gem, hide, limbs, rag, skull, spike, steel } from './bones-shooter.mjs';
import { capsule, lerp, limb, ss, surf, tint } from './sculpt.mjs';

const WOOD2 = 0x6a4430, BLUE = 0x2f5f9a, BLUE_LO = 0x14253f, HORN = 0xf0dba0, BRASS = 0xc9963c;
const B = (x, s) => Math.exp(-(x / s) * (x / s));

export default function guard(add, hand) {
  skull(add, { eye: 0x55d8ff, nv: 11, angry: 0.22, shade: (p) => 1 - 0.4 * ss(1.76, 1.98, p[1]) });
  // ── mũ trụ: chỏm tròn, vành viền, che gáy, sống giữa đóng đinh ──
  const brim = (a) => lerp(1.9, 1.62, ss(1.0, 2.0, Math.abs(a)));
  add('head', surf(18, 5, (u, v) => {
    const a = (u * 2 - 1) * Math.PI, t = v * 1.0, y0 = brim(a), top = 2.38, k = Math.sin((t * Math.PI) / 2), y = y0 + (top - y0) * Math.cos((t * Math.PI) / 2), r = 0.525 * Math.max(0.01, k) ** 0.8;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  }, { wrap: true }), (p) => tint(STEEL, lerp(0.45, 0.82, ss(1.8, 2.35, p[1]))), O, undefined, 1, { ...steel, two: 0x2a3040 });
  add('head', limb(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2 - Math.PI; return [Math.sin(a) * 0.535, brim(a), Math.cos(a) * 0.535]; }), 0.045, { n: 24, k: 4 }), BRASS, O, undefined, 1, steel);
  add('head', limb([-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map((a) => [0, 1.86 + 0.54 * Math.cos(a), 0.53 * Math.sin(a)]), 0.045, { n: 10, k: 5 }), IRON, O, undefined, 1, steel);
  for (const a of [-0.9, -0.3, 0.3, 0.9]) add('head', gem(0.05), BRASS, [0, 1.86 + 0.59 * Math.cos(a), 0.575 * Math.sin(a)], undefined, 1, steel);
  add('head', capsule([[0, 1.98, 0.52], [0, 1.74, 0.53]], 0.045, { n: 2, k: 4 }), IRON, O, undefined, 1, steel);
  for (const a of [-1.15, -0.6, 0.6, 1.15]) add('head', gem(0.04), IVORY, [Math.sin(a) * 0.565, brim(a), Math.cos(a) * 0.565], undefined, 1, steel);
  // sừng cong dày có khoen
  for (const s of [1, -1]) {
    const P = [[s * 0.4, 2.05, 0], [s * 0.66, 2.1, 0.02], [s * 0.81, 2.32, 0.04], [s * 0.74, 2.58, 0.07]];
    add('head', limb(P, (t) => 0.14 * (1 - t) ** 0.75 + 0.004, { n: 8, k: 7 }), (p) => tint(HORN, lerp(0.65, 1.1, ss(2.05, 2.5, p[1]))), O, undefined, 1, bone);
    add('head', limb([[s * 0.44, 2.055, 0], [s * 0.57, 2.075, 0.01]], 0.162, { n: 1, k: 8, crease: 40 }), BRASS, O, undefined, 1, steel);
    add('head', limb([[s * 0.72, 2.18, 0.03], [s * 0.77, 2.25, 0.035]], 0.11, { n: 1, k: 7, crease: 40 }), IRON, O, undefined, 1, steel);
  }
  // ── giáp ngực: sứt mẻ, viền đồng ──
  const plate = (u, v) => {
    const a = (u * 2 - 1) * Math.PI, y = lerp(1.22, 0.7, v), r = [0.2, 0.34, 0.32, 0.25][Math.round(v * 3)];
    const nick = 0.05 * (B(a - 0.55, 0.12) + B(a + 1.3, 0.1)) * B(v - 0.66, 0.2);
    return [Math.sin(a) * (r - nick), y + (v > 0.99 ? 0.05 * (1 - Math.cos(a * 2)) : 0), Math.cos(a) * (r * 0.74 - nick) + 0.025 * B(a, 0.12)];
  };
  add('chest', surf(14, 3, plate, { wrap: true, crease: 50 }), (p) => tint(IRON, lerp(0.75, 1.3, ss(0.75, 1.15, p[1]))), O, undefined, 1, steel);
  for (const v of [0.02, 1]) add('chest', limb(Array.from({ length: 15 }, (_, i) => plate(i / 14, v)), 0.03, { n: 14, k: 4 }), BRASS, O, undefined, 1, steel);
  add('chest', gem(0.08), 0x55d8ff, [0, 0.98, 0.29], undefined, [0.9, 1.15, 0.5], steel);
  // vết chém trên giáp
  add('chest', limb([[0.08, 1.12, 0.245], [0.15, 1.02, 0.262], [0.21, 0.9, 0.22]], (t) => 0.018 * (1 - Math.abs(t * 2 - 1)) + 0.002, { n: 2, k: 3 }), 0x232838, O, undefined, 1, cloth);
  // giáp vai tròn
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r', dome = (u, v) => { const a = lerp(-0.4, Math.PI + 0.4, u), x = lerp(0.14, 0.4, v), r = 0.19 * Math.sqrt(1 - ((1 - v) * 0.8) ** 2); return [s * x, 1.11 + Math.sin(a) * r, Math.cos(a) * r * s]; };
    add(`upperarm.${q}`, surf(8, 3, dome), STEEL, O, undefined, 1, { ...steel, two: 0x2a3040 });
    add(`upperarm.${q}`, limb(Array.from({ length: 9 }, (_, i) => dome(i / 8, 1)), 0.028, { n: 8, k: 4 }), BRASS, O, undefined, 1, steel);
  }
  // đai, vạt giáp và khố xanh
  add('hips', surf(12, 1, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.27, lerp(0.7, 0.57, v), Math.cos(a) * 0.21]; }, { wrap: true }), LEATHER, O, undefined, 1, hide);
  add('hips', gem(0.08), BRASS, [0, 0.635, 0.22], undefined, [1, 1, 0.5], steel);
  rag(add, 'hips', BLUE, BLUE_LO, { w0: 0.14, w1: 0.18, y0: 0.6, y1: 0.24, z0: 0.22, z1: 0.27, nu: 4, nv: 2, bow: 0.02 });
  rag(add, 'hips', BLUE, BLUE_LO, { w0: 0.24, w1: 0.3, y0: 0.6, y1: 0.24, z0: -0.2, z1: -0.28, nu: 6, nv: 2, bow: 0.05 });
  limbs(add, { k: 1.12 });
  // ── khiên tròn lớn (mặt +Z của khe tay trái) ──
  const l = hand('l'), wl = { m: l.m.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)) }, put = (j, geo, c, o, w, p = O, rot, s = 1) => add(j, geo, c, p, rot, s, { ...w, ...o });
  const disc = (u, v) => { const a = -u * Math.PI * 2, r = v * 0.56; return [Math.cos(a) * r, -Math.sin(a) * r, 0.17 - 0.13 * v * v]; };
  put(l.j, surf(20, 3, disc, { wrap: true }), (p) => tint(BLUE, 1), { ...cloth }, wl);
  put(l.j, surf(20, 2, (u, v) => { const a = u * Math.PI * 2, r = (1 - v) * 0.56; return [Math.cos(a) * r, Math.sin(a) * r, -0.02 + 0.05 * v]; }, { wrap: true }), WOOD2, hide, wl);
  const rim = (a, z = 0.04, r = 0.56) => [Math.cos(a) * r, Math.sin(a) * r, z];
  put(l.j, limb(Array.from({ length: 25 }, (_, i) => rim((i / 24) * Math.PI * 2)), 0.055, { n: 24, k: 5 }), STEEL, steel, wl);
  for (let i = 0; i < 8; i++) put(l.j, gem(0.05), BRASS, steel, wl, rim((i / 8) * Math.PI * 2 + 0.39, 0.095));
  for (const a of [0, Math.PI / 2]) put(l.j, limb([rim(a, 0.06, 0.52), [0, 0, 0.19], rim(a + Math.PI, 0.06, 0.52)], 0.045, { n: 8, k: 4, flat: [1, 1] }), IRON, steel, wl);
  put(l.j, surf(12, 3, (u, v) => { const a = -u * Math.PI * 2, r = 0.18 * v; return [Math.cos(a) * r, -Math.sin(a) * r, 0.17 + 0.14 * Math.sqrt(1 - v * v)]; }, { wrap: true }), BRASS, steel, wl);
  for (const [a, b] of [[[-0.34, 0.3], [-0.14, 0.12]], [[0.18, -0.36], [0.34, -0.14]]]) put(l.j, limb([[a[0], a[1], 0.135], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.165], [b[0], b[1], 0.165]], (t) => 0.024 * (1 - Math.abs(t * 2 - 1)) + 0.002, { n: 2, k: 3 }), 0x101a2c, cloth, wl);
  // ── đao rộng bản ──
  const r = hand('r'), wr = { m: r.m };
  put(r.j, limb([[0, -0.22, 0], [0, 0.17, 0]], (t) => 0.042 + 0.008 * Math.sin(t * 30), { n: 4, k: 5 }), LEATHER, hide, wr);
  put(r.j, gem(0.075), BRASS, steel, wr, [0, -0.27, 0]);
  put(r.j, capsule([[-0.23, 0.25, 0], [0, 0.18, 0], [0.23, 0.25, 0]], 0.055, { n: 4, k: 6 }), BRASS, steel, wr);
  put(r.j, surf(6, 10, (u, v) => {
    const t = 1 - v, a = -u * Math.PI * 2, c = Math.cos(a), z = Math.sin(a), w = (0.15 + 0.07 * ss(0.4, 0.75, t)) * (1 - ss(0.78, 1, t) * 0.97) - 0.05 * (B(t - 0.32, 0.03) + B(t - 0.6, 0.04)) * (c > 0 ? 1 : 0);
    return [c * w + 0.07 * t * t, 0.2 + t * 0.98, Math.sign(z) * Math.abs(z) ** 1.4 * 0.035 * (1 - 0.6 * t)];
  }, { wrap: true, crease: 45 }), (p) => (Math.abs(p[0] - 0.07 * ((p[1] - 0.2) / 0.98) ** 2) > 0.09 ? 0xe4ecf6 : tint(STEEL, 0.72)), steel, wr);
}
