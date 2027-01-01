import { generate } from '/private/tmp/city/render/wt/games/city/sim/citygen/gen.ts';
import { create } from '/private/tmp/city/render/wt/games/city/sim/core/gen.ts';
import { plan } from '/private/tmp/city/render/wt/games/city/sim/core/plan.ts';
import { run } from '/private/tmp/city/render/wt/games/city/sim/core/sim.ts';
import { MODERN } from '/private/tmp/city/render/wt/games/city/sim/era/modern.ts';
const w = create({ seed: 1, people: 1000, era: MODERN, plan: plan(generate('modern', 1, 1000)), S: 30 }) as any, D = 86400, h = (t: number) => `ngày ${Math.floor(t / D)} ${Math.floor((t % D) / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}`;
const sky: string[] = []; for (let d = 0; d < 96; d++) { run(w, d * D + 12 * 3600); sky.push(`${d}:${w.town.weather}`); }
console.log(sky.filter((x) => !x.endsWith('clear')).join(' '));
for (const e of w.log) if (e && (e.k === 'fire' || e.k === 'spread')) { const kids = w.log.filter((x: any) => x && x.t >= e.t && x.t < e.t + 9000 && (x.by.includes(e.id))).map((x: any) => `${x.k}@${Math.round((x.t - e.t) / 60)}'${x.n ? '(' + x.n + ')' : ''}`); const p = w.places[e.at]; console.log(e.id, e.k, h(e.t), 't=' + e.t, p.kind, 'b' + p.b, p.name, 'site', p.site, 'why', e.why.map((x: any) => x[0]).join(), '|', kids.join(' ')); }
