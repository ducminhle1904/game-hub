// Lập thành phố: mở một lõi đủ cho `people` người quanh quảng trường, đặt công trình công cộng, lấp nhà. Phần còn lại là ruộng, mở dần bằng grow.ts.
import { AREA_PER_HOME, CIVIC, FLOOR, HOMES_PER } from './data.ts';
import { dist, rng } from './geo.ts';
import { furnish } from './interior.ts';
import { hash, own } from './live.ts';
import { plan } from './plan.ts';
import { capOf, cenOf, civic, door, erect, parcel, placeCivic, plazaOf, siteOf, units, hub } from './town.ts';
import type { Block, CityMap, Era, Vec, Zone } from './types.ts';

/** khu còn đóng mà chạm phần đã mở: mở ra là liền mạng đường */
export const frontier = (m: CityMap) => { const N = new Set<number>(); for (const e of m.edges) if (e.open) { N.add(e.a); N.add(e.b); } return m.blocks.filter((b) => !b.open && b.zone === 'field' && b.edges.some((e) => N.has(m.edges[e].a) || N.has(m.edges[e].b))); };
export const radius = (m: CityMap) => { const C = cenOf(plazaOf(m)); return Math.max(...m.blocks.filter((b) => b.open).map((b) => dist(cenOf(b), C))) * 1.16; };
export const homesFor = (people: number) => Math.ceil(people * HOMES_PER);

