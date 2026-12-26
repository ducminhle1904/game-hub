// Gộp các pack KayKit thành: mỗi pack 1 GLB (mỗi model = 1 node, gốc toạ độ ở tâm đáy, đã nhân scale) + kaykit.json.
// Dùng: node tools/build-kaykit.mjs <thư mục chứa các repo KayKit>
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const src = process.argv[2];
if (!src) throw new Error('Thiếu đường dẫn tới các pack KayKit');
// OUT_DIR=<thư mục>: ghi GLB và kaykit.json phẳng vào đó thay vì chỗ game đang dùng.
const OUT = process.env.OUT_DIR;
const out = path.resolve(OUT ?? 'public/models/kaykit');
fs.mkdirSync(out, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
// Nén meshopt không mất dữ liệu, giữ nguyên thứ tự đỉnh/tam giác (xếp lại thì gzip tệ hơn). Không lượng tử hoá: game lấy thẳng o.geometry, bỏ qua ma trận node.
async function save(file, doc) {
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(file, doc);
}

const PACKS = {
  furn: { dir: 'Furniture-Bits-1.0', scale: 1 },
  rest: { dir: 'Restaurant-Bits-1.0', scale: 1 },
  hall: { dir: 'Halloween-Bits-1.0', scale: 1 },
  proto: { dir: 'Prototype-Bits-1.0', scale: 1 },
  dun: { dir: 'Dungeon-Remastered-1.0', scale: 1 },
  city: { dir: 'City-Builder-Bits-1.0', scale: 5 },
  med: { dir: 'Medieval-Hexagon-Pack-1.0', scale: 5, skip: /\/tiles\/(coast|rivers|roads)|_(green|yellow)\.gltf$/ },
  space: { dir: 'Space-Base-Bits-1.0', scale: 3 },
  gear: { dir: 'Character-Pack-Adventures-1.0', scale: 1 },
  bone: { dir: 'Character-Pack-Skeletons-1.0', scale: 1 },
};

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === '.git' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const mulPoint = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const mulDir = (m, x, y, z) => { const v = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };

const catalog = {};
async function buildPack(key, { dir, scale, skip }) {
  const files = walk(path.join(src, dir)).filter((f) => /Assets\/gltf\/.*\.(gltf|glb)$/.test(f) && !(skip && skip.test(f))).sort();
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(key);
  const mats = new Map();
  const seen = new Set();
  for (const f of files) {
    const name = path.basename(f).replace(/(\.gltf)?\.(gltf|glb)$/, '');
    if (seen.has(name)) continue;
    seen.add(name);
    const d = await io.read(f);
    const groups = new Map();
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const node of d.getRoot().listNodes()) {
      const mesh = node.getMesh();
      if (!mesh) continue;
      const m = node.getWorldMatrix();
      for (const p of mesh.listPrimitives()) {
        const mat = p.getMaterial();
        const mk = mat?.getName() || 'default';
        if (!mats.has(mk)) {
          const nm = doc.createMaterial(mk).setRoughnessFactor(mat?.getRoughnessFactor() ?? 1).setMetallicFactor(0);
          if (mat) nm.setBaseColorFactor(mat.getBaseColorFactor()).setEmissiveFactor(mat.getEmissiveFactor()).setAlphaMode(mat.getAlphaMode());
          const t = mat?.getBaseColorTexture();
          if (t) nm.setBaseColorTexture(doc.createTexture(mk).setImage(t.getImage()).setMimeType(t.getMimeType()));
          mats.set(mk, nm);
        }
        if (!groups.has(mk)) groups.set(mk, { pos: [], nor: [], uv: [], idx: [] });
        const g = groups.get(mk);
        const base = g.pos.length / 3;
        const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0');
        const e = [];
        for (let i = 0; i < P.getCount(); i++) {
          const v = mulPoint(m, ...P.getElement(i, e)).map((c) => c * scale);
          for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); }
          g.pos.push(...v);
          g.nor.push(...(N ? mulDir(m, ...N.getElement(i, e)) : [0, 1, 0]));
          const uv = U ? U.getElement(i, e) : [0, 0];
          g.uv.push(uv[0], uv[1]);
        }
        const I = p.getIndices();
        const n = I ? I.getCount() : P.getCount();
        for (let i = 0; i < n; i++) g.idx.push(base + (I ? I.getScalar(i) : i));
      }
    }
    const c = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
    const mesh = doc.createMesh(name);
    let tris = 0;
    for (const [mk, g] of groups) {
      for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] -= c[0]; g.pos[i + 1] -= c[1]; g.pos[i + 2] -= c[2]; }
      tris += g.idx.length / 3;
      const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
      const nrm = new Int8Array(g.nor.map((v) => Math.round(v * 127)));
      mesh.addPrimitive(doc.createPrimitive()
        .setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos)))
        .setAttribute('NORMAL', acc('VEC3', nrm).setNormalized(true))
        .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(g.uv)))
        .setIndices(acc('SCALAR', g.pos.length / 3 > 65535 ? new Uint32Array(g.idx) : new Uint16Array(g.idx)))
        .setMaterial(mats.get(mk)));
    }
    scene.addChild(doc.createNode(name).setMesh(mesh));
    // c = điểm gốc cũ so với tâm đáy, giữ lại để tham khảo bản lề/pivot.
    catalog[`${key}/${name}`] = { s: mn.map((v, k) => +(mx[k] - v).toFixed(3)), t: tris };
  }
  await save(path.join(out, `${key}.glb`), doc);
  console.log(key, seen.size, 'models', [...mats.keys()].join(','), (fs.statSync(path.join(out, `${key}.glb`)).size / 1e6).toFixed(2) + 'MB');
}

