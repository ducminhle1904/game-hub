// Nhà cao tầng theo năm thời kỳ kiến trúc Mỹ. Một toà = bệ + thân + thụt bậc + đỉnh + lưới cửa + màu + đồ mái, mỗi phần rút riêng từ hạt giống.
// `hull` đổi đường viền nên luôn vẽ; `fine` (cột nổi, máy lạnh, lan can) chỉ vẽ khi gần.
import { rng } from '@hub/core/math.ts';
import { S, addRow, type Row } from '../render/paint.ts';
import { K, Mesh, cut, lin, mix, mul, notch, rect, type V2, type V3 } from './mesh.ts';

export type Style = 'iron' | 'deco' | 'slab' | 'glass' | 'next' | 'flats';
export interface Tower { hull: Mesh; fine: Mesh; row: number; w: number; d: number; /** nóc, chưa kể kim, mét */ top: number; floors: number; style: Style }
const WHITE: V3 = [0.8, 0.79, 0.76];
/** Dựng tường quanh một đa giác. `v0` là số thứ tự tầng ở mép dưới; mỗi cạnh trọn số nhịp nên cửa sổ không bao giờ bị cắt đôi ở góc. */
export function ring(g: Mesh, poly: readonly V2[], y0: number, y1: number | ((p: V2) => number), r: Row, v0: number, lo: V3, hi: V3 = lo, kind: number = K.wall, flood: V2 = [0, 0], to: readonly V2[] = poly, smooth = false): void {
  const n = poly.length, top = (p: V2) => (typeof y1 === 'number' ? y1 : y1(p)), N = poly.map((p, i) => { const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [-z / l, x / l] as V2; }); let run = 0;
  poly.forEach((a, i) => {
    const j = (i + 1) % n, b = poly[j], A = to[i], B = to[j], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.02) return; const ta = top(A), tb = top(B), k = len / r.bay, bays = smooth ? k : Math.max(1, Math.round(k)), va = v0 + (ta - y0) / r.fh, vb = v0 + (tb - y0) / r.fh, u = smooth ? run : 0; run += bays;
    const q = g.p.length / 3; g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [B[0], tb, B[1]], [A[0], ta, A[1]], lo, hi, len < r.bay * 0.6 && !smooth ? K.plain : kind, [u, v0, u + bays, v0, u + bays, vb, u, va], flood);
    if (smooth) for (const [v, m] of [[q, N[i]], [q + 1, N[j]], [q + 2, N[j]], [q + 3, N[i]]] as const) { g.n[v * 3] = m[0]; g.n[v * 3 + 1] = 0; g.n[v * 3 + 2] = m[1]; }
  });
}
/** gờ mái: vành nhô ra `o` mét, có mặt dưới */
export function cornice(g: Mesh, poly: readonly V2[], y: number, h: number, o: number, col: V3): void {
  const c: V2 = [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length], out = poly.map((p) => { const x = p[0] - c[0], z = p[1] - c[1]; return [p[0] + Math.sign(x) * o, p[1] + Math.sign(z) * o] as V2; }), n = poly.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = out[i], b = out[j], p = poly[i], q = poly[j]; g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], mul(col, 0.92), col); g.quad([p[0], y - o * 0.5, p[1]], [q[0], y - o * 0.5, q[1]], [b[0], y, b[1]], [a[0], y, a[1]], mul(col, 0.62), mul(col, 0.74)); }
  g.deck(out, y + h, mul(col, 1.02), K.plain);
}
/** mái phẳng có tường chắn thấp */
export function roof(g: Mesh, poly: readonly V2[], y: number, wall: V3, deck: V3, h = 1.1): void {
  const n = poly.length, c: V2 = [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n], R = Math.max(...poly.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))), k = 1 - 0.45 / (R * 0.72), inn = poly.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k] as V2);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = poly[i], b = poly[j], p = inn[i], q = inn[j]; g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], wall); g.quad([a[0], y + h, a[1]], [b[0], y + h, b[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]], mul(wall, 1.12)); g.quad([q[0], y + 0.1, q[1]], [p[0], y + 0.1, p[1]], [p[0], y + h, p[1]], [q[0], y + h, q[1]], mul(wall, 0.6), mul(wall, 0.8)); }
  g.deck(inn, y + 0.1, deck);
}
/** mái dốc: nóc chạy theo trục x */
export function gable(g: Mesh, w: number, d: number, y: number, h: number, x: number, z: number, c: V3, wall: V3, turn = false): void {
  const o = 0.55, m = new Mesh(), W = w / 2 + o, D = d / 2 + o, e = (h / (d / 2)) * o; m.row = g.row; m.quad([-W, y - e, D], [W, y - e, D], [W, y + h, 0], [-W, y + h, 0], mul(c, 0.92), c); m.quad([W, y - e, -D], [-W, y - e, -D], [-W, y + h, 0], [W, y + h, 0], mul(c, 0.92), c); m.quad([-W, y - e - 0.2, D], [W, y - e - 0.2, D], [W, y - e, D], [-W, y - e, D], [0.75, 0.74, 0.7]); m.quad([W, y - e - 0.2, -D], [-W, y - e - 0.2, -D], [-W, y - e, -D], [W, y - e, -D], [0.75, 0.74, 0.7]);
  for (const s of [1, -1]) { const X = (s * w) / 2, a: V3 = [X, y, s * d / 2], b: V3 = [X, y, -s * d / 2]; m.tri(a, b, [X, y + h, 0], wall, K.plain); const Y = s * W, p: V3 = [Y, y - e, s * D], q: V3 = [Y, y - e, -s * D], t: V3 = [Y, y + h, 0]; m.quad(p, [Y, y - e - 0.22, s * D], [Y, y + h - 0.26, 0], t, [0.75, 0.74, 0.7]); m.quad(t, [Y, y + h - 0.26, 0], [Y, y - e - 0.22, -s * D], q, [0.75, 0.74, 0.7]); }
  m.into(g, x, z, turn ? Math.PI / 2 : 0);
}
/** bồn nước gỗ trên bốn chân: dấu hiệu của mái nhà Mỹ cũ */
export function tank(g: Mesh, x: number, z: number, y: number, k = 1): void {
  const W = lin(0x9a7350), I = lin(0x4b4d55), r = 1.5 * k; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(x + a * r * 0.62 - 0.09, x + a * r * 0.62 + 0.09, y, y + 2.1 * k, z + b * r * 0.62 - 0.09, z + b * r * 0.62 + 0.09, I, 'xXzZ');
  g.box(x - r * 0.8, x + r * 0.8, y + 2 * k, y + 2.2 * k, z - r * 0.8, z + r * 0.8, I, 'xXyzZ'); g.tube(x, z, y + 2.2 * k, y + 5 * k, r, r * 0.95, 9, W, false); g.tube(x, z, y + 5 * k, y + 6.1 * k, r * 1.08, 0.02, 9, lin(0x6d5a4c), false);
}
/** đồ trên mái: hộp thang, dàn lạnh, ống */
function clutter(hull: Mesh, fine: Mesh, w: number, d: number, y: number, k: () => number, dark: V3): void {
  const bw = w * (0.28 + k() * 0.14), bd = d * (0.26 + k() * 0.14), bx = (k() - 0.5) * w * 0.3, bz = (k() - 0.5) * d * 0.3; hull.box(bx - bw / 2, bx + bw / 2, y, y + 3.2 + k() * 1.6, bz - bd / 2, bz + bd / 2, dark, 'xXYzZ', K.louvre);
  const n = 5 + Math.floor(k() * 5); for (let i = 0; i < n; i++) { const x = (k() - 0.5) * w * 0.78, z = (k() - 0.5) * d * 0.78; if (Math.abs(x - bx) < bw / 2 + 1.2 && Math.abs(z - bz) < bd / 2 + 1.2) continue; const s = 0.8 + k() * 0.8; fine.box(x - s, x + s, y, y + 1 + k() * 0.8, z - s * 0.7, z + s * 0.7, [lin(0xb9bcc0), lin(0x8d9299), lin(0xd4d2cb)][i % 3]); if (i % 2) fine.tube(x, z, y + 1.4, y + 2.2, s * 0.5, s * 0.5, 7, lin(0x74797f)); }
}
const beacon = (g: Mesh, x: number, y: number, z: number) => g.box(x - 0.35, x + 0.35, y, y + 0.7, z - 0.35, z + 0.35, [0.5, 0.05, 0.04], 'xXYzZ', K.beacon);
const pickOf = <T,>(k: () => number, a: readonly T[]): T => a[Math.floor(k() * a.length)];

