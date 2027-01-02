// Hình của vỏ rừng: cây rìa, cổng, cửa rễ, lối ra lấy từ forest.glb; bụi, đá, cỏ cây thấp dựng bằng code. Mọi nơi lấy hình qua `wood(tên)`.
// Hình tô trắng xám thì màu thật do bảng `LOOKS[..].wild` nhân vào từng món; cổng, cửa, lối ra mang màu sẵn.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { blob, cyl, merge, place } from '@hub/core/render/geometry.ts';
import { loadSolids } from './assets.ts';
import { barked, fernClump, mossy, puff, soften, softenParts, stone, type Lobe } from './foliage.ts';
import { DETAIL, LOW_WALL } from './cutaway.ts';

const W = 0xffffff;
/** độ cao đặt các phần `*_over`: trên mức cắt 1 m thì chỗ cắt đứng yên khi cây đung đưa (`lowerVert`) */
export const OVER = LOW_WALL + 1;
/** riêng hang cọp: gốc phần trên nằm trong lòng phần dưới, nên lúc đang hạ dở nó lún vào đá chứ không lơ lửng */
export const DEN_OVER = 0.6;
/** đèn lồng trên cọc: lấy hình ở camp.glb (trang nào cũng đã nạp) để tầng rừng khỏi cần kit.glb */
export const LANTERN = 'hall/lantern_standing', LANTERN_NODE = 'hall_lantern_standing';
/** chỏm đá khi hang hạ: màu, và mức cắt thấp nhất */
const CRAG = { tone: new THREE.Color(0x9aa2ab), cut: 0.55 };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** sáng dần từ mặt dưới lên mặt trên, cho khối lá ra khối dù nắng phẳng */
function lit(g: THREE.BufferGeometry, lo: number, hi: number): THREE.BufferGeometry {
  const n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < n.count; i++) { const k = lo + (hi - lo) * (n.getY(i) * 0.5 + 0.5); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return g;
}
/** cành, rễ: các khúc nối nhau, thon dần */
function limb(pts: THREE.Vector3[], r0: number, r1: number, hex: number, seg = 5): THREE.BufferGeometry[] {
  return pts.slice(1).map((b, i) => {
    const a = pts[i], n = pts.length - 1, d = b.clone().sub(a), g = cyl(r0 + ((r1 - r0) * (i + 1)) / n, r0 + ((r1 - r0) * i) / n, d.length() * 1.06, seg, hex, 0.16, i < n - 1);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  });
}
const SHRUB: Lobe[] = [[0, 0.28, 0, 0.55], [0.5, 0.2, 0.2, 0.42], [-0.4, 0.18, -0.3, 0.44]];
const BUSH: Lobe[] = [[-0.55, 0.42, 0.1, 0.62], [0.5, 0.46, -0.08, 0.66], [0, 0.5, 0.25, 0.6], [0.02, 0.4, -0.5, 0.5]];
/** chùm lá của một cụm tán lớn. Hình dựng một lần rồi giữ, nên đổi mức giữa chừng thì tải lại trang mới đổi số lá */ const tuft = () => (DETAIL.grass >= 1 ? { budget: 320, leaves: 190, size: 0.2 } : { budget: 140, leaves: 60, size: 0.26 });
/** tán của cây rìa, gốc dời về tâm tán */
const top = (k: number) => { const t = TREES[k - 1]; return model(`edge${k}_top`).translate(-t.x, -t.y, -t.z); };
const SHAPES: Record<string, () => THREE.BufferGeometry> = {
  // cây rìa: thân ở (0,0,0), tán dời gốc về tâm của nó để co lại đúng chỗ khi hạ
  ...Object.fromEntries([1, 2, 3].flatMap((k) => [[`edge${k}`, () => part(`edge${k}`, false)], [`edge${k}_over`, () => part(`edge${k}`, true)], [`edge${k}_top`, () => soften(top(k), { budget: 0, leaves: 0, size: 0.55 })], /** cây gần sân */ [`edge${k}_top_lush`, () => soften(top(k), { budget: 70, leaves: 34, size: 0.5 })]])),
  // tầng thấp, không có hộp chắn
  // bản thường cho bụi ở xa và chỗ dựng hàng loạt, `_lush` cho bụi gần sân
  shrub: () => puff(SHRUB, 21, { flat: 0.85, detail: [1, 0], leaves: 10, size: 0.34 }),
  shrub_lush: () => puff(SHRUB, 21, { flat: 0.85, detail: [1, 0, 0], leaves: 40, size: 0.26 }),
  fern: () => fernClump(4), fern_lush: () => fernClump(6),
  pebble: () => mossy(merge([place(stone(0.34, 1, 31, [1.2, 0.75, 1]), 0, 0.1, 0), place(stone(0.2, 0, 32), 0.42, 0.06, 0.16)]), 0.32),
  shroom: () => lit(merge([[0, 0, 0.3, 1], [0.26, 0.1, 0.2, 0.7], [-0.16, 0.22, 0.16, 0.6]].flatMap(([x, z, h, s]) => [place(cyl(0.05, 0.07, h, 5, W), x, h / 2, z), place(cyl(0.02, 0.19, 0.14, 7, W), x, h + 0.04, z, 0, [s, 1, s])])), 0.8, 1.15),
  // vật có hộp chắn: vừa khít hộp x ±1, z ±1, cao 1
  bush: () => puff(BUSH, 41, { flat: 0.86, detail: [2, 1], leaves: 70, size: 0.28 }),
  rock: () => mossy(merge([place(stone(0.85, 2, 42, [0.92, 0.72, 1.02]), -0.22, 0.34, 0, 0.4), place(stone(0.5, 1, 43, [0.9, 0.8, 1.2]), 0.62, 0.22, 0.2, 1)]), 0.95),
  boulder: () => mossy(merge([place(stone(0.98, 2, 44, [1.05, 0.66, 1.05]), 0, 0.42, 0, 0.3), place(stone(0.5, 1, 45), 0.45, 0.2, 0.55)]), 1.05),
  log: () => merge([lit(place(cyl(0.9, 0.95, 2.05, 8, W, 0.16), 0, 0.5, 0, 0, [0.52, 1, 1], 0, Math.PI / 2), 0.65, 1.12)]),
  stump: () => lit(merge([cyl(0.72, 0.86, 1, 8, W, 0.14).translate(0, 0.5, 0), place(cyl(0.6, 0.6, 0.04, 8, 0xfff0c8), 0, 1.01, 0), ...[0.4, 1.9, 3.6, 5.1].flatMap((a) => limb([V(Math.sin(a) * 0.6, 0.4, Math.cos(a) * 0.6), V(Math.sin(a) * 1.15, -0.05, Math.cos(a) * 1.15)], 0.28, 0.1, W, 4))]), 0.7, 1.1),
  // trụ hai bên lối: gốc to gãy ngang, có rễ
  post: () => lit(merge([...limb([V(0, -0.2, 0), V(0.05, 1.6, 0.04), V(-0.06, 3, 0)], 0.62, 0.4, W, 7), ...[0, 1.3, 2.5, 3.8, 5].flatMap((a) => limb([V(Math.sin(a) * 0.35, 0.8, Math.cos(a) * 0.35), V(Math.sin(a) * 1.05, -0.06, Math.cos(a) * 1.05)], 0.26, 0.08, W, 4)), ...limb([V(-0.1, 2.9, 0.1), V(-0.22, 3.5, 0.18)], 0.16, 0.02, W, 4), ...limb([V(0.16, 2.9, -0.1), V(0.24, 3.3, -0.12)], 0.14, 0.02, W, 4)]), 0.65, 1.12),
  // phần trên đầu của cổng, khung cửa, lối ra tách riêng, gốc ở OVER: món có gốc trên 0,5 m thì co mất khi hạ, chứ không bẹp thành tấm ván chắn lối
  gate: () => part('gate', false), gate_over: () => merge([softenParts(part('gate', true), tuft()), lamp(model('gate_glow')).translate(0, -OVER, 0)]),
  roots_frame: () => part('roots_frame', false), roots_frame_over: () => softenParts(part('roots_frame', true), tuft()),
  exit: () => part('exit', false), exit_over: () => part('exit', true),
  /** đá bịt hang, màu sẵn vì không đi qua bảng màu của tầng */ den_rock: () => { const g = wood('boulder').clone(), c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.36, c.getY(i) * 0.42, c.getZ(i) * 0.42); return g; },
  hut: () => part('hut', false), hut_over: () => part('hut', true),
  // miệng hang có mắt sáng
  den: () => merge([crag('den', false), ...mounds('den')]), den_over: () => merge([crag('den', true), lamp(model('den_glow')).translate(0, -DEN_OVER, 0)]),
  // mâm cúng trước bếp: lá chuối, tảng thịt, bát cơm, ba nén nhang
  offering: () => merge([place(cyl(0.62, 0.66, 0.1, 9, 0x6a4a30, 0.12), 0, 0.05, 0), place(cyl(0.5, 0.52, 0.03, 8, 0x5c8a4a, 0.1), 0, 0.115, 0), place(blob(0.3, 1, 0xa8503c, rng(61), 0.14, 0.1), -0.1, 0.24, 0.04, 0.4, [1.15, 0.62, 0.8]), place(cyl(0.035, 0.035, 0.42, 5, 0xf0e6d0), 0.26, 0.28, 0.06, 0, [1, 1, 1], 0, 1.1), place(cyl(0.15, 0.09, 0.13, 8, 0xe8e2d4), 0.2, 0.19, -0.26), place(blob(0.13, 1, 0xffffff, rng(62), 0.06), 0.2, 0.27, -0.26, 0, [1, 0.6, 1]), ...[-0.08, 0, 0.08].map((x) => place(cyl(0.012, 0.012, 0.5, 4, 0xb03828), -0.3 + x, 0.36, -0.3, 0, [1, 1, 1], 0, x * 1.4))]),
  tree_top: () => softenParts(model('tree_top'), tuft(), true),
  ...Object.fromEntries(['bone', 'blade', 'kitchen', 'kitchen_glow', 'roots_l', 'roots_r', 'exit_block', 'exit_glow', 'tree_stump', 'tree_trunk', 'tree_crack', 'notch', 'notch_glow', 'thorn', LANTERN_NODE].map((k) => [k, () => model(k)])),
};
let glb = new Map<string, THREE.BufferGeometry>();
/** Nạp forest.glb; Stage chờ xong mới dựng tầng rừng. */
export async function loadWood(): Promise<void> {
  const [wood, camp] = await Promise.all([loadSolids('forest'), loadSolids('camp')]), lamp = camp.get(LANTERN_NODE);
  glb = lamp ? new Map(wood).set(LANTERN_NODE, lamp) : wood;
}
function model(name: string): THREE.BufferGeometry {
  const g = glb.get(name);
  if (!g) throw new Error(`Thiếu hình ${name} trong forest.glb`);
  return g.index ? g.toNonIndexed() : g.clone();
}
/** vân gỗ của mặt cắt: cách tâm bao nhiêu phần, sáng tối; vòng ngoài cùng là vỏ */
const RINGS = [[0, 0.7], [0.3, 1.15], [0.36, 0.72], [0.6, 1.2], [0.67, 0.78], [0.86, 1.25], [0.9, 0.5], [1, 0.4]] as const, /** đồ đóng bằng ván thì cắt ra một màu */ PLAIN = [[0, 1], [1, 1]] as const;
/** Nửa dưới (có mặt cắt bịt kín) hay nửa trên của model, cắt phẳng ở mức tường hạ. log: thân cây, mặt cắt có vân gỗ. Bóp thẳng cả thân cong xuống mức đó thì mặt cắt rách thành mảnh. */
function part(name: string, over: boolean, log = true): THREE.BufferGeometry {
  const g = name.startsWith('edge') ? barked(model(name)) : model(name), at = [g.attributes.position, g.attributes.normal, g.attributes.color], H = LOW_WALL - 0.002, rows: number[][] = [], ring: number[][] = [];
  const side = (v: number[]) => (over ? v[1] - H : H - v[1]);
  for (let i = 0; i < at[0].count; i += 3) {
    const tri = [0, 1, 2].map((k) => at.flatMap((a) => [a.getX(i + k), a.getY(i + k), a.getZ(i + k)])), poly: number[][] = [];
    tri.forEach((a, k) => {
      const b = tri[(k + 1) % 3], da = side(a), db = side(b);
      if (da >= 0) poly.push(a);
      if (da * db < 0) { const t = da / (da - db), m = a.map((v, c) => v + (b[c] - v) * t); poly.push(m); ring.push(m); }
    });
    for (let k = 2; k < poly.length; k++) rows.push(poly[0], poly[k - 1], poly[k]);
  }
  // mỗi chân một mặt cắt: gom các điểm nằm gần nhau rồi quạt quanh tâm, nhô lên đúng mức để nhận màu mặt cắt (`vCap`)
  while (!over && ring.length) {
    const leg = [ring.pop()!];
    for (const a of leg) for (let k = ring.length - 1; k >= 0; k--) if (Math.hypot(ring[k][0] - a[0], ring[k][2] - a[2]) < 0.5) leg.push(...ring.splice(k, 1));
    const cx = leg.reduce((t, v) => t + v[0], 0) / leg.length, cz = leg.reduce((t, v) => t + v[2], 0) / leg.length, top = ([x, , z]: number[], [f, tone]: readonly [number, number]) => [cx + (x - cx) * f, LOW_WALL + 0.002, cz + (z - cz) * f, 0, 1, 0, 0.5 * tone, 0.36 * tone, 0.22 * tone];
    leg.sort((a, b) => Math.atan2(b[2] - cz, b[0] - cx) - Math.atan2(a[2] - cz, a[0] - cx));
    // hai tam giác kề nhau cùng ghi một điểm của đường cắt: giữ cả hai thì nửa số mặt là mặt rỗng
    const rim = leg.filter((a, k) => { const b = leg[(k + 1) % leg.length]; return Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.002; }), bands = log ? RINGS : PLAIN;
    rim.forEach((a, k) => { const b = rim[(k + 1) % rim.length]; for (let i = 1; i < bands.length; i++) { const q = bands[i - 1], r = bands[i]; if (i > 1) rows.push(top(a, q), top(b, r), top(b, q)); rows.push(top(a, q), top(a, r), top(b, r)); } });
  }
  const out = new THREE.BufferGeometry();
  ['position', 'normal', 'color'].forEach((k, c) => out.setAttribute(k, new THREE.Float32BufferAttribute(rows.flatMap((v) => v.slice(c * 3, c * 3 + 3)), 3)));
  return over ? out.translate(0, -OVER, 0) : out;
}
/** Hang cọp là nhiều tảng đá chồng nhau, một mặt phẳng cắt ngang cả cụm thì hở ruột (`part` chỉ bịt được từng chân rời). Ở đây cắt từng tảng ở dưới mức hạ một chút rồi khép bằng chỏm đá thấp: hạ xuống còn một cụm đá đặc, chưa hạ thì chỏm nằm khuất trong tảng. */
function crag(name: string, over: boolean, tone = CRAG.tone): THREE.BufferGeometry {
  const g = model(name), data = [g.attributes.position, g.attributes.normal, g.attributes.color], rows: number[][] = [];
  const verts = Array.from({ length: data[0].count }, (_, i) => data.flatMap((a) => [a.getX(i), a.getY(i), a.getZ(i)])), up = new Map<string, string>();
  const root = (k: string): string => { let r = k; while (up.get(r)! !== r) r = up.get(r)!; up.set(k, r); return r; }, keys = verts.map((v) => v.slice(0, 3).map((c) => Math.round(c * 500)).join());
  for (const k of keys) up.set(k, k);
  for (let i = 0; i < keys.length; i += 3) { up.set(root(keys[i]), root(keys[i + 1])); up.set(root(keys[i + 1]), root(keys[i + 2])); }
  const rocks = new Map<string, number[][][]>();
  for (let i = 0; i < keys.length; i += 3) { const k = root(keys[i]), list = rocks.get(k) ?? []; list.push([verts[i], verts[i + 1], verts[i + 2]]); rocks.set(k, list); }
  let seed = 70;
  for (const tris of rocks.values()) {
    // mỗi tảng một hạt riêng: hai lần gọi cho phần dưới và phần trên phải ra cùng mức cắt
    const rand = rng(++seed), whole = tris.flat(), span = (c: number) => Math.max(...whole.map((v) => v[c])) - Math.min(...whole.map((v) => v[c])), peak = Math.max(...whole.map((v) => v[1]));
    // hòn thấp hơn mức hạ thì để nguyên; vết cào, răng đá, cỏ rủ quá mảnh và khối tối của miệng hang thì đi hẳn theo phần trên
    if (peak < LOW_WALL || Math.max(span(0), span(2)) < 1 || whole.every((v) => v[6] + v[7] + v[8] < 0.1)) { if (over === peak >= LOW_WALL) rows.push(...whole); continue; }
    const H = CRAG.cut + rand() * 0.15, ring: number[][] = [];
    // phần trên chờm xuống 2 cm để mép chỏm không lộ thành đường kẻ
    const sign = over ? 1 : -1, at = over ? H - 0.02 : H;
    for (const tri of tris) {
      const poly: number[][] = [];
      tri.forEach((a, k) => {
        const b = tri[(k + 1) % 3], da = (a[1] - at) * sign, db = (b[1] - at) * sign;
        if (da >= 0) poly.push(a);
        if (da * db < 0) { const m = a.map((v, c) => v + ((b[c] - v) * da) / (da - db)); poly.push(m); ring.push(m); }
      });
      for (let k = 2; k < poly.length; k++) rows.push(poly[0], poly[k - 1], poly[k]);
    }
    if (over) continue;
    const mx = ring.reduce((t, v) => t + v[0], 0) / ring.length, mz = ring.reduce((t, v) => t + v[2], 0) / ring.length, turn = (v: number[]) => Math.atan2(v[2] - mz, v[0] - mx);
    ring.sort((a, b) => turn(b) - turn(a));
    const rim = ring.filter((v, i) => i === 0 || Math.hypot(v[0] - ring[i - 1][0], v[2] - ring[i - 1][2]) > 0.005), n = Math.min(7, rim.length), top = LOW_WALL - 0.02 - rand() * 0.06, tip = [mx + (rand() - 0.5) * 0.2, top, mz + (rand() - 0.5) * 0.2];
    const inner = Array.from({ length: n }, (_, i) => { const v = rim[Math.floor(((i + 0.5) * rim.length) / n)], k = 0.6; return [mx + (v[0] - mx) * k, H + (top - H) * (0.7 + rand() * 0.22), mz + (v[2] - mz) * k]; });
    const face = (...p: number[][]) => {
      const [a, b, c] = p.map((v) => V(v[0], v[1], v[2])), up = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), k = 0.9 + rand() * 0.2;
      for (const v of p) rows.push([v[0], v[1], v[2], up.x, up.y, up.z, tone.r * k, tone.g * k, tone.b * k]);
    };
    rim.forEach((a, i) => {
      const j = (i + 1) % rim.length, s = Math.floor((i * n) / rim.length), t = Math.floor((j * n) / rim.length);
      face(a, rim[j], inner[s]);
      if (s !== t) { face(rim[j], inner[t], inner[s]); face(inner[s], inner[t], tip); }
    });
  }
  const out = new THREE.BufferGeometry();
  ['position', 'normal', 'color'].forEach((k, c) => out.setAttribute(k, new THREE.Float32BufferAttribute(rows.flatMap((v) => v.slice(c * 3, c * 3 + 3)), 3)));
  return over ? out.translate(0, -DEN_OVER, 0) : out;
}
/** Ụ đá phủ rêu lấp miệng hang khi hang hạ, màu lấy ở nóc để vẫn đọc ra cái hang đó. Chưa hạ thì cả ba ụ nằm khuất trong miệng hang và tảng sau. */
function mounds(name: string): THREE.BufferGeometry[] {
  const g = model(name), p = g.attributes.position, c = g.attributes.color, rand = rng(83);
  let top = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > p.getY(top)) top = i;
  const moss = new THREE.Color(c.getX(top), c.getY(top), c.getZ(top)), tone = new THREE.Color();
  return ([[0, 0.28, -0.12, 1.55, 0.68, 0.84], [-1.15, 0.72, -1.15, 0.75, 0.27, 0.6], [1.2, 0.7, -1.2, 0.65, 0.27, 0.55]] as const).map(([x, y, z, rx, ry, rz]) => {
    const m = place(blob(1, 1, W, rand, 0.1, 0), x, y, z, 0, [rx, ry, rz]), n = m.attributes.normal, d = m.attributes.color;
    for (let i = 0; i < d.count; i += 3) { tone.copy(n.getY(i) > 0.55 ? moss : CRAG.tone).multiplyScalar((n.getY(i) > 0.55 ? 1.35 : 1) * (0.88 + rand() * 0.24)); for (let k = i; k < i + 3; k++) d.setXYZ(k, tone.r, tone.g, tone.b); }
    return m;
  });
}
/** tô sáng quá 1 để tự phát sáng trong vật liệu thường */
function lamp(g: THREE.BufferGeometry): THREE.BufferGeometry { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 2.4, c.getY(i) * 2.4, c.getZ(i) * 2.4); return g; }
/** Nanh Cọp kèm phần tự sáng, treo trên người chơi; nạp riêng vì nhân vật dựng song song với tầng */
let fang: THREE.BufferGeometry | null = null;
export async function fangGeo(): Promise<THREE.BufferGeometry> {
  await loadWood();
  return (fang ??= merge([model('fang'), lamp(model('fang_glow'))]));
}
const made = new Map<string, THREE.BufferGeometry>();
/** Cho mượn hình của một file model riêng của tầng. `_tall` đặt gốc ở 0,6 m để cả bụi biến mất khi hạ. */
export function lend(name: string, g: THREE.BufferGeometry): void {
  if (made.has(name)) return;
  const own = g.toNonIndexed(); if (name.includes('_tall')) own.translate(0, -TALL_Y, 0);
  made.set(name, own);
}
/** Tán cây của model riêng từng tầng, làm mềm như tán rừng; (x, y, z) là tâm tán và thành gốc mới. Hoa, lá đỏ sáng màu nên lá phải nhỏ, to thì trông như mảnh vỡ. */
const crown = (g: THREE.BufferGeometry, x: number, y: number, z: number, lush: boolean): THREE.BufferGeometry => soften((g.index ? g.toNonIndexed() : g.clone()).translate(-x, -y, -z), lush ? { budget: 160, leaves: 90, size: 0.26 } : { budget: 0, leaves: 0, size: 0 });
/** Như `lend`, cho tán của cây rìa: kèm bản rậm cho cây gần sân. */
export function lendCrown(name: string, g: THREE.BufferGeometry, x: number, y: number, z: number): void {
  if (made.has(name)) return;
  made.set(name, crown(g, x, y, z, false)); SHAPES[`${name}_lush`] = () => crown(g, x, y, z, true);
}
/** Như `lend`, cho món cao hơn 1 m: cắt đôi như đồ trong forest.glb. hung: món treo, để nguyên khối và co mất khi hạ. log: thân cây. */
export function lendTall(name: string, g: THREE.BufferGeometry, hung = false, log = false): void {
  if (made.has(name)) return;
  if (hung) { lend(name, g); return; }
  glb.set(name, g); made.set(name, part(name, false, log)); made.set(`${name}_over`, part(name, true));
}
/** Như `lendTall`, cho cụm đá nhiều tảng chồng nhau (gốc phần trên ở `DEN_OVER`): cắt từng tảng như hang cọp, hạ xuống thì còn cụm đá thấp chứ không lộ nắp cắt màu gỗ. tone: màu chỏm, nên gần màu đá để lúc hạ dở không hiện thành viền. */
export function lendCrag(name: string, g: THREE.BufferGeometry, tone: THREE.Color): void {
  if (made.has(name)) return;
  glb.set(name, g); made.set(name, crag(name, false, tone)); made.set(`${name}_over`, crag(name, true, tone));
}
/** Hình theo tên, dựng một lần rồi dùng chung mọi tầng. */
export function wood(name: string): THREE.BufferGeometry {
  let g = made.get(name);
  if (!g) { const f = SHAPES[name]; if (!f) throw new Error(`Không có hình rừng ${name}`); made.set(name, (g = f())); g.deleteAttribute('uv'); }
  return g;
}
/** gốc của bụi tre đặt cao chừng này (m) để cả bụi co mất khi hạ */ export const TALL_Y = 0.6;
/** cây rìa: thân, tán, tâm tán so với gốc, bán kính tán (m), hệ số cỡ. Số đo từ forest.glb; đổi model thì đo lại */
export const TREES = [
  { trunk: 'edge1', crown: 'edge1_top', x: -0.09, y: 5, z: -0.08, r: 2.32, k: 1 }, { trunk: 'edge2', crown: 'edge2_top', x: -0.14, y: 5, z: -0.11, r: 3.42, k: 1 },
  { trunk: 'edge3', crown: 'edge3_top', x: 0.3, y: 5, z: 0.01, r: 3.7, k: 1 }, /** cây non */ { trunk: 'edge1', crown: 'edge1_top', x: -0.09, y: 5, z: -0.08, r: 2.32, k: 0.42 },
  // bụi tre của tầng làng: một khối, không thân riêng
  { trunk: '', crown: 'bamboo_tall_a', x: 0, y: TALL_Y, z: 0, r: 2.45, k: 1 }, { trunk: '', crown: 'bamboo_tall_b', x: 0, y: TALL_Y, z: 0, r: 2.25, k: 1 },
  /** anh đào của fair.glb, đã tô màu thật */ { trunk: 'sakura', crown: 'sakura_crown', x: 0.02, y: 4.13, z: -0.05, r: 2.75, k: 1 },
  // đèo: thông, phong lá đỏ (pass.glb, `lendPass`), thông non
  { trunk: 'pine', crown: 'pine_top', x: -0.18, y: 4.1, z: 0, r: 1.75, k: 1 }, { trunk: 'maple', crown: 'maple_top', x: -0.05, y: 3.9, z: -0.11, r: 2.45, k: 0.9 }, { trunk: 'pine', crown: 'pine_top', x: -0.18, y: 4.1, z: 0, r: 1.75, k: 0.55 },
] as const;
