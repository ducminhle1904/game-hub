// Mỗi thời: bao nhiêu ô đậu, tuyến, xe, đội; nhóm cưỡi ngựa mấy người; ô đậu cách làn bao xa, cách nhau bao xa
const dir = '/private/tmp/city/render/wt2/games/city/sim';
const { create } = await import(`${dir}/core/gen.ts`), { run } = await import(`${dir}/core/sim.ts`), { plan } = await import(`${dir}/core/plan.ts`), { generate } = await import(`${dir}/citygen/gen.ts`), { taps } = await import(`${dir}/core/world.ts`);
for (const [era, n] of [['medieval', 600], ['modern', 1000], ['future', 1000]] as const) {
  const E = (await import(`${dir}/era/${era}.ts`))[era.toUpperCase()], land = generate(era, 1, n), w = create({ seed: 1, people: n, era: E, plan: plan(land), S: 30 }); run(w, 3 * 86400);
  const party: Record<string, number> = {}, mode: Record<string, number> = {}; let bay = 0, no = 0, last = -1;
  taps.set(w, (m: { k: string; trip: number }) => { if (m.k !== 'go' || m.trip === last) return; last = m.trip; const t = w.trips.get(m.trip); mode[t.mode] = (mode[t.mode] ?? 0) + 1; if (t.mode === 'ride') { party[t.who.length] = (party[t.who.length] ?? 0) + 1; if (w.cars[t.car].bay >= 0) bay++; else no++; } });
  run(w, 5 * 86400);
  const B = [...w.map.bays.values()] as { id: number; x: number; y: number; yaw: number; rl: number; ro: number }[], off = B.slice(0, 400).map((b) => { const p = land.lanes[b.rl].path, a = p[0], c = p[p.length - 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]); return ((b.x - a[0]) * (c[1] - a[1]) - (b.y - a[1]) * (c[0] - a[0])) / L; }).sort((a, b) => a - b), near = B.slice(0, 400).map((b) => Math.min(...B.filter((o) => o !== b).map((o) => Math.hypot(o.x - b.x, o.y - b.y)))).sort((a, b) => a - b);
  console.log(era, 'chặng', land.phase, '| ô đậu', B.length, 'lệch làn', off[0]?.toFixed(2), off.at(-1)?.toFixed(2), 'cách nhau', near[0]?.toFixed(2), near[near.length >> 1]?.toFixed(2), '| tuyến', w.map.lines.map((l: { n: number; at: number[]; loop: number }) => `${l.n} xe ${l.at.length} trạm vòng ${l.loop}s`).join('; '), '| xe', w.cars.length, 'đội', w.units.map((u: { help: string }) => u.help).join(), '| chuyến', JSON.stringify(mode), 'nhóm xe', JSON.stringify(party), 'có ô', bay, 'không', no);
  console.log('  nơi:', [...new Set(w.places.map((p: { name: string; kind: string }) => p.name.replace(/\d+/g, '#')))].slice(0, 40).join(', '));
}
