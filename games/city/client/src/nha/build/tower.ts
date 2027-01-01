// Nhà cao tầng theo năm thời kỳ kiến trúc Mỹ. Một toà = bệ + thân + thụt bậc + đỉnh + lưới cửa + màu + đồ mái, mỗi phần rút riêng từ hạt giống.
// `hull` đổi đường viền nên luôn vẽ; `fine` (cột nổi, máy lạnh, lan can) chỉ vẽ khi gần. Tầng nào cũng cao đúng `rise` của bản đồ để ô cửa khớp với phòng.
import { rng } from '@hub/core/math.ts';
import { FACES, face, type FaceName, type Trim } from './facades.ts';
import { K, Mesh, cut, lin, mix, mul, notch, rect, type V2, type V3 } from './mesh.ts';
import { tank } from './khoi.ts';
import type { H, Seg } from './nha.ts';
import { canopy } from './cua.ts';
import { entry, seg, top as roofTop, type Ctx } from './ho-pho.ts';

export type Style = 'iron' | 'deco' | 'slab' | 'glass' | 'next' | 'flats';
interface Row { bay: number; fh: number }
const WHITE: V3 = [0.8, 0.79, 0.76], /** tường kính của sảnh */ LOBBY = -1; let OFF: readonly number[] = [0, 0, 0, 0], LOB = 0;
/** Dựng tường quanh một đa giác. `v0` là số thứ tự tầng ở mép dưới; mỗi cạnh trọn số nhịp nên cửa sổ không bao giờ bị cắt đôi ở góc. */
function ring(g: Mesh, poly: readonly V2[], y0: number, y1: number | ((p: V2) => number), r: Row, v0: number, lo: V3, hi: V3 = lo, kind: number = K.wall, flood: V2 = [0, 0], to: readonly V2[] = poly, smooth = false): void {
  const n = poly.length, top = (p: V2) => (typeof y1 === 'number' ? y1 : y1(p)), N = poly.map((p, i) => { const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [-z / l, x / l] as V2; }); let run = 0; const used = [0, 0, 0, 0], keep = g.row, lobby = kind === LOBBY; if (lobby) { g.row = LOB; kind = K.smooth; r = { bay: FACES.lobby.bay, fh: r.fh }; }
  poly.forEach((a, i) => {
    const j = (i + 1) % n, b = poly[j], A = to[i], B = to[j], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.02) return; const ta = top(A), tb = top(B), k = len / r.bay, bays = smooth ? k : Math.max(1, Math.round(k)), va = v0 + (ta - y0) / r.fh, vb = v0 + (tb - y0) / r.fh, ex = b[0] - a[0], ez = b[1] - a[1], sd = Math.abs(ex) > Math.abs(ez) ? (ex > 0 ? 0 : 2) : ez < 0 ? 1 : 3, u = smooth ? run : OFF[sd] + used[sd]; run += bays; used[sd] += bays;
    const q = g.p.length / 3; g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [B[0], tb, B[1]], [A[0], ta, A[1]], lo, hi, len < r.bay * 0.6 && !smooth ? K.plain : kind, [u, v0, u + bays, v0, u + bays, vb, u, va], flood);
    if (smooth) for (const [v, m] of [[q, N[i]], [q + 1, N[j]], [q + 2, N[j]], [q + 3, N[i]]] as const) { g.n[v * 3] = m[0]; g.n[v * 3 + 1] = 0; g.n[v * 3 + 2] = m[1]; }
  }); g.row = keep;
}
/** gờ mái: vành nhô ra `o` mét, có mặt dưới */
function cornice(g: Mesh, poly: readonly V2[], y: number, h: number, o: number, col: V3): void {
  const c: V2 = [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length], out = poly.map((p) => { const x = p[0] - c[0], z = p[1] - c[1]; return [p[0] + Math.sign(x) * o, p[1] + Math.sign(z) * o] as V2; }), n = poly.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = out[i], b = out[j], p = poly[i], q = poly[j]; g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], mul(col, 0.92), col); g.quad([p[0], y - o * 0.5, p[1]], [q[0], y - o * 0.5, q[1]], [b[0], y, b[1]], [a[0], y, a[1]], mul(col, 0.62), mul(col, 0.74)); }
  g.deck(out, y + h, mul(col, 1.02), K.plain);
}
/** mái phẳng có tường chắn thấp */
function roof(g: Mesh, poly: readonly V2[], y: number, wall: V3, deck: V3, h = 1.1): void {
  const n = poly.length, c: V2 = [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n], R = Math.max(...poly.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))), k = 1 - 0.45 / (R * 0.72), inn = poly.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k] as V2);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = poly[i], b = poly[j], p = inn[i], q = inn[j]; g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], wall); g.quad([a[0], y + h, a[1]], [b[0], y + h, b[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]], mul(wall, 1.12)); g.quad([q[0], y + 0.1, q[1]], [p[0], y + 0.1, p[1]], [p[0], y + h, p[1]], [q[0], y + h, q[1]], mul(wall, 0.6), mul(wall, 0.8)); }
  g.deck(inn, y + 0.1, deck);
}
/** đồ trên mái: hộp thang, dàn lạnh, ống */
function clutter(hull: Mesh, fine: Mesh, w: number, d: number, y: number, k: () => number, dark: V3): void {
  const bw = w * (0.28 + k() * 0.14), bd = d * (0.26 + k() * 0.14), bx = (k() - 0.5) * w * 0.3, bz = (k() - 0.5) * d * 0.3; hull.box(bx - bw / 2, bx + bw / 2, y, y + 3.2 + k() * 1.6, bz - bd / 2, bz + bd / 2, dark, 'xXYzZ', K.louvre);
  const n = 5 + Math.floor(k() * 5); for (let i = 0; i < n; i++) { const x = (k() - 0.5) * w * 0.78, z = (k() - 0.5) * d * 0.78; if (Math.abs(x - bx) < bw / 2 + 1.2 && Math.abs(z - bz) < bd / 2 + 1.2) continue; const s = 0.8 + k() * 0.8; fine.box(x - s, x + s, y, y + 1 + k() * 0.8, z - s * 0.7, z + s * 0.7, [lin(0xb9bcc0), lin(0x8d9299), lin(0xd4d2cb)][i % 3]); if (i % 2) fine.tube(x, z, y + 1.4, y + 2.2, s * 0.5, s * 0.5, 7, lin(0x74797f)); }
}
const beacon = (g: Mesh, x: number, y: number, z: number) => g.box(x - 0.35, x + 0.35, y, y + 0.7, z - 0.35, z + 0.35, [0.5, 0.05, 0.04], 'xXYzZ', K.beacon);
const pickOf = <T,>(k: () => number, a: readonly T[]): T => a[Math.floor(k() * a.length)];

