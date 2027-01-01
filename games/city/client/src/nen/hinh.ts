// Kho hình của cây, đồ vỉa hè, đá, thuyền cho bản đồ cảng: mỗi món vài bậc xa gần, đóng gói sẵn trong Worker để luồng chính chỉ việc chép lên GPU.
import { rng } from '@hub/core/math.ts';
import { pack as packGeo } from '../build/kit.ts';
import { prop, type Style } from '../build/props.ts';
import { K, Mesh, lin, mul, pack, type Packed, type V3 } from './luoi.ts';
import { IRON, STEEL, ball, clump, rod } from './mon.ts';
import { bin, hydrant, lampFar, lampPost, lantern, mailbox, meter, news, parkBench, treePit } from './via-he.ts';
import { treeSet } from './trees.ts';

/** `edge[i]`: bậc i dùng tới quãng này, mét; quá bậc cuối thì thôi vẽ. `cast`: bậc đổ bóng, -1 là không đổ. */
export interface Shape { name: string; lods: Packed[]; edge: number[]; cast: number; /** tan được khi che chỗ đang nhìn */ leafy: boolean; /** cành trơ mùa đông, cùng số bậc */ bare?: Packed[]; /** thêm tên khác cho cùng hình, dùng quãng ngắn hơn */ also?: { name: string; edge: number[]; cast: number } }
const LEAF = 13, GLOW = 3;
/** lưới của skyline sang loại mặt của mình: lá là 13 (alpha 0,5 là cục lá mép răng cưa), đèn là 3 */
export function shape(m: Mesh, leafy = false): Packed { const p = pack([m]); for (let i = 0; i < p.tag.length; i += 4) { const k = p.tag[i + 3], a = p.tag[i + 1]; p.tag[i] = 0; p.tag[i + 1] = 255; p.tag[i + 2] = leafy ? 63 : 15; p.tag[i + 3] = leafy && a > 60 ? LEAF : k === K.glow ? GLOW : 0; p.col[i + 3] = leafy ? a * 257 : 0; if (k === K.glass) { p.col[i] = p.col[i] >> 1; } } return p; }

