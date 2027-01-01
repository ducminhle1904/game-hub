// Bậc ~mid, ~low cho cây, bụi, đá. Lưới vào/ra: { data: 9 float mỗi đỉnh (vị trí, pháp tuyến, màu), idx }, Y lên.
import { MeshoptSimplifier } from 'meshoptimizer';

/** Tách theo mảnh liên thông (hàn theo vị trí): mỗi tàu lá, phiến lá là một mảnh. */
export function parts({ data, idx }) {
  const ids = new Map(), at = [];
  for (let v = 0; v < data.length / 9; v++) {
    const k = [0, 1, 2].map((i) => Math.round(data[v * 9 + i] * 1e4)).join();
    if (!ids.has(k)) ids.set(k, ids.size);
    at.push(ids.get(k));
  }
  const up = [...ids.values()], find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let t = 0; t < idx.length; t += 3) for (const k of [1, 2]) up[find(at[idx[t + k]])] = find(at[idx[t]]);
  const out = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const r = find(at[idx[t]]);
    if (!out.has(r)) out.set(r, []);
    out.get(r).push(idx[t], idx[t + 1], idx[t + 2]);
  }
  return [...out.values()];
}

/** Rút từng mảnh theo phần ngân sách của nó, nên không mảnh nào bị bỏ. */
function shrink(mesh, target) {
  const { data, idx } = mesh, n = data.length / 9, pos = new Float32Array(n * 3), attr = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { pos.set(data.subarray(i * 9, i * 9 + 3), i * 3); attr.set(data.subarray(i * 9 + 3, i * 9 + 9), i * 6); }
  const out = [];
  for (const part of parts(mesh)) {
    const want = Math.max(4, Math.round((target * part.length) / idx.length)) * 3, src = new Uint32Array(part);
    const run = (flags) => MeshoptSimplifier.simplifyWithAttributes(src, pos, 3, attr, 6, [0.5, 0.5, 0.5, 1, 1, 1], null, Math.min(want, src.length), 1, flags)[0];
    let r = run([]);
    if (r.length > want * 1.3) r = run(['Permissive']);
    out.push(...r);
  }
  return { data, idx: new Uint32Array(out) };
}

/** Giao của mảnh với mặt phẳng f(p) = 0. */
function slice({ data }, part, f) {
  const pts = [];
  for (let t = 0; t < part.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = part[t + k] * 9, b = part[t + ((k + 1) % 3)] * 9, fa = f(data, a), fb = f(data, b);
    if ((fa <= 0) !== (fb <= 0)) pts.push([0, 1, 2].map((i) => data[a + i] + ((data[b + i] - data[a + i]) * fa) / (fa - fb)));
  }
  return pts;
}

