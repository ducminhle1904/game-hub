// Bảng 10 chuyện do bộ chọn MỚI lấy, cùng ván với 10-chuyen.md (seed 1, 300 người, 40 năm). WARM=1 thêm 13 luật ấm.
import { run } from './proto/core/sim.ts'; import { YEAR } from './proto/core/types.ts'; import { town } from './proto/check/setup.ts'; import { Narrator } from './tell2.ts'; import { Board } from './board.ts';
const w = town(1, 300); run(w, 40 * YEAR); const A = new Narrator(w), N = { vui: 'vui, ấm', cang: 'gay cấn', buon: 'buồn' }; for (const [i, x] of new Board().best(w, YEAR, 40 * YEAR, 10).entries()) console.log(`| ${i + 1} | ${N[x.bin]} | ${A.story(x.id).text} |`);
