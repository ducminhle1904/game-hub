// Nhân vật, quái và clip của Hầm Ngục. Mỗi con gộp thành MỘT lưới có xương, màu nướng vào đỉnh (không texture):
// 28 nhân vật cùng lúc thì mỗi con chỉ tốn 1 draw call (cộng 1 cho bóng).
// Dùng: node tools/build-dungeon.mjs [thư mục chứa các repo KayKit] [--only=hero_]  (chỉ dựng file bắt đầu bằng tiền tố đó)
// OUT_DIR=<thư mục>: ghi vào đó thay vì model đang dùng, để chụp thử bằng ingame.mjs --swap.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { coarser, parts as pieces } from './lod.mjs';
import { sampler, mulPoint, mulDir, mul } from './dungeon/bake.mjs';
import { GLOW } from './dungeon/extras.mjs';
import { greek } from './dungeon/greek.mjs';
import { MATTER, matterOf, polish } from './dungeon/polish.mjs';
import { CIRCE, ODYSSEUS } from './dungeon/chieu.mjs';

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? '';
const src = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? path.join(os.homedir(), 'git/game-assets-raw/kaykit');
const out = process.env.OUT_DIR ?? path.resolve(import.meta.dirname, '../public/models/dungeon');
fs.mkdirSync(out, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const ADV = 'Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures';
const SKE = 'Character-Pack-Skeletons-1.0/addons/kaykit_character_pack_skeletons';
const HALL = 'Halloween-Bits-1.0/addons/kaykit_halloween_bits/Assets/gltf';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === '.git' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const all = walk(src).sort();
const find = (name, pack) => {
  const f = all.find((p) => p.includes(pack) && new RegExp(`/${name}\\.(gltf|glb)$`).test(p));
  if (!f) throw new Error(`Không thấy ${name} trong ${pack}`);
  return f;
};

/** Gom đỉnh đã hàn: mỗi đỉnh pos, nrm, màu, độ sáng, 4 khớp, 4 trọng số. */
function bag() {
  const data = [], glow = [], joints = [], weights = [], idx = [], parts = [], crease = [], seen = new Map();
  return {
    data, glow, joints, weights, idx, parts, crease,
    /** mở mảnh mới: đỉnh của hai mảnh không hàn vào nhau. deg: góc gãy để làm mượt, null = giữ pháp tuyến gốc */
    part(deg) { crease.push(deg); },
    vert(p, n, c, g, j, w) {
      const key = [...p.map((x) => Math.round(x * 1e4)), ...n.map((x) => Math.round(x * 50)), ...c.map((x) => Math.round(x * 500)), g, ...j, ...w.map((x) => Math.round(x * 100)), crease.length].join();
      let i = seen.get(key);
      if (i === undefined) { seen.set(key, (i = glow.length)); data.push(...p, ...n, ...c); glow.push(g); joints.push(...j); weights.push(...w); parts.push(crease.length - 1); }
      return i;
    },
  };
}

/** Thêm mọi tam giác của một node tĩnh. */
async function addNode(g, node, matrix) {
  for (const p of node.getMesh().listPrimitives()) {
    const mat = p.getMaterial(), tex = await sampler(mat), isGlow = mat?.getName() === 'Glow';
    const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), map = [];
    for (let i = 0; i < P.getCount(); i++) {
      const uv = U ? U.getElement(i, []) : [0, 0];
      map.push(g.vert(mulPoint(matrix, P.getElement(i, [])), mulDir(matrix, N ? N.getElement(i, []) : [0, 1, 0]), isGlow ? GLOW : tex(uv[0], uv[1]), isGlow ? MATTER.glow : 0, [0, 0, 0, 0], [0, 0, 0, 0]));
    }
    const I = p.getIndices(), n = I ? I.getCount() : P.getCount();
    for (let i = 0; i < n; i++) g.idx.push(map[I ? I.getScalar(i) : i]);
  }
}

