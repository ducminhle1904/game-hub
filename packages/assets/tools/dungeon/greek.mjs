// Mười tướng Hy Lạp: đồ đeo và vũ khí dựng bằng code, khối three.js, mỗi mảnh gắn vào một khớp KayKit.
// Đồ trên thân dùng toạ độ dáng nghỉ. Vũ khí dùng toạ độ khe cầm: +Y dọc cán (giáo, trượng), khiên nằm trong mặt XY quay mặt +Z, cung dọc trục Z với bụng hướng -Y.
import * as THREE from 'three';
import { color } from './extras.mjs';

const V = (p) => new THREE.Vector3(...p);
const GOLD = 0xe9b44c, GOLD_HI = 0xffd978, GOLD_LO = 0xb9822c, LE = 0x7a4a30;

// ── Khối ──
export const lathe = (pts, n = 12, a = Math.PI * 2, s = 0) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n, s, a);
export const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
export const gem = (r) => new THREE.OctahedronGeometry(r, 0);
export const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const ring = (r, t, n = 20, k = 6) => new THREE.TorusGeometry(r, t, k, n);
export const slab = (pts, d, bev = 0.012) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: d, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 1 });
  return g.translate(0, 0, -d / 2);
};
/** ống theo đường cong, bán kính r(t) */
export function tube(pts, r, n = 16, k = 6) {
  const c = new THREE.CatmullRomCurve3(pts.map(V)), g = new THREE.TubeGeometry(c, n, 1, k), P = g.attributes.position;
  const R = typeof r === 'function' ? r : () => r;
  for (let i = 0; i <= n; i++) {
    const o = c.getPointAt(i / n), q = R(i / n);
    for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j; P.setXYZ(a, o.x + (P.getX(a) - o.x) * q, o.y + (P.getY(a) - o.y) * q, o.z + (P.getZ(a) - o.z) * q); }
  }
  return g;
}
/** lá nhọn hai đầu, dài theo Y, có gân nổi */
const leaf = (len, w) => gem(1).scale(w, len / 2, w * 0.35);

function trs(p = [0, 0, 0], rot = [0, 0, 0], s = 1) {
  return new THREE.Matrix4().compose(V(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], rot[3] ?? 'XYZ')), V(Array.isArray(s) ? s : [s, s, s]));
}

/** Gom mảnh: add(khớp, khối, màu, vị trí, xoay, tỉ lệ, tuỳ chọn). `two` = màu mặt trong của tấm mỏng; `bind(p)` = [khớp2, trọng số]; `m` = ma trận đặt sau cùng. */
export function kit() {
  const out = [];
  function add(joint, geo, col, p, rot, s, { two, bind, m, smooth } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, M = trs(p, rot, s);
    if (m) M.premultiply(m);
    const tris = [], flip = M.determinant() < 0;
    for (let i = 0; i < P.count; i += 3) {
      const t = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(P, i + k).applyMatrix4(M));
      if (flip) t.reverse();
      const n = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0]));
      if (n.length() > 1e-7) tris.push([t, n.normalize()]);
    }
    const emit = (c, back) => {
      const pos = [], nrm = [], idx = [], joint2 = bind ? bind.joint : null, mix = [];
      for (const [t, n] of tris) {
        for (const v of back ? [t[0], t[2], t[1]] : t) {
          const w = back ? v.clone().addScaledVector(n, -0.01) : v;
          idx.push(pos.length); pos.push(w.toArray()); nrm.push((back ? n.clone().negate() : n).toArray());
          if (bind) mix.push(bind.mix(w));
        }
      }
      // bóng mượt: pháp tuyến toả từ tâm khối
      if (smooth && !back) { const o = new THREE.Vector3().setFromMatrixPosition(M); pos.forEach((v, i) => { nrm[i] = new THREE.Vector3(...v).sub(o).normalize().toArray(); }); }
      out.push({ joint, joint2, mix, pos, nrm, idx, col: color(c), glow: 0 });
    };
    emit(col, false);
    if (two !== undefined) emit(two, true);
  }
  return { add, out };
}

/** váy xếp nếp: gấu blend một phần theo đùi cùng bên để khi chạy chân không xuyên qua */
function skirt(add, r0, y0, r1, y1, col, inner, { n = 18, depth = 0.035, follow = 0.75, hem } = {}) {
  const R = 4, w = n * 2 + 1, pos = [], idx = [];
  const rad = (v, i) => r0 + (r1 - r0) * v + (i % 2 ? -depth * v : depth * v * 0.4);
  for (let j = 0; j <= R; j++) for (let i = 0; i <= n * 2; i++) {
    const v = j / R, a = (i / (n * 2)) * Math.PI * 2, r = rad(v, i);
    pos.push(Math.sin(a) * r, y0 + (y1 - y0) * v, Math.cos(a) * r);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < n * 2; i++) { const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const ng = g.toNonIndexed(), P = ng.attributes.position;
  for (const side of [1, -1]) {
    const part = [];
    for (let i = 0; i < P.count; i += 3) if ((P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) * side > 0) for (let k = 0; k < 3; k++) part.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k));
    const h = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(part, 3));
    const bind = { joint: `upperleg.${side > 0 ? 'l' : 'r'}`, mix: (v) => follow * Math.min(1, Math.max(0, (y0 - v.y) / (y0 - y1))) * Math.min(1, Math.abs(v.x) / 0.22 + 0.25) };
    add('hips', h, col, [0, 0, 0], undefined, 1, { two: inner, bind });
    if (hem !== undefined) for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2, b = ((i + 1) / (n * 2)) * Math.PI * 2;
      if (Math.sin((a + b) / 2) * side <= 0) continue;
      const p = [Math.sin(a) * (rad(1, i) + 0.012), y1 + 0.02, Math.cos(a) * (rad(1, i) + 0.012)], q = [Math.sin(b) * (rad(1, i + 1) + 0.012), y1 + 0.02, Math.cos(b) * (rad(1, i + 1) + 0.012)];
      add('hips', tube([p, q], 0.022, 1, 4), hem, [0, 0, 0], undefined, 1, { bind });
    }
  }
}

/** áo choàng buông sau lưng, nửa dưới theo hông */
function cape(add, w, y0, y1, col, inner, { z = -0.31, flare = 0.3, wave = 5 } = {}) {
  const C = 16, R = 8, pos = [], idx = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) {
    const u = i / C - 0.5, v = j / R;
    pos.push(u * w * (1 + v * 0.5), y0 + (y1 - y0) * v, z - v * flare * Math.sin(Math.PI * (0.25 + v * 0.35)) - Math.cos(u * Math.PI * wave) * 0.04 * (0.3 + v) + u * u * 0.5 * (1 - v * 0.3));
  }
  const s = C + 1;
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = j * s + i; idx.push(a, a + 1, a + s, a + 1, a + s + 1, a + s); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  add('chest', g, col, [0, 0, 0], undefined, 1, { two: inner, bind: { joint: 'hips', mix: (v) => Math.min(1, Math.max(0, (y0 - v.y) / (y0 - y1)) * 1.1) } });
}

const TORSO = [[0.02, 0.5], [0.335, 0.5], [0.362, 0.62], [0.345, 0.8], [0.33, 0.98], [0.3, 1.12], [0.2, 1.22], [0.14, 1.27]];
const torso = (add, c) => add('chest', lathe(TORSO, 18), c);
function belt(add, c, { y = 0.6, r = 0.385, buckle = GOLD } = {}) {
  add('hips', lathe([[r - 0.04, -0.05], [r, -0.045], [r + 0.012, 0], [r, 0.045], [r - 0.04, 0.05]], 20), c, [0, y, 0]);
  add('hips', ring(0.06, 0.018, 10, 5), buckle, [0, y, r + 0.012]);
  add('hips', gem(0.035), GOLD_HI, [0, y, r + 0.015]);
}
/** giáp cầu vai và cổ tay áo */
function shoulders(add, c, trim, r = 0.155) {
  for (const s of [1, -1]) {
    const j = `upperarm.${s > 0 ? 'l' : 'r'}`, m = trs([s * 0.31, 1.13, 0], [0, 0, -s * 1.25]);
    add(j, lathe([[r * 1.05, -0.1], [r * 1.14, -0.04], [r * 0.95, 0.05], [r * 0.55, 0.1], [0.01, 0.115]], 12), c, [0, 0, 0], undefined, 1, { m });
    add(j, ring(r * 1.1, 0.02, 14, 5), trim, [0, -0.06, 0], [Math.PI / 2, 0, 0], 1, { m });
  }
}
/** dây quai giày quấn ống chân */
function straps(add, c) {
  for (const s of [1, -1]) for (const y of [0.17, 0.27]) add(`lowerleg.${s > 0 ? 'l' : 'r'}`, ring(0.118, 0.018, 12, 5), c, [s * 0.171, y, 0.005], [Math.PI / 2, 0, 0]);
}
/** vòng lá quanh đầu, hở phía sau */
function laurel(add, col, dark, cy, R, gap) {
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) {
    const a = gap * 0.3 + i * 0.31, x = s * Math.sin(a) * R, z = Math.cos(a) * R, y = cy + i * 0.014;
    for (const u of [-1, 1]) add('head', leaf(0.21, 0.052), i % 2 ? col : dark, [x * (1 + 0.015 * u), y + u * 0.048, z * (1 + 0.015 * u)], [0, s * a, -s * (Math.PI / 2 - u * 0.6), 'YXZ']);
    if (i % 2) add('head', gem(0.028), col, [x * 1.04, y, z * 1.04]);
  }
  add('head', tube(Array.from({ length: 13 }, (_, k) => { const a = -2.5 + (k / 12) * 5; return [Math.sin(a) * R, cy + Math.abs(a) * 0.045, Math.cos(a) * R]; }), 0.018, 24, 4), dark);
}
/** cán vũ khí dọc trục Y của khe, có quấn da */
function shaft(add, w, y0, y1, r, col, grip) {
  add(w.j, cyl(r, r * 1.1, y1 - y0, 9), col, [0, (y0 + y1) / 2, 0], undefined, 1, { m: w.m });
  for (let i = -3; i <= 3; i++) add(w.j, ring(r * 1.12, 0.012, 9, 4), grip, [0, i * 0.045, 0], [Math.PI / 2, 0, 0], 1, { m: w.m });
}

