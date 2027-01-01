// Mục 10: chạy lướt một năm tốn bao lâu theo số dân. node check/skim.ts [--years 4] [600,1500,2500]
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { num, town } from './setup.ts';
if (isJob) { const [people, years] = jobArgs().map(Number), w = town(1, people); run(w, YEAR); const p0 = w.alive.length, c = process.cpuUsage(), t = performance.now(); run(w, (1 + years) * YEAR); const d = process.cpuUsage(c); reply({ people, pop: [p0, w.alive.length], cpu: (d.user + d.system) / 1000 / years, wall: (performance.now() - t) / years, ev: w.log.length }); }
else {
  const N = (process.argv.find((a) => /^\d+(,\d+)+$/.test(a)) ?? '600,1500,2500').split(','), R = await pool<{ people: number; pop: number[]; cpu: number; wall: number }>(N.map((n) => [n, String(flag('years', 4))]));
  console.log('số dân lúc đầu | dân thật | ms CPU mỗi năm | ms đồng hồ mỗi năm | µs CPU mỗi người mỗi giờ'); for (const r of R) console.log(`${num(r.people)} | ${num(r.pop[0])} → ${num(r.pop[1])} | ${num(r.cpu)} | ${num(r.wall)} | ${num((r.cpu * 1000) / 288 / r.pop[1], 2)}`);
}
