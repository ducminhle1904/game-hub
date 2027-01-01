// Achilles: mũ Corinth mào xanh, giáp ngực đúc cơ, tua da hai lớp, áo choàng, giáp ống chân, khiên tròn viền hồi văn, giáo lá.
import * as THREE from 'three';
import { MATTER } from './polish.mjs';
import { HEAD, arm, body, capsule, face, fist, foot, hoop, leg, lerp, limb, skull, ss, surf, tint, trunk } from './sculpt.mjs';

const GOLD = 0xe0a23a, GOLD_HI = 0xffd886, GOLD_LO = 0x9a6420, BLUE = 0x2a5fd0, BLUE_HI = 0x5a9bff, BLUE_LO = 0x173a86, HIDE = 0x6e3f26, SKIN = 0xffc9a0, HAIR = 0xe8b04a, STEEL = 0xa9bace;
const O = [0, 0, 0], metal = { matter: MATTER.metal }, cloth = { matter: MATTER.cloth }, hide = { matter: MATTER.leather };
const stud = (r) => { const g = new THREE.IcosahedronGeometry(r, r > 0.03 ? 1 : 0); g.userData.crease = 180; return g; };

/** mép dưới của mũ theo góc: hở mặt phía trước, che má, ôm gáy */
const rim = (az) => { const a = Math.abs(az); return lerp(lerp(0.26, -0.72, ss(0.56, 0.74, a)), lerp(-0.5, -0.66, ss(1.6, 2.6, a)), ss(1.0, 1.45, a)); };
function helmet(add) {
  const shell = (az, v, k) => { const el = lerp(Math.PI / 2, rim(az), v), flare = 0.05 * ss(1.5, 2.6, Math.abs(az)) * ss(0.75, 1, v); return skull(az, el, k + flare, true); };
  // dồn cột vào hai mép che má
  const az = (u) => { const s = u * 2 - 1, a = Math.abs(s); return Math.sign(s) * (a < 0.18 ? (a / 0.18) * 0.54 : a < 0.42 ? lerp(0.54, 0.78, (a - 0.18) / 0.24) : lerp(0.78, Math.PI, (a - 0.42) / 0.58)); };
  add('head', surf(52, 14, (u, v) => shell(az(u), v, 0.05 + 0.012 * ss(0.18, 0.3, v) * (1 - ss(0.3, 0.34, v)))), GOLD, O, undefined, 1, metal);
  // viền nổi chạy quanh mép
  const edge = Array.from({ length: 96 }, (_, i) => shell(az(i / 96), 1, 0.056));
  const tube = (k, r) => { const c = new THREE.CatmullRomCurve3(edge.map((p) => new THREE.Vector3(p[0] * k, 1.72 + (p[1] - 1.72) * k, p[2] * k)), true), g = new THREE.TubeGeometry(c, 96, r, 5, true); g.userData.crease = 180; return g; };
  add('head', tube(1, 0.024), GOLD_HI, O, undefined, 1, metal);
  // che mũi: nhỏ dần, gờ sống giữa
  add('head', surf(6, 6, (u, v) => { const x = u * 2 - 1, w = lerp(0.055, 0.038, v) * (1 - 0.5 * ss(0.85, 1, v)), p = skull((x * w) / 0.5, lerp(0.4, -0.1, v), 0.085 + 0.022 * (1 - Math.abs(x)), true); return [p[0], p[1], p[2] + 0.05 * ss(0.35, 1, v)]; }), GOLD_HI, O, undefined, 1, { ...metal, two: GOLD_LO });
  // mày đúc nổi và hoa văn cuộn bên thái dương
  for (const s of [1, -1]) {
    add('head', limb(Array.from({ length: 8 }, (_, i) => { const t = i / 7; return skull(s * lerp(0.1, 0.84, t), 0.4 + 0.13 * Math.sin(t * Math.PI * 0.8), 0.072, true); }), (t) => 0.021 * (1 - 0.6 * t) + 0.003, { n: 16, k: 7 }), GOLD_HI, O, undefined, 1, metal);
    add('head', limb(Array.from({ length: 20 }, (_, i) => { const t = i / 19, a = t * 8.4, r = 0.125 * (1 - t * 0.82); return skull(s * (1.25 + Math.cos(a) * r * 1.9), 0.02 + Math.sin(a) * r * 1.9, 0.068, true); }), (t) => 0.014 - 0.006 * t, { n: 24, k: 5 }), GOLD_HI, O, undefined, 1, metal);
    for (let i = 0; i < 4; i++) add('head', stud(0.017), GOLD_HI, skull(s * (0.86 - i * 0.012), -0.12 - i * 0.14, 0.07, true), undefined, 1, metal);
  }
  // mào: sống vàng, rồi khối lông liền có rãnh sợi, đuôi vắt xuống gáy
  const arc = (a, r) => [HEAD.c[1] + Math.sin(a) * r, Math.cos(a) * r], A0 = 0.86, A1 = 3.75;
  add('head', limb(Array.from({ length: 12 }, (_, i) => { const [y, z] = arc(lerp(A0 - 0.06, 3.3, i / 11), 0.585); return [0, y, z]; }), 0.04, { n: 32, k: 8 }), GOLD_HI, O, undefined, 1, metal);
  const tall = (t) => 0.4 * ss(-0.04, 0.16, t) * (1 - 0.35 * ss(0.5, 1, t)) * (1 - 0.72 * ss(0.9, 1.02, t));
  const comb = (u, v) => {
    // v đi quanh tiết diện giọt nước: từ gốc trái lên ngọn rồi xuống gốc phải
    const t = v, q = u * 2 - 1, h = 1 - Math.abs(q), strand = [0.9, -0.2, -1][Math.round(t * 78) % 3], a = lerp(A0, A1, t) + h * 0.2 * (0.4 + t), r = 0.6 + tall(t) * h * (1 + 0.03 * strand);
    const w = Math.sign(-q) * (0.03 + 0.1 * Math.sin(Math.PI * Math.min(1, h * 0.82 + 0.1))) * (h > 0.97 ? 0.25 : 1) * (1 + 0.1 * strand) * ss(-0.02, 0.1, t), [y, z] = arc(a, r);
    return [w, y, z - 0.1 * ss(0.72, 1, t)];
  };
  add('head', surf(10, 78, comb), (p) => { const r = Math.hypot(p[1] - HEAD.c[1], p[2]); return tint(BLUE, lerp(0.42, 1.75, ss(0.6, 0.98, r)) * (Math.abs(p[0]) < 0.03 ? 1.15 : 1)); }, O, undefined, 1, { matter: MATTER.hair });
  // tóc vàng lọn ở gáy
  for (let i = 0; i < 7; i++) { const a = Math.PI + (i - 3) * 0.3, [x, , z] = skull(a, -0.62, 0.02, true); add('head', capsule([[x, 1.5, z], [x * 1.05, 1.36, z * 1.04], [x * 1.0 + (i % 2 ? 0.03 : -0.03), 1.24, z * 1.1], [x * 1.1, 1.14 + (i % 3) * 0.02, z * 1.02]], (t) => 0.062 * (1 - 0.55 * t), { n: 10, k: 8 }), HAIR, O, undefined, 1, { matter: MATTER.hair }); }
}