const achilles = (add, hand) => {
  const BLUE = 0x2f62c0, BLUE_HI = 0x3f7ae8, BLUE_LO = 0x1e428c;
  torso(add, GOLD);
  for (const s of [1, -1]) add('chest', ball(0.13, 1), 0xf3c763, [s * 0.125, 0.99, 0.238], undefined, [1.05, 0.78, 0.5]);
  for (let i = 0; i < 6; i++) add('chest', ball(0.066, 1), 0xf3c763, [(i % 2 ? 1 : -1) * 0.068, 0.85 - Math.floor(i / 2) * 0.092, 0.315], undefined, [1, 0.68, 0.38]);
  add('chest', ring(0.17, 0.028, 22, 6), GOLD_HI, [0, 1.23, 0], [Math.PI / 2, 0, 0]);
  shoulders(add, BLUE, GOLD_HI);
  // tua váy chiến: từng dải da xanh viền vàng, đinh tán
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), bind = { joint: `upperleg.${s > 0 ? 'l' : 'r'}`, mix: (v) => Math.max(0, Math.min(0.6, (0.6 - v.y) * 2.6)) };
    add('hips', slab([[-0.066, 0.13], [0.066, 0.13], [0.072, -0.09], [0, -0.14], [-0.072, -0.09]], 0.025, 0.008), i % 2 ? BLUE : BLUE_LO, [s * 0.4, 0.47, c * 0.4], [-0.16, a, 0, 'YXZ'], 1, { bind });
    add('hips', box(0.13, 0.035, 0.045), GOLD, [s * 0.416, 0.39, c * 0.416], [-0.16, a, 0, 'YXZ'], 1, { bind });
    add('hips', gem(0.026), GOLD_HI, [s * 0.41, 0.53, c * 0.41], undefined, 1, { bind });
  }
  belt(add, LE);
  cape(add, 0.8, 1.2, 0.2, 0x2450a8, BLUE_LO);
  // mũ Corinth hở mặt
  const DOME = 0xd99f3a;
  add('head', lathe([[0.54, -0.17], [0.552, 0.05], [0.51, 0.28], [0.37, 0.46], [0.17, 0.55], [0.01, 0.57]], 22, Math.PI * 1.42, Math.PI * 0.29), DOME, [0, 1.68, 0], undefined, 1, { two: GOLD_LO });
  add('head', lathe([[0.552, 0], [0.505, 0.23], [0.365, 0.41], [0.165, 0.5], [0.01, 0.52]], 22), DOME, [0, 1.75, 0]);
  add('head', ring(0.552, 0.032, 32, 6), 0xf6d27a, [0, 1.78, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; add('head', gem(0.024), GOLD_HI, [Math.sin(a) * 0.585, 1.78, Math.cos(a) * 0.585]); }
  for (const s of [1, -1]) {
    // tấm che má
    add('head', slab([[-0.11, 0.2], [0.1, 0.2], [0.075, -0.24], [-0.02, -0.33], [-0.12, -0.18]], 0.045), DOME, [s * 0.46, 1.62, 0.28], [0, s * 1.05, 0], [s, 1, 1]);
    add('head', tube([[s * 0.34, 1.82, 0.47], [s * 0.2, 1.9, 0.53], [s * 0.04, 1.84, 0.56]], 0.022, 8, 5), GOLD_HI);
  }
  add('head', box(0.065, 0.25, 0.055), DOME, [0, 1.73, 0.548], [-0.12, 0, 0]);
  // mào: đế vàng rồi hàng lông xanh dựng đứng
  const arc = (a, r) => [0, 1.72 + Math.sin(a) * r, Math.cos(a) * r];
  add('head', tube(Array.from({ length: 11 }, (_, i) => arc(0.75 + (i / 10) * 2.5, 0.575)), 0.045, 30, 6), GOLD_HI);
  for (let i = 0; i < 30; i++) {
    const a = 0.72 + (i / 29) * 2.75, len = 0.3 + 0.06 * Math.sin((i / 29) * Math.PI) - (i % 2) * 0.03;
    for (const s of [-1, 0, 1]) {
      const p = arc(a, 0.57 + len / 2 - Math.abs(s) * 0.025);
      add('head', slab([[-0.04, -len / 2], [0.04, -len / 2], [0.052, len / 2 - 0.05], [0.005, len / 2], [-0.045, len / 2 - 0.035]], 0.028, 0), [BLUE_HI, BLUE, BLUE_HI][(i + s + 1) % 3], [s * 0.045, p[1], p[2]], [a - Math.PI / 2 - 0.12, Math.PI / 2, 0, 'XYZ']);
    }
  }
  straps(add, LE);
  // khiên tròn: vành, vòng nổi, mặt trời tám cánh, đinh tán
  const sh = hand('l'), at = { m: sh.m }, C = (z) => [0, 0.04, z];
  const disc = (pts, col, z, n = 30) => add(sh.j, lathe(pts, n), col, C(z), [Math.PI / 2, 0, 0], 1, at);
  disc([[0.01, 0.02], [0.5, -0.04], [0.52, 0.0]], GOLD_LO, 0.1);
  disc([[0.5, 0], [0.44, 0.045], [0.3, 0.085], [0.01, 0.11]], GOLD, 0.1);
  add(sh.j, ring(0.5, 0.034, 36, 6), GOLD_HI, C(0.105), undefined, 1, at);
  add(sh.j, ring(0.37, 0.022, 32, 5), BLUE, C(0.168), undefined, 1, at);
  add(sh.j, ring(0.305, 0.016, 28, 5), GOLD_HI, C(0.187), undefined, 1, at);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; add(sh.j, gem(0.028), 0xf4e3b4, [Math.sin(a) * 0.44, 0.04 + Math.cos(a) * 0.44, 0.148], undefined, 1, at); }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, long = i % 2 ? 0.18 : 0.25;
    add(sh.j, slab([[-0.04, 0.07], [0.04, 0.07], [0, long]], 0.022, 0.006), 0xffe9a8, C(0.21), [0, 0, a], 1, at);
  }
  add(sh.j, ball(0.085, 1), GOLD_HI, C(0.215), undefined, [1, 1, 0.55], at);
  // giáo
  const sp = hand('r'), w = { m: sp.m };
  shaft(add, sp, -0.58, 1.42, 0.033, 0x8a5a36, LE);
  add(sp.j, cyl(0.046, 0.055, 0.13, 9), GOLD, [0, 1.45, 0], undefined, 1, w);
  add(sp.j, gem(1), 0xdfe7ee, [0, 1.68, 0], undefined, [0.1, 0.22, 0.04], w);
  add(sp.j, gem(1), 0xaab6c4, [0, 1.62, 0], undefined, [0.028, 0.18, 0.055], w);
  add(sp.j, cyl(0, 0.045, 0.14, 6), GOLD_LO, [0, -0.63, 0], [Math.PI, 0, 0], 1, w);
  for (const s of [1, -1]) add(sp.j, leaf(0.2, 0.03), BLUE_HI, [s * 0.055, 1.3, 0], [0, 0, s * 0.35], 1, w);
};