function boulder(seed: number, fine: boolean): Mesh { const g = new Mesh(), k = rng(seed * 13 + 3), C = lin(0x8f8c86); clump(g, [0, 0.1, 0], [1.05 + k() * 0.4, 0.72 + k() * 0.2, 0.95 + k() * 0.3], fine, mul(C, 0.95 + k() * 0.15), k, [0, 0.1, 0]); return g; }
/** cọc buộc tàu đầu nấm */ function bollard(): Mesh { const g = new Mesh(), C = lin(0x3a3f42); g.tube(0, 0, 0, 0.08, 0.3, 0.3, 8, C); g.tube(0, 0, 0.08, 0.5, 0.16, 0.15, 8, C, false); g.tube(0, 0, 0.5, 0.66, 0.26, 0.22, 8, C); return g; }
/** hàng trên bến: thùng gỗ, bao, thùng phuy, lồng tôm */
function cargo(seed: number): Mesh { const g = new Mesh(), k = rng(seed * 7 + 1), W = lin(0xb08c5e); let x = -0.9; for (let i = 0; i < 3; i++) { const w = 0.7 + k() * 0.3, h = 0.6 + k() * 0.35, z = (k() - 0.5) * 0.5, c = mul(W, 0.8 + k() * 0.35); g.box(x, x + w, 0, h, z - w / 2, z + w / 2, c, 'xXYzZ'); for (const e of [0.05, h - 0.05]) g.box(x - 0.02, x + w + 0.02, e - 0.05, e + 0.05, z - w / 2 - 0.02, z + w / 2 + 0.02, mul(c, 0.75), 'xXzZ'); if (k() < 0.5) g.box(x + 0.08, x + w - 0.1, h, h + 0.5, z - w / 2 + 0.1, z + w / 2 - 0.1, mul(W, 0.95), 'xXYzZ'); x += w + 0.08; } for (let i = 0; i < 2; i++) { const z = 0.75 + (i ? 0.62 : 0), c = lin([0x3f6e9a, 0xa8443a, 0x4f7a5a][(seed + i) % 3]); g.tube(i * 0.2 - 0.5, z, 0, 0.88, 0.29, 0.29, 10, c); } return g; }
/** trạm xe buýt: mái, lưng kính, ghế, cột biển. Lưng quay về -z, mở về +z (lòng đường) */
function shelter(): Mesh { const g = new Mesh(), F = lin(0x39434a), G = lin(0x8fb3bd); for (const x of [-1.9, 1.9]) { g.box(x - 0.05, x + 0.05, 0, 2.4, -0.62, -0.52, F, 'xXzZ'); g.box(x - 0.05, x + 0.05, 0, 2.4, 0.42, 0.52, F, 'xXzZ'); g.box(x - 0.02, x + 0.02, 0.35, 2.1, -0.5, 0.4, G, 'xX'); } g.box(-1.9, 1.9, 0.35, 2.1, -0.59, -0.56, G, 'zZ'); for (const y of [0.33, 1.2, 2.1]) g.box(-1.9, 1.9, y - 0.03, y + 0.03, -0.61, -0.54, F, 'YyzZ'); g.box(-2.15, 2.15, 2.4, 2.52, -0.75, 0.78, F, 'xXYyzZ'); g.box(-2.15, 2.15, 2.36, 2.41, 0.72, 0.79, [1, 0.86, 0.6], 'yZ', K.glow); g.box(-1.3, 0.7, 0.42, 0.48, -0.42, -0.05, lin(0x9b7148), 'xXYyzZ'); for (const x of [-1.1, 0.5]) g.box(x - 0.04, x + 0.04, 0, 0.42, -0.36, -0.12, F, 'xXzZ'); g.box(1.5, 1.86, 0.5, 1.95, -0.54, -0.5, lin(0xe9e4d6), 'Z'); rod(g, [2.6, 0, 0.5], [2.6, 2.9, 0.5], 0.04, 0.04, 6, STEEL); g.box(2.3, 2.9, 2.35, 2.95, 0.48, 0.52, lin(0x2f6fb0), 'xXYyzZ'); g.box(2.38, 2.82, 2.5, 2.8, 0.52, 0.525, lin(0xf4f1ea), 'Z'); return g; }
function shelterFar(): Mesh { const g = new Mesh(), F = lin(0x39434a); g.box(-2.15, 2.15, 2.4, 2.52, -0.75, 0.78, F, 'xXYyzZ'); g.box(-1.9, 1.9, 0, 2.4, -0.6, -0.55, lin(0x8fb3bd), 'zZ'); for (const x of [-1.9, 1.9]) g.box(x - 0.05, x + 0.05, 0, 2.4, 0.42, 0.52, F, 'xXzZ'); return g; }
function post(h: number, c: V3): Mesh { const g = new Mesh(); g.box(-0.1, 0.1, 0, h, -0.1, 0.1, c, 'xXYzZ'); return g; }
/** lan can ven kè, một nhịp 3 m dọc trục x */
function rail(): Mesh { const g = new Mesh(); for (const x of [-1.5, 0]) { g.box(x - 0.045, x + 0.045, 0, 1.06, -0.045, 0.045, IRON, 'xXYzZ'); ball(g, x, 1.1, 0, 0.07, 0.07, 0.07, IRON); } for (const y of [0.3, 0.62, 0.98]) g.box(-1.5, 1.5, y - 0.022, y + 0.022, -0.022, 0.022, IRON, 'YyzZ'); return g; }
function railFar(): Mesh { const g = new Mesh(); for (const y of [0.55, 0.98]) g.box(-1.5, 1.5, y - 0.035, y + 0.035, -0.02, 0.02, IRON, 'YzZ'); return g; }
/** tường đá khô bờ ruộng, một khúc 4,2 m dọc trục x; gần thì từng hòn, xa thì một luống gồ ghề */
function stoneWall(fine: number): Mesh { const g = new Mesh(), k = rng(17), C = lin(0x99958d); if (fine < 2) { if (!fine) g.box(-2.15, 2.15, -0.1, 0.54, -0.24, 0.24, mul(C, 0.74), 'YzZ'); else for (let i = 0; i < 6; i++) clump(g, [-1.75 + i * 0.7, 0.24 + k() * 0.1, (k() - 0.5) * 0.1], [0.44, 0.36, 0.3], false, mul(C, 0.68 + k() * 0.36), k, [-1.75 + i * 0.7, 0, 0]); return g; } g.box(-2.1, 2.1, -0.1, 0.5, -0.2, 0.2, mul(C, 0.35), 'YzZxX'); for (let r = 0; r < 3; r++) for (let x = -2.1 + (r % 2) * 0.25; x < 2.05; ) { const w = 0.34 + k() * 0.42, h = 0.17 + k() * 0.09; clump(g, [x + w / 2, 0.1 + r * 0.24, (k() - 0.5) * 0.12], [w * 0.62, h, 0.36 - r * 0.05], false, mul(C, 0.72 + k() * 0.5), k, [x + w / 2, 0, 0]); x += w; } return g; }
/** bó hoa, bụi thấp ở dải cỏ */
function shrub(seed: number): Mesh { const g = new Mesh(), k = rng(seed * 5 + 2), C = lin([0x6f9450, 0x5f8a58, 0x86985c][seed % 3]); for (let i = 0; i < 4; i++) clump(g, [(k() - 0.5) * 0.9, 0.34 + k() * 0.16, (k() - 0.5) * 0.7], [0.5 + k() * 0.2, 0.42 + k() * 0.1, 0.48 + k() * 0.2], false, mul(C, 0.9 + k() * 0.2), k, [0, 0.2, 0], 0.5); return g; }

