// Phép kiểm 5: tốc độ và lượng dữ liệu gửi sang phần vẽ. Chạy từng cỡ một, không song song, để số không bị nhiễu.
import { Feed } from '../core/feed.ts';
import { pack } from '../core/save.ts';
import { KINDS } from '../core/kinds.ts';
import { run } from '../core/sim.ts';
import { DAY, HOUR } from '../core/types.ts';
import { loadavg } from 'node:os';
import { flag } from './pool.ts';
import { mid, num, town } from './setup.ts';
const slow = flag('slow', 5), days = flag('days', 24), warm = flag('warm', 24), row: string[] = [];
for (const people of [300, 1000, 3000]) {
  const t0 = performance.now(), w = town(1, people), made = performance.now() - t0; run(w, warm * DAY);
  const ms: number[] = [], part: number[] = []; let jobs = 0, cpu = process.cpuUsage(); const a = w.log.length;
  for (let h = 1; h <= days * 24; h++) { const s = performance.now(); jobs += run(w, warm * DAY + h * HOUR); ms.push(performance.now() - s); if (h % (days * 8) === 0) { const c = process.cpuUsage(cpu); part.push((c.user + c.system) / 1000 / (days * 8)); cpu = process.cpuUsage(); } }
  const evs = w.log.length - a, big = w.log.slice(a).filter((e) => KINDS[e.k].w >= 45).length, mean = ms.reduce((x, y) => x + y, 0) / ms.length, best = Math.min(...[0, 1, 2].map((i) => ms.slice(i * days * 8, (i + 1) * days * 8).reduce((x, y) => x + y, 0) / (days * 8))), T0 = performance.now(), c = structuredClone(w), clone = performance.now() - T0, T1 = performance.now(), size = pack(w).length, save = performance.now() - T1; void c;
  const f = new Feed(w), from = w.t, burst: number[] = []; for (let m = 1; m <= 2 * 24 * 60; m++) { run(w, from + m * 60); burst.push(f.take().length * 4); }
  const perH = (f.words * 4) / 48;
  row.push(`${String(people).padStart(5)} | ${num(w.alive.length)} | ${num(made)} | ${num(mean, 2)} | ${num(best, 2)} | ${num(Math.min(...part), 2)} | ${num(mid(ms, 0.99), 2)} | ${num(Math.max(...ms), 1)} | ${num(mean * slow, 1)} | ${num((mean * slow * 96) / 1000, 1)} | ${num((jobs / days / w.alive.length), 1)} | ${num(evs / days, 1)} | ${num(big / days, 1)} | ${num(perH / 1024, 1)} | ${num(perH / 60, 0)} | ${num(perH / 1024 / 60, 2)} | ${num(size / 1e6, 1)} | ${num(clone)} | ${num(save)}`);
}
console.log(`máy này, một luồng, Node ${process.version}, đo ${days} ngày sau ${warm} ngày cho lắng, tải máy lúc đo ${loadavg()[0].toFixed(1)}\n`);
console.log('dân lúc đầu | dân lúc đo | dựng ms | ms mỗi giờ mô phỏng | đoạn nhanh nhất | giờ CPU, đoạn nhanh nhất | p99 | lớn nhất | điện thoại chậm ' + slow + ' lần | chạy bù 4 ngày trên máy đó, giây | việc mỗi người mỗi ngày | sự kiện mỗi ngày | trong đó nặng từ 45 | KB mỗi giờ mô phỏng | byte/giây khi 1 giây = 1 phút | KB/giây khi 1 giây = 1 phút | bản lưu MB | chụp ms | đóng gói ms');
for (const r of row) console.log(r);