const medea = (add, hand) => {
  const PU = 0x6b3fc4, PU_LO = 0x3b2370, MOON = 0xffea55, VEIL = 0x9a62ea, VEIL_LO = 0x6a3cb4;
  torso(add, PU);
  skirt(add, 0.38, 0.64, 0.54, 0.1, 0x5630a6, PU_LO, { n: 18, hem: GOLD });
  belt(add, GOLD, { buckle: 0x3a2358 });
  add('chest', tube([[-0.27, 1.2, 0.12], [-0.02, 0.98, 0.355], [0.3, 0.64, 0.27]], 0.055, 14, 7), 0x2a1a4a);
  for (let i = 0; i < 5; i++) { const t = i / 4; add('chest', gem(0.032), GOLD_HI, [-0.2 + t * 0.42, 1.12 - t * 0.4, 0.37 + Math.sin(t * Math.PI) * 0.045]); }
  add('chest', ring(0.18, 0.032, 22, 6), GOLD, [0, 1.22, 0], [Math.PI / 2, 0, 0]);
  add('chest', gem(0.06), 0xd0a8ff, [0, 1.14, 0.3]);
  for (const s of [1, -1]) add(`upperarm.${s > 0 ? 'l' : 'r'}`, ring(0.13, 0.026, 14, 5), GOLD, [s * 0.4, 1.11, 0], [0, Math.PI / 2, 0]);
  cape(add, 0.88, 1.27, 0.12, VEIL, VEIL_LO, { wave: 6 });
  // tóc đen: chỏm tròn kín đầu, mái rẽ ngôi buông hai bên trán
  const H1 = 0x241a2e;
  const on = (az, y, R = 0.565) => { const h = y - 1.68, q = Math.sqrt(Math.max(0.01, R * R - h * h)); return [Math.sin(az) * q, y, Math.cos(az) * q]; };
  add('head', lathe([[0.515, 0.22], [0.45, 0.34], [0.32, 0.46], [0.17, 0.535], [0.01, 0.56]], 24), H1, [0, 1.68, 0]);
  // hai mảng tóc liền, rẽ ngôi giữa: mép dưới cao ở trán, xuôi xuống che tai
  const edge = [[0, 2.14], [0.35, 2.07], [0.7, 1.94], [0.95, 1.74], [1.15, 1.46], [1.45, 1.3], [1.9, 1.36]];
  const low = (a) => { const i = Math.max(1, edge.findIndex((e) => e[0] >= a)), [a0, y0] = edge[i - 1], [a1, y1] = edge[i]; return y0 + (y1 - y0) * ((a - a0) / (a1 - a0)); };
  for (const s of [1, -1]) {
    const N = 16, M = 8, pts = [], tri = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const a = 0.02 + (i / N) * 1.88, v = j / M, y = 2.25 + (low(a) - 2.25) * v;
      pts.push(on(s * a, y, 0.558 + 0.03 * Math.sin(Math.PI * v) + (i % 3 === 1 ? 0.01 : 0)));
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j, b = a + M + 1;
      for (const t of [[a, a + 1, b], [b, a + 1, b + 1]]) tri.push(...(s > 0 ? t : [t[0], t[2], t[1]]).flatMap((k) => pts[k]));
    }
    add('head', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)), H1, [0, 0, 0], undefined, 1, { two: H1 });
  }
  add('head', tube([on(0, 2.24, 0.575), on(0, 2.17, 0.578), on(0, 2.1, 0.57)], (t) => 0.014 * (1 - t * 0.5), 6, 4), 0xc99a86);
  add('head', ring(0.53, 0.018, 36, 5), GOLD, [0, 1.985, 0.0], [Math.PI / 2 - 0.1, 0, 0]);
  add('head', gem(0.05), 0xd0a8ff, [0, 2.04, 0.545], undefined, [0.8, 1.2, 0.6]);
  // khăn tím chỉ trùm nửa sau đầu, rủ xuống lưng
  add('head', lathe([[0.6, 0.0], [0.545, 0.27], [0.4, 0.46], [0.2, 0.565], [0.01, 0.595]], 20, Math.PI, Math.PI / 2), VEIL, [0, 1.68, -0.02], undefined, 1, { two: VEIL_LO });
  add('head', lathe([[0.54, -0.44], [0.61, -0.24], [0.6, 0.0]], 22, Math.PI * 1.3, Math.PI * 0.35), VEIL, [0, 1.68, -0.02], undefined, 1, { two: VEIL_LO });
  add('head', tube(Array.from({ length: 17 }, (_, i) => { const a = -2.4 + i * 0.3; return [Math.sin(a) * 0.6, 1.68 + Math.cos(a) * 0.595, -0.02]; }), 0.016, 40, 4), GOLD_LO);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI / 2 + ((i + 0.5) / 7) * Math.PI, x = Math.sin(a), z = Math.cos(a);
    add('head', tube([[x * 0.28, 2.2, z * 0.28 - 0.02], [x * 0.56, 1.95, z * 0.56 - 0.02], [x * 0.61, 1.66, z * 0.61 - 0.02], [x * 0.5, 1.26, z * 0.52 - 0.04]], (t) => 0.012 + 0.024 * Math.sin(t * 2.8), 14, 5), i % 2 ? 0xb688f6 : VEIL_LO);
  }
  // trăng khuyết
  const moon = [], MR = 0.315;
  for (let i = 0; i <= 22; i++) { const a = 0.55 - (Math.PI + 1.1) * (i / 22); moon.push([Math.cos(a) * MR, Math.sin(a) * MR]); }
  for (let i = 21; i >= 1; i--) { const a = 0.55 - (Math.PI + 1.1) * (i / 22); moon.push([Math.cos(a) * MR * 0.79, Math.sin(a) * MR * 0.79 + 0.115]); }
  add('head', slab(moon, 0.07, 0.022), MOON, [0, 2.57, 0.16]);
  add('head', cyl(0.035, 0.06, 0.16, 8), GOLD, [0, 2.27, 0.14]);
  // đuốc
  const t = hand('r'), w = { m: t.m };
  shaft(add, t, -0.58, 1.12, 0.036, 0x4a3560, GOLD_LO);
  add(t.j, lathe([[0.04, 0], [0.075, 0.08], [0.115, 0.17], [0.09, 0.18], [0.01, 0.13]], 12), GOLD, [0, 1.1, 0], undefined, 1, w);
  add(t.j, ring(0.115, 0.018, 14, 5), GOLD_HI, [0, 1.27, 0], [Math.PI / 2, 0, 0], 1, w);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; add(t.j, leaf(0.16, 0.025), GOLD_HI, [Math.sin(a) * 0.09, 1.2, Math.cos(a) * 0.09], [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35], 1, w); }
  add(t.j, lathe([[0.01, 0], [0.09, 0.07], [0.08, 0.17], [0.035, 0.29], [0.005, 0.38]], 7), 0xff8a26, [0, 1.25, 0], undefined, 1, w);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; add(t.j, leaf(0.22, 0.04), 0xffd04a, [Math.sin(a) * 0.075, 1.4 + i * 0.02, Math.cos(a) * 0.075], [Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15], 1, w); }
};

const asclepius = (add, hand) => {
  const W = 0xf6f0e0, W_LO = 0xd8d0bc, GR = 0x3fb488, HAIR = 0xe8e2d6, SN = 0x3fc46e, SN_LO = 0x24874a;
  torso(add, W);
  skirt(add, 0.38, 0.64, 0.51, 0.13, W, W_LO, { n: 14, hem: GR });
  belt(add, GR);
  add('chest', tube([[0.27, 1.22, 0.02], [0.16, 1.08, 0.3], [-0.12, 0.82, 0.37], [-0.34, 0.6, 0.24], [-0.38, 0.55, -0.08]], (t) => 0.1 - 0.02 * t, 20, 8), GR);
  add('chest', tube([[0.3, 1.24, 0.08], [0.2, 1.06, 0.38], [-0.09, 0.79, 0.45], [-0.36, 0.56, 0.31]], 0.018, 18, 5), GOLD_HI);
  add('chest', gem(0.07), 0x8dffe0, [0.25, 1.17, 0.25]);
  add('chest', ring(0.08, 0.018, 14, 5), GOLD, [0.25, 1.17, 0.245], [-0.3, 0.6, 0]);
  cape(add, 0.76, 1.25, 0.2, GR, 0x2b8a68);
  // tóc bạc: búi khối ít mặt, to, lún sâu vào nhau; lớp lót cùng màu nằm dưới
  const IVORY = 0xf6eeda, GROOVE = 0xd9ceb4;
  add('head', lathe([[0.525, 0], [0.49, 0.21], [0.36, 0.37], [0.18, 0.455], [0.01, 0.475]], 16), IVORY, [0, 1.78, -0.02]);
  add('head', lathe([[0.42, -0.38], [0.515, -0.2], [0.527, 0.01]], 10, Math.PI, Math.PI / 2), IVORY, [0, 1.78, -0.02]);
  for (let i = 0, n = 54; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 1.28, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), z = Math.cos(a) * q;
    if (z > 0.2 && y < 0.6) continue;
    add('head', ball(0.15 * (0.88 + ((i * 7) % 5) * 0.06), 0), IVORY, [Math.sin(a) * q * 0.48, 1.75 + y * 0.42, z * 0.48], [i, i * 2, 0]);
  }
  // ria hai bên và miệng lộ phía trên râu
  add('head', tube([[-0.07, 1.385, 0.535], [0, 1.37, 0.545], [0.07, 1.385, 0.535]], 0.018, 8, 5), 0x8a4a42);
  for (const s of [1, -1]) add('head', tube([[s * 0.01, 1.47, 0.56], [s * 0.14, 1.45, 0.545], [s * 0.27, 1.37, 0.48]], (t) => 0.048 * (1 - t * 0.75), 10, 6), IVORY);
  // râu một khối, thon xuống ngực, ôm cong theo mặt; mép trên chừa miệng và ria
  const bend = (x, y) => 0.5 - x * x * 0.75 - Math.max(0, 1.38 - y) * 0.2;
  const beard = slab([[-0.34, 1.52], [-0.24, 1.4], [-0.12, 1.33], [0, 1.315], [0.12, 1.33], [0.24, 1.4], [0.34, 1.52], [0.31, 1.31], [0.21, 1.16], [0.1, 1.07], [0, 0.94], [-0.1, 1.07], [-0.21, 1.16], [-0.31, 1.31]], 0.1, 0.035).toNonIndexed();
  const B = beard.attributes.position;
  for (let i = 0; i < B.count; i++) B.setZ(i, B.getZ(i) + bend(B.getX(i), B.getY(i)) - 0.05);
  add('head', beard, IVORY);
  for (const [x0, x1, y1] of [[-0.24, -0.17, 1.2], [-0.12, -0.08, 1.1], [0, 0, 1.01], [0.12, 0.08, 1.1], [0.24, 0.17, 1.2]]) {
    const pt = (t) => { const x = x0 + (x1 - x0) * t + Math.sin(t * 5) * 0.012, y = 1.35 + (y1 - 1.35) * t; return [x, y, bend(x, y) + 0.036]; };
    add('head', tube([pt(0), pt(0.35), pt(0.7), pt(1)], (t) => 0.016 * (1 - t * 0.7), 8, 4), GROOVE);
  }
  laurel(add, 0xf2c14e, 0xd09a30, 1.9, 0.565, 0.5);
  straps(add, LE);
  // gậy có rắn quấn
  const g = hand('r'), w = { m: g.m };
  add(g.j, lathe([[0.01, -0.6], [0.042, -0.59], [0.047, 0.7], [0.08, 1.08], [0.055, 1.18], [0.01, 1.2]], 9), 0x94643c, [0, 0, 0], undefined, 1, w);
  for (const [y, a] of [[-0.25, 0.8], [0.45, 3.4], [0.85, 1.9]]) add(g.j, ball(0.03, 0), 0x6b4326, [Math.sin(a) * 0.045, y, Math.cos(a) * 0.045], undefined, 1, w);
  const P = [];
  for (let i = 0; i <= 30; i++) { const a = i * 0.48, y = -0.45 + i * 0.0525; P.push([Math.sin(a) * 0.082, y, Math.cos(a) * 0.082]); }
  P.push([0.04, 1.2, 0.075], [0.11, 1.27, 0.035], [0.19, 1.29, 0.01]);
  add(g.j, tube(P, (t) => 0.018 + 0.042 * Math.min(1, t * 2.5), 64, 6), SN, [0, 0, 0], undefined, 1, w);
  const curve = new THREE.CatmullRomCurve3(P.map(V));
  for (let i = 4; i < 44; i++) {
    const p = curve.getPointAt(i / 46), out = new THREE.Vector3(p.x, 0, p.z).normalize().multiplyScalar(0.048 * Math.min(1, i / 18));
    add(g.j, gem(0.026), i % 2 ? SN_LO : 0xc9e86a, p.add(out).toArray(), undefined, [1, 0.7, 1], w);
  }
  // đầu rắn hướng ra trước (+X của khe), nuốt đoạn cuối cổ
  add(g.j, ball(0.128, 1), SN, [0.24, 1.29, 0.01], undefined, [1.35, 0.72, 1], w);
  for (const s of [1, -1]) add(g.j, gem(0.038), 0xffd24a, [0.29, 1.34, s * 0.1], undefined, 1, w);
  for (const s of [1, -1]) add(g.j, box(0.13, 0.016, 0.02), 0xe83a4a, [0.45, 1.27, s * 0.025], [0, -s * 0.35, 0], 1, w);
};

