// Gộp model thô thành: public/models/polypizza/props.glb (mỗi prop = 1 node, 1 primitive, màu nằm ở đỉnh, gốc ở tâm đáy, đơn vị mét)
// và public/models/polypizza/actors.glb (giữ xương + animation, màu cũng ở đỉnh). Nén meshopt.
// Prop được làm mềm bằng Blender (tools/soften.py, chạy qua uv): chỉ người dựng lại model mới cần.
// OUT_DIR=<thư mục>: ghi props.glb, actors.glb, polypizza.json phẳng vào đó thay vì chỗ game đang dùng. RAW_DIR: chỗ model thô.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { NodeIO, Document, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, weld, unweld, meshopt, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { PROPS, ACTORS, ACTOR_COLOR, SOFT, LOD, RECOLOR, FAR_ONLY } from './polypizza-list.mjs';
import { coarser } from './lod.mjs';

await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const OUT = process.env.OUT_DIR, RAW = process.env.RAW_DIR ?? '.assets-raw';
const glbDir = OUT ?? 'public/models/polypizza';
fs.mkdirSync(glbDir, { recursive: true });
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

async function sampler(mat) {
  const f = mat?.getBaseColorFactor() ?? [0.8, 0.8, 0.8, 1];
  const t = mat?.getBaseColorTexture();
  if (!t) return () => f;
  const { data, info } = await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return (u, v) => {
    const x = Math.min(info.width - 1, Math.floor((((u % 1) + 1) % 1) * info.width)), y = Math.min(info.height - 1, Math.floor((((v % 1) + 1) % 1) * info.height));
    const i = (y * info.width + x) * 4;
    return [0, 1, 2].map((k) => toLin(data[i + k] / 255) * f[k]);
  };
}
/** Màu đỉnh (tuyến tính) cho một primitive: nhân màu vật liệu, texture và COLOR_0 sẵn có. */
async function bakeColor(p) {
  const s = await sampler(p.getMaterial()), uv = p.getAttribute('TEXCOORD_0'), c0 = p.getAttribute('COLOR_0');
  const n = p.getAttribute('POSITION').getCount(), out = new Float32Array(n * 3), t = [0, 0], c = [1, 1, 1, 1];
  for (let i = 0; i < n; i++) { if (uv) uv.getElement(i, t); if (c0) c0.getElement(i, c); const r = s(t[0], t[1]); for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.min(1, r[k] * c[k]); }
  return out;
}
const mulP = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

// Bản cố định để dựng lại ra file giống hệt. BPY_PYTHON: python đã cài sẵn đúng các bản này.
const BPY = ['bpy==4.5.18', 'numpy==1.26.4'];
function blender(file, tmp) {
  const script = fileURLToPath(new URL(file, import.meta.url));
  const uv = ['run', '--no-project', '--python', '3.11', ...BPY.flatMap((p) => ['--with', p]), '--extra-index-url', 'https://download.blender.org/pypi/', '--index-strategy', 'unsafe-best-match', 'python', script, tmp];
  const [cmd, args] = process.env.BPY_PYTHON ? [process.env.BPY_PYTHON, [script, tmp]] : ['uv', uv];
  execFileSync(cmd, args, { stdio: ['ignore', 'ignore', 'inherit'] });
}

