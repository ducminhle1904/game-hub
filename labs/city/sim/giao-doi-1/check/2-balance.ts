// Phép kiểm 2: dân số, tuổi, tiền, việc làm qua nhiều năm trên nhiều seed. Mặc định 10 seed x 50 năm x 300 người.
// Chỉnh: `--from 5 --seeds 4`. Chấm: `--score`, chỉ chạy khi đã chỉnh xong (luật ở seeds.ts).
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { age, eraOf } from '../core/world.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { book, pick } from './seeds.ts';
import { eraArg, mid, num, town } from './setup.ts';
interface Row { y: number; pop: number; age: number; kids: number; old: number; work: number; cash: number; broke: number; top: number; single: number; stress: number }
interface Out { seed: string; rows: Row[]; stat: Record<string, number>; pairs: number; /** trẻ dưới 15 tuổi: số trẻ-năm, số em qua đời */ kid: [number, number] }
/** Trẻ dưới 15 tuổi qua đời trên 1.000 trẻ-năm, nhiều nhất. Mỹ 1995: 0,77 (NCHS, bảng 2: 44.572 em trên 57,7 triệu), cho tới ba lần. Thuộc địa: chỉ tính trẻ chết trước một tuổi thì Andover đã chừng 8, Salem chừng 22 (115 và 202-313 trên 1.000 ca sinh, AAS) */
const KID: Record<string, number> = { medieval: 25, modern: 2.3, future: 2.3 };
/** số ca nhiều nhất còn có thể là do may rủi (một phần nghìn) khi mức thật đúng bằng giới hạn */
const luck = (m: number): number => { let p = Math.exp(-m), c = p, n = 0; while (c < 0.999) { n++; p *= m / n; c += p; } return n; };
if (isJob) {
  const [seed, people, years, era] = jobArgs(), w = town(+seed, +people, era), rows: Row[] = [], L = eraOf(w).law;
  for (let y = 1; y <= +years; y++) {
    run(w, y * YEAR);
    const P = w.alive.map((i) => w.people[i]), A = P.map((p) => age(w, p)), able = P.filter((p) => age(w, p) >= L.adult && age(w, p) < L.retire), H = w.hhs.filter((h) => h.who.length), M = H.map((h) => h.money).sort((a, b) => b - a), sum = M.reduce((s, x) => s + Math.max(0, x), 0);
    rows.push({ y, pop: P.length, age: A.reduce((s, x) => s + x, 0) / P.length, kids: A.filter((a) => a < 15).length / P.length, old: A.filter((a) => a > 64).length / P.length, work: able.filter((p) => p.org >= 0).length / able.length, cash: mid(M), broke: M.filter((x) => x < 0).length / M.length, top: M.slice(0, Math.ceil(M.length / 10)).reduce((s, x) => s + Math.max(0, x), 0) / sum, single: able.filter((p) => p.spouse < 0).length / able.length, stress: P.reduce((s, p) => s + p.stress, 0) / P.length });
  }
  // có ai được quá nhiều người yêu không: số người từng hẹn hò với một người, người nhiều nhất
  const d = new Map<number, Set<number>>(); for (const e of w.log) if (e.k === 'date') for (const [a, b] of [[e.who[0], e.who[1]], [e.who[1], e.who[0]]]) { if (!d.has(a)) d.set(a, new Set()); d.get(a)!.add(b); }
  let kids = 0; for (const e of w.log) if (e.k === 'die' && e.x < 15) kids++;
  reply({ seed, rows, stat: w.stat, kid: [rows.reduce((s, r) => s + r.pop * r.kids, 0), kids], pairs: Math.max(...[...d.values()].map((s) => s.size)) } satisfies Out);
} else {
  const N = flag('seeds', 10), years = flag('years', 50), people = flag('people', 300), era = eraArg(), score = process.argv.includes('--score'), t0 = performance.now(), S = pick(N, flag('from', 1), score);
  const R = await pool<Out>(S.map((s) => [String(s), String(people), String(years), era]));
  console.log(`${N} seed (${S[0]} tới ${S[N - 1]}), ${people} người lúc đầu, ${years} năm, thời ${era}. Trong ngoặc là thấp nhất và cao nhất của các năm từ năm thứ 5\n`);
  console.log('seed | dân cuối (min..max) | tuổi tb | trẻ <15 | già >64 | có việc | tiền giữa mỗi hộ | hộ túng | 10% giàu nhất giữ | người lớn độc thân | sinh/chết/tới/đi | nhiều người yêu nhất');
  const all: Row[] = [];
  for (const r of R) { const T = r.rows.filter((x) => x.y >= 5), z = r.rows[r.rows.length - 1], rg = (k: keyof Row, s = 1, d = 0) => `${num(z[k] * s, d)} (${num(Math.min(...T.map((x) => x[k])) * s, d)}..${num(Math.max(...T.map((x) => x[k])) * s, d)})`; all.push(...T); console.log([r.seed.padStart(4), rg('pop'), rg('age', 1, 1), rg('kids', 100), rg('old', 100), rg('work', 100), rg('cash'), rg('broke', 100), rg('top', 100), rg('single', 100), `${r.stat.born}/${r.stat.die}/${r.stat.come ?? 0}/${r.stat.leave ?? 0}`, r.pairs].join(' | ')); }
  const fail = new Map<string, number>(), bad: string[] = [], lim = (n: string, k: keyof Row, lo: number, hi: number) => { const v = all.map((x) => x[k]), a = Math.min(...v), b = Math.max(...v), ok = a >= lo && b <= hi; if (!ok) bad.push(n); for (const r of R) { const y = r.rows.filter((x) => x.y >= 5 && (x[k] < lo || x[k] > hi)).length; if (y) fail.set(r.seed, (fail.get(r.seed) ?? 0) + y); } console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} ${n}: ${num(a, 2)}..${num(b, 2)}, giới hạn ${lo}..${hi}`); };
  console.log(''); lim('dân số', 'pop', people * 0.6, people * 1.7); lim('tuổi trung bình', 'age', 18, 50); lim('tỉ lệ có việc', 'work', 0.6, 1); lim('hộ túng', 'broke', 0, 0.45); lim('10% giàu nhất giữ', 'top', 0.1, 0.75); lim('độc thân', 'single', 0.1, 0.8);
  { const K = KID[era], py = R.reduce((s, r) => s + r.kid[0], 0), n = R.reduce((s, r) => s + r.kid[1], 0), over = R.filter((r) => r.kid[1] > luck((K * r.kid[0]) / 1000)), v = (1000 * n) / py, ok = v <= K && !over.length; if (!ok) bad.push('trẻ qua đời'); for (const r of over) fail.set(r.seed, (fail.get(r.seed) ?? 0) + 1); console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} trẻ dưới 15 tuổi qua đời: ${num(v, 2)} trên 1.000 trẻ-năm (${n} em), giới hạn ${num(K, 1)}; ván cao nhất ${num(Math.max(...R.map((r) => (1000 * r.kid[1]) / r.kid[0])), 2)}, ${over.length} ván vượt quá may rủi`); }
  const lost = `${fail.size}/${N} ván hỏng${fail.size ? ` (${[...fail].map(([s, y]) => `seed ${s}: ${y} năm`).join(', ')})` : ''}`; console.log(lost); if (score) book(`${era} ${people} người ${years} năm, seed ${S[0]} tới ${S[N - 1]}`, `${lost}; dân ${num(Math.min(...all.map((x) => x.pop)))}..${num(Math.max(...all.map((x) => x.pop)))}`);
  const thirds = (k: keyof Row) => [0, 1, 2].map((i) => { const t = all.filter((x) => Math.min(2, Math.floor(((x.y - 5) / (years - 4)) * 3)) === i).map((x) => x[k]); return num(t.reduce((s, x) => s + x, 0) / t.length, 2); }).join(' → ');
  console.log(`\ntrung bình theo ba đoạn thời gian (có trôi không): dân ${thirds('pop')}; tuổi ${thirds('age')}; có việc ${thirds('work')}; tiền giữa ${thirds('cash')}; túng ${thirds('broke')}`);
  const tot: Record<string, number> = {}; for (const r of R) for (const k in r.stat) tot[k] = (tot[k] ?? 0) + r.stat[k];
  const per = 10000 / (all.reduce((s, x) => s + x.pop, 0) / all.length) / N / years;
  console.log(`\nmỗi 10.000 dân mỗi năm: ${Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${num(v * per, v * per < 10 ? 1 : 0)}`).join(', ')}`);
  console.log(`\n${bad.length ? 'HỎNG: ' + bad.join(', ') : 'ĐẠT cả bảy giới hạn'} (${num((performance.now() - t0) / 1000)} giây)`); process.exit(bad.length ? 1 : 0);
}
