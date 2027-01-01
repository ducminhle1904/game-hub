// Chạy thử một ván ghép, in từng năm: node check/thu.ts [seed] [người] [năm] [xuất phát] [chế độ]
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { audit } from './audit.ts';
import { town } from './setup.ts';
const [seed = '1', people = '400', years = '3', start = 'modern', mode = 'learn'] = process.argv.slice(2), w = town(+seed, +people, start, mode as 'learn'), c = w.civ; let t = performance.now();
for (let y = 1; y <= +years; y++) {
  run(w, y * YEAR + 5 * 3600); const h = c.hist.at(-1)!, idle = w.alive.filter((i) => { const p = w.people[i]; return p.org < 0 && !p.retired && w.t - p.born > 18 * YEAR && p.idleFrom < w.t - 86400; }).length, hh = w.hhs.filter((x) => x.who.length), bad = audit(w);
  console.log(`n${y} dân ${w.alive.length} hộ ${hh.length} căn ${h.flats} nhà ${h.homes} việc trống ${w.orgs.filter((o) => !o.dead).reduce((s, o) => s + o.posts.filter((x) => x.who < 0).length, 0)} thất nghiệp ${idle} quỹ ${Math.round(w.town.cash)} thuế ${w.town.tax.toFixed(2)} thuê ${c.rentK.toFixed(2)} ở nhờ ${hh.filter((x) => w.places[x.home].kind !== 'home').length} công trường ${c.sites.map((s) => s.op[0] + s.stage).join('')} bước ${w.steps.length} idx ${c.idx.toFixed(2)} ${Math.round(performance.now() - t)}ms${bad.length ? ' LỖI ' + bad.length + ' ' + bad.slice(0, 2).join(' | ') : ''}`); t = performance.now();
}
console.log(Object.entries(c.n).filter(([k]) => !k.startsWith('sev')).map(([k, v]) => `${k} ${Math.round(v * 100) / 100}`).join(', '));