const atalanta = (add, hand) => {
  const HAIR = 0xc4562a, HAIR_HI = 0xe06c30, Y = 0xf0a62e, Y_LO = 0xc47f1c, GR = 0x5f7d33;
  torso(add, Y);
  skirt(add, 0.37, 0.62, 0.47, 0.27, Y, Y_LO, { n: 15, follow: 0.7, hem: 0x8a5a34 });
  belt(add, 0x6b3d22);
  add('chest', tube([[0.27, 1.2, 0.12], [0.05, 1.05, 0.35], [-0.28, 0.72, 0.28]], 0.045, 14, 6), GR);
  add('chest', tube([[-0.27, 1.2, -0.1], [-0.02, 1.0, -0.35], [0.28, 0.7, -0.27]], 0.04, 14, 6), 0x6b3d22);
  add('chest', ring(0.18, 0.024, 22, 5), 0x8a5a34, [0, 1.22, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++) add('chest', cyl(0, 0.028, 0.125, 6), 0xfff3da, [(i - 2) * 0.07, 1.13 + Math.abs(i - 2) * 0.022, 0.31 - Math.abs(i - 2) * 0.014], [Math.PI - 0.35, 0, 0]);
  cape(add, 0.5, 1.18, 0.55, 0x8a5a34, 0x6b3d22, { flare: 0.18 });
  laurel(add, 0x8fb03c, 0x6d9030, 1.99, 0.535, 0.55);
  // đuôi ngựa: nhiều lọn đuổi theo một đường
  add('head', ring(0.1, 0.045, 14, 6), GOLD, [0, 2.12, -0.43], [-0.7, 0, 0]);
  const tail = [[0, 2.1, -0.42], [0, 2.3, -0.68], [0.04, 2.02, -0.88], [0.08, 1.62, -0.84], [0.02, 1.25, -0.93]];
  add('head', tube(tail, (t) => 0.15 * (1 - t * 0.8) + 0.02, 22, 8), HAIR);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    add('head', tube(tail.map(([x, y, z], i) => { const r = [0.03, 0.14, 0.14, 0.1, 0.05][i], tw = a + i * 0.5; return [x + Math.cos(tw) * r, y + Math.sin(tw) * r * 0.5, z + Math.sin(tw) * r * 0.6]; }), (t) => 0.06 * (1 - t * 0.85), 16, 5), k % 2 ? HAIR_HI : HAIR);
  }
  // lọn tóc bám theo sọ: az quanh trục đứng (0 = trước), y là độ cao
  const on = (az, y, R = 0.545) => { const h = y - 1.68, q = Math.sqrt(Math.max(0.02, R * R - h * h)); return [Math.sin(az) * q, y, Math.cos(az) * q]; };
  const TIE = [0, 2.13, -0.43], lock = (pts, r, i) => add('head', tube(pts, (t) => r * (1 - Math.abs(t - 0.45) * 1.5), 8, 4), i % 2 ? HAIR_HI : HAIR);
  // mái: rẽ từ đỉnh trán, ôm sát xuống hai thái dương
  for (const s of [1, -1]) for (let k = 0; k < 3; k++) lock([on(-0.15, 2.2, 0.54), on(s * (0.35 + k * 0.15), 2.1 - k * 0.03, 0.55), on(s * (0.75 + k * 0.17), 1.96 - k * 0.06, 0.54), on(s * (0.95 + k * 0.2), 1.76 - k * 0.07, 0.52)], 0.06, k);
  // đỉnh đầu và gáy chải ngược về chỗ buộc
  for (let i = -3; i <= 3; i++) lock([on(i * 0.3, 2.13, 0.55), on(i * 0.55, 2.2, 0.545), TIE], 0.05, i + 3);
  for (let i = 0; i <= 10; i++) {
    const az = Math.PI * 0.55 + (i / 10) * Math.PI * 0.9, mid = Math.PI + (az - Math.PI) * 0.65;
    lock([on(az, 1.46 + Math.abs(i - 5) * 0.012), on(mid, 1.8, 0.56), on(Math.PI + (az - Math.PI) * 0.3, 2.04, 0.55), TIE], 0.058, i);
  }
  for (const s of [1, -1]) {
    lock([on(s * 1.05, 1.95), on(s * 1.15, 1.62, 0.55), on(s * 1.05, 1.34, 0.54)], 0.065, 0);
    add('head', gem(0.04), GOLD_HI, [s * 0.535, 1.46, 0.08], undefined, [0.7, 1.3, 0.7]);
  }
  // ống tên
  const q = trs([-0.13, 1.0, -0.43], [0, 0, 0.45]), at = { m: q };
  add('chest', lathe([[0.01, -0.31], [0.095, -0.3], [0.12, 0.31], [0.1, 0.31]], 12), 0x6b3d22, [0, 0, 0], undefined, 1, at);
  for (const y of [-0.22, 0.02, 0.29]) add('chest', ring(0.105 + y * 0.03, 0.018, 14, 5), GOLD, [0, y, 0], [Math.PI / 2, 0, 0], 1, at);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.042, z = (i % 2) * 0.05 - 0.025, y = 0.44 + (i % 3) * 0.035;
    add('chest', cyl(0.012, 0.012, 0.3, 5), 0xd8b98a, [x, y - 0.07, z], undefined, 1, at);
    for (const ry of [0, Math.PI / 2]) add('chest', slab([[-0.045, 0], [0.045, 0], [0.045, 0.1], [0, 0.07], [-0.045, 0.1]], 0.008, 0.002), i % 2 ? 0xd9483b : 0xf6f0e0, [x, y, z], [0, ry + i * 0.4, 0], 1, at);
  }
  // táo vàng bên hông
  add('hips', ball(0.095, 1), 0xffd24a, [0.37, 0.48, 0.2]);
  add('hips', leaf(0.11, 0.035), 0x6fae3c, [0.4, 0.59, 0.21], [0, 0, -0.8]);
  for (const s of [1, -1]) for (const y of [0.17]) add(`lowerleg.${s > 0 ? 'l' : 'r'}`, ring(0.12, 0.02, 12, 5), 0x8a5a34, [s * 0.171, y + 0.08, 0.005], [Math.PI / 2, 0, 0]);
  // cung: hai cánh cong, đầu ngoắt ra trước, dây phía sau
  const bw = hand('l'), w = { m: bw.m.clone().multiply(new THREE.Matrix4().makeScale(1, 1, 0.86)) };
  const limb = [[0, 0.17, -0.74], [0, 0.22, -0.64], [0, 0.06, -0.46], [0, -0.14, -0.22], [0, -0.07, 0], [0, -0.14, 0.22], [0, 0.06, 0.46], [0, 0.22, 0.64], [0, 0.17, 0.74]];
  add(bw.j, tube(limb, (t) => 1.5 * (0.052 - 0.07 * Math.abs(t - 0.5)), 40, 7), 0xa4622f, [0, 0.07, 0], undefined, 1, w);
  add(bw.j, cyl(0.086, 0.086, 0.26, 9), 0xfff0c8, [0, 0, 0], [Math.PI / 2, 0, 0], 1, w);
  for (const s of [1, -1]) {
    for (const z of [0.12, 0.46]) add(bw.j, ring(z > 0.2 ? 0.058 : 0.088, 0.014, 10, 4), GOLD, [0, z > 0.2 ? 0.13 : 0, s * z], undefined, 1, w);
    add(bw.j, gem(0.032), GOLD_HI, [0, 0.24, s * 0.75], undefined, 1, w);
  }
  add(bw.j, cyl(0.007, 0.007, 1.46, 4), 0xffffff, [0, 0.26, 0], [Math.PI / 2, 0, 0], 1, w);
};

