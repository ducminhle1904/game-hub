def sub(f,pairs):
    s=open(f).read()
    for a,b,*n in pairs:
        c=s.count(a); want=n[0] if n else 1
        assert c==want,(f,c,a[:110]); s=s.replace(a,b)
    open(f,'w').write(s)
sub('core/world.ts',[
("import type { Era, Tag, VenueDef } from '../era/era.ts';","import type { Era, Tag, VenueDef } from '../era/era.ts';\nimport { eraNow, kindNow } from '../civ/era.ts';\nimport { lv } from '../civ/state.ts';"),
("""const ERAS = new Map<string, Era>();
export const addEra = (e: Era): void => { ERAS.set(e.id, e); };
export const eraOf = (w: World): Era => ERAS.get(w.era)!;
const VENUES = new Map<string, Map<string, VenueDef>>();
export const venue = (w: World, kind: string): VenueDef => {
  let m = VENUES.get(w.era);
  if (!m) VENUES.set(w.era, (m = new Map(eraOf(w).venues.map((v) => [v.kind, v]))));
  return m.get(kind)!;
};""","""/** hằng số đổi được giữa ván: xem civ/era.ts */
export const eraOf = (w: World): Era => eraNow(w);
export const venue = (w: World, kind: string): VenueDef => kindNow(w, kind);"""),
("const hh = w.hhs[p.hh], base = clamp(6 + 14 * p.tr.temper + load * 0.4 + (hh.money < 0 ? 14 : 0), 0, 92);","const hh = w.hhs[p.hh], calm = lv(w, 'calm', wardOf(w, hh.home), p.org, p.hh), base = clamp((6 + 14 * p.tr.temper + load * 0.4 + (hh.money < 0 ? 14 : 0)) * (1.6 - 0.6 * Math.min(1.8, calm)), 0, 92);"),
("const x = (0.3 + fixed(w, p.id, id, R.place)) / (1 + near(from, pl) / 350);","const x = (0.3 + fixed(w, p.id, id, R.place)) / (1 + near(from, pl) / 350) / (pl.org >= 0 ? w.orgs[pl.org].priceK : 1);"),
("export const usable =","/** nơi này thuộc khu nào */\nexport const wardOf = (w: World, place: number): number => { const l = w.places[place].lot; return l >= 0 ? w.civ.lots[l].ward : -1; };\nexport const usable ="),
])
sub('core/city.ts',[
("import { unit } from './rand.ts';","import { unit } from './rand.ts';\n\n/** số xe một làn xe chịu được trong nửa giờ trước khi bắt đầu chậm */ export const LANE = 15;"),
("      for (const e of m.adj[u]) {\n","      for (const e of m.adj[u]) {\n        if (!m.open[e]) continue;\n"),
("""  const n = nodes.length, m: CityMap = { nodes, edges, adj: nodes.map(() => []), dist: new Float64Array(n * n), next: new Int16Array(n * n), blocked: [], onEdge: edges.map(() => []) };
  edges.forEach((e, i) => { m.adj[e.a].push(i); m.adj[e.b].push(i); });
  reroute(m);
  return m;""","""  // một con sông chảy dọc giữa hai cột nút: đoạn nào cắt sông là chỗ bắc cầu được
  const n = nodes.length, col = Math.floor(w * 0.6) - 1, m: CityMap = { nodes, edges, adj: nodes.map(() => []), dist: new Float64Array(n * n), next: new Int16Array(n * n), blocked: [], onEdge: edges.map(() => []), open: edges.map(() => true), wet: edges.map((e) => e.b === e.a + 1 && e.a % w === col), lanes: edges.map(() => 1), flow: edges.map(() => 0), ft: edges.map(() => 0) };
  edges.forEach((e, i) => { m.adj[e.a].push(i); m.adj[e.b].push(i); });
  reroute(m);
  return m;"""),
])
s=open('core/city.ts').read()
s+="""
/** xe chạy hết lộ trình mất bao nhiêu giây khi đường đang đông thế này. `add`: chuyến này có góp thêm vào chỗ đông không; `feel` 0..1: bị kẹt ảnh hưởng bao nhiêu (xe cứu thương luồn được) */
export const haul = (m: CityMap, r: Route, v: number, cap: number, t: number, add: boolean, feel = 1): number => {
  let s = 0;
  const go = (e: number, len: number) => {
    const f = Math.max(0, m.flow[e] * (1 - (t - m.ft[e]) / 1800)), x = f / (m.lanes[e] * LANE * cap), jam = 1 + feel * Math.min(4, 0.8 * x * x * x);
    s += (len / v) * jam; if (add) { m.flow[e] = f + 1; m.ft[e] = t; }
  };
  if (!r.nodes.length) { go(r.e0, r.len); return s; }
  const A = m.edges[r.e0], B = m.edges[r.e1], end = r.nodes[r.nodes.length - 1];
  go(r.e0, r.nodes[0] === A.a ? r.o0 : A.len - r.o0); for (let i = 1; i < r.nodes.length; i++) { const e = edgeOf(m, r.nodes[i - 1], r.nodes[i]); go(e, m.edges[e].len); } go(r.e1, end === B.a ? r.o1 : B.len - r.o1);
  return s;
};
"""
open('core/city.ts','w').write(s)
sub('core/life.ts',[
("import { metres, route } from './city.ts';","import { haul, metres, route } from './city.ts';\nimport { BASE } from '../civ/era.ts';\nimport { bump, ext, lv } from '../civ/state.ts';"),
("    const s = fav(w, p, 'teach', near(w));","    const s = fav(w, p, age(w, p) < 6 && tagged(w, 'care').length ? 'care' : 'teach', near(w));"),
("v = mode === 'ride' ? eraOf(w).ride.v : eraOf(w).walk * slow;","v = mode === 'ride' ? Math.max(0.05, rt.len / Math.max(0.5, haul(w.map, rt, eraOf(w).ride.v, lv(w, 'roadcap') * lv(w, 'shifts'), w.t, true))) : eraOf(w).walk * slow;\n  if (mode === 'ride') { const f = lv(w, 'toll'); if (f > 0 && rt.nodes.length > 4) { hhOf(w, lead).money -= f; w.town.cash += f; w.civ.bud.in.toll += f; } } else if (act === 'work' && rt.len > 700) { const f = lv(w, 'fare') * 0.5; if (f > 0) { hhOf(w, lead).money -= f; w.town.cash += f; w.civ.bud.in.fees += f; } }"),
("  for (const p of party) { settle(w, p); enterPlace(w, p, trip.to); }\n","  for (const p of party) { settle(w, p); enterPlace(w, p, trip.to); }\n  if (trip.act === 'work' && lead) { const x = (trip.t1 - trip.t0) * BASE.walk * w.civ.pace; lead.comm = lead.comm < 0 ? x : 0.75 * lead.comm + 0.25 * x; }\n"),
("  hhOf(w, p).money -= amount;\n  const o = orgAt(w, pl); if (o) { o.cash += amount * (1 - (venue(w, pl.kind).costK ?? 0.5)); o.today += amount; }","  const o = orgAt(w, pl), v = venue(w, pl.kind); if (o && v.income === 'retail') amount *= o.priceK;\n  hhOf(w, p).money -= amount;\n  if (o && v.income === 'retail') { const c = amount * Math.min(0.95, (v.costK ?? 0.5) / o.priceK); o.cash += amount - c; ext(w, -c); o.today += 1; } else { w.town.cash += amount; w.civ.bud.in.fees += amount; }"),
("(p.edu + ((0.0021 * 24) / YEAR_DAYS) * (0.4 + p.tr.duty)","(p.edu + ((0.0021 * 24) / YEAR_DAYS) * Math.min(1.9, lv(w, 'learn', -1, pl.org)) * crowd(w, pl) * (0.4 + p.tr.duty)"),
("  if (o?.booze && h > 0.2) {","  if (o?.booze && h > 0.2) {\n    bump(w, 'uống');"),
("venueTag(w, k.at) === 'teach' &&","(venueTag(w, k.at) === 'teach' || venueTag(w, k.at) === 'care') &&"),
("      let k = (0.35 + 0.8 * p.tr.social) * (h > 17 ? 1.5 : 0.35) * (rest ? 1.3 : 1);","      let k = (0.35 + 0.8 * p.tr.social) * (h > 17 ? 1.5 : 0.35) * (rest ? 1.3 : 1) * Math.min(1.8, lv(w, 'booze'));"),
("    if (a >= 12 && hh.pantry < 1.6","    if (a > 13 && a < 32 && tagged(w, 'club').length && h > 13) add(fav(w, p, 'club', N), 'stroll', 0.9 + 0.5 * p.tr.social);\n    if (a > 58 && tagged(w, 'tea').length && h > 7 && h < 18) add(fav(w, p, 'tea', N), 'stroll', 1.1);\n    if (a >= 12 && hh.pantry < 1.6"),
("m > 260 && canDrive(w, p) && carHere(w, p) >= 0 ? m / eraOf(w).ride.v + 60","m > 260 && canDrive(w, p) && carHere(w, p) >= 0 ? (m / eraOf(w).ride.v) * (1 + jamGuess(w)) + 60"),
("const venueTag =","/** ai cũng đoán chừng đường đông cỡ nào từ mấy hôm trước, nên kẹt bất thường thì vẫn trễ */\nconst jamGuess = (w: World): number => w.civ.n.jam ?? 0;\n/** lớp đông quá thì học kém đi */\nconst crowd = (w: World, pl: Place): number => { const o = orgAt(w, pl); if (!o) return 1; let t = 0; for (const x of o.posts) if (x.who >= 0) t++; const k = pl.occ.length / Math.max(1, t); return k < 26 ? 1 : Math.max(0.45, 26 / k); };\nconst venueTag ="),
])
# offer cost tính cả hệ số giá của tiệm
sub('core/life.ts',[("(o && o.cost ? 1 + (o.cost / 14) * (1 / rich - 0.5) : 1);","(o && o.cost ? 1 + ((o.cost * (P.org >= 0 ? w.orgs[P.org].priceK : 1)) / 14) * (1 / rich - 0.5) : 1);")])
sub('core/crash.ts',[
("0.0005 * eraOf(w).ride.risk)","0.0005 * eraOf(w).ride.risk * wardRisk(w, trip))"),
("export const crash =","/** đèn đường, đội dìu người say: việc của từng khu, tính theo khu của nơi xuất phát */\nconst wardRisk = (w: World, t: Trip): number => { if (t.from < 0) return 1; const k = wardOf(w, t.from); return k < 0 ? 1 : lv(w, 'crash', k) / lv(w, 'crash'); };\nexport const crash ="),
("orChance, promote, R, roll, settle, trace, worst, weigh }","orChance, promote, R, roll, settle, trace, wardOf, worst, weigh }"),
("import { witness } from './social.ts';","import { witness } from './social.ts';\nimport { lv } from '../civ/state.ts';"),
])
sub('core/crime.ts',[("hhOf(w, inn).money += 120;","hhOf(w, inn).money += 120; w.town.cash -= 120;")])
