// Kho đồ mặc cho tướng nặn bằng sculpt.mjs: tóc, râu, áo, tay áo, váy, áo choàng, đai, vòng, dép, vòng lá, cán vũ khí, cung.
// Mọi hàm nhận `add` của kit() ở greek.mjs và toạ độ dáng nghỉ (tay dang ngang, mặt quay +Z, phía trái của nhân vật là +X). s = 1 là bên trái, -1 là bên phải.
// Mẫu dùng: greek-achilles.mjs (giáp), greek-medea.mjs (váy, tóc dài, khăn).
import * as THREE from 'three';
import { MATTER } from './polish.mjs';
import { HEAD, capsule, foot, hoop, lerp, limb, skull, ss, surf, tint, trunk } from './sculpt.mjs';

export const O = [0, 0, 0], TAU = Math.PI * 2;
export const metal = { matter: MATTER.metal }, cloth = { matter: MATTER.cloth }, hide = { matter: MATTER.leather }, hair = { matter: MATTER.hair }, gloss = { matter: MATTER.eye }, glow = { matter: MATTER.glow }, flesh = { matter: MATTER.skin };
export const GOLD = 0xe0a23a, GOLD_HI = 0xffd886, GOLD_LO = 0x9a6420, STEEL = 0xa9bace, HIDE = 0x6e3f26, SKIN = 0xffc9a0;
export const q = (s) => (s > 0 ? 'l' : 'r');

/** Bọc `add`: lưới surf() lớn hơn `over` tam giác thì lấy thưa còn f (ngang), fv (dọc) lần, giữ đúng đỉnh gốc. Khối gốc gọn thì bộ dựng khỏi rút mạnh làm răng cưa. keep(khớp, nu, nv) = lưới phải giữ nguyên. */
export const thin = (add, { f = 0.65, fv = f, over = 150, least = [6, 3], keep } = {}) => (joint, g, ...rest) => {
  const I = g.index, P = g.attributes.position, w = I && g.type === 'BufferGeometry' && I.getX(0) === 0 && I.getX(2) === 1 ? I.getX(1) : 0, nu = w - 1, nv = P.count / w - 1;
  if (!w || P.count % w || I.count / 3 <= over || keep?.(joint, nu, nv)) return add(joint, g, ...rest);
  const mu = Math.min(nu, Math.max(least[0], Math.round(nu * f))), mv = Math.min(nv, Math.max(Math.min(nv, least[1]), Math.round(nv * fv))), pos = [], idx = [];
  for (let j = 0; j <= mv; j++) for (let i = 0; i <= mu; i++) { const k = Math.round((j * nv) / mv) * w + Math.round((i * nu) / mu); pos.push(P.getX(k), P.getY(k), P.getZ(k)); }
  for (let j = 0; j < mv; j++) for (let i = 0; i < mu; i++) { const a = j * (mu + 1) + i, b = a + mu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(idx); out.userData = g.userData;
  return add(joint, out, ...rest);
};
/** mức thưa của Atalanta, Orpheus, Perseus: đầu, tròng mắt và váy giữ nguyên */
export const LEAN = { f: 0.6, fv: 0.65, over: 0, least: [5, 3], keep: (joint, nu, nv) => (joint === 'head' && nv >= 20 && nu === 36) || nv <= 2 || (joint === 'hips' && nu >= 36) };

// ── Mảnh nhỏ ──
export const stud = (r) => { const g = new THREE.IcosahedronGeometry(r, r > 0.03 ? 1 : 0); g.userData.crease = 180; return g; };
/** viên ngọc mài: dùng với gloss */
export const gem = (r) => new THREE.OctahedronGeometry(r, 0);
/** vòng tròn bán kính r, dày t; trục: 'x' ôm cánh tay, 'y' ôm cổ hay cán, 'z' nhìn từ trước */
export const ring = (r, t, axis = 'y', n = 20, k = 6) => { const g = new THREE.TorusGeometry(r, t, k, n); if (axis === 'x') g.rotateY(Math.PI / 2); if (axis === 'y') g.rotateX(Math.PI / 2); g.userData.crease = 180; return g; };
/** khối tiện quanh trục Y: [[bán kính, cao], ...] từ dưới lên */
export const turned = (pts, n = 14, crease = 50) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n); g.userData.crease = crease; return g; };
/** lá dẹt hai đầu nhọn dọc trục Y từ gốc toạ độ, sống giữa nổi, cong ra +Z theo `bend` */
export const leaf = (len, w, bend = 0, d = 0.014) => surf(4, 5, (u, v) => { const a = -u * TAU, c = Math.cos(a), p = w * Math.sin(Math.PI * Math.min(1, 0.03 + 0.97 * v) ** 0.8); return [c * p, len * v, Math.sin(a) * d * (1 - Math.abs(c)) * 2 * Math.sin(Math.PI * v) + bend * v * v]; }, { wrap: true, crease: 40 });
/** sợi tròn qua các điểm, thon hai đầu */
export const cord = (pts, r, n = 14, k = 6) => limb(pts, (t) => r * Math.min(1, 6 * t + 0.3, 6 * (1 - t) + 0.3), { n, k });

