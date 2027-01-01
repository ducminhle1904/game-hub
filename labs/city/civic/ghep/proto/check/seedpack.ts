// Mục 10: thành phố có sẵn 20 năm quá khứ, đóng gói thành một file tải về. Đo cỡ file, thời gian nạp, và nạp xong chạy tiếp có trùng với ván chạy liền không.
// node check/seedpack.ts [--years 20] [modern|medieval] [--seed 1]
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { generate } from '../citygen/gen.ts';
import { annals, frame, memo, revive, trim } from '../core/frame.ts';
import { plan } from '../core/plan.ts';
import { digest, onYear, run } from '../core/sim.ts';
import { Board } from '../core/board.ts';
import { DAY, YEAR, type World } from '../core/types.ts';
import { flag } from './pool.ts';
import { num, town } from './setup.ts';
const era = process.argv.includes('medieval') ? 'medieval' : 'modern', people = era === 'modern' ? 1000 : 600, seed = flag('seed', 1), years = flag('years', 20), w = town(seed, people, era), m = memo(), s = new Board(), t0 = performance.now();
onYear.set(w, (x) => { if (Math.round(x.t / YEAR) <= years) trim(x, m, s.best(x, x.t - YEAR, x.t, m.top).map((y) => y.id)); });
run(w, years * YEAR); const live = performance.now() - t0, f = frame(w, m), a = annals(w, m), kb = (b: Uint8Array) => num(b.length / 1024), br = (b: Uint8Array) => brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } });
writeFileSync(new URL(`../../results/r2/snap/${era}-${seed}.br`, import.meta.url), br(f));
console.log(`${era} seed ${seed}, ${years} năm, ${num(w.alive.length)} dân, ${num(w.log.length)} sự kiện từng có`);
console.log(`ảnh chụp ${kb(f)} KB thô, ${kb(gzipSync(f, { level: 9 }))} KB gzip, ${kb(br(f))} KB brotli; sử ${kb(gzipSync(a, { level: 9 }))} KB gzip, ${kb(br(a))} KB brotli. Tổng tải ${num((br(f).length + br(a).length) / 1024)} KB`);
const t1 = performance.now(), P = plan(generate(era, seed, people)), t2 = performance.now(), r = revive(f, a, P), t3 = performance.now();
console.log(`chạy sẵn ${num(live / 1000, 1)} giây; nạp: dựng bản đồ và bảng đường ${num(t2 - t1)} ms, đọc ảnh ${num(t3 - t2)} ms, cộng ${num(t3 - t1)} ms`);
// chạy tiếp hai năm ở cả hai bên
const rest = (x: World) => { run(x, years * YEAR + 1.5 * YEAR); return digest({ ...x, log: x.log.filter((e) => e && e.t >= years * YEAR) } as World); }, A = rest(w), B = rest(r); console.log(`${A === B ? 'ĐẠT ' : 'HỎNG'} chạy tiếp 18 ngày: ván liền ${A}, ván nạp ${B}`); void DAY; process.exit(A === B ? 0 : 1);
