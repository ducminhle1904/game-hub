// Medusa: da ngọc, mắt vàng đồng tử dọc, tóc là mười hai con rắn, áo vảy vàng, váy lục, đai rắn quấn hông.
import * as THREE from 'three';
import { MATTER } from './polish.mjs';
import { HEAD, arm, body, face, fist, foot, hoop, lerp, limb, skull, ss, surf, tint, trunk } from './sculpt.mjs';
import { GOLD, GOLD_HI, GOLD_LO, O, TAU, band, cap, cloth, flesh, gloss, gem, metal, ring, skirt, stud, cord } from './garb.mjs';

const SKIN = 0x96efbc, SCALE = 0x18b890, DRESS = 0x2c9a5c, DRESS_LO = 0x14523a, SCALP = 0x48a858, BELLY = 0xd6ee5c, BAND = 0x9a2c86, TONGUE = 0xf0385a, EYE = 0xffd21a;
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add3(a, b, -1);
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const key = (p) => p.map((x) => Math.round(x * 2000)).join();

/** mắt rắn: cầu thưa mà vẫn tròn, 24 con mắt nên phải nhẹ */
const bead = (r) => { const g = new THREE.SphereGeometry(r, 7, 4); g.userData.crease = 180; return g; };
/** B-spline bám theo các điểm, hai đầu đi đúng qua điểm: cua mềm, ống to không tự gấp vào nhau */
function path(pts) {
  const P = [pts[0], pts[0], ...pts, pts.at(-1), pts.at(-1)], n = P.length - 3;
  return (t) => {
    const s = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(s), f = s - i, w = [(1 - f) ** 3, 3 * f ** 3 - 6 * f * f + 4, -3 * f ** 3 + 3 * f * f + 3 * f + 1, f ** 3];
    return [0, 1, 2].map((k) => w.reduce((a, x, j) => a + x * P[i + j][k], 0) / 6);
  };
}
/** Tấm cong tô màu theo (u, v): nhớ màu theo vị trí đỉnh */
function painted(add, joint, nu, nv, f, col, o, wrap = false) {
  const map = new Map();
  const g = surf(nu, nv, (u, v) => { const p = f(u, v), k = key(p); if (!map.has(k)) map.set(k, col(u, v)); return p; }, { wrap, crease: 80 });
  add(joint, g, (p) => map.get(key(p)) ?? col(0, 0), O, undefined, 1, o);
}
/** Một con rắn liền khối: thân to ở gốc, lưng hoa văn, bụng vàng, đầu dẹt có mắt, lỗ mũi, lưỡi chẻ. */
function snake(add, joint, pts, { r0 = 0.11, r1 = 0.055, col, dark, belly = BELLY, eye = EYE, up = [0, 1, 0], n = 11, k = 6, head = 1, extra = {} }) {
  const c = path(pts), at = [], frame = [];
  let N = up;
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = c(t), T = unit(sub(c(Math.min(1, t + 0.01)), c(Math.max(0, t - 0.01))));
    N = unit(add3(N, T, -dot(N, T)));
    // kéo dần lưng quay lên trên
    const want = add3(up, T, -dot(up, T));
    if (Math.hypot(...want) > 0.3) N = unit(add3(N, unit(want), 0.25));
    at.push(p); frame.push([N, cross(T, N), T]);
  }
  const rad = (i) => lerp(r0, r1, ss(0, 0.85, i / n));
  const ringPt = (v, a) => { const i = Math.round(v * n), [N0, B] = frame[i], r = rad(i); return add3(add3(at[i], N0, Math.cos(a) * r * 0.92), B, Math.sin(a) * r); };
  const o = { matter: MATTER.eye, ...extra }, skin = { matter: MATTER.skin, ...extra };
  painted(add, joint, k, n, (u, v) => ringPt(v, (u - 0.5) * TAU), (u, v) => {
    // chuyển sắc êm: mảng màu gắt làm bộ rút lưới phải giữ mép màu, méo mất dáng ống
    const i = Math.round(v * n), a = Math.abs(u - 0.5) * 2, b = ss(0.55, 0.85, a), c = tint(col, 1.1 - 0.2 * a), d = tint(belly, 0.95), m = a < 0.3 && i % 3 === 1 ? 0.75 : 0, e = tint(dark, 1.1);
    return [0, 1, 2].map((k) => lerp(lerp(c[k], e[k], m), d[k], b));
  }, skin, true);
  if (!head) return;
  const [N0, B, T] = frame[n], R = r1 * head, base = add3(at[n], T, -R * 0.5), L = R * 4.1;
  const W = [[0, 0.9], [0.18, 1.35], [0.38, 1.62], [0.6, 1.3], [0.82, 0.95], [0.95, 0.6], [1, 0.04]];
  const wid = (v) => { const i = Math.max(1, W.findIndex((w) => w[0] >= v)), [a, p] = W[i - 1], [b, q] = W[i]; return lerp(p, q, (v - a) / (b - a)) * R; };
  const H = (v, a, k2 = 1) => { const w = wid(v), y = Math.cos(a) * w * (Math.cos(a) > 0 ? 0.66 : 0.5) * k2; return add3(add3(add3(base, T, v * L), N0, y), B, Math.sin(a) * w * k2); };
  painted(add, joint, 8, 5, (u, v) => H(v, (u - 0.5) * TAU), (u, v) => {
    const a = Math.abs(u - 0.5) * 2;
    return tint(a > 0.6 ? belly : a < 0.1 && v > 0.15 && v < 0.6 ? dark : col, 1.1 - 0.15 * a);
  }, skin, true);
  for (const s of [1, -1]) {
    const E = H(0.46, s * 1.02, 1.02);
    add(joint, bead(r1 < 0.04 ? 0.018 : 0.034), eye, E, undefined, 1, { matter: 0.35, ...extra });
    add(joint, stud(R * 0.22), 0x180c10, add3(E, unit(add3(add3(T, N0, 0.5), B, s)), R * 0.4), undefined, 1, o);
    add(joint, cord([add3(base, T, L * 0.96), add3(base, T, L * 1.22), add3(add3(add3(base, T, L * 1.46), B, s * R * 0.55), N0, -R * 0.25)], R * 0.14, 3, 3), TONGUE, O, undefined, 1, o);
  }
}

