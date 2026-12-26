// Nhân vật, quái và clip của Hầm Ngục. Mỗi con gộp thành MỘT lưới có xương, màu nướng vào đỉnh (không texture):
// 28 nhân vật cùng lúc thì mỗi con chỉ tốn 1 draw call (cộng 1 cho bóng).
// Dùng: node tools/build-dungeon.mjs [thư mục chứa các repo KayKit]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { coarser } from './lod.mjs';
import { extras, color as hex, GLOW } from './dungeon/extras.mjs';

const src = process.argv[2] ?? path.join(os.homedir(), 'git/game-assets-raw/kaykit');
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

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const images = new Map();
async function sampler(mat) {
  const t = mat?.getBaseColorTexture();
  if (!t) { const f = mat?.getBaseColorFactor() ?? [1, 1, 1]; return () => [f[0], f[1], f[2]]; }
  const key = Buffer.from(t.getImage()).toString('base64', 0, 3000) + t.getImage().length;
  if (!images.has(key)) images.set(key, await sharp(t.getImage()).raw().toBuffer({ resolveWithObject: true }));
  const { data, info } = images.get(key);
  return (u, v) => {
    const x = Math.min(info.width - 1, Math.max(0, Math.floor((u - Math.floor(u)) * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.floor((v - Math.floor(v)) * info.height)));
    const o = (y * info.width + x) * info.channels;
    return [lin(data[o] / 255), lin(data[o + 1] / 255), lin(data[o + 2] / 255)];
  };
}

const mulPoint = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[r + 4] * p[1] + m[r + 8] * p[2] + m[r + 12]);
const mulDir = (m, p) => { const v = [0, 1, 2].map((r) => m[r] * p[0] + m[r + 4] * p[1] + m[r + 8] * p[2]), l = Math.hypot(...v) || 1; return v.map((c) => c / l); };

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
async function addNode(g, node, { matrix, joint, jointIndex, recolor, glow }) {
  const skin = node.getSkin(), names = skin?.listJoints().map((j) => j.getName());
  for (const p of node.getMesh().listPrimitives()) {
    const mat = p.getMaterial(), tex = await sampler(mat), isGlow = glow ?? mat?.getName() === 'Glow';
    const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
    const map = [];
    for (let i = 0; i < P.getCount(); i++) {
      let pos = P.getElement(i, []), nrm = N ? N.getElement(i, []) : [0, 1, 0];
      const uv = U ? U.getElement(i, []) : [0, 0];
      if (matrix) { pos = mulPoint(matrix, pos); nrm = mulDir(matrix, nrm); }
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

async function write(doc, file) {
  await doc.transform(prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(path.join(out, file), doc);
}

/** Một nhân vật có xương: parts = node giữ lại của file gốc, add = model rời gắn vào khớp. */
async function character(file, { base, pack, parts, add = [], made, recolor, budget }) {
  const doc = await io.read(find(base, pack)), root = doc.getRoot(), skin = root.listSkins()[0];
  const jointIndex = new Map(skin.listJoints().map((j, i) => [j.getName(), i]));
  const world = (name) => skin.listJoints()[jointIndex.get(name)].getWorldMatrix();
  const g = bag();
  const meshNodes = root.listNodes().filter((n) => n.getMesh());
  for (const n of meshNodes) {
    if (!parts.test(n.getName())) continue;
    if (n.getSkin()) await addNode(g, n, { jointIndex, recolor });
    else await addNode(g, n, { jointIndex, recolor, matrix: n.getWorldMatrix(), joint: n.getParentNode().getName() });
  }
  for (const a of add) {
    const d = await io.read(find(a.m, a.pack ?? pack)), m = world(a.joint);
    for (const n of d.getRoot().listNodes().filter((x) => x.getMesh())) await addNode(g, n, { jointIndex, joint: a.joint, matrix: mul(m, n.getWorldMatrix()), recolor: a.recolor });
  }
  if (made) for (const e of extras[made]((name) => mulPoint(world(name), [0, 0, 0]))) {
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
const mul = (a, b) => Array.from({ length: 16 }, (_, i) => { const r = i % 4, c = (i - r) / 4; return a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; });

/** Đồ tĩnh ghép từ Halloween Bits (đầu lâu nổ, đống xương). */
async function prop(file, list, budget, made) {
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

// ── Trị liệu: thân pháp sư đổi áo trắng, viền xanh ngọc và vàng ──
function robeWhite([r, g, b], [u, v], part) {
  // tóc đen nhìn từ trên thành cái mũ: đổi sang vàng mật (mắt, mày nằm ở ô màu khác nên giữ nguyên)
  if (part === 'Mage_Head' && u >= 0.125 && u < 0.25 && v < 0.1875) return hex(0xc29256).map((c) => c * (0.7 + 5 * (r + g + b)));
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.015) return [r, g, b];
  let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  // da, tóc và đồ da (cam, nâu) giữ nguyên
  if (h >= 12 && h < 40) return [r, g, b];
  if (h >= 40 && h < 75) return hex(0xf2c14e).map((c) => c * (0.6 + l));
  if (h >= 180 && h < 260) return hex(0x2bbfae).map((c) => c * Math.min(1.3, 0.45 + l * 3));
  return hex(0xf4efe2).map((c) => c * Math.min(1, 0.55 + l * 2.2));
}
const bone = /Arm|Body|Head|Jaw|Eyes|Leg|Skull/;

await character('hero_warrior.glb', { base: 'Knight', pack: ADV, parts: /Knight_|^1H_Sword$|^Badge_Shield$/, budget: 6900 });
await character('hero_mage.glb', { base: 'Mage', pack: ADV, parts: /Mage_|^2H_Staff$/, budget: 6900 });
await character('hero_archer.glb', { base: 'Rogue_Hooded', pack: ADV, parts: /Rogue_|^2H_Crossbow$/, add: [{ m: 'quiver', joint: 'chest' }], made: 'quiverPlace', budget: 6900 });
await character('hero_healer.glb', { base: 'Mage', pack: ADV, parts: /Mage_(Arm|Body|Head|Leg|Cape)/, recolor: robeWhite, made: 'healer', budget: 6900 });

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
const HERO_CLIPS = /^(1H_Melee_Attack_(Chop|Slice_Diagonal|Slice_Horizontal|Stab)|2H_Melee_Attack_(Chop|Slice|Spin|Stab)|2H_Melee_Idle|Block|Blocking|Block_Attack|Block_Hit|Spellcast_(Long|Raise|Shoot)|Spellcasting|[12]H_Ranged_(Aiming|Shoot|Reload|Shooting)|Dodge_\w+|Running_(A|B|Strafe_Left|Strafe_Right)|Walking_(A|Backwards)|Death_[AB]|Lie_(Down|Idle|StandUp)|Hit_[AB]|Cheer|Interact|PickUp|Throw|Use_Item|Idle)$/;
const BONE_CLIPS = /^(Spawn_Ground_Skeletons|Skeletons_Awaken_(Floor|Standing)|Death_C_Skeletons|Death_C_Skeletons_Resurrect|Taunt|Taunt_Longer|Spellcast_Summon|1H_Melee_Attack_Jump_Chop|Idle_Combat|Walking_D_Skeletons|Running_C)$/;
{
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
