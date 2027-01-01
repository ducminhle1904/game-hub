// Kho bộ phận người nặn bằng mặt cong, thay cho đầu, tay, chân KayKit: đầu có hốc mắt, mũi, cằm; mắt nhiều lớp; nắm tay có ngón; cẳng chân, bàn chân.
// Toạ độ dáng nghỉ của bộ xương KayKit (tay dang ngang, cao tới đỉnh đầu chừng 2,3). Mọi khối đưa qua `add` của kit() ở greek.mjs.
import * as THREE from 'three';
import { MATTER } from './polish.mjs';

export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
const bump = (x, s) => Math.exp(-(x / s) * (x / s));
const soft = (g, deg = 180) => { g.userData.crease = deg; return g; };

/** Mặt cong f(u, v) -> [x, y, z], u chạy sang phải (phía +X khi nhìn từ trước), v chạy xuống: mặt quay ra ngoài. wrap: khép vòng theo u. */
export function surf(nu, nv, f, { wrap = false, crease = 180 } = {}) {
  const pos = [], idx = [], w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(wrap && i === nu ? 0 : i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + w; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return soft(g, crease);
}
/** Thân theo một đường: mỗi nấc là vòng kín r(t, góc) quanh trục; hai đầu bịt tròn khi bán kính về 0. */
export function limb(pts, r, { n = 14, k = 12, crease = 180, flat = [1, 1] } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), fr = c.computeFrenetFrames(n, false), at = Array.from({ length: n + 1 }, (_, i) => c.getPointAt(i / n));
  return surf(k, n, (u, v) => {
    const i = Math.round(v * n), a = -u * Math.PI * 2, q = typeof r === 'function' ? r(i / n, a) : r, N = fr.normals[i], B = fr.binormals[i], x = Math.cos(a) * q * flat[0], y = Math.sin(a) * q * flat[1];
    return [at[i].x + N.x * x + B.x * y, at[i].y + N.y * x + B.y * y, at[i].z + N.z * x + B.z * y];
  }, { wrap: true, crease });
}
/** ống hai đầu tròn: bán kính q(t) nhân với nắp cầu ở hai đầu */
export const capsule = (pts, q, o = {}) => limb(pts, (t) => { const r = typeof q === 'function' ? q(t) : q, e = o.cap ?? 0.16; return r * Math.sqrt(Math.max(0, Math.min(1, 1 - Math.max(0, 1 - t / e) ** 2)) * Math.max(0, 1 - Math.max(0, 1 - (1 - t) / e) ** 2)) + 0.0004; }, o);

// ── Đầu ──
/** tâm và ba bán kính của sọ */
export const HEAD = { c: [0, 1.72, 0], r: [0.5, 0.515, 0.475] };
const EYE = { az: 0.4, el: 0.02 };
/** Điểm trên mặt theo hướng (az: 0 là trước mặt, dương sang +X; el: ngẩng lên), nhô thêm k mét. */
export function skull(az, el, k = 0, plain = false) {
  const d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], jaw = ss(0.1, -1, d[1]);
  let h = k;
  if (!plain && d[2] > 0) {
    const G = (a, e, sa, se) => bump(az - a, sa) * bump(el - e, se), two = (a, e, sa, se) => G(a, e, sa, se) + G(-a, e, sa, se);
    h += 0.03 * two(0.66, -0.36, 0.3, 0.24) - 0.036 * two(EYE.az, EYE.el, 0.23, 0.2) + 0.02 * two(0.36, 0.3, 0.28, 0.08)
      + 0.1 * G(0, -0.16, 0.085, 0.1) + 0.045 * G(0, 0.02, 0.075, 0.16) + 0.026 * two(0.1, -0.2, 0.06, 0.06)
      + 0.034 * G(0, -0.78, 0.24, 0.15) + 0.016 * G(0, -0.4, 0.15, 0.045) + 0.02 * G(0, -0.53, 0.12, 0.05) - 0.012 * G(0, -0.465, 0.17, 0.025);
  }
  return [d[0] * (HEAD.r[0] * (1 - 0.2 * jaw) + h), HEAD.c[1] + d[1] * (HEAD.r[1] + h), d[2] * (HEAD.r[2] * (1 - 0.05 * jaw) + h)];
}
/** tấm phẳng (x, y tính bằng mét quanh tâm mắt) ôm theo mặt */
const onFace = (az, el, x, y, k) => skull(az + x / 0.45, el + y / 0.5, k);

