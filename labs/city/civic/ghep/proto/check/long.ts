// Mục 10: 300 năm. Cắt sổ có đổi lịch sử không, bản lưu to cỡ nào, kéo về một năm cũ có ra đúng lịch sử không.
// node check/long.ts [--people 450] [--years 60] [--every 10] [--seed 1] [--copies 1]
import { gzipSync } from 'node:zlib';
import { generate } from '../citygen/gen.ts';
import { annals, frame, memo, revive, trim } from '../core/frame.ts';
import { create } from '../core/gen.ts';
import { plan } from '../core/plan.ts';
import { digest, onYear, run } from '../core/sim.ts';
import { Board } from '../core/board.ts';
import { chain } from '../core/story.ts';
import { YEAR, type World } from '../core/types.ts';
import { flag } from './pool.ts';
import { mid, num } from './setup.ts';
const people = flag('people', 1000), years = flag('years', 60), every = flag('every', 10), seed = flag('seed', 1), S = 30, era = process.argv.includes('medieval') ? 'medieval' : 'modern';
const map = () => plan(generate(era, seed, people)), make = () => create({ seed, people, start: era as 'modern', plan: map(), S }), kb = (b: Uint8Array) => gzipSync(b, { level: 6 }).length / 1024;
/** chỉ băm phần tương lai: các sự kiện từ năm `y` và trạng thái cuối. Sổ cũ đã cắt thì không so */
const tail = (w: World, y: number): string => { const c = { ...w, log: w.log.filter((e) => e && e.t >= y * YEAR) } as World; return digest(c) + c.log.map((e) => e.kin).join('').length; };
// ván A: cắt sổ mỗi năm, chụp ảnh mỗi `every` năm
const a = make(), m = memo(), sift = new Board(), shots = new Map<number, Uint8Array>(), rows: string[] = []; let picked = 0, cpu = 0, side = 0; const marks: number[] = [];
onYear.set(a, (w) => {
  const c = process.cpuUsage(), y = Math.round(w.t / YEAR), best = sift.best(w, w.t - YEAR, w.t, m.top).map((x) => x.id); marks.push(...best); picked += best.length; trim(w, m, best);
  if (y % every === 0) { const f = frame(w, m); shots.set(y, f); if (y % (every * 2) === 0 || y === years) rows.push(`${String(y).padStart(4)} | ${num(w.alive.length)} | ${num(w.people.length)} | ${num(w.log.length)} | ${num(w.log.filter(Boolean).length)} | ${num(m.keep.size)} | ${num(kb(f))} | ${num(kb(annals(w, m)))}`); }
  const d = process.cpuUsage(c); side += (d.user + d.system) / 1000;
});
const c0 = process.cpuUsage(); run(a, years * YEAR); const d0 = process.cpuUsage(c0); cpu = (d0.user + d0.system) / 1000 - side;
console.log(`seed ${seed}, ${people} người, ${era}, ${years} năm: mô phỏng ${num(cpu / 1000, 1)} giây CPU (${num(cpu / years)} ms mỗi năm), cắt sổ và chụp ảnh thêm ${num(side / years)} ms mỗi năm\n`);
console.log('năm | dân | từng có mặt | sự kiện đã xảy ra | còn trong sổ | trong sử (giữ mãi) | một ảnh chụp, KB gzip | sử, KB gzip'); for (const r of rows) console.log(r);
const A = annals(a, m), F = [...shots.values()].map(kb); console.log(`\n${shots.size} ảnh chụp, giữa ${num(mid(F))} KB, tổng ${num(F.reduce((x, y) => x + y, 0) / 1024, 1)} MB; sử ${num(kb(A) / 1024, 2)} MB`);
let whole = 0, deep = 0; for (const id of marks) { const c = chain(a, id, Infinity), top = c[0]; deep = Math.max(deep, c.length); if (top.by.length === 0) whole++; } console.log(`chuỗi nguyên nhân của ${num(marks.length)} mốc lớn còn đủ tới gốc: ${num(whole)}; chuỗi dài nhất ${num(deep)} mắt`);
const dead = a.people.filter((p) => p.died >= 0), kin = dead.filter((p) => (p.mom < 0 || a.people[p.mom]) && p.kids.every((k) => a.people[k])).length; console.log(`gia phả: ${num(kin)}/${num(dead.length)} người đã mất còn đủ cha mẹ, con cái; ${num(dead.filter((p) => a.log.some((e) => e?.k === 'die' && e.who[0] === p.id)).length)} người còn sự kiện mất`);
let ok = whole === marks.length;
if (years <= 80) { // ván B: không cắt, không chụp. Phải ra cùng lịch sử
  const b = make(); run(b, years * YEAR); const same = tail(a, years - 2) === tail(b, years - 2); ok &&= same; console.log(`${same ? 'ĐẠT ' : 'HỎNG'} cắt sổ mỗi năm có đổi lịch sử không: ${tail(a, years - 2)} so với ${tail(b, years - 2)}`);
}
// kéo về vài năm cũ rồi chạy tiếp tới ảnh kế: phải trùng từng byte với ảnh đã chụp lúc đó
for (const y of [...shots.keys()].filter((_, i, all) => i % Math.max(1, Math.floor(all.length / 4)) === 0 && i < all.length - 1)) {
  const t0 = performance.now(), r = revive(shots.get(y)!, A, map()), t1 = performance.now(), m2 = memo(); m2.keep = new Set([...m.keep].filter((i) => i < r.log.length));
  onYear.set(r, (w) => { if (Math.round(w.t / YEAR) < y + every) trim(w, m2, []); }); run(r, (y + every) * YEAR); const q = decodeTail(r, y), z = decodeTail(revive(shots.get(y + every)!, A, map()), y); ok &&= q === z;
  console.log(`${q === z ? 'ĐẠT ' : 'HỎNG'} nạp ảnh năm ${y} (${num(t1 - t0)} ms) rồi chạy tới năm ${y + every} (${num(performance.now() - t1)} ms): ${q} so với ${z}`);
}
function decodeTail(w: World, y: number): string { void y; const c = { ...w, log: w.log.filter((e) => e && e.t >= w.t - 1.5 * YEAR) } as World; return digest(c); }
console.log(ok ? '\nĐẠT' : '\nHỎNG'); process.exit(ok ? 0 : 1);
