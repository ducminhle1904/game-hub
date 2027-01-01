// Nhìn nhanh một ván: tsx check/peek.ts <seed> <dân> <năm> <thời>
import { create } from '../core/gen.ts';
import { digest, run } from '../core/sim.ts';
import { DAY, YEAR } from '../core/types.ts';
import { MODERN } from '../era/modern.ts';
import { MEDIEVAL } from '../era/medieval.ts';
import { age } from '../core/world.ts';
const [seed = '1', people = '300', years = '10', era = 'modern'] = process.argv.slice(2);
const w = create({ seed: +seed, people: +people, era: era === 'modern' ? MODERN : MEDIEVAL });
const t0 = performance.now(); let jobs = 0;
for (let y = 1; y <= +years; y++) {
  jobs += run(w, y * YEAR);
  const L = w.alive.map((i) => w.people[i]), ad = L.filter((p) => age(w, p) >= 18 && age(w, p) < 63), hh = w.hhs.filter((h) => h.who.length), m = hh.map((h) => h.money).sort((a, b) => a - b);
  if (+years <= 12 || y % 5 === 0) console.log(`năm ${y}: dân ${L.length}, tuổi tb ${(L.reduce((s, p) => s + age(w, p), 0) / L.length).toFixed(1)}, có việc ${((100 * ad.filter((p) => p.org >= 0).length) / ad.length).toFixed(0)}%, tiền giữa ${m[m.length >> 1].toFixed(0)}, túng ${((100 * hh.filter((h) => h.money < 0).length) / hh.length).toFixed(0)}%, căng ${(L.reduce((s, p) => s + p.stress, 0) / L.length).toFixed(0)}, sổ ${w.log.length}, kho bạc ${w.town.cash.toFixed(0)}`);
}
const ms = performance.now() - t0;
console.log(`${jobs} việc, ${ms.toFixed(0)} ms, ${(ms / (+years * 24 * 24)).toFixed(3)} ms mỗi giờ mô phỏng, băm ${digest(w)}`);
console.log(Object.entries(w.stat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
void DAY;
const tally = (k: string) => { const m: Record<string, number> = {}; for (const e of w.log) if (e.k === k) { const t = `${e.n}${e.why[0] ? ':' + e.why[0][0] : ''}`; m[t] = (m[t] ?? 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([a, b]) => `${a} ${b}`).join(', '); };
for (const k of ['die', 'crash', 'broke', 'evict', 'leave', 'fired', 'nounit', 'left', 'shaped']) console.log(`${k}: ${tally(k)}`);
const q = (a: number[], f: number) => a.sort((x, y) => x - y)[Math.floor(a.length * f)]?.toFixed(1);
for (const k of ['reach', 'call', 'clean', 'jailed']) { const x = w.log.filter((e) => e.k === k).map((e) => e.x); console.log(`${k}: n ${x.length}, giữa ${q(x, 0.5)}, p90 ${q(x, 0.9)}, lớn nhất ${q(x, 0.999)}`); }
console.log('gốc của ca chết muộn:', (() => { const m: Record<string, number> = {}; for (const e of w.log) if (e.k === 'die' && e.by.length) { const c = w.log[e.by[0]].k + ':' + e.n; m[c] = (m[c] ?? 0) + 1; } return JSON.stringify(m); })());
