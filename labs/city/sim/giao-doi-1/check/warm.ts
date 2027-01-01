// Trả lời nhóm `world`: tù, trẻ em trong các vụ đánh nhau, nhịp chuyện ấm, bảng chuyện. node check/warm.ts [--seeds 4] [--years 40]
import { Board } from '../core/board.ts';
import { Narrator } from '../core/narrate.ts';
import { run } from '../core/sim.ts';
import { chain } from '../core/story.ts';
import { YEAR } from '../core/types.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { num, town } from './setup.ts';
interface Out { adults: number; jailed: number; fights: number; kids: number; pop: number; k: Record<string, number>; bins: Record<string, number>; jailOn: number; love: number; said: string[] }
if (isJob) {
  const [seed, years, people] = jobArgs().map(Number), w = town(seed, people); let pop = 0; for (let y = 1; y <= years; y++) { run(w, y * YEAR); pop += w.alive.length; }
  const A = new Set<number>(), J = new Set<number>(), k: Record<string, number> = {}; for (const p of w.people) if (((p.died >= 0 ? p.died : p.left >= 0 ? p.left : w.t) - p.born) / YEAR >= 18) A.add(p.id);
  let fights = 0, kids = 0; for (const e of w.log) { k[e.k] = (k[e.k] ?? 0) + 1; if (e.k === 'jailed') J.add(e.who[0]); if (e.k === 'brawl' || e.k === 'murder') { fights++; if (e.who.slice(0, 2).some((i) => (e.t - w.people[i].born) / YEAR < 16)) kids++; } }
  const B = new Board(), bins: Record<string, number> = {}, N = new Narrator(w), said: string[] = []; let jailOn = 0, love = 0;
  for (let y = 4; y <= years; y += 4) for (const x of B.best(w, (y - 4) * YEAR, y * YEAR)) { bins[x.bin] = (bins[x.bin] ?? 0) + 1; const c = chain(w, x.id).slice(-6).map((e) => e.k); if (c.includes('jailed')) jailOn++; if (c.includes('affair')) love++; if (y === years && seed === 1) said.push(`${x.bin}: ${N.story(x.id).text}`); }
  reply({ adults: A.size, jailed: [...J].filter((i) => A.has(i)).length, fights, kids, pop, k, bins, jailOn, love, said } satisfies Out);
} else {
  const R = await pool<Out>(Array.from({ length: flag('seeds', 4) }, (_, i) => [String(i + 1), String(flag('years', 40)), String(flag('people', 1000))])), sum = (f: (r: Out) => number) => R.reduce((s, r) => s + f(r), 0), per = (k: string) => num((10000 * sum((r) => r.k[k] ?? 0)) / sum((r) => r.pop), 1), all = sum((r) => Object.values(r.bins).reduce((a, b) => a + b, 0));
  console.log(`người lớn từng ngồi tù: ${sum((r) => r.jailed)}/${sum((r) => r.adults)} (${num((100 * sum((r) => r.jailed)) / sum((r) => r.adults), 1)}%)\nđánh nhau có người dưới 16: ${sum((r) => r.kids)}/${sum((r) => r.fights)}`);
  console.log(`mỗi 10.000 dân mỗi năm: ${['jailed', 'atone', 'theft', 'brawl', 'murder', 'affair', 'exposed', 'forgive', 'divorce', 'foe', 'makeup', 'propose', 'wed', 'party', 'repay', 'gather', 'grad', 'promo', 'teach', 'spared', 'together', 'found', 'contest', 'aid', 'strike', 'fire', 'crash'].map((k) => `${k} ${per(k)}`).join(', ')}`);
  console.log(`bảng chuyện, ${num(all)} chỗ: ${['vui', 'cang', 'buon'].map((b) => `${b} ${num((100 * sum((r) => r.bins[b] ?? 0)) / all)}%`).join(', ')}; có tù ${num((100 * sum((r) => r.jailOn)) / all)}%, có ngoại tình ${num((100 * sum((r) => r.love)) / all)}%\n`);
  for (const r of R) for (const s of r.said) console.log('- ' + s);
}
