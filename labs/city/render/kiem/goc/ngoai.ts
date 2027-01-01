import { generate } from '/private/tmp/city/render/wt/games/city/sim/citygen/gen.ts';
import { create } from '/private/tmp/city/render/wt/games/city/sim/core/gen.ts';
import { plan } from '/private/tmp/city/render/wt/games/city/sim/core/plan.ts';
import { run } from '/private/tmp/city/render/wt/games/city/sim/core/sim.ts';
import { MODERN } from '/private/tmp/city/render/wt/games/city/sim/era/modern.ts';
const w = create({ seed: 1, people: 1000, era: MODERN, plan: plan(generate('modern', 1, 1000)), S: 30 }), D = 86400; run(w, 25 * D); const R: string[] = [];
for (let h = 0; h < 24; h++) { let bo = 0, xe = 0, vuon = 0; for (let k = 0; k < 4; k++) { run(w, 25 * D + (h + k / 4) * 3600); for (const i of w.alive) { const p = w.people[i], t = p.trip >= 0 ? w.trips.get(p.trip) : null; if (t) { if (t.mode === 'ride') xe++; else bo++; } else if (p.at >= 0 && w.places[p.at].b < 0) vuon++; } } R.push(`${h}h: bộ ${bo / 4 | 0} xe ${xe / 4 | 0} ngoài trời ${vuon / 4 | 0}`); } console.log(w.alive.length, 'người\n' + R.join('\n'));
