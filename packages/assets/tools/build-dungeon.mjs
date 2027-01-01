// Nhân vật, quái và clip của Hầm Ngục. Mỗi con gộp thành MỘT lưới có xương, màu nướng vào đỉnh (không texture):
// 28 nhân vật cùng lúc thì mỗi con chỉ tốn 1 draw call (cộng 1 cho bóng).
// Dùng: node tools/build-dungeon.mjs [thư mục chứa các repo KayKit] [--only=hero_]  (chỉ dựng file bắt đầu bằng tiền tố đó)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { coarser } from './lod.mjs';
import { sampler, mulPoint, mulDir, mul } from './dungeon/bake.mjs';
import { extras, color as hex, GLOW } from './dungeon/extras.mjs';
import { greek } from './dungeon/greek.mjs';
import { CIRCE, ODYSSEUS } from './dungeon/chieu.mjs';

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? '';
const src = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? path.join(os.homedir(), 'git/game-assets-raw/kaykit');
const out = path.resolve(import.meta.dirname, '../public/models/dungeon');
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
  const data = [], glow = [], joints = [], weights = [], idx = [], seen = new Map();
  return {
    data, glow, joints, weights, idx,
    vert(p, n, c, g, j, w) {
      const key = [...p.map((x) => Math.round(x * 1e4)), ...n.map((x) => Math.round(x * 50)), ...c.map((x) => Math.round(x * 500)), g, ...j, ...w.map((x) => Math.round(x * 100))].join();
      let i = seen.get(key);
      if (i === undefined) { seen.set(key, (i = glow.length)); data.push(...p, ...n, ...c); glow.push(g); joints.push(...j); weights.push(...w); }
      return i;
    },
  };
}

