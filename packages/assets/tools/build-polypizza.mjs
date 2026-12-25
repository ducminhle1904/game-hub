// Gộp model thô thành: public/models/polypizza/props.glb (mỗi prop = 1 node, 1 primitive, màu nằm ở đỉnh, gốc ở tâm đáy, đơn vị mét)
// và public/models/polypizza/actors.glb (giữ xương + animation, màu cũng ở đỉnh). Nén meshopt.
import fs from 'node:fs';
import sharp from 'sharp';
import { NodeIO, Document, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, weld, meshopt, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { PROPS, ACTORS } from './polypizza-list.mjs';

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
fs.mkdirSync('public/models/polypizza', { recursive: true });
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

const quiet = (d) => d.setLogger(new Logger(Logger.Verbosity.WARN));
async function props() {
  const doc = quiet(new Document()), buf = doc.createBuffer(), scene = doc.createScene('props');
  const mat = doc.createMaterial('solid').setRoughnessFactor(0.85).setMetallicFactor(0);
  const catalog = {};
  for (const [name, [, size, axis, desat = 0]] of Object.entries(PROPS)) {
    const file = `.assets-raw/${name}.glb`;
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
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], P[i]); mx[i % 3] = Math.max(mx[i % 3], P[i]); }
    const s = size / (axis === 'h' ? mx[1] - mn[1] : Math.max(mx[0] - mn[0], mx[2] - mn[2]));
    const o = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
    for (let i = 0; i < P.length; i++) P[i] = (P[i] - o[i % 3]) * s;
    // pháp tuyến phẳng theo mặt: đúng chất low poly và đồng nhất giữa các nguồn
    const N = new Float32Array(P.length);
    for (let i = 0; i < P.length; i += 9) {
      const a = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]], b = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]];
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1;
      for (let k = 0; k < 9; k++) N[i + k] = n[k % 3] / l;
    }
    const A = (arr) => doc.createAccessor().setType('VEC3').setArray(arr).setBuffer(buf);
    const prim = doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', A(new Float32Array(P))).setAttribute('NORMAL', A(N)).setAttribute('COLOR_0', A(new Float32Array(C)));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
    catalog[name] = { size: [0, 1, 2].map((k) => +((mx[k] - mn[k]) * s).toFixed(2)), tris: P.length / 9 };
  }
  await doc.transform(weld(), dedup(), prune({  keepAttributes: true }));
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
  await io.write('public/models/polypizza/props.glb', doc);
  fs.writeFileSync('polypizza.json', JSON.stringify(catalog));
}

async function actors() {
  const doc = quiet(new Document()); doc.createBuffer();
  const keep = /^(Swimming_Fast|Swimming_Normal|Swimming_Impulse|Out_Of_Water|Idle|Idle_Eating|Idle_Neutral|Walk|Wave|Jump|Interact|Yes)$/;
  for (const name of Object.keys(ACTORS)) {
    const file = `.assets-raw/${name}.glb`;
    if (!fs.existsSync(file)) { console.warn('thiếu', name); continue; }
    const d = quiet(await io.read(file)), root = d.getRoot();
    const mat = d.createMaterial('solid').setRoughnessFactor(0.7).setMetallicFactor(0);
    for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
      const c = await bakeColor(p);
      p.setAttribute('COLOR_0', d.createAccessor().setType('VEC3').setArray(c).setBuffer(root.listBuffers()[0])).setMaterial(mat);
      for (const s of p.listSemantics()) if (/^(TEXCOORD|TANGENT|COLOR_[1-9])/.test(s)) p.setAttribute(s, null);
    }
    for (const a of root.listAnimations()) { const n = a.getName().split('|').pop().replace(/^Swim(\.\d+)?$/, 'Swimming_Normal').replace(/^Swim_Fast$/, 'Swimming_Fast'); if (keep.test(n)) a.setName(`${name}|${n}`); else a.dispose(); }
    const sc = root.listScenes()[0], g = d.createNode(name);
    for (const c of sc.listChildren()) { sc.removeChild(c); g.addChild(c); }
    sc.addChild(g);
    await d.transform(prune({  keepAttributes: true }), resample());
    mergeDocuments(doc, d);
  }
  const root = doc.getRoot(), [first, ...rest] = root.listScenes();
  for (const s of rest) { for (const c of s.listChildren()) first.addChild(c); s.dispose(); }
  root.setDefaultScene(first);
  await doc.transform(unpartition(), dedup(), prune({  keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write('public/models/polypizza/actors.glb', doc);
}
await Promise.all([props(), actors()]);
for (const f of fs.readdirSync('public/models/polypizza')) console.log(f, (fs.statSync(`public/models/polypizza/${f}`).size / 1024).toFixed(0), 'KB');
