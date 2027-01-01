// Phép kiểm 3: độ đa dạng. "Một chuyện" là chuỗi nguyên nhân chính của một sự kiện đáng kể (nặng từ 30), bỏ tên riêng, giữ loại, vai và yếu tố đẩy.
// Đếm số chuỗi khác nhau theo thời gian, ở nhiều mức thô mịn, vì đếm quá mịn thì cái gì cũng mới còn quá thô thì cái gì cũng cũ.
import { run } from '../core/sim.ts';
import { brief, chain, sig } from '../core/story.ts';
import { KINDS } from '../core/kinds.ts';
import { YEAR } from '../core/types.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { num, town } from './setup.ts';
const VIEWS: [string, 1 | 2 | 3, number][] = [['A. chỉ loại, 2 mắt', 1, 2], ['B. chỉ loại, 3 mắt', 1, 3], ['C. loại + quan hệ, 3 mắt', 2, 3], ['D. loại + quan hệ + yếu tố, 3 mắt', 3, 3], ['E. loại + quan hệ, 5 mắt', 2, 5], ['F. loại + quan hệ + yếu tố, cả chuỗi', 3, 60]];
interface Out { n: number[]; d: number[][]; once: number[]; keys: string[][]; top: [string, number][]; len: number[] }
if (isJob) {
  const [seed, people, years, era] = jobArgs(), w = town(+seed, +people, era), sets = VIEWS.map(() => new Map<string, number>()), o: Out = { n: [], d: VIEWS.map(() => []), once: [], keys: [], top: [], len: [] };
  let at = 0, n = 0;
  for (let y = 1; y <= +years; y++) {
    run(w, y * YEAR);
    for (; at < w.log.length; at++) { const e = w.log[at]; if (KINDS[e.k].w < 30) continue; n++; const c = brief(chain(w, e.id)); o.len[c.length] = (o.len[c.length] ?? 0) + 1; VIEWS.forEach(([, lv, k], i) => { const s = c.slice(-k).map((x) => sig(x, lv)).join('>'); sets[i].set(s, (sets[i].get(s) ?? 0) + 1); }); }
    o.n.push(n); sets.forEach((s, i) => o.d[i].push(s.size));
  }
  o.once = sets.map((s) => [...s.values()].filter((v) => v === 1).length); o.keys = [2, 3, 4].map((i) => [...sets[i].keys()]); o.top = [...sets[2]].sort((a, b) => b[1] - a[1]).slice(0, 12);
  for (let i = 0; i < o.len.length; i++) o.len[i] ??= 0;
  reply(o);
} else {
  const N = flag('seeds', 4), years = flag('years', 100), people = flag('people', 300), era = process.argv.includes('medieval') ? 'medieval' : 'modern';
  const R = await pool<Out>(Array.from({ length: N }, (_, i) => [String(i + 1), String(people), String(years), era])), marks = [1, 2, 5, 10, 20, 30, 50, 75, 100, 150, 200].filter((y) => y <= years), avg = (f: (r: Out) => number) => R.reduce((s, r) => s + f(r), 0) / N;
  console.log(`${N} seed, ${people} người, ${years} năm, thời ${era}; trung bình các seed. Số chuyện đáng kể và số khung chuyện khác nhau đã gặp:\n`);
  console.log(`${'năm'.padEnd(38)}${marks.map((y) => String(y).padStart(8)).join('')}`); console.log(`${'số chuyện'.padEnd(38)}${marks.map((y) => num(avg((r) => r.n[y - 1])).padStart(8)).join('')}`);
  VIEWS.forEach(([name], i) => console.log(`${name.padEnd(38)}${marks.map((y) => num(avg((r) => r.d[i][y - 1])).padStart(8)).join('')}`));
  const h = Math.floor(years / 2), q = Math.max(1, Math.floor(years / 10));
  console.log(`\n${'mức'.padEnd(38)}  độ dốc nửa sau  trùng cả ván  trùng ${q} năm đầu  trùng ${q} năm cuối  còn mới (Good-Turing)`);
  VIEWS.forEach(([name], i) => { const beta = avg((r) => Math.log(r.d[i][years - 1] / r.d[i][h - 1]) / Math.log(r.n[years - 1] / r.n[h - 1])), dup = (a: number, b: number) => avg((r) => 1 - (r.d[i][b - 1] - (a ? r.d[i][a - 1] : 0)) / (r.n[b - 1] - (a ? r.n[a - 1] : 0))); console.log(`${name.padEnd(38)}${num(beta, 2).padStart(16)}${num(100 * dup(0, years), 1).padStart(13)}%${num(100 * dup(0, q), 1).padStart(16)}%${num(100 * dup(years - q, years), 1).padStart(17)}%${num(100 * avg((r) => r.once[i] / r.n[years - 1]), 1).padStart(18)}%`); });
  console.log('\nđộ dốc: số khung mới tăng theo (số chuyện)^dốc. 1 là chuyện nào cũng mới, 0 là đã cạn.');
  if (N > 1) for (const [name, i] of [['C', 0], ['D', 1], ['E', 2]] as const) { let s = 0, k = 0; for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a !== b) { const B = new Set(R[b].keys[i]); s += R[a].keys[i].filter((x) => B.has(x)).length / R[a].keys[i].length; k++; } console.log(`khung ${name} của một ván cũng có ở ván khác: ${num((100 * s) / k)}%`); }
  const L = R[0].len.map((_, i) => avg((r) => r.len[i] ?? 0)), T = L.reduce((a, b) => a + b, 0); console.log(`\nđộ dài chuỗi: ${[[1, 1], [2, 2], [3, 3], [4, 5], [6, 9], [10, 19], [20, 60]].map(([a, b]) => `${a}${b > a ? '-' + b : ''} mắt ${num((100 * L.slice(a, b + 1).reduce((x, y) => x + y, 0)) / T)}%`).join(', ')}`);
  console.log(`\nkhung C hay gặp nhất ở seed 1:\n${R[0].top.map(([k, v]) => `${String(v).padStart(6)} (${num((100 * v) / R[0].n[years - 1], 1)}%)  ${k}`).join('\n')}`);
}
