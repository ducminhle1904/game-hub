// npx tsx tools/sim.ts [số hạt] : bot chơi trọn vòng, mỗi cỡ nhóm 1..4.
import { play } from './bots.ts';

const runs = Number(process.argv[2]) || 20;
for (const size of [1, 2, 3, 4]) {
  const all = Array.from({ length: runs }, (_, k) => play(size, k + 1));
  const ok = all.filter((r) => r.done), times = ok.map((r) => r.time).sort((a, b) => a - b);
  const sum = (f: (r: (typeof all)[number]) => number) => all.reduce((s, r) => s + f(r), 0);
  const fail = all.flatMap((r, k) => (r.done ? [] : [k + 1]));
  console.log(`${size} người: xong ${ok.length}/${runs}, trung vị ${(times[times.length >> 1] ?? 0).toFixed(0)}s, nhanh nhất ${(times[0] ?? 0).toFixed(0)}s, lâu nhất ${(times.at(-1) ?? 0).toFixed(0)}s, gục ${sum((r) => r.downs)}, tuột ${sum((r) => r.slips)}${fail.length ? `, hỏng ở hạt ${fail.join(' ')}` : ''}`);
}
