// Đồ ngoài trời: suy ra từ bản đồ lúc này, không lưu. Bỏ hết thì mô phỏng vẫn chạy y nguyên.
// Số ngẫu nhiên tính riêng từng đường, từng khu, nên khu này đổi thì đồ ở khu khác đứng yên.
import { add, along, dist, gap, inside, left, length, near, norm, offset, overlap, rng, sub } from './geo.ts';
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
  const b = m.blocks[id], out: Prop[] = [], r = rng(hash(m.seed, id, 42)); if (b.zone === 'water' || b.zone === 'pier') return out; const put = (model: string, at: Vec, yaw = r() * Math.PI * 2, k = 1) => out.push({ model, at, yaw, k });
  const c = cenOf(b), E = [...new Set(b.edges.flatMap((e) => [m.edges[e].a, m.edges[e].b]).flatMap((n) => m.nodes[n].edges))], Q = b.lots.map((i) => m.lots[i]).filter((l) => !l.gone && l.building >= 0).map(lotRect), W = m.walks.filter((w) => w.block === id), ok = (p: Vec, k: number) => inside(p, b.poly) && free(m, E, Q, p, k), path = (p: Vec, k: number) => W.some((w) => near(p, w.path).d < k);
  if (b.zone === 'plaza') { // bãi cỏ chung: cây quanh rìa, giữa là giếng hay đài nước, vài sạp ngày chợ
    const p0 = m.walkNodes[m.plaza].at; put(m.phase === 0 ? 'well' : m.phase === 4 ? 'holo' : 'fountain', p0, 0); const S: Vec[] = [], ring = [...b.poly, b.poly[0]], G = length(ring); for (let t = 0; t < G; t += 8.5) { const q = along(ring, t), v = norm(sub(p0, q)), p = add(q, v, 13.5); if (ok(p, 1.2) && !path(p, 1.8)) put('tree', p, r() * 6.28, 0.9 + r() * 0.4); }
    for (let i = 0; i < 400 && S.length < 6; i++) { const a = r() * Math.PI * 2, d = 6 + r() * 20, p: Vec = [p0[0] + d * Math.cos(a), p0[1] + d * Math.sin(a)]; if (!ok(p, 1.7) || Q.some((q) => gap(q, [p, p]) < 2.4) || S.some((x) => dist(x, p) < 4.6)) continue; S.push(p); put('stall', p, a + Math.PI * 1.5); } return out;
  }
  const dense = { park: 0.02, graveyard: 0.006, homes: 0.02, field: 0.0016 }[b.zone as string] ?? 0.012, R = Math.max(...b.poly.map((p) => dist(p, c))), got: Vec[] = [];
  for (let i = 0, n = Math.round(b.area * dense * 3); i < n; i++) { const a = r() * Math.PI * 2, q = R * Math.sqrt(r()), p: Vec = [c[0] + q * Math.cos(a), c[1] + q * Math.sin(a)], k = 0.75 + r() * 0.6, tree = r() < 0.62, yaw = r() * 6.28; if (got.some((x) => dist(x, p) < 3.4) || !ok(p, tree ? 1.3 : 0.7) || path(p, 1.8)) continue; got.push(p); put(tree ? 'tree' : 'bush', p, yaw, k); }
  if (b.zone === 'graveyard') { const u = norm(sub(b.poly[1], b.poly[0])), v = left(u); for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const p = add(add(c, u, i * 2.4), v, j * 3.4); if (r() < 0.8 && ok(p, 1) && !path(p, 1.6)) put('grave', p, Math.atan2(u[1], u[0])); } }
  if (b.zone === 'park') { put('fountain', c, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.4, p: Vec = [c[0] + 4.6 * Math.cos(a), c[1] + 4.6 * Math.sin(a)]; if (ok(p, 0.5)) put('bench', p, a - Math.PI / 2); } }
  return out;
}
/** bến: cọc buộc tàu, thùng hàng, tàu đang đậu. Hai phần ba số chỗ có tàu */
export function pierProps(m: CityMap, id: number): Prop[] {
  const p = m.piers[id], out: Prop[] = [], r = rng(hash(m.seed, id, 43)); if (!p.open || p.kind === 'rock' || p.kind === 'mole') return out; const L = length(p.path), d = norm(sub(p.path[p.path.length - 1], p.path[0])), yaw = Math.atan2(d[1], d[0]);
  for (let s = 8; s < L - 4; s += 9) for (const k of [-1, 1]) { const q = add(along(p.path, s), left(d), k * (p.w / 2 - 0.5)); out.push({ model: 'bollard', at: q, yaw, k: 1 }); if (r() < 0.45) out.push({ model: 'cargo', at: add(along(p.path, s + 3), left(d), k * (p.w / 2 - 2)), yaw: yaw + r() * 0.4, k: 0.8 + r() * 0.5 }); }
  for (const b of p.berths) if (r() < 0.67) out.push({ model: 'ship', at: b.at, yaw: b.yaw + (r() < 0.5 ? Math.PI : 0), k: b.len / 34 }); return out;
}
export const props = (m: CityMap) => [...m.edges.flatMap((e) => streetProps(m, e.id)), ...m.blocks.flatMap((b) => blockProps(m, b.id)), ...m.piers.flatMap((p) => pierProps(m, p.id))];
