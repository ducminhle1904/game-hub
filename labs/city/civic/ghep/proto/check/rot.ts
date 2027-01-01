// Soi vì sao món hỏng dần: thiếu thợ hay quỹ cạn, nghề nào. node check/rot.ts <seed> <chế độ> [năm] [xuất phát] [người]
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { town } from './setup.ts';
import { INV } from '../content/index.ts';
const [seed, mode, years = '25', start = 'modern', people = '400'] = process.argv.slice(2), w = town(+seed, +people, start, mode as 'learn'); const line: string[] = [];
for (let y = 1; y <= +years; y++) { run(w, y * YEAR); if (y % 5 === 0) { const jobs: Record<string, number> = {}; for (const i of w.alive) { const p = w.people[i]; if (p.org >= 0 && p.exp >= 2) jobs[w.orgs[p.org].kind] = (jobs[w.orgs[p.org].kind] ?? 0) + 1; } line.push(`  năm ${y} dân ${w.alive.length} bậc ${w.civ.idx.toFixed(2)} quỹ ${Math.round(w.town.cash)} chi/ngày ${Math.round(w.civ.n.spend)} cạn ${(w.civ.n.lean ?? 0).toFixed(1)} năm | thợ lành nghề ${['factory', 'workshop', 'mill', 'office', 'builders', 'townhall', 'police', 'garage', 'hospital', 'school'].filter((k) => jobs[k]).map((k) => `${k} ${jobs[k]}`).join(' ')}`); } }
const by: Record<string, number> = {}, tag: Record<string, number> = {}; for (const e of w.log) if (e.k === 'decay') { const r = e.why[0][0]; by[r] = (by[r] ?? 0) + 1; const t = `${r} ${(INV[e.n].who.tags ?? []).join('/')}`; tag[t] = (tag[t] ?? 0) + 1; }
console.log(`seed ${seed} ${mode}\n${line.join('\n')}\n  hỏng dần: ${JSON.stringify(by)} | ${JSON.stringify(tag)}`);