/** Đầu người: sọ, tai, mắt, mày, miệng. look: liếc ngang; lid: 0 mở to, 1 nheo; brow: độ dốc mày (dương = dữ). */
export function face(add, { skin, iris = 0x3a7bd0, brow = 0x8a5a24, lash = 0x2a1a1c, lid = 0.18, slant = 0.35, thick = 1, size = 1, smile = 0.4, lip = 0x6e2a28, ears = true }) {
  const at = [0, 0, 0], flesh = { matter: MATTER.skin }, gloss = { matter: MATTER.eye };
  // lưới dồn cột về mặt trước, nơi có mũi và hốc mắt
  add('head', surf(36, 24, (u, v) => { const s = u * 2 - 1, az = Math.PI * (0.42 * s + 0.58 * s ** 3); return skull(az, Math.PI * (0.5 - v)); }, { wrap: true }), skin, at, undefined, 1, flesh);
  add('head', limb([[0, 1.02, 0], [0, 1.2, 0], [0, 1.4, 0.02]], 0.16, { n: 3, k: 14 }), skin, at, undefined, 1, flesh);
  for (const s of [1, -1]) {
    const W = 0.093 * size, H = 0.112 * size, az = s * EYE.az, disc = (rx, ry, cx, cy, k, dome, n = 16, m = 2) => surf(n, m, (u, v) => {
      const a = u * Math.PI * 2, q = v, x = cx + Math.cos(a) * rx * q, y = cy + Math.sin(a) * ry * q, up = (1 - lid * 0.55) * H;
      return onFace(az, EYE.el, x, Math.min(y, up), k + dome * (1 - q * q));
    }, { wrap: true });
    add('head', disc(W, H, 0, 0, 0.006, 0.016), 0xfff8f0, at, undefined, 1, gloss);
    const ix = -s * 0.008 * size, iy = -0.004;
    add('head', disc(W * 0.7, H * 0.74, ix, iy, 0.017, 0.01), (p) => tint(iris, lerp(1.45, 0.5, ss(-0.05, 0.06, (p[1] - HEAD.c[1] - 0.01)))), at, undefined, 1, gloss);
    add('head', disc(W * 0.4, H * 0.44, ix, iy, 0.026, 0.004, 14, 2), 0x140c14, at, undefined, 1, gloss);
    add('head', disc(W * 0.2, H * 0.19, ix + 0.03 * size, 0.04 * size, 0.033, 0.003, 10, 2), 0xffffff, at, undefined, 1, gloss);
    add('head', disc(W * 0.1, H * 0.1, ix - 0.026 * size, -0.036 * size, 0.033, 0.002, 8, 1), 0xffffff, at, undefined, 1, gloss);
    // mi trên: dày ở đuôi mắt, hất nhẹ
    const line = Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = lerp(Math.PI * 0.94, -0.06, t), x = Math.cos(a) * W * 1.05, y = Math.min(Math.sin(a) * H * 1.05, (1 - lid * 0.55) * H * 1.02); return onFace(az, EYE.el, s * x, y + 0.006 + (t > 0.85 ? 0.008 : 0), 0.02); });
    add('head', limb(line, (t) => 0.004 + 0.015 * ss(0, 0.7, t) * (1 - 0.75 * ss(0.85, 1, t)), { n: 12, k: 6 }), lash, at, undefined, 1, { matter: MATTER.hair });
    // mày: đầu trong thấp và dày, đuôi thon
    const br = Array.from({ length: 6 }, (_, i) => { const t = i / 5; return onFace(az, EYE.el, s * lerp(-0.1, 0.13, t) * size, 0.155 * size + slant * lerp(-0.055, 0.05, t) + 0.022 * Math.sin(t * Math.PI), 0.02); });
    add('head', limb(br, (t) => 0.0285 * thick * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.16))) * (1 - 0.8 * ss(0.7, 1, t)), { n: 10, k: 7, flat: [1, 0.62] }), brow, at, undefined, 1, { matter: MATTER.hair });
    if (ears) {
      const m = new THREE.Matrix4().makeTranslation(s * 0.475, 1.7, -0.02).multiply(new THREE.Matrix4().makeRotationY(s * 0.35));
      add('head', surf(12, 8, (u, v) => { const a = u * 6.2832, q = Math.sin(v * Math.PI), y = Math.cos(a) * q * 0.115 * (1 - 0.18 * Math.cos(a + 0.4)), z = Math.sin(a) * q * 0.08, hole = bump(Math.hypot(y * 0.8, z * 1.2), 0.05) * (v < 0.5 ? 1 : 0); return [s * ((v < 0.5 ? 1 : -1) * 0.032 * Math.abs(Math.cos(v * Math.PI)) + 0.02 - hole * 0.035), y, z * s]; }, { wrap: true }), skin, at, undefined, 1, { ...flesh, m });
    }
  }
  // khoé miệng và nét môi
  const mouth = Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1; return skull(t * 0.3, -0.465 + smile * 0.14 * t * t, 0.013); });
  add('head', limb(mouth, (t) => 0.0125 * Math.sin(Math.PI * lerp(0.1, 0.9, t)), { n: 12, k: 5 }), lip, at, undefined, 1, flesh);
}
function tint(hex, k) { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; }
export { tint };

