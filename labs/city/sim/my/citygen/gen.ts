// Lập thành phố: mở một lõi đủ cho `people` người quanh quảng trường, đặt công trình công cộng, lấp nhà. Phần còn lại là ruộng, mở dần bằng grow.ts.
import { AREA_PER_HOME, CIVIC, HOMES_PER, towersFor } from './data.ts';
import { dist, rng } from './geo.ts';
import { furnish } from './interior.ts';
import { hash, own } from './live.ts';
import { plan, reach } from './plan.ts';
import { buildMark, capOf, cenOf, civic, door, erect, hub, openPier, parcel, placeCivic, plazaOf, shape, siteOf, towerSite, units } from './town.ts';
import type { Block, CityMap, Era, Vec, Zone } from './types.ts';

/** khu còn đóng mà chạm phần đã mở: mở ra là liền mạng đường */
export const frontier = (m: CityMap) => { const N = new Set<number>(); for (const e of m.edges) if (e.open) { N.add(e.a); N.add(e.b); } return m.blocks.filter((b) => !b.open && !b.held && b.zone === 'field' && b.edges.some((e) => N.has(m.edges[e].a) || N.has(m.edges[e].b))); };
export const radius = (m: CityMap) => { const C = cenOf(plazaOf(m)); return Math.max(...m.blocks.filter((b) => b.open && b.zone !== 'pier').map((b) => dist(cenOf(b), C))) * 1.16; };
export const homesFor = (people: number) => Math.ceil(people * HOMES_PER);