/** dải da cong: rộng w, dài h, mũi nhọn bọc vàng, treo quanh thân ở bán kính (rx, rz) */
function strip(add, a, y, rx, rz, w, h, col, tilt, bindTo) {
  const m = new THREE.Matrix4().makeTranslation(Math.sin(a) * rx, y, Math.cos(a) * rz).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(Math.sin(a) * rz, Math.cos(a) * rx))).multiply(new THREE.Matrix4().makeRotationX(-tilt));
  const shape = (grow, y0, y1, d) => surf(4, 5, (u, v) => { const x = u * 2 - 1, yy = lerp(y0, y1, v), end = ss(0.8, 1, (-yy / h)), half = (w / 2 + grow) * (1 - 0.55 * end * end); return [x * half, yy, d - 0.016 * x * x - 0.012 * Math.abs(x) ** 6]; });
  add('hips', shape(0, 0.02, -h, 0.012), (p) => tint(col, lerp(0.75, 1.15, ss(y - h, y, p[1]))), O, undefined, 1, { ...hide, m, bind: bindTo, two: BLUE_LO });
  add('hips', shape(0.005, -h * 0.8, -h - 0.006, 0.02), GOLD_HI, O, undefined, 1, { ...metal, m, bind: bindTo });
  for (const k of [0.2, 0.46]) add('hips', stud(0.017), GOLD_HI, [0, -h * k, 0.022], undefined, [1, 1, 0.6], { ...metal, m, bind: bindTo });
}

