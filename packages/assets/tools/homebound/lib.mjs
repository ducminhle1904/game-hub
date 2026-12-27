// Đồ nghề cho model Đường Về: khối {pos, nrm, col, idx} (màu tuyến tính), tách phần phát sáng, rút tam giác, ghi GLB.
import fs from 'node:fs';
import path from 'node:path';
import { Document, Logger } from '@gltf-transform/core';
import { meshopt, quantize, reorder } from '@gltf-transform/functions';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { coarser } from '../lod.mjs';
import { io, bake } from '../dungeon/pack.mjs';
import { RAW } from './fetch.mjs';

export const out = process.env.OUT_DIR ?? path.resolve(import.meta.dirname, '../../public/models/homebound');
export const lin = (hex) => [16, 8, 0].map((s) => ((hex >> s) & 255) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
export const near = (c, hex) => Math.hypot(...lin(hex).map((x, i) => x - c[i])) < 0.04;
export const read = async (key) => bake((await io.read(path.join(RAW, `${key}.glb`))).getRoot().listNodes().filter((n) => n.getMesh()));
export const tris = (g) => g.idx.length / 3;

export function bounds(...gs) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const g of gs) g.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  return { lo, hi, size: hi.map((v, i) => v - lo[i]) };
}

/** Phóng theo cao `h` hoặc rộng `w`, dời gốc về tâm đáy; mọi khối trong danh sách dùng chung phép đổi. */
export function fit(gs, { h, w }) {
  const { lo, hi, size } = bounds(...gs), k = h ? h / size[1] : w / Math.max(size[0], size[2]);
  const at = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  for (const g of gs) g.pos = g.pos.map((v, i) => (v - at[i % 3]) * k);
}

/** Giữ lại các tam giác trong danh sách chỉ số, bỏ đỉnh thừa. */
function pick(g, idx) {
  const map = new Map(), to = { pos: [], nrm: [], col: [], idx: [] };
  for (const v of idx) {
    let i = map.get(v);
    if (i === undefined) { map.set(v, (i = map.size)); for (const k of ['pos', 'nrm', 'col']) to[k].push(g[k][v * 3], g[k][v * 3 + 1], g[k][v * 3 + 2]); }
    to.idx.push(i);
  }
  return to;
}

/** Tách phần tự sáng: test(màu, tâm tam giác, pháp tuyến mặt). Trả [thân, sáng]; phần sáng tô trắng. */
export function split(g, test) {
  const solid = [], glow = [];
  for (let t = 0; t < g.idx.length; t += 3) {
    const p = [0, 1, 2].map((k) => g.idx[t + k]), at = p.map((v) => g.pos.slice(v * 3, v * 3 + 3));
    const u = at[1].map((x, i) => x - at[0][i]), v = at[2].map((x, i) => x - at[0][i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    (test(g.col.slice(p[0] * 3, p[0] * 3 + 3), [0, 1, 2].map((i) => (at[0][i] + at[1][i] + at[2][i]) / 3), n.map((x) => x / l)) ? glow : solid).push(...p);
  }
  const lit = pick(g, glow);
  lit.col.fill(1);
  return [pick(g, solid), lit];
}

/** Rút còn khoảng `target` tam giác, chừa mỗi mảnh liên thông một phần. */
export function lod(g, target) {
  if (tris(g) <= target) return pick(g, g.idx);
  const data = new Float32Array((g.pos.length / 3) * 9);
  for (let i = 0; i < g.pos.length / 3; i++) for (const [o, k] of [[0, 'pos'], [3, 'nrm'], [6, 'col']]) data.set(g[k].slice(i * 3, i * 3 + 3), i * 9 + o);
  // shrink chia ngân sách theo mảnh có làm tròn lên: hạ dần đích tới khi lọt trần
  for (let want = target; ; want = Math.floor(want * 0.93)) {
    const r = coarser({ data, idx: new Uint32Array(g.idx) }, want);
    if (r.idx.length / 3 <= target || want < 24) return pick(g, Array.from(r.idx));
  }
}

/** Đá: hàn theo vị trí, rút, rồi dựng lại pháp tuyến phẳng từng mặt, một màu. */
export function facet(g, target, color) {
  const ids = new Map(), pos = [];
  const idx = g.idx.map((v) => {
    const p = g.pos.slice(v * 3, v * 3 + 3), key = p.map((x) => Math.round(x * 1e4)).join();
    if (!ids.has(key)) { ids.set(key, ids.size); pos.push(...p); }
    return ids.get(key);
  });
  const [r] = MeshoptSimplifier.simplify(new Uint32Array(idx), new Float32Array(pos), 3, target * 3, 1);
  const to = { pos: [], nrm: [], col: [], idx: [] };
  for (let t = 0; t < r.length; t += 3) {
    const at = [0, 1, 2].map((k) => pos.slice(r[t + k] * 3, r[t + k] * 3 + 3));
    const u = at[1].map((x, i) => x - at[0][i]), v = at[2].map((x, i) => x - at[0][i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (const p of at) { to.idx.push(to.pos.length / 3); to.pos.push(...p); to.nrm.push(...n.map((x) => x / l)); to.col.push(...color); }
  }
  return to;
}

export const accessor = (doc) => (type, arr, normalized = false) => doc.createAccessor().setType(type).setArray(arr).setNormalized(normalized).setBuffer(doc.getRoot().listBuffers()[0] ?? doc.createBuffer());
export const colors = (col) => new Uint16Array(col.map((c) => Math.round(Math.min(1, c) * 65535)));

export async function write(doc, file, fixed = false) {
  if (fixed) {
    // đồ tĩnh: không lượng tử hoá vị trí, để mọi node giữ nguyên gốc và cỡ (game đặt, co cột chất lỏng thẳng trên node)
    await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|COLOR_0)$/, quantizeNormal: 8, quantizeColor: 16 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  } else await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
  fs.mkdirSync(out, { recursive: true });
  await io.write(path.join(out, file), doc);
  console.log(file, (fs.statSync(path.join(out, file)).size / 1024).toFixed(0), 'KB');
}

/** nodes = [{ name, g, at?, parent? }] → một GLB, mỗi node một lưới, chung vật liệu `solid`. */
export async function save(nodes, file) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), scene = doc.createScene(file.replace('.glb', '')), acc = accessor(doc), made = new Map();
  const mat = doc.createMaterial('solid').setRoughnessFactor(0.7).setMetallicFactor(0);
  for (const { name, g, at, parent } of nodes) {
    const prim = doc.createPrimitive().setMaterial(mat)
      .setIndices(acc('SCALAR', new Uint16Array(g.idx)))
      .setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos)))
      .setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nrm)))
      .setAttribute('COLOR_0', acc('VEC3', colors(g.col), true));
    const node = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim));
    if (at) node.setTranslation(at);
    made.set(name, node);
    (parent ? made.get(parent) : scene).addChild(node);
    console.log(' ', name.padEnd(22), tris(g));
  }
  await write(doc, file, true);
}
