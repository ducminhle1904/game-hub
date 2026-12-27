// Phi hành gia và quái: giữ xương, nướng màu vào đỉnh, rút tam giác, chỉ giữ clip cần dùng.
import path from 'node:path';
import { Document, Logger } from '@gltf-transform/core';
import { prune, resample } from '@gltf-transform/functions';
import { coarser } from '../lod.mjs';
import { sampler, mulPoint } from '../dungeon/bake.mjs';
import { io } from '../dungeon/pack.mjs';
import { RAW } from './fetch.mjs';
import { accessor, colors, lin, write } from './lib.mjs';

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

/** Đặt cả cảnh về cao `h`, chân chạm đất (đo ở dáng nghỉ đã gắn xương). */
function stand(root, h, bbox = rest(root)) {
  const { lo, hi } = bbox, k = h / (hi - lo);
  for (const n of root.listScenes()[0].listChildren()) { n.setScale(n.getScale().map((x) => x * k)); const t = n.getTranslation(); n.setTranslation([t[0] * k, t[1] * k - lo * k, t[2] * k]); }
  return k;
}

/** Giữ và đổi tên clip: map = { tên mới: tên gốc }. */
function renameClips(root, map) {
  const all = new Map(root.listAnimations().map((a) => [a.getName().replace(/^\w+Armature\|/, ''), a]));
  for (const [to, from] of Object.entries(map)) { if (!all.has(from)) throw new Error(`thiếu clip ${from}`); all.get(from).setName(to); }
  for (const a of root.listAnimations()) if (!(a.getName() in map)) drop(a);
}

/** Quái bay tự dựng (props/fly.py): khớp là node cứng, clip viết bằng code. */
export async function fly(made) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), acc = accessor(doc), scene = doc.createScene('foe_fly');
  const mat = doc.createMaterial('solid').setRoughnessFactor(0.7).setMetallicFactor(0);
  const node = (name, key, pivot, parent, origin = [0, 0, 0]) => {
    const g = made.get(key), prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', new Uint16Array(g.idx)))
      .setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos.map((v, i) => v - pivot[i % 3]))))
      .setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nrm))).setAttribute('COLOR_0', acc('VEC3', colors(g.col), true));
    const n = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setTranslation(pivot.map((v, i) => v - origin[i]));
    parent ? parent.addChild(n) : scene.addChild(n);
    return n;
  };
  const C = [0, 0.6, 0], body = node('body', 'flyBody', C);
  const belly = node('bellyGlow', 'flyBelly', [0, 0.34, -0.05], body, C);
  const wings = [node('wingL', 'flyWingL', [0.2, 0.6, -0.05], body, C), node('wingR', 'flyWingR', [-0.2, 0.6, -0.05], body, C)];
  const qz = (a) => [0, 0, Math.sin(a / 2), Math.cos(a / 2)], qx = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
  /** tracks: [node, 'rotation'|'translation'|'scale', t => giá trị]; t chạy 0..1 */
  const clip = (name, dur, tracks, steps = 12) => {
    const a = doc.createAnimation(name), times = acc('SCALAR', new Float32Array(Array.from({ length: steps + 1 }, (_, i) => (i / steps) * dur)));
    for (const [target, path_, f] of tracks) {
      const v = Array.from({ length: steps + 1 }, (_, i) => f(i / steps));
      const s = doc.createAnimationSampler().setInput(times).setOutput(acc(path_ === 'rotation' ? 'VEC4' : 'VEC3', new Float32Array(v.flat())));
      a.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(path_).setSampler(s));
    }
  };
  const W = Math.PI * 2, flap = (amp) => wings.map((w, i) => [w, 'rotation', (t) => qz((i ? -1 : 1) * Math.sin(t * W) * amp)]);
  const bob = (h) => [body, 'translation', (t) => [0, 0.6 - Math.sin(t * W) * h, 0]];
  clip('Fly', 0.55, [...flap(0.6), bob(0.06)]);
  clip('Fly_Fast', 0.32, [...flap(0.75), bob(0.05)]);
  clip('Spit', 0.9, [...flap(0.3), [belly, 'scale', (t) => Array(3).fill(t < 0.65 ? 1 + t : Math.max(0.8, 1.65 - (t - 0.65) * 8))], [body, 'rotation', (t) => qx(t < 0.65 ? -t * 0.5 : (t - 0.65) * 1.6 * (1 - t) * 4)]]);
  clip('HitRecieve', 0.3, [[body, 'rotation', (t) => qx(-Math.sin(t * Math.PI) * 0.7)], ...wings.map((w, i) => [w, 'rotation', (t) => qz((i ? 1 : -1) * Math.sin(t * Math.PI) * 0.8)])]);
  clip('Death', 0.6, [[body, 'rotation', (t) => qz(t * Math.PI)], [body, 'translation', (t) => [0, 0.6 - t * t * 0.35, 0]], ...wings.map((w, i) => [w, 'rotation', (t) => qz((i ? 1 : -1) * t * 1.2)])]);
  console.log('foe_fly', ['flyBody', 'flyBelly', 'flyWingL', 'flyWingR'].reduce((s, k) => s + made.get(k).idx.length / 3, 0), 'tam giác');
  await write(doc, 'foe_fly.glb', true);
}

