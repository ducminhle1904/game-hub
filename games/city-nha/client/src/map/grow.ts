// Thành phố thay đổi từng bước. `apply(bản đồ, việc)` trả bản đồ mới, bản cũ không đổi, số hiệu cũ giữ nguyên; món nào không đụng thì vẫn là cùng một object, nên `render` so bằng `===` là biết vẽ lại gì.
// Bản lưu chỉ cần: thời kỳ, hạt giống, số người lúc đầu, `map.log`. `replay` dựng lại đúng từng byte.
import { AREA_PER_HOME, CIVIC, FILL, MARK } from './data.ts';
import { dist, length, offset, overlap, rng } from './geo.ts';
import { frontier, generate, radius } from './gen.ts';
import { unitsOf } from './interior.ts';
import { editing, eraNow, hash, joined, nodeOn, own } from './live.ts';
import { bend, reach } from './plan.ts';
import { laneOff } from './street.ts';
import { buildMark, capOf, cenOf, convert, door, erect, fits, lotRect, markRect, mergeAt, openBlock, openPier, placeCivic, plazaOf, raise, raze, siteOf, towerSite, units, wider } from './town.ts';
import type { Building, CityMap, Era, Kind, Step, Work, Zone } from './types.ts';

const LISTS = ['nodes', 'edges', 'lanes', 'turns', 'walkNodes', 'walks', 'blocks', 'lots', 'buildings', 'doors', 'rooms', 'spots', 'items', 'homes', 'piers', 'marks', 'buses', 'log'] as const;
const start = (op: Work['op']): Work => ({ op, stage: 0, floors: 0 });

/** bản nháp: chép danh sách một lần, món nào sửa mới chép món đó */
const draft = (from: CityMap, f: (m: CityMap, run: (s: Step) => void) => void): CityMap => editing(() => { const m = { ...from } as CityMap; for (const k of LISTS) (m as unknown as Record<string, unknown[]>)[k] = from[k].slice(); f(m, (s) => { act(m, s); m.log.push(s); }); return m; });
export const apply = (from: CityMap, steps: Step[]) => draft(from, (_, run) => steps.forEach(run));
export const replay = (era: Era, seed: number, people: number, log: Step[]) => apply(generate(era, seed, people), log);

function act(m: CityMap, s: Step) {
  switch (s.op) {
    case 'open': openBlock(m, s.block, s.zone); break;
    case 'build': erect(m, s.lot, s.kind, s.floors, start('build')); break;
    case 'civic': placeCivic(m, CIVIC[eraNow(m)].find((x) => x.kind === s.kind)!, s, start('build')); break;
    case 'merge': placeCivic(m, s, { ...s, k: 1 }, start('build')); break;
    case 'renew': if (m.lots[s.lot].building >= 0) raze(m, m.lots[s.lot].building); erect(m, s.lot, s.kind, s.floors, start('build')); break;
    case 'raise': raise(m, s.building, s.floors); break;
    case 'convert': convert(m, s.building, s.kind); break;
    case 'raze': own(m, 'buildings', s.building).work = start('raze'); break;
    // thợ làm xong một giai đoạn; `sim` gọi khi đủ công, đủ vật liệu
    case 'stage': { const b = own(m, 'buildings', s.building), w = b.work; if (!w) break; if (w.stage < 2) b.work = { ...w, stage: (w.stage + 1) as 1 | 2 }; else if (w.op === 'raze') raze(m, b.id); else b.work = null; break; }
    case 'phase': m.phase = s.phase; break;
    case 'bridge': own(m, 'edges', s.edge).open = true; break;
    case 'signal': own(m, 'nodes', s.node).signal = true; break;
    case 'calm': own(m, 'edges', s.edge).cars = false; break;
    case 'widen': widen(m, s.edge); break;
    case 'mark': buildMark(m, s.mark, start('build'), reach); break;
    case 'pier': openPier(m, s.pier, reach); break;
    // buýt cần cả tuyến là phố chính đã có dải đậu xe; cầu trên tuyến chưa có thì bắc luôn
    case 'bus': { own(m, 'buses', s.route).open = true; for (const l of m.buses[s.route].lanes) { const e = m.lanes[l].edge; if (!m.edges[e].open) own(m, 'edges', e).open = true; widen(m, e); } break; }
  }
}
/** Mở lòng đường, lấn vào dải cỏ ven đường. Lối đi bộ nằm sát mép lô nên không dời. */
function widen(m: CityMap, id: number) {
  const w = wider(m, id); if (!w) return; const e = own(m, 'edges', id), was = laneOff(e); Object.assign(e, { cls: w.cls, road: w.road, walk: w.walk, park: w.park }); const dr = laneOff(e) - was;
  for (const i of e.lanes) { const l = own(m, 'lanes', i); l.path = offset(l.path, -dr); l.len = length(l.path); l.speed = w.speed; } for (const t of m.turns) if (e.lanes.includes(t.from) || e.lanes.includes(t.to)) { const o = own(m, 'turns', t.id); o.path = bend(m.lanes[t.from].path, m.lanes[t.to].path).path; o.len = length(o.path); }
  for (const b of m.buildings) if (!b.gone && m.lots[b.lot].edge === e.id) door(m, b.id);
}

