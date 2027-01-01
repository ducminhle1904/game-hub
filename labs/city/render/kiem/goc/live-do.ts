import { generate } from '/private/tmp/city/render/wt/games/city/sim/citygen/gen.ts';
import { create } from '/private/tmp/city/render/wt/games/city/sim/core/gen.ts';
import { plan } from '/private/tmp/city/render/wt/games/city/sim/core/plan.ts';
import { digest, run } from '/private/tmp/city/render/wt/games/city/sim/core/sim.ts';
import { MODERN } from '/private/tmp/city/render/wt/games/city/sim/era/modern.ts';
const t0 = performance.now(), w = create({ seed: 1, people: 1000, era: MODERN, plan: plan(generate('modern', 1, 1000)), S: 30 }); console.log('dựng', (performance.now() - t0).toFixed(0), 'ms; người', w.people.length, 'nhà', w.hhs.length, 'xe', w.cars.length, 'đội', w.units.map((u) => u.help).join(','));
let max = 0, sum = 0, n = 0; const days = 72; for (let d = 1; d <= days; d++) { const a = performance.now(); let peak = 0; for (let h = 0; h < 24 * 6; h++) { run(w, (d - 1) * 86400 + (h + 1) * 600); let r = 0; for (const t of w.trips.values()) if (t.route.net) r++; peak = Math.max(peak, r); } const k = performance.now() - a; if (d === 24) console.log('mã băm sau 24 ngày', digest(w)); if (d % 12 === 0) console.log('ngày', d, k.toFixed(0), 'ms, xe cùng lúc nhiều nhất', peak, 'người', w.people.length, 'xe', w.cars.length, 'sổ', w.log.length); sum += k; }
console.log('tổng', sum.toFixed(0), 'ms', process.memoryUsage().heapUsed / 1e6 | 0, 'MB');
for (const e of w.log) if (e && e.k === 'crash' && e.why.some((x) => x[0] === 'drunk')) { const kids = w.log.filter((x) => x && x.by.includes(e.id)).map((x) => `${x.k}@${((x.t - e.t) / 60).toFixed(0)}`); console.log(e.id, 'ngày', Math.floor(e.t / 86400), 'giờ', ((e.t % 86400) / 3600).toFixed(2), e.n, 'who', e.who.length, 'sev', e.x.toFixed(2), kids.join(' ')); }