export function generate(era: Era, seed: number, people = 1000): CityMap {
  const m = plan(era, seed), H = homesFor(people), r = rng(hash(seed, 5)), wind = r() * Math.PI * 2, C = cenOf(plazaOf(m)), order: Block[] = []; m.people = people;
  const next = (to: Vec = C) => { const b = frontier(m).sort((a, b) => dist(cenOf(a), to) - dist(cenOf(b), to) || a.id - b.id)[0]; if (!b) return null; const o = own(m, 'blocks', b.id); o.open = true; for (const e of b.edges) if (!m.edges[e].bridge) own(m, 'edges', e).open = true; order.push(o); return o; };
  // hai cây cầu gần quảng trường nhất có từ đầu; đầu bên kia mở luôn khu sát đó
  const plaza = plazaOf(m); for (const e of plaza.edges) if (!m.edges[e].bridge) own(m, 'edges', e).open = true;
  // bắc cầu ở chỗ phố đã chạm bờ; chưa chạm bờ thì phố mọc thẳng về phía cầu gần nhất. Đầu bên kia mở luôn khu sát đó
  const need = era === 'future' ? 4 : 2, span = m.edges.filter((e) => e.bridge).sort((a, b) => dist(a.path[0], C) - dist(b.path[0], C) || a.id - b.id).map((e) => e.id), on = (n: number) => m.nodes[n].edges.some((x) => m.edges[x].open);
  for (let built = 0; built < need; ) {
    const i = span.find((x) => !m.edges[x].open && (on(m.edges[x].a) || on(m.edges[x].b))); if (i === undefined) { const q = m.edges[span.find((x) => !m.edges[x].open)!]; if (!next(q.path[0])) break; continue; } const e = own(m, 'edges', i), dry = [e.a, e.b].find((n) => !on(n)); e.open = true; built++;
    if (dry !== undefined) { const b = m.blocks.filter((x) => x.zone === 'field' && !x.open && x.edges.some((k) => m.edges[k].a === dry || m.edges[k].b === dry)).sort((x, y) => dist(cenOf(x), C) - dist(cenOf(y), C) || x.id - y.id)[0]; if (b) { const o = own(m, 'blocks', b.id); o.open = true; for (const k of b.edges) if (!m.edges[k].bridge) own(m, 'edges', k).open = true; order.push(o); } }
  }
  const want = H * AREA_PER_HOME[era] + (era === 'medieval' ? 3500 : 9000), size = () => order.reduce((s, b) => s + b.area, 0); while (order.length < 9 || size() < want) if (!next()) break;

  // ---- phân khu trong lõi
  const land = [...order].sort((a, b) => a.id - b.id), R = radius(m), far = (b: Block) => dist(cenOf(b), C) / R, off = (b: Block) => { const c = cenOf(b), d = Math.atan2(c[1], c[0]) - wind; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }, wild = (b: Block) => b.zone === 'field';
  [...land].sort((a, b) => off(a) * 1.1 - far(a) * 1.4 - (off(b) * 1.1 - far(b) * 1.4)).filter((b) => far(b) > 0.45).slice(0, Math.max(1, Math.round(land.length * (era === 'medieval' ? 0.12 : 0.15)))).forEach((b) => (b.zone = 'industry'));
  const yard = land.filter((b) => wild(b) && far(b) > 0.4).sort((a, b) => a.area - b.area + (off(b) - off(a)) * 260)[0] ?? land.filter(wild).sort((a, b) => far(b) - far(a))[0]; if (yard) yard.zone = 'graveyard';
  const parks: Block[] = [], np = people < 800 || era === 'medieval' ? 1 : era === 'modern' ? 2 : 3; for (let i = 0; i < np; i++) { const c = land.filter(wild).map((b) => [b, Math.min(far(b) * R, ...parks.map((p) => dist(cenOf(p), cenOf(b))), R * 0.8) - b.area / 60] as const).sort((a, b) => b[1] - a[1])[0]; if (c) { c[0].zone = 'park'; parks.push(c[0]); } }
  for (const b of land) if (wild(b)) { const f = far(b); b.zone = f < (era === 'medieval' ? 0.4 : 0.46) ? 'core' : b.edges.some((e) => m.edges[e].cls === 'main') || f < 0.56 ? 'mixed' : 'homes'; }
  const few = (z: Zone, from: Zone, n: number, s: 1 | -1) => { const k = n - land.filter((b) => b.zone === z).length; if (k > 0) land.filter((b) => b.zone === from).sort((a, b) => s * (far(a) - far(b))).slice(0, k).forEach((b) => (b.zone = z)); }; few('core', 'mixed', 2, 1); few('homes', 'mixed', 3, -1); few('homes', 'core', 3, -1); // phố kéo dài về phía cầu thì cả lõi lọt vào bán kính 'core': lấy các khu ngoài cùng làm khu ở

  // ---- công trình công cộng trước, nhà thường lấp sau; nội thất để sau cùng vì số tầng còn chỉnh
  for (const s of CIVIC[era]) for (let i = 0, n = Math.max(1, Math.round((s.n * people) / 1000)); i < n; i++) { const p = siteOf(m, s, R); if (p) placeCivic(m, s, p, null, true); }
  const fill = (b: Block) => { for (const l of parcel(m, b.id)) if (hash(seed, l, 3) % 100 >= (b.zone === 'homes' || b.zone === 'mixed' ? 5 : 0)) erect(m, l, m.lots[l].plan.kind, m.lots[l].plan.floors, null, true); };
  for (const b of land) fill(b);
  const live = () => m.buildings.filter((b) => !civic(m, b.kind)), sum = (f = (b: { floors: number; kind: never }) => b.floors) => live().reduce((s, b) => s + units(m, { ...b, floors: f(b as never) }), 0);
  while (sum(((b: never) => capOf(m, b)) as never) * 0.92 < H) { const b = next(); if (!b) break; b.zone = b.edges.some((e) => m.edges[e].cls === 'main') ? 'mixed' : 'homes'; fill(b); }
  // thiếu căn thì xây cao thêm một tầng, thừa thì bớt tầng chung cư cao nhất; không đụng nền nhà
  const list = [...live()].sort((a, b) => a.seed - b.seed), set = (id: number, f: number) => { const b = own(m, 'buildings', id); b.floors = f; b.h = f * FLOOR[era]; }, lo = Math.ceil(H * 1.01), hi = Math.ceil(H * 1.2), grows = (b: { kind: string }) => b.kind !== 'office' && (b.kind !== 'home' || era === 'medieval');
  for (let go = true; go && sum() < lo; ) { go = false; for (const { id } of list) { const b = m.buildings[id]; if (!grows(b) || b.floors >= capOf(m, b)) continue; set(id, b.floors + 1); go = true; if (sum() >= lo) break; } }
  for (let go = true; go && sum() > hi; ) { go = false; const top = Math.max(...list.map(({ id }) => (m.buildings[id].kind === 'flats' ? m.buildings[id].floors : 0))); for (const { id } of list) { const b = m.buildings[id]; if (b.kind === 'flats' && b.floors === top && top > 3) { set(id, top - 1); go = true; if (sum() <= hi) break; } } }
  for (const b of m.buildings) { door(m, b.id); furnish(m, own(m, 'buildings', b.id)); }
  m.plaza = hub(m, plaza.id); for (const b of m.blocks) if (b.open && (b.zone === 'park' || b.zone === 'graveyard')) hub(m, b.id);
  if (era === 'medieval') m.wall = m.edges.filter((e) => e.open && !e.bridge && m.blocks.filter((b) => b.edges.includes(e.id) && b.open).length === 1).map((e) => e.id);
  return m;
}
