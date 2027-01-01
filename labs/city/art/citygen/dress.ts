// Đồ ngoài trời, tường thành: suy ra từ bản đồ lúc này, không lưu. Bỏ hết thì mô phỏng vẫn chạy y nguyên.
// Số ngẫu nhiên tính riêng từng đường, từng khu, nên khu này đổi thì đồ ở khu khác đứng yên.
import { ROAD } from './data.ts';
import { add, along, dist, gap, inside, left, length, mix, near, norm, offset, overlap, rng, sub } from './geo.ts';
import { hash } from './live.ts';
import { cenOf, lotRect } from './town.ts';
import type { CityMap, Prop, Vec } from './types.ts';

const free = (m: CityMap, near_: number[], lots: Vec[][], p: Vec, k: number) => near_.every((i) => !m.edges[i].open || near(p, m.edges[i].path).d > m.edges[i].road / 2 + m.edges[i].walk + k) && !m.water.some((w) => inside(p, w)) && !lots.some((q) => overlap(q, [add(p, [k, 0]), add(p, [0, k]), add(p, [-k, 0]), add(p, [0, -k])]));

/** dọc phố: đèn so le hai bên, cây ở phố rộng */
export function streetProps(m: CityMap, id: number): Prop[] {
  const e = m.edges[id], out: Prop[] = [], r = rng(hash(m.seed, id, 41)); if (!e.open || e.bridge) return out; const old = m.phase === 0, step = old ? 26 : 24, doors = m.doors.filter((d) => !m.buildings[d.building].gone && m.lots[m.buildings[d.building].lot].edge === id), clear = (p: Vec, k: number) => !doors.some((d) => dist(d.out, p) < k);
  for (const s of [0, 1]) { const p = offset(e.path, (s ? -1 : 1) * (e.road / 2 + Math.min(0.7, e.walk * 0.35))), L = length(p); for (let t = 9 + s * step * 0.5; t < L - 8; t += step) { const at = along(p, t), d = sub(along(p, t + 0.5), at), k = 0.85 + r() * 0.3; if (clear(at, 1.6)) out.push({ model: 'lamp', at, yaw: Math.atan2(d[1], d[0]) + (s ? 0 : Math.PI), k: 1 }); if (!old && e.cls !== 'alley' && t + step / 2 < L - 8) { const q = along(p, t + step / 2); if (clear(q, 2)) out.push({ model: 'treeStreet', at: q, yaw: k * 40, k }); } } }
  return out;
}
/** sân sau, công viên, nghĩa địa, quảng trường; khu chưa mở thì là ruộng, chỉ vài cây ven bờ */
export function blockProps(m: CityMap, id: number): Prop[] {
  const b = m.blocks[id], out: Prop[] = [], r = rng(hash(m.seed, id, 42)); if (b.zone === 'water') return out; const put = (model: string, at: Vec, yaw = r() * Math.PI * 2, k = 1) => out.push({ model, at, yaw, k });
  const c = cenOf(b), E = [...new Set(b.edges.flatMap((e) => [m.edges[e].a, m.edges[e].b]).flatMap((n) => m.nodes[n].edges))], Q = b.lots.map((i) => m.lots[i]).filter((l) => !l.gone && l.building >= 0).map(lotRect), W = m.walks.filter((w) => w.block === id), ok = (p: Vec, k: number) => inside(p, b.poly) && free(m, E, Q, p, k), path = (p: Vec, k: number) => W.some((w) => near(p, w.path).d < k);
  if (b.zone === 'plaza') {
    const p0 = m.walkNodes[m.plaza].at; put(m.phase === 0 ? 'well' : m.phase === 4 ? 'holo' : 'fountain', p0, 0); const S: Vec[] = [];
    for (let i = 0; i < 400 && S.length < (m.phase === 0 ? 12 : 8); i++) { const a = r() * Math.PI * 2, d = 6 + r() * 20, p: Vec = [p0[0] + d * Math.cos(a), p0[1] + d * Math.sin(a)]; if (!ok(p, 1.7) || Q.some((q) => gap(q, [p, p]) < 2.4) || S.some((x) => dist(x, p) < 4.6)) continue; S.push(p); put('stall', p, a + Math.PI * 1.5); } return out;
  }
  const dense = { park: 0.02, graveyard: 0.006, homes: 0.02, field: 0.0016 }[b.zone as string] ?? 0.012, R = Math.max(...b.poly.map((p) => dist(p, c))), got: Vec[] = [];
  for (let i = 0, n = Math.round(b.area * dense * 3); i < n; i++) { const a = r() * Math.PI * 2, q = R * Math.sqrt(r()), p: Vec = [c[0] + q * Math.cos(a), c[1] + q * Math.sin(a)], k = 0.75 + r() * 0.6, tree = r() < 0.62, yaw = r() * 6.28; if (got.some((x) => dist(x, p) < 3.4) || !ok(p, tree ? 1.3 : 0.7) || path(p, 1.8)) continue; got.push(p); put(tree ? 'tree' : 'bush', p, yaw, k); }
  if (b.zone === 'graveyard') { const u = norm(sub(b.poly[1], b.poly[0])), v = left(u); for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const p = add(add(c, u, i * 2.4), v, j * 3.4); if (r() < 0.8 && ok(p, 1) && !path(p, 1.6)) put('grave', p, Math.atan2(u[1], u[0])); } }
  if (b.zone === 'park') { put('fountain', c, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.4, p: Vec = [c[0] + 4.6 * Math.cos(a), c[1] + 4.6 * Math.sin(a)]; if (ok(p, 0.5)) put('bench', p, a - Math.PI / 2); } }
  return out;
}
export const props = (m: CityMap) => [...m.edges.flatMap((e) => streetProps(m, e.id)), ...m.blocks.flatMap((b) => blockProps(m, b.id))];