// ── Tóc ──
/** Chỏm tóc ôm sọ. edge(a) = độ ngẩng của mép tóc theo góc |az| (0 trước mặt, PI sau gáy; rad), n = số lọn quanh đầu, part = độ sâu đường ngôi giữa, thick = dày. */
export function cap(add, col, { edge = (a) => lerp(0.62, -0.75, ss(0.5, 1.5, a)), n = 26, thick = 0.06, part = 0, wave = 0.5, shine = 1 } = {}) {
  const lock = (az, v) => Math.abs(Math.sin((az * n) / 2 + wave * Math.sin(v * 5)));
  add('head', surf(n * 3, 12, (u, v) => {
    const az = (u * 2 - 1) * Math.PI, a = Math.abs(az), w = v ** 0.85, el = lerp(Math.PI / 2, edge(a), w), tuck = v >= 1 ? -thick - 0.01 : 0;
    const groove = part * Math.exp(-((az / 0.1) ** 2)) * (1 - ss(0.1, 0.9, 1 - v) * 0.2);
    return skull(az, el, thick * (1 - 0.25 * v) + tuck + 0.016 * lock(az, v) * ss(0.1, 0.4, v) - groove, true);
  }, { wrap: true, crease: 75 }), (p) => {
    const az = Math.atan2(p[0], p[2]), el = Math.atan2(p[1] - HEAD.c[1], Math.hypot(p[0], p[2])), v = (Math.PI / 2 - el) / (Math.PI / 2 - edge(Math.abs(az)));
    return tint(col, (0.62 + 0.5 * lock(az, Math.min(1, Math.max(0, v)) ** (1 / 0.85))) * shine);
  }, O, undefined, 1, hair);
}
/** Lọn tóc dẹt thon đuôi, có rãnh sợi. pts là các điểm đường sống. bind để đuôi tóc dài theo ngực thay vì theo đầu: { joint: 'chest', mix: (p) => ss(1.3, 1.0, p.y) } */
export function lock(add, pts, r, col, { flat = 0.6, tip = 0.15, n = 12, curl = 0, bind, joint = 'head', shine = 1 } = {}) {
  const top = pts[0][1], low = pts.at(-1)[1];
  add(joint, limb(curl ? pts.map((p, i) => [p[0] + Math.sin(i * 2.1) * curl, p[1], p[2] + Math.cos(i * 2.1) * curl]) : pts, (t, a) => r * (0.5 + 0.9 * Math.sin(Math.PI * (0.18 + 0.6 * t))) * lerp(1, tip, ss(0.55, 1, t)) * (1 + 0.1 * Math.cos(a * 4)) * (t >= 1 ? 0.1 : 1), { n, k: 9, flat: [1, flat] }),
    (p) => tint(col, (top === low ? 1 : lerp(0.7, 1.2, ss(top, low, p[1]))) * shine), O, undefined, 1, { ...hair, bind });
}
/** Râu quai nón liền khối, mép dưới chia lọn. drop = dài thêm dưới cằm (m), full = độ dày, n = số lọn */
export function beard(add, col, { drop = 0.16, full = 0.075, n = 9, from = 1.28, stache = 0.06 } = {}) {
  const low = (a) => -0.62 - 0.35 * Math.cos(a * 1.1);
  add('head', surf(n * 5, 9, (u, v) => {
    const az = lerp(-from, from, u), a = Math.abs(az), up = lerp(-0.56, 0.02, ss(0.2, from, a)), el = lerp(up, low(az), v), clump = Math.abs(Math.sin(u * Math.PI * n)), side = ss(0, 0.12, u) * ss(1, 0.88, u);
    const p = skull(az, el, 0.005 + full * side * Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.75)) * (0.75 + 0.35 * clump), true), d = drop * (1 - ss(0.1, 0.95, a)) * ss(0.25, 1, v) * (0.72 + 0.4 * clump);
    return [p[0] * (1 - d * 0.9), p[1] - d, p[2] + d * 0.12];
  }, { crease: 75 }), (p) => tint(col, lerp(0.72, 1.18, ss(1.15, 1.6, p[1])) * (0.85 + 0.25 * Math.abs(Math.sin(Math.atan2(p[0], p[2]) * n * 1.25)))), O, undefined, 1, { ...hair, two: tint(col, 0.4) });
  if (stache) for (const s of [1, -1]) add('head', limb(Array.from({ length: 6 }, (_, i) => { const t = i / 5; return skull(s * lerp(0.02, 0.42, t), -0.385 - 0.16 * t * t + (t > 0.8 ? 0.03 : 0), 0.035 + 0.02 * Math.sin(t * Math.PI)); }), (t) => stache * (0.75 + 0.35 * Math.sin(Math.PI * (t * 0.8 + 0.1))) * lerp(1, 0.15, ss(0.5, 1, t)), { n: 10, k: 8, flat: [1, 0.7] }), tint(col, 1.12), O, undefined, 1, hair);
}

