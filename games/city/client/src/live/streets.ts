// Tên phố. Bản đồ chỉ có từng đoạn giữa hai ngã tư, chưa có tên: nối các đoạn đi thẳng qua ngã tư thành một phố, rồi đặt tên từ danh sách của `world` (vung.json), phố gần tâm cổ nhất lấy tên cổ nhất.
import type { CityMap, Edge, Vec } from '../map/types.ts';

const NAMES = { colonial: ['Water', 'Cordage', 'Tanner', 'Meeting House', 'Cooper', 'Salt', 'Fish', 'Orchard', 'Mill', 'Common'], steam: ['Foundry', 'Canal', 'Merchant', 'Granite', 'Loom', 'Depot', 'Union', 'Chandler'], electric: ['Grand', 'Exchange', 'Tremont Hill', 'Harbor', 'Garment', 'Liberty', 'Union Pier'], modern: ['Maple', 'Elm', 'Birch Hill', 'School', 'Ferry', 'Lakeview', 'Station', 'Overlook'], future: ['Seawall', 'Terrace', 'Kelp', 'Skyline', 'Old Highway'] };
/** đường lớn thì Avenue, hẻm thì Lane, còn lại Street; tên đã có sẵn loại đường thì để nguyên */ const suffix = (n: string, cls: string): string => (/(Pier|Highway)$/.test(n) ? n : `${n} ${cls === 'main' ? 'Avenue' : cls === 'alley' ? 'Lane' : 'Street'}`);
export interface Street { name: string; edges: number[]; /** tim đường, nối liền */ path: Vec[]; len: number }
export function nameStreets(map: CityMap, /** chặng 0 tới 4: phố chỉ mang tên đã có tới lúc đó */ phase = 3): { list: Street[]; /** đoạn này thuộc phố nào */ of: Map<number, Street> } {
  const open = map.edges.filter((e) => e.open), at = new Map<number, Edge[]>(); for (const e of open) for (const n of [e.a, e.b]) at.set(n, [...(at.get(n) ?? []), e]);
  /** hướng rời ngã tư `n` theo đoạn này */ const dir = (e: Edge, n: number): Vec => { const p = e.a === n ? e.path : [...e.path].reverse(), [x, y] = p[0], q = p.find((v) => Math.hypot(v[0] - x, v[1] - y) > 8) ?? p[p.length - 1], d = Math.hypot(q[0] - x, q[1] - y) || 1; return [(q[0] - x) / d, (q[1] - y) / d]; };
  /** đoạn đi tiếp gần thẳng nhất, và cả hai phía đều coi nhau là thẳng nhất */ const on = (e: Edge, n: number): Edge | null => { const a = dir(e, n); let best: Edge | null = null, s = -0.82; for (const f of at.get(n)!) { if (f === e) continue; const b = dir(f, n), c = a[0] * b[0] + a[1] * b[1]; if (c < s) { s = c; best = f; } } return best; };
  const of = new Map<number, Street>(), list: Street[] = [];
  for (const e of open) {
    if (of.has(e.id)) continue; const S: Street = { name: '', edges: [e.id], path: [...e.path], len: e.len }; of.set(e.id, S);
    for (const end of [e.b, e.a]) { let n = end, c = e; if (end === e.a) S.path.reverse(); for (;;) { const f = on(c, n); if (!f || of.has(f.id) || on(f, n) !== c) break; of.set(f.id, S); S.edges.push(f.id); S.len += f.len; S.path.push(...(f.a === n ? f.path : [...f.path].reverse()).slice(1)); n = f.a === n ? f.b : f.a; c = f; } }
    list.push(S);
  }
  const middle = (s: Street) => { const p = s.path[s.path.length >> 1]; return Math.hypot(p[0], p[1]); }, names = Object.values(NAMES).slice(0, phase + 1).flat(), byId = new Map(open.map((e) => [e.id, e])), rank = [...list].sort((a, b) => b.len / (80 + middle(b)) - a.len / (80 + middle(a)));
  rank.forEach((s, i) => { const big = s.edges.filter((k) => byId.get(k)!.cls === 'main').length * 2 > s.edges.length, n = names[i % names.length]; s.name = suffix(i < names.length ? n : `${['North', 'South', 'East', 'West'][Math.floor(i / names.length) - 1] ?? 'Upper'} ${n}`, big && phase ? 'main' : /* 1700 chưa có đại lộ */ big ? '' : byId.get(s.edges[0])!.cls); });
  return { list, of };
}