// ── Tay, chân ──
const side = (s) => (s > 0 ? 'l' : 'r');
/** Cánh tay trần từ vai tới cổ tay, có cơ vai, bắp tay, cẳng tay. k: độ vạm vỡ. */
export function arm(add, s, skin, k = 1) {
  const R = [[0.1, 0.1], [0.2, 0.142], [0.3, 0.118], [0.37, 0.122], [0.455, 0.094], [0.54, 0.116], [0.64, 0.1], [0.73, 0.074], [0.79, 0.07]];
  const rad = (x) => { const i = Math.max(1, R.findIndex((r) => r[0] >= x)), [a, p] = R[i - 1], [b, q] = R[i]; return lerp(p, q, ss(a, b, x)) * k; };
  const g = surf(10, 16, (u, v) => { const x = lerp(0.1, 0.79, v), a = u * Math.PI * 2 * s, q = rad(x) * (1 + 0.1 * Math.sin(a) * bump(x - 0.35, 0.08)); return [s * x, 1.107 + Math.sin(a) * q * 0.96, -0.004 + Math.cos(a) * q]; }, { wrap: true });
  add(`upperarm.${side(s)}`, g, skin, [0, 0, 0], undefined, 1, { matter: MATTER.skin, bind: { joint: `lowerarm.${side(s)}`, mix: (p) => ss(0.4, 0.51, Math.abs(p.x)) } });
}
/** Nắm tay cầm cán dọc trục Z ở khe cầm: mu bàn tay, bốn ngón gập, ngón cái. */
export function fist(add, s, skin, { glove } = {}) {
  const j = `hand.${side(s)}`, o = { matter: glove ? MATTER.leather : MATTER.skin }, c = glove ?? skin, at = [0, 0, 0];
  add(j, surf(12, 8, (u, v) => { const a = u * 6.2832 * s, e = Math.PI * (0.5 - v), P = (x, p) => Math.sign(x) * Math.abs(x) ** p, x = Math.sin(e), q = Math.cos(e); return [s * (0.822 - P(x, 0.8) * 0.098), 1.118 + P(Math.sin(a) * q, 0.75) * 0.068, P(Math.cos(a) * q, 0.75) * 0.118]; }, { wrap: true }), c, at, undefined, 1, o);
  for (let i = 0; i < 4; i++) {
    const z = 0.088 - i * 0.058, l = [1, 1.06, 1.02, 0.9][i];
    add(j, capsule([[s * 0.868, 1.136, z], [s * (0.9 + 0.052 * l), 1.116, z], [s * (0.9 + 0.066 * l), 1.046, z], [s * (0.9 + 0.03 * l), 0.987, z], [s * 0.868, 0.984, z]], (t) => lerp(0.036, 0.03, t), { n: 8, k: 6 }), c, at, undefined, 1, o);
  }
  add(j, capsule([[s * 0.775, 1.075, 0.085], [s * 0.8, 1.03, 0.125], [s * 0.855, 0.992, 0.105], [s * 0.905, 0.985, 0.07]], (t) => lerp(0.042, 0.032, t), { n: 7, k: 6 }), c, at, undefined, 1, o);
}
/** Chân trần từ hông tới cổ chân. */
export function leg(add, s, skin, k = 1) {
  const R = [[0.09, 0.07], [0.15, 0.074], [0.23, 0.1], [0.3, 0.094], [0.38, 0.112], [0.55, 0.128]];
  const rad = (y) => { const i = Math.max(1, R.findIndex((r) => r[0] >= y)), [a, p] = R[i - 1], [b, q] = R[i]; return lerp(p, q, ss(a, b, y)) * k; };
  const g = surf(10, 10, (u, v) => { const y = lerp(0.55, 0.09, v), a = u * Math.PI * 2, q = rad(y); return [s * 0.171 + Math.sin(a) * q, y, Math.cos(a) * q - 0.016 * bump(y - 0.22, 0.07)]; }, { wrap: true });
  add(`upperleg.${side(s)}`, g, skin, [0, 0, 0], undefined, 1, { matter: MATTER.skin, bind: { joint: `lowerleg.${side(s)}`, mix: (p) => 1 - ss(0.25, 0.34, p.y) } });
}
/** Bàn chân hay giày: mũi tròn, gót gọn, đế riêng màu. */
export function foot(add, s, col, { sole = 0x4a2c1c, matter = MATTER.leather, big = 1 } = {}) {
  const j = `foot.${side(s)}`, bind = { joint: `toes.${side(s)}`, mix: (p) => ss(0.07, 0.15, p.z) };
  const line = (v, grow = 0) => { const a = v * Math.PI * 2, c = Math.cos(a), z = c > 0 ? 0.05 + c * 0.235 : 0.05 + c * 0.16, w = (c > 0 ? 0.118 : 0.096) + grow; return [s * 0.171 + s * 0.012 * ss(0, 1, c) + Math.sin(a) * w * big, z * big + Math.sign(c) * grow * Math.abs(c)]; };
  add(j, surf(16, 6, (u, v) => {
    const [x, z] = line(u), q = Math.cos((1 - v) * Math.PI / 2) ** 0.62, t = ss(0.3, -0.08, z * (1 - v) + 0.02), top = lerp(0.128, 0.2, t), cx = s * 0.176, cz = lerp(-0.005, 0.05, v);
    return [cx + (x - cx) * q, 0.03 + (top - 0.03) * Math.sin((1 - v) * Math.PI / 2) ** 0.8, cz + (z - cz) * q];
  }, { wrap: true }), col, [0, 0, 0], undefined, 1, { matter, bind });
  add(j, surf(16, 3, (u, v) => { const [x, z] = line(u, v < 1 ? 0.012 : 0), y = [0.042, 0.03, 0.002, 0][Math.round(v * 3)], q = v < 1 ? 1 : 0.5; return [s * 0.176 + (x - s * 0.176) * q, y, 0.05 + (z - 0.05) * q]; }, { wrap: true, crease: 50 }), sole, [0, 0, 0], undefined, 1, { matter: MATTER.leather, bind });
}

