// Chia ô model, đánh dấu ô có tam giác đi qua, gộp thành ≤24 hộp trúng đạn → shared/hitboxes.json.
// Dùng: npx tsx tools/build-hitboxes.mjs   (chạy lại khi đổi model trong packages/assets/public/models/kaykit)
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CATALOG, FRAGILE, canBeProp } from '../shared/catalog.ts';

const N = 16, MAX = 24;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

/** Mọi tam giác của model: mảng [ax,ay,az,bx,by,bz,cx,cy,cz]. Gốc toạ độ = tâm đáy như catalog. */
export async function triangles(ids) {
  const out = new Map(), docs = new Map();
  for (const id of ids) {
    const [pack, name] = [id.slice(0, id.indexOf('/')), id.slice(id.indexOf('/') + 1)];
    let doc = docs.get(pack);
    if (!doc) docs.set(pack, (doc = await io.read(`../../packages/assets/public/models/kaykit/${pack}.glb`)));
    const tris = [];
    for (const p of doc.getRoot().listNodes().find((n) => n.getName() === name).getMesh().listPrimitives()) {
      const P = p.getAttribute('POSITION'), I = p.getIndices(), n = I ? I.getCount() : P.getCount();
      for (let k = 0; k < n; k += 3) tris.push([0, 1, 2].flatMap((v) => P.getElement(I ? I.getScalar(k + v) : k + v, [])));
    }
    out.set(id, tris);
  }
  return out;
}

/** Cắt đa giác bởi nửa không gian sign*(v[axis]-at) <= 0. */
function clip(poly, axis, at, sign) {
  const res = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = sign * (a[axis] - at), db = sign * (b[axis] - at);
    if (da <= 0) res.push(a);
    if (da * db < 0) res.push(a.map((v, k) => v + ((b[k] - v) * da) / (da - db)));
  }
  return res;
}
const join = (a, b) => [0, 1, 2, 3, 4, 5].map((i) => (i < 3 ? Math.min(a[i], b[i]) : Math.max(a[i], b[i])));
const vol = (a) => (a[3] - a[0] + 0.03) * (a[4] - a[1] + 0.03) * (a[5] - a[2] + 0.03);

