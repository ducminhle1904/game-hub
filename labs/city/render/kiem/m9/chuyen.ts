// in vài chuyến lái xe và buýt của một thời: điểm đầu cuối so với ô đậu
import { generate } from '/private/tmp/city/render/wt2/games/city/sim/citygen/gen.ts';
import { create } from '/private/tmp/city/render/wt2/games/city/sim/core/gen.ts';
import { plan } from '/private/tmp/city/render/wt2/games/city/sim/core/plan.ts';
import { run } from '/private/tmp/city/render/wt2/games/city/sim/core/sim.ts';
import { taps } from '/private/tmp/city/render/wt2/games/city/sim/core/world.ts';
import { MODERN } from '/private/tmp/city/render/wt2/games/city/sim/era/modern.ts'; import { MEDIEVAL } from '/private/tmp/city/render/wt2/games/city/sim/era/medieval.ts'; import { FUTURE } from '/private/tmp/city/render/wt2/games/city/sim/era/future.ts'; const ERAS = { modern: MODERN, medieval: MEDIEVAL, future: FUTURE };
const era = process.argv[2] as 'modern', land = generate(era, 1, era === 'medieval' ? 600 : 1000), w = create({ seed: 1, people: era === 'medieval' ? 600 : 1000, era: (ERAS as any)[era], plan: plan(land as any), S: 30 } as any);
run(w, w.t + 3 * 86400); let n = 0; const seen = new Set<number>(), L: string[] = [];
taps.set(w, (m: any) => { if (m.k === 'car' && n < 14) L.push(`car ${m.p} bay ${m.at} trip ${m.trip} t ${m.t}`); if (m.k === 'line') L.push(`line ${m.p} lag ${m.at} held ${m.trip}`);
  if (m.k === 'go' && !seen.has(m.trip)) { seen.add(m.trip); const t = w.trips.get(m.trip)!; if (t.mode !== 'walk' && n++ < 14) { const r = t.route, b = t.car >= 0 ? w.cars[t.car].bay : -1, B = b >= 0 ? w.map.bays.get(b) : null; L.push(`go ${t.mode} trip ${t.id} car ${t.car} unit ${t.unit} who ${t.who.length} a ${r.a.map((x) => x.toFixed(1))} b ${r.b.map((x) => x.toFixed(1))} s0 ${r.s0} s1 ${r.s1} seg0 ${r.seg.slice(0, 3)} segZ ${r.seg.slice(-3)} bay ${b} ${B ? `${B.x.toFixed(1)},${B.y.toFixed(1)} rl ${B.rl} ro ${B.ro} yaw ${B.yaw.toFixed(2)}` : ''} ex ${t.ex.slice(0, 4)} tb ${t.tb} t0 ${t.t0} t1 ${t.t1} bus ${t.bus}`); } } });
run(w, w.t + 5 * 3600); console.log(L.slice(0, 40).join('\n')); console.log('lines', w.map.lines.map((l) => `n ${l.n} loop ${l.loop} len ${l.len.toFixed(0)} stops ${l.at.length} stay ${l.stay} lanes ${l.lanes.length} turns ${l.turns.length} at ${l.at.map((x) => x.toFixed(0))} lane ${l.lane}`).join('\n'));
