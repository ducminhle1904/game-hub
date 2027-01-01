// Ai đang hẹn hò thì người kia phải ở ngay đó: cùng nơi, cùng đang hẹn hò, ngồi cạnh nhau. Soi mỗi 15 phút thành phố.
// node check/date.ts [thời] --seeds 3 --days 30 --people 1000
import { parseArgs } from 'node:util';
import { generate } from '../citygen/gen.ts';
import { run } from '../core/sim.ts';
import { audit } from './audit.ts';
import { town } from './setup.ts';
import { pick } from './seeds.ts';
const { values: o, positionals: [era = 'modern'] } = parseArgs({ allowPositionals: true, options: { seeds: { type: 'string', default: '3' }, from: { type: 'string', default: '1' }, days: { type: 'string', default: '30' }, people: { type: 'string', default: '1000' } } });
const NEAR = 2.2, mid = (a: number[], q = 0.5) => a.sort((x, y) => x - y)[Math.floor(a.length * q)] ?? 0; let bad = 0;
for (const seed of pick(+o.seeds, +o.from, false)) {
  const m = generate(era as 'modern', seed, +o.people), w = town(seed, +o.people, era), c = { near: 0, far: 0, alone: 0 }, gap: number[] = [], wait: number[] = [], since = new Map<number, number>(), odd: string[] = [], walking = { n: 0 }; let pairs = 0;
  for (let t = w.t; t < +o.days * 86400; t += 900) {
    run(w, t);
    for (const i of w.alive) {
      const p = w.people[i], q = w.people[p.mate]; if (p.at < 0) continue;
      if (p.act === 'wait' && q && !p.onward) { if (!since.has(i)) { since.set(i, 1); wait.push((Math.min(p.te, w.trips.get(q.trip)?.t1 ?? p.te) - p.ta) / 60); } } else since.delete(i);
      if (p.act !== 'date') continue;
      if (!q || q.at !== p.at || q.act !== 'date' || q.mate !== i) { c.alone++; if (odd.length < 4) odd.push(`${(w.t / 86400).toFixed(2)} ${i} ở ${w.places[p.at].kind}, người hẹn ${p.mate} ${q ? `ở ${q.at} ${q.act}` : ''} bị thương ${!!p.hurt}`); continue; }
      if (i > q.id) continue; pairs++;
      if ((p.step && p.step.t1 > w.t) || (q.step && q.step.t1 > w.t)) { walking.n++; continue; } // còn đang đi tới bàn
      const a = p.spot >= 0 ? m.spots[p.spot].at : p.pos, b = q.spot >= 0 ? m.spots[q.spot].at : q.pos, d = a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) + 9 * Math.abs((a[2] ?? 0) - (b[2] ?? 0)) : 99; gap.push(d); if (d < NEAR) c.near++; else { c.far++; if (odd.length < 4) odd.push(`${(w.t / 86400).toFixed(2)} ${i} và ${q.id} ở ${w.places[p.at].kind} cách ${d.toFixed(1)} m, ghế ${p.spot} ${q.spot}, ${w.places[p.at].occ.length}/${w.places[p.at].cap}`); }
    }
  }
  const A = audit(w), ok = !c.alone && c.near >= 0.95 * (c.near + c.far) && !A.length; if (!ok) bad++;
  console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} seed ${seed} ${era}: ${pairs} lượt đôi, cạnh nhau ${c.near}, xa nhau ${c.far}, đang đi tới bàn ${walking.n}, hẹn hò một mình ${c.alone}; cách giữa ${mid(gap).toFixed(1)} m, xa nhất ${mid(gap, 0.9999).toFixed(1)}; đợi người kia ${wait.length} lần thấy, giữa ${mid(wait).toFixed(0)} phút, 90% dưới ${mid(wait, 0.9).toFixed(0)}`); for (const s of [...odd, ...A]) console.log('   ', s);
}
process.exit(bad ? 1 : 0);