// ── Đợt 2 ──
const heracles = (add, hand) => {
  const SK = 0xf3b48c, SK_HI = 0xf7bd96, FUR = 0xe8aa48, FUR_LO = 0xb06c2c, RED = 0xc24a32;
  torso(add, SK);
  for (const s of [1, -1]) add('chest', ball(0.15, 1), SK_HI, [s * 0.135, 0.99, 0.25], undefined, [1.05, 0.72, 0.5]);
  for (let i = 0; i < 6; i++) add('chest', ball(0.068, 1), SK_HI, [(i % 2 ? 1 : -1) * 0.07, 0.84 - Math.floor(i / 2) * 0.09, 0.315], undefined, [1, 0.68, 0.36]);
  skirt(add, 0.385, 0.62, 0.47, 0.3, RED, 0x8a2e20, { n: 11, depth: 0.05, hem: 0xd8603c });
  belt(add, LE, { y: 0.61, r: 0.41 });
  cape(add, 0.92, 1.24, 0.14, 0xe0a348, FUR_LO, { z: -0.33, wave: 3 });
  // hai chân da buộc chéo trước ngực
  for (const s of [1, -1]) {
    add('chest', tube([[s * 0.32, 1.24, -0.12], [s * 0.29, 1.19, 0.2], [s * 0.1, 1.09, 0.36], [-s * 0.03, 0.99, 0.4]], (t) => 0.088 - 0.022 * t, 12, 7), FUR);
    add('chest', slab([[-0.05, 0.1], [0.05, 0.1], [0.085, -0.1], [0.04, -0.15], [0, -0.11], [-0.04, -0.15], [-0.085, -0.1]], 0.05), 0xf4c878, [-s * 0.1, 0.9, 0.395], [-0.1, 0, -s * 0.5]);
    for (let i = -1; i <= 1; i++) add('chest', cyl(0, 0.016, 0.07, 4), 0xfff6df, [-s * 0.13 + i * 0.035, 0.75 + Math.abs(i) * 0.015, 0.4], [Math.PI, 0, 0]);
  }
  add('chest', ball(0.08, 0), 0xc97e2c, [0, 1.02, 0.42]);
  // đầu sư tử trùm: chụp kín sọ, mõm nhô trên trán để lộ mặt
  add('head', lathe([[0.55, -0.22], [0.572, 0.05], [0.53, 0.28], [0.38, 0.47], [0.15, 0.56], [0.01, 0.57]], 18, Math.PI * 1.35, Math.PI * 0.325), FUR, [0, 1.68, 0], undefined, 1, { two: FUR_LO });
  add('head', lathe([[0.565, 0], [0.52, 0.22], [0.37, 0.41], [0.15, 0.5], [0.01, 0.51]], 18), FUR, [0, 1.76, 0]);
  // bờm: ba lớp lá nhọn xoè rộng
  for (let k = 0; k < 3; k++) for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + k * 0.16, up = Math.cos(a), x = Math.sin(a), R = 0.5 + k * 0.022;
    if (up < -0.55) continue;
    add('head', slab([[-0.1, 0], [0.1, 0], [0.06, 0.2], [0, 0.34 + 0.06 * (i % 2)], [-0.06, 0.2]], 0.06, 0.012), [0xd27a2a, 0xb05e22, 0xe08c34][k], [x * R, 1.8 + up * R * 0.95, 0.18 - k * 0.19], [-0.35 - k * 0.2, 0, -a, 'ZYX']);
  }
  // lọn bờm rủ sau gáy: ba lớp so le, dài ngắn khác nhau
  for (let k = 0; k < 3; k++) for (let i = -3; i <= 3; i++) {
    const a = Math.PI + i * 0.3 + (k % 2) * 0.15, R = 0.545 + (2 - k) * 0.008, len = 0.3 + ((i + k * 2 + 9) % 3) * 0.07;
    add('head', slab([[-0.085, 0], [0.085, 0], [0.055, len * 0.55], [(i % 2) * 0.03, len], [-0.055, len * 0.55]], 0.045, 0.012), [0xd27a2a, 0xb05e22, 0xe08c34][(k + i + 6) % 3], [Math.sin(a) * R, 2.14 - k * 0.2 - Math.abs(i) * 0.02, Math.cos(a) * R], [Math.PI - 0.12 - (k === 0 ? 0.3 : 0), a - Math.PI, i * 0.07, 'YXZ']);
  }
  add('head', ball(0.3, 1), 0xf2b854, [0, 2.11, 0.42], [0.2, 0, 0], [1.05, 0.66, 1]);
  add('head', ball(0.19, 1), 0xffdc9c, [0, 2.05, 0.69], [0.1, 0, 0], [1.08, 0.66, 0.9]);
  add('head', ball(0.075, 0), 0x3a1f1a, [0, 2.13, 0.845], undefined, [1.3, 0.8, 0.7]);
  add('head', box(0.1, 0.06, 0.3), 0xdc9a44, [0, 2.2, 0.62], [0.35, 0, 0]);
  for (const s of [1, -1]) {
    add('head', ball(0.05, 0), 0xffe04a, [s * 0.155, 2.22, 0.64]);
    add('head', box(0.16, 0.05, 0.09), 0x9a5220, [s * 0.165, 2.29, 0.625], [0, 0, s * 0.35]);
    add('head', ball(0.115, 1), FUR, [s * 0.33, 2.34, 0.3], undefined, [1, 1, 0.55]);
    add('head', ball(0.06, 1), 0xa85a2a, [s * 0.33, 2.34, 0.355], undefined, [1, 1, 0.4]);
    add('head', cyl(0, 0.042, 0.2, 6), 0xfff6df, [s * 0.14, 1.89, 0.715], [Math.PI, 0, 0]);
    add('head', cyl(0, 0.024, 0.1, 5), 0xfff6df, [s * 0.05, 1.93, 0.79], [Math.PI, 0, 0]);
    // tóc mai và râu nâu liền khối ôm hàm
    add('head', tube([[s * 0.5, 1.72, 0.14], [s * 0.47, 1.48, 0.3], [s * 0.3, 1.34, 0.45], [s * 0.05, 1.3, 0.53]], (t) => 0.06 + 0.035 * Math.sin(t * 2.6), 12, 7), 0x6b3a20);
    add('head', tube([[s * 0.01, 1.47, 0.56], [s * 0.13, 1.46, 0.55], [s * 0.25, 1.39, 0.49]], (t) => 0.045 * (1 - t * 0.7), 8, 6), 0x6b3a20);
  }
  const beard = slab([[-0.3, 1.4], [-0.14, 1.34], [0, 1.325], [0.14, 1.34], [0.3, 1.4], [0.24, 1.2], [0.1, 1.1], [0, 1.08], [-0.1, 1.1], [-0.24, 1.2]], 0.1, 0.035).toNonIndexed();
  const B = beard.attributes.position;
  for (let i = 0; i < B.count; i++) B.setZ(i, B.getZ(i) + 0.47 - B.getX(i) ** 2 * 0.85 - Math.max(0, 1.38 - B.getY(i)) * 0.25);
  add('head', beard, 0x6b3a20);
  straps(add, LE);
  // chùy gỗ gai
  const c = hand('r'), w = { m: c.m };
  add(c.j, lathe([[0.01, -0.3], [0.062, -0.29], [0.05, 0.1], [0.1, 0.65], [0.175, 1.1], [0.165, 1.33], [0.075, 1.45], [0.01, 1.46]], 9), 0xa06a3c, [0, 0, 0], undefined, 1, w);
  for (let i = -2; i <= 2; i++) add(c.j, ring(0.064, 0.013, 9, 4), 0x5a3420, [0, i * 0.05, 0], [Math.PI / 2, 0, 0], 1, w);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4, y = 0.62 + i * 0.083, r = 0.1 + 0.07 * Math.min(1, (y - 0.6) / 0.5);
    add(c.j, cyl(0, 0.045, 0.12, 5), 0xd8a46a, [Math.sin(a) * (r + 0.03), y, Math.cos(a) * (r + 0.03)], [Math.cos(a) * 1.5, 0, -Math.sin(a) * 1.5], 1, w);
  }
};

