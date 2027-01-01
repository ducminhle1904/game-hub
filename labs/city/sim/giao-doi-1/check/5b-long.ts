// Phép kiểm 5b: ván chạy lâu có chậm dần, bản lưu phình tới đâu. Dùng giờ CPU vì máy có thể đang bận.
import { pack } from '../core/save.ts';
import { run } from '../core/sim.ts';
import { YEAR, YEAR_DAYS } from '../core/types.ts';
import { flag } from './pool.ts';
import { num, town } from './setup.ts';
const people = flag('people', 1000), years = flag('years', 40), step = flag('step', 5), w = town(1, people);
console.log(`${people} người, năm dài ${YEAR_DAYS} ngày\nnăm | dân | ms CPU mỗi giờ mô phỏng | sự kiện trong sổ | bản lưu MB`);
for (let y = step; y <= years; y += step) { const c = process.cpuUsage(); run(w, y * YEAR); const d = process.cpuUsage(c); console.log(`${String(y).padStart(3)} | ${num(w.alive.length)} | ${num((d.user + d.system) / 1000 / (step * YEAR_DAYS * 24), 2)} | ${num(w.log.length)} | ${num(pack(w).length / 1e6, 1)}`); }
