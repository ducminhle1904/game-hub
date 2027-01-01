// Thành phố thời hiện đại so với thống kê Mỹ 1995, mốc đối chiếu cố định; năm hiện trên màn hình là 2025. Chỉ đo, không chỉnh.
// node check/rates.ts [--seeds 4] [--people 1000] [--years 30]
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import type { Ev } from '../core/types.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { pick } from './seeds.ts';
import { num, town } from './setup.ts';
type Out = Record<string, number>;
if (isJob) {
  const [seed, people, years] = jobArgs(), w = town(+seed, +people), o: Out = { py: 0, mothers: 0, home: 0 }, add = (k: string, n = 1) => { o[k] = (o[k] ?? 0) + n; };
  for (let y = 1; y <= +years; y++) { run(w, y * YEAR); o.py += w.alive.length; o.home += w.hhs.filter((h) => h.who.length).length; for (const i of w.alive) { const p = w.people[i], a = (w.t - p.born) / YEAR; if (p.sex === 1 && a >= 15 && a < 45) o.mothers++; if (a < 1) add('infants'); } }
  // chết vì một vụ: lần ngược nguyên nhân tới vụ đầu tiên có liên quan tới người này
  const root = (e: Ev, who: number): string => { const q = [...e.by], seen = new Set<number>(); while (q.length) { const id = q.shift()!; if (id < 0 || seen.has(id)) continue; seen.add(id); const b = w.log[id]; if (!b) continue; if (b.k === 'crash' || b.k === 'murder' || b.k === 'brawl' || b.k === 'fire') { if (b.who.includes(who) || b.k === 'fire') return b.k; continue; } if (b.who.includes(who)) q.push(...b.by); } return ''; };
  for (const e of w.log) { if (e.t < 0) continue; add(e.k); if (e.k === 'die') { const r = root(e, e.who[0]); if (r) add(`chết ${r}`); if (e.x < 1) add('sơ sinh'); } if (e.k === 'admit' && root(e, e.who[0]) === 'crash') add('đau crash'); if (e.k === 'crash' && e.why.some((x) => x[0] === 'drunk')) add('crash rượu'); }
  reply(o);
} else {
  const N = flag('seeds', 4), people = flag('people', 1000), years = flag('years', 30), R = await pool<Out>(pick(N, flag('from', 1), false).map((s) => [String(s), String(people), String(years)])), s = (k: string) => R.reduce((a, r) => a + (r[k] ?? 0), 0), py = s('py');
  console.log(`${N} seed, ${people} người, ${years} năm, ${num(py)} người-năm\n\n| Mục | Trong game | Mỹ 1995 | Gấp |\n|---|---|---|---|`);
  const row = (n: string, v: number, us: number, cnt: number) => console.log(`| ${n} | ${num(v, 1)} (${num(cnt)} vụ) | ${num(us, 1)} | ${num(v / us, 1)} |`);
  row('Sinh / 1.000 dân', (1000 * s('born')) / py, 14.8, s('born')); row('Sinh / 1.000 nữ 15-44', (1000 * s('born')) / s('mothers'), 65.5, s('born')); row('Chết / 1.000 dân', (1000 * s('die')) / py, 8.8, s('die')); row('Trẻ dưới 1 tuổi chết / 1.000 ca sinh', (1000 * s('sơ sinh')) / s('born'), 7.6, s('sơ sinh'));
  row('Cưới / 1.000 dân', (1000 * s('wed')) / py, 8.9, s('wed')); row('Ly hôn / 1.000 dân', (1000 * s('divorce')) / py, 4.4, s('divorce')); row('Chết vì tai nạn xe / 100.000 dân', (1e5 * s('chết crash')) / py, 15.9, s('chết crash')); row('Bị thương vì va xe / 100.000 dân', (1e5 * s('đau crash')) / py, (3.386e6 / 262.755e6) * 1e5, s('đau crash')); console.log(`| Số vụ va xe / 100.000 dân | ${num((1e5 * s('crash')) / py, 1)} (${num(s('crash'))} vụ) | | |`); console.log(`| Vụ va xe do rượu, phần trăm | ${num((100 * s('crash rượu')) / s('crash'))}% | 41% số người chết | |`);
  row('Án mạng / 100.000 dân', (1e5 * s('murder')) / py, 8.2, s('murder')); row('Đánh nhau / 100.000 dân', (1e5 * s('brawl')) / py, 418.3, s('brawl')); row('Cháy nhà / 1.000 hộ', (1000 * s('fire')) / s('home'), (425500 / 98.99e6) * 1000, s('fire'));
}