const orpheus = (add, hand) => {
  const RO = 0xf57cae, RO_LO = 0xc4548a, HAT = 0xf0609c, HAIR = 0xff8cc0, G = 0xffc84a, CUFF = 0xfff4e4;
  torso(add, RO);
  skirt(add, 0.38, 0.62, 0.5, 0.24, RO, RO_LO, { n: 13, hem: G });
  belt(add, G, { buckle: 0xc4548a });
  add('chest', ring(0.18, 0.03, 22, 6), G, [0, 1.22, 0], [Math.PI / 2, 0, 0]);
  add('chest', tube([[0, 1.2, 0.2], [0, 0.95, 0.35], [0, 0.66, 0.37]], 0.022, 8, 5), G);
  cape(add, 0.8, 1.22, 0.14, 0x9a3a88, 0x702864, { flare: 0.4 });
  add('chest', ball(0.075, 1), G, [-0.24, 1.17, 0.22]);
  // mũ chóp gập về trước, vành vàng
  add('head', lathe([[0.552, -0.02], [0.552, 0.1], [0.475, 0.3], [0.3, 0.42], [0.01, 0.48]], 22), HAT, [0, 1.85, 0]);
  add('head', tube([[0, 2.14, -0.1], [0, 2.43, -0.07], [0, 2.57, 0.14], [0, 2.46, 0.36]], (t) => 0.27 * (1 - t * 0.58), 16, 10), HAT);
  add('head', ball(0.125, 1), HAT, [0, 2.45, 0.37]);
  add('head', ring(0.553, 0.045, 32, 6), G, [0, 1.87, 0], [Math.PI / 2, 0, 0]);
  add('head', gem(0.06), 0xfff0a0, [0, 1.87, 0.6]);
  // tóc hồng: hai lọn buông bên, gáy kín
  for (const s of [1, -1]) {
    add('head', tube([[s * 0.49, 1.87, 0.1], [s * 0.565, 1.62, 0.1], [s * 0.53, 1.4, 0.14], [s * 0.45, 1.24, 0.18]], (t) => 0.095 * (1 - t * 0.6), 12, 7), HAIR);
    add('head', tube([[s * 0.4, 1.86, -0.3], [s * 0.47, 1.6, -0.3], [s * 0.4, 1.34, -0.26]], (t) => 0.13 * (1 - t * 0.6), 10, 7), HAIR);
  }
  add('head', lathe([[0.4, -0.4], [0.53, -0.16], [0.545, 0.14]], 14, Math.PI, Math.PI / 2), HAIR, [0, 1.72, 0], undefined, 1, { two: 0xd8649c });
  // đàn lia: bầu đàn, hai gọng cong, thanh ngang, dây
  const l = hand('l'), at = { m: l.m.clone().multiply(new THREE.Matrix4().makeTranslation(0.02, -0.05, 0.1)) };
  add(l.j, lathe([[0.01, -0.06], [0.2, -0.05], [0.255, 0], [0.2, 0.055], [0.01, 0.075]], 16), 0xc87838, [0, 0, 0], [Math.PI / 2, 0, 0], [1.1, 1, 0.85], at);
  add(l.j, ring(0.252, 0.03, 22, 5), G, [0, 0, 0], undefined, [1.1, 0.85, 1], at);
  add(l.j, ring(0.07, 0.014, 12, 4), G, [0, -0.02, 0.07], undefined, 1, at);
  for (const s of [1, -1]) {
    add(l.j, tube([[s * 0.18, 0.1, 0], [s * 0.37, 0.32, 0], [s * 0.29, 0.6, 0], [s * 0.24, 0.79, 0], [s * 0.36, 0.93, 0]], (t) => 0.052 - 0.017 * t, 16, 7), G, [0, 0, 0], undefined, 1, at);
    add(l.j, ball(0.048, 1), GOLD_HI, [s * 0.36, 0.93, 0], undefined, 1, at);
  }
  add(l.j, cyl(0.032, 0.032, 0.66, 8), G, [0, 0.71, 0], [0, 0, Math.PI / 2], 1, at);
  for (let i = 0; i < 6; i++) add(l.j, cyl(0.008, 0.008, 0.68, 4), 0xfff6d8, [-0.125 + i * 0.05, 0.37, 0.05], undefined, 1, at);
};

/** thân rắn đốm: mỗi đốt ống tô một trong hai màu */
function spotted(add, joint, pts, r, col, spot, n, k) {
  const g = tube(pts, (t) => r * (1 - 0.22 * t), n, k).toNonIndexed(), P = g.attributes.position.array, per = k * 2 * 9;
  for (const [c, want] of [[col, false], [spot, true]]) {
    const part = [];
    for (let i = 0; i < n; i++) if ((i % 4 === 2) === want) part.push(...P.slice(i * per, (i + 1) * per));
    add(joint, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(part, 3)), c);
  }
}
/** rắn: thân, đầu dẹt, hai mắt, lưỡi chẻ */
function snake(add, joint, pts, r, col, spot, eye, n = 18, k = 6) {
  spotted(add, joint, pts, r, col, spot, n, k);
  const e = V(pts.at(-1)), d = e.clone().sub(V(pts.at(-2))).normalize();
  const m = new THREE.Matrix4().lookAt(d, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).setPosition(e), at = { m };
  const head = [[-0.7, -1.1], [-1.5, -0.1], [-1.15, 1], [-0.5, 2.3], [0.5, 2.3], [1.15, 1], [1.5, -0.1], [0.7, -1.1]].map((p) => p.map((v) => v * r));
  add(joint, slab(head, r * 0.9, r * 0.28).rotateX(Math.PI / 2), col, [0, 0, r * 0.3], undefined, 1, at);
  for (const s of [1, -1]) {
    add(joint, gem(r * 0.48), eye, [s * r * 0.95, r * 0.8, r * 1.4], undefined, 1, at);
    add(joint, box(r * 0.14, r * 0.1, r * 1.1), 0xf0485a, [s * r * 0.22, -r * 0.1, r * 3.1], [0, s * 0.25, 0], 1, at);
  }
}

const medusa = (add) => {
  const SK = 0xb4d878, DRESS = 0x357050, DRESS_LO = 0x24503a, G = 0xffc84a, HAIR = 0x4e8440;
  torso(add, DRESS);
  for (let y = 0; y < 4; y++) for (let i = 0; i < 9; i++) {
    const a = -1.2 + i * 0.3 + (y % 2) * 0.15, R = 0.35 - y * 0.004;
    add('chest', gem(0.058), y % 2 ? 0xe8b848 : 0xc89834, [Math.sin(a) * R, 0.72 + y * 0.1, Math.cos(a) * R], [0, a, 0], [1, 1.15, 0.45]);
  }
  skirt(add, 0.38, 0.62, 0.53, 0.12, DRESS, DRESS_LO, { n: 14, hem: G });
  add('chest', ring(0.18, 0.032, 22, 6), G, [0, 1.22, 0], [Math.PI / 2, 0, 0]);
  shoulders(add, G, GOLD_HI, 0.14);
  snake(add, 'hips', [[-0.3, 0.6, -0.28], [-0.43, 0.62, 0], [-0.22, 0.63, 0.37], [0.14, 0.58, 0.43], [0.3, 0.5, 0.46]], 0.055, 0xf0c448, 0xc89428, 0xff5a3a, 24);
  // da đầu
  add('head', lathe([[0.545, 0.02], [0.52, 0.2], [0.4, 0.37], [0.22, 0.47], [0.01, 0.5]], 20), HAIR, [0, 1.74, 0]);
  add('head', lathe([[0.3, -0.5], [0.46, -0.34], [0.545, -0.14], [0.548, 0.03]], 14, Math.PI * 1.3, Math.PI * 0.35), HAIR, [0, 1.74, 0], undefined, 1, { two: HAIR });
  // mười sáu con rắn: sáu con trên đỉnh, mười con toả vòng hai bên và sau
  const cs = [0x62b84a, 0xa0dc50, 0x3aac70, 0xc4d040], spot = [0xd6f478, 0x4a9034, 0xb4f090, 0x6c8a24];
  for (let i = 0; i < 16; i++) {
    const up = i < 6, t = up ? (i / 6) * Math.PI * 2 + 0.5 : 0.95 + ((i - 6) / 9) * (Math.PI * 2 - 1.9), x = Math.sin(t), z = Math.cos(t), s = i % 2 ? 1 : -1;
    const at = (r, y, w) => [x * r + z * w * s, y, z * r - x * w * s - 0.03];
    const lift = 0.1 * (i % 3);
    const P = up ? [at(0.12, 2.1, 0), at(0.24, 2.3, 0.07), at(0.36, 2.38, -0.09), at(0.44, 2.5, 0.06), at(0.5, 2.68, 0.04), at(0.62, 2.72, 0), at(0.72, 2.68, 0)]
      : [at(0.38, 2.0, 0), at(0.56, 2.06, 0.06), at(0.68, 1.92, -0.09), at(0.66, 1.72, 0.08), at(0.72, 1.54 + lift, -0.04), at(0.86, 1.52 + lift, 0), at(0.96, 1.57 + lift, 0)];
    snake(add, 'head', P, 0.056 + 0.006 * (i % 3), cs[i % 4], spot[i % 4], 0xffe03a, 16, 5);
  }
  // băng bịt mắt đỏ mận, hai hình thoi vàng
  add('head', lathe([[0.5, -0.085], [0.538, -0.07], [0.55, 0], [0.538, 0.07], [0.5, 0.085]], 28), 0x8a2c50, [0, 1.65, 0]);
  for (const s of [1, -1]) add('head', slab([[-0.09, 0], [0, 0.05], [0.09, 0], [0, -0.05]], 0.014, 0.003), 0xffe04a, [s * 0.17, 1.65, 0.53], [0, s * 0.32, 0]);
  // vuốt vàng
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) add(`hand.${s > 0 ? 'l' : 'r'}`, cyl(0, 0.026, 0.13, 5), G, [s * 0.98, 1.06, (i - 1) * 0.07], [0, 0, (-s * Math.PI) / 2]);
  straps(add, G);
};