/** Dựng lưới mới: thêm các dải tứ giác giữa những vòng điểm, pháp tuyến mượt trong từng dải, màu lấy từ đỉnh gốc gần nhất. */
function builder(mesh, part) {
  const data = [], idx = [];
  const color = (p) => {
    let best = 0, d = Infinity;
    for (const v of part) {
      const o = v * 9, e = (mesh.data[o] - p[0]) ** 2 + (mesh.data[o + 1] - p[1]) ** 2 + (mesh.data[o + 2] - p[2]) ** 2;
      if (e < d) { d = e; best = o; }
    }
    return [6, 7, 8].map((i) => mesh.data[best + i]);
  };
  /** rows[j][i]; wrap: khép vòng theo i; inside(j): điểm nằm phía trong để biết mặt nào quay ra ngoài */
  const grid = (rows, wrap, inside) => {
    const w = rows[0].length, cols = wrap ? w : w - 1, tris = [], normals = rows.flat().map(() => [0, 0, 0]);
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < cols; i++) {
      const a = j * w + i, b = j * w + ((i + 1) % w), c = a + w, d = b + w;
      tris.push([a, b, d, j], [a, d, c, j]);
    }
    const flat = rows.flat();
    let vote = 0;
    for (const [a, b, c, j] of tris) {
      const u = flat[b].map((x, k) => x - flat[a][k]), v = flat[c].map((x, k) => x - flat[a][k]);
      const nr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const mid = inside(j);
      vote += nr.reduce((s, x, k) => s + x * ((flat[a][k] + flat[b][k] + flat[c][k]) / 3 - mid[k]), 0);
      for (const q of [a, b, c]) for (let k = 0; k < 3; k++) normals[q][k] += nr[k];
    }
    const sign = vote < 0 ? -1 : 1, base = data.length / 9;
    flat.forEach((p, q) => { const l = Math.hypot(...normals[q]) || 1; data.push(...p, ...normals[q].map((x) => (x * sign) / l), ...color(p)); });
    for (const [a, b, c] of tris) idx.push(base + a, base + (sign > 0 ? b : c), base + (sign > 0 ? c : b));
  };
  /** quạt từ đỉnh chóp ra đường viền (ngược chiều kim nhìn từ phía `apex` nhô ra), flip cho mặt sau */
  const fan = (apex, ring, flip, rim = 1) => {
    const pts = [apex, ...ring], base = data.length / 9, normals = pts.map(() => [0, 0, 0]), tris = [];
    for (let i = 0; i < ring.length; i++) {
      const b = 1 + i, c = 1 + ((i + 1) % ring.length), t = flip ? [0, c, b] : [0, b, c];
      const u = pts[t[1]].map((x, k) => x - pts[t[0]][k]), v = pts[t[2]].map((x, k) => x - pts[t[0]][k]);
      const nr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const q of t) for (let k = 0; k < 3; k++) normals[q][k] += nr[k];
      tris.push(t);
    }
    pts.forEach((p, q) => { const l = Math.hypot(...normals[q]) || 1; data.push(...p, ...normals[q].map((x) => x / l), ...color(p).map((x) => x * (q ? rim : 1))); });
    for (const t of tris) idx.push(...t.map((q) => base + q));
  };
  return { grid, fan, done: () => ({ data: new Float32Array(data), idx: new Uint32Array(idx) }) };
}

/** Cọ: thân là ống ít cạnh, mỗi tàu lá là hai dải (mặt trên, mặt dưới) theo đúng mặt cắt của tàu gốc: không thủng được. */
function palm(mesh, { sides, rings, steps }) {
  const list = parts(mesh), { data } = mesh;
  const green = (p) => data[p[0] * 9 + 7] > data[p[0] * 9 + 6];
  const out = [];
  let crown = [0, -Infinity, 0];
  for (const part of list.filter((p) => !green(p))) {
    const ys = part.map((v) => data[v * 9 + 1]), y0 = Math.min(...ys), y1 = Math.max(...ys), b = builder(mesh, part), rows = [], mids = [];
    for (let j = 0; j <= rings; j++) {
      const y = y0 + (y1 - y0) * Math.min(0.995, Math.max(0.005, j / rings)), pts = slice(mesh, part, (d, o) => d[o + 1] - y);
      const c = [0, 2].map((k) => (Math.min(...pts.map((p) => p[k])) + Math.max(...pts.map((p) => p[k]))) / 2);
      rows.push(Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * 2 * Math.PI, r = Math.max(...pts.map((p) => (p[0] - c[0]) * Math.cos(a) + (p[2] - c[1]) * Math.sin(a)));
        return [c[0] + r * Math.cos(a), j === 0 ? y0 : j === rings ? y1 : y, c[1] + r * Math.sin(a)];
      }));
      mids.push([c[0], y, c[1]]);
    }
    b.grid(rows, true, (j) => mids[j]);
    out.push(b.done());
    if (y1 > crown[1]) crown = [mids[rings][0], y1, mids[rings][2]];
  }
  for (const part of list.filter(green)) {
    const mean = [0, 2].map((k) => part.reduce((s, v) => s + data[v * 9 + k], 0) / part.length - crown[k]), l = Math.hypot(...mean) || 1;
    const dx = mean[0] / l, dz = mean[1] / l;
    const along = (p) => (p[0] - crown[0]) * dx + (p[2] - crown[2]) * dz, side = (p) => (p[2] - crown[2]) * dx - (p[0] - crown[0]) * dz;
    const us = part.map((v) => along([...data.subarray(v * 9, v * 9 + 3)])), u0 = Math.min(...us), u1 = Math.max(...us);
    const top = [], bottom = [], mids = [];
    for (let j = 0; j <= steps; j++) {
      const u = u0 + (u1 - u0) * Math.min(0.985, Math.max(0.02, j / steps));
      const pts = slice(mesh, part, (d, o) => along([d[o], d[o + 1], d[o + 2]]) - u);
      const s = pts.map(side), lo = pts[s.indexOf(Math.min(...s))], hi = pts[s.indexOf(Math.max(...s))];
      const sm = (side(lo) + side(hi)) / 2, near = pts.filter((p) => Math.abs(side(p) - sm) < (side(hi) - side(lo)) * 0.25);
      const ys = (near.length ? near : pts).map((p) => p[1]);
      const m = [crown[0] + dx * u - dz * sm, 0, crown[2] + dz * u + dx * sm];
      const hiY = Math.max(...ys), loY = Math.min(...ys);
      top.push([lo, [m[0], hiY, m[2]], hi]);
      bottom.push([lo, [m[0], Math.min(loY, hiY - 0.01), m[2]], hi]);
      mids.push([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]);
    }
    const b = builder(mesh, part);
    // mặt trên quay lên, mặt dưới quay xuống
    b.grid(top, false, (j) => [mids[j][0], mids[j][1] - 10, mids[j][2]]);
    b.grid(bottom, false, (j) => [mids[j][0], mids[j][1] + 10, mids[j][2]]);
    out.push(b.done());
  }
  return join(out);
}

