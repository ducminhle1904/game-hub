// Trẻ dưới 14 tuổi bệnh nặng phải có người lớn đưa tới nơi chữa, trừ khi trong nhà không còn ai đi được. Người đưa đi phải cùng chuyến với đứa trẻ.
// node check/carry.ts [--seeds 2] [--years 5]
import { run } from '../core/sim.ts';
import { HOUR, MIN, YEAR } from '../core/types.ts';
import { adult, age, GRAVE, hhOf } from '../core/world.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { pick } from './seeds.ts';
import { num, town } from './setup.ts';
type Out = { kids: number; in: number; none: number; left: number; alone: number; wait: number[] };
if (isJob) {
  const [seed, people, years, era] = jobArgs(), w = town(+seed, +people, era), o: Out = { kids: 0, in: 0, none: 0, left: 0, alone: 0, wait: [] }, now = new Map<number, { t: number; i: number; free: number; in: number }>();
  for (let t = 20 * MIN; t < +years * YEAR; t += 20 * MIN) {
    run(w, t);
    for (const i of w.alive) { const p = w.people[i], s = p.sick; if (!s || !s.on || s.sev <= GRAVE || age(w, p) >= 14) continue;
      let c = now.get(s.ev); if (!c) now.set(s.ev, (c = { t, i, free: 0, in: -1 })); if (c.in < 0 && p.act === 'patient') c.in = t;
      if (hhOf(w, p).who.some((j) => { const q = w.people[j]; return adult(w, q) && !q.hurt && q.act !== 'patient' && q.act !== 'jail'; })) c.free++;
      if (c.in < 0 && p.trip >= 0 && w.places[w.trips.get(p.trip)!.to].kind === w.places[w.byTag.heal![0]].kind && !w.trips.get(p.trip)!.who.some((j) => adult(w, w.people[j]))) o.alone++; }
    for (const [ev, c] of now) { const p = w.people[c.i]; if (p.sick?.ev === ev && p.sick.on) continue; now.delete(ev); o.kids++; if (c.in >= 0) { o.in++; o.wait.push((c.in - c.t) / HOUR); } else if (c.free < 9) o.none++; else o.left++; }
  }
  reply(o);
} else {
  const N = flag('seeds', 2), years = flag('years', 5); let bad = false;
  const eras = [['modern', '1000'], ['medieval', '600'], ['future', '1000']], R = await pool<Out>(eras.flatMap(([e, n]) => pick(N, 1, false).map((s) => [String(s), n, String(years), e])));
  eras.forEach(([e], i) => { const r = R.slice(i * N, (i + 1) * N), s = (k: 'kids' | 'in' | 'none' | 'left' | 'alone') => r.reduce((a, x) => a + x[k], 0), W = r.flatMap((x) => x.wait).sort((a, b) => a - b), ok = s('alone') === 0 && s('left') <= 0.1 * s('kids'); bad ||= !ok; console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} ${e}: ${s('kids')} lượt trẻ bệnh nặng, ${s('in')} được đưa vào viện (giữa ${num(W[W.length >> 1] ?? NaN, 1)} giờ, chậm nhất ${num(W[W.length - 1] ?? NaN, 1)}), ${s('none')} không có người lớn nào rảnh đủ ba giờ, ${s('left')} bị bỏ quên, ${s('alone')} lần đi một mình`); });
  process.exit(bad ? 1 : 0);
}