export async function thief(made) {
  const { doc, root, total } = await actor('thief', () => 1590);
  renameClips(root, { Idle: 'Idle', Walk: 'Walk', Run: 'Jump', HitRecieve: 'HitRecieve', Death: 'Death' });
  // Mushnub không có clip chạy: lấy clip đi, nén thời gian 1,7 lần
  const run = root.listAnimations().find((a) => a.getName() === 'Run'), walk = root.listAnimations().find((a) => a.getName() === 'Walk');
  drop(run);
  const fast = doc.createAnimation('Run');
  for (const c of walk.listChannels()) {
    const s = c.getSampler(), t = s.getInput();
    const sampler = doc.createAnimationSampler().setInterpolation(s.getInterpolation()).setOutput(s.getOutput())
      .setInput(accessor(doc)('SCALAR', new Float32Array(t.getArray()).map((v) => v / 1.7)));
    fast.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(c.getTargetNode()).setTargetPath(c.getTargetPath()).setSampler(sampler));
  }
  stand(root, 1.0);
  cuteEyes(doc, root, made);
  await doc.transform(resample(), prune({ keepLeaves: true }));
  console.log('foe_thief', total, 'tam giác');
  await write(doc, 'foe_thief.glb');
}

export async function robot() {
  const budget = { Torso: 1200, Head: 1100 };
  const { doc, root, total } = await actor('robot', (n) => budget[n] ?? 300);
  renameClips(root, { Idle: 'Robot_Idle', Walk: 'Robot_Walking', Run: 'Robot_Running', Work: 'Robot_Punch', Wave: 'Robot_Wave', Sit: 'Robot_Sitting' });
  // lưới phần cứng gắn theo node, tay gắn xương: đo cao bằng cả hai
  let lo = Infinity, hi = -Infinity;
  for (const n of root.listNodes()) {
    if (!n.getMesh() || n.getSkin()) continue;
    const m = n.getWorldMatrix();
    for (const p of n.getMesh().listPrimitives()) { const P = p.getAttribute('POSITION'); for (let i = 0; i < P.getCount(); i++) { const y = mulPoint(m, P.getElement(i, []))[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } }
  }
  stand(root, 1.5, { lo, hi });
  dress(doc, root);
  await doc.transform(resample(), prune({ keepLeaves: true }));
  console.log('crew_robot', total, 'tam giác');
  await write(doc, 'crew_robot.glb');
}

/** Mít mặc đồ của tàu: thân kem, nẹp xanh #8FD3FF, hai mắt tách thành đèn `eyeGlow` (con của node đầu). */
function dress(doc, root) {
  const cream = lin(0xe8e0cc), blue = lin(0x8fd3ff);
  for (const n of root.listNodes().filter((x) => x.getMesh())) {
    for (const p of n.getMesh().listPrimitives()) {
      const C = p.getAttribute('COLOR_0'), P = p.getAttribute('POSITION'), eyes = [], rest_ = [], m = n.getWorldMatrix(), I = p.getIndices();
      for (let t = 0; t < I.getCount(); t += 3) {
        const tri = [0, 1, 2].map((k) => I.getScalar(t + k));
        const dark = tri.every((v) => C.getElement(v, [])[0] < 0.1), y = tri.reduce((s, v) => s + mulPoint(m, P.getElement(v, []))[1], 0) / 3;
        // lông mày cũng đen nhưng nằm cao hơn mắt
        (n.getName() === 'Head' && dark && y < 1.35 ? eyes : rest_).push(...tri);
      }
      if (eyes.length) {
        const acc = accessor(doc), prim = p.clone().setIndices(acc('SCALAR', new Uint16Array(eyes)))
          .setAttribute('COLOR_0', acc('VEC3', colors(Array(C.getCount() * 3).fill(1)), true));
        p.setIndices(acc('SCALAR', new Uint16Array(rest_)));
        n.addChild(doc.createNode('eyeGlow').setMesh(doc.createMesh('eyeGlow').addPrimitive(prim)));
      }
      for (let i = 0; i < C.getCount(); i++) {
        const [r, g] = C.getElement(i, []);
        if (r > 0.45 && g < 0.45) C.setElement(i, cream); else if (r > 0.2) C.setElement(i, blue);
      }
    }
  }
}

/** Nấm Con: tròng trắng, con ngươi đen to có đốm sáng, gắn vào xương đang kéo con mắt. */
function cuteEyes(doc, root, made) {
  const node = root.listNodes().find((n) => n.getSkin()), skin = node.getSkin(), joints = skin.listJoints(), ibm = skin.getInverseBindMatrices();
  const eyes = [[], []], white = lin(0xf6f4fa);
  let bone = null;
  for (const p of node.getMesh().listPrimitives()) {
    const C = p.getAttribute('COLOR_0'), P = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
    for (let i = 0; i < C.getCount(); i++) {
      const c = C.getElement(i, []);
      if (!(c[0] > 0.18 && c[0] < 0.26 && c[2] > 0.24)) continue;
      const v = P.getElement(i, []), j = J.getElement(i, []), w = W.getElement(i, []), at = [0, 0, 0];
      j.forEach((b, k) => { if (w[k] > 0) mulPoint(joints[b].getWorldMatrix(), mulPoint(ibm.getElement(b, []), v)).forEach((x, a) => (at[a] += w[k] * x)); });
      bone ??= joints[j[w.indexOf(Math.max(...w))]];
      eyes[at[0] < 0 ? 0 : 1].push(at);
      C.setElement(i, white);
    }
  }
  const inv = invert(bone.getWorldMatrix()), acc = accessor(doc);
  const g = { pos: [], nrm: [], col: [], idx: [] };
  for (const list of eyes) {
    const lo = [0, 1, 2].map((a) => Math.min(...list.map((v) => v[a]))), hi = [0, 1, 2].map((a) => Math.max(...list.map((v) => v[a])));
    const x = (lo[0] + hi[0]) / 2, y = (lo[1] + hi[1]) / 2, r = (hi[1] - lo[1]) / 2;
    disc(g, [x, y, hi[2] - r * 0.12], r * 0.68, r * 0.45, lin(0x140e1e));
    disc(g, [x - r * 0.2, y + r * 0.26, hi[2] + r * 0.36], r * 0.2, r * 0.1, white);
  }
  const prim = doc.createPrimitive().setMaterial(node.getMesh().listPrimitives()[0].getMaterial()).setIndices(acc('SCALAR', new Uint16Array(g.idx)))
    .setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nrm))).setAttribute('COLOR_0', acc('VEC3', colors(g.col), true));
  bone.addChild(doc.createNode('pupils').setMesh(doc.createMesh('pupils').addPrimitive(prim)).setMatrix(inv));
}

