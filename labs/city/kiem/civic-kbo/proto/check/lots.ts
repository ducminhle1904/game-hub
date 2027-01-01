// Kiểu cai trị bốc thăm chưa ván nào tự đi tới, nên ép một thành phố tương lai dùng nó rồi soi. node check/lots.ts <seed> [năm]
import { run } from '../core/sim.ts'; import { YEAR } from '../core/types.ts'; import { audit } from './audit.ts'; import { town } from './setup.ts';
const seed = +(process.argv[2] ?? 1), years = +(process.argv[3] ?? 20), w = town(seed, 400, 'future'); run(w, 0.2 * YEAR); w.civ.regime = 'lots'; const bad: string[] = [];
for (let y = 1; y <= years; y++) { run(w, y * YEAR + 5 * 3600); bad.push(...audit(w).slice(0, 3)); }
const M = w.log.filter((e) => e.k === 'mayor'), c = (k: string) => w.log.filter((e) => e.k === k).length;
console.log(`seed ${seed}, ${years} năm: cuối ván kiểu ${w.civ.regime}, đổi người ${M.length} lần, ${new Set(M.map((e) => e.who[0])).size} người khác nhau, việc đã làm ${c('act')}, đỡ ${c('worked')}, hỏng ${c('failed')}, dân ${w.alive.length}, lỗi trạng thái ${bad.length} ${bad[0] ?? ''}`);
