// Dựng một mảnh thành phố: mọi nhà, đồ phố, mặt đất của một khu, gộp thành sáu lưới. Chạy trong Worker.
// Nhà dựng xong thì giữ bản đã đóng gói theo mã (dáng, tầng, giai đoạn): sửa một nhà chỉ dựng lại đúng nhà đó, phần còn lại là chép mảng.
import type { CityMap as Cang } from '../cang/types.ts';
import { groundCang } from './cang.ts';
import { things, type Thing } from './do-cang.ts';
import { props as allProps, blockProps, streetProps } from '../map/dress.ts';
import type { Building, CityMap } from '../map/types.ts';
import { build as future } from './future.ts';
import { CURB, ground, lookOf, poly, type Owner } from './ground.ts';
import { house } from './house.ts';
import { Geo, lin, LIMIT, pack, put, rng, site, type Packed, type Shape } from './kit.ts';
import { build as medieval } from './medieval.ts';
import { build as modern, farHouse, reskin } from './modern.ts';
import { hedge, prop, type Style } from './props.ts';
import { fence, piece } from '../nen/do-san.ts';
import { shape } from '../nen/hinh.ts';
import { yards, type Yards } from './san.ts';
import { retone } from './tone.ts';

export const HOUSE_NONE = 0xfff;
/** kiểu nhà theo chặng: 0 hiện đại và gạch, 1 trung cổ, 2 tương lai; khớp `FLOORS` của kit.ts */
export const styleOf = (b: { phase: number }) => (b.phase === 0 ? 1 : b.phase === 4 ? 2 : 0);
/** giữa đáy nhà trong toạ độ của three */
export const baseOf = (b: Building): [number, number, number] => [b.at[0] - (Math.sin(b.yaw) * b.d) / 2, -b.at[1] - (Math.cos(b.yaw) * b.d) / 2, b.yaw];
/** việc đang dở chiếm mấy tầng đã xong */
const ready = (b: Building) => (b.work && b.work.op !== 'convert' ? Math.min(b.floors, b.work.floors) : b.floors);

/** năm bậc của một nhà, hệ toạ độ của nhà */
export function lods(b: Building): Geo[] {
  const s: Shape = { kind: b.kind, w: b.w, d: b.d, floors: b.floors, seed: b.seed, work: b.work, phase: b.phase }, st = styleOf(b), fh = [3.1, 2.8, 3.2][st];
  if (st === 0 && (b.kind === 'flats' || b.kind === 'hospital')) { const h = house({ kind: b.kind, style: b.phase < 3 ? 'brick' : 'modern', w: b.w, d: b.d, floors: b.floors, seed: b.seed, ...(b.work ? { work: b.work } : {}) } as Parameters<typeof house>[0]); const up_ = ready(b); return [h.lods[0], reskin(h.lods[1], s, up_), reskin(h.lods[2], s, up_, h.lods[1]), b.work ? h.lods[3] : farHouse(s, b.floors), h.lods[4]]; }
  const done = ready(b), one = (lod: number, rich: number) => (st === 1 ? medieval(s, done, lod) : st === 2 ? future(s, done, lod) : modern(s, done, lod, rich));
  return [0, 1, 2, 3, 4].map((lod) => {
    if (b.work && !done && b.work.op !== 'convert') { const g = new Geo(); site(g, b.w, b.d, b.floors, fh, b.work.op, b.work.stage, 0, lod, lin(0xd8cfc0), rng(b.seed)); return g; }
    let g = one(lod, 3); for (let rich = 2; !lod && rich >= 0 && g.tris > LIMIT[0]; rich--) g = one(lod, rich);
    if (b.work) site(g, b.w, b.d, b.floors, fh, b.work.op, b.work.stage, done, lod, lin(0xd8cfc0), rng(b.seed)); return g;
  });
}
/** `tone`: đổi màu nhà tạm theo bảng của `skyline`; `trees`: mỗi cây một số trong bảng nhà để ẩn riêng được */ export const wants = { tone: false, trees: false };
const treeOf = new Map<string, number>(); export const TREES = [1024, 4094] as const;
/** số của cây đứng ở chỗ này; dựng lại khu thì cây cũ giữ số cũ */ const treeId = (at: readonly [number, number]): number => { const k = `${at[0].toFixed(1)},${at[1].toFixed(1)}`; let i = treeOf.get(k); if (i === undefined) { i = TREES[0] + treeOf.size; if (i >= TREES[1]) return HOUSE_NONE; treeOf.set(k, i); } return i; };
const kept = new Map<string, Packed[]>(), sig = (b: Building) => [b.kind, b.w.toFixed(2), b.d.toFixed(2), b.floors, b.seed, b.phase, b.sub, b.work ? `${b.work.op}${b.work.stage}${b.work.floors}` : ''].join();
export const stats = { made: 0, reused: 0, ms: 0 };
function packed(b: Building): Packed[] { const k = sig(b); let p = kept.get(k); if (p) { stats.reused++; return p; } const t = performance.now(); p = lods(b).map((g) => (wants.tone ? retone(pack(g)) : pack(g))); kept.set(k, p); stats.made++; stats.ms += performance.now() - t; if (kept.size > 1500) kept.delete(kept.keys().next().value!); return p; }

