// Dòng dữ liệu sang phần vẽ và chỗ ngồi thiếu ở đâu. node check/bytes.ts
import { Feed } from '../core/feed.ts';
import { run } from '../core/sim.ts';
import { DAY, YEAR } from '../core/types.ts';
import { num, town } from './setup.ts';
const w = town(1), t0 = YEAR + 2 * DAY; run(w, t0); const f = new Feed(w), per: number[] = [], miss: Record<string, [number, number]> = {}; let peak = 0;
for (let t = t0; t < t0 + 4 * DAY; t += 60) { run(w, t); const b = f.take().length * 4; per.push(b); peak = Math.max(peak, b); if (t % 1800 === 0) for (const i of w.alive) { const p = w.people[i]; if (p.at < 0 || w.places[p.at].b < 0) continue; const m = (miss[w.places[p.at].kind] ??= [0, 0]); m[1]++; if (p.spot < 0) m[0]++; } }
const S = w.S, avg = per.reduce((a, b) => a + b, 0) / per.length, sort = [...per].sort((a, b) => a - b), at = (q: number) => sort[Math.floor(per.length * q)];
console.log(`${num(w.alive.length)} người, S = ${S}: trung bình ${num((avg / 60) * S / 1024, 2)} KB mỗi giây thật ở 1×, p99 ${num((at(0.99) / 60) * S / 1024, 1)}, đỉnh ${num((peak / 60) * S / 1024, 1)}; ở 8× trung bình ${num((avg / 60) * S * 8 / 1024, 1)}`);
console.log(`chuyến và việc mỗi ngày: ${Object.entries(f.count).map(([k, v]) => `${k} ${num(v / 4)}`).join(', ')}`);
console.log('nơi thiếu chỗ (phần lượt người có mặt mà không có ghế, giường, chỗ đứng):'); for (const [k, [a, b]] of Object.entries(miss).sort((x, y) => y[1][0] - x[1][0]).slice(0, 8)) console.log(`  ${k}: ${num((100 * a) / b, 1)}% của ${num(b)}`);
const by: Record<string, [number, number]> = {}; for (const p of w.places) if (p.b >= 0 && p.kind !== 'home') { const m = (by[p.site] ??= [0, 0]); m[1]++; if (p.closed) m[0]++; } console.log('mặt bằng đang đóng: ' + Object.entries(by).filter(([, m]) => m[0]).map(([k, m]) => `${k} ${m[0]}/${m[1]}`).join(', '));