/** Tường thành trung cổ: chạy quanh phần đất lúc lập thành phố (`map.wall` là các đường viền). Khu bên ngoài mở ra thì đoạn tường đó bị phá. */
export function wallOf(m: CityMap) {
  const W = ROAD[m.era].street, off = W[0] / 2 + W[1] + 2.2, seg = m.wall.flatMap((i) => { const e = m.edges[i], c = along(e.path, e.len / 2), u = norm(sub(along(e.path, e.len / 2 + 0.5), c)), side = (s: number) => m.blocks.find((b) => inside(add(c, left(u), s * 2), b.poly)), L = side(1), R = side(-1), out = (b?: { open: boolean; zone: string }) => !b || (!b.open && b.zone === 'field'); if (out(L) === out(R)) return []; return [{ e, path: offset(e.path, out(L) ? off : -off) }]; });
  const ends = new Map<number, { s: number; k: 0 | 1 }[]>(); seg.forEach((g, s) => ([g.e.a, g.e.b] as const).forEach((n, k) => ends.set(n, [...(ends.get(n) ?? []), { s, k: k as 0 | 1 }]))); const towers: { at: Vec; gate: boolean }[] = [];
  for (const [n, L] of ends) { const tip = (x: { s: number; k: 0 | 1 }) => (x.k ? seg[x.s].path[seg[x.s].path.length - 1] : seg[x.s].path[0]), at = L.length === 2 ? mix(tip(L[0]), tip(L[1]), 0.5) : tip(L[0]); if (L.length === 2) for (const x of L) seg[x.s].path = x.k ? [...seg[x.s].path.slice(0, -1), at] : [at, ...seg[x.s].path.slice(1)]; towers.push({ at, gate: m.nodes[n].gate || m.nodes[n].edges.some((i) => m.edges[i].open && !m.wall.includes(i) && !seg.some((g) => g.e.id === i) && dist(along(m.edges[i].path, m.edges[i].a === n ? 6 : m.edges[i].len - 6), at) < dist(m.nodes[n].at, at) + 3) }); }
  return { paths: seg.map((g) => g.path), towers };
}