export function generate(era: Era, seed: number, people = 1000): CityMap {
  const m = plan(era, seed), H = homesFor(people), r = rng(hash(seed, 5)), wind = Math.PI * (0.6 + r() * 0.8), /* khói thổi vào đất liền, xa bến */ C = cenOf(plazaOf(m)), order: Block[] = []; m.people = people;
  const take = (id: number) => { const o = own(m, 'blocks', id); o.open = true; for (const e of o.edges) if (!m.edges[e].bridge) own(m, 'edges', e).open = true; order.push(o); return o; };
  const next = (to: Vec = C) => { const b = frontier(m).sort((a, b) => dist(cenOf(a), to) - dist(cenOf(b), to) || a.id - b.id)[0]; return b ? take(b.id) : null; };
  const plaza = plazaOf(m); for (const e of plaza.edges) own(m, 'edges', e).open = true;
  // công trình biểu tượng của các chặng trước đã đứng sẵn; thời thuộc địa mới có nhà nguyện. Hai bến giữa có từ ngày lập phố
  const old = m.marks.filter((k) => k.sub === 'steeple' || k.phase < m.phase), marked = new Set(m.marks.map((k) => k.block)); for (const k of old) { for (const e of reach(m, k.edge)) own(m, 'edges', e).open = true; if (k.block >= 0 && m.blocks[k.block].zone === 'field' && !m.blocks[k.block].held && !m.blocks[k.block].open) take(k.block); }
  for (const p of m.piers) if ((era !== 'medieval' && (p.kind === 'wharf' || p.kind === 'long')) || p.id < 2) openPier(m, p.id, reach);
  if (era !== 'medieval') for (const b of m.buses) b.open = true;
  const want = H * AREA_PER_HOME[era] + (era === 'medieval' ? 3500 : 9000), size = () => order.reduce((s, b) => s + b.area, 0); const np = people < 800 || era === 'medieval' ? 1 : era === 'modern' ? 2 : 3, spare = (b: Block) => b.rank !== 0 && b.rank !== 1 && !marked.has(b.id); while (order.length < 9 || size() < want || order.filter(spare).length < np + (era === 'medieval' ? 4 : 5)) if (!next()) break;

  // ---- phân khu trong lõi
  const land = [...order].sort((a, b) => a.id - b.id), R = radius(m), far = (b: Block) => dist(cenOf(b), C) / R, off = (b: Block) => { const c = cenOf(b), d = Math.atan2(c[1], c[0]) - wind; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }, wild = (b: Block) => b.zone === 'field';
  [...land].sort((a, b) => off(a) * 1.1 - far(a) * 1.4 - (off(b) * 1.1 - far(b) * 1.4)).filter((b) => far(b) > 0.45 && spare(b)).slice(0, Math.max(1, Math.round(land.length * (era === 'medieval' ? 0.12 : 0.15)))).forEach((b) => (b.zone = 'industry'));
  const yard = land.filter((b) => wild(b) && spare(b) && far(b) > 0.4).sort((a, b) => a.area - b.area + (off(b) - off(a)) * 260)[0] ?? land.filter((b) => wild(b) && spare(b)).sort((a, b) => far(b) - far(a))[0]; if (yard) yard.zone = 'graveyard';
  const parks: Block[] = []; for (let i = 0; i < np; i++) { const c = land.filter((b) => wild(b) && spare(b)).map((b) => [b, Math.min(far(b) * R, ...parks.map((p) => dist(cenOf(p), cenOf(b))), R * 0.8) - b.area / 60] as const).sort((a, b) => b[1] - a[1])[0]; if (c) { c[0].zone = 'park'; parks.push(c[0]); } }
  for (const b of land) if (wild(b)) { const f = far(b); b.zone = b.rank === 0 || b.rank === 1 || f < (era === 'medieval' ? 0.4 : 0.46) ? 'core' : b.edges.some((e) => m.edges[e].cls === 'main') || f < 0.56 ? 'mixed' : 'homes'; }
  const few = (z: Zone, from: Zone, n: number, s: 1 | -1) => { const k = n - land.filter((b) => b.zone === z).length; if (k > 0) land.filter((b) => b.zone === from && b.rank !== 0 && b.rank !== 1).sort((a, b) => s * (far(a) - far(b))).slice(0, k).forEach((b) => (b.zone = z)); }; few('core', 'mixed', 2, 1); few('homes', 'mixed', 3, -1); few('homes', 'core', 3, -1); // phố kéo dài về phía cầu thì cả lõi lọt vào bán kính 'core': lấy các khu ngoài cùng làm khu ở

  // ---- công trình công cộng trước, nhà thường lấp sau; nội thất để sau cùng vì số tầng còn chỉnh
  for (const k of old) buildMark(m, k.id, null, reach, true);
  for (const s of CIVIC[era]) for (let i = m.buildings.filter((b) => b.kind === s.kind).length, n = Math.max(1, Math.round((s.n * people) / 1000)); i < n; i++) { const p = siteOf(m, s, R); if (p) placeCivic(m, s, p, null, true); }
  if (m.phase) for (let i = 0; i < towersFor(people); i++) { const p = towerSite(m, i, r); if (p) placeCivic(m, p.step, { ...p.step, k: 1 }, null, true); }
  const fill = (b: Block) => { for (const l of parcel(m, b.id)) if (hash(seed, l, 3) % 100 >= ((b.zone === 'homes' || b.zone === 'mixed') && m.lots[l].plan.sub !== 'row' ? 5 : 0)) erect(m, l, m.lots[l].plan.kind, m.lots[l].plan.floors, null, true); };
  for (const b of land) fill(b);
  const live = () => m.buildings.filter((b) => !civic(m, b.kind) && !b.gone), sum = (f = (b: { floors: number; kind: never }) => b.floors) => live().reduce((s, b) => s + units(m, { ...b, floors: f(b as never) }), 0);
  while (sum(((b: never) => capOf(m, b)) as never) * 0.92 < H) { const b = next(); if (!b) break; b.zone = b.edges.some((e) => m.edges[e].cls === 'main') ? 'mixed' : 'homes'; fill(b); }
  // thiếu căn thì xây cao thêm một tầng, thừa thì bớt tầng chung cư cao nhất; không đụng nền nhà
  const list = [...live()].sort((a, b) => a.seed - b.seed), set = (id: number, f: number) => { const b = own(m, 'buildings', id); Object.assign(b, shape(b.phase, b.kind, b.sub, f)); }, lo = Math.ceil(H * 1.01), hi = Math.ceil(H * 1.2), grows = (b: { kind: string }) => b.kind !== 'office' && (b.kind !== 'home' || era === 'medieval');
  for (let go = true; go && sum() < lo; ) { go = false; for (const { id } of list) { const b = m.buildings[id]; if (!grows(b) || b.floors >= capOf(m, b)) continue; set(id, b.floors + 1); go = true; if (sum() >= lo) break; } }
  for (let go = true; go && sum() > hi; ) { go = false; const top = Math.max(...list.map(({ id }) => (m.buildings[id].kind === 'flats' && m.buildings[id].sub !== 'tower' ? m.buildings[id].floors : 0))); for (const { id } of list) { const b = m.buildings[id]; if (b.kind === 'flats' && b.sub !== 'tower' && b.floors === top && top > 3) { set(id, top - 1); go = true; if (sum() <= hi) break; } } }
  for (const b of m.buildings) { door(m, b.id); furnish(m, own(m, 'buildings', b.id)); }
  m.plaza = hub(m, plaza.id); for (const b of m.blocks) if (b.open && !b.held && (b.zone === 'park' || b.zone === 'graveyard')) hub(m, b.id); // khu giữ chỗ đã có lối đi từ lúc xây
  return m;
}