export function boxesOf(tris, size) {
  const lo = [-size[0] / 2, 0, -size[2] / 2], cell = Math.max(...size) / N;
  const n = size.map((v) => Math.max(1, Math.min(N, Math.ceil(v / cell)))), step = size.map((v, k) => v / n[k]);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k), total = n[0] * n[1] * n[2];
  // bbox phần tam giác nằm trong từng ô
  const cells = new Array(total).fill(null);
  for (const t of tris) {
    const tri = [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)];
    const r = [0, 1, 2].map((k) => [Math.min(...tri.map((v) => v[k])), Math.max(...tri.map((v) => v[k]))].map((v, e) => Math.max(0, Math.min(n[k] - 1, Math.floor((v - lo[k]) / step[k] + (e ? 1e-4 : -1e-4))))));
    for (let i = r[0][0]; i <= r[0][1]; i++) for (let j = r[1][0]; j <= r[1][1]; j++) for (let k = r[2][0]; k <= r[2][1]; k++) {
      let poly = tri;
      [i, j, k].forEach((c, a) => { poly = clip(clip(poly, a, lo[a] + c * step[a] - (c ? 1e-5 : 1e-3), -1), a, lo[a] + (c + 1) * step[a] + (c < n[a] - 1 ? 1e-5 : 1e-3), 1); }); // mép ngoài nới vì cỡ catalog đã làm tròn
      if (!poly.length) continue;
      const b = [0, 1, 2].map((a) => Math.min(...poly.map((v) => v[a]))).concat([0, 1, 2].map((a) => Math.max(...poly.map((v) => v[a]))));
      const x = at(i, j, k);
      cells[x] = cells[x] ? join(cells[x], b) : b;
    }
  }
  // Ruột kín (không loang tới được từ ngoài) coi là đặc để gộp được hộp to
  const outside = new Uint8Array(total), todo = [];
  const visit = (i, j, k) => { if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return; const x = at(i, j, k); if (!outside[x] && !cells[x]) { outside[x] = 1; todo.push([i, j, k]); } };
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) if (!i || !j || !k || i === n[0] - 1 || j === n[1] - 1 || k === n[2] - 1) visit(i, j, k);
  while (todo.length) { const [i, j, k] = todo.pop(); visit(i - 1, j, k); visit(i + 1, j, k); visit(i, j - 1, k); visit(i, j + 1, k); visit(i, j, k - 1); visit(i, j, k + 1); }
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) {
    const x = at(i, j, k);
    if (!cells[x] && !outside[x]) cells[x] = [i, j, k].map((c, a) => lo[a] + c * step[a]).concat([i, j, k].map((c, a) => lo[a] + (c + 1) * step[a]));
  }
  // Gộp tham lam theo x, rồi y, rồi z
  const used = new Uint8Array(total), boxes = [];
  const full = (i0, i1, j0, j1, k0, k1) => { for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) if (!cells[at(i, j, k)] || used[at(i, j, k)]) return false; return true; };
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    if (!cells[at(i, j, k)] || used[at(i, j, k)]) continue;
    let i1 = i, j1 = j, k1 = k;
    while (i1 + 1 < n[0] && full(i1 + 1, i1 + 1, j, j, k, k)) i1++;
    while (j1 + 1 < n[1] && full(i, i1, j1 + 1, j1 + 1, k, k)) j1++;
    while (k1 + 1 < n[2] && full(i, i1, j, j1, k1 + 1, k1 + 1)) k1++;
    let b = null;
    for (let a = i; a <= i1; a++) for (let c = j; c <= j1; c++) for (let d = k; d <= k1; d++) { const x = at(a, c, d); used[x] = 1; b = b ? join(b, cells[x]) : cells[x]; }
    boxes.push(b);
  }
  // Còn quá nhiều: ghép dần cặp làm phình ít nhất
  const cost = (a, b) => vol(join(a, b)) - vol(a) - vol(b);
  const best = (a) => { let to = null, c = Infinity; for (const b of boxes) if (b !== a) { const v = cost(a, b); if (v < c) { c = v; to = b; } } return { to, c }; };
  const near = new Map(boxes.length > MAX ? boxes.map((b) => [b, best(b)]) : []);
  while (boxes.length > MAX) {
    let a = null;
    for (const b of boxes) if (!a || near.get(b).c < near.get(a).c) a = b;
    const b = near.get(a).to, m = join(a, b);
    boxes.splice(boxes.indexOf(a), 1); boxes.splice(boxes.indexOf(b), 1); boxes.push(m);
    near.set(m, best(m));
    for (const o of boxes) {
      if (o === m) continue;
      const e = near.get(o);
      if (e.to === a || e.to === b) near.set(o, best(o));
      else if (cost(o, m) < e.c) near.set(o, { to: m, c: cost(o, m) });
    }
  }
  return boxes;
}

if (process.argv[1]?.endsWith('build-hitboxes.mjs')) {
  const ids = Object.keys(CATALOG).filter((id) => canBeProp(id) || FRAGILE.test(id)).sort();
  const tris = await triangles(ids);
  const lines = ids.map((id) => `${JSON.stringify(id)}:${JSON.stringify(boxesOf(tris.get(id), CATALOG[id].s).map((b) => b.map((v, i) => (i < 3 ? Math.floor(v * 100 + 1e-6) : Math.ceil(v * 100 - 1e-6)) / 100)))}`);
  fs.writeFileSync('shared/hitboxes.json', `{\n${lines.join(',\n')}\n}\n`);
  console.log('model', ids.length, 'KB', (fs.statSync('shared/hitboxes.json').size / 1024).toFixed(0));
}
