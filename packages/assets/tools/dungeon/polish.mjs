// Chuốt một nhân vật đã ghép xong: pháp tuyến mượt theo góc gãy, nướng bóng khe và độ sáng theo chiều cao.
// Mọi mảnh đã nằm chung một hệ toạ độ dáng nghỉ nên mũ che được trán, áo choàng che được lưng. Không dùng số ngẫu nhiên: dựng lại ra đúng file cũ.

/** Loại bề mặt, ghi vào alpha của màu đỉnh: dưới 0,1 là mã bề mặt, từ 0,1 là độ tự sáng. Shader ở games/dungeon/client/src/render/actor-material.ts đọc đúng bảng này. */
export const MATTER = { cloth: 0, metal: 0.01, skin: 0.02, bone: 0.03, hair: 0.04, leather: 0.05, eye: 0.06, glow: 1 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const spot = (p) => `${Math.round(p[0] * 5e3)},${Math.round(p[1] * 5e3)},${Math.round(p[2] * 5e3)}`;

/** Góc rời của từng tam giác: { p, n, c, a, j, w }. Bỏ tam giác suy biến. */
function corners(g, idx) {
  const tris = [];
  for (let t = 0; t < idx.length; t += 3) {
    const v = [0, 1, 2].map((k) => { const i = idx[t + k]; return { p: g.data.slice(i * 9, i * 9 + 3), n: g.data.slice(i * 9 + 3, i * 9 + 6), c: g.data.slice(i * 9 + 6, i * 9 + 9), a: g.glow[i], j: g.joints.slice(i * 4, i * 4 + 4), w: g.weights.slice(i * 4, i * 4 + 4) }; });
    const f = cross(sub(v[1].p, v[0].p), sub(v[2].p, v[0].p)), area = Math.hypot(...f);
    if (area > 1e-9) tris.push({ v, f: unit(f), area, part: g.parts[idx[t]] });
  }
  return tris;
}

/** Pháp tuyến: gộp các mặt quanh đỉnh lệch nhau dưới góc gãy của mảnh. */
function smooth(tris, crease) {
  const at = new Map();
  for (const t of tris) for (const v of t.v) { const k = `${t.part}|${spot(v.p)}`; v.k = k; if (!at.has(k)) at.set(k, []); at.get(k).push(t); }
  for (const t of tris) {
    const deg = crease(t.part);
    if (deg === null) continue;
    const lim = Math.cos((deg * Math.PI) / 180) - 1e-6;
    t.v.forEach((v) => {
      const n = [0, 0, 0];
      for (const o of at.get(v.k)) if (dot(o.f, t.f) >= lim) {
        // góc của mặt tại đỉnh: mặt dài mảnh không được kéo lệch pháp tuyến
        const i = o.v.findIndex((q) => q.k === v.k), a = unit(sub(o.v[(i + 1) % 3].p, o.v[i].p)), b = unit(sub(o.v[(i + 2) % 3].p, o.v[i].p));
        const w = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
        for (let k = 0; k < 3; k++) n[k] += o.f[k] * w;
      }
      if (Math.hypot(...n) > 1e-6) v.m = unit(n);
    });
  }
  for (const t of tris) for (const v of t.v) if (v.m) { v.n = v.m; v.m = undefined; }
}

/** Cây hộp bao cho tia ngắn. */
function tree(tris) {
  const n = tris.length, box = tris.map(({ v }) => [0, 1, 2].map((k) => Math.min(v[0].p[k], v[1].p[k], v[2].p[k])).concat([0, 1, 2].map((k) => Math.max(v[0].p[k], v[1].p[k], v[2].p[k]))));
  const build = (ids) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const i of ids) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], box[i][k]); b[k + 3] = Math.max(b[k + 3], box[i][k + 3]); }
    if (ids.length <= 6) return { b, ids };
    const ax = [0, 1, 2].sort((x, y) => b[y + 3] - b[y] - (b[x + 3] - b[x]))[0], s = ids.slice().sort((x, y) => box[x][ax] + box[x][ax + 3] - box[y][ax] - box[y][ax + 3] || x - y), h = s.length >> 1;
    return { b, l: build(s.slice(0, h)), r: build(s.slice(h)) };
  };
  const root = build(Array.from({ length: n }, (_, i) => i)), pre = tris.map(({ v }) => [v[0].p, sub(v[1].p, v[0].p), sub(v[2].p, v[0].p)]);
  /** khoảng cách tới mặt gần nhất trong tầm, không có thì bằng tầm */
  return (o, d, reach) => {
    let best = reach;
    const inv = [1 / d[0], 1 / d[1], 1 / d[2]], stack = [root];
    while (stack.length) {
      const x = stack.pop(), b = x.b;
      let lo = 0, hi = best;
      for (let k = 0; k < 3; k++) { let p = (b[k] - o[k]) * inv[k], q = (b[k + 3] - o[k]) * inv[k]; if (p > q) [p, q] = [q, p]; if (p > lo) lo = p; if (q < hi) hi = q; }
      if (lo > hi) continue;
      if (!x.ids) { stack.push(x.l, x.r); continue; }
      for (const i of x.ids) {
        const [a, e, f] = pre[i], h = cross(d, f), det = dot(e, h);
        if (Math.abs(det) < 1e-10) continue;
        const s = sub(o, a), u = dot(s, h) / det;
        if (u < 0 || u > 1) continue;
        const q = cross(s, e), v = dot(d, q) / det;
        if (v < 0 || u + v > 1) continue;
        const t = dot(f, q) / det;
        if (t > 1e-4 && t < best) best = t;
      }
    }
    return best;
  };
}
const RAYS = Array.from({ length: 72 }, (_, i) => { const h = 1 - (2 * i + 1) / 72, r = Math.sqrt(1 - h * h); return [Math.cos(i * 2.399963) * r, h, Math.sin(i * 2.399963) * r]; });

