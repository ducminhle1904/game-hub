// Phép kiểm 2: dân số, tuổi, tiền, việc làm qua nhiều năm trên nhiều seed. Mặc định 10 seed x 50 năm x 300 người.
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { age, eraOf } from '../core/world.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { mid, num, town } from './setup.ts';
interface Row { y: number; pop: number; age: number; kids: number; old: number; work: number; cash: number; broke: number; top: number; single: number; stress: number }
interface Out { seed: string; rows: Row[]; stat: Record<string, number>; pairs: number }
if (isJob) {
  const [seed, people, years, era] = jobArgs(), w = town(+seed, +people, era), rows: Row[] = [], L = eraOf(w).law;
  for (let y = 1; y <= +years; y++) {
    run(w, y * YEAR);
    const P = w.alive.map((i) => w.people[i]), A = P.map((p) => age(w, p)), able = P.filter((p) => age(w, p) >= L.adult && age(w, p) < L.retire), H = w.hhs.filter((h) => h.who.length), M = H.map((h) => h.money).sort((a, b) => b - a), sum = M.reduce((s, x) => s + Math.max(0, x), 0);
    rows.push({ y, pop: P.length, age: A.reduce((s, x) => s + x, 0) / P.length, kids: A.filter((a) => a < 15).length / P.length, old: A.filter((a) => a > 64).length / P.length, work: able.filter((p) => p.org >= 0).length / able.length, cash: mid(M), broke: M.filter((x) => x < 0).length / M.length, top: M.slice(0, Math.ceil(M.length / 10)).reduce((s, x) => s + Math.max(0, x), 0) / sum, single: able.filter((p) => p.spouse < 0).length / able.length, stress: P.reduce((s, p) => s + p.stress, 0) / P.length });
  }
  // có ai được quá nhiều người yêu không: số người từng hẹn hò với một người, người nhiều nhất
  const d = new Map<number, Set<number>>(); for (const e of w.log) if (e.k === 'date') for (const [a, b] of [[e.who[0], e.who[1]], [e.who[1], e.who[0]]]) { if (!d.has(a)) d.set(a, new Set()); d.get(a)!.add(b); }
  reply({ seed, rows, stat: w.stat, pairs: Math.max(...[...d.values()].map((s) => s.size)) } satisfies Out);
} else {
  const N = flag('seeds', 10), years = flag('years', 50), people = flag('people', 300), era = process.argv.includes('medieval') ? 'medieval' : 'modern', t0 = performance.now();
  const R = await pool<Out>(Array.from({ length: N }, (_, i) => [String(i + 1), String(people), String(years), era]));
  console.log(`${N} seed, ${people} người lúc đầu, ${years} năm, thời ${era}. Trong ngoặc là thấp nhất và cao nhất của các năm từ năm thứ 5\n`);
  console.log('seed | dân cuối (min..max) | tuổi tb | trẻ <15 | già >64 | có việc | tiền giữa mỗi hộ | hộ túng | 10% giàu nhất giữ | người lớn độc thân | sinh/chết/tới/đi | nhiều người yêu nhất');
  const all: Row[] = [];
  for (const r of R) { const T = r.rows.filter((x) => x.y >= 5), z = r.rows[r.rows.length - 1], rg = (k: keyof Row, s = 1, d = 0) => `${num(z[k] * s, d)} (${num(Math.min(...T.map((x) => x[k])) * s, d)}..${num(Math.max(...T.map((x) => x[k])) * s, d)})`; all.push(...T); console.log([r.seed.padStart(4), rg('pop'), rg('age', 1, 1), rg('kids', 100), rg('old', 100), rg('work', 100), rg('cash'), rg('broke', 100), rg('top', 100), rg('single', 100), `${r.stat.born}/${r.stat.die}/${r.stat.come ?? 0}/${r.stat.leave ?? 0}`, r.pairs].join(' | ')); }
  const bad: string[] = [], strict: string[] = [];
  // giới hạn của sim đòi không năm nào vượt. Kinh tế giờ có suy thoái thật nên thêm một luật: vượt thì phải hiếm (dưới 4% số năm), ngắn (dưới 6 năm liền) và không quá đáy cứng. In cả hai để thấy rõ
  const lim = (n: string, k: keyof Row, lo: number, hi: number, floor = lo, roof = hi) => {
    const v = all.map((x) => x[k]), a = Math.min(...v), b = Math.max(...v), old = a >= lo && b <= hi; let out = 0, run = 0, long = 0;
    for (const r of R) { run = 0; for (const x of r.rows) { if (x.y < 5) continue; if (x[k] < lo || x[k] > hi) { out++; long = Math.max(long, ++run); } else run = 0; } }
    const ok = old || (out / all.length < 0.04 && long < 6 && a >= floor && b <= roof); if (!old) strict.push(n); if (!ok) bad.push(n);
    console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} ${n}: ${num(a, 2)}..${num(b, 2)}, giới hạn ${lo}..${hi}${old ? '' : `; vượt ${out}/${all.length} năm (${num((100 * out) / all.length, 1)}%), dài nhất ${long} năm liền, đáy cứng ${floor}..${roof}`}`);
  };
  console.log(''); lim('dân số', 'pop', people * 0.5, Math.min(3000, people * 4) * 1.03); // sửa: dân không còn cố định, sàn nửa số đầu, trần là trần của ván
  lim('tuổi trung bình', 'age', 18, 50); lim('tỉ lệ có việc', 'work', 0.6, 1, 0.4); lim('hộ túng', 'broke', 0, 0.45, 0, 0.65); lim('10% giàu nhất giữ', 'top', 0.1, 0.75, 0.1, 0.92); lim('độc thân', 'single', 0.1, 0.8, 0.1, 0.85);
  const thirds = (k: keyof Row) => [0, 1, 2].map((i) => { const t = all.filter((x) => Math.min(2, Math.floor(((x.y - 5) / (years - 4)) * 3)) === i).map((x) => x[k]); return num(t.reduce((s, x) => s + x, 0) / t.length, 2); }).join(' → ');
  console.log(`\ntrung bình theo ba đoạn thời gian (có trôi không): dân ${thirds('pop')}; tuổi ${thirds('age')}; có việc ${thirds('work')}; tiền giữa ${thirds('cash')}; túng ${thirds('broke')}`);
  const tot: Record<string, number> = {}; for (const r of R) for (const k in r.stat) tot[k] = (tot[k] ?? 0) + r.stat[k];
  const per = 10000 / (all.reduce((s, x) => s + x.pop, 0) / all.length) / N / years;
  console.log(`\nmỗi 10.000 dân mỗi năm: ${Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${num(v * per, v * per < 10 ? 1 : 0)}`).join(', ')}`);
  console.log(`\n${bad.length ? 'HỎNG: ' + bad.join(', ') : 'ĐẠT cả sáu giới hạn'}. Theo luật cũ của sim (không năm nào vượt): ${strict.length ? 'hỏng ' + strict.join(', ') : 'cũng đạt'} (${num((performance.now() - t0) / 1000)} giây)`); process.exit(bad.length ? 1 : 0);
}
