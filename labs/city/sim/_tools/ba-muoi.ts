// 30 câu kể lấy ngẫu nhiên từ sổ thật, không chọn: mỗi thời một ván, rải đều. node _tools/ba-muoi.ts > results/r4/30-cau.md
import { run } from '../r2/core/sim.ts';
import { Narrator } from '../r2/core/narrate.ts';
import { KINDS } from '../r2/core/kinds.ts';
import { hidden } from '../r2/core/board.ts';
import { town } from '../r2/check/setup.ts';
import { YEAR } from '../r2/core/types.ts';
let u = 20261231; const rnd = () => { u = (Math.imul(u ^ (u >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return u / 2 ** 32; }; let n = 0;
console.log('# 30 câu kể lấy ngẫu nhiên từ sổ\n\nChạy lại: `node _tools/ba-muoi.ts`. Mỗi thời một ván 600 người, 10 năm (seed 7), bốc ngẫu nhiên có hạt giống, không bỏ câu nào. Mười câu mỗi thời: năm câu là một sự kiện bất kỳ, năm câu là cả chuỗi của một sự kiện từ hạng vừa trở lên. Bệnh vặt chiếm một phần ba sổ nên chỉ bốc một lần mỗi thời. Chỉ bốc chuyện xảy ra trong ván, không bốc phần lịch sử tóm tắt trước ngày mở sổ. Đã qua bộ chặn chuyện trẻ em, như mọi thứ người xem thấy.\n');
for (const [era, name] of [['medieval', 'Thời đầu'], ['modern', 'Hiện đại'], ['future', 'Tương lai']]) {
  const w = town(7, 600, era); run(w, 10 * YEAR); const N = new Narrator(w), L = w.log.filter((e) => e.k !== 'start' && e.t >= 0 && !hidden(w, e.id)), big = L.filter((e) => KINDS[e.k].w >= 26); let ill = 0; console.log(`## ${name}\n`);
  for (let k = 0; k < 10; k++) { const from = k < 5 ? L : big; let e = from[Math.floor(rnd() * from.length)]; while (e.k === 'ill' && ill) e = from[Math.floor(rnd() * from.length)]; if (e.k === 'ill') ill++; const s = N.story(e.id, k < 5 ? 1 : 6); console.log(`${++n}. ${s.text}  <!-- ${e.k} #${e.id} -->`); } console.log();
}