/** hứng các lưới đã đóng gói vào một lưới */
class Sink {
  parts: { p: Packed; x: number; y: number; z: number; yaw: number; k: number; house: number; style: number }[] = []; v = 0; i = 0;
  add(p: Packed, x = 0, y = 0, z = 0, yaw = 0, k = 1, house = HOUSE_NONE, style = 0): void { if (!p.idx.length) return; this.parts.push({ p, x, y, z, yaw, k, house, style }); this.v += p.pos.length / 3; this.i += p.idx.length; }
  build(): Packed {
    const n = this.v, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), tag = new Uint8Array(n * 4), idx = new Uint32Array(this.i); let v = 0, i = 0; const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
    for (const o of this.parts) {
      const { p } = o, m = p.pos.length / 3, c = Math.cos(o.yaw), s = Math.sin(o.yaw), a = o.house & 255, b = (o.house >> 8) | (o.style << 4); col.set(p.col, v * 4); nor.set(p.nor, v * 4);
      for (let j = 0; j < m; j++) { const X = p.pos[j * 3] * o.k, Y = p.pos[j * 3 + 1] * o.k + o.y, Z = p.pos[j * 3 + 2] * o.k, x = c * X + s * Z + o.x, z = c * Z - s * X + o.z, q = v + j; pos[q * 3] = x; pos[q * 3 + 1] = Y; pos[q * 3 + 2] = z; if (x < lo[0]) lo[0] = x; if (x > hi[0]) hi[0] = x; if (Y < lo[1]) lo[1] = Y; if (Y > hi[1]) hi[1] = Y; if (z < lo[2]) lo[2] = z; if (z > hi[2]) hi[2] = z; if (o.yaw) { const nx = p.nor[j * 4], nz = p.nor[j * 4 + 2]; nor[q * 4] = c * nx + s * nz; nor[q * 4 + 2] = c * nz - s * nx; } tag[q * 4] = p.tag[j * 4]; tag[q * 4 + 1] = a; tag[q * 4 + 2] = b; tag[q * 4 + 3] = p.tag[j * 4 + 3]; }
      for (let j = 0; j < p.idx.length; j++) idx[i + j] = p.idx[j] + v; v += m; i += p.idx.length;
    }
    const m = lo.map((q, a) => (q + hi[a]) / 2); return { pos, nor, col, tag, idx, ball: n ? [m[0], m[1], m[2], Math.hypot(hi[0] - m[0], hi[1] - m[1], hi[2] - m[2])] : [0, 0, 0, 0] };
  }
}
const small = new Map<Geo, Packed>(), local = (g: Geo) => { let p = small.get(g); if (!p) small.set(g, (p = pack(g))); return p; }, hedges = [0, 1, 2, 3, 4].map((l) => hedge(1, l));
/** bản đồ cảng của `art`, nhận ra bằng bến tàu */ export const isCang = (m: unknown): m is Cang => !!(m as Partial<Cang>).piers;
export interface Chunk { /** đồ ngoài trời của bản đồ cảng, vẽ ở kho riêng */ things: Thing[]; /** cây che được máy quay: số, x, z, cỡ */ trees: [id: number, x: number, z: number, k: number, /** giữa tán cao bao nhiêu, tán rộng bao nhiêu; thiếu thì suy từ cỡ */ cy?: number, r?: number][]; id: number; /** đất, bậc 0 tới 3, bóng */ parts: Packed[]; lamps: [number, number][]; /** tâm vũng sáng trên mặt đất: đèn hiện đại hắt ra lòng đường */ pools: [number, number, number?][]; houses: number[]; /** tâm và cỡ, để chọn bậc */ at: [number, number, number] }
/** đồ thấp hơn hai điểm ảnh khi khu đã ở bậc xa: thôi vẽ */ const TINY = new Set(['rau', 'phuy', 'ghe', 'nuong', 'pallet', 'cui', 'benh', 'say', 'chau', 'bantiec', 'bom']);
/** hình của đồ sân, đóng gói một lần rồi dùng lại */
const yardItem = (name: string, seed: number) => { const p = piece(name, seed), k = p.lods; let o = kitOf.get(k); if (!o) kitOf.set(k, (o = { lods: k.map((g) => shape(g, true)), tall: p.tall, far: p.far })); return o; }, kitOf = new Map<unknown, { lods: Packed[]; tall: boolean; far: boolean }>();
/** sân, bãi cỏ chung của bản đồ cảng: mảng đất vào lưới đất, đồ và rào vào ba bậc của khu và bậc bóng */
function furnish(Y: Yards, base: Geo, S: Sink[]): void {
  for (const [q, up, col, kind] of Y.ground) { const a = q.reduce((s, p, i) => { const n = q[(i + 1) % q.length]; return s + p[0] * n[1] - p[1] * n[0]; }, 0); poly(base, a > 0 ? q : [...q].reverse(), CURB + 0.014 + up, col, kind); }
  for (const [name, seed, p, yaw, k] of Y.items) { const o = yardItem(name, seed), n = o.lods.length - 1; for (let l = 0; l < (TINY.has(name) ? 2 : 3); l++) S[l].add(o.lods[Math.min(l, n)], p[0], CURB + 0.03, -p[1], yaw, k); if (o.far) S[3].add(o.lods[n], p[0], CURB + 0.03, -p[1], yaw, k); if (o.tall) S[4].add(o.lods[n], p[0], CURB + 0.03, -p[1], yaw, k); }
  for (const [kind, a, z, seed] of Y.fences) { const L = Math.hypot(z[0] - a[0], z[1] - a[1]), yaw = Math.atan2(z[1] - a[1], z[0] - a[0]); for (let l = 0; l < 3; l++) S[l].add(shape(fence(kind, L, l, seed), true), a[0], CURB, -a[1], yaw); if (kind !== 'luoi') S[4].add(shape(fence(kind, L, 2, seed), true), a[0], CURB, -a[1], yaw); }
}
export function chunk(m: CityMap, id: number, own: Owner): Chunk {
  const b = m.blocks[id], st: Style = lookOf(m), S = [0, 1, 2, 3, 4].map(() => new Sink()), lamps: [number, number][] = [], pools: [number, number, number?][] = [], houses: number[] = [], trees: Chunk['trees'] = [], g = new Sink(); const base = isCang(m) ? groundCang(m, id, own) : ground(m, id, own), Y = isCang(m) ? yards(m, id) : null; if (Y) furnish(Y, base, S); g.add(pack(base));
  /* nhà của bản đồ cảng nằm ở kho riêng, mỗi nhà một ngăn */ if (!isCang(m)) for (const l of b.lots) { const h = m.lots[l].building; if (m.lots[l].gone || h < 0) continue; const B = m.buildings[h]; if (B.gone) continue; const p = packed(B), [x, z, yaw] = baseOf(B), style = styleOf(B); houses.push(h); for (let k = 0; k < 5; k++) S[k].add(p[k], x, CURB, z, yaw, 1, h, style);
    const D = m.doors[B.doors[0]], q = D ? Math.hypot(D.out[0] - D.at[0], D.out[1] - D.at[1]) : 0; if (B.kind === 'home' && B.phase > 0 && !B.work && q > 3.4 && B.seed % 3) for (const s of [-1, 1]) { const n = [Math.sin(yaw), Math.cos(yaw)], lx = s * B.w * 0.34, len = B.w * 0.26, cx = B.at[0] + lx * Math.cos(yaw), cz = -B.at[1] - lx * Math.sin(yaw), geo = local(hedges[0]); for (let k = 0; k < 3; k++) S[k].add(k ? local(hedges[k]) : geo, cx + n[0] * (q - 2), CURB, cz + n[1] * (q - 2), yaw, 1); void len; } }
  const T = isCang(m) ? things(m, id, own, Y!) : null; if (T) { lamps.push(...T.lamps); pools.push(...T.pools); }
  const P = T ? [] : [...blockProps(m, id).filter(() => b.open || b.zone === 'field'), ...own.edges.flatMap((e) => streetProps(m, e))];
  for (const o of P) { const seed = Math.abs(Math.round(o.at[0] * 7 + o.at[1] * 13)), x = o.at[0], z = -o.at[1], y = b.open || o.model === 'lamp' || o.model === 'treeStreet' ? CURB : -0.03, s: Style = o.model === 'lamp' && m.phase === 4 ? 1 : st, tid = wants.trees && m.buildings.length < TREES[0] && o.model.startsWith('tree') ? treeId(o.at) : HOUSE_NONE, mark = tid === HOUSE_NONE ? 0 : 3; if (mark) trees.push([tid, x, z, o.k]); for (let k = 0; k < 4; k++) S[k].add(local(prop(o.model, s, seed, k)), x, y, z, o.yaw, o.k, tid, mark); if (/^tree|stall|fountain|holo/.test(o.model)) S[4].add(local(prop(o.model, s, seed, 3)), x, y, z, o.yaw, o.k, tid, mark); if (o.model === 'lamp') { const s = Math.sin(o.yaw), q = Math.cos(o.yaw), r = st === 1 ? 1 : 0.6, w = st === 1 ? 2.4 : 0.6; lamps.push([x + s * r, z + q * r]); pools.push([x + s * w, z + q * w]); } }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of b.poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, -p[1]); z1 = Math.max(z1, -p[1]); }
  return { things: T?.list ?? [], trees, id, parts: [g.build(), ...S.map((s) => s.build())], lamps, pools, houses, at: [(x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2] };
}
export { allProps, put };
