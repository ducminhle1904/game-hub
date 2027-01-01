import { generate } from '/private/tmp/city/render/wt/games/city/sim/citygen/gen.ts';
import { create } from '/private/tmp/city/render/wt/games/city/sim/core/gen.ts';
import { plan } from '/private/tmp/city/render/wt/games/city/sim/core/plan.ts';
import { run } from '/private/tmp/city/render/wt/games/city/sim/core/sim.ts';
import { taps } from '/private/tmp/city/render/wt/games/city/sim/core/world.ts';
import { MODERN } from '/private/tmp/city/render/wt/games/city/sim/era/modern.ts';
const w = create({ seed: 1, people: 1000, era: MODERN, plan: plan(generate('modern', 1, 1000)), S: 30 }), D = 86400, h = (t: number) => `${Math.floor((t % D) / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
run(w, 25 * D + 17 * 3600); const L: any[] = []; taps.set(w, (m: any) => { const o: any = { ...m }; if (m.k === 'go') { const t = w.trips.get(m.trip)! as any; o.mode = t.mode; o.unit = t.unit; o.help = t.unit >= 0 ? w.units[t.unit].help + ' ' + w.units[t.unit].state : ''; o.t0 = t.t0; o.t1 = t.t1; o.to = t.to; o.who = [...t.who]; o.car = t.car; o.act = t.act; } L.push(o); });
run(w, 25 * D + 21.5 * 3600); const e = w.log[1959] as any; console.log('vụ', e.k, h(e.t), e.who, e.why, 'by', e.by); for (const i of e.who) if (i >= 0) console.log(i, w.people[i].name, w.people[i].sex);
const inc = [...w.incs.values()].filter((i) => i.ev === 1959); console.log('còn mở', inc.length); const W = new Set(e.who);
for (const m of L) { if (m.t < e.t - 7200 || m.t > e.t + 5400) continue; const mine = W.has(m.p) || (m.who && m.who.some((x: number) => W.has(x))) || (m.k === 'go' && m.unit >= 0); if (!mine) continue; if (m.k === 'ev') continue; if (m.k !== 'go' && !W.has(m.p)) continue; console.log(h(m.t), m.k, m.p, m.k === 'go' ? `${m.mode} ${m.help} ${h(m.t0)}->${h(m.t1)} tới ${m.to >= 0 ? w.places[m.to].name : m.to} xe ${m.car} người ${m.who}` : m.k === 'act' ? w.people[m.p].act : m.at >= 0 ? w.places[m.at].name : m.at); }
for (const x of w.log) if (x && x.t > e.t - 60 && x.by.includes(1959)) console.log('sinh ra', x.id, x.k, h(x.t));