/** Thành phố đang thiếu gì. `busy`: đường hay kẹt; `empty`: nhà bỏ trống, muốn phá. Số do `sim` đếm. */
export interface Need { homes?: number; jobs?: number; civic?: Kind[]; zones?: Zone[]; busy?: number[]; empty?: number[]; /** thêm bao nhiêu nhà cao */ towers?: number; /** công trình biểu tượng muốn xây, số hiệu trong `map.marks` */ marks?: number[]; /** mở bến, mở tuyến buýt, trải nhựa phố chính */ piers?: number[]; buses?: number[]; pave?: number[] }
/** Một cách làm được ngay trên bản đồ này. `homes`, `jobs`: được thêm; `lose`: số căn phải dời đi. Ai chọn cách nào là việc của `civic`; `grow` chỉ gieo ngẫu nhiên theo `w`. */
export interface Option { step: Step; homes: number; jobs: number; lose: number; w: number }
const staff = (_: CityMap, b: Building) => b.posts;
const seats = (k: Kind, w: number, d: number, f: number) => Math.round(({ office: 0.066 * f, workshop: 0.07, shop: 0.03, eatery: 0.035 } as Partial<Record<Kind, number>>)[k]! * w * d);

export function options(m: CityMap, need: Need): Option[] {
  const out: Option[] = [], r = rng(hash(m.seed, m.log.length, 77)), some = <T>(a: T[], n: number) => { const b = [...a]; for (let i = 0; i < Math.min(n, b.length); i++) { const j = i + Math.floor(r() * (b.length - i)); [b[i], b[j]] = [b[j], b[i]]; } return b.slice(0, n); };
  const zone = (b: { lot: number }) => m.blocks[m.lots[b.lot].block].zone, calm = m.buildings.filter((b) => !b.gone && !b.work), tall = (b: { lot: number }) => { const k = m.blocks[m.lots[b.lot].block].rank; return k === 0 || k === 1; }, empty = m.lots.filter((l) => !l.gone && l.building < 0 && m.blocks[l.block].open && m.blocks[l.block].zone !== 'pier'), R = radius(m), C = cenOf(plazaOf(m)), era = eraNow(m), old = era !== 'medieval';
  /** gộp lô nhà cũ thấp tầng ở ngoài phố cổ; trong bán kính 70 m quanh quảng trường thì hiếm, nên phố cổ còn lại giữa nhà mới */
  const joins = (k: Kind, n: number, rate: number) => { if (!old) return; const F = Object.values(FILL[era]).flat().filter((f) => f[0] === k && f[9] !== 'row'); for (const b of some(calm.filter((b) => (b.kind === 'home' || b.kind === 'shop' || b.kind === 'workshop' || b.kind === 'eatery') && (b.phase < m.phase || b.floors < 3) && zone(b) !== 'plaza' && !tall(b)), n)) { const core = dist(b.at, C) < 70, f = F[Math.floor(r() * F.length)], fl = f[5] + Math.floor(r() * (f[6] - f[5] + 1)), q = mergeAt(m, b.id, f, fl); if (!q) continue; const lost = q.raze.map((i) => m.buildings[i]), lose = lost.reduce((s, x) => s + units(m, x), 0), gain = unitsOf(era, { kind: k, w: q.step.w, d: q.step.d, floors: fl }) - lose, job = (k === 'office' ? seats(k, q.step.w, q.step.d, fl) : 0) - lost.reduce((s, x) => s + staff(m, x), 0); if ((k === 'office' ? job : gain) > 0) add(q.step, rate * (core ? 0.12 : 1), gain, job, lose); } };
  const add = (step: Step, w: number, homes = 0, jobs = 0, lose = 0) => out.push({ step, homes, jobs, lose, w }), fresh = (z: Zone, w: number, room = 0) => { const L = frontier(m), big = L.filter((b) => b.area > room); for (const b of (big.length ? big : L).sort((a, b) => dist(cenOf(a), C) - dist(cenOf(b), C) || a.id - b.id).slice(0, 3)) add({ op: 'open', block: b.id, zone: z }, w, z === 'homes' || z === 'mixed' ? Math.round(b.area / AREA_PER_HOME[era]) : 0); };
  if ((need.homes ?? 0) > 0) {
    const free = empty.filter((l) => m.blocks[l.block].zone !== 'industry' && fits(m, 'home', l.plan.w)); for (const l of some(free.concat(empty.filter((l) => l.plan.sub === 'row')), 8)) { const tall = old && m.blocks[l.block].zone !== 'homes' && l.plan.w >= 8, k: Kind = l.plan.sub === 'row' || ((tall || l.plan.kind === 'flats') && fits(m, 'flats', l.plan.w)) ? 'flats' : 'home', f = k === 'flats' ? 3 + Math.floor(r() * 3) : 1 + Math.floor(r() * 2); add({ op: 'build', lot: l.id, kind: k, floors: f }, 5, unitsOf(era, { kind: k, w: l.plan.w, d: l.plan.d, floors: f })); }
    for (const b of some(calm.filter((b) => b.floors < capOf(m, b) && units(m, { ...b, floors: b.floors + 1 }) > units(m, b)), 6)) add({ op: 'raise', building: b.id, floors: b.floors + 1 }, 2, units(m, { ...b, floors: b.floors + 1 }) - units(m, b));
    if (old) for (const b of some(calm.filter((b) => b.kind === 'home' && fits(m, 'flats', b.w) && zone(b) !== 'homes'), 3)) add({ op: 'renew', lot: b.lot, kind: 'flats', floors: 4 }, 1, unitsOf(era, { kind: 'flats', w: b.w, d: b.d, floors: 4 }) - 1, 0, 1);
    joins('flats', 6, free.length < 6 ? 3 : 1.6); if (free.length < 6) { fresh('homes', 4); fresh('mixed', 1); }
  }
  if ((need.jobs ?? 0) > 0) {
    for (const l of some(empty, 8)) { const z = m.blocks[l.block].zone, L: Kind[] = z === 'industry' ? ['workshop'] : z === 'core' && old ? ['office', 'shop', 'eatery'] : r() < 0.6 ? ['shop', 'eatery'] : r() < 0.5 ? ['eatery', 'shop'] : ['workshop', 'shop'], k = L.find((x) => fits(m, x, l.plan.w)); if (!k) continue; const f = k === 'office' ? 4 : k === 'workshop' ? 1 : 2; add({ op: 'build', lot: l.id, kind: k, floors: f }, z === 'industry' ? 5 : 2, unitsOf(era, { kind: k, w: l.plan.w, d: l.plan.d, floors: f }), seats(k, l.plan.w, l.plan.d, f)); }
    for (const b of some(calm.filter((b) => b.kind === 'home' && b.floors > 1 && fits(m, 'shop', b.w) && (empty.length < 6 || zone(b) === 'core' || m.edges[m.lots[b.lot].edge].cls === 'main')), 4)) { const n = units(m, { ...b, kind: 'shop' }); add({ op: 'convert', building: b.id, kind: 'shop' }, 2, n - units(m, b), seats('shop', b.w, b.d, 1), units(m, b)); }
    for (const b of some(calm.filter((b) => b.kind === 'office' && b.floors < capOf(m, b)), 3)) add({ op: 'raise', building: b.id, floors: b.floors + 1 }, 2, 0, seats('office', b.w, b.d, 1));
    // hết đất thì thay nhà thấp ở lõi và mặt đường lớn bằng văn phòng, tầng trệt vẫn ở mặt phố
    if (old) for (const b of some(calm.filter((b) => (b.kind === 'home' || b.kind === 'shop' || b.kind === 'eatery') && fits(m, 'office', b.w) && zone(b) !== 'homes'), 4)) add({ op: 'renew', lot: b.lot, kind: 'office', floors: 5 }, empty.length < 6 ? 4 : 1.5, -units(m, b), seats('office', b.w, b.d, 5) - staff(m, b), units(m, b));
    joins('office', 4, empty.length < 6 ? 2 : 1); if (!empty.some((l) => m.blocks[l.block].zone === 'industry')) fresh('industry', 3);
  }
  if ((need.towers ?? 0) > 0) { const p = towerSite(m, m.buildings.filter((b) => !b.gone && b.sub === 'tower').length, r); if (p) { const L = p.raze.map((i) => m.buildings[i]), lose = L.reduce((a, b) => a + units(m, b), 0), s = p.step; add(s, 6, unitsOf(era, s) - lose, (s.kind === 'office' ? 88 : 0) - L.reduce((a, b) => a + staff(m, b), 0), lose); } }
  for (const i of need.marks ?? []) { const k = m.marks[i]; if (k.built || k.phase > m.phase) continue; const Q = k.block < 0 ? null : markRect(k), L = Q ? m.blocks[k.block].lots.map((l) => m.lots[l]).filter((l) => !l.gone && l.building >= 0 && overlap(Q, lotRect(l))).map((l) => m.buildings[l.building]) : [], lose = L.reduce((a, b) => a + units(m, b), 0); if (!L.some((b) => b.work)) add({ op: 'mark', mark: i }, 6, -lose, (MARK[k.sub].kind === 'office' ? 88 : 0) - L.reduce((a, b) => a + staff(m, b), 0), lose); }
  for (const i of need.piers ?? []) if (!m.piers[i].open) add({ op: 'pier', pier: i }, 3); for (const i of need.buses ?? []) if (!m.buses[i].open && m.phase >= 2) add({ op: 'bus', route: i }, 3); for (const e of need.pave ?? []) if (m.edges[e].open && wider(m, e)) add({ op: 'widen', edge: e }, 3);
  for (const k of new Set(need.civic ?? [])) { const s = CIVIC[era].find((x) => x.kind === k); if (!s) continue; const p = siteOf(m, s, R); if (p) { const L = p.raze.map((b) => m.buildings[b]), lose = L.reduce((a, b) => a + units(m, b), 0); add({ op: 'civic', kind: k, block: p.block, side: p.side, t: p.t, k: p.k }, 6, -lose, -L.reduce((a, b) => a + staff(m, b), 0), lose); } else fresh('mixed', 6, (s.w + 20) * (s.d + s.back + 20)); }
  for (const z of need.zones ?? []) fresh(z, 6);
  for (const e of need.busy ?? []) {
    if (wider(m, e)) add({ op: 'widen', edge: e }, 3); for (const n of [m.edges[e].a, m.edges[e].b]) if (era === 'modern' && !m.nodes[n].signal && m.nodes[n].edges.filter((x) => m.edges[x].open).length > 2) add({ op: 'signal', node: n }, 2);
    const at = m.edges[e].path[0], span = m.edges.filter((x) => x.bridge && !x.open && !m.marks.some((k) => k.sub === 'bridge' && k.edge === x.id) && nodeOn(m, x.a) && nodeOn(m, x.b)).sort((a, b) => dist(a.path[0], at) - dist(b.path[0], at) || a.id - b.id)[0]; if (span) add({ op: 'bridge', edge: span.id }, 2);
    const near = m.nodes[m.edges[e].a].edges.find((x) => x !== e && m.edges[x].open && m.edges[x].cars && m.edges[x].cls !== 'main' && !m.edges[x].bridge && canCalm(m, x)); if (near !== undefined) add({ op: 'calm', edge: near }, 1);
  }
  for (const b of need.empty ?? []) if (!m.buildings[b].gone && !m.buildings[b].work) { const n = units(m, m.buildings[b]); add({ op: 'raze', building: b }, 6, -n, -staff(m, m.buildings[b]), n); }
  return out;
}
/** cấm xe một phố thì mọi làn còn lại vẫn phải tới được nhau, và không nhà nào trên phố đó là chỗ xe công vụ ra vào */
export function canCalm(m: CityMap, id: number) {
  const garage = new Set<Kind>(['fire', 'police', 'hospital', 'depot', 'factory']); if (m.buildings.some((b: Building) => !b.gone && garage.has(b.kind) && m.lots[b.lot].edge === id)) return false;
  return joined({ ...m, edges: m.edges.map((e) => (e.id === id ? { ...e, cars: false } : e)) });
}
/** Gieo một chuỗi việc cho đủ nhu cầu, dùng khi không có ai quyết định (thử nghiệm, tua nhanh). Cùng bản đồ và cùng nhu cầu thì luôn ra cùng kết quả. */
export const grow = (from: CityMap, need: Need): CityMap => draft(from, (m, run) => {
  const left = { homes: need.homes, jobs: need.jobs, civic: [...(need.civic ?? [])], zones: [...(need.zones ?? [])], busy: [...(need.busy ?? [])], empty: [...(need.empty ?? [])] };
  const draw = (O: Option[]) => { const r = rng(hash(m.seed, m.log.length, 78)); let x = r() * O.reduce((s, o) => s + o.w, 0); for (const q of O) if ((x -= q.w) < 0) return q; return O[O.length - 1]; };
  // công trình lớn trước: chúng phá nhà cũ nên số căn còn thiếu phải tính lại sau
  const each = (n: Need) => { const o = options(m, n)[0]; if (o) { run(o.step); left.homes = (left.homes ?? 0) - o.homes; left.jobs = (left.jobs ?? 0) - o.jobs; } }; for (const i of need.marks ?? []) each({ marks: [i] }); for (const i of need.piers ?? []) each({ piers: [i] }); for (const i of need.pave ?? []) each({ pave: [i] }); for (const i of need.buses ?? []) each({ buses: [i] }); for (let i = 0; i < (need.towers ?? 0); i++) each({ towers: 1 });
  // việc công tìm đất trước, mỗi món một lượt tìm vì tìm chỗ là phần tốn nhất; hết chỗ thì mở thêm tối đa hai khu, vẫn không có thì thôi, lần sau hỏi lại
  for (const k of left.civic) for (let i = 0; i < 3; i++) { const O = options(m, { civic: [k] }); if (!O.length) break; const o = draw(O); run(o.step); if (o.step.op === 'civic') { left.homes = (left.homes ?? 0) - o.homes; left.jobs = (left.jobs ?? 0) - o.jobs; break; } } left.civic = [];
  for (let i = 0; i < 240; i++) {
    const O = options(m, left); if (!O.length) break; const o = draw(O);
    const s = o.step; run(s); if (s.op !== 'open') { left.homes = (left.homes ?? 0) - o.homes; left.jobs = (left.jobs ?? 0) - o.jobs; }
    if (s.op === 'open') { const k = left.zones.indexOf(s.zone); if (k >= 0) left.zones.splice(k, 1); } if (s.op === 'raze') left.empty.splice(left.empty.indexOf(s.building), 1); if (['widen', 'signal', 'bridge', 'calm'].includes(s.op)) left.busy.shift();
  }
});
/** đẩy mọi công trường tới xong, dùng cho ảnh và kiểm thử */
export const finish = (from: CityMap) => draft(from, (m, run) => { for (;;) { const S: Step[] = m.buildings.filter((b) => b.work && !b.gone).map((b) => ({ op: 'stage', building: b.id })); if (!S.length) return; S.forEach(run); } });