// ── Thân ──
/** Điểm trên thân theo góc quanh trục (0 là trước ngực) và cao y, phồng thêm k. Vai rộng, eo thắt. */
const TR = [[0.5, 0.3, 0.235], [0.6, 0.285, 0.225], [0.7, 0.28, 0.22], [0.85, 0.318, 0.24], [1.0, 0.352, 0.258], [1.1, 0.34, 0.235], [1.17, 0.25, 0.19], [1.25, 0.15, 0.15]];
export function trunk(a, y, k = 0, muscle = 0) {
  const i = Math.max(1, TR.findIndex((r) => r[0] >= y - 1e-6)), [y0, x0, z0] = TR[i - 1], [y1, x1, z1] = TR[i], t = ss(y0, y1, y);
  let h = k;
  if (muscle && Math.cos(a) > 0) {
    const two = (c, yy, sa, sy) => (bump(a - c, sa) + bump(a + c, sa)) * bump(y - yy, sy);
    h += muscle * (0.05 * two(0.5, 1.0, 0.36, 0.075) - 0.022 * bump(a, 0.07) * ss(0.6, 0.7, y) - 0.012 * two(0.5, 0.9, 0.4, 0.016)
      + 0.022 * (two(0.2, 0.855, 0.13, 0.03) + two(0.2, 0.775, 0.12, 0.03) + two(0.19, 0.695, 0.11, 0.03)) + 0.014 * two(0.85, 0.74, 0.2, 0.07));
  } else if (muscle) h += muscle * 0.02 * (bump(Math.PI - Math.abs(a) - 0.5, 0.3) * bump(y - 1.0, 0.1)) - muscle * 0.012 * bump(Math.PI - Math.abs(a), 0.08);
  return [Math.sin(a) * (lerp(x0, x1, t) + h), y, Math.cos(a) * (lerp(z0, z1, t) + h)];
}
export const body = (k = 0, muscle = 0, y0 = 0.5, y1 = 1.25, nu = 44, nv = 24) => surf(nu, nv, (u, v) => trunk((u * 2 - 1) * Math.PI, lerp(y1, y0, v), k, muscle), { wrap: true });
/** dải vòng quanh thân ở cao y, dày r, bẹt theo h */
export const hoop = (y, k, r, { from = -Math.PI, to = Math.PI, dip = 0, n = 28, flat = 1 } = {}) => {
  const all = to - from > 6.28;
  return surf(n, 6, (u, v) => { const a = lerp(from, to, u), b = v * Math.PI * 2, c = trunk(a, y - dip * Math.cos(a), k + Math.cos(b) * r * flat); return [c[0], c[1] - Math.sin(b) * r, c[2]]; }, { wrap: all });
};