/** Nắp cầu dẹt quay mặt về +Z. */
function disc(g, [x, y, z], r, deep, color) {
  const base = g.pos.length / 3, n = 12;
  g.pos.push(x, y, z + deep); g.nrm.push(0, 0, 1); g.col.push(...color);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.pos.push(x + Math.cos(a) * r, y + Math.sin(a) * r, z); g.nrm.push(Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.53); g.col.push(...color); }
  for (let i = 0; i < n; i++) g.idx.push(base, base + 1 + i, base + 1 + ((i + 1) % n));
}

/** Mẹ Gai: Green Spiky Blob cao 2,8, thêm gai lưng, sừng (node gắn vào xương thân), mắt sáng ở node `eyeGlow`. */
export async function boss(made) {
  const { doc, root } = await actor('spiky', (n) => (n.endsWith('.002') ? 180 : 2000));
  keepClips(root, FOE_CLIPS);
  stand(root, 2.45);
  await doc.transform(resample(), prune({ keepLeaves: true }));
  // xanh lục sáng hơn một bậc so với Gai thường
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const C = p.getAttribute('COLOR_0');
    for (let i = 0; i < C.getCount(); i++) { const c = C.getElement(i, []); if (c[1] > c[0] * 1.4) C.setElement(i, c.map((x) => Math.min(1, x * 2.4))); }
  }
  const joints = root.listSkins()[0].listJoints();
  const body = joints.find((j) => /^(body|torso)$/i.test(j.getName())) ?? joints.find((j) => /head/i.test(j.getName())) ?? joints[1];
  const inv = invert(body.getWorldMatrix()), acc = accessor(doc), mat = root.listMaterials()[0];
  const add = (name, g) => {
    const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', new Uint16Array(g.idx)))
      .setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nrm))).setAttribute('COLOR_0', acc('VEC3', colors(g.col), true));
    body.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setMatrix(inv));
  };
  // thân blob: tâm và bán kính ở dáng nghỉ (mét)
  const C = [0, 1.15, 0], R = 1.05, back = made.get('bossback');
  back.pos = back.pos.map((v, i) => C[i % 3] + v * R);
  add('spikes', back);
  // con mắt to sẵn có thành đèn: lòng trắng tô trắng cho game nhân màu, đồng tử vẫn đen
  const eye = root.listNodes().find((n) => n.getMesh() && n.getSkin() && n.getName().endsWith('.002'));
  eye.setName('eyeGlow');
  for (const p of eye.getMesh().listPrimitives()) {
    const c = p.getAttribute('COLOR_0');
    for (let i = 0; i < c.getCount(); i++) { const v = c.getElement(i, []); if (v[0] > 0.1) c.setElement(i, [1, 1, 1]); }
  }
  let total = 0;
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) total += p.getIndices().getCount() / 3;
  console.log('foe_boss', total, 'tam giác, xương gắn gai', body.getName());
  await write(doc, 'foe_boss.glb');
}

/** Nghịch đảo ma trận affine 4x4 (cột trước). */
function invert(m) {
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C);
  const r = [A * k, (c * h - b * i) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, (c * d - a * f) * k, C * k, (b * g - a * h) * k, (a * e - b * d) * k];
  return [r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0,
    -(r[0] * x + r[3] * y + r[6] * z), -(r[1] * x + r[4] * y + r[7] * z), -(r[2] * x + r[5] * y + r[8] * z), 1];
}
