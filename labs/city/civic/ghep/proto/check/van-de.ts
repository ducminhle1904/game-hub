// Vấn đề nào có xuất hiện trên bản đồ này, số đo nằm ở đâu so với ngưỡng. node check/van-de.ts [seed] [người] [năm] [xuất phát] [chế độ]
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { PROBLEMS } from '../content/index.ts';
import { mid, town } from './setup.ts';
const [seed = '1', people = '400', years = '10', start = 'modern', mode = 'off'] = process.argv.slice(2), w = town(+seed, +people, start, mode as 'off'), G: Record<string, number[]> = {}, S: Record<string, number[]> = {};
for (let q = 1; q <= +years * 4; q++) { run(w, (q * YEAR) / 4 + 5 * 3600); if (q < 5) continue; for (const p of PROBLEMS) if (p.levels.includes('city')) { const g = w.civ.g.c?.[p.gauge]; if (g !== undefined) { (G[p.id] ??= []).push(g); (S[p.id] ??= []).push(w.civ.n[`sev ${p.id}`] ?? 0); } } }
const comm = w.alive.map((i) => w.people[i].comm).filter((x) => x >= 0), load = w.civ.road.cnt.filter((x) => x > 0), f = (x: number) => (Math.abs(x) < 10 ? x.toFixed(3) : x.toFixed(0));
console.log(`${start} seed ${seed}: dân ${w.alive.length}, xe ${w.cars.filter((c) => c.cond > 0).length}, jam ${w.civ.n.jam?.toFixed(3)}, đi làm ${[0.25, 0.5, 0.75, 0.95].map((q) => mid(comm, q).toFixed(0)).join('/')} m, xe mỗi đường ${[0.5, 0.9, 0.99].map((q) => mid(load, q).toFixed(0)).join('/')}`);
for (const p of PROBLEMS) if (G[p.id]) console.log(`${p.id.padEnd(13)} ${p.gauge.padEnd(8)} giữa ${f(mid(G[p.id]))} cao ${f(mid(G[p.id], 0.9))}  ngưỡng ${p.ok} tới ${p.bad}  nặng TB ${(S[p.id].reduce((a, x) => a + x, 0) / S[p.id].length).toFixed(2)} max ${Math.max(...S[p.id]).toFixed(2)}`);
