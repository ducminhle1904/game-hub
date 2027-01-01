// Chỗ của 15 công trình biểu tượng. Chọn một lần lúc lập thành phố rồi giữ nguyên; `civic` quyết lúc nào xây.
import { MARK, MARKS } from './data.ts';
import { add, dist, left, norm, overlap, rect, sub } from './geo.ts';
import type { Mesh } from './mesh.ts';
import { around, ground, markRect, seat } from './town.ts';
import type { Block, CityMap, Edge, Mark, MarkId, Vec } from './types.ts';

interface Spot { b: Block; e: Edge; /** cách tâm bãi cỏ */ r: number; /** nhìn ra bãi cỏ chung */ front: boolean; /** phần mặt phố còn trống ở đầu gần nhất */ end: number; /** nhìn ra biển */ sea: boolean; /** càng lớn càng gần biển */ x: number; main: boolean }
/** điểm của một chỗ; null là không được đứng ở đó */
type Taste = (s: Spot, x: { capitol: number; stadium: number; arches: number }) => number | null;
const ring = (s: Spot, r: number, k = 40) => -Math.abs(s.r - r) / k, low = (s: Spot, x: { capitol: number }) => s.b.rank < 0 && !s.b.held && s.b.id !== x.capitol && s.b.zone === 'field';
const TASTE: Partial<Record<MarkId, Taste>> = {
  steeple: (s, x) => (s.front && s.b.rank !== 0 && s.b.rank !== 1 && s.b.id !== x.capitol ? s.end * 0.02 : null),
  capitol: (s, x) => (s.b.id === x.capitol && s.front ? s.end * 0.02 : null),
  gilded: (s) => (s.b.rank === 0 && s.main ? +s.front * 2 - s.end * 0.1 + s.x * 0.04 : null),
  stadium: (s, x) => (s.b.id === x.stadium ? +s.main - s.end * 0.02 : null), arches: (s, x) => (s.b.id === x.arches ? +s.sea * 2 - s.end * 0.02 : null),
  station: (s, x) => (s.main && !s.front && s.b.rank !== 0 && s.b.rank !== 1 && s.b.id !== x.capitol && !s.b.held ? ring(s, 170) : null),
  ladder: (s, x) => (low(s, x) ? ring(s, 250) + +s.sea * 1.5 - s.end * 0.02 : null), needle: (s, x) => (low(s, x) ? ring(s, 205) + +s.main * 0.6 - s.end * 0.02 : null), garden: (s, x) => (low(s, x) ? ring(s, 240) - +s.main * 0.4 - s.end * 0.02 : null),
  mill: (s, x) => (low(s, x) && s.main && s.e.open ? ring(s, 200) - s.end * 0.02 : null), tank: (s) => (!s.b.held && !s.main && s.b.rank !== 0 && s.b.rank !== 1 && s.b.zone === 'field' ? ring(s, 150) - s.end * 0.02 : null),
};
const ORDER: MarkId[] = ['steeple', 'capitol', 'gilded', 'stadium', 'arches', 'station', 'ladder', 'needle', 'garden', 'mill', 'tank'];

export function marks(m: CityMap, x: { M: Mesh; plaza: Block; blockOf: (k: number) => Block; great: number }): boolean {
  const { M, plaza } = x, V = (i: number): Vec => M.V[i], capitol = m.blocks.filter((b) => b.rank === 2 && b.edges.some((e) => plaza.edges.includes(e))).sort((a, b) => a.poly.reduce((s, p) => s + p[0], 0) / a.poly.length - b.poly.reduce((s, p) => s + p[0], 0) / b.poly.length)[0].id;
  const site = { capitol, stadium: x.blockOf(M.big.stadium).id, arches: x.blockOf(M.big.arches).id }, shore = new Set(m.edges.filter((e) => e.path.every((p) => M.coast.some((v) => V(v)[0] === p[0] && V(v)[1] === p[1]))).map((e) => e.id));
  m.marks = MARKS.map((sub, id) => { const s = MARK[sub]; return { id, sub, phase: s.phase, at: [0, 0], yaw: 0, w: s.w, d: s.d, h: s.h, pad: s.pad, block: -1, edge: -1, hold: s.hold, built: false, building: -1 } as Mark; }); const of = (s: MarkId) => m.marks[MARKS.indexOf(s)], placed: Mark[] = [];
  for (const sub of ORDER) {
    const s = MARK[sub], L = s.w + 1 + s.pad * 2, D = s.d + s.back + Math.max(0.3, s.pad); let best: { v: number; at: Vec; u: Vec; b: number; e: number } | null = null;
    for (const b of m.blocks) {
      if (b.zone !== 'field') continue; const near_ = around(m, b), mine = placed.filter((k) => k.block === b.id).map(markRect);
      for (const q of b.sides) for (let t = L / 2; t <= q.len - L / 2 + 1e-6; t += 1.5) {
        const S = seat(m, q, t, L); if (!S) continue; const v = TASTE[sub]!({ b, e: S.e, r: dist(S.base, [0, 0]), front: plaza.edges.includes(S.e.id), end: Math.min(t, q.len - t) - L / 2, sea: shore.has(S.e.id), x: S.base[0], main: S.e.cls === 'main' }, site); if (v === null || (best && v <= best.v)) continue;
        const Q = rect(S.base, S.u, L, D); if (!ground(m, b, near_, Q) || mine.some((o) => overlap(o, Q, -1.5))) continue; best = { v, at: add(S.base, left(S.u), s.back), u: S.u, b: b.id, e: S.e.id };
      }
    }
    if (!best) return false; const k = of(sub); Object.assign(k, { at: best.at, yaw: Math.atan2(best.u[1], best.u[0]), block: best.b, edge: best.e }); placed.push(k);
  }
  // cầu treo: nền chạy từ mố neo bờ này sang mố neo bờ kia, mỗi bên 40 m
  { const k = of('bridge'), e = m.edges[x.great], [a, b] = [e.path[0], e.path[e.path.length - 1]], d = norm(sub(b, a)); Object.assign(k, { at: add(a, d, -34), yaw: Math.atan2(-d[0], d[1]), d: Math.round((dist(a, b) + 68) * 10) / 10, edge: e.id }); }
  // trên nước: mặt tiền quay về lối vào
  for (const [name, kind, off] of [['light', 'rock', -5], ['lady', 'mole', -11], ['wheel', 'long', 8]] as const) { const p = m.piers.find((q) => q.kind === kind)!, z = p.path.length, d = norm(sub(p.path[z - 1], p.path[z - 2])), k = of(name), c = kind === 'long' ? add(p.path[z - 1], d, off - 2) : add(m.blocks[p.block].poly.reduce((s, q, _, P) => add(s, q, 1 / P.length), [0, 0] as Vec), d, off); Object.assign(k, { at: c, yaw: Math.atan2(-d[0], d[1]), block: p.block, edge: p.edge }); }
  return true;
}