// ── Đợt 3 ──
/** cánh trắng: năm lông xoè quạt trong mặt XY, mọc từ `at` sang phía s */
function wing(add, joint, at, s, len, yaw) {
  const q = trs(at, [0, -s * yaw, 0]);
  for (let i = 0; i < 5; i++) {
    const a = 1.25 - i * 0.24, l = len * (1 - i * 0.11), w = len * 0.13, c = Math.cos(a), n = Math.sin(a);
    const P = [[0, -w * 0.55], [l * 0.55, -w], [l, 0], [l * 0.6, w * 0.7], [0, w * 0.55]].map(([x, y]) => [s * (x * c - y * n), x * n + y * c]);
    if (s < 0) P.reverse();
    add(joint, slab(P, len * 0.06, len * 0.012), i % 2 ? 0xeef3fb : 0xffffff, [0, 0, -i * len * 0.018], undefined, 1, { m: q });
  }
  add(joint, ball(len * 0.13, 0), 0xffc84a, [0, 0, 0], undefined, [1, 1, 0.7], { m: q });
}

const perseus = (add, hand) => {
  const W = 0xf6f1e4, W_LO = 0xd8d0bc, BLUE = 0x36b0e0, SKY = 0x62ccee, SKY_LO = 0x3b9cc4, G = 0xffc84a, SILVER = 0xd6e2ee;
  torso(add, W);
  skirt(add, 0.37, 0.62, 0.47, 0.28, W, W_LO, { n: 14, hem: G });
  belt(add, BLUE);
  add('chest', tube([[-0.27, 1.21, 0.12], [-0.05, 1.03, 0.355], [0.28, 0.69, 0.28]], 0.04, 14, 6), 0x7a4a30);
  add('chest', ring(0.18, 0.028, 22, 5), BLUE, [0, 1.22, 0], [Math.PI / 2, 0, 0]);
  add('chest', ball(0.07, 1), G, [0.25, 1.18, 0.22]);
  cape(add, 0.72, 1.22, 0.26, SKY, SKY_LO, { flare: 0.35 });
  // mũ bạc: chóp tròn, vành vàng, núm vàng
  add('head', lathe([[0.562, -0.02], [0.552, 0.1], [0.48, 0.29], [0.31, 0.43], [0.01, 0.49]], 20), SILVER, [0, 1.9, -0.02]);
  add('head', lathe([[0.5, 0.01], [0.665, -0.05], [0.67, -0.015], [0.54, 0.055]], 24), G, [0, 1.92, -0.02]);
  add('head', cyl(0.05, 0.07, 0.06, 8), G, [0, 2.4, -0.02]);
  add('head', ball(0.075, 1), GOLD_HI, [0, 2.47, -0.02]);
  add('head', lathe([[0.4, -0.35], [0.525, -0.12], [0.535, 0.12]], 14, Math.PI, Math.PI / 2), 0x3a2a22, [0, 1.78, 0], undefined, 1, { two: 0x3a2a22 });
  for (const s of [1, -1]) {
    wing(add, 'head', [s * 0.53, 2.04, -0.06], s, 0.82, 0.3);
    wing(add, `foot.${s > 0 ? 'l' : 'r'}`, [s * 0.28, 0.17, -0.04], s, 0.3, 0.75);
  }
  straps(add, G);
  // liềm harpe: cán da, chắn tay, lưỡi thẳng rồi móc
  const h = hand('r'), w = { m: h.m.clone().multiply(new THREE.Matrix4().makeRotationY(-0.5)) };
  add(h.j, cyl(0.036, 0.04, 0.34, 8), 0x7a4a30, [0, 0, 0], undefined, 1, w);
  add(h.j, ball(0.052, 0), G, [0, -0.19, 0], undefined, 1, w);
  add(h.j, box(0.24, 0.055, 0.085), G, [0, 0.185, 0], undefined, 1, w);
  add(h.j, slab([[-0.05, 0], [0.05, 0], [0.055, 0.5], [0.16, 0.68], [0.34, 0.72], [0.46, 0.62], [0.43, 0.84], [0.25, 0.96], [0.07, 0.93], [-0.045, 0.76]], 0.04, 0.012), 0xeaf3ff, [0, 0.21, 0], undefined, 1, w);
  add(h.j, box(0.022, 0.52, 0.062), 0xb8c8da, [0, 0.47, 0], undefined, 1, w);
  // khiên gương tròn viền vàng
  const l = hand('l'), at = { m: l.m }, C = (z) => [0, 0.04, z];
  const disc = (pts, col, z) => add(l.j, lathe(pts, 28), col, C(z), [Math.PI / 2, 0, 0], 1, at);
  disc([[0.01, 0.02], [0.41, -0.035], [0.43, 0]], GOLD_LO, 0.1);
  disc([[0.42, 0], [0.35, 0.04], [0.2, 0.07], [0.01, 0.085]], 0xbfd6ea, 0.1);
  add(l.j, ring(0.42, 0.036, 32, 6), G, C(0.11), undefined, 1, at);
  add(l.j, ring(0.31, 0.012, 28, 4), 0xf2f8fd, C(0.15), undefined, 1, at);
  add(l.j, slab([[-0.2, 0.06], [-0.06, 0.22], [-0.02, 0.2], [-0.17, 0.02]], 0.012, 0.002), 0xffffff, C(0.188), undefined, 1, at);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(l.j, gem(0.028), GOLD_HI, [Math.sin(a) * 0.42, 0.04 + Math.cos(a) * 0.42, 0.14], undefined, 1, at); }
};

const odysseus = (add, hand) => {
  const TE = 0x24b4ae, TE_LO = 0x167a78, CREAM = 0xf2e6c8, CREAM_LO = 0xcfc0a0, HAIR = 0x8a5230, HAIR_LO = 0x6b3c20, LE2 = 0x7a4a30;
  torso(add, CREAM);
  skirt(add, 0.37, 0.62, 0.47, 0.3, CREAM, CREAM_LO, { n: 14, hem: 0xb0704a });
  belt(add, LE2);
  shoulders(add, CREAM, LE2, 0.14);
  cape(add, 0.86, 1.25, 0.18, TE, TE_LO, { flare: 0.4 });
  add('chest', tube([[0.3, 1.24, -0.05], [0.2, 1.14, 0.25], [-0.02, 1.11, 0.35], [-0.22, 1.16, 0.23], [-0.3, 1.24, -0.05]], 0.08, 16, 7), TE);
  add('chest', ring(0.18, 0.06, 20, 6), TE, [0, 1.22, -0.02], [Math.PI / 2, 0, 0]);
  add('chest', ball(0.07, 1), 0xffc84a, [-0.17, 1.12, 0.36]);
  // tóc quăn: lớp lót và các búi khối lún vào nhau
  add('head', lathe([[0.4, -0.36], [0.515, -0.18], [0.527, 0.06]], 12, Math.PI, Math.PI / 2), HAIR, [0, 1.76, -0.02], undefined, 1, { two: HAIR });
  for (let i = 0, n = 48; i < n; i++) {
    const y = 0.75 - ((i + 0.5) / n) * 1.15, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), z = Math.cos(a) * q;
    if (z > 0.12 && y < 0.5) continue;
    add('head', ball(0.15 * (0.9 + ((i * 7) % 5) * 0.06), 0), i % 3 ? HAIR : HAIR_LO, [Math.sin(a) * q * 0.48, 1.74 + y * 0.42, z * 0.48], [i, i * 2, 0]);
  }
  // râu quai nón một khối che kín miệng, tóc mai nối xuống, ria đè lên mép trên
  for (const s of [1, -1]) {
    add('head', tube([[s * 0.49, 1.76, 0.08], [s * 0.47, 1.56, 0.16], [s * 0.41, 1.44, 0.28], [s * 0.3, 1.38, 0.38]], (t) => 0.06 + 0.025 * t, 10, 7), HAIR);
    add('head', tube([[s * 0.01, 1.485, 0.6], [s * 0.13, 1.47, 0.595], [s * 0.26, 1.39, 0.545]], (t) => 0.052 * (1 - t * 0.7), 8, 6), HAIR_LO);
  }
  const beard = slab([[-0.36, 1.47], [-0.2, 1.445], [0, 1.44], [0.2, 1.445], [0.36, 1.47], [0.3, 1.24], [0.15, 1.1], [0, 1.04], [-0.15, 1.1], [-0.3, 1.24]], 0.11, 0.035).toNonIndexed();
  const B = beard.attributes.position;
  for (let i = 0; i < B.count; i++) B.setZ(i, B.getZ(i) + 0.49 - B.getX(i) ** 2 * 0.9 - Math.max(0, 1.38 - B.getY(i)) * 0.25);
  add('head', beard, HAIR);
  // mũ nỉ pilos: chóp cao màu kem, viền ngọc
  const tilt = { m: trs([0, 2.02, -0.04], [-0.1, 0, 0]) };
  add('head', lathe([[0.575, -0.05], [0.56, 0.03], [0.49, 0.22], [0.37, 0.43], [0.18, 0.62], [0.01, 0.69]], 16), CREAM, [0, 0, 0], undefined, 1, tilt);
  add('head', ring(0.57, 0.04, 28, 5), TE, [0, 0, 0], [Math.PI / 2, 0, 0], 1, tilt);
  add('head', ring(0.535, 0.012, 28, 4), TE_LO, [0, 0.11, 0], [Math.PI / 2, 0, 0], 1, tilt);
  straps(add, LE2);
  // cuộn dây và vò dầu bên hông
  for (const [r, t, x, y] of [[0.13, 0.034, -0.41, 0.48], [0.095, 0.03, -0.44, 0.48]]) add('hips', ring(r, t, 16, 5), 0xe0bc7c, [x, y, 0.14], [0, -1.1, 0]);
  add('hips', box(0.05, 0.1, 0.09), LE2, [-0.4, 0.6, 0.13]);
  add('hips', lathe([[0.01, -0.12], [0.07, -0.11], [0.115, 0], [0.05, 0.1], [0.045, 0.15], [0.07, 0.17], [0.01, 0.17]], 10), 0xd0603a, [0.41, 0.46, 0.16]);
  add('hips', ring(0.117, 0.012, 14, 4), 0xf2c890, [0.41, 0.46, 0.16], [Math.PI / 2, 0, 0]);
  // cung lớn, cao quá đầu
  const bw = hand('l'), w = { m: bw.m.clone().multiply(new THREE.Matrix4().makeScale(1, 1, 1.22)) };
  const limb = [[0, 0.2, -0.86], [0, 0.23, -0.72], [0, 0.04, -0.52], [0, -0.16, -0.26], [0, -0.07, 0], [0, -0.16, 0.26], [0, 0.04, 0.52], [0, 0.23, 0.72], [0, 0.2, 0.86]];
  add(bw.j, tube(limb, (t) => 1.5 * (0.056 - 0.07 * Math.abs(t - 0.5)), 40, 7), 0x8a4e2c, [0, 0.07, 0], undefined, 1, w);
  add(bw.j, cyl(0.09, 0.09, 0.24, 9), 0xffc84a, [0, 0, 0], [Math.PI / 2, 0, 0], 1, w);
  for (const s of [1, -1]) {
    for (const [z, y, r] of [[0.16, -0.03, 0.084], [0.55, 0.13, 0.056]]) add(bw.j, ring(r, 0.015, 10, 4), 0xffc84a, [0, y, s * z], undefined, 1, w);
    add(bw.j, gem(0.036), GOLD_HI, [0, 0.27, s * 0.87], undefined, 1, w);
  }
  add(bw.j, cyl(0.007, 0.007, 1.7, 4), 0xffffff, [0, 0.28, 0], [Math.PI / 2, 0, 0], 1, w);
};

