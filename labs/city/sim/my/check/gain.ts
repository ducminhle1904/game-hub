// Độ nhạy: nhân từng nhóm luật với 0,7 và 1,4 rồi xem thành phố còn đứng được không. Chỉ dùng bộ chỉnh.
// node check/gain.ts [--seeds 4] [--people 300] [--years 50] [--lo 70] [--hi 140] [--only yeu,sinh] [medieval]
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { adult, age, eraOf, gain } from '../core/world.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { pick } from './seeds.ts';
import { eraArg, num, town } from './setup.ts';
type Group = keyof typeof gain;
interface Out { pop: number[]; work: number[]; age: number[]; broke: number[]; top: number[]; single: number[]; stat: Record<string, number> }
const LIM = { work: [0.6, 1], age: [18, 50], broke: [0, 0.45], top: [0.1, 0.75], single: [0.1, 0.8] } as const, NAME: Record<string, string> = { nen: 'xác suất nền', yeu: 'tình yêu', sinh: 'sinh nở', chet: 'chết theo tuổi', viec: 'việc làm', cho: 'mối hàng, chợ đời', di: 'đi', den: 'đến', 'di+den': 'đi và đến' };
if (isJob) {
  const [g, x, seed, people, years, era] = jobArgs(); for (const k of g.split('+')) if (k in gain) gain[k as Group] = +x;
  const w = town(+seed, +people, era), L = eraOf(w).law, o: Out = { pop: [], work: [], age: [], broke: [], top: [], single: [], stat: w.stat };
  for (let y = 1; y <= +years; y++) {
    run(w, y * YEAR); if (y < 5) continue; const P = w.alive.map((i) => w.people[i]), able = P.filter((p) => adult(w, p) && age(w, p) < L.retire), M = w.hhs.filter((h) => h.who.length).map((h) => h.money).sort((a, b) => b - a), sum = M.reduce((s, m) => s + Math.max(0, m), 0);
    o.pop.push(P.length); o.work.push(able.filter((p) => p.org >= 0).length / able.length); o.age.push(P.reduce((s, p) => s + age(w, p), 0) / P.length); o.broke.push(M.filter((m) => m < 0).length / M.length); o.top.push(M.slice(0, Math.ceil(M.length / 10)).reduce((s, m) => s + Math.max(0, m), 0) / sum); o.single.push(able.filter((p) => p.spouse < 0).length / able.length);
  }
  reply(o);
} else {
  const N = flag('seeds', 4), people = flag('people', 300), years = flag('years', 50), era = eraArg(), S = pick(N, flag('from', 1), false), lo = flag('lo', 70) / 100, hi = flag('hi', 140) / 100, oi = process.argv.indexOf('--only'), only = oi > 0 ? process.argv[oi + 1] : '';
  const C: [string, number][] = [['không đổi', 1], ...Object.keys(NAME).filter((g) => !only || only.split(',').includes(g)).flatMap((g) => [[g, lo], [g, hi]] as [string, number][])], R = await pool<Out>(C.flatMap(([g, x]) => S.map((s) => [g, String(x), String(s), String(people), String(years), era])));
  console.log(`${era}, ${people} người, seed ${S[0]} tới ${S[N - 1]}, ${years} năm. Giới hạn dân ${num(people * 0.6)} tới ${num(people * 1.7)}\n\n| Nhóm | Nhân | Ván hỏng | Dân thấp..cao | Dân cuối, trung bình | Có việc thấp nhất | Sinh / chết mỗi 1.000 dân mỗi năm | Hỏng gì |\n|---|---|---|---|---|---|---|---|`);
  C.forEach(([g, x], c) => { const r = R.slice(c * N, c * N + N), why = new Set<string>(); let bad = 0; for (const o of r) { const b = Object.entries({ ...LIM, pop: [people * 0.6, people * 1.7] }).filter(([k, [a, z]]) => o[k as 'pop'].some((v) => v < a || v > z)).map(([k]) => k); if (b.length) bad++; b.forEach((k) => why.add(k)); }
    const pop = r.flatMap((o) => o.pop), mean = pop.reduce((s, v) => s + v, 0) / pop.length, per = (k: string) => num((1000 * r.reduce((s, o) => s + (o.stat[k] ?? 0), 0)) / N / years / mean, 1);
    console.log(`| ${NAME[g] ?? g} | ${num(x, 1)} | ${bad}/${N} | ${Math.min(...pop)}..${Math.max(...pop)} | ${num(r.reduce((s, o) => s + o.pop.at(-1)!, 0) / N)} | ${num(100 * Math.min(...r.flatMap((o) => o.work)))}% | ${per('born')} / ${per('die')} | ${[...why].join(', ')} |`); });
}
