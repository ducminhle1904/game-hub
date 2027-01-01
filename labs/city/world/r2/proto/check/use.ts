// Một ngày dùng vào việc gì: giờ trung bình mỗi người lớn mỗi ngày theo việc, và mức say khi rời quán
import { create } from '../core/gen.ts';
import { run } from '../core/sim.ts';
import { DAY, YEAR } from '../core/types.ts';
import { MODERN } from '../era/modern.ts';
import { MEDIEVAL } from '../era/medieval.ts';
import { age, drunk } from '../core/world.ts';
const [seed = '1', people = '300', era = 'modern'] = process.argv.slice(2);
const w = create({ seed: +seed, people: +people, era: era === 'modern' ? MODERN : MEDIEVAL });
run(w, YEAR);
const h: Record<string, number> = {}, byHour: Record<string, number[]> = {}; let n = 0, tipsy = 0, wheel = 0, add = 0;
for (let t = YEAR; t < YEAR + 12 * DAY; t += 900) {
  run(w, t);
  for (const i of w.alive) { const p = w.people[i]; if (age(w, p) < 18) continue; n++; const k = p.trip >= 0 ? `đi ${w.trips.get(p.trip)!.mode}` : p.scene >= 0 ? 'hiện trường' : p.act; h[k] = (h[k] ?? 0) + 1; (byHour[k] ??= Array(24).fill(0))[Math.floor((t % DAY) / 3600)]++; if (drunk(p, t) > 0.4) tipsy++; if (drunk(p, t) > 0.3 && p.trip >= 0 && w.trips.get(p.trip)!.drive === i) wheel++; }
}
for (const i of w.alive) add += w.people[i].addict > 0.5 ? 1 : 0;
for (const [k, v] of Object.entries(h).sort((a, b) => b[1] - a[1])) console.log(k.padEnd(14), ((24 * v) / n).toFixed(2).padStart(6), 'giờ  ', byHour[k].map((x) => Math.round((100 * x) / (n / 24))).join(' '));
console.log('say', ((100 * tipsy) / n).toFixed(2) + '%', 'lần lái khi say (mẫu 15 phút)', wheel, 'nghiện', add);
