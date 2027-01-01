// Đi trong nhà tốn bao nhiêu, và bao nhiêu trong đó là leo thang bộ: số để quyết có cần thang máy không.
// node check/stairs.ts [medieval|future]
import { generate } from '../citygen/gen.ts';
import { create } from '../core/gen.ts';
import { plan } from '../core/plan.ts';
import { run } from '../core/sim.ts';
import { DAY, YEAR } from '../core/types.ts';
import { age, taps } from '../core/world.ts';
import { eraArg, mid, num, S0 } from './setup.ts';
const era = eraArg(), N = era === 'medieval' ? 600 : 1000, A = generate(era as 'modern', 1, N), w = create({ seed: 1, people: N, start: era as 'modern', plan: plan(A), S: S0 }), D = 4; run(w, YEAR);
/** mét leo thang từ mỗi nút ra tới cửa */
const climb = A.buildings.map((b) => { const c: number[] = []; b.nav.forEach((n, i) => c.push(i ? c[n.up] + (Math.abs(n.at[2] - b.nav[n.up].at[2]) > 0.01 ? n.len : 0) : 0)); return c; });
const M: number[] = [], kind: Record<string, [all: number, up: number, n: number]> = {}; let all = 0, up = 0;
taps.set(w, (m) => {
  const add = (b: number, n: number, x: number): void => { M.push(x); all += x; up += climb[b][n]; const k = (kind[A.buildings[b].kind] ??= [0, 0, 0]); k[0] += x; k[1] += climb[b][n]; k[2]++; };
  if (m.k === 'act') { const s = w.people[m.p].step; if (s && s.n === 0 && s.m > 0 && age(w, w.people[m.p]) >= 18) add(s.b, s.m, w.map.tree[s.b].deep[s.m]); } // từ cửa tới chỗ
  else if (m.k === 'go' && m.trip >= 0) { const t = w.trips.get(m.trip)!, k = t.who.indexOf(m.p) * 4; if (t.ex[k] >= 0 && age(w, w.people[m.p]) >= 18) add(t.ex[k], t.ex[k + 1], w.map.tree[t.ex[k]].deep[t.ex[k + 1]] - t.ex[k + 2]); } // từ chỗ ra cửa
});
run(w, YEAR + D * DAY); const adults = w.alive.filter((i) => age(w, w.people[i]) >= 18).length, day = (x: number) => `${num(x / adults / D)} m = ${num((100 * x) / adults / D / (2.5 / w.S) / DAY, 1)}% ngày`;
console.log(`${era}: một lượt ra hay vào giữa ${num(mid(M))} m, p90 ${num(mid(M, 0.9))} m; mỗi người lớn đi trong nhà ${day(all)}, trong đó leo thang ${day(up)}`);
console.log(Object.entries(kind).sort((a, b) => b[1][0] - a[1][0]).slice(0, 6).map(([k, x]) => `${k} ${num((100 * x[0]) / all)}% quãng, trung bình ${num(x[0] / x[2])} m, thang ${num((100 * x[1]) / x[0])}%`).join('; '));