/** Thêm mọi tam giác của một node. bind = [joint, ...] thì gắn cứng vào khớp đó; không thì giữ trọng số gốc (đổi số khớp theo tên). */
async function addNode(g, node, { matrix, joint, jointIndex, recolor, glow, warp }) {
  const skin = node.getSkin(), names = skin?.listJoints().map((j) => j.getName());
  for (const p of node.getMesh().listPrimitives()) {
    const mat = p.getMaterial(), tex = await sampler(mat), isGlow = glow ?? mat?.getName() === 'Glow';
    const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
    const map = [];
    for (let i = 0; i < P.getCount(); i++) {
      let pos = P.getElement(i, []), nrm = N ? N.getElement(i, []) : [0, 1, 0];
      const uv = U ? U.getElement(i, []) : [0, 0];
      if (matrix) { pos = mulPoint(matrix, pos); nrm = mulDir(matrix, nrm); }
      if (warp) pos = warp(pos);
      let c = tex(uv[0], uv[1]);
      if (isGlow) c = GLOW;
      else if (recolor) c = recolor(c, uv, node.getName());
      let j = [0, 0, 0, 0], w = [0, 0, 0, 0];
      if (joint) { j = [jointIndex.get(joint), 0, 0, 0]; w = [1, 0, 0, 0]; }
      else if (skin) {
        w = W.getElement(i, []);
        j = J.getElement(i, []).map((v, k) => (w[k] > 0 ? jointIndex.get(names[v]) : 0));
      }
      map.push(g.vert(pos, nrm, c, isGlow ? 1 : 0, j, w));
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

/** Một nhân vật có xương: parts = node giữ lại của file gốc, add = model rời gắn vào khớp. */
async function character(file, { base, pack, parts, add = [], more = [], made, recolor, warp, budget }) {
  if (!file.startsWith(only)) return;
  const doc = await io.read(find(base, pack)), root = doc.getRoot(), skin = root.listSkins()[0];
  const jointIndex = new Map(skin.listJoints().map((j, i) => [j.getName(), i]));
  const world = (name) => skin.listJoints()[jointIndex.get(name)].getWorldMatrix();
  const g = bag();
  const meshNodes = root.listNodes().filter((n) => n.getMesh());
  for (const n of meshNodes) {
    if (!parts.test(n.getName())) continue;
    if (n.getSkin()) await addNode(g, n, { jointIndex, recolor, warp });
    else await addNode(g, n, { jointIndex, recolor, matrix: n.getWorldMatrix(), joint: n.getParentNode().getName() });
  }
  // bộ phận có xương mượn của nhân vật khác (cùng bộ khớp)
  for (const o of more) {
    const d = await io.read(find(o.base, pack));
    for (const n of d.getRoot().listNodes().filter((x) => x.getMesh() && o.parts.test(x.getName()))) await addNode(g, n, { jointIndex, recolor: o.recolor });
  }
  for (const a of add) {
    const d = await io.read(find(a.m, a.pack ?? pack)), m = world(a.joint);
    for (const n of d.getRoot().listNodes().filter((x) => x.getMesh())) await addNode(g, n, { jointIndex, joint: a.joint, matrix: mul(m, n.getWorldMatrix()), recolor: a.recolor });
  }
  if (made) for (const e of greek[made]?.(world) ?? extras[made]((name) => mulPoint(world(name), [0, 0, 0]))) {
    const map = e.pos.map((p, i) => g.vert(p, e.nrm[i], e.col, e.glow, [jointIndex.get(e.joint), e.joint2 ? jointIndex.get(e.joint2) : 0, 0, 0], e.joint2 ? [1 - e.mix[i], e.mix[i], 0, 0] : [1, 0, 0, 0]));
    for (const i of e.idx) g.idx.push(map[i]);
  }
  const before = g.idx.length / 3;
  let idx = g.idx;
  if (before > budget) idx = Array.from(coarser({ data: new Float32Array(g.data), idx: new Uint32Array(g.idx) }, budget).idx);
  const scene = root.listScenes()[0], rig = scene.listChildren()[0];
  for (const n of meshNodes) n.dispose();
  for (const a of root.listAnimations()) { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
  for (const m of root.listMeshes()) m.dispose();
  for (const m of root.listMaterials()) m.dispose();
  for (const t of root.listTextures()) t.dispose();
  rig.addChild(doc.createNode('body').setMesh(emit(doc, g, idx, true)).setSkin(skin));
  await write(doc, file);
  console.log(file, `${before} -> ${idx.length / 3} tam giác`);
}

/** Đồ tĩnh ghép từ Halloween Bits (đầu lâu nổ, đống xương). */
async function prop(file, list, budget, made) {
  if (!file.startsWith(only)) return;
  const g = bag(), jointIndex = new Map();
  for (const a of list) {
    const d = await io.read(find(a.m, HALL));
    const c = Math.cos(a.r ?? 0), s = Math.sin(a.r ?? 0), k = a.s ?? 1, tx = Math.cos(a.tilt ?? 0), ty = Math.sin(a.tilt ?? 0);
    const rot = [c * k, 0, -s * k, 0, 0, k, 0, 0, s * k, 0, c * k, 0, a.x ?? 0, a.y ?? 0, a.z ?? 0, 1];
    const tilt = [tx, ty, 0, 0, -ty, tx, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (const n of d.getRoot().listNodes().filter((x) => x.getMesh())) await addNode(g, n, { jointIndex, matrix: mul(mul(rot, tilt), n.getWorldMatrix()) });
  }
  if (made) for (const e of extras[made]()) { const map = e.pos.map((p, i) => g.vert(p, e.nrm[i], e.col, e.glow, [0, 0, 0, 0], [0, 0, 0, 0])); for (const i of e.idx) g.idx.push(map[i]); }
  let idx = g.idx;
  if (idx.length / 3 > budget) idx = Array.from(coarser({ data: new Float32Array(g.data), idx: new Uint32Array(idx) }, budget).idx);
  const doc = new Document();
  doc.createBuffer();
  doc.createScene('s').addChild(doc.createNode('body').setMesh(emit(doc, g, idx, false)));
  await write(doc, file);
  console.log(file, `${idx.length / 3} tam giác`);
}

// ── Mười tướng Hy Lạp: đầu, tay, chân KayKit đổi màu theo ô bảng màu (8x8); thân và đồ dựng ở dungeon/greek.mjs ──
const SKIN = 0xf3b48c;
/** cols: ô cột của bảng màu -> màu mới, ô không khai giữ nguyên */
const paint = (cols) => (c, [u, v]) => {
  const h = cols[Math.floor(u * 8)];
  return h === undefined ? c : hex(h).map((x) => x * (1.08 - 0.3 * ((v * 4) % 1)));
};
/** ép tóc vào trong để không lòi qua mũ */
const underHelmet = (p) => {
  const d = [p[0], p[1] - 1.68, p[2]], l = Math.hypot(...d);
  return p[1] > 1.72 && l > 0.52 ? [d[0] * 0.52 / l, 1.68 + d[1] * 0.52 / l, d[2] * 0.52 / l] : p;
};
/** búi tóc sau gáy của Mage lòi ra khỏi khăn trùm */
const underHood = (p) => {
  const back = p[1] < 1.5 ? -0.26 : -0.45;
  return p[2] < back ? [p[0], p[1], back + (p[2] - back) * 0.05] : p;
};
const hero = async (file, { head, hair, made, skin, arm: [sleeve, cuff], leg: [boot, shin = skin ?? SKIN, top = skin ?? SKIN], warp }) => character(file, {
  base: head, pack: ADV, parts: new RegExp(`^${head}_Head$`), recolor: paint({ 0: skin, 1: hair, 3: 0xe9b44c }), warp, made,
  more: [
    { base: 'Mage', parts: /^Mage_Arm/, recolor: paint({ 0: sleeve, 4: cuff, 7: skin ?? SKIN }) },
    { base: 'Rogue', parts: /^Rogue_Leg/, recolor: paint({ 3: boot, 0: shin, 7: top }) },
  ],
  budget: 12000,
});
await hero('hero_warrior.glb', { head: 'Knight', hair: 0xf0c869, made: 'achilles', arm: [SKIN, 0xe9b44c], leg: [0xe9b44c, SKIN, 0x2c4f9a], warp: underHelmet });
await hero('hero_mage.glb', { head: 'Mage', hair: 0x241a2e, made: 'medea', arm: [0x6b3fc4, 0xe9b44c], leg: [0x3a2358, 0x3a2358, 0x3a2358], warp: underHood });
await hero('hero_archer.glb', { head: 'Rogue', hair: 0xc4562a, made: 'atalanta', arm: [SKIN, 0x7a4a30], leg: [0x7a4a30] });
await hero('hero_healer.glb', { head: 'Barbarian', hair: 0xe8e2d6, made: 'asclepius', arm: [0xf6f0e0, 0xe9b44c], leg: [0x7a4a30] });
await hero('hero_heracles.glb', { head: 'Barbarian', hair: 0x6b3a20, made: 'heracles', arm: [SKIN, 0x7a4a30], leg: [0x7a4a30] });
await hero('hero_orpheus.glb', { head: 'Knight', hair: 0x8a5230, made: 'orpheus', arm: [0xfff4e4, 0xffc84a], leg: [0x7a4a30, SKIN, 0xc4548a], warp: underHelmet });
await hero('hero_medusa.glb', { head: 'Mage', hair: 0x4e8440, skin: 0xb4d878, made: 'medusa', arm: [0xb4d878, 0xffc84a], leg: [0x4e7d3a, 0x4e7d3a, 0x4e7d3a], warp: underHood });

await hero('hero_perseus.glb', { head: 'Knight', hair: 0x3a2a22, made: 'perseus', arm: [SKIN, 0xdfe6ee], leg: [0x7a4a30], warp: underHelmet });
await hero('hero_odysseus.glb', { head: 'Barbarian', hair: 0x6b4022, made: 'odysseus', arm: [SKIN, 0x7a4a30], leg: [0x7a4a30] });
await hero('hero_circe.glb', { head: 'Mage', hair: 0xf08c2c, made: 'circe', arm: [SKIN, 0xffc84a], leg: [0x8a2240, 0x8a2240, 0x8a2240], warp: underHood });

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

const bone = /Arm|Body|Head|Jaw|Eyes|Leg|Skull/;

await character('foe_minion.glb', { base: 'Skeleton_Minion', pack: SKE, parts: bone, add: [{ m: 'Skeleton_Blade', joint: 'handslot.r' }], budget: 2300 });
await character('foe_shooter.glb', { base: 'Skeleton_Rogue', pack: SKE, parts: new RegExp(`${bone.source}|Hood|Cape`), add: [{ m: 'Skeleton_Crossbow', joint: 'handslot.r' }], budget: 2300 });
await character('foe_guard.glb', { base: 'Skeleton_Warrior', pack: SKE, parts: new RegExp(`${bone.source}|Helmet`), add: [{ m: 'Skeleton_Shield_Large_A', joint: 'handslot.l' }, { m: 'Skeleton_Blade', joint: 'handslot.r' }], budget: 2350 });
await character('foe_caster.glb', { base: 'Skeleton_Mage', pack: SKE, parts: new RegExp(`${bone.source}|Hat`), add: [{ m: 'Skeleton_Staff', joint: 'handslot.r' }], budget: 2350 });
await character('foe_brute.glb', { base: 'Skeleton_Warrior', pack: SKE, parts: new RegExp(`${bone.source}|Helmet|Cloak`), made: 'brute', budget: 2450 });
await character('foe_king.glb', { base: 'Skeleton_Warrior', pack: SKE, parts: bone, made: 'king', budget: 7000 });

await prop('foe_skull.glb', [{ m: 'skull' }], 900, 'fuse');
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
