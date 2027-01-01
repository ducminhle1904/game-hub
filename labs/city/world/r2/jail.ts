import { run } from './proto/core/sim.ts'; import { YEAR } from './proto/core/types.ts'; import { town } from './proto/check/setup.ts';
const w = town(+process.argv[2], 300); run(w, 40 * YEAR); const m: Record<string, number> = {}, d: Record<string, number> = {}, A: number[] = [];
for (const e of w.log) if (e.k === 'jailed') { m[e.n] = (m[e.n] ?? 0) + 1; d[e.n] = (d[e.n] ?? 0) + e.x; }
const once = new Map<number, number>(); for (const e of w.log) if (e.k === 'jailed') once.set(e.who[0], (once.get(e.who[0]) ?? 0) + 1);
const L = w.log.filter((e) => e.k === 'brawl' || e.k === 'murder').filter((e) => { const a = (i: number) => (e.t - w.people[i].born) / YEAR; return Math.min(a(e.who[0]), a(e.who[1])) < 16; }).map((e) => `${e.k} ${((e.t - w.people[e.who[0]].born) / YEAR).toFixed(0)} tuổi đánh ${((e.t - w.people[e.who[1]].born) / YEAR).toFixed(0)} tuổi`);
const kid = w.log.filter((e) => e.k === 'die' && e.x < 16).map((e) => `${e.x.toFixed(0)}t:${e.n}`); void A;
console.log(JSON.stringify({ seed: process.argv[2], tu: m, ngay: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, +(v / m[k]).toFixed(1)])), nguoi: once.size, tung: [...once.values()].filter((x) => x === 1).length, tre: L, chettre: kid, chet: w.stat.die }));
