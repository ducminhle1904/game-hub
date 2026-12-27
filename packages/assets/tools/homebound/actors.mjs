// Phi hành gia và quái: giữ xương, nướng màu vào đỉnh, rút tam giác, chỉ giữ clip cần dùng.
import path from 'node:path';
import { prune, resample } from '@gltf-transform/functions';
import { coarser } from '../lod.mjs';
import { sampler, mulPoint } from '../dungeon/bake.mjs';
import { io } from '../dungeon/pack.mjs';
import { RAW } from './fetch.mjs';
import { accessor, colors, write } from './lib.mjs';

export const CREW_CLIPS = ['Idle', 'Idle_Gun', 'Walk', 'Run', 'Walk_Gun', 'Run_Gun', 'Jump', 'Jump_Idle', 'Jump_Land', 'HitReact', 'Death', 'Duck', 'Wave', 'Punch'];
export const FOE_CLIPS = ['Idle', 'Walk', 'Bite_Front', 'HitRecieve', 'Death'];

/** Chiều cao dáng nghỉ (đã gắn xương) của các lưới, trừ súng. */
function rest(root) {
  let lo = Infinity, hi = -Infinity;
  for (const node of root.listNodes()) {
    const skin = node.getSkin();
    if (!node.getMesh() || !skin) continue;
    const joints = skin.listJoints().map((j) => j.getWorldMatrix()), ibm = skin.getInverseBindMatrices();
    for (const p of node.getMesh().listPrimitives()) {
      const P = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
      for (let i = 0; i < P.getCount(); i++) {
        const v = P.getElement(i, []), j = J.getElement(i, []), w = W.getElement(i, []);
        let y = 0;
        j.forEach((b, k) => { if (w[k] > 0) y += w[k] * mulPoint(joints[b], mulPoint(ibm.getElement(b, []), v))[1]; });
        lo = Math.min(lo, y); hi = Math.max(hi, y);
      }
    }
  }
  return { lo, hi };
}

/** Gộp mọi primitive của một lưới thành một (một vật liệu), hàn đỉnh, rút còn `budget`. */
async function slim(doc, mesh, material, budget) {
  const data = [], joints = [], weights = [], idx = [], seen = new Map();
  for (const p of mesh.listPrimitives()) {
    const tex = await sampler(p.getMaterial());
    const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
    const I = p.getIndices();
    for (let i = 0; i < I.getCount(); i++) {
      const v = I.getScalar(i), pos = P.getElement(v, []), nrm = N.getElement(v, []), c = tex(...(U ? U.getElement(v, []) : [0, 0]));
      const j = J ? J.getElement(v, []) : null, w = W ? W.getElement(v, []) : null;
      const key = [...pos.map((x) => Math.round(x * 1e6)), ...nrm.map((x) => Math.round(x * 50)), ...c.map((x) => Math.round(x * 500)), ...(j ?? []), ...(w ?? []).map((x) => Math.round(x * 100))].join();
      let at = seen.get(key);
      if (at === undefined) { seen.set(key, (at = seen.size)); data.push(...pos, ...nrm, ...c); if (j) { joints.push(...j.map((b, k) => (w[k] > 0 ? b : 0))); weights.push(...w); } }
      idx.push(at);
    }
    p.dispose();
  }
  let kept = idx;
  // shrink đo sai số theo đơn vị lưới nên không cần biết tỉ lệ; hạ dần đích tới khi lọt trần
  for (let want = budget; kept.length / 3 > budget && want > budget / 2; want = Math.floor(want * 0.95)) kept = Array.from(coarser({ data: new Float32Array(data), idx: new Uint32Array(idx) }, want).idx);
  const map = new Map(), pos = [], nrm = [], col = [], jo = [], we = [];
  const ind = kept.map((v) => {
    if (!map.has(v)) {
      map.set(v, map.size);
      pos.push(...data.slice(v * 9, v * 9 + 3)); nrm.push(...data.slice(v * 9 + 3, v * 9 + 6)); col.push(...data.slice(v * 9 + 6, v * 9 + 9));
      if (joints.length) { jo.push(...joints.slice(v * 4, v * 4 + 4)); we.push(...weights.slice(v * 4, v * 4 + 4)); }
    }
    return map.get(v);
  });
  const acc = accessor(doc), prim = doc.createPrimitive().setMaterial(material)
    .setIndices(acc('SCALAR', new Uint16Array(ind)))
    .setAttribute('POSITION', acc('VEC3', new Float32Array(pos)))
    .setAttribute('NORMAL', acc('VEC3', new Float32Array(nrm)))
    .setAttribute('COLOR_0', acc('VEC3', colors(col), true));
  if (jo.length) prim.setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(jo))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(we)));
  mesh.addPrimitive(prim);
  return ind.length / 3;
}

