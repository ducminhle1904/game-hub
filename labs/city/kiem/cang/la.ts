import { run } from '../../sim/giao-cang/core/sim.ts';
import { YEAR } from '../../sim/giao-cang/core/types.ts';
import { age, eraOf } from '../../sim/giao-cang/core/world.ts';
import { town } from '../../sim/giao-cang/check/setup.ts';
const [seed, people, years, era] = process.argv.slice(2), n = +people, w = town(+seed, n, era as never), L = eraOf(w).law, t0 = performance.now();
let lo = 1e9, hi = 0, wk = 1, sg = 0, tp = 0;
for (let y = 1; y <= +years; y++) {
  run(w, y * YEAR); if (y < 5) continue;
  const P = w.alive.map((i) => w.people[i]), able = P.filter((p) => age(w, p) >= L.adult && age(w, p) < L.retire), M = w.hhs.filter((h) => h.who.length).map((h) => h.money).sort((a, b) => b - a), sum = M.reduce((s, x) => s + Math.max(0, x), 0);
  lo = Math.min(lo, P.length); hi = Math.max(hi, P.length); wk = Math.min(wk, able.filter((p) => p.org >= 0).length / able.length); sg = Math.max(sg, able.filter((p) => p.spouse < 0).length / able.length); tp = Math.max(tp, M.slice(0, Math.ceil(M.length / 10)).reduce((s, x) => s + Math.max(0, x), 0) / sum);
}
const ok = lo >= n * .6 && hi <= n * 1.7 && wk >= .6 && tp <= .75;
console.log(`${ok ? 'DAT ' : 'HONG'} ${era} ${people} seed ${seed}: dan ${lo}..${hi} (san ${n * .6}), viec thap nhat ${(wk * 100).toFixed(0)}%, top10 ${(tp * 100).toFixed(0)}%, ${((performance.now() - t0) / 1000).toFixed(0)}s`);