/** Gộp góc trùng (vị trí, pháp tuyến, màu) thành đỉnh có chỉ số; v: 9 float mỗi góc. */
function index(v) {
  const seen = new Map(), data = [], idx = new Uint32Array(v.length / 9);
  for (let i = 0; i < idx.length; i++) {
    let key = '';
    for (let k = 0; k < 9; k++) key += Math.round(v[i * 9 + k] * (k < 3 ? 1e5 : 500)) + ',';
    let j = seen.get(key);
    if (j === undefined) { seen.set(key, (j = seen.size)); for (let k = 0; k < 9; k++) data.push(v[i * 9 + k]); }
    idx[i] = j;
  }
  return { data: new Float32Array(data), idx };
}
/** Rút còn khoảng `target` tam giác, cân cả pháp tuyến và màu để ranh giới màu không loang. */
function simplify({ data, idx }, target) {
  if (idx.length / 3 <= target) return idx;
  const pos = new Float32Array((data.length / 9) * 3), attr = new Float32Array((data.length / 9) * 6);
  for (let i = 0; i < data.length / 9; i++) { pos.set(data.subarray(i * 9, i * 9 + 3), i * 3); attr.set(data.subarray(i * 9 + 3, i * 9 + 9), i * 6); }
  const run = (flags) => MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 6, [0.5, 0.5, 0.5, 1, 1, 1], null, target * 3, 1, flags)[0];
  const out = run(['Prune']);
  const kept = out.length >= target * 1.5 ? out : run([]); // model toàn mảnh rời (xác tàu) bị Prune xoá gần hết
  return kept.length <= target * 4.5 ? kept : run(['Permissive']); // quá nhiều đường nối thì cho gộp qua nếp
}
/** Bỏ đỉnh không còn dùng, tách ra 3 mảng. */
function compact({ data }, idx) {
  const map = new Map(), P = [], N = [], C = [], out = new Uint32Array(idx.length);
  idx.forEach((v, i) => {
    let j = map.get(v);
    if (j === undefined) {
      map.set(v, (j = map.size));
      const o = v * 9, l = Math.hypot(data[o + 3], data[o + 4], data[o + 5]) || 1;
      P.push(data[o], data[o + 1], data[o + 2]); N.push(data[o + 3] / l, data[o + 4] / l, data[o + 5] / l); C.push(data[o + 6], data[o + 7], data[o + 8]);
    }
    out[i] = j;
  });
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C), idx: out };
}
const bounds = (P, stride = 3) => {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i += stride) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
  return { mn, mx };
};
/** Chia mịn làm khối co lại: kéo về đúng hộp bao cũ (tâm đáy ở gốc, đáy chạm đất). */
function fit(data, want) {
  const have = bounds(data, 9);
  const s = [0, 1, 2].map((k) => (have.mx[k] - have.mn[k] > 1e-6 ? (want.mx[k] - want.mn[k]) / (have.mx[k] - have.mn[k]) : 1));
  for (let i = 0; i < data.length; i += 9) for (let k = 0; k < 3; k++) {
    data[i + k] = (data[i + k] - have.mn[k]) * s[k] + want.mn[k];
    data[i + 3 + k] /= s[k]; // pháp tuyến đi theo nghịch đảo phép co giãn, compact() chuẩn hoá lại
  }
}
/** Pháp tuyến phẳng cho kiểu `sac`: cạnh pha lê, băng phải gắt. */
function flat(P, C) {
  const v = new Float32Array(P.length * 3);
  for (let i = 0; i < P.length; i += 9) {
    const a = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]], b = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]];
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1;
    for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) { const o = i * 3 + c * 9 + k; v[o] = P[i + c * 3 + k]; v[o + 3] = n[k] / l; v[o + 6] = C[i + c * 3 + k]; }
  }
  return v;
}