/** hình nướng sẵn trong assets/cang/thuyen.{json,bin} (tools/bake-thuyen.mjs) */
export interface Baked { name: string; edge: number[]; cast: number; leafy: boolean; lods: { n: number; i: number; pos: number; nor: number; col: number; tag: number; idx: number; ball: [number, number, number, number] }[] }
export const baked = (list: Baked[], b: ArrayBuffer): Shape[] => list.map((s) => ({ name: s.name, edge: s.edge, cast: s.cast, leafy: s.leafy, lods: s.lods.map((l) => ({ pos: new Float32Array(b, l.pos, l.n * 3), nor: new Int8Array(b, l.nor, l.n * 4), col: new Uint16Array(b, l.col, l.n * 4), tag: new Uint8Array(b, l.tag, l.n * 4), idx: new Uint32Array(b, l.idx, l.i), ball: l.ball })) }));

export function shapes(st: Style): Shape[] {
  const out: Shape[] = [], add = (name: string, ms: Mesh[], edge: number[], cast = ms.length - 1, leafy = false) => { out.push({ name, lods: ms.map((m) => shape(m, leafy)), edge, cast, leafy }); };
  treeSet().forEach((t, i) => { add(`cay${i}`, t.summer, [9, 24, 62, 135, 330, 2600], 4, true); const c = out[out.length - 1]; if (t.winter !== t.summer) c.bare = t.winter.map((m) => shape(m, true)); c.also = { name: `ria${i}`, edge: [5, 13, 32, 72, 330, 1700], cast: 5 }; });
  if (st) { add('den', [lampPost(), lampFar(), post(5.2, lin(0x3b4048))], [70, 260, 420], 1); add('den-long', [lantern(), lampFar(true)], [60, 260], 1); }
  else { const l = [0, 1, 2, 3].map((k) => packGeo(prop('lamp', 0, 1, k))); out.push({ name: 'den', lods: l, edge: [30, 80, 170, 300], cast: 2, leafy: false }); out.push({ name: 'den-long', lods: l, edge: [30, 80, 170, 300], cast: 2, leafy: false }); }
  add('goc-cay', [treePit()], [48], -1); add('hong-nuoc', [hydrant()], [70], 0); add('thung-rac', [bin()], [60], 0); add('hom-thu', [mailbox()], [70], 0); add('bao', [news()], [60], 0); add('dong-ho', [meter()], [42], -1); add('ghe', [parkBench()], [90], 0); add('coc', [bollard()], [80], 0); add('tram', [shelter(), shelterFar()], [60, 300], 1); add('lan-can', [rail(), railFar()], [55, 170], 1);
  add('tuong-da', [stoneWall(2), stoneWall(1), stoneWall(0)], [24, 85, 300], -1);
  for (let i = 0; i < 3; i++) { add(`da${i}`, [boulder(i, true), boulder(i, false)], [70, 520], 1); add(`hang${i}`, [cargo(i)], [160], 0); add(`bui-thap${i}`, [shrub(i)], [120], 0, true); }
  for (const [m, n, e] of [['fountain', 1, [40, 110, 260, 600]], ['well', 1, [40, 110, 260, 600]], ['holo', 1, [40, 110, 260, 600]], ['stall', 3, [40, 110, 260, 600]], ['grave', 3, [30, 60, 120, 240]], ['bush', 3, [24, 60, 130, 260]]] as [string, number, number[]][]) for (let i = 0; i < n; i++) out.push({ name: `${m}${i}`, lods: [0, 1, 2, 3].map((k) => packGeo(prop(m, st, i, k))), edge: e, cast: 2, leafy: false });
  return out;
}
