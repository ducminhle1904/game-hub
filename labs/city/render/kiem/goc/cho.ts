import { generate } from '/private/tmp/city/render/wt/games/city/sim/citygen/gen.ts';
const m = generate('modern', 1, 1000) as any; let max = 0, n = 0, over = 0; const by: Record<string, number> = {};
for (const s of m.spots) { const b = m.buildings[s.building], a = b.nav[s.nav]?.at; if (!a) { n++; continue; } const d = Math.hypot(a[0] - s.at[0], a[1] - s.at[1]); max = Math.max(max, d); if (d > 0.5) { over++; by[s.kind + '/' + b.kind] = (by[s.kind + '/' + b.kind] ?? 0) + 1; } }
console.log('chỗ', m.spots.length, 'không nút', n, 'lệch xa nhất', max.toFixed(2), 'quá 0,5 m', over, by); console.log('nhà', m.buildings.length, Object.entries(m.buildings.reduce((o: any, b: any) => (o[b.kind] = (o[b.kind] ?? 0) + 1, o), {})).join(' '));