/** Ghi lưới đã gộp vào doc (chỉ giữ đỉnh còn dùng). */
function emit(doc, g, idx, skinned) {
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const remap = new Map(), pos = [], nrm = [], col = [], jo = [], we = [], ind = [];
  for (const v of idx) {
    let i = remap.get(v);
    if (i === undefined) {
      remap.set(v, (i = remap.size));
      pos.push(...g.data.slice(v * 9, v * 9 + 3)); nrm.push(...g.data.slice(v * 9 + 3, v * 9 + 6));
      col.push(...g.data.slice(v * 9 + 6, v * 9 + 9), g.glow[v]);
      jo.push(...g.joints.slice(v * 4, v * 4 + 4)); we.push(...g.weights.slice(v * 4, v * 4 + 4));
    }
    ind.push(i);
  }
  const acc = (type, arr, normalized = false) => doc.createAccessor().setType(type).setArray(arr).setNormalized(normalized).setBuffer(buffer);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc('VEC3', new Float32Array(pos)))
    .setAttribute('NORMAL', acc('VEC3', new Float32Array(nrm)))
    .setAttribute('COLOR_0', acc('VEC4', new Uint16Array(col.map((c) => Math.round(Math.min(1, c) * 65535))), true))
    .setIndices(acc('SCALAR', new Uint16Array(ind)))
    .setMaterial(doc.createMaterial('actor').setRoughnessFactor(0.62).setMetallicFactor(0));
  if (skinned) prim.setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(jo))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(we)));
  return doc.createMesh('body').addPrimitive(prim);
}

async function write(doc, file, level = 'medium') {
  await doc.transform(prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level }));
  await io.write(path.join(out, file), doc);
}

/** mảnh được lệch ít hay nhiều hơn thân: tròng mắt và nét môi phải liền, rồi tới vũ khí, mặt và ngón tay */
const favor = (joint, matter, faces) => (joint === 'head' && (matter >= 0.055 || (matter === MATTER.skin && faces < 200)) ? 0.12 : /^handslot/.test(joint) ? 0.5 : joint === 'head' || /^hand/.test(joint) ? 0.7 : 1);
/** Rút đồ nặn xuống không quá `most` tam giác theo sai số: mọi mảnh được lệch tối đa cùng một khoảng (mét, nhân favor), dò khoảng nhỏ nhất mà lọt trần. Chỗ phẳng mất nhiều, chỗ cong giữ nguyên, tóc không lún dưới da đầu. */
function level(g, most, names) {
  const data = new Float32Array(g.data), n = data.length / 9, pos = new Float32Array(n * 3), attr = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { pos.set(data.subarray(i * 9, i * 9 + 3), i * 3); attr.set(data.subarray(i * 9 + 3, i * 9 + 9), i * 6); }
  const list = pieces({ data, idx: new Uint32Array(g.idx) }).map((p) => [new Uint32Array(p), favor(names[g.joints[p[0] * 4]], g.glow[p[0]], p.length / 3)]);
  // lệch hẳn pháp tuyến hay màu tính như lệch chừng này mét
  const N = 0.006, C = 0.012;
  const at = (e) => list.flatMap(([p, k]) => Array.from(MeshoptSimplifier.simplifyWithAttributes(p, pos, 3, attr, 6, [N, N, N, C, C, C], null, Math.min(p.length, 24), e * k, ['ErrorAbsolute', 'Permissive'])[0])); // không mảnh nào dưới 8 mặt
  let lo = 0, hi = 0.04, best = null;
  for (let i = 0; i < 11; i++) { const e = (lo + hi) / 2, r = at(e); if (r.length / 3 <= most) { best = r; hi = e; } else lo = e; }
  if (!best) throw new Error('Không rút nổi về trần tam giác');
  console.log(`  lệch tối đa ${(hi * 1000).toFixed(1)} mm`);
  return best;
}

