// Cái gì đang dùng được. Bản đồ chứa cả đường dự kiến, nhà đã phá và chỗ cũ (để số hiệu không đổi), nên mọi nơi đọc bản đồ phải hỏi qua đây.
import type { Building, CityMap, Era, Lane, Phase, Spot, Turn, Walk } from './types.ts';
/** bảng số nào dùng cho chặng nào; hơi nước và điện mượn bảng hiện đại */
export const ERA_OF: Record<Phase, Era> = { 0: 'medieval', 1: 'modern', 2: 'modern', 3: 'modern', 4: 'future' }, FIRST: Record<Era, Phase> = { medieval: 0, modern: 3, future: 4 };
export const eraNow = (m: CityMap) => ERA_OF[m.phase], eraOf = (b: { phase: Phase }) => ERA_OF[b.phase];
export const hash = (...k: number[]) => { let h = 0x811c9dc5; for (const x of k) { h = Math.imul(h ^ (x | 0), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; } return h >>> 0; };

/** Sửa bản đồ mà không đụng bản cũ: món nào sửa thì chép món đó. `null`: đang dựng lần đầu, sửa thẳng. */
let mine: WeakSet<object> | null = null;
export const editing = <T>(f: () => T): T => { const was = mine; mine = new WeakSet(); try { return f(); } finally { mine = was; } };
type Row = { [K in keyof CityMap]: CityMap[K] extends { id: number }[] ? K : never }[keyof CityMap];
export function own<K extends Row>(m: CityMap, k: K, i: number): CityMap[K][number] {
  const list = m[k] as unknown as Record<string, unknown>[], o = list[i]; if (!mine || mine.has(o)) return o as never;
  const c: Record<string, unknown> = { ...o }; for (const p in c) if (Array.isArray(c[p])) c[p] = (c[p] as unknown[]).slice(); list[i] = c; mine.add(c); return c as never;
}

export const nodeOn = (m: CityMap, n: number) => m.nodes[n].edges.some((e) => m.edges[e].open);
export const laneOn = (m: CityMap, l: Lane) => m.edges[l.edge].open && m.edges[l.edge].cars;
/** quay đầu chỉ ở chỗ cùng đường: nút chỉ còn đúng một đoạn cho xe chạy */
export const turnOn = (m: CityMap, t: Turn) => laneOn(m, m.lanes[t.from]) && laneOn(m, m.lanes[t.to]) && (t.side !== 'back' || m.nodes[t.node].edges.filter((e) => m.edges[e].open && m.edges[e].cars).length === 1);
/** góc phố và vạch sang đường mở cùng nút; vỉa hè mở cùng đường; lối trong công viên mở cùng khu */
export const walkOn = (m: CityMap, w: Walk) => (w.node >= 0 ? nodeOn(m, w.node) : w.block >= 0 ? m.blocks[w.block].open : m.edges[w.edge].open);
export const standing = (b: Building) => !b.gone;
/** chỗ này có dùng được lúc này không: nhà còn đó, tầng đó không vướng thi công */
export const spotOn = (m: CityMap, s: Spot) => { const b = m.buildings[s.building]; return !s.gone && !b.gone && (!b.work || m.rooms[s.room].floor < b.work.floors); };
/** xe ở làn nào cũng tới được mọi làn khác */
export function joined(m: CityMap): boolean {
  const L = m.lanes.filter((l) => laneOn(m, l)), f = new Map<number, number[]>(), g = new Map<number, number[]>(); for (const t of m.turns) if (turnOn(m, t)) { f.set(t.from, [...(f.get(t.from) ?? []), t.to]); g.set(t.to, [...(g.get(t.to) ?? []), t.from]); }
  const all = (n: Map<number, number[]>) => { const s = new Set([L[0].id]), q = [L[0].id]; while (q.length) for (const j of n.get(q.pop()!) ?? []) if (!s.has(j)) { s.add(j); q.push(j); } return s.size === L.length; }; return all(f) && all(g);
}
