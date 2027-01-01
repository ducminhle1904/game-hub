import { run } from '../../sim/my/core/sim.ts';
import { DAY, HOUR, YEAR } from '../../sim/my/core/types.ts';
import { town } from '../../sim/my/check/setup.ts';
// Người đang mang thai có ngồi uống rượu không, và người chưa đủ tuổi uống có uống không. Dò mỗi giờ.
const w = town(+process.argv[2], 600, process.argv[3] as 'modern'), bau = new Set<string>(), tre = new Set<string>(); let uong = 0, thai = 0;
for (let d = 0; d < 40; d++) for (const h of [18, 20, 22]) { run(w, d * DAY + h * HOUR); for (const p of w.people) { if (p.died >= 0 || p.left >= 0) continue; if (p.preg) thai++; if (p.act !== 'drink') continue; uong++; const a = (w.t - p.born) / YEAR; if (p.preg) bau.add(`${p.id}@${d}`); if (a < 21) tre.add(`${a.toFixed(0)}`.padStart(2) + `@${p.id}@${d}`); } }
console.log(process.argv[3], `lượt đang uống ${uong}, lượt mang thai ${thai}; đêm mà người mang thai ngồi uống: ${bau.size}; đêm mà người dưới 21 uống: ${tre.size}, nhỏ nhất ${[...tre].map((x) => +x.slice(0, 2)).sort((a, b) => a - b)[0] ?? '-'} tuổi`);
