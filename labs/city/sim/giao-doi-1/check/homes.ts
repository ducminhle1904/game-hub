// Lõi có thấy đủ căn hộ và giường trên bản đồ của `art` không. node check/homes.ts
import { generate } from '../citygen/gen.ts'; import { plan } from '../core/plan.ts';
for (const [era, n] of [['modern', 1000], ['medieval', 600], ['medieval', 1000], ['future', 1000]] as const) for (const seed of [1, 2]) {
  const A = generate(era, seed, n), P = plan(A), by: Record<string, number> = {}; let beds = 0, seen = 0;
  for (const h of A.homes) if (!h.gone) { const k = A.buildings[h.building].kind; by[k] = (by[k] ?? 0) + 1; beds += h.beds.length; }
  const S = P.sites.filter((s) => s.kind === 'home' || s.kind === 'flats'); for (const s of S) seen += s.seats.sleep?.length ?? 0;
  const mixed = P.sites.filter((s) => s.kind !== 'home' && s.kind !== 'flats' && s.seats.sleep?.length).length;
  console.log(era, n, 'seed', seed, 'căn của art', A.homes.filter((h) => !h.gone).length, JSON.stringify(by), 'giường', beds, '| lõi thấy', S.length, 'căn', seen, 'giường; tiệm có lẫn giường', mixed);
}