const drop = (a) => { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); };

function keepClips(root, names) {
  for (const a of root.listAnimations()) {
    a.setName(a.getName().replace('CharacterArmature|', ''));
    if (!names.includes(a.getName())) drop(a);
  }
  const have = root.listAnimations().map((a) => a.getName()), miss = names.filter((n) => !have.includes(n));
  if (miss.length) throw new Error(`thiếu clip ${miss}`);
}

async function actor(key, budgets) {
  const doc = await io.read(path.join(RAW, `${key}.glb`)), root = doc.getRoot();
  const material = doc.createMaterial('solid').setRoughnessFactor(0.7).setMetallicFactor(0);
  let total = 0;
  for (const node of root.listNodes().filter((n) => n.getMesh())) total += await slim(doc, node.getMesh(), material, budgets(node.getName()));
  return { doc, root, total };
}

const scaleRoot = (root, k) => { for (const n of root.listScenes()[0].listChildren()) { n.setScale(n.getScale().map((x) => x * k)); n.setTranslation(n.getTranslation().map((x) => x * k)); } };
/** bộ xương: tên và cha. Dáng nghỉ của ong lệch vài độ nhưng clip ba con giống hệt nên dùng chung được. */
const bones = (root) => JSON.stringify(root.listSkins()[0].listJoints().map((j) => [j.getName(), j.getParentNode()?.getName()]));

export async function crew() {
  const frog = rest((await io.read(path.join(RAW, 'k16.glb'))).getRoot()), k = 1.6 / (frog.hi - frog.lo);
  let skeleton = null;
  for (const [key, name] of [['k14', 'flamingo'], ['k15', 'bee'], ['k16', 'frog']]) {
    const { doc, root, total } = await actor(key, (n) => (n === 'Pistol' ? 600 : 4380));
    skeleton ??= bones(root);
    if (bones(root) !== skeleton) throw new Error(`${name}: khác bộ xương, không dùng chung clip được`);
    for (const a of root.listAnimations()) drop(a);
    scaleRoot(root, k);
    await doc.transform(prune({ keepLeaves: true }));
    console.log(`crew_${name}`, total, 'tam giác, cao', (rest(root).hi - rest(root).lo).toFixed(2));
    await write(doc, `crew_${name}.glb`);
  }
  // clip chung: chỉ bộ xương, không lưới
  const doc = await io.read(path.join(RAW, 'k16.glb')), root = doc.getRoot();
  keepClips(root, CREW_CLIPS);
  for (const n of root.listNodes()) n.setMesh(null).setSkin(null);
  for (const x of [...root.listSkins(), ...root.listMeshes(), ...root.listMaterials(), ...root.listTextures()]) x.dispose();
  scaleRoot(root, k);
  await doc.transform(resample(), prune({ keepLeaves: true }));
  await write(doc, 'crew_anim.glb');
}

export async function foe() {
  const { doc, root, total } = await actor('spiky', (n) => (n.endsWith('.002') ? 150 : 1100));
  keepClips(root, FOE_CLIPS);
  const { lo, hi } = rest(root), k = 1.1 / (hi - lo);
  for (const n of root.listScenes()[0].listChildren()) { n.setScale(n.getScale().map((x) => x * k)); const t = n.getTranslation(); n.setTranslation([t[0] * k, t[1] * k - lo * k, t[2] * k]); }
  await doc.transform(resample(), prune({ keepLeaves: true }));
  console.log('foe_spiky', total, 'tam giác');
  await write(doc, 'foe_spiky.glb');
}
