// Chuyển động cho thú bốn chân: tư thế khai bằng góc và chỗ đặt bàn chân, chân tự giải IK nên bàn chân không bao giờ trượt vì thân nhún.
// Xương nghỉ ở góc 0 (xem _beast.py). Góc tính bằng độ: p > 0 chúi mũi xuống, y > 0 quay sang trái, r > 0 nghiêng nâng bên trái.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
export const FEET = ['handL', 'handR', 'footL', 'footR'];
const LEGS = {
  handL: ['chest', 'armL', 'foreL', null], handR: ['chest', 'armR', 'foreR', null],
  footL: ['hips', 'thighL', 'shinL', 'hockL'], footR: ['hips', 'thighR', 'shinR', 'hockR'],
};

/** Bộ xương: tên → { parent, at }, theo đúng thứ tự trong <tên>.json. */
export function skeleton(name) {
  const raw = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, `${name}.json`), 'utf8'));
  return new Map(Object.entries(raw).map(([k, [parent, ...at]]) => [k, { parent, at: V(...at) }]));
}

/** Góc xoay thế giới đưa hướng nghỉ `from` tới `to`, giữ trục ngang gần `side` để chân không vặn. */
function aim(from, to, side) {
  const basis = (d, s) => { const z = d.clone().normalize(), x = s.clone().addScaledVector(z, -s.dot(z)).normalize(); return new THREE.Matrix4().makeBasis(x, V().crossVectors(z, x), z); };
  return new THREE.Quaternion().setFromRotationMatrix(basis(to, side).multiply(basis(from, V(1)).transpose()));
}

/** Một khung: pose → góc xoay riêng của từng xương và chỗ đặt hông. pose.q: góc thế giới lấy từ clip khác (chưa cộng góc khai tay). */
export function solve(bones, pose) {
  const world = new Map(), at = new Map(), num = (k) => pose[k] ?? 0;
  const own = (b) => new THREE.Quaternion().setFromEuler(new THREE.Euler(num(`${b}.p`) * D, num(`${b}.y`) * D, num(`${b}.r`) * D, 'YXZ'));
  const leg = new Set(Object.values(LEGS).flat().filter((b) => b && b !== 'chest' && b !== 'hips').concat(FEET).filter((b) => bones.has(b)));
  for (const [b, { parent, at: rest }] of bones) {
    if (leg.has(b)) continue;
    const base = pose.q?.get(b), up = parent ? world.get(parent) : new THREE.Quaternion();
    // góc của clip gốc so với cha của nó, rồi mới tới góc khai tay
    const local = base ? (parent && pose.q.get(parent) ? pose.q.get(parent).clone().invert().multiply(base) : base.clone()) : new THREE.Quaternion();
    world.set(b, up.clone().multiply(local).multiply(own(b)));
    at.set(b, parent ? rest.clone().sub(bones.get(parent).at).applyQuaternion(up).add(at.get(parent)) : rest.clone().add(V(num('x'), num('y'), num('z'))));
  }
  for (const foot of FEET) {
    const [root, a, b, hock] = LEGS[foot], R = (k) => bones.get(k).at, up = world.get(root);
    const hip = R(a).clone().sub(R(root)).applyQuaternion(up).add(at.get(root));
    // đích bàn chân theo đất; g > 0 thì bàn chân đi theo thân (lúc nhấc bổng, lúc nằm)
    const ground = R(foot).clone().add(V(num(`${foot}.x`), num(`${foot}.y`), num(`${foot}.z`)));
    const hang = R(foot).clone().add(V(num(`${foot}.x`), num(`${foot}.y`), num(`${foot}.z`))).sub(R(root)).applyQuaternion(up).add(at.get(root));
    const goal = ground.lerp(hang, num(`${foot}.g`));
    const turn = new THREE.Quaternion().slerp(up, num(`${foot}.g`));
    const paw = turn.clone().multiply(pose.q?.get(foot) ?? new THREE.Quaternion()).multiply(own(foot));
    const side = V(1).applyQuaternion(up), last = hock ?? foot;
    let end = goal.clone();
    if (hock) end.add(R(hock).clone().sub(R(foot)).applyQuaternion(pose.q?.get(hock) ?? turn).applyAxisAngle(side, num(`${foot}.h`) * D));
    const l1 = R(b).distanceTo(R(a)), l2 = R(last).distanceTo(R(b)), d = end.clone().sub(hip);
    const len = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998);
    d.normalize(); end = hip.clone().addScaledVector(d, len);
    // gối trước gập ra sau, gối sau gập ra trước, bẹt ra ngoài theo `o`
    const out = (foot.endsWith('L') ? 1 : -1) * num(`${foot}.o`), pole = V(0, 0, hock ? 1 : -1).applyQuaternion(up).addScaledVector(side, out);
    pole.addScaledVector(d, -pole.dot(d)).normalize();
    const c = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), knee = hip.clone().addScaledVector(d, l1 * c).addScaledVector(pole, l1 * Math.sqrt(Math.max(0, 1 - c * c)));
    world.set(a, aim(R(b).clone().sub(R(a)), knee.clone().sub(hip), side));
    world.set(b, aim(R(last).clone().sub(R(b)), end.clone().sub(knee), side));
    if (hock) world.set(hock, aim(R(foot).clone().sub(R(hock)), goal.clone().sub(end), side));
    world.set(foot, paw);
    at.set(a, hip); at.set(b, knee); at.set(last, end);
    if (hock) at.set(foot, end.clone().add(R(foot).clone().sub(R(hock)).applyQuaternion(world.get(hock))));
  }
  const local = new Map();
  for (const [b, { parent }] of bones) local.set(b, parent ? world.get(parent).clone().invert().multiply(world.get(b)) : world.get(b).clone());
  const root = [...bones.keys()][0];
  return { local, at, hips: at.get(root) };
}