const KEEP = /^(Idle|Unarmed_Idle|Running_A|Running_B|Running_Strafe_Left|Running_Strafe_Right|Walking_A|Walking_Backwards|Jump_Start|Jump_Idle|Jump_Land|Dodge_Forward|Dodge_Backward|Dodge_Left|Dodge_Right|Hit_A|Hit_B|Death_A|Death_B|Cheer|Interact|PickUp|Throw|Use_Item|1H_Ranged_Aiming|1H_Ranged_Shoot|1H_Ranged_Reload|2H_Ranged_Aiming|2H_Ranged_Shoot|2H_Ranged_Reload|2H_Melee_Attack_Chop|2H_Melee_Attack_Spin|1H_Melee_Attack_Chop|Spellcast_Shoot|Spellcast_Raise|Spellcasting|Lie_Down|Lie_Idle|Sit_Floor_Down|Sit_Floor_Idle|Block|Taunt|Taunt_Longer|Skeletons_Awaken_Floor|Spawn_Ground|Skeleton_Inactive_Standing_Pose|Unarmed_Melee_Attack_Kick|Unarmed_Melee_Attack_Punch_A)$/;
const dropAnim = (an) => { for (const c of an.listChannels()) c.dispose(); for (const m of an.listSamplers()) m.dispose(); an.dispose(); };
async function buildCharacter(f) {
  const name = path.basename(f, '.glb').toLowerCase();
  const d = await io.read(f);
  const bones = new Set(d.getRoot().listSkins().flatMap((s) => s.listJoints().map((j) => j.getName())));
  const isAnimSource = name === 'rogue' || name === 'skeleton_minion';
  if (isAnimSource) {
    const a = await io.read(f);
    for (const an of a.getRoot().listAnimations()) if (!KEEP.test(an.getName())) dropAnim(an);
    for (const m of a.getRoot().listMeshes()) m.dispose();
    for (const s of a.getRoot().listSkins()) s.dispose();
    for (const m of a.getRoot().listMaterials()) m.dispose();
    await a.transform(resample(), dedup(), prune({ keepLeaves: true }));
    const o = path.join(out, `anim_${name === 'rogue' ? 'hero' : 'skeleton'}.glb`);
    await save(o, a);
    console.log(path.basename(o), a.getRoot().listAnimations().length, 'clips', (fs.statSync(o).size / 1e6).toFixed(2) + 'MB', a.getRoot().listAnimations().map((x) => x.getName()).join(' '));
  }
  for (const an of d.getRoot().listAnimations()) dropAnim(an);
  await d.transform(dedup(), prune({ keepLeaves: true }));
  const o = path.join(out, `char_${name}.glb`);
  await save(o, d);
  console.log(name, (fs.statSync(o).size / 1e6).toFixed(2) + 'MB', 'bones', bones.size, '| mesh nodes:', d.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getName()).join(','));
  return bones;
}

await Promise.all(Object.entries(PACKS).map(([k, v]) => buildPack(k, v)));
fs.writeFileSync(OUT ? path.join(out, 'kaykit.json') : 'kaykit.json', JSON.stringify(Object.fromEntries(Object.entries(catalog).sort()), null, 0).replace(/\},/g, '},\n'));
console.log('catalog', Object.keys(catalog).length);
const sets = [];
for (const f of [...walk(path.join(src, PACKS.gear.dir)), ...walk(path.join(src, PACKS.bone.dir))].filter((f) => /Characters\/gltf\/.*\.glb$/.test(f))) sets.push([path.basename(f), await buildCharacter(f)]);
const ref = sets[0][1];
for (const [n, b] of sets) console.log(n, 'thiếu so với', sets[0][0], [...ref].filter((x) => !b.has(x)).join(',') || '-', '| dư', [...b].filter((x) => !ref.has(x)).join(',') || '-');
