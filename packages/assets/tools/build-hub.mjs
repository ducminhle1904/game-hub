// Rút đúng model sảnh game cần từ polypizza/kaykit thành public/models/hub/hub.glb.
// Mỗi model = 1 node, 1 primitive, màu nằm ở đỉnh (kể cả bảng màu của KayKit) nên cả cảnh chỉ cần một vật liệu.
import fs from 'node:fs';
import sharp from 'sharp';
import { NodeIO, Document, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const PICK = {
  'polypizza/props': 'palm1 palm2 palm3 rock1 rock3 rock5 dockLong boat sailboat stall1 hut1 bush2 grass3 barrel1 crate1 bucketFish postLantern bonfire2 flag log bench',
  'kaykit/med': 'building_home_A_blue building_home_B_red building_well_blue building_market_blue barrel crate_A_big crate_A_small sack resource_lumber wheelbarrow fence_wood_straight',
  'kaykit/hall': 'tree_pine_orange_medium tree_pine_orange_small tree_pine_yellow_medium pumpkin_orange pumpkin_yellow',
};

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const textures = new Map();
async function sampler(mat) {
  const f = mat?.getBaseColorFactor() ?? [0.8, 0.8, 0.8, 1], t = mat?.getBaseColorTexture();
  if (!t) return () => f;
  if (!textures.has(t)) textures.set(t, await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
  const { data, info } = textures.get(t);
  return (u, v) => {
    const x = Math.min(info.width - 1, Math.floor((((u % 1) + 1) % 1) * info.width)), y = Math.min(info.height - 1, Math.floor((((v % 1) + 1) % 1) * info.height));
    return [0, 1, 2].map((k) => toLin(data[(y * info.width + x) * 4 + k] / 255) * f[k]);
  };
}

const out = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buf = out.createBuffer(), scene = out.createScene('hub');
const solid = out.createMaterial('solid').setRoughnessFactor(0.85).setMetallicFactor(0);
for (const [file, names] of Object.entries(PICK)) {
  const src = await io.read(`public/models/${file}.glb`), roots = src.getRoot().listScenes()[0].listChildren();
  for (const name of names.split(' ')) {
    const root = roots.find((n) => n.getName() === name);
    if (!root) throw new Error(`thiếu ${file}/${name}`);
    const nodes = [], P = [], C = [];
    root.traverse((n) => nodes.push(n));
    for (const node of nodes) for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const m = node.getWorldMatrix(), pos = p.getAttribute('POSITION'), uv = p.getAttribute('TEXCOORD_0'), c0 = p.getAttribute('COLOR_0'), idx = p.getIndices();
      const s = await sampler(p.getMaterial()), flip = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]) < 0;
      for (let i = 0, n = idx ? idx.getCount() : pos.getCount(); i < n; i += 3) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
        const v = idx ? idx.getScalar(i + k) : i + k, [x, y, z] = pos.getElement(v, []);
        P.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
        const t = uv ? uv.getElement(v, []) : [0, 0], c = c0 ? c0.getElement(v, []) : [1, 1, 1], col = s(t[0], t[1]);
        for (let q = 0; q < 3; q++) C.push(Math.min(1, col[q] * c[q]));
      }
    }
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], P[i]); mx[i % 3] = Math.max(mx[i % 3], P[i]); }
    const o = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
    for (let i = 0; i < P.length; i++) P[i] -= o[i % 3];
    // không lưu pháp tuyến: cảnh dựng bằng flatShading nên đỉnh chung được hàn, file nhỏ đi nhiều
    const A = (arr) => out.createAccessor().setType('VEC3').setArray(arr).setBuffer(buf);
    const prim = out.createPrimitive().setMaterial(solid).setAttribute('POSITION', A(new Float32Array(P))).setAttribute('COLOR_0', A(new Float32Array(C)));
    scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(prim)));
    console.log(name.padEnd(26), (P.length / 9) | 0, 'tam giác', [0, 1, 2].map((k) => +(mx[k] - mn[k]).toFixed(2)).join(' x '));
  }
}
await out.transform(weld(), dedup(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
fs.mkdirSync('public/models/hub', { recursive: true });
await io.write('public/models/hub/hub.glb', out);
console.log('hub.glb', (fs.statSync('public/models/hub/hub.glb').size / 1024).toFixed(0), 'KB');
