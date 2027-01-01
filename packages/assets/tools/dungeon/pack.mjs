// Dùng chung cho các GLB màu đỉnh của Hầm Ngục: đọc pack KayKit, chạy file dựng Blender, ghi một GLB.
// Blender chạy qua uv, hoặc đặt BPY_PYTHON. OUT_DIR=<thư mục>: ghi vào đó thay vì public/models/dungeon.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { NodeIO, Document, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { sampler, mulPoint, mulDir } from './bake.mjs';

export const root = path.resolve(import.meta.dirname, '../..');
export const RAW = path.join(os.homedir(), 'git/game-assets-raw/kaykit');
export const out = process.env.OUT_DIR ?? path.join(root, 'public/models/dungeon');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === '.git' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

/** Đọc các node có lưới thành một khối {pos, nrm, col, idx}, toạ độ thế giới. */
export async function bake(nodes) {
  const g = { pos: [], nrm: [], col: [], idx: [] };
  for (const node of nodes) {
    const m = node.getWorldMatrix();
    for (const p of node.getMesh().listPrimitives()) {
      const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), C = p.getAttribute('COLOR_0');
      const tex = C ? null : await sampler(p.getMaterial()), base = g.pos.length / 3;
      for (let i = 0; i < P.getCount(); i++) {
        g.pos.push(...mulPoint(m, P.getElement(i, [])));
        g.nrm.push(...mulDir(m, N.getElement(i, [])));
        g.col.push(...(C ? C.getElement(i, []).slice(0, 3) : tex(...(U ? U.getElement(i, []) : [0, 0]))));
      }
      const I = p.getIndices(), n = I ? I.getCount() : P.getCount();
      for (let i = 0; i < n; i++) g.idx.push(base + (I ? I.getScalar(i) : i));
    }
  }
  return g;
}

/** Phóng rồi dời gốc về tâm đáy. */
export function ground(g, k) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  g.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const at = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  g.pos = g.pos.map((v, i) => (v - at[i % 3]) * k);
  return g;
}

/** Gộp góc trùng của đầu ra Blender (9 float mỗi góc) thành đỉnh có chỉ số. */
export function index(v) {
  const g = { pos: [], nrm: [], col: [], idx: [] }, seen = new Map();
  for (let o = 0; o < v.length; o += 9) {
    const c = v.subarray(o, o + 9), key = Array.from(c, (x, i) => Math.round(x * (i < 3 ? 1e4 : i < 6 ? 50 : 500))).join();
    let i = seen.get(key);
    if (i === undefined) { seen.set(key, (i = seen.size)); g.pos.push(c[0], c[1], c[2]); g.nrm.push(c[3], c[4], c[5]); g.col.push(c[6], c[7], c[8]); }
    g.idx.push(i);
  }
  return g;
}

/** Chạy một script trong tools/ bằng đúng bản bpy đã ghim. */
export function blender(script, ...rest) {
  const pins = [...fs.readFileSync(path.join(root, 'tools/build-polypizza.mjs'), 'utf8').matchAll(/'((?:bpy|numpy)==[0-9.]+)'/g)].map((m) => m[1]);
  const args = [path.join(root, 'tools', script), ...rest];
  const uv = ['run', '--no-project', '--python', '3.11', ...pins.flatMap((p) => ['--with', p]), '--extra-index-url', 'https://download.blender.org/pypi/', '--index-strategy', 'unsafe-best-match', 'python', ...args];
  execFileSync(process.env.BPY_PYTHON ?? 'uv', process.env.BPY_PYTHON ? args : uv, { stdio: ['ignore', 'ignore', 'inherit'] });
}

/** Chạy dungeon/<thư mục>/*.py, trả [tên, khối] theo thứ tự build() trả về (gốc giữ nguyên như file dựng). */
export function built(dir) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dungeon-'));
  blender('run-heroes.py', tmp, path.join(root, 'tools/dungeon', dir));
  const list = JSON.parse(fs.readFileSync(path.join(tmp, 'heroes.json'), 'utf8')).map((name) => {
    const b = fs.readFileSync(path.join(tmp, `${name}.out`));
    return [name, index(new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4))];
  });
  fs.rmSync(tmp, { recursive: true });
  return list;
}

/** Đọc các model trong pack: packs = { pack: [thư mục, 'tên tên ...'] } → [`pack_tên`, khối đã đặt gốc ở tâm đáy]. */
export async function picked(packs, scale = {}, src = RAW) {
  const all = walk(src).sort(), list = [];
  for (const [pack, [dir, names]] of Object.entries(packs)) for (const n of names.split(' ')) {
    const f = all.find((p) => p.includes(dir) && new RegExp(`/${n}(\\.gltf)?\\.(gltf|glb)$`).test(p));
    if (!f) throw new Error(`Không thấy ${n} trong ${dir}`);
    const doc = await io.read(f), name = `${pack}_${n}`;
    list.push([name, ground(await bake(doc.getRoot().listNodes().filter((x) => x.getMesh())), scale[name] ?? 1)]);
  }
  return list;
}

/** Ghi [tên, khối] thành một GLB: mỗi model một node, màu ở đỉnh, một vật liệu `solid`. tight: cách nén đè lên mặc định. */
export async function save(models, file, scene0, tight = {}) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buf = doc.createBuffer(), scene = doc.createScene(scene0);
  const mat = doc.createMaterial('solid').setRoughnessFactor(0.7).setMetallicFactor(0);
  const acc = (type, arr, normalized = false) => doc.createAccessor().setType(type).setArray(arr).setNormalized(normalized).setBuffer(buf);
  let total = 0;
  for (const [name, g] of models) {
    const count = g.pos.length / 3;
    const prim = doc.createPrimitive().setMaterial(mat)
      .setIndices(acc('SCALAR', count > 65535 ? new Uint32Array(g.idx) : new Uint16Array(g.idx)))
      .setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos)))
      .setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nrm)))
      .setAttribute('COLOR_0', acc('VEC3', new Uint16Array(g.col.map((c) => Math.round(Math.min(1, c) * 65535))), true));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
    console.log(name.padEnd(26), g.idx.length / 3);
    total += g.idx.length / 3;
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, ...tight }));
  fs.mkdirSync(out, { recursive: true });
  await io.write(path.join(out, file), doc);
  console.log(file, models.length, 'node', total, 'tam giác', (fs.statSync(path.join(out, file)).size / 1024).toFixed(0), 'KB');
}
