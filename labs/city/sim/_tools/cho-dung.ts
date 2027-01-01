// Chỗ đứng ngoài trời nằm ở đâu: lòng đường, dải đậu, vỉa hè, hay trong khu. node _tools/cho-dung.ts <lõi>
const root = process.argv[2] ?? 'my', { generate } = await import(`../${root}/citygen/gen.ts`), { plan } = await import(`../${root}/core/plan.ts`), { near } = await import(`../${root}/citygen/geo.ts`);
for (const [era, N] of [['modern', 1000], ['medieval', 600], ['future', 1000]] as const) for (const s of [1, 2, 3, 4]) {
  const A = generate(era, s, N), P = plan(A), n = { đường: 0, đậu: 0, 'vỉa hè': 0, 'trong khu': 0 } as Record<string, number>, by: string[] = [];
  for (const x of P.sites) if (x.nooks && x.kind !== 'stop') { by.push(`${x.kind} ${x.nooks.length}`); for (const k of x.nooks) { let w = 'trong khu'; for (const e of A.edges) { const d = near([k.x, k.y], e.path).d; if (d < e.road / 2 - (e.park ?? 0)) { w = 'đường'; break; } if (d < e.road / 2) w = 'đậu'; else if (w !== 'đậu' && d < e.road / 2 + e.walk - 0.05) w = 'vỉa hè'; } n[w]++; } }
  console.log(root, era, s, JSON.stringify(n), by.join(', '));
}