export default function medusa(add) {
  face(add, { skin: SKIN, iris: EYE, brow: 0x1e5a40, lash: 0x0e2a20, lid: 0.16, slant: 0.5, size: 1.12, thick: 0.7, smile: 0.45, lip: 0x8a2a5c, ears: false });
  // mống vàng phủ lại, đồng tử dọc
  for (const s of [1, -1]) {
    const S = 1.12, W = 0.093 * S, H = 0.112 * S, ix = -s * 0.008 * S;
    const disc = (rx, ry, cx, cy, k, dome) => surf(18, 2, (u, v) => { const a = u * TAU, x = cx + Math.cos(a) * rx * v, y = cy + Math.sin(a) * ry * v; return skull(s * 0.4 + x / 0.45, 0.02 + Math.min(y, 0.91 * H) / 0.5, k + dome * (1 - v * v)); }, { wrap: true });
    add('head', disc(W * 0.74, H * 0.78, ix, -0.004, 0.031, 0.006), (p) => tint(0xffd21a, lerp(0.75, 1.25, ss(1.79, 1.69, p[1]))), O, undefined, 1, { matter: 0.25 });
    add('head', disc(W * 0.15, H * 0.68, ix, -0.004, 0.039, 0.003), 0x120a08, O, undefined, 1, gloss);
    add('head', disc(W * 0.16, H * 0.15, ix + 0.032, 0.042, 0.045, 0.002), 0xffffff, O, undefined, 1, gloss);
  }
  // vảy lấp lánh ở thái dương và gò má
  for (const s of [1, -1]) for (const [az, el, r] of [[0.9, 0.22, 0.034], [0.98, 0.13, 0.034], [0.88, 0.08, 0.028], [0.7, -0.27, 0.027], [0.8, -0.24, 0.024], [0.75, -0.35, 0.02]])
    add('head', stud(r), SCALE, skull(s * az, el, 0.002), [-el, s * az, 0, 'YXZ'], [0.85, 1.05, 0.28], { matter: 0.14 });

  // da đầu phủ vảy
  cap(add, SCALP, { edge: (a) => lerp(lerp(0.6, 0.3, ss(0.3, 1, a)), -0.75, ss(0.9, 1.5, a)), n: 13, thick: 0.07, wave: 1.4 });
  // khúc rắn cuộn kín sọ
  const greens = [[0x58d040, 0x14602c], [0xa8e030, 0x3c7a18], [0x24c088, 0x086048]];
  [[0, 1.35, 0.5], [0.9, 0.95, 2.2], [-0.9, 0.95, 4], [2.1, 0.95, 1], [-2.1, 0.95, 5], [3.14, 0.55, 0.2], [2.35, 0.2, 2.6], [-2.35, 0.2, 0.9], [1.45, 0.45, 3.4], [-1.45, 0.45, 5.6], [2.8, -0.25, 1.7], [-2.8, -0.25, 4.4], [1.9, -0.3, 0.3], [-1.9, -0.3, 3], [3.14, 1.25, 1.6], [2.75, 0.3, 5], [-2.75, 0.3, 2], [3.14, 0.1, 1.2], [3.14, -0.18, 3]].forEach(([az, el, turn], i) => {
    const pts = Array.from({ length: 6 }, (_, j) => { const t = j / 5 - 0.5, a = turn + t * 2.6; return skull(az + (Math.cos(a) * 0.34) / Math.max(0.35, Math.cos(el)), el + Math.sin(a) * 0.3, 0.075 + 0.03 * (0.5 - Math.abs(t)), true); });
    const [col] = greens[i % 3];
    add('head', limb(pts, (t) => 0.082 * Math.max(0.004, Math.sin(Math.PI * t)) ** 0.5, { n: 7, k: 5 }), () => tint(col, 0.75 + 0.12 * (i % 3)), O, undefined, 1, flesh);
  });

  // mười hai con rắn: [az, el gốc, các điểm tiếp theo]
  const S = [
    [0, 1.12, [0.03, 2.5, 0.08], [0.14, 2.69, 0.05], [0.04, 2.86, 0.16], [-0.04, 2.86, 0.34]],
    [0.75, 0.86, [0.35, 2.33, 0.34], [0.53, 2.46, 0.3], [0.43, 2.66, 0.36], [0.5, 2.68, 0.54]],
    [-0.75, 0.86, [-0.38, 2.33, 0.32], [-0.38, 2.54, 0.36], [-0.62, 2.6, 0.32], [-0.7, 2.5, 0.5]],
    [1.45, 0.68, [0.66, 2.16, 0.08], [0.86, 2.32, -0.02], [1.04, 2.22, 0.08], [1.1, 2.24, 0.34]],
    [-1.45, 0.68, [-0.68, 2.14, 0.06], [-0.9, 2.14, -0.04], [-0.96, 2.36, 0.06], [-1.06, 2.44, 0.28]],
    [1.6, 0.14, [0.7, 1.8, -0.02], [0.84, 1.62, 0.06], [0.72, 1.45, 0.14], [0.84, 1.38, 0.34]],
    [-1.6, 0.14, [-0.72, 1.76, -0.02], [-0.94, 1.72, 0.04], [-0.98, 1.52, 0.12], [-0.9, 1.52, 0.36]],
    [2.35, 0.8, [0.44, 2.36, -0.4], [0.34, 2.6, -0.48], [0.6, 2.74, -0.38], [0.76, 2.66, -0.18]],
    [-2.35, 0.8, [-0.46, 2.32, -0.42], [-0.68, 2.44, -0.46], [-0.6, 2.68, -0.38], [-0.4, 2.7, -0.24]],
    [2.2, 0.02, [0.54, 1.68, -0.46], [0.76, 1.6, -0.46], [0.74, 1.38, -0.4], [0.94, 1.36, -0.24]],
    [-2.2, 0.02, [-0.56, 1.66, -0.46], [-0.6, 1.44, -0.52], [-0.82, 1.36, -0.4], [-1.0, 1.46, -0.22]],
    [3.14, 0.45, [0.02, 1.93, -0.7], [0.18, 1.7, -0.7], [-0.06, 1.52, -0.66], [0.06, 1.44, -0.86]],
  ];
  S.forEach(([az, el, ...pts], i) => {
    const [col, dark] = greens[i % 3], root = skull(az, el, -0.04, true), out = unit(sub(root, HEAD.c));
    snake(add, 'head', [root, add3(root, out, 0.17), ...pts], { col, dark, up: unit([out[0] * 0.5, 1, out[2] * 0.5]), r0: 0.13, r1: 0.068, head: 1.18 });
  });

  // băng đô đẩy lên trán, hai hình thoi vàng
  const bandAt = (az, t) => skull(az, 0.53 + 0.05 * Math.cos(az) + t * 0.085, 0.092 - 0.012 * t * t, true);
  add('head', surf(32, 2, (u, v) => bandAt((u * 2 - 1) * Math.PI, 1 - 2 * v), { wrap: true }), BAND, O, undefined, 1, cloth);
  for (const t of [-1, 1]) add('head', limb(Array.from({ length: 25 }, (_, i) => bandAt((i / 24) * TAU - Math.PI, t)), 0.012, { n: 32, k: 4 }), GOLD_HI, O, undefined, 1, metal);
  for (const s of [1, -1]) add('head', gem(0.06), 0xffe04a, skull(s * 0.25, 0.58, 0.105, true), [-0.55, s * 0.25, 0, 'YXZ'], [1.2, 0.85, 0.35], metal);

  // thân
  add('chest', limb([[0, 1.08, 0], [0, 1.2, 0], [0, 1.34, 0.01]], (t) => lerp(0.2, 0.15, t), { n: 4, k: 14 }), SKIN, O, undefined, 1, flesh);
  add('chest', body(0.012, 0, 0.56, 1.17, 24, 8), DRESS, O, undefined, 1, cloth);
  // vảy vàng xếp lớp: hàng dưới nằm dưới hàng trên
  for (let row = 0; row < 5; row++) {
    const y = 1.16 - row * 0.082, n = 20;
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) / 2) / n) * TAU - Math.PI, da = (TAU / n) * 0.6;
      add('chest', surf(2, 2, (u, v) => { const x = (u * 2 - 1) * Math.sqrt(Math.max(0.02, 1 - v ** 2.4)); return trunk(a + x * da, y - v * 0.125, 0.022 + 0.026 * v - 0.012 * x * x); }, { crease: 60 }),
        (p) => tint(row % 2 ? 0xe8b844 : 0xc8942c, lerp(1.35, 0.75, ss(y - 0.11, y, p[1]))), O, undefined, 1, metal);
    }
  }
  add('chest', hoop(1.165, 0.04, 0.026, { dip: 0.035 }), GOLD_HI, O, undefined, 1, metal);
  add('chest', stud(0.05), 0x30e8a0, trunk(0, 1.12, 0.07), undefined, [1, 1.25, 0.6], gloss);

  skirt(add, DRESS, DRESS_LO, { r0: 0.31, r1: 0.53, y0: 0.64, y1: 0.07, n: 10, deep: 0.045, hem: GOLD, hemH: 0.065 });
  // đai rắn vàng quấn hông: vòng to, đầu ngẩng trước bụng
  add('hips', hoop(0.65, 0.07, 0.048), 0xf4c040, O, undefined, 1, metal);
  snake(add, 'hips', [trunk(-0.55, 0.64, 0.09), trunk(-0.1, 0.57, 0.11), trunk(0.3, 0.56, 0.13), trunk(0.4, 0.66, 0.17)], { col: 0xf4c040, dark: 0xb07a18, belly: 0xffe08a, eye: 0xff3040, r0: 0.04, r1: 0.062, n: 10, k: 7, head: 1.1 });

  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r';
    arm(add, s, SKIN, 0.86); fist(add, s, SKIN);
    add(`upperarm.${q}`, stud(0.14), GOLD, [s * 0.235, 1.16, 0], undefined, [1.05, 0.9, 1.05], metal);
    add(`upperarm.${q}`, ring(0.122, 0.016, 'x', 18), GOLD_HI, [s * 0.3, 1.11, 0], undefined, 1, metal);
    // vòng tay rắn: hai vòng vàng và đầu rắn ngóc ở mu cẳng tay
    band(add, s, 0.55, 0.108, 0.022, 0xf4c040); band(add, s, 0.64, 0.096, 0.022, 0xf4c040);
    snake(add, `lowerarm.${q}`, [[s * 0.55, 1.215, 0], [s * 0.62, 1.22, 0.01], [s * 0.68, 1.23, 0.02]], { col: 0xf4c040, dark: 0xb07a18, belly: 0xffe08a, eye: 0x30e8a0, r0: 0.022, r1: 0.028, n: 3, k: 5, head: 1.25 });
    band(add, s, 0.75, 0.082, 0.016, GOLD_HI);
    for (let i = 0; i < 4; i++) add(`hand.${q}`, limb([[s * 0.9, 1.0, 0.088 - i * 0.058], [s * 0.868, 0.975, 0.088 - i * 0.058], [s * 0.83, 0.955, 0.088 - i * 0.058]], (t) => 0.022 * (1 - t) + 0.002, { n: 2, k: 4 }), GOLD_HI, O, undefined, 1, metal);
    foot(add, s, GOLD, { sole: GOLD_LO, matter: MATTER.metal });
  }
}
