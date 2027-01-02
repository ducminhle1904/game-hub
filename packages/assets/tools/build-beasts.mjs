// Thú bốn chân của Hầm Ngục: public/models/dungeon/tiger.glb, boar.glb và fox.glb (bốn lưới chung một bộ xương, tên lưới ở đầu fox.py). Mỗi con một lưới có xương, màu ở đỉnh, alpha = tự sáng, clip nằm ngay trong file.
// Hình dựng ở dungeon/beasts/<tên>.py, xương ở <tên>.json, clip ở clips-<tên>.mjs (bảng tên clip ở đầu từng file đó).
// Dùng: node tools/build-beasts.mjs. RAW_DIR: chỗ chứa model tải về; OUT_DIR: ghi chỗ khác; BPY_PYTHON: xem dungeon/pack.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Document, Logger } from '@gltf-transform/core';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { blender, io, out } from './dungeon/pack.mjs';
import { credit } from './dungeon/credits.mjs';
import { Source, sample, skeleton } from './dungeon/beasts/rig.mjs';
import tigerClips from './dungeon/beasts/clips-tiger.mjs';
import boarClips from './dungeon/beasts/clips-boar.mjs';
import foxClips from './dungeon/beasts/clips-fox.mjs';

const RAW = process.env.RAW_DIR ?? path.join(os.homedir(), 'git/game-assets-raw/beasts');
/** model mượn xương và clip: tên file → [mã poly.pizza, tên, tác giả] */
const MODELS = { wolf: ['P1gU3Qkr9r', 'Wolf', 'Quaternius'] };

const get = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };
fs.mkdirSync(RAW, { recursive: true });
for (const [name, [id]] of Object.entries(MODELS)) {
  const file = path.join(RAW, `${name}.glb`);
  if (fs.existsSync(file)) continue;
  const html = await (await get(`https://poly.pizza/m/${id}`)).text();
  if (!html.includes('CC0 1.0')) throw new Error(`${name}: không phải CC0`);
  fs.writeFileSync(file, Buffer.from(await (await get(html.match(/https:\/\/static\.poly\.pizza\/[\w%-]+\.glb/)[0])).arrayBuffer()));
}

/** Góc rời (18 số mỗi góc) → đỉnh có chỉ số. */
function weld(v) {
  const g = { pos: [], nrm: [], col: [], joints: [], weights: [], idx: [] }, seen = new Map();
  for (let o = 0; o < v.length; o += 18) {
    const c = Array.from(v.subarray(o, o + 18)), key = c.map((x, i) => Math.round(x * (i < 3 ? 1e4 : i < 6 ? 50 : i < 10 ? 500 : 100))).join();
    let i = seen.get(key);
    if (i === undefined) { seen.set(key, (i = seen.size)); g.pos.push(...c.slice(0, 3)); g.nrm.push(...c.slice(3, 6)); g.col.push(...c.slice(6, 10)); g.joints.push(...c.slice(10, 14)); g.weights.push(...c.slice(14, 18)); }
    g.idx.push(i);
  }
  return g;
}