const quiet = (d) => d.setLogger(new Logger(Logger.Verbosity.WARN));
async function props() {
  const doc = quiet(new Document()), buf = doc.createBuffer(), scene = doc.createScene('props');
  const mat = doc.createMaterial('solid').setRoughnessFactor(0.85).setMetallicFactor(0);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soften-')), jobs = {}, models = [];
  for (const [name, [, size, axis, desat = 0]] of Object.entries(PROPS)) {
    const file = `${RAW}/${name}.glb`;
    if (!fs.existsSync(file)) { console.warn('thiếu', name); continue; }
    const d = await io.read(file), P = [], C = [];
    for (const node of d.getRoot().listNodes()) for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const m = node.getWorldMatrix(), pos = p.getAttribute('POSITION'), col = await bakeColor(p), idx = p.getIndices();
      const det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
      const count = idx ? idx.getCount() : pos.getCount();
      for (let i = 0; i < count; i += 3) for (const k of det < 0 ? [0, 2, 1] : [0, 1, 2]) {
        const v = idx ? idx.getScalar(i + k) : i + k;
        P.push(...mulP(m, pos.getElement(v, []))); const l = (0.3 * col[v * 3] + 0.59 * col[v * 3 + 1] + 0.11 * col[v * 3 + 2]) * 1.5; for (let q = 0; q < 3; q++) C.push(col[v * 3 + q] * (1 - desat) + l * desat);
      }
    }
    const { mn, mx } = bounds(P);
    const s = size / (axis === 'h' ? mx[1] - mn[1] : Math.max(mx[0] - mn[0], mx[2] - mn[2]));
    const o = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
    for (let i = 0; i < P.length; i++) P[i] = (P[i] - o[i % 3]) * s;
    const t0 = P.length / 9, job = { kieu: 'bo', tris: Math.min(8000, t0 * 2), ...SOFT[name] };
    models.push({ name, P, C, job, box: bounds(P) });
    if (job.kieu === 'sac') continue;
    jobs[name] = job;
    const soup = new Float32Array(P.length * 2);
    for (let i = 0; i < P.length / 3; i++) for (let k = 0; k < 3; k++) { soup[i * 6 + k] = P[i * 3 + k]; soup[i * 6 + 3 + k] = C[i * 3 + k]; }
    fs.writeFileSync(`${tmp}/${name}.in`, soup);
  }
  fs.writeFileSync(`${tmp}/job.json`, JSON.stringify(jobs));
  blender('./soften.py', tmp);
  blender('./run-heroes.py', tmp);
  // model tự dựng đã bo và làm mượt sẵn trong Blender: không làm mềm, không co giãn lại
  for (const name of JSON.parse(fs.readFileSync(`${tmp}/heroes.json`, 'utf8'))) {
    if (PROPS[name] || models.some((m) => m.name === name)) throw new Error(`heroes trùng tên prop: ${name}`);
    models.push({ name, job: { kieu: 'san' } });
  }

  const catalog = {};
  const A = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const add = (name, m) => {
    const prim = doc.createPrimitive().setMaterial(mat).setIndices(A('SCALAR', m.idx)).setAttribute('POSITION', A('VEC3', m.P)).setAttribute('NORMAL', A('VEC3', m.N)).setAttribute('COLOR_0', A('VEC3', m.C));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  };
  for (const { name, P, C, job, box } of models) {
    let v;
    if (job.kieu === 'sac') v = flat(P, C);
    else { const raw = fs.readFileSync(`${tmp}/${name}.out`); v = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)); }
    const paint = RECOLOR[name];
    if (paint) for (let i = 0; i < v.length; i += 9) v.set(paint([v[i + 6], v[i + 7], v[i + 8]]), i + 6);
    const full = index(v);
    // chỉ rút khối hữu cơ: rút khối đã bo thì mất chính mép bo
    const idx = job.kieu === 'mem' || (job.kieu === 'cong' && !job.mong) ? simplify(full, job.tris) : full.idx;
    const near = compact(full, idx);
    const packed = new Float32Array((near.P.length / 3) * 9);
    for (let i = 0; i < near.P.length / 3; i++) packed.set([...near.P.subarray(i * 3, i * 3 + 3), ...near.N.subarray(i * 3, i * 3 + 3), ...near.C.subarray(i * 3, i * 3 + 3)], i * 9);
    if (job.kieu !== 'sac' && job.kieu !== 'san') fit(packed, box);
    const mesh = { data: packed, idx: near.idx }, tris = near.idx.length / 3;
    if (!FAR_ONLY.has(name)) add(name, compact(mesh, mesh.idx));
    else if (tris <= 1500) throw new Error(`FAR_ONLY mà không có bản ~far: ${name}`);
    const b = box ?? bounds(mesh.data, 9);
    catalog[name] = { size: [0, 1, 2].map((k) => +(b.mx[k] - b.mn[k]).toFixed(2)), tris };
    if (tris > 1500) {
      const far = compact(mesh, simplify(mesh, Math.round(tris * 0.35)));
      add(`${name}~far`, far); catalog[name].far = far.idx.length / 3;
    }
    for (const [i, level] of ['mid', 'low'].entries()) {
      if (!LOD[name]) break;
      const c = coarser(mesh, LOD[name][i]), m = compact(c, c.idx);
      add(`${name}~${level}`, m); catalog[name][level] = m.idx.length / 3;
    }
  }
  fs.rmSync(tmp, { recursive: true });
  await doc.transform(weld(), dedup(), prune({  keepAttributes: true }));
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
  await io.write(`${glbDir}/props.glb`, doc);
  fs.writeFileSync(OUT ? `${OUT}/polypizza.json` : 'polypizza.json', JSON.stringify(catalog));
}