function join(meshes) {
  const all = [], idx = [];
  let base = 0;
  for (const m of meshes) { all.push(...m.data); for (const i of m.idx) idx.push(i + base); base += m.data.length / 9; }
  return { data: new Float32Array(all), idx: new Uint32Array(idx) };
}

const sub = (a, b) => a.map((x, k) => x - b[k]), dot = (a, b) => a.reduce((s, x, k) => s + x * b[k], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };

/** Bụi: mỗi phiến lá thành một quạt theo đúng đường viền của nó. Rút cạnh tự động thì lá thủng và loang pháp tuyến. */
function leaves(mesh, { sides, back, core }) {
  const list = parts(mesh), point = (v) => [0, 1, 2].map((k) => mesh.data[v * 9 + k]);
  const mean = (pts) => [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);
  const heart = mean(list.flat().map(point));
  const out = list.map((part) => {
    const pts = part.map(point), c = mean(pts), n = unit(sub(c, heart));
    const u = unit(cross(Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], n)), v = cross(n, u);
    const ring = [];
    for (let i = 0; i < sides; i++) {
      // điểm xa nhất của lá theo hướng này
      const a = (i / sides) * 2 * Math.PI, d = u.map((x, k) => x * Math.cos(a) + v[k] * Math.sin(a));
      const tip = pts.reduce((best, p) => (dot(sub(p, c), d) > dot(sub(best, c), d) ? p : best));
      // nới ra một chút: ít cạnh thì lá hụt diện tích, hở khe giữa các tầng
      ring.push(c.map((x, k) => x + (tip[k] - x) * 1.16));
    }
    const lift = Math.max(...pts.map((p) => dot(sub(p, c), n))) * 0.8, b = builder(mesh, part);
    // viền sẫm hơn chóp một chút để còn đọc ra từng lá
    b.fan(c.map((x, k) => x + n[k] * lift), ring, false, 0.82);
    if (back) b.fan(c, ring, true, 0.82);
    return b.done();
  });
  if (core) { // chóp lõi nằm dưới tán, che khe hở ở đỉnh khi lá chỉ có một mặt
    const all = list.flat(), pts = all.map(point), top = Math.max(...pts.map((p) => p[1]));
    const r = Math.max(...pts.map((p) => Math.hypot(p[0] - heart[0], p[2] - heart[2]))) * 0.72, b = builder(mesh, all);
    const ring = Array.from({ length: core }, (_, i) => [heart[0] + r * Math.cos((-i / core) * 2 * Math.PI), heart[1] + (top - heart[1]) * 0.55, heart[2] + r * Math.sin((-i / core) * 2 * Math.PI)]);
    b.fan([heart[0], heart[1] + (top - heart[1]) * 0.97, heart[2]], ring, false, 0.9);
    out.push(b.done());
  }
  return join(out);
}

export const coarser = (mesh, spec) => (typeof spec === 'number' ? shrink(mesh, spec) : spec.steps ? palm(mesh, spec) : leaves(mesh, spec));