/** Màu khe theo chất: da ngả đỏ ấm, xương ngả nâu, kim loại và vải sẫm theo chính màu nó. */
const CREVICE = { 1: [0.34, 0.24, 0.2], 2: [0.6, 0.36, 0.34], 3: [0.42, 0.28, 0.22], 4: [0.36, 0.26, 0.3] }, DEEP = [0.34, 0.28, 0.42];
function shade(tris, { reach, dark, fall }) {
  const ray = tree(tris), memo = new Map();
  for (const t of tris) for (const v of t.v) {
    if (v.a >= 0.1 || v.a === MATTER.eye) continue;
    const k = `${t.part}|${spot(v.p)}|${v.n.map((x) => Math.round(x * 8)).join()}`;
    let o = memo.get(k);
    if (o === undefined) {
      let hit = 0, full = 0;
      const mid = [0, 1, 2].map((i) => (t.v[0].p[i] + t.v[1].p[i] + t.v[2].p[i]) / 3), q = [0, 1, 2].map((i) => v.p[i] + (mid[i] - v.p[i]) * 0.12 + v.n[i] * 0.006);
      for (const d of RAYS) { const w = dot(d, v.n); if (w > 0.05) { full += w; hit += w * (1 - ray(q, d, reach) / reach); } }
      memo.set(k, (o = Math.min(1, (1.5 * hit) / full)));
    }
    const s = CREVICE[Math.round(v.a * 100)] ?? DEEP, m = o * dark * (Math.round(v.a * 100) === 2 ? 0.3 : 1), [lo, hi, y0, y1] = fall, u = Math.min(1, Math.max(0, (v.p[1] - y0) / (y1 - y0))), g = lo + (hi - lo) * u;
    v.c = v.c.map((x, i) => Math.min(1, x * (1 - m + m * s[i]) * g));
  }
}

/** crease(số mảnh) = góc gãy (độ) hoặc null để giữ pháp tuyến gốc. Trả lại túi đỉnh cùng kiểu để ghi GLB. */
export function polish(g, idx, { crease, reach = 0.34, dark = 0.85, fall = [0.7, 1.06, 0, 1.7] }, bag) {
  const tris = corners(g, idx);
  smooth(tris, crease);
  shade(tris, { reach, dark, fall });
  const out = bag();
  for (const t of tris) for (const v of t.v) out.idx.push(out.vert(v.p, v.n, v.c, v.a, v.j, v.w));
  return out;
}

const srgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
/** Đoán chất từ màu (tuyến tính) và khớp: vàng, bạc là kim loại; nâu trên đầu là tóc, chỗ khác là da thuộc. Đoán sai thì mảnh tự khai `matter`. */
export function matterOf(col, joint = '') {
  const [r, g, b] = col.map(srgb), v = Math.max(r, g, b), lo = Math.min(r, g, b), d = v - lo, s = v ? d / v : 0;
  const h = d < 1e-4 ? 0 : 60 * (v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if ((h >= 33 && h <= 53 && s >= 0.42 && v >= 0.7) || (s < 0.2 && v >= 0.62 && b >= r)) return MATTER.metal;
  if (joint === 'head' && !(h > 60 && h < 180)) return MATTER.hair;
  return h >= 10 && h <= 40 && s > 0.35 && v < 0.65 ? MATTER.leather : MATTER.cloth;
}