/** Một nhân vật nặn bằng code, chỉ mượn bộ xương KayKit: made = tên trong greek.mjs, most = trần tam giác. */
async function character(file, { base, pack, made, most }) {
  if (!file.startsWith(only)) return;
  const doc = await io.read(find(base, pack)), root = doc.getRoot(), skin = root.listSkins()[0];
  const jointIndex = new Map(skin.listJoints().map((j, i) => [j.getName(), i]));
  const world = (name) => skin.listJoints()[jointIndex.get(name)].getWorldMatrix();
  const g = bag();
  const meshNodes = root.listNodes().filter((n) => n.getMesh());
  for (const e of greek[made](world)) {
    g.part(e.crease === undefined ? 48 : e.crease);
    const map = e.pos.map((p, i) => g.vert(p, e.nrm[i], e.cols?.[i] ?? e.col, e.matter ?? (e.glow || matterOf(e.col, e.joint)), [jointIndex.get(e.joint), e.joint2 ? jointIndex.get(e.joint2) : 0, 0, 0], e.joint2 ? [1 - e.mix[i], e.mix[i], 0, 0] : [1, 0, 0, 0]));
    for (const i of e.idx) g.idx.push(map[i]);
  }
  const before = g.idx.length / 3;
  const done = polish(g, g.idx, { crease: (k) => g.crease[k] }, () => { const b = bag(); b.part(null); return b; });
  // rút sau khi đã hàn mặt và nướng màu, rút trước là thủng
  if (done.idx.length / 3 > most) done.idx = level(done, most, [...jointIndex.keys()]);
  const scene = root.listScenes()[0], rig = scene.listChildren()[0];
  for (const n of meshNodes) n.dispose();
  for (const a of root.listAnimations()) { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
  for (const m of root.listMeshes()) m.dispose();
  for (const m of root.listMaterials()) m.dispose();
  for (const t of root.listTextures()) t.dispose();
  rig.addChild(doc.createNode('body').setMesh(emit(doc, done, done.idx, true)).setSkin(skin));
  await write(doc, file);
  console.log(file, `${before} -> ${done.idx.length / 3} tam giác`);
}

/** Đồ tĩnh ghép từ Halloween Bits (đống xương). */
async function prop(file, list, budget) {
  if (!file.startsWith(only)) return;
  const g = bag();
  for (const a of list) {
    const d = await io.read(find(a.m, HALL));
    const c = Math.cos(a.r ?? 0), s = Math.sin(a.r ?? 0), k = a.s ?? 1, tx = Math.cos(a.tilt ?? 0), ty = Math.sin(a.tilt ?? 0);
    const rot = [c * k, 0, -s * k, 0, 0, k, 0, 0, s * k, 0, c * k, 0, a.x ?? 0, a.y ?? 0, a.z ?? 0, 1];
    const tilt = [tx, ty, 0, 0, -ty, tx, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (const n of d.getRoot().listNodes().filter((x) => x.getMesh())) await addNode(g, n, mul(mul(rot, tilt), n.getWorldMatrix()));
  }
  let idx = g.idx;
  if (idx.length / 3 > budget) idx = Array.from(coarser({ data: new Float32Array(g.data), idx: new Uint32Array(idx) }, budget).idx);
  const doc = new Document();
  doc.createBuffer();
  doc.createScene('s').addChild(doc.createNode('body').setMesh(emit(doc, g, idx, false)));
  await write(doc, file);
  console.log(file, `${idx.length / 3} tam giác`);
}

// ── Mười tướng Hy Lạp, quái hầm mộ ──
for (const [file, made] of Object.entries({ warrior: 'achilles', mage: 'medea', archer: 'atalanta', healer: 'asclepius', heracles: 'heracles', orpheus: 'orpheus', medusa: 'medusa', perseus: 'perseus', odysseus: 'odysseus', circe: 'circe' })) await character(`hero_${file}.glb`, { base: 'Knight', pack: ADV, made, most: 11900 });
for (const [file, made, most] of [['minion', 'minion', 2490], ['bones', 'bare', 1900], ['shooter', 'shooter', 2490], ['guard', 'guard', 2490], ['caster', 'caster', 2490], ['brute', 'brute', 2490], ['king', 'king', 6000]]) await character(`foe_${file}.glb`, { base: 'Skeleton_Minion', pack: SKE, made, most });

/** Đồ tĩnh nhiều node trong một file; node có gốc riêng (chân thú), game tự đặt chỗ. */
async function nodes(file, list) {
  if (!file.startsWith(only)) return;
  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene('s');
  for (const { name, pieces, extras } of list) {
    const g = bag();
    for (const e of pieces) { const map = e.pos.map((p, i) => g.vert(p, e.nrm[i], e.col, e.glow, [0, 0, 0, 0], [0, 0, 0, 0])); for (const i of e.idx) g.idx.push(map[i]); }
    const node = doc.createNode(name).setMesh(emit(doc, g, g.idx, false).setName(name));
    if (extras) node.setExtras(extras);
    scene.addChild(node);
    console.log(file, name, `${g.idx.length / 3} tam giác`);
  }
  await write(doc, file, 'high');
}
await nodes('odysseus_props.glb', ODYSSEUS);
await nodes('circe_beasts.glb', CIRCE);

await prop('foe_pile.glb', [
  { m: 'ribcage', y: 0.02 }, { m: 'skull', x: 0.15, y: 0.55, z: 0.25, r: 0.4 }, { m: 'skull', x: -0.75, z: 0.4, r: -1.1, s: 0.75 }, { m: 'skull', x: 0.7, z: -0.55, r: 2.4, s: 0.7 },
  { m: 'bone_A', x: -0.55, y: 0.12, z: -0.4, r: 0.7, tilt: 0.2 }, { m: 'bone_B', x: 0.65, y: 0.1, z: 0.35, r: -0.8 }, { m: 'bone_C', x: 0.05, y: 0.08, z: 0.75, r: 1.6 },
  { m: 'bone_A', x: -0.1, y: 0.15, z: -0.75, r: -1.9 }, { m: 'bone_B', x: -0.3, y: 0.5, z: 0, r: 2.2, tilt: 0.5 }, { m: 'bone_C', x: 0.45, y: 0.4, z: -0.1, r: 0.2, tilt: -0.6 },
], 2400);

// ── Clip ──
const HERO_CLIPS = /^(1H_Melee_Attack_(Chop|Slice_Diagonal|Slice_Horizontal|Stab)|2H_Melee_Attack_(Chop|Slice|Spin|Stab)|2H_Melee_Idle|Block|Blocking|Block_Attack|Block_Hit|Spellcast_(Long|Raise|Shoot)|Spellcasting|[12]H_Ranged_(Aiming|Shoot|Reload|Shooting)|Dodge_\w+|Running_(A|B|Strafe_Left|Strafe_Right)|Walking_(A|Backwards)|Death_[AB]|Lie_(Down|Idle|StandUp)|Hit_[AB]|Cheer|Interact|PickUp|Throw|Use_Item|Idle|Sit_Floor_Idle|Sit_Floor_StandUp|Sit_Chair_Idle|Unarmed_Idle)$/;
const BONE_CLIPS = /^(Spawn_Ground_Skeletons|Skeletons_Awaken_(Floor|Standing)|Death_C_Skeletons|Death_C_Skeletons_Resurrect|Taunt|Taunt_Longer|Spellcast_Summon|1H_Melee_Attack_Jump_Chop|Idle_Combat|Walking_D_Skeletons|Running_C)$/;
if ('anim_fight.glb'.startsWith(only)) {
  const doc = await io.read(find('Knight', ADV)), root = doc.getRoot();
  const drop = (a) => { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); };
  for (const a of root.listAnimations()) if (!HERO_CLIPS.test(a.getName())) drop(a);
  const bySkel = await io.read(find('Skeleton_Minion', SKE));
  const node = new Map(root.listNodes().map((n) => [n.getName(), n])), buffer = root.listBuffers()[0];
  for (const a of bySkel.getRoot().listAnimations().filter((x) => BONE_CLIPS.test(x.getName()))) {
    const to = doc.createAnimation(a.getName());
    for (const c of a.listChannels()) {
      const s = c.getSampler(), target = node.get(c.getTargetNode().getName());
      if (!target) continue;
      const copy = (x) => doc.createAccessor().setType(x.getType()).setArray(x.getArray().slice()).setNormalized(x.getNormalized()).setBuffer(buffer);
      const sm = doc.createAnimationSampler().setInput(copy(s.getInput())).setOutput(copy(s.getOutput())).setInterpolation(s.getInterpolation());
      to.addSampler(sm).addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(c.getTargetPath()).setSampler(sm));
    }
  }
  // Chỉ xoay; vị trí chỉ cần ở gốc và hông (bộ xương hai pack trùng dáng nghỉ). Khớp điều khiển IK không ảnh hưởng lưới.
  for (const a of root.listAnimations()) {
    for (const c of a.listChannels()) {
      const n = c.getTargetNode().getName(), p = c.getTargetPath();
      if (p === 'scale' || /IK|control/.test(n) || (p === 'translation' && n !== 'hips' && n !== 'root')) c.dispose();
    }
    const used = new Set(a.listChannels().map((c) => c.getSampler()));
    for (const s of a.listSamplers()) if (!used.has(s)) s.dispose();
  }
  for (const n of root.listNodes()) n.setMesh(null).setSkin(null);
  for (const x of [...root.listSkins(), ...root.listMeshes(), ...root.listMaterials(), ...root.listTextures()]) x.dispose();
  await doc.transform(resample());
  await write(doc, 'anim_fight.glb');
  console.log('anim_fight.glb', root.listAnimations().length, 'clip:', root.listAnimations().map((a) => a.getName()).sort().join(' '));
}

console.log('tổng', (fs.readdirSync(out).reduce((s, f) => s + fs.statSync(path.join(out, f)).size, 0) / 1e6).toFixed(2), 'MB');