const circe = (add, hand) => {
  const WI = 0xd23c60, WI_LO = 0x8a2240, HAIR = 0xf08c2c, HAIR_HI = 0xffa844, G = 0xffd05a, CAPE = 0xffcc4c, CAPE_LO = 0xd89a28;
  torso(add, WI);
  skirt(add, 0.38, 0.64, 0.56, 0.09, WI, WI_LO, { n: 15, hem: G });
  belt(add, G, { buckle: 0xff7ac0 });
  cape(add, 0.72, 1.23, 0.18, CAPE, CAPE_LO, { flare: 0.32 });
  add('chest', ring(0.18, 0.028, 22, 5), G, [0, 1.22, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 7; i++) add('chest', ball(0.036, 0), G, [(i - 3) * 0.07, 1.14 - 0.03 * (3 - Math.abs(i - 3)), 0.3 - Math.abs(i - 3) * 0.012]);
  // tóc cam: chỏm kín, mái rẽ ngôi, búi trên đỉnh, hai lọn dài
  add('head', lathe([[0.548, 0.14], [0.5, 0.31], [0.37, 0.45], [0.19, 0.53], [0.01, 0.55]], 22), HAIR, [0, 1.7, -0.01]);
  add('head', lathe([[0.4, -0.42], [0.53, -0.2], [0.555, 0.15]], 16, Math.PI * 1.25, Math.PI * 0.375), HAIR, [0, 1.7, -0.01], undefined, 1, { two: HAIR });
  const on = (az, y, R = 0.558) => { const h = y - 1.68, q = Math.sqrt(Math.max(0.02, R * R - h * h)); return [Math.sin(az) * q, y, Math.cos(az) * q]; };
  for (const s of [1, -1]) {
    for (let k = 0; k < 3; k++) add('head', tube([on(s * 0.05, 2.22, 0.55), on(s * (0.4 + k * 0.17), 2.1 - k * 0.05, 0.565), on(s * (0.85 + k * 0.2), 1.9 - k * 0.07, 0.55), on(s * (1.15 + k * 0.2), 1.66 - k * 0.06, 0.53)], (t) => 0.085 * (1 - Math.abs(t - 0.4) * 1.1), 12, 5), k % 2 ? HAIR_HI : HAIR);
    add('head', tube([[s * 0.46, 1.8, -0.18], [s * 0.54, 1.52, -0.14], [s * 0.47, 1.26, -0.12], [s * 0.53, 1.02, -0.02]], (t) => 0.125 * (1 - t * 0.68), 16, 7), HAIR);
    add('head', ring(0.092, 0.018, 12, 4), G, [s * 0.5, 1.36, -0.125], [Math.PI / 2, s * 0.25, 0]);
    add('head', gem(0.045), 0xff7ac0, [s * 0.545, 1.5, 0.09], undefined, [0.7, 1.4, 0.7]);
  }
  add('head', ball(0.24, 1), HAIR_HI, [0, 2.37, -0.24], undefined, [1, 0.92, 1]);
  add('head', ring(0.17, 0.042, 16, 5), G, [0, 2.23, -0.2], [Math.PI / 2 - 0.5, 0, 0]);
  add('head', tube([[-0.2, 2.37, -0.2], [0, 2.52, -0.12], [0.2, 2.37, -0.28]], 0.06, 10, 5), HAIR);
  // vương miện tia nắng
  add('head', ring(0.535, 0.036, 32, 6), G, [0, 2.02, 0.0], [Math.PI / 2 - 0.1, 0, 0]);
  for (let i = 0; i < 11; i++) {
    const a = (i - 5) * 0.27, len = i % 2 ? 0.22 : 0.4 - Math.abs(i - 5) * 0.012;
    add('head', slab([[-0.052, 0], [0.052, 0], [0, len]], 0.03, 0.008), i % 2 ? 0xffe27a : G, [Math.sin(a) * 0.535, 2.03 + Math.cos(a) * 0.052, Math.cos(a) * 0.535], [-0.16, a, 0, 'YXZ']);
  }
  add('head', gem(0.055), 0xff7ac0, [0, 2.07, 0.575]);
  for (const s of [1, -1]) add(`lowerarm.${s > 0 ? 'l' : 'r'}`, ring(0.12, 0.028, 14, 5), G, [s * 0.66, 1.105, 0], [0, Math.PI / 2, 0]);
  // đũa ngọc hồng
  const r = hand('r'), w = { m: r.m };
  add(r.j, cyl(0.026, 0.036, 0.96, 8), 0x8a5230, [0, 0.24, 0], undefined, 1, w);
  add(r.j, cyl(0.05, 0.03, 0.09, 8), G, [0, 0.74, 0], undefined, 1, w);
  add(r.j, gem(0.115), 0xff78c8, [0, 0.89, 0], undefined, [0.85, 1.15, 0.85], w);
  add(r.j, ring(0.125, 0.02, 16, 5), G, [0, 0.89, 0], undefined, 1, w);
  // chén vàng rượu tím
  const c = hand('l'), at = { m: c.m };
  add(c.j, lathe([[0.01, -0.16], [0.11, -0.16], [0.035, -0.11], [0.035, 0], [0.13, 0.06], [0.175, 0.2], [0.155, 0.21], [0.11, 0.09], [0.01, 0.07]], 16), G, [0, 0, 0], undefined, 1, at);
  add(c.j, cyl(0.148, 0.148, 0.022, 16), 0xa03ce8, [0, 0.175, 0], undefined, 1, at);
  add(c.j, ring(0.17, 0.016, 18, 4), GOLD_HI, [0, 0.2, 0], [Math.PI / 2, 0, 0], 1, at);
  for (const [x, y, z, q] of [[0.03, 0.26, 0.02, 0.035], [-0.06, 0.31, -0.03, 0.026]]) add(c.j, ball(q, 0), 0xc87cff, [x, y, z], undefined, 1, at);
};

const HEROES = { achilles, medea, asclepius, atalanta, heracles, orpheus, medusa, perseus, odysseus, circe };

/** `world(tên khớp)` = ma trận dáng nghỉ của khớp (cột trước). */
export const greek = Object.fromEntries(Object.entries(HEROES).map(([name, fn]) => [name, (world) => {
  const { add, out } = kit();
  fn(add, (s) => ({ j: `handslot.${s}`, m: new THREE.Matrix4().fromArray(world(`handslot.${s}`)) }));
  return out;
}]));