// ── Áo, váy ──
/** Áo ôm thân từ y0 lên y1, có nếp vải chéo. k = phồng so với thân, fold = sâu nếp, slim = eo thon và ngực nữ nhẹ */
export function bodice(add, col, { k = 0.02, y0 = 0.56, y1 = 1.22, fold = 0.012, slim = 0, neck = 0, dir = 1 } = {}) {
  add('chest', surf(40, 16, (u, v) => {
    const a = (u * 2 - 1) * Math.PI, y = lerp(y1 - neck * Math.exp(-((a / 0.5) ** 2)), y0, v), f = Math.sin(a * 2.6 * dir + y * 21) * fold * ss(0.02, 0.2, v), w = slim * (-0.05 * Math.exp(-(((y - 0.72) / 0.13) ** 2)) * (0.4 + Math.abs(Math.sin(a))) + 0.045 * Math.exp(-(((y - 0.98) / 0.075) ** 2)) * (Math.exp(-(((a - 0.45) / 0.34) ** 2)) + Math.exp(-(((a + 0.45) / 0.34) ** 2))) - 0.03 * ss(0.95, 1.15, y));
    return trunk(a, y, k + f + w);
  }, { wrap: true }), (p) => tint(col, lerp(0.82, 1.1, ss(y0, y1, p[1]))), O, undefined, 1, cloth);
}
/** Váy xếp nếp mềm, gấu bám theo đùi cùng bên khi chạy. Bán kính r0 ở y0 (trên) ra r1 ở y1 (gấu); n = số nếp; hem = màu viền gấu, hemH = cao viền */
export function skirt(add, col, lo, { r0 = 0.31, y0 = 0.62, r1 = 0.5, y1 = 0.12, n = 14, deep = 0.035, follow = 0.75, hem, hemH = 0.05, flat = 0.88, joint = 'hips' } = {}) {
  const at = (a, v, k = 0) => { const y = lerp(y0, y1, v), r = lerp(r0, r1, v ** 0.85) + Math.cos(a * n) * deep * (0.25 + 0.75 * v) + k; return [Math.sin(a) * r, y + 0.02 * Math.cos(a * n) * ss(0.8, 1, v), Math.cos(a) * r * flat]; };
  for (const s of [1, -1]) {
    const bind = { joint: `upperleg.${q(s)}`, mix: (p) => follow * ss(y0, y1, p.y) * Math.min(1, Math.abs(p.x) / 0.22 + 0.2) }, A = (u) => (s > 0 ? u : u - 1) * Math.PI;
    add(joint, surf(n * 3, 7, (u, v) => at(A(u), v)), (p) => tint(col, lerp(0.62, 1.1, ss(y1, y0, p[1])) * (0.86 + 0.2 * Math.cos(Math.atan2(p[0], p[2] / flat) * n))), O, undefined, 1, { ...cloth, two: lo, bind });
    if (hem !== undefined) {
      add(joint, surf(n * 3, 2, (u, v) => at(A(u), lerp(1 - hemH / (y0 - y1), 1, v), 0.008)), hem, O, undefined, 1, { ...metal, bind });
      add(joint, limb(Array.from({ length: n * 3 + 1 }, (_, i) => at(A(i / (n * 3)), 1, 0.004)), 0.012, { n: n * 3, k: 5 }), tint(hem, 1.25), O, undefined, 1, { ...metal, bind });
    }
  }
}
/** Áo choàng sau lưng, nửa dưới theo hông. w0 rộng vai, w1 rộng gấu, trim = màu hai viền gấu */
export function cape(add, col, lo, { w0 = 0.3, w1 = 0.52, y0 = 1.24, y1 = 0.13, z0 = 0.3, z1 = 0.46, folds = 11, trim, dark = 0.6 } = {}) {
  const at = (u, v) => { const x = 1 - u * 2, f = Math.sin(x * folds + 0.6) * 0.6 + Math.sin(x * folds * 1.73 - 1) * 0.3; return [x * lerp(w0, w1, ss(0, 0.9, v)), lerp(y0, y1, v) + 0.02 * Math.cos(x * folds + 0.6) * ss(0.7, 1, v) - 0.05 * x * x * (1 - v), -lerp(z0, z1, ss(0, 0.8, v)) - 0.05 * f * (0.25 + v) + 0.2 * x * x * (1 - 0.35 * v)]; };
  const bind = { joint: 'hips', mix: (p) => ss(1.1, 0.45, p.y) };
  add('chest', surf(34, 11, at), (p) => tint(col, lerp(dark, 1.2, ss(y1, y0, p[1]))), O, undefined, 1, { ...cloth, two: lo, bind });
  if (trim !== undefined) for (const v of [0.915, 0.995]) add('chest', limb(Array.from({ length: 41 }, (_, i) => { const p = at(i / 40, v); return [p[0], p[1], p[2] - 0.01]; }), 0.013, { n: 40, k: 4 }), trim, O, undefined, 1, { ...metal, bind });
}
/** Tay áo quanh cánh tay từ x0 ra x1 (vai 0,16; khuỷu 0,46; cổ tay 0,78), loe ra r1, rủ xuống `drop` */
export function sleeve(add, s, col, lo, { x0 = 0.14, x1 = 0.46, r0 = 0.16, r1 = 0.19, drop = 0.04, folds = 7, trim } = {}) {
  const at = (u, v) => { const a = u * TAU * s, x = lerp(x0, x1, v), r = lerp(r0, r1, v) * (1 + 0.07 * Math.cos(a * folds) * v), y = Math.sin(a); return [s * x, 1.112 + y * r - (y < 0 ? drop * v * -y : 0), Math.cos(a) * r * 1.02]; };
  const bind = x1 > 0.5 ? { joint: `lowerarm.${q(s)}`, mix: (p) => ss(0.42, 0.52, Math.abs(p.x)) } : undefined;
  add(`upperarm.${q(s)}`, surf(folds * 3, 6, at, { wrap: true }), (p) => tint(col, lerp(1.1, 0.78, ss(x0, x1, Math.abs(p[0])))), O, undefined, 1, { ...cloth, two: lo, bind });
  if (trim !== undefined) add(`upperarm.${q(s)}`, limb(Array.from({ length: folds * 3 + 1 }, (_, i) => at(i / (folds * 3), 1)), 0.016, { n: folds * 3, k: 5 }), trim, O, undefined, 1, { ...metal, bind });
}
/** Dải vải vắt chéo ngực từ vai bên s xuống hông bên kia, ôm theo thân */
export function sash(add, s, col, { w = 0.07, k = 0.05, y0 = 1.17, y1 = 0.62, a0 = 0.95, a1 = -0.9, edge } = {}) {
  const at = (u, v) => { const t = v, a = s * lerp(a0, a1, t), y = lerp(y0, y1, t) + (u - 0.5) * w * 2; return trunk(a, Math.min(1.22, y), k + 0.016 * Math.sin(Math.PI * u)); };
  add('chest', surf(6, 20, (u, v) => at(s > 0 ? 1 - u : u, v)), col, O, undefined, 1, { ...cloth, two: tint(col, 0.5) });
  if (edge !== undefined) for (const u of [0.02, 0.98]) add('chest', limb(Array.from({ length: 13 }, (_, i) => at(u, i / 12)), 0.012, { n: 18, k: 5 }), edge, O, undefined, 1, metal);
}
/** Đai lưng da hoặc vải, khoá tròn phía trước */
export function belt(add, col, { y = 0.6, k = 0.05, r = 0.04, buckle, stone, matter = hide } = {}) {
  add('hips', hoop(y, k, r, { flat: 0.5 }), col, O, undefined, 1, matter);
  const z = trunk(0, y, k + r * 0.5)[2];
  if (buckle !== undefined) add('hips', surf(18, 4, (u, v) => { const a = u * TAU, d = v * 0.07; return [Math.cos(a) * d, y + Math.sin(a) * d, z + 0.03 * (1 - v ** 3)]; }, { wrap: true }), buckle, O, undefined, 1, metal);
  if (stone !== undefined) add('hips', stud(0.032), stone, [0, y, z + 0.035], undefined, [1, 1, 0.6], gloss);
}
/** Vòng ôm cánh tay tại x (bắp 0,3; cẳng 0,56; cổ tay 0,74) */
export const band = (add, s, x, r, t, col, o = metal) => add(`${x < 0.46 ? 'upperarm' : 'lowerarm'}.${q(s)}`, ring(r, t, 'x', 16, 5), col, [s * x, 1.107, 0], undefined, 1, o);
/** Bao cẳng tay từ x0 tới x1 */
export const bracer = (add, s, col, { x0 = 0.52, x1 = 0.745, r0 = 0.126, r1 = 0.096, o = hide, edge } = {}) => {
  add(`lowerarm.${q(s)}`, surf(16, 5, (u, v) => { const a = u * TAU * s, r = lerp(r0, r1, v) + 0.008 * Math.sin(v * Math.PI); return [s * lerp(x0, x1, v), 1.107 + Math.sin(a) * r, Math.cos(a) * r]; }, { wrap: true }), col, O, undefined, 1, o);
  if (edge !== undefined) { band(add, s, x0 + 0.001, r0, 0.017, edge); band(add, s, x1, r1, 0.017, edge); }
};
/** Dép: bàn chân trần, đế, quai mu bàn chân và dây quấn ống chân tới y cao `to` */
export function sandals(add, s, skin, col, { to = 0.3, turns = 3 } = {}) {
  foot(add, s, skin, { sole: col, matter: MATTER.skin });
  const cx = s * 0.176;
  for (const [y, z, w] of [[0.128, 0.14, 0.11], [0.165, 0.05, 0.1]]) add(`foot.${q(s)}`, limb([[cx - w, y - 0.08, z + 0.012], [cx - w * 0.6, y, z + 0.004], [cx, y + 0.018, z], [cx + w * 0.6, y, z + 0.004], [cx + w, y - 0.08, z + 0.012]], 0.019, { n: 10, k: 5 }), col, O, undefined, 1, hide);
  for (const m of [1, -1]) add(`lowerleg.${q(s)}`, limb(Array.from({ length: turns * 8 + 1 }, (_, i) => { const t = i / (turns * 8), a = m * t * turns * Math.PI + Math.PI, y = lerp(0.13, to, t), r = lerp(0.084, 0.108, ss(0.12, 0.26, y)); return [s * 0.171 + Math.sin(a) * r, y, Math.cos(a) * r - 0.006]; }), 0.013, { n: turns * 9, k: 5 }), col, O, undefined, 1, hide);
}
/** Vòng lá quanh đầu ở cao y (so với tâm sọ), R = bán kính, hở trước trán `gap` */
export function wreath(add, cols, { y = 0.27, R = 0.56, gap = 0.12, n = 9, len = 0.2, w = 0.05, berry, o = cloth } = {}) {
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const a = s * (gap + (i / n) * 2.7), P = [Math.sin(a) * R, HEAD.c[1] + y + i * 0.008, Math.cos(a) * R * 0.97];
    for (const up of [1, -1]) {
      const m = new THREE.Matrix4().makeTranslation(...P).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeRotationZ(-s * (Math.PI / 2 - up * 0.5)));
      add('head', leaf(len, w, 0.03), cols[(i + (up > 0 ? 0 : 1)) % cols.length], O, undefined, 1, { ...o, m });
    }
    if (berry !== undefined && i % 2) add('head', stud(0.03), berry, [P[0] * 1.05, P[1], P[2] * 1.05], undefined, 1, gloss);
  }
  add('head', limb(Array.from({ length: 25 }, (_, i) => { const a = lerp(-2.9, 2.9, i / 24); return [Math.sin(a) * R, HEAD.c[1] + y + Math.abs(a) * 0.02, Math.cos(a) * R * 0.97]; }), 0.017, { n: 36, k: 5 }), tint(cols[0], 0.6), O, undefined, 1, hide);
}

