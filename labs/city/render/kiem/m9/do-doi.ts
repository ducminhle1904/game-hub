// Lõi nói gì về các vụ quanh một giờ: node do-doi.ts <era> <giờ bắt đầu> <phút theo dõi>
import { generate } from '/private/tmp/city/render/wt2/games/city/sim/citygen/gen.ts';
import { create } from '/private/tmp/city/render/wt2/games/city/sim/core/gen.ts';
import { plan } from '/private/tmp/city/render/wt2/games/city/sim/core/plan.ts';
import { run } from '/private/tmp/city/render/wt2/games/city/sim/core/sim.ts';
import { MEDIEVAL } from '/private/tmp/city/render/wt2/games/city/sim/era/medieval.ts';
import { MODERN } from '/private/tmp/city/render/wt2/games/city/sim/era/modern.ts';
import { FUTURE } from '/private/tmp/city/render/wt2/games/city/sim/era/future.ts';
const [era, t0, mins] = process.argv.slice(2), E = { medieval: MEDIEVAL, modern: MODERN, future: FUTURE }[era]!, n = era === 'medieval' ? 600 : 1000;
const w = create({ seed: 1, people: n, era: E, plan: plan(generate(era as 'modern', 1, n)), S: 30 }); run(w, +t0);
let last = ''; for (let m = 0; m < +mins * 4; m++) { run(w, +t0 + m * 15); for (const i of w.incs.values()) { const U = w.units.filter((u) => u.inc === i.id).map((u) => { const t = w.trips.get(u.trip); return `${u.help}:${u.state}${t ? `(đi ${Math.round((t.t0 - i.t) / 6) / 10}p tới ${Math.round((t.t1 - i.t) / 6) / 10}p, ${Math.round(t.route.len)}m, base ${u.base})` : ''}`; }).join(' '), s = `#${i.id} ${i.kind} t=${i.t} found=${Math.round((i.found - i.t) / 6) / 10}p hurt=${i.hurt.map((k) => `${k}:${w.people[k].hurt?.sev.toFixed(2)}`)} open=${i.open} ${U}`; if (i.t > +t0 - 600 && !last.includes(s)) { console.log(`+${((w.t - i.t) / 60).toFixed(1)}p`, s); last += s; } } }