/** Pháp tuyến mượt theo góc cho model có xương: hàn theo vị trí, mặt lệch quá 60 độ thì giữ cạnh (cá thân tròn ít mặt: 80 độ cho khỏi gãy mảng). Không đụng xương, trọng số. */
const ROUND_FISH = new Set(['butterfly', 'tang', 'yellowtang', 'parrotfish', 'blobfish', 'snapper']);
function smooth(d, mesh, cos) {
  const prims = mesh.listPrimitives(), tris = [], at = new Map();
  let size = 0;
  for (const p of prims) for (const v of p.getAttribute('POSITION').getMax([])) size = Math.max(size, Math.abs(v));
  const key = (v) => v.map((x) => Math.round((x / size) * 1e4)).join(',');
  for (const p of prims) {
    const pos = p.getAttribute('POSITION');
    for (let i = 0; i < pos.getCount(); i += 3) {
      const v = [0, 1, 2].map((k) => pos.getElement(i + k, [])), a = v[1].map((x, k) => x - v[0][k]), b = v[2].map((x, k) => x - v[0][k]);
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1;
      const t = { p, i, n, unit: n.map((x) => x / l), keys: v.map(key) };
      tris.push(t);
      for (const k of new Set(t.keys)) { if (!at.has(k)) at.set(k, []); at.get(k).push(t); }
    }
  }
  const normals = new Map(prims.map((p) => [p, new Float32Array(p.getAttribute('POSITION').getCount() * 3)]));
  for (const t of tris) t.keys.forEach((k, c) => {
    const n = [0, 0, 0];
    for (const o of at.get(k)) if (t.unit[0] * o.unit[0] + t.unit[1] * o.unit[1] + t.unit[2] * o.unit[2] > cos) for (let q = 0; q < 3; q++) n[q] += o.n[q];
    const l = Math.hypot(...n) || 1;
    normals.get(t.p).set(n[0] || n[1] || n[2] ? n.map((x) => x / l) : t.unit, (t.i + c) * 3);
  });
  for (const p of prims) p.setAttribute('NORMAL', d.createAccessor().setType('VEC3').setArray(normals.get(p)).setBuffer(d.getRoot().listBuffers()[0]));
}

/** Mực gốc có một dấu X đen làm mắt: bỏ đi, gắn hai mắt tròn có đốm sáng ở hai bên. Model tĩnh, không xương. */
function squidEyes(d, p, color) {
  const pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), P = [], N = [], C = [], keep = [], cross = [];
  for (let i = 0; i < pos.getCount(); i++) { P.push(...pos.getElement(i, [])); N.push(...nor.getElement(i, [])); C.push(...color.subarray(i * 3, i * 3 + 3)); }
  const dark = (v) => lum(C.slice(v * 3, v * 3 + 3)) < 0.03, idx = p.getIndices();
  for (let i = 0; i < idx.getCount(); i += 3) { const t = [0, 1, 2].map((k) => idx.getScalar(i + k)); (t.every(dark) ? cross : keep).push(...t); }
  if (!cross.length) throw new Error('không thấy mắt mực');
  const { mn, mx } = bounds(cross.flatMap((v) => P.slice(v * 3, v * 3 + 3)));
  const cx = (mn[0] + mx[0]) / 2, cy = (mn[1] + mx[1]) / 2, z = (mn[2] + mx[2]) / 2, r = (mx[0] - mn[0]) * 0.46;
  // chỏm cầu dẹt: các vòng [bán kính, độ nổi] từ chân (lún vào thân) tới đỉnh; s = bên nào
  const dome = (s, x, y, base, rad, rings, seg, rgb) => {
    const first = P.length / 3;
    for (const [k, h] of [...rings, [0, rings.at(-1)[1] * 1.12]]) for (let a = 0; a < (k ? seg : 1); a++) {
      const t = (a / seg) * 2 * Math.PI;
      P.push(x + rad * k * Math.cos(t), y + rad * k * Math.sin(t), s * (base + rad * h)); N.push(0, 0, s); C.push(...rgb);
    }
    const tri = (a, b, c) => keep.push(...(s > 0 ? [a, b, c] : [a, c, b]));
    rings.forEach((_, j) => { for (let a = 0; a < seg; a++) {
      const o = first + j * seg, u = o + a, v = o + ((a + 1) % seg);
      if (j === rings.length - 1) tri(u, v, o + seg);
      else { tri(u, v, v + seg); tri(u, v + seg, u + seg); }
    } });
  };
  for (const s of [1, -1]) {
    dome(s, cx, cy, z, r, [[1, -0.25], [0.87, 0.22], [0.5, 0.4]], 10, [0.012, 0.012, 0.012]);
    dome(s, cx - s * r * 0.3, cy - r * 0.36, z + r * 0.43, r * 0.24, [[1, -0.2]], 6, [0.85, 0.9, 0.95]); // đốm sáng phía trên
  }
  const A = (type, arr) => d.createAccessor().setType(type).setArray(arr).setBuffer(d.getRoot().listBuffers()[0]);
  p.setAttribute('POSITION', A('VEC3', new Float32Array(P))).setAttribute('NORMAL', A('VEC3', new Float32Array(N))).setAttribute('COLOR_0', A('VEC3', new Float32Array(C))).setIndices(A('SCALAR', new Uint32Array(keep)));
}