function armour(add) {
  add('chest', body(0.028, 1, 0.56, 1.24), GOLD, O, undefined, 1, metal);
  add('chest', hoop(1.205, 0.03, 0.03, { dip: 0.035 }), GOLD_HI, O, undefined, 1, metal);
  // viền bụng lượn, thắt lưng da, khoá sư tử giản lược thành đĩa mặt trời
  add('chest', hoop(0.6, 0.032, 0.022, { dip: 0.03 }), GOLD_HI, O, undefined, 1, metal);
  add('hips', hoop(0.585, 0.045, 0.04, { flat: 0.5 }), HIDE, O, undefined, 1, hide);
  add('hips', surf(16, 3, (u, v) => { const a = u * 6.2832, r = v * 0.075; return [Math.cos(a) * r, 0.575 + Math.sin(a) * r, 0.3 + 0.03 * (1 - v * v)]; }, { wrap: true }), GOLD_HI, O, undefined, 1, metal);
  add('hips', stud(0.03), BLUE_HI, [0, 0.575, 0.332], undefined, [1, 1, 0.6], { matter: MATTER.eye });
  // huy hiệu tròn giữa ngực
  add('chest', surf(18, 4, (u, v) => { const a = u * 6.2832, q = v * 0.075, c = trunk(0, 1.07, 0.05, 1); return [Math.cos(a) * q, c[1] + Math.sin(a) * q, c[2] + 0.022 * (1 - v ** 3)]; }, { wrap: true }), GOLD_HI, O, undefined, 1, metal);
  add('chest', stud(0.04), BLUE_HI, trunk(0, 1.07, 0.078, 1), undefined, [1, 1, 0.6], { matter: MATTER.eye });
  // tua hai lớp
  for (const [n, y, r, h, w, col, off] of [[12, 0.52, 0.335, 0.21, 0.165, BLUE_LO, 0.5], [12, 0.545, 0.355, 0.17, 0.15, BLUE, 0]]) for (let i = 0; i < n; i++) {
    const a = ((i + off) / n) * Math.PI * 2, s = Math.sin(a);
    strip(add, a, y, r, r * 0.84, w, h, col, 0.24, { joint: `upperleg.${s > 0 ? 'l' : 'r'}`, mix: (v) => 0.65 * ss(0.55, 0.36, v.y) * Math.min(1, Math.abs(s) * 2.2) });
  }
  for (const s of [1, -1]) {
    const q = s > 0 ? 'l' : 'r', j = `upperarm.${q}`;
    // vai: ba lớp úp lên nhau, dưới cùng là tua da
    const dome = (x0, x1, r, col, o) => add(j, surf(14, 5, (u, v) => { const a = lerp(-0.25, Math.PI + 0.25, s > 0 ? u : 1 - u), x = lerp(x0, x1, v), k = r * Math.sqrt(Math.max(0.02, 1 - ((1 - v) * 0.92) ** 2)); return [s * x, 1.115 + Math.sin(a) * k, Math.cos(a) * k * 1.04]; }), col, O, undefined, 1, o);
    dome(0.15, 0.3, 0.19, GOLD, { ...metal, two: GOLD_LO }); dome(0.21, 0.37, 0.178, GOLD, { ...metal, two: GOLD_LO });
    for (const [x, r] of [[0.302, 0.192], [0.372, 0.18]]) add(j, limb(Array.from({ length: 9 }, (_, i) => { const a = lerp(-0.25, Math.PI + 0.25, i / 8); return [s * x, 1.115 + Math.sin(a) * r, Math.cos(a) * r * 1.04]; }), 0.014, { n: 12, k: 5 }), GOLD_HI, O, undefined, 1, metal);
    for (let i = 0; i < 5; i++) { const a = lerp(0.15, Math.PI - 0.15, i / 4), r = 0.16; add(j, surf(4, 5, (u, v) => { const b = a + (u - 0.5) * 0.52 * (1 - 0.5 * ss(0.7, 1, v)) * s, x = lerp(0.3, 0.47, v), k = r * (1 - 0.1 * v); return [s * x, 1.115 + Math.sin(b) * k, Math.cos(b) * k]; }), i % 2 ? BLUE : BLUE_HI, O, undefined, 1, { ...hide, two: BLUE_LO }); }
    add(j, stud(0.036), BLUE_HI, [s * 0.235, 1.3, 0], undefined, [1, 0.7, 1], { matter: MATTER.eye });
    arm(add, s, SKIN, 1.05); fist(add, s, SKIN);
    // giáp cẳng tay
    const l = `lowerarm.${q}`, cuff = (x) => lerp(0.126, 0.096, ss(0.52, 0.74, x));
    add(l, surf(16, 5, (u, v) => { const a = u * 6.2832 * s, x = lerp(0.52, 0.745, v), r = cuff(x) + 0.012 * Math.max(0, Math.sin(a)) ** 6; return [s * x, 1.107 + Math.sin(a) * r, Math.cos(a) * r]; }, { wrap: true }), GOLD, O, undefined, 1, metal);
    for (const [x, r, c] of [[0.52, 0.02, GOLD_HI], [0.745, 0.02, GOLD_HI], [0.632, 0.013, BLUE]]) add(l, ringX(cuff(x) + 0.004, r), c, [s * x, 1.107, 0], undefined, 1, c === BLUE ? hide : metal);
    // chân: giáp ống, gối tròn, dép quai
    leg(add, s, SKIN); foot(add, s, HIDE);
    const g = `lowerleg.${q}`, cx = s * 0.171;
    add(g, surf(14, 6, (u, v) => { const a = lerp(-2.1, 2.1, u), y = lerp(0.345, 0.1, v), ridge = 0.02 * Math.exp(-((a / 0.28) ** 2)), r = lerp(0.118, 0.092, v) + 0.014 * Math.sin(v * Math.PI) + ridge; return [cx + Math.sin(a) * r, y + 0.03 * Math.cos(a) * (1 - 2 * v), Math.cos(a) * r - 0.004]; }), GOLD, O, undefined, 1, { ...metal, two: GOLD_LO });
    for (const [y, r, k] of [[0.35, 0.124, 1], [0.1, 0.098, -1]]) add(g, limb(Array.from({ length: 9 }, (_, i) => { const a = lerp(-2.1, 2.1, i / 8); return [cx + Math.sin(a) * r, y + 0.03 * Math.cos(a) * k, Math.cos(a) * r + 0.004]; }), 0.014, { n: 12, k: 5 }), GOLD_HI, O, undefined, 1, metal);
    add(g, stud(0.05), GOLD_HI, [cx, 0.335, 0.125], undefined, [1, 1, 0.55], metal);
    for (const [y, z, w, c] of [[0.128, 0.13, 0.108, GOLD], [0.168, 0.05, 0.1, 0x8c5636]]) add(`foot.${q}`, limb([[cx - w, y - 0.07, z + 0.012], [cx - w * 0.6, y, z + 0.004], [cx, y + 0.02, z], [cx + w * 0.6, y, z + 0.004], [cx + w, y - 0.07, z + 0.012]], 0.017, { n: 10, k: 5 }), c, O, undefined, 1, c === GOLD ? metal : hide);
  }
}
const ringX = (r, t) => { const g = new THREE.TorusGeometry(r, t, 6, 18).rotateY(Math.PI / 2); g.userData.crease = 180; return g; };