// ── Vũ khí (w = hand('r') hoặc hand('l'), +Y dọc cán) ──
/** Cán tròn có quấn da ở chỗ cầm và các vòng kim loại ở những độ cao `rings` */
export function haft(add, w, y0, y1, r, col, { rings = [], wrap = HIDE, trim = GOLD_HI, knots = 0 } = {}) {
  const o = { m: w.m };
  add(w.j, limb([[0, y0, 0], [0, (y0 + y1) / 2, 0], [0, y1, 0]], (t, a) => r * (1 + (knots ? 0.14 * Math.abs(Math.sin(t * knots * Math.PI)) ** 6 + 0.05 * Math.sin(a * 3 + t * 9) : 0)), { n: knots ? 26 : 8, k: 9 }), (p) => col, O, undefined, 1, { ...o, ...hide });
  for (let i = -3; i <= 3; i++) add(w.j, ring(r * 1.15, 0.018, 'y', 10, 4), i % 2 ? wrap : tint(wrap, 1.35), [0, i * 0.036, 0], undefined, 1, { ...o, ...hide });
  for (const y of rings) add(w.j, turned([[r, y - 0.026], [r * 1.4, y - 0.018], [r * 1.4, y + 0.018], [r, y + 0.026]]), trim, O, undefined, 1, { ...o, ...metal });
}
/** Cung cong kép dọc trục Z, bụng hướng -Y (đúng chiều tay trái của clip bắn cung). L = nửa dài, dây căng giữa hai đầu */
export function bow(add, w, col, { L = 0.78, deep = 0.3, r = 0.034, tip = GOLD_HI, wrap = HIDE, string = 0xf4ecd8 } = {}) {
  const o = { m: w.m }, at = (t) => { const z = t * L, k = Math.abs(t); return [0, 0.02 - deep * (k ** 1.7) + deep * 0.62 * ss(0.72, 1, k), z]; };
  add(w.j, limb(Array.from({ length: 21 }, (_, i) => at(i / 10 - 1)), (t) => { const k = Math.abs(t * 2 - 1); return r * (1.15 - 0.55 * k) * (1 + 0.15 * Math.exp(-(((k - 0.35) / 0.12) ** 2))); }, { n: 40, k: 8, flat: [1.25, 0.85] }), col, O, undefined, 1, { ...o, ...hide });
  for (let i = -3; i <= 3; i++) add(w.j, ring(r * 1.25, 0.016, 'z', 10, 4), i % 2 ? wrap : tint(wrap, 1.35), [0, 0.02, i * 0.034], undefined, 1, { ...o, ...hide });
  for (const s of [1, -1]) {
    add(w.j, capsule([at(s * 0.93), at(s)], r * 0.8, { n: 5, k: 7 }), tip, O, undefined, 1, { ...o, ...metal });
    add(w.j, ring(r * 1.2, 0.012, 'z', 12, 5), tip, at(s * 0.3), undefined, 1, { ...o, ...metal });
  }
  add(w.j, limb([at(-0.97), at(0.97)], 0.006, { n: 2, k: 4 }), string, O, undefined, 1, { ...o, ...cloth });
}
