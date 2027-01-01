// Vì sao dân lên hay xuống: từng dòng người vào, ra, sinh, mất, cùng việc và nhà ở mỗi mốc. Để tìm nguyên nhân, không phải để chấm.
// node check/flow.ts --from 1 --seeds 20 --people 300 --years 50 [--step 10] [modern|medieval|future]
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { adult, age, eraOf, venue } from '../core/world.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { eraArg, num, town } from './setup.ts';
interface Row { y: number; pop: number; born: number; die: number; young: number; come: number; back: number; leave: number; idle: number; posts: number; open: number; homes: number; free: number; fert: number; pair: number; old: number; retail: number; cash: number }
interface Out { seed: string; rows: Row[]; min: number; minY: number; died: Record<string, number>; sites: Record<string, number> }
if (isJob) {
  const [seed, people, years, step, era] = jobArgs(), w = town(+seed, +people, era), rows: Row[] = [], L = eraOf(w).law, died: Record<string, number> = {}, sites: Record<string, number> = {}; let from = 0, min = Infinity, minY = 0;
  for (const pl of w.places) sites[pl.closed ? 'trống' : pl.kind] = (sites[pl.closed ? 'trống' : pl.kind] ?? 0) + 1;
  for (let y = 1; y <= +years; y++) {
    run(w, y * YEAR); if (y >= 5 && w.alive.length < min) { min = w.alive.length; minY = y; } if (y % +step) continue;
    const c = { born: 0, die: 0, young: 0, come: 0, back: 0, leave: 0 }; for (const e of w.log.slice(from)) { if (e.k === 'born') c.born++; else if (e.k === 'die') { c.die++; if (e.x < 60) c.young++; const k = e.n || 'khác'; died[k] = (died[k] ?? 0) + 1; } else if (e.k === 'come' || e.k === 'back' || e.k === 'leave') c[e.k] += e.who.length; } from = w.log.length;
    const P = w.alive.map((i) => w.people[i]), able = P.filter((p) => adult(w, p) && age(w, p) < L.retire), posts = w.orgs.filter((o) => !o.dead).flatMap((o) => o.posts), fert = P.filter((p) => p.sex === 1 && age(w, p) >= 20 && age(w, p) < 38), H = w.byTag.home.map((i) => w.places[i]);
    rows.push({ y, pop: P.length, ...c, idle: able.filter((p) => p.org < 0).length, posts: posts.length, open: posts.filter((x) => x.who < 0).length, homes: H.length, free: H.filter((p) => !p.hhs.length && p.cond >= 0.3).length, fert: fert.length, pair: fert.filter((p) => p.spouse >= 0 || p.lover >= 0).length, old: P.filter((p) => age(w, p) >= 63).length, retail: w.orgs.filter((o) => !o.dead && venue(w, o.kind).income === 'retail').length, cash: Math.round(w.town.cash) });
  }
  reply({ seed, rows, min, minY, died, sites } satisfies Out);
} else {
  const from = flag('from', 1), N = flag('seeds', 20), people = flag('people', 300), years = flag('years', 50), step = flag('step', 10), era = eraArg();
  const R = await pool<Out>(Array.from({ length: N }, (_, i) => [String(from + i), String(people), String(years), String(step), era])), s = (r: Out, k: keyof Row) => r.rows.reduce((a, x) => a + x[k], 0);
  console.log(`${people} người, ${era}, ${years} năm\nseed | dân thấp nhất (năm) | dân cuối | sinh | mất (dưới 60) | tới | về | đi | sinh trừ mất | vào trừ ra`);
  for (const r of R) console.log(`${r.seed} | ${r.min} (${r.minY}) | ${r.rows.at(-1)!.pop} | ${s(r, 'born')} | ${s(r, 'die')} (${s(r, 'young')}) | ${s(r, 'come')} | ${s(r, 'back')} | ${s(r, 'leave')} | ${s(r, 'born') - s(r, 'die')} | ${s(r, 'come') + s(r, 'back') - s(r, 'leave')}`);
  if (process.argv.includes('--full')) for (const r of R) { console.log(`\nseed ${r.seed}: ${JSON.stringify(r.sites)}\nmất vì: ${JSON.stringify(r.died)}\nnăm | dân | sinh | mất (dưới 60) | tới | về | đi | thất nghiệp | chỗ làm (trống) | nhà (trống) | nữ 20-38 (có đôi) | từ 63 tuổi | cửa hiệu | quỹ`); for (const x of r.rows) console.log(`${x.y} | ${x.pop} | ${x.born} | ${x.die} (${x.young}) | ${x.come} | ${x.back} | ${x.leave} | ${x.idle} | ${x.posts} (${x.open}) | ${x.homes} (${x.free}) | ${x.fert} (${x.pair}) | ${x.old} | ${x.retail} | ${num(x.cash)}`); }
}