async function beast(name, clips) {
  const bones = skeleton(name), names = [...bones.keys()];
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buf = doc.createBuffer(), scene = doc.createScene(name);
  const acc = (type, arr, normalized = false) => doc.createAccessor().setType(type).setArray(arr).setNormalized(normalized).setBuffer(buf);
  const nodes = new Map(names.map((b) => [b, doc.createNode(b)])), root = doc.createNode('root');
  for (const [b, { parent, at }] of bones) {
    const from = parent ? bones.get(parent).at : { x: 0, y: 0, z: 0 };
    nodes.get(b).setTranslation([at.x - from.x, at.y - from.y, at.z - from.z]);
    (parent ? nodes.get(parent) : root).addChild(nodes.get(b));
  }
  const ibm = names.flatMap((b) => { const { x, y, z } = bones.get(b).at; return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1]; });
  const skin = doc.createSkin(name).setInverseBindMatrices(acc('MAT4', new Float32Array(ibm))).setSkeleton(root);
  for (const b of names) skin.addJoint(nodes.get(b));
  const mat = doc.createMaterial('actor').setRoughnessFactor(0.62).setMetallicFactor(0), parts = [...skins.get(name)].map(([part, v]) => [part === name ? 'body' : part, weld(v)]);
  for (const [part, g] of parts) scene.addChild(root.addChild(doc.createNode(part).setSkin(skin).setMesh(doc.createMesh(part).addPrimitive(doc.createPrimitive().setMaterial(mat)
    .setIndices(acc('SCALAR', new Uint16Array(g.idx))).setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nrm)))
    .setAttribute('COLOR_0', acc('VEC4', new Uint16Array(g.col.map((c) => Math.round(Math.min(1, c) * 65535))), true))
    .setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(g.joints))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(g.weights)))))));
  // mọi kênh của một clip chung một dãy giờ, xương đứng yên ở dáng nghỉ thì bỏ kênh: phần khai báo JSON từng nặng hơn cả số liệu
  const still = acc('SCALAR', new Float32Array([0])), flat = (arr, n) => arr.every((v, i) => Math.abs(v - arr[i % n]) < 5e-4);
  for (const c of clips) {
    const s = sample(bones, c, c.fps ?? (c.loop ? 20 : 30)), anim = doc.createAnimation(s.name), times = acc('SCALAR', s.times);
    const track = (node, where, arr) => {
      const n = where === 'rotation' ? 4 : 3, held = flat(arr, n), input = held ? still : times;
      if (held) { arr = arr.slice(0, n); if (n === 4 && Math.abs(arr[3]) > 1 - 1e-7) return; }
      const sm = doc.createAnimationSampler().setInput(input).setOutput(acc(where === 'rotation' ? 'VEC4' : 'VEC3', new Float32Array(arr))).setInterpolation('LINEAR'); anim.addSampler(sm).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(where).setSampler(sm));
    };
    track(nodes.get(names[0]), 'translation', s.pos);
    for (const [b, arr] of s.rot) track(nodes.get(b), 'rotation', arr);
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }));
  const file = path.join(out, `${name}.glb`);
  fs.mkdirSync(out, { recursive: true });
  await io.write(file, doc);
  console.log(`${name}.glb`, parts.map(([part, g]) => `${part} ${g.idx.length / 3}`).join(', '), 'tam giác', names.length, 'xương', clips.length, 'clip:', clips.map((c) => c.name).join(' '), (fs.statSync(file).size / 1024).toFixed(0), 'KB');
}

const want = ['tiger', 'boar', 'fox'], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'beasts-'));
blender('run-beasts.py', tmp, ...want);
const skins = new Map(want.map((n) => [n, new Map(fs.readdirSync(tmp).filter((f) => f.startsWith(`${n}.`)).sort().map((f) => { const b = fs.readFileSync(path.join(tmp, f)); return [f.split('.')[1], new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)]; }))]));
fs.rmSync(tmp, { recursive: true });
const wolf = new Source(await io.read(path.join(RAW, 'wolf.glb')));
await beast('tiger', tigerClips(wolf));
await beast('boar', boarClips());
await beast('fox', foxClips(wolf));

const [[wolfId, wolfName, wolfBy]] = Object.values(MODELS);
credit('tiger.glb', `lưới và xương tự dựng ở \`beasts/*.py\`, \`*.json\`; clip đi, chạy, rình chuyển từ [${wolfName}, ${wolfBy}](https://poly.pizza/m/${wolfId}), clip khác tự làm, CC0 1.0`);
credit('boar.glb', 'tự dựng bằng Blender ở `beasts/*.py`, clip ở `beasts/clips-boar.mjs`, CC0 1.0');
credit('fox.glb', `lưới và xương tự dựng ở \`beasts/fox.py\`, \`fox.json\`; clip đi, chạy, rình chuyển từ [${wolfName}, ${wolfBy}](https://poly.pizza/m/${wolfId}), clip khác tự làm, CC0 1.0`);
