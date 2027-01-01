import { run } from '../../sim/my/core/sim.ts';
import { DAY, HOUR, YEAR } from '../../sim/my/core/types.ts';
import { town } from '../../sim/my/check/setup.ts';
const w = town(+process.argv[2], 600, process.argv[3] as 'modern'), n: Record<string, number> = {}; const ca: string[] = []; let say = 0;
for (let d = 0; d < 40; d++) for (const h of [12, 18, 20, 22]) { run(w, d * DAY + h * HOUR); for (const p of w.people) { if (p.died >= 0 || p.left >= 0) continue; const a = (w.t - p.born) / YEAR; if (a >= 21) continue; const P = p as unknown as Record<string, number>; if (a < 18 && (P.drunk ?? P.alc ?? 0) > 0.02) say++; if (p.act !== 'drink') continue; const g = a < 1 ? '0' : a < 12 ? '1-11' : a < 18 ? '12-17' : '18-20'; n[g] = (n[g] ?? 0) + 1; if (a < 18 && ca.length < 5) { const pl = w.places[p.at]; ca.push(`${a.toFixed(1)} tuổi, ngày ${d} ${h}h, ở ${pl?.kind ?? p.at}, mẹ ${w.people[p.mom]?.act}@${w.people[p.mom]?.at === p.at ? 'cùng chỗ' : 'khác'}, bố ${w.people[p.dad]?.act}@${w.people[p.dad]?.at === p.at ? 'cùng chỗ' : 'khác'}`); } } }
console.log(process.argv[3], process.argv[2], JSON.stringify(n), `| dưới 18 có độ say: ${say}`); ca.forEach((x) => console.log('   ', x));