const ease = { s: (u) => u * u * (3 - 2 * u), l: (u) => u, i: (u) => u * u * u, o: (u) => 1 - (1 - u) ** 3, b: (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 };
/** Bảng mốc [[giây, {kênh: số}, kiểu tới mốc này]] → hàm(t) → pose. Kênh vắng ở một mốc thì giữ số của mốc trước. Kiểu: s mềm hai đầu, l đều, i tăng tốc, o hãm dần, b vọt quá rồi về. */
export function keys(list) {
  const all = [...new Set(list.flatMap(([, p]) => Object.keys(p)))], rows = [];
  for (const [t, p, e = 's'] of list) { const last = rows.at(-1)?.p ?? {}; rows.push({ t, e: ease[e], p: Object.fromEntries(all.map((k) => [k, p[k] ?? last[k] ?? 0])) }); }
  return (t) => {
    const j = rows.findIndex((r) => r.t > t);
    if (j === 0) return { ...rows[0].p };
    if (j < 0) return { ...rows.at(-1).p };
    const a = rows[j - 1], b = rows[j], u = b.e((t - a.t) / (b.t - a.t));
    return Object.fromEntries(all.map((k) => [k, a.p[k] + (b.p[k] - a.p[k]) * u]));
  };
}
/** Cộng các pose; `q` lấy của pose nào có. */
export function add(...list) {
  const out = {};
  for (const p of list) for (const [k, v] of Object.entries(p)) out[k] = k === 'q' ? v : (out[k] ?? 0) + v;
  return out;
}
export const scale = (p, k) => Object.fromEntries(Object.entries(p).map(([n, v]) => [n, n === 'q' ? v : v * k]));
/** Đặt cùng một số cho mọi bàn chân, hoặc cả chuỗi đuôi. */
export const feet = (p, list = FEET) => Object.fromEntries(list.flatMap((f) => Object.entries(p).map(([k, v]) => [`${f}.${k}`, v])));
export const tail = (n, p) => Object.fromEntries(Array.from({ length: n }, (_, i) => Object.entries(p(i + 1)).map(([k, v]) => [`tail${i + 1}.${k}`, v])).flat());

/**
 * Dáng bước tất định: bàn chân chạm đất thì lùi đều nên không trượt. beats: chân → pha chạm đất (0..1), duty: phần chu kỳ ở dưới đất,
 * stride: quãng lùi khi chạm đất (m), lift: độ nhấc. Trả hàm(u) → pose, u từ 0 tới 1 trong một chu kỳ.
 */
export function gait({ beats, duty, stride, lift, tip = 30 }) {
  return (u) => {
    const out = {};
    for (const [foot, from] of Object.entries(beats)) {
      const k = (((u - from) % 1) + 1) % 1, half = stride / 2;
      if (k < duty) { out[`${foot}.z`] = half - stride * (k / duty); continue; }
      const q = (k - duty) / (1 - duty);
      // nhịp nhấc: rời đất và chạm đất cùng tốc độ với lúc lùi, nên không khựng ở hai đầu
      const m = (-stride / duty) * (1 - duty), h = [2 * q ** 3 - 3 * q * q + 1, q ** 3 - 2 * q * q + q, -2 * q ** 3 + 3 * q * q, q ** 3 - q * q];
      out[`${foot}.z`] = h[0] * -half + h[1] * m + h[2] * half + h[3] * m;
      out[`${foot}.y`] = lift * Math.sin(Math.PI * q) ** 1.3;
      out[`${foot}.p`] = tip * Math.sin(Math.PI * Math.min(1, q * 1.25)) * (q < 0.8 ? 1 : 1);
    }
    return out;
  };
}

/** Lấy mẫu một clip thành các kênh: hông có vị trí, mọi xương có góc. Trả { name, times, pos, rot: Map(xương → số thực xyzw) }. */
export function sample(bones, { name, dur, loop, pose }, fps) {
  const n = Math.max(2, Math.round(dur * fps)), times = new Float32Array(n + 1), pos = [], rot = new Map([...bones.keys()].map((b) => [b, []])), last = new Map();
  for (let i = 0; i <= n; i++) {
    times[i] = (i / n) * dur;
    const { local, hips } = solve(bones, pose(loop && i === n ? 0 : times[i]));
    pos.push(hips.x, hips.y, hips.z);
    for (const [b, q] of local) { const p = last.get(b); if (p && p.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); last.set(b, q); rot.get(b).push(q.x, q.y, q.z, q.w); }
  }
  return { name, times, pos, rot };
}

/** Clip của một GLB khác, đọc thành pose: góc thế giới so với lúc nghỉ, và chỗ bàn chân. map: xương mình → xương nguồn. */
export class Source {
  constructor(doc) {
    this.nodes = new Map(); this.clips = new Map(doc.getRoot().listAnimations().map((a) => [a.getName(), a]));
    const build = (n) => {
      const o = new THREE.Object3D();
      o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale());
      this.nodes.set(n.getName(), { o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
      for (const c of n.listChildren()) o.add(build(c));
      return o;
    };
    this.root = new THREE.Group();
    for (const n of doc.getRoot().listScenes()[0].listChildren()) this.root.add(build(n));
    this.root.updateMatrixWorld(true);
    this.rest = new Map([...this.nodes].map(([k, { o }]) => [k, { p: o.getWorldPosition(V()), q: o.getWorldQuaternion(new THREE.Quaternion()) }]));
  }
  /** độ dài clip, giây */
  length(name) { return Math.max(...this.clips.get(name).listSamplers().map((s) => s.getInput().getMax([])[0])); }
  /** đặt bộ xương nguồn ở giây t của clip, trả hàm đọc độ lệch so với lúc nghỉ */
  at(name, t) {
    for (const { o, p, q, s } of this.nodes.values()) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
    for (const c of this.clips.get(name).listChannels()) {
      const s = c.getSampler(), T = s.getInput().getArray(), out = s.getOutput(), k = c.getTargetPath(), o = this.nodes.get(c.getTargetNode().getName()).o;
      let i = 0;
      while (i < T.length - 2 && T[i + 1] < t) i++;
      const u = T.length > 1 ? THREE.MathUtils.clamp((t - T[i]) / (T[i + 1] - T[i]), 0, 1) : 0, a = out.getElement(i, []), b = T.length > 1 ? out.getElement(i + 1, []) : a;
      if (k === 'rotation') o.quaternion.fromArray(a).slerp(new THREE.Quaternion().fromArray(b), u).normalize();
      else (k === 'translation' ? o.position : o.scale).fromArray(a).lerp(V(...b), u);
    }
    this.root.updateMatrixWorld(true);
    return { turn: (k) => this.nodes.get(k).o.getWorldQuaternion(new THREE.Quaternion()).multiply(this.rest.get(k).q.clone().invert()), shift: (k) => this.nodes.get(k).o.getWorldPosition(V()).sub(this.rest.get(k).p) };
  }
}
