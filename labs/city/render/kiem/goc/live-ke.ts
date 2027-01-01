const R = '/private/tmp/city/render/wt/games/city/sim/';
const { generate } = await import(R + 'citygen/gen.ts'), { create } = await import(R + 'core/gen.ts'), { plan } = await import(R + 'core/plan.ts'), { run } = await import(R + 'core/sim.ts'), { MODERN } = await import(R + 'era/modern.ts'), { Narrator } = await import(R + 'core/narrate.ts'), { Teller, when } = await import(R + 'core/tell.ts'), { chain, brief } = await import(R + 'core/story.ts'), { KINDS } = await import(R + 'core/kinds.ts');
const w = create({ seed: 1, people: 1000, era: MODERN, plan: plan(generate('modern', 1, 1000)), S: 30 }); run(w, 27 * 86400);
const n = new Narrator(w); console.log(n.story(1959, 12).text); const c = brief(chain(w, 1959)), T = new Teller(w); let prev: any; for (const e of c) { console.log('  -', when(e.t), e.k, '|', T.line(e, prev), '|', JSON.stringify(e.why), 'by', e.by); prev = e; }
for (const e of w.log) if (e.id >= 1959 && e.by.includes(1959)) console.log('  =>', when(e.t), e.k, n.story(e.id, 1).text);
console.log('--- tin nặng từ 30 trở lên, ngày 25'); let k = 0; for (const e of w.log) if (e.t >= 25 * 86400 && e.t < 26 * 86400 && KINDS[e.k].w >= 25) { console.log(when(e.t), e.k, KINDS[e.k].w, '|', n.story(e.id, 1).text); if (++k > 40) break; }
const f = w.places.filter((p: any) => p.kind === 'home').slice(0, 3).map((p: any) => [p.name, p.b, p.site, p.x, p.y]); console.log(f, w.places.length, w.units.map((u: any) => [u.help, w.places[u.base].name]));
const p = w.people[w.log[1959].who[0]]; console.log(p.name, p.act, p.org, (w.log[1959].t - p.born) / 86400 / 12);