/** `w` x `d` nền, `floors` tầng. `form` chọn dáng khối, để hai toà cùng kiểu đứng gần nhau vẫn khác đường viền. */
export function tower(style: Style, w: number, d: number, floors: number, seed: number, form = 0): Tower {
  const hull = new Mesh(), fine = new Mesh(), k = rng(seed * 7919 + 11), kc = rng(seed * 104729 + 5); let top = 0, r: Row;
  const start = (o: Row) => { r = o; const id = addRow(o); hull.row = fine.row = id; return id; }; let row = 0;
  if (style === 'iron') {
    // gạch và gang, 1880 tới 1910: bệ kính cao, thân gạch, hàng cửa trên cùng, gờ mái đua
    const [brick, stone] = pickOf(kc, [[0xb8806a, 0xe4d7bf], [0xcfae88, 0xeae0cc], [0xa56d5e, 0xdccdb4], [0xdcc8a4, 0xf0e8d8]]), B = lin(brick), T = lin(stone);
    row = start({ bay: 2.7, fh: 3.8, style: S.punched, depth: 0.42, x0: 0.22, x1: 0.78, y0: 0.24, y1: 0.8, glass: 0x2e4152, shine: 0.75, trim: stone, zone: 3, office: 1, blind: 0.5 }); const b = 2, base = b * 4.4, H = base + (floors - b) * r!.fh, P = form ? cut(w, d, 2.4) : rect(w, d);
    ring(hull, P, 0, base, r!, 0, mul(T, 0.82), T, K.shop); cornice(hull, P, base - 0.3, 0.5, 0.35, T);
    if (form === 1) { // lõm giếng trời mặt trước, dáng chữ U
      const c = w * 0.3; for (const s of [-1, 1]) ring(hull, rect((w - c) / 2, d, s * (w + c) / 4), base, H - 3.8, r!, b, mul(B, 0.86), B); ring(hull, rect(c + 0.1, d * 0.55, 0, -d * 0.225), base, H - 3.8, r!, b, mul(B, 0.7), mul(B, 0.92));
      hull.deck(rect(c, d * 0.45, 0, d * 0.275), base + 0.25, lin(0x8f8a80)); for (const s of [-1, 1]) { const Q = rect((w - c) / 2, d, s * (w + c) / 4); ring(hull, Q, H - 3.8, H, r!, floors - 1, T, T); cornice(hull, Q, H, 0.9, 1.1, T); hull.deck(rect((w - c) / 2 - 0.4, d - 0.4, s * (w + c) / 4), H + 0.95, lin(0xb3aa9b)); } hull.deck(rect(c + 1, d * 0.55, 0, -d * 0.225), H - 3.6, lin(0xb3aa9b));
    } else { ring(hull, P, base, H - 3.8, r!, b, mul(B, 0.84), B); ring(hull, P, H - 3.8, H, r!, floors - 1, T, T); cornice(hull, P, H, 1, 1.25, T); hull.deck(P, H + 1.05, lin(0xb3aa9b)); }
    top = H + 1; for (const F of [[-w / 2, d / 2, 1], [w / 2, d / 2, -1]] as const) fine.box(F[0] - 0.35, F[0] + 0.35, base, H, F[1] - 0.35, F[1] + 0.3, T, 'xXZ'); const n = Math.round(w / 1.35); for (let i = 0; i <= n; i++) { const x = -w / 2 + (i / n) * w; fine.box(x - 0.18, x + 0.18, H - 0.75, H, d / 2, d / 2 + 0.85, mul(T, 0.9), 'xXyZ'); }
    tank(hull, w * 0.24, -d * 0.18, top, 1.25); clutter(hull, fine, w * 0.6, d * 0.6, top, k, mix(B, lin(0xb9b2a4), 0.55)); if (form === 2) { hull.tube(-w / 2 + 3, d / 2 - 3, top, top + 5, 2.7, 2.7, 8, T); hull.tube(-w / 2 + 3, d / 2 - 3, top + 5, top + 9.5, 3, 0.05, 8, lin(0x5f9c8a), false); }
  } else if (style === 'deco') {
    // art deco, 1925 tới 1935: sọc đứng, thụt bậc, góc khuyết, đỉnh sáng đèn
    const [stone, dark, gold] = pickOf(kc, [[0xe2d6bc, 0x6d6257, 0xd6b070], [0xd6d2c8, 0x55606b, 0xc9b27a], [0xdcc0a0, 0x86614e, 0xd8b26c], [0xc9c4b4, 0x44525a, 0x7fb6a4]]), B = lin(stone), G = lin(gold);
    row = start({ bay: 2.1, fh: 3.7, style: S.ribs, depth: 0.5, x0: 0.26, x1: 0.76, y0: 0.26, y1: 0.86, glass: 0x26323e, shine: 0.7, trim: dark, zone: 4, office: 1, blind: 0.35 });
    const steps = form === 1 ? [[1, 0.42], [0.84, 0.66], [0.66, 0.86], [0.46, 1]] : form === 2 ? [[1, 0.24], [0.8, 0.82], [0.56, 1]] : [[1, 0.28], [0.86, 0.52], [0.72, 0.74], [0.58, 0.9], [0.42, 1]], b = 2, base = b * 4.6; let y = base, f = b;
    ring(hull, notch(w, d, 1.6), 0, base, r!, 0, mul(B, 0.8), B, K.shop); cornice(hull, rect(w - 0.2, d - 0.2), base - 0.25, 0.4, 0.3, G);
    steps.forEach(([s, t], i) => { const F = Math.max(f + 2, Math.round(floors * t)), y1 = y + (F - f) * r!.fh, W = w * s, D = d * s, P = notch(W, D, Math.max(1.4, W * 0.11)); ring(hull, P, y, y1, r!, f, mul(B, i ? 0.95 : 0.84), mul(B, 1.02), K.wall, i ? [0.95, 0.05] : [0, 0]); roof(hull, P, y1, mul(B, 1.04), lin(0xb8ae9c), 1.5);
      for (let q = 1; q < 5; q++) { const u = -W / 2 + (W * q) / 5; for (const z of [D / 2, -D / 2]) fine.box(u - 0.28, u + 0.28, y, y1 + 2.6, z - 0.2, z + 0.24, mul(B, 1.06), 'xXYzZ', K.plain, i ? [0.95, 0.1] : [0, 0]); const v = -D / 2 + (D * q) / 5; for (const x of [W / 2, -W / 2]) fine.box(x - 0.22, x + 0.22, y, y1 + 2.6, v - 0.28, v + 0.28, mul(B, 1.06), 'xXYzZ', K.plain, i ? [0.95, 0.1] : [0, 0]); }
      y = y1; f = F; });
    const W = w * steps[steps.length - 1][0], D = d * steps[steps.length - 1][0]; top = y;
    if (form === 0) { // búp lá đồng: sáu lớp lá nhọn so le khép dần như búp sen, rồi kim. Đỉnh riêng của Tháp Kim Tuyến
      const n = 8, L = 6; hull.tube(0, 0, top + 0.1, top + 17, W * 0.42, 0.7, n, mul(G, 0.5), false, K.plain, [0.8, 0.5]);
      for (let q = 0; q < L; q++) { const a = W * 0.53 * (1 - q * 0.145), y0 = top + 0.2 + q * 3.1, h = 7.4 - q * 0.35, half = Math.PI / n, col = mix(G, lin(0xf3dfae), q / 9); for (let i = 0; i < n; i++) { const t = ((i + (q % 2) / 2) / n) * Math.PI * 2, at = (ang: number, r: number, y: number): V3 => [Math.sin(t + ang) * r, y, Math.cos(t + ang) * r], tip = at(0, a * 0.62, y0 + h), foot = at(0, a * 1.02, y0), rib = at(0, a * 1.12, y0 + h * 0.42), l = at(-half, a, y0), r0 = at(half, a, y0), l1 = at(-half * 0.86, a * 0.97, y0 + h * 0.42), r1 = at(half * 0.86, a * 0.97, y0 + h * 0.42), f = 0.95 - q * 0.05; hull.quad(l, foot, rib, l1, mul(col, 0.72), mul(col, 0.84), K.plain, undefined, [f, f * 0.7]); hull.quad(foot, r0, r1, rib, mul(col, 0.9), col, K.plain, undefined, [f, f * 0.7]); hull.tri(l1, rib, tip, mul(col, 0.88), K.plain, f * 0.6); hull.tri(rib, r1, tip, mul(col, 1.08), K.plain, f * 0.6); } }
      top += 20.5; hull.tube(0, 0, top - 4, top + 3, 0.9, 0.5, 6, G, false, K.plain, [1, 0.6]); hull.tube(0, 0, top + 3, top + 22, 0.45, 0.03, 6, mul(G, 1.1), false, K.plain, [0.6, 0.2]); beacon(hull, 0, top + 22, 0);
    } else if (form === 1) { // chóp đồng xanh bốn mái, đèn lồng trên nóc
      const C = lin(0x6fb09c), P = rect(W * 0.98, D * 0.98), h = W * 1.15; P.forEach((p, i) => { const q = P[(i + 1) % 4], e = 0.18; hull.quad([p[0], top + 1.4, p[1]], [q[0], top + 1.4, q[1]], [q[0] * e, top + h, q[1] * e], [p[0] * e, top + h, p[1] * e], mul(C, 0.82), C, K.louvre, undefined, [0.9, 0.35]); }); top += h; hull.box(-1, 1, top, top + 3, -1, 1, [1, 0.8, 0.45], 'xXzZ', K.glow); hull.tube(0, 0, top + 3, top + 9, 1.5, 0.03, 4, C, false); beacon(hull, 0, top + 9, 0);
    } else { // vương miện tấm đá xếp đứng, giữa sáng
      const h = 8; hull.box(-W * 0.3, W * 0.3, top, top + h * 0.9, -D * 0.3, D * 0.3, [1, 0.82, 0.5], 'xXYzZ', K.glow); for (let q = 0; q < 5; q++) { const u = -W * 0.42 + W * 0.21 * q, e = h * (1.15 - Math.abs(q - 2) * 0.24); for (const s of [1, -1]) { hull.box(u - 0.45, u + 0.45, top, top + e, s * D * 0.42 - 0.35, s * D * 0.42 + 0.35, B, 'xXYzZ', K.plain, [1, 0.3]); hull.box(s * W * 0.42 - 0.35, s * W * 0.42 + 0.35, top, top + e, u - 0.45, u + 0.45, B, 'xXYzZ', K.plain, [1, 0.3]); } } top += h * 1.1; hull.tube(0, 0, top - 1, top + 13, 0.5, 0.03, 5, G, false, K.metal); beacon(hull, 0, top + 13, 0);
    }
  } else if (style === 'slab') {
    // hộp kính, 1950 tới 1975: nhấc trên cột, một khối thẳng băng, tầng máy sẫm
    const [glass, trim, fin] = pickOf(kc, [[0x3d6a72, 0x3b7f86, 0xb9c4c4], [0x3b3a38, 0x55504a, 0x85796a], [0x4d6f8c, 0xcfd3d2, 0xe4e4de], [0x40505a, 0xe6dfcf, 0xf0eadc]]), ribbon = form === 1, C = lin(fin);
    row = start({ bay: 1.6, fh: 3.8, style: ribbon ? S.ribbon : S.curtain, depth: ribbon ? 0.35 : 0.16, x0: ribbon ? 0 : 0.07, x1: ribbon ? 1 : 0.93, y0: ribbon ? 0.34 : 0.3, y1: ribbon ? 0.88 : 0.95, glass, shine: 0.95, trim, zone: 6, office: 1, blind: 0.25 }); const base = 7, H = base + (floors - 2) * r!.fh, P = rect(w, d), mech = base + Math.round((floors - 2) * 0.52) * r!.fh;
    ring(hull, rect(w - 6, d - 6), 0, base, r!, 0, lin(0x9aa2a4), lin(0xb9c0c0), K.shop); hull.quad([-w / 2, base, -d / 2], [w / 2, base, -d / 2], [w / 2, base, d / 2], [-w / 2, base, d / 2], lin(0xc9c4b8), undefined, K.plain, undefined, [0.5, 0.5]);
    for (const [x, z] of [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1], [-1, 0], [1, 0]]) hull.box(x * (w / 2 - 0.9) - 0.55, x * (w / 2 - 0.9) + 0.55, 0, base, z * (d / 2 - 0.9) - 0.55, z * (d / 2 - 0.9) + 0.55, C, 'xXzZ', K.plain, [0.5, 0.2]);
    ring(hull, P, base, mech, r!, 2, mul(C, 0.88), C); ring(hull, P, mech, mech + r!.fh, r!, 0, mul(lin(trim), 0.5), mul(lin(trim), 0.5), K.louvre); ring(hull, P, mech + r!.fh, H, r!, 3 + (mech - base) / r!.fh, C, C); roof(hull, P, H, C, lin(0xb4b3ae), 1.4); top = H;
    hull.box(-w * 0.3, w * 0.3, H, H + 5.5, -d * 0.28, d * 0.28, mul(C, 0.72), 'xXYzZ', K.louvre); if (!ribbon) { const n = Math.round(w / 3.2), m = Math.round(d / 3.2), E = mul(C, 0.95); for (let i = 0; i <= n; i++) { const x = -w / 2 + (w * i) / n; for (const s of [1, -1]) fine.box(x - 0.09, x + 0.09, base, H, s * d / 2 - 0.02, s * d / 2 + s * 0.3, E, s > 0 ? 'xXZ' : 'xXz'); } for (let i = 1; i < m; i++) { const z = -d / 2 + (d * i) / m; for (const s of [1, -1]) fine.box(s * w / 2 - 0.02, s * w / 2 + s * 0.3, base, H, z - 0.09, z + 0.09, E, s > 0 ? 'zZX' : 'zZx'); } }
    clutter(hull, fine, w * 0.9, d * 0.9, H, k, lin(0x7c8288)); if (floors > 28) { hull.tube(w * 0.18, 0, H + 5.5, H + 26, 0.42, 0.14, 5, lin(0xe8e4dc), false); hull.tube(-w * 0.12, 0, H + 5.5, H + 19, 0.34, 0.12, 5, lin(0xe8e4dc), false); beacon(hull, w * 0.18, H + 26, 0); }
  } else if (style === 'glass') {
    // tháp kính hiện nay: vát góc, đỉnh xiên, hai khối lệch, khe vườn trời
    const [glass, trim] = pickOf(kc, [[0x3f7da6, 0x8fb4c8], [0x4a92a0, 0x9cc4c4], [0x5a7fb0, 0xa9b9d2], [0x37688c, 0x7ea2b6]]), C = lin(0xdfe6ea); row = start({ bay: 1.6, fh: 4, style: S.curtain, depth: 0.1, x0: 0.03, x1: 0.97, y0: 0.14, y1: 0.98, glass, shine: 1.25, trim, zone: 7, office: 1, blind: 0.16 });
    const base = 9, H = base + (floors - 2) * r!.fh; top = H;
    if (form === 0) { // thon dần, vát góc, vát chéo ở đỉnh, kim lệch
      const P = cut(w, d, 2.6), Q = cut(w * 0.76, d * 0.76, 5.2), up = (p: V2) => H + (p[0] * 0.5 - p[1] * 0.5) * 0.85 + 4; ring(hull, cut(w + 1.2, d + 1.2, 2.8), 0, base, r!, 0, lin(0xc4ccd0), C, K.shop); hull.deck(cut(w + 1.2, d + 1.2, 2.8), base, C, K.plain); ring(hull, P, base, up, r!, 2, C, C, K.wall, [0, 0], Q); hull.deck(Q, (p) => up(p) - 0.6, lin(0x9fb0b8), K.louvre); for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; hull.quad([a[0] * 1.012, up(a) - 1, a[1] * 1.012], [b[0] * 1.012, up(b) - 1, b[1] * 1.012], [b[0] * 1.012, up(b) - 0.2, b[1] * 1.012], [a[0] * 1.012, up(a) - 0.2, a[1] * 1.012], [0.75, 0.9, 1], undefined, K.glow); } hull.tube(w * 0.2, -d * 0.2, H + 8, H + 34, 0.7, 0.05, 6, C, false, K.metal); beacon(hull, w * 0.2, H + 34, -d * 0.2); top = H + 6;
    } else if (form === 1) { // hai lát trượt lên nhau, lát sau cao hơn, mép trắng
      const g = d * 0.46, H2 = H - r!.fh * Math.round(floors * 0.2); ring(hull, rect(w + 2, d + 2), 0, base, r!, 0, lin(0xc4ccd0), C, K.shop); hull.deck(rect(w + 2, d + 2), base, lin(0x9aa79a), K.plain); ring(hull, rect(w * 0.86, g, -w * 0.07, -d * 0.24), base, H, r!, 2, C, C); roof(hull, rect(w * 0.86, g, -w * 0.07, -d * 0.24), H, C, lin(0x98a4aa), 2.4); ring(hull, rect(w * 0.86, g, w * 0.07, d * 0.24), base, H2, r!, 2, C, C); roof(hull, rect(w * 0.86, g, w * 0.07, d * 0.24), H2, C, lin(0x7fa06a), 1.4);
      for (const [x, z, h] of [[-w * 0.5, -d * 0.24, H + 2.6], [w * 0.5, d * 0.24, H2 + 1.6]] as const) hull.box(x - 0.5, x + 0.5, base, h, z - g / 2 - 0.3, z + g / 2 + 0.3, WHITE, 'xXYzZ', K.plain, [0.7, 0.1]); hull.box(-w * 0.3, w * 0.12, H, H + 4, -d * 0.36, -d * 0.14, lin(0xa7b0b6), 'xXYzZ', K.louvre);
    } else if (form === 2) { // xoắn: mỗi bốn tầng lệch vài độ
      const n = 11, P = cut(w * 0.96, d * 0.96, w * 0.2, 2), turn = (i: number) => { const a = (i / n) * 0.9, s = 1 - 0.16 * (i / n) ** 2, c = Math.cos(a) * s, q = Math.sin(a) * s; return P.map((p) => [p[0] * c + p[1] * q, p[1] * c - p[0] * q] as V2); }; ring(hull, cut(w, d, w * 0.2, 2), 0, base, r!, 0, lin(0xc4ccd0), C, K.shop); hull.deck(cut(w, d, w * 0.2, 2), base, C, K.plain); for (let i = 0; i < n; i++) ring(hull, turn(i), base + ((H - base) * i) / n, base + ((H - base) * (i + 1)) / n, r!, 2 + ((floors - 2) * i) / n, C, C, K.wall, [0, 0], turn(i + 1), true); roof(hull, turn(n), H, C, lin(0x98a4aa), 2.6); for (let i = 0; i < P.length; i++) { const a = turn(n)[i], b = turn(n)[(i + 1) % P.length]; hull.quad([a[0] * 1.01, H + 1.6, a[1] * 1.01], [b[0] * 1.01, H + 1.6, b[1] * 1.01], [b[0] * 1.01, H + 2.3, b[1] * 1.01], [a[0] * 1.01, H + 2.3, a[1] * 1.01], [0.7, 0.95, 1], undefined, K.glow); }
    } else { // khe vườn trời ở hai phần ba thân, đỉnh hộp đèn
      const m = 2 + Math.round((floors - 2) * 0.62), y = base + (m - 2) * r!.fh, P = cut(w, d, 1.4), Q = cut(w - 5, d - 5, 1); ring(hull, P, 0, base, r!, 0, lin(0xc4ccd0), C, K.shop); ring(hull, P, base, y, r!, 2, C, C); hull.deck(P, y, lin(0x7d9b62), K.grass); ring(hull, Q, y, y + 9, r!, m, C, C, K.wall, [0.8, 0.4]); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { hull.box(a * (w / 2 - 1) - 0.5, a * (w / 2 - 1) + 0.5, y, y + 9, b * (d / 2 - 1) - 0.5, b * (d / 2 - 1) + 0.5, WHITE, 'xXzZ', K.plain, [0.9, 0.5]); hull.tube(a * (w / 2 - 3.2), b * (d / 2 - 1.7), y, y + 4.4, 1.5, 0.3, 6, lin(0x6f9a4e), true); } hull.quad([-w / 2, y + 9, -d / 2], [w / 2, y + 9, -d / 2], [w / 2, y + 9, d / 2], [-w / 2, y + 9, d / 2], WHITE, undefined, K.plain, undefined, [0.8, 0.8]); ring(hull, P, y + 9, H, r!, m + 2, C, C); hull.box(-w * 0.42, w * 0.42, H, H + 6, -d * 0.42, d * 0.42, [0.62, 0.82, 1], 'xXzZ', K.glow); hull.box(-w * 0.44, w * 0.44, H + 6, H + 6.8, -d * 0.44, d * 0.44, C, 'xXYyzZ'); beacon(hull, 0, H + 6.8, 0); top = H + 7;
    }
    clutter(fine, fine, w * 0.5, d * 0.5, form === 1 ? H - 400 : -400, k, C);
  } else if (style === 'next') {
    // tương lai: thân phình như giọt nước, khung chéo trắng, vòng vườn sáng
    const pearl = lin(form ? 0xe9efe9 : 0xf2efe6); row = start({ bay: 2.2, fh: 4, style: S.diagrid, depth: 0.12, x0: 0.02, x1: 0.98, y0: 0.1, y1: 0.98, glass: form ? 0x4aa39a : 0x5f8fc0, shine: 1.2, trim: 0xa9d4d0, zone: 8, office: 1, blind: 0.1 }); const n = 10, H = floors * r!.fh, wide = (t: number) => (form ? 1 - 0.35 * t + 0.12 * Math.sin(t * Math.PI) : 0.8 + 0.34 * Math.sin(Math.min(1, t * 1.02 + 0.12) * Math.PI) - 0.12 * t), P = cut(w, d, w * 0.42, 4), at = (t: number) => P.map((p) => [p[0] * wide(t), p[1] * wide(t)] as V2); top = H;
    for (let i = 0; i < n; i++) { const garden = i === 3 || i === 6, y0 = (H * i) / n, y1 = (H * (i + 1)) / n; ring(hull, at(i / n), y0, y1, r!, y0 / r!.fh, pearl, pearl, i ? K.wall : K.shop, [0, 0], at((i + 1) / n), true); if (garden) { const o = at(i / n).map((p) => [p[0] * 1.16, p[1] * 1.16] as V2), v = at(i / n); hull.deck(o, y0 + 1, lin(0x7fae5c), K.grass); for (let q = 0; q < o.length; q++) { const a = o[q], b = o[(q + 1) % o.length], c = v[q], e = v[(q + 1) % v.length]; hull.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y0 + 1.7, b[1]], [a[0], y0 + 1.7, a[1]], pearl, pearl); hull.quad([c[0], y0 - 2, c[1]], [e[0], y0 - 2, e[1]], [b[0], y0, b[1]], [a[0], y0, a[1]], [0.45, 1, 0.86], undefined, K.glow); } } }
    const T = at(1); roof(hull, T, H, pearl, lin(0x7fae5c), 2); hull.tube(0, 0, H, H + 4, w * 0.2, w * 0.16, 10, [0.45, 1, 0.86], false, K.glow); hull.tube(0, 0, H + 4, H + (form ? 12 : 30), w * 0.18, 0.05, 10, pearl, false, K.metal); beacon(hull, 0, H + (form ? 12 : 30), 0);
  } else {
    // chung cư cao: tường sáng, ban công, đèn vàng từng căn
    const [wall, trim] = pickOf(kc, [[0xd8b99a, 0xf1e8da], [0xc98f73, 0xefe2cf], [0xe3dccb, 0x9db0b4]]), B = lin(wall), T = lin(trim); row = start({ bay: 3, fh: 3.1, style: S.punched, depth: 0.28, x0: 0.18, x1: 0.82, y0: 0.2, y1: 0.8, glass: 0x35505f, shine: 0.85, trim, zone: 2, office: 0, blind: 0.55 }); const base = 4.6, H = base + (floors - 1) * 3.1, P = rect(w, d); top = H;
    ring(hull, P, 0, base, r!, 0, mul(T, 0.8), T, K.shop); ring(hull, P, base, H, r!, 1, mul(B, 0.88), B); roof(hull, P, H, T, lin(0xb0a797), 1.2); for (const s of [-1, 1]) hull.box(s * w * 0.27 - w * 0.13, s * w * 0.27 + w * 0.13, base, H + 2.4, d / 2, d / 2 + 0.5, mix(B, T, 0.75), 'xXYZ');
    for (let f = 1; f < floors; f++) { const y = base + (f - 1) * 3.1; for (const s of [-1, 0, 1]) { const x = s * w * 0.27; fine.box(x - 1.9, x + 1.9, y - 0.12, y + 0.06, d / 2, d / 2 + 1.6, T, 'xXYyZ'); fine.box(x - 1.9, x + 1.9, y + 0.06, y + 1, d / 2 + 1.52, d / 2 + 1.6, mix(T, lin(0x7fa0aa), 0.5), 'zZ'); } } tank(hull, -w * 0.2, -d * 0.15, H + 0.1, 1.1); clutter(hull, fine, w, d, H + 0.1, k, mul(T, 0.8));
  }
  return { hull, fine, row, w, d, top, floors, style };
}