function cloak(add) {
  const at = (u, v) => {
    const x = 1 - u * 2, fold = Math.sin(x * 11 + 0.6) * 0.6 + Math.sin(x * 19 - 1) * 0.3, w = lerp(0.3, 0.52, ss(0, 0.9, v)), y = lerp(1.24, 0.13, v) + 0.02 * Math.cos(x * 11 + 0.6) * ss(0.7, 1, v);
    return [x * w, y - 0.05 * x * x * (1 - v), -lerp(0.3, 0.46, ss(0, 0.8, v)) - 0.05 * fold * (0.25 + v) + 0.2 * x * x * (1 - 0.35 * v)];
  };
  const bind = { joint: 'hips', mix: (p) => ss(1.1, 0.45, p.y) };
  add('chest', surf(34, 11, at), (p) => tint(BLUE, lerp(0.62, 1.2, ss(0.1, 1.2, p[1])) * (p[1] < 0.235 ? 0.55 : 1)), O, undefined, 1, { ...cloth, two: BLUE_LO, bind });
  for (const v of [0.915, 0.995]) add('chest', limb(Array.from({ length: 41 }, (_, i) => { const p = at(i / 40, v); return [p[0], p[1], p[2] - 0.01]; }), 0.013, { n: 40, k: 4 }), GOLD_HI, O, undefined, 1, { ...metal, bind });
  // khăn gập trên vai, hai khuy
  add('chest', limb([[-0.3, 1.19, 0.14], [-0.3, 1.25, -0.08], [-0.13, 1.25, -0.22], [0.13, 1.25, -0.22], [0.3, 1.25, -0.08], [0.3, 1.19, 0.14]], (t) => 0.062 + 0.014 * Math.sin(t * 40), { n: 24, k: 7 }), BLUE, O, undefined, 1, cloth);
  for (const s of [1, -1]) { add('chest', stud(0.055), GOLD_HI, [s * 0.3, 1.18, 0.17], undefined, [1, 1, 0.6], metal); add('chest', stud(0.026), BLUE_HI, [s * 0.305, 1.182, 0.205], undefined, 1, { matter: MATTER.eye }); }
}