async function actors() {
  const doc = quiet(new Document()); doc.createBuffer();
  const keep = /^(Swimming_Fast|Swimming_Normal|Swimming_Impulse|Out_Of_Water|Idle|Idle_Eating|Idle_Neutral|Walk|Wave|Jump|Interact|Yes)$/;
  for (const name of Object.keys(ACTORS)) {
    const file = `${RAW}/${name}.glb`;
    if (!fs.existsSync(file)) { console.warn('thiếu', name); continue; }
    const d = quiet(await io.read(file)), root = d.getRoot();
    const mat = d.createMaterial('solid').setRoughnessFactor(0.7).setMetallicFactor(0);
    for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
      const c = await bakeColor(p), paint = ACTOR_COLOR[name];
      if (paint) for (let i = 0; i < c.length; i += 3) c.set(paint([c[i], c[i + 1], c[i + 2]]), i);
      p.setAttribute('COLOR_0', d.createAccessor().setType('VEC3').setArray(c).setBuffer(root.listBuffers()[0])).setMaterial(mat);
      for (const s of p.listSemantics()) if (/^(TEXCOORD|TANGENT|COLOR_[1-9])/.test(s)) p.setAttribute(s, null);
      if (name === 'squid') squidEyes(d, p, c);
    }
    for (const a of root.listAnimations()) { const n = a.getName().split('|').pop().replace(/^Swim(\.\d+)?$/, 'Swimming_Normal').replace(/^Swim_Fast$/, 'Swimming_Fast'); if (keep.test(n)) a.setName(`${name}|${n}`); else a.dispose(); }
    const sc = root.listScenes()[0], g = d.createNode(name);
    for (const c of sc.listChildren()) { sc.removeChild(c); g.addChild(c); }
    sc.addChild(g);
    await d.transform(unweld());
    for (const mesh of root.listMeshes()) smooth(d, mesh, ROUND_FISH.has(name) ? 0.17 : 0.5);
    await d.transform(weld(), prune({  keepAttributes: true }), resample());
    mergeDocuments(doc, d);
  }
  const root = doc.getRoot(), [first, ...rest] = root.listScenes();
  for (const s of rest) { for (const c of s.listChildren()) first.addChild(c); s.dispose(); }
  root.setDefaultScene(first);
  await doc.transform(unpartition(), dedup(), prune({  keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${glbDir}/actors.glb`, doc);
}
await Promise.all([props(), actors()]);
for (const f of ['props.glb', 'actors.glb']) console.log(f, (fs.statSync(`${glbDir}/${f}`).size / 1024).toFixed(0), 'KB');