/** Dựng một toà vào `h`. `form` chọn dáng khối, để hai toà cùng kiểu đứng gần nhau vẫn khác đường viền. */
export function tower(h: H, c: Ctx, style: Style, form: number): void {
  const { w, d, floors, seed } = h, hull = h.hull, fine = h.lv < 2 ? h.hull : new Mesh(), k = rng(seed * 7919 + 11), kc = rng(h.code * 104729 + 5); let top = 0, r: Row; OFF = h.off; LOB = face('lobby', style === 'iron' || style === 'deco' ? 'bronze' : 'gray');
  const start = (n: FaceName, t: Trim) => { r = { bay: FACES[n].bay, fh: h.rise }; hull.row = fine.row = face(n, t); const S = [w, d, w, d].map((l, i): Seg[] => [{ a: 0, b: l, n: Math.max(1, Math.round(l / r.bay)), u: h.off[i] }]); h.grids.push({ f0: 0, f1: floors, segs: S, w, d, x: 0, z: 0 }); };
  if (style === 'iron') {
    // gạch và gang, 1880 tới 1910: bệ kính cao, thân gạch, hàng cửa trên cùng, gờ mái đua
    const [brick, stone] = pickOf(kc, [[0xb8806a, 0xe4d7bf], [0xcfae88, 0xeae0cc], [0xa56d5e, 0xdccdb4], [0xdcc8a4, 0xf0e8d8], [0x9c5f50, 0xe0d2ba], [0xc79c7c, 0xece2d0]]), B = lin(brick), T = lin(stone);
    start('iron', 'stone'); const b = 2, base = b * r!.fh, H = base + (floors - b) * r!.fh, P = form ? cut(w, d, 2.4) : rect(w, d);
    ring(hull, P, 0, base, r!, 0, mul(T, 0.82), T, LOBBY); cornice(hull, P, base - 0.3, 0.5, 0.35, T);
    if (form === 1) { // lõm giếng trời mặt trước, dáng chữ U
      const c = w * 0.3; for (const s of [-1, 1]) ring(hull, rect((w - c) / 2, d, s * (w + c) / 4), base, H - r!.fh, r!, b, mul(B, 0.86), B); ring(hull, rect(c + 0.1, d * 0.55, 0, -d * 0.225), base, H - r!.fh, r!, b, mul(B, 0.7), mul(B, 0.92));
      hull.deck(rect(c, d * 0.45, 0, d * 0.275), base + 0.25, lin(0x8f8a80)); for (const s of [-1, 1]) { const Q = rect((w - c) / 2, d, s * (w + c) / 4); ring(hull, Q, H - r!.fh, H, r!, floors - 1, T, T); cornice(hull, Q, H, 0.9, 1.1, T); hull.deck(rect((w - c) / 2 - 0.4, d - 0.4, s * (w + c) / 4), H + 0.95, lin(0xb3aa9b)); } hull.deck(rect(c + 1, d * 0.55, 0, -d * 0.225), H - r!.fh + 0.2, lin(0xb3aa9b));
    } else { ring(hull, P, base, H - r!.fh, r!, b, mul(B, 0.84), B); ring(hull, P, H - r!.fh, H, r!, floors - 1, T, T); cornice(hull, P, H, 1, 1.25, T); hull.deck(P, H + 1.05, lin(0xb3aa9b)); }
    top = H + 1; const E = form === 2 ? w / 2 - 2.4 : w / 2; /* góc vát thì trụ góc và răng gờ lùi vào mép vát */ for (const x of [-E, E]) fine.box(x - 0.35, x + 0.35, base, H, d / 2 - 0.35, d / 2 + 0.3, T, 'xXZ'); const n = Math.round((E * 2) / 1.35); for (let i = 0; i <= n; i++) { const x = -E + (i / n) * E * 2; if (form === 1 && Math.abs(x) < w * 0.15 + 0.2) continue; fine.box(x - 0.18, x + 0.18, H - 0.75, H, d / 2, d / 2 + 0.85, mul(T, 0.9), 'xXyZ'); }
    tank(hull, w * 0.24, -d * 0.18, top, 1.25); clutter(hull, fine, w * 0.6, d * 0.6, top, k, mix(B, lin(0xb9b2a4), 0.55)); if (form === 2) { hull.tube(-w / 2 + 3, d / 2 - 3, top, top + 5, 2.7, 2.7, 8, T); hull.tube(-w / 2 + 3, d / 2 - 3, top + 5, top + 9.5, 3, 0.05, 8, lin(0x5f9c8a), false); }
  } else if (style === 'deco') {
    // art deco, 1925 tới 1935: sọc đứng, thụt bậc, góc khuyết, đỉnh sáng đèn
    const [stone, , gold] = pickOf(kc, [[0xe2d6bc, 0x6d6257, 0xd6b070], [0xd6d2c8, 0x55606b, 0xc9b27a], [0xdcc0a0, 0x86614e, 0xd8b26c], [0xc9c4b4, 0x44525a, 0x7fb6a4]]), B = lin(stone), G = lin(gold);
    start('deco', kc() > 0.5 ? 'brown' : 'bronze');
    const steps = form === 1 ? [[1, 0.42], [0.84, 0.66], [0.66, 0.86], [0.46, 1]] : form === 2 ? [[1, 0.24], [0.8, 0.82], [0.56, 1]] : [[1, 0.28], [0.86, 0.52], [0.72, 0.74], [0.58, 0.9], [0.42, 1]], b = 2, base = b * r!.fh; let y = base, f = b;
    ring(hull, notch(w, d, 1.6), 0, base, r!, 0, mul(B, 0.8), B, LOBBY); cornice(hull, rect(w - 0.2, d - 0.2), base - 0.25, 0.4, 0.3, G);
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
    start(ribbon ? 'ribbon' : glass === 0x3b3a38 ? 'slabDark' : 'slab', glass === 0x3b3a38 ? 'bronze' : ribbon ? 'white' : 'gray'); const base = 2 * r!.fh, H = base + (floors - 2) * r!.fh, P = rect(w, d), mech = base + Math.round((floors - 2) * 0.52) * r!.fh;
    ring(hull, rect(w - 1.4, d - 1.4), 0, base, r!, 0, lin(0x9aa2a4), lin(0xb9c0c0), LOBBY); hull.quad([-w / 2, base, -d / 2], [w / 2, base, -d / 2], [w / 2, base, d / 2], [-w / 2, base, d / 2], lin(0xc9c4b8), undefined, K.plain, undefined, [0.5, 0.5]);
    for (const [x, z] of [[-1, -1], [0, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]]) hull.box(x * (w / 2 - 0.5) - 0.5, x * (w / 2 - 0.5) + 0.5, 0, base, z * (d / 2 - 0.5) - 0.5, z * (d / 2 - 0.5) + 0.5, C, 'xXzZ', K.plain, [0.5, 0.2]);
    ring(hull, P, base, mech, r!, 2, mul(C, 0.88), C); ring(hull, P, mech, mech + r!.fh, r!, 0, mul(lin(trim), 0.5), mul(lin(trim), 0.5), K.louvre); ring(hull, P, mech + r!.fh, H, r!, 3 + (mech - base) / r!.fh, C, C); roof(hull, P, H, C, lin(0xb4b3ae), 1.4); top = H;
    hull.box(-w * 0.3, w * 0.3, H, H + 5.5, -d * 0.28, d * 0.28, mul(C, 0.72), 'xXYzZ', K.louvre); if (!ribbon) { const n = Math.round(w / 3.2), m = Math.round(d / 3.2), E = mul(C, 0.95); for (let i = 0; i <= n; i++) { const x = -w / 2 + (w * i) / n; for (const s of [1, -1]) fine.box(x - 0.09, x + 0.09, base, H, s * d / 2 - 0.02, s * d / 2 + s * 0.3, E, s > 0 ? 'xXZ' : 'xXz'); } for (let i = 1; i < m; i++) { const z = -d / 2 + (d * i) / m; for (const s of [1, -1]) fine.box(s * w / 2 - 0.02, s * w / 2 + s * 0.3, base, H, z - 0.09, z + 0.09, E, s > 0 ? 'zZX' : 'zZx'); } }
    clutter(hull, fine, w * 0.9, d * 0.9, H, k, lin(0x7c8288)); if (floors > 28) { hull.tube(w * 0.18, 0, H + 5.5, H + 26, 0.42, 0.14, 5, lin(0xe8e4dc), false); hull.tube(-w * 0.12, 0, H + 5.5, H + 19, 0.34, 0.12, 5, lin(0xe8e4dc), false); beacon(hull, w * 0.18, H + 26, 0); }
  } else if (style === 'glass') {
    // tháp kính hiện nay: vát góc, đỉnh xiên, hai khối lệch, khe vườn trời
    const [glass] = pickOf(kc, [[0x3f7da6, 0x8fb4c8], [0x4a92a0, 0x9cc4c4], [0x5a7fb0, 0xa9b9d2], [0x37688c, 0x7ea2b6]]), C = lin(0xdfe6ea); start(glass === 0x4a92a0 ? 'glassGreen' : 'glass', 'gray');
    const base = 2 * r!.fh, H = base + (floors - 2) * r!.fh; top = H;
    if (form === 0) { // thon dần, vát góc, vát chéo ở đỉnh, kim lệch
      const P = cut(w, d, 2.6), Q = cut(w * 0.76, d * 0.76, 5.2), up = (p: V2) => H + (p[0] * 0.5 - p[1] * 0.5) * 0.85 + 4; ring(hull, cut(w + 1.2, d + 1.2, 2.8), 0, base, r!, 0, lin(0xc4ccd0), C, LOBBY); hull.deck(cut(w + 1.2, d + 1.2, 2.8), base, C, K.plain); ring(hull, P, base, up, r!, 2, C, C, K.wall, [0, 0], Q); hull.deck(Q, (p) => up(p) - 0.6, lin(0x9fb0b8), K.louvre); for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; hull.quad([a[0] * 1.012, up(a) - 1, a[1] * 1.012], [b[0] * 1.012, up(b) - 1, b[1] * 1.012], [b[0] * 1.012, up(b) - 0.2, b[1] * 1.012], [a[0] * 1.012, up(a) - 0.2, a[1] * 1.012], [0.75, 0.9, 1], undefined, K.glow); } hull.tube(w * 0.2, -d * 0.2, H + 8, H + 34, 0.7, 0.05, 6, C, false, K.metal); beacon(hull, w * 0.2, H + 34, -d * 0.2); top = H + 6;
    } else if (form === 1) { // hai lát trượt lên nhau, lát sau cao hơn, mép trắng
      const g = d * 0.46, H2 = H - r!.fh * Math.round(floors * 0.2); ring(hull, rect(w + 2, d + 2), 0, base, r!, 0, lin(0xc4ccd0), C, LOBBY); hull.deck(rect(w + 2, d + 2), base, lin(0x9aa79a), K.plain); ring(hull, rect(w * 0.86, g, -w * 0.07, -d * 0.24), base, H, r!, 2, C, C); roof(hull, rect(w * 0.86, g, -w * 0.07, -d * 0.24), H, C, lin(0x98a4aa), 2.4); ring(hull, rect(w * 0.86, g, w * 0.07, d * 0.24), base, H2, r!, 2, C, C); roof(hull, rect(w * 0.86, g, w * 0.07, d * 0.24), H2, C, lin(0x7fa06a), 1.4);
      for (const [x, z, h] of [[-w * 0.5, -d * 0.24, H + 2.6], [w * 0.5, d * 0.24, H2 + 1.6]] as const) hull.box(x - 0.5, x + 0.5, base, h, z - g / 2 - 0.3, z + g / 2 + 0.3, WHITE, 'xXYzZ', K.plain, [0.7, 0.1]); hull.box(-w * 0.3, w * 0.12, H, H + 4, -d * 0.36, -d * 0.14, lin(0xa7b0b6), 'xXYzZ', K.louvre);
    } else if (form === 2) { // xoắn: mỗi bốn tầng lệch vài độ
      const n = 11, P = cut(w * 0.96, d * 0.96, w * 0.2, 2), turn = (i: number) => { const a = (i / n) * 0.9, s = 1 - 0.16 * (i / n) ** 2, c = Math.cos(a) * s, q = Math.sin(a) * s; return P.map((p) => [p[0] * c + p[1] * q, p[1] * c - p[0] * q] as V2); }; ring(hull, cut(w, d, w * 0.2, 2), 0, base, r!, 0, lin(0xc4ccd0), C, LOBBY); hull.deck(cut(w, d, w * 0.2, 2), base, C, K.plain); for (let i = 0; i < n; i++) ring(hull, turn(i), base + ((H - base) * i) / n, base + ((H - base) * (i + 1)) / n, r!, 2 + ((floors - 2) * i) / n, C, C, K.wall, [0, 0], turn(i + 1), true); roof(hull, turn(n), H, C, lin(0x98a4aa), 2.6); for (let i = 0; i < P.length; i++) { const a = turn(n)[i], b = turn(n)[(i + 1) % P.length]; hull.quad([a[0] * 1.01, H + 1.6, a[1] * 1.01], [b[0] * 1.01, H + 1.6, b[1] * 1.01], [b[0] * 1.01, H + 2.3, b[1] * 1.01], [a[0] * 1.01, H + 2.3, a[1] * 1.01], [0.7, 0.95, 1], undefined, K.glow); }
    } else { // khe vườn trời ở hai phần ba thân, đỉnh hộp đèn
      const m = 2 + Math.round((floors - 2) * 0.62), y = base + (m - 2) * r!.fh, P = cut(w, d, 1.4), Q = cut(w - 5, d - 5, 1); ring(hull, P, 0, base, r!, 0, lin(0xc4ccd0), C, LOBBY); ring(hull, P, base, y, r!, 2, C, C); hull.deck(P, y, lin(0x7d9b62), K.grass); ring(hull, Q, y, y + 2 * r!.fh, r!, m, C, C, K.wall, [0.8, 0.4]); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { hull.box(a * (w / 2 - 1) - 0.5, a * (w / 2 - 1) + 0.5, y, y + 2 * r!.fh, b * (d / 2 - 1) - 0.5, b * (d / 2 - 1) + 0.5, WHITE, 'xXzZ', K.plain, [0.9, 0.5]); hull.tube(a * (w / 2 - 3.2), b * (d / 2 - 1.7), y, y + 4.4, 1.5, 0.3, 6, lin(0x6f9a4e), true); } hull.quad([-w / 2, y + 2 * r!.fh, -d / 2], [w / 2, y + 2 * r!.fh, -d / 2], [w / 2, y + 2 * r!.fh, d / 2], [-w / 2, y + 2 * r!.fh, d / 2], WHITE, undefined, K.plain, undefined, [0.8, 0.8]); ring(hull, P, y + 2 * r!.fh, H, r!, m + 2, C, C); hull.box(-w * 0.42, w * 0.42, H, H + 6, -d * 0.42, d * 0.42, [0.42, 0.62, 0.82], 'xXzZ', K.glow); const cx = w * 0.42, cz = d * 0.42, rib = mul(C, 0.94), nx = Math.max(4, Math.round(cx / 1.3)), nz = Math.max(4, Math.round(cz / 1.3)); // đỉnh hộp đèn: nẹp đứng và một nẹp ngang chia kính, mái lõm có khối máy
      for (let i = 0; i <= nx; i++) { const x = -cx + (2 * cx * i) / nx; for (const s of [1, -1]) hull.box(x - 0.11, x + 0.11, H, H + 6, s * cz - 0.02, s * cz + s * 0.22, rib, s > 0 ? 'xXZ' : 'xXz'); } for (let i = 0; i <= nz; i++) { const z = -cz + (2 * cz * i) / nz; for (const s of [1, -1]) hull.box(s * cx - 0.02, s * cx + s * 0.22, H, H + 6, z - 0.11, z + 0.11, rib, s > 0 ? 'zZX' : 'zZx'); } hull.box(-cx - 0.16, cx + 0.16, H + 2.9, H + 3.1, -cz - 0.16, cz + 0.16, rib, 'xXYyzZ');
      roof(hull, rect(w * 0.88, d * 0.88), H + 6, C, lin(0x9aa4a8), 1); hull.quad([-w * 0.44, H + 6, -d * 0.44], [w * 0.44, H + 6, -d * 0.44], [w * 0.44, H + 6, d * 0.44], [-w * 0.44, H + 6, d * 0.44], mul(C, 0.8)); hull.box(-w * 0.22, w * 0.1, H + 6, H + 8.6, -d * 0.26, d * 0.06, lin(0xa7b0b6), 'xXYzZ', K.louvre); clutter(hull, fine, w * 0.7, d * 0.7, H + 6.05, k, lin(0x8d979c)); beacon(hull, -w * 0.06, H + 8.6, -d * 0.1); top = H + 9;
    }
    
  } else if (style === 'next') {
    // tương lai: thân phình như giọt nước, khung chéo trắng, vòng vườn sáng
    const pearl = lin(form ? 0xe9efe9 : 0xf2efe6); start('next', form ? 'patina' : 'white'); const n = 10, H = floors * r!.fh, wide = (t: number) => (form ? 1 - 0.35 * t + 0.12 * Math.sin(t * Math.PI) : 0.8 + 0.34 * Math.sin(Math.min(1, t * 1.02 + 0.12) * Math.PI) - 0.12 * t), P = cut(w, d, w * 0.42, 4), at = (t: number) => P.map((p) => [p[0] * wide(t), p[1] * wide(t)] as V2); top = H;
    for (let i = 0; i < n; i++) { const garden = i === 3 || i === 6, y0 = (H * i) / n, y1 = (H * (i + 1)) / n; ring(hull, at(i / n), y0, y1, r!, y0 / r!.fh, pearl, pearl, i ? K.wall : LOBBY, [0, 0], at((i + 1) / n), true); if (garden) { const o = at(i / n).map((p) => [p[0] * 1.16, p[1] * 1.16] as V2), v = at(i / n); hull.deck(o, y0 + 1, lin(0x7fae5c), K.grass); for (let q = 0; q < o.length; q++) { const a = o[q], b = o[(q + 1) % o.length], c = v[q], e = v[(q + 1) % v.length]; hull.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y0 + 1.7, b[1]], [a[0], y0 + 1.7, a[1]], pearl, pearl); hull.quad([c[0], y0 - 2, c[1]], [e[0], y0 - 2, e[1]], [b[0], y0, b[1]], [a[0], y0, a[1]], [0.45, 1, 0.86], undefined, K.glow); } } }
    const T = at(1); roof(hull, T, H, pearl, lin(0x7fae5c), 2); hull.tube(0, 0, H, H + 4, w * 0.2, w * 0.16, 10, [0.45, 1, 0.86], false, K.glow); hull.tube(0, 0, H + 4, H + (form ? 12 : 30), w * 0.18, 0.05, 10, pearl, false, K.metal); beacon(hull, 0, H + (form ? 12 : 30), 0);
  } else {
    // chung cư cao: tường sáng, ban công, đèn vàng từng căn
    const [wall, trim] = pickOf(kc, [[0xd8b99a, 0xf1e8da], [0xc98f73, 0xefe2cf], [0xe3dccb, 0x9db0b4], [0xb87a64, 0xeaddc6], [0xcdbb9e, 0x8f6a55]]), B = lin(wall), T = lin(trim); start('pair', 'white'); const fh = r!.fh, H = floors * fh, P = rect(w, d); top = H;
    ring(hull, P, 0, fh, r!, 0, mul(T, 0.8), T, LOBBY); if (form === 1) { const m = Math.max(2, floors - 4) * fh, Q = rect(w * 0.76, d * 0.76); ring(hull, P, fh, m, r!, 1, mul(B, 0.88), B); roof(hull, P, m, T, lin(0x7fa06a), 1.1); ring(hull, Q, m, H, r!, floors - 4, B, B); roof(hull, Q, H, T, lin(0xb0a797), 1.2); } else { ring(hull, P, fh, H, r!, 1, mul(B, 0.88), B); roof(hull, P, H, T, lin(0xb0a797), 1.2); }
    const F = form === 1 ? floors - 4 : floors, xs = form === 2 ? [-w * 0.36, w * 0.36] : [-w * 0.27, w * 0.27]; for (const x of xs) for (const s of [1, -1]) if (form !== 1) hull.box(x + s * 1.95 - 0.18, x + s * 1.95 + 0.18, fh, H + 0.6, d / 2, d / 2 + 0.3, mix(B, T, 0.75), 'xXYZ');
    for (let f = 1; f < F; f++) for (const x of xs) { const y = f * fh; fine.box(x - 1.75, x + 1.75, y - 0.12, y + 0.06, d / 2, d / 2 + 1.1, T, 'xXYyZ'); fine.box(x - 1.75, x + 1.75, y + 0.06, y + 1, d / 2 + 1.03, d / 2 + 1.1, mix(T, lin(0x7fa0aa), 0.5), 'xXYzZ'); }
    if (form !== 1) tank(hull, -w * 0.2, -d * 0.15, H + 0.1, 1.1); roofTop(h, H + 0.1, mul(T, 0.8), { w: w * 0.7, d: d * 0.7 });
  }
  void top; const zf = d / 2 - (style === 'slab' ? 0.7 : 0), old = style === 'iron' || style === 'deco'; entry(h, c, c.doorX, 0, 2, { z: zf, paint: 0x2b2a2a, mold: old ? 0xcfb98a : 0x9aa1a6 }); h.put(`mai-thap-${old}-${h.tone % 3}`, () => canopy(old ? 4.2 : 6, 1.7, old ? seg([0x23403a, 0x5a2326, 0x3a3532], h.tone) : 0xb9c0c4, old), c.doorX, 0.35, zf, 0, { lv: 1 });
}
/** kiểu tháp theo thời xây và số tầng: nhà thấp thì gạch và gang, cao thì đá thụt bậc hay kính */
export function styleOf(phase: number, floors: number, code: number): [Style, number] {
  if (phase === 1) return ['iron', code % 3]; if (phase === 2) return floors < 15 ? ['iron', code % 3] : ['deco', 1 + (code % 2)]; if (phase === 4) return code % 3 === 2 ? ['glass', 2] : ['next', code % 2];
  if (floors < 12) return code % 3 ? ['iron', code % 3] : ['slab', 1]; const q = code % 7; return q < 2 ? ['deco', 1 + q] : q < 4 ? ['slab', q % 2] : ['glass', [0, 1, 3][q - 4]];
}