function shield(add, sh) {
  const at = { m: sh.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.04, 0.1)) }, R = 0.53;
  /** mặt khiên: vành phẳng rồi lòng chảo úp */
  const deep = (r) => (r > 0.435 ? 0.02 : 0.02 + 0.13 * (1 - (r / 0.435) ** 2) ** 0.9), on = (a, r, k = 0) => [Math.sin(a) * r, Math.cos(a) * r, deep(r) + k];
  const plate = (r0, r1, n, col, o, k = 0, c = 46) => add(sh.j, surf(n, 5, (u, v) => on(-u * 6.2832, lerp(r0, r1, v), k), { wrap: true, crease: c }), col, O, undefined, 1, { ...at, ...o });
  plate(0.0005, R, 36, GOLD, { ...metal });
  add(sh.j, surf(36, 3, (u, v) => { const a = u * 6.2832, r = lerp(0.001, R, v); return [Math.sin(a) * r, Math.cos(a) * r, -0.015 + 0.1 * (1 - v * v)]; }, { wrap: true }), HIDE, O, undefined, 1, { ...at, ...hide });
  const ring = (r, t, col, z, o = metal) => { const g = new THREE.TorusGeometry(r, t, 6, 36); g.userData.crease = 180; add(sh.j, g, col, [0, 0, z], undefined, 1, { ...at, ...o }); };
  ring(R, 0.032, GOLD_HI, 0.012); ring(0.43, 0.017, GOLD_HI, 0.03); ring(0.268, 0.014, GOLD_HI, deep(0.268) + 0.004);
  // nền men xanh: dải hồi văn và lòng khiên
  plate(0.443, 0.508, 36, BLUE_LO, { matter: MATTER.leather }, 0.006); plate(0.278, 0.42, 36, BLUE, { matter: MATTER.leather }, 0.005);
  // hồi văn: nét vàng gấp khúc quanh vành
  const N = 18, key = [[0, 0], [0, 1], [0.78, 1], [0.78, 0.3], [0.42, 0.3], [0.42, 0.62]], T = 6.2832 / N;
  for (let i = 0; i < N; i++) {
    const P = key.map(([x, y]) => [(i + x * 0.86) * T, 0.452 + y * 0.046]);
    for (let k = 0; k + 1 < P.length; k++) { const [a, r] = P[k], [b, q] = P[k + 1]; add(sh.j, bar(on(a, r, 0.012), on(b, q, 0.012), 0.0065), GOLD_HI, O, undefined, 1, { ...at, ...metal }); }
  }
  // mặt trời mười sáu tia, tám dài tám ngắn, gờ sống giữa
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.2832, L = i % 2 ? 0.335 : 0.405, w = i % 2 ? 0.03 : 0.042;
    add(sh.j, surf(2, 4, (u, v) => { const x = 1 - u * 2, r = lerp(0.1, L, v), h = w * (1 - v) ** 0.8; const p = on(a + (x * h) / Math.max(r, 0.05), r, 0.012 + 0.016 * (1 - Math.abs(x)) * (1 - v)); return p; }, { crease: 40 }), i % 2 ? GOLD_HI : 0xfff0c0, O, undefined, 1, { ...at, ...metal });
  }
  add(sh.j, surf(20, 5, (u, v) => { const a = -u * 6.2832, r = v * 0.115; return [Math.sin(a) * r, Math.cos(a) * r, 0.15 + 0.055 * Math.sqrt(1 - v * v * 0.98)]; }, { wrap: true }), GOLD_HI, O, undefined, 1, { ...at, ...metal });
  ring(0.112, 0.014, GOLD, 0.152);
  add(sh.j, stud(0.042), BLUE_HI, [0, 0, 0.205], undefined, [1, 1, 0.6], { ...at, matter: MATTER.eye });
}
/** thanh vuông mảnh nối hai điểm */
function bar(a, b, t) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.BoxGeometry(t * 2, d.length() + t * 2, t * 1.6);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}

