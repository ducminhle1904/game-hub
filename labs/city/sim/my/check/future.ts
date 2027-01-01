// Thời tương lai đi đường sát trần 15%: thử từng cách giảm, chỉ sửa số trong bản đồ hay dữ liệu lúc thử, không sửa lõi.
// node check/future.ts [--seeds 3]
import { generate } from '../citygen/gen.ts';
import { create } from '../core/gen.ts';
import { plan } from '../core/plan.ts';
import { run } from '../core/sim.ts';
import { DAY, YEAR } from '../core/types.ts';
import { adult } from '../core/world.ts';
import { FUTURE } from '../era/future.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { num, S0 } from './setup.ts';
/** thang máy: buồng thang đi 3 m/giây thật, đợi 2 giây; chỉ nhà từ bốn tầng. `free`: thang nhanh tức thì, là mức lợi tối đa */
interface Try { name: string; lift: '' | 'thật' | 'free'; walk: number; own: number; S: number }
const T: Try[] = [
  { name: 'như hiện nay', lift: '', walk: 2.5, own: 0.3, S: S0 }, { name: 'thang máy 3 m/giây, đợi 2 giây', lift: 'thật', walk: 2.5, own: 0.3, S: S0 }, { name: 'thang máy tức thì (mức lợi tối đa)', lift: 'free', walk: 2.5, own: 0.3, S: S0 },
  { name: 'vỉa hè trượt: đi 3 m/giây', lift: '', walk: 3, own: 0.3, S: S0 }, { name: 'xe bay cho 60% số hộ', lift: '', walk: 2.5, own: 0.6, S: S0 }, { name: 'S = 25 riêng thời này', lift: '', walk: 2.5, own: 0.3, S: 25 }, { name: 'vỉa hè trượt và thang máy', lift: 'thật', walk: 3, own: 0.3, S: S0 },
];
interface Out { all: number; street: number; hall: number; ride: number }
if (isJob) {
  const [k, seed] = jobArgs(), x = T[+k], A = generate('future', +seed, 1000);
  if (x.lift) for (const b of A.buildings) {
    if (b.floors < 4) continue; let wait = true; const deep: number[] = [];
    b.nav.forEach((n, i) => { const dz = i ? Math.abs(n.at[2] - b.nav[n.up].at[2]) : 0; if (dz > 0.01) { n.len = x.lift === 'free' ? 1 / 16 : Math.round(16 * ((dz / 3) * x.walk + (wait ? 2 * x.walk : 0))) / 16; wait = false; } deep.push(i ? deep[n.up] + n.len : 0); });
    for (const s of b.spots) A.spots[s].walk = deep[A.spots[s].nav];
  }
  const w = create({ seed: +seed, people: 1000, era: { ...FUTURE, walk: x.walk, ride: { ...FUTURE.ride, own: x.own } }, plan: plan(A), S: x.S }), t0 = YEAR + 2 * DAY; run(w, t0); let n = 0, street = 0, hall = 0, ride = 0;
  for (let t = t0; t < t0 + 6 * DAY; t += 600) { run(w, t); for (const i of w.alive) { const p = w.people[i]; if (!adult(w, p)) continue; n++; const y = p.trip >= 0 ? w.trips.get(p.trip)! : null; if (y ? t < y.t0 : p.step && t < p.step.t1) hall++; else if (y) { if (y.mode === 'walk') street++; else ride++; } } }
  reply({ all: (street + hall + ride) / n, street: street / n, hall: hall / n, ride: ride / n } satisfies Out);
} else {
  const N = flag('seeds', 3), R = await pool<Out>(T.flatMap((_, k) => Array.from({ length: N }, (_, s) => [String(k), String(s + 1)]))), pc = (x: number) => `${num(100 * x, 1)}%`;
  console.log(`thời tương lai, ${N} seed, một tuần giữa năm thứ hai: phần ngày người lớn đi đường\n\n| Cách | Ngày đi đường | seed tệ nhất | ngoài phố | trong nhà | đi xe |\n|---|---|---|---|---|---|`);
  T.forEach((x, k) => { const g = R.slice(k * N, k * N + N), avg = (f: keyof Out) => g.reduce((s, r) => s + r[f], 0) / N; console.log(`| ${x.name} | ${pc(avg('all'))} | ${pc(Math.max(...g.map((r) => r.all)))} | ${pc(avg('street'))} | ${pc(avg('hall'))} | ${pc(avg('ride'))} |`); });
}