function spear(add, sp) {
  const w = { m: sp.m }, turned = (pts, col, o, n = 14) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n); g.userData.crease = 50; add(sp.j, g, col, O, undefined, 1, { ...w, ...o }); };
  add(sp.j, limb([[0, -0.6, 0], [0, 0.4, 0], [0, 1.38, 0]], (t) => 0.031 + 0.002 * Math.sin(t * 30), { n: 10, k: 8 }), 0x7a4a2c, O, undefined, 1, { ...w, ...hide });
  for (let i = -3; i <= 3; i++) add(sp.j, turn(0.037, 0.018), i % 2 ? HIDE : 0x8c5636, [0, i * 0.036, 0], undefined, 1, { ...w, ...hide });
  for (const y of [-0.15, 0.15, 0.62, 1.02]) turned([[0.033, y - 0.025], [0.045, y - 0.018], [0.045, y + 0.018], [0.033, y + 0.025]], GOLD_HI, metal);
  turned([[0.034, 1.28], [0.055, 1.3], [0.06, 1.33], [0.046, 1.36], [0.052, 1.4], [0.04, 1.46], [0.028, 1.52], [0.001, 1.54]], GOLD, metal, 16);
  // lưỡi hình lá: mặt cắt thoi, gờ sống nổi, mép mài sáng
  const wide = (t) => 0.155 * (ss(-0.05, 0.3, t) * 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.18))) * (1 - t ** 2.6) + 0.018 * (1 - t);
  add(sp.j, surf(12, 14, (u, v) => { const t = 1 - v, a = -u * 6.2832, c = Math.cos(a), s = Math.sin(a), q = Math.abs(c); return [Math.sign(c) * q ** 1 * wide(t), 1.46 + 0.5 * t, Math.sign(s) * (Math.abs(s) ** 1.6) * (0.008 + 0.026 * (1 - t))]; }, { wrap: true, crease: 34 }), STEEL, O, undefined, 1, { ...w, ...metal });
  turned([[0.034, -0.52], [0.05, -0.54], [0.05, -0.6], [0.03, -0.64], [0.001, -0.82]], GOLD, metal);
  // tua xanh dưới lưỡi
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; add(sp.j, capsule([[Math.cos(a) * 0.045, 1.3, Math.sin(a) * 0.045], [Math.cos(a) * 0.1, 1.2, Math.sin(a) * 0.1], [Math.cos(a) * 0.085, 1.08, Math.sin(a) * 0.085]], (t) => 0.026 * (1 - 0.5 * t), { n: 6, k: 5 }), i % 2 ? BLUE : BLUE_HI, O, undefined, 1, { ...w, matter: MATTER.hair }); }
}
const turn = (r, t) => { const g = new THREE.TorusGeometry(r, t, 4, 10).rotateX(Math.PI / 2); g.userData.crease = 180; return g; };

export function achilles(add, hand) {
  face(add, { skin: SKIN, iris: 0x3f8fe8, brow: 0xb07a2a, slant: 0.5, lid: 0.55, size: 0.9, thick: 1.15, smile: 0.3, ears: false });
  helmet(add); armour(add); cloak(add);
  shield(add, hand('l')); spear(add, hand('r'));
}
