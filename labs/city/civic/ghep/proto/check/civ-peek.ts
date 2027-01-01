// Xem nhanh một ván: mỗi vài năm một dòng, rồi bảng đếm. node check/civ-peek.ts [seed] [người] [năm] [xuất phát] [chế độ] [trần]
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { audit } from './audit.ts';
import { wealth } from '../civ/state.ts';
import {} from '../content/index.ts';
import { num, town } from './setup.ts';
const [seed = '1', people = '300', years = '20', start = 'modern', mode = 'learn', cap = ''] = process.argv.slice(2), w = town(+seed, +people, start, mode as 'learn', cap ? +cap : undefined), step = Math.max(1, Math.round(+years / 20)), t0 = performance.now(); let m0 = wealth(w) - w.civ.ext.in + w.civ.ext.out;
console.log('năm |  dân nhà căn tầng nơi xe | món nhãn | quỹ thuế% thuê giá | lòng dân oán tắc sức | việc% vấn đề nặng nhất');
for (let y = 1; y <= +years; y++) {
  run(w, y * YEAR + 5 * 3600); const bad = audit(w); if (bad.length) { console.log('HỎNG', bad.slice(0, 4).join('\n')); break; }
  if (y % step) continue; const h = w.civ.hist.at(-1)!, top = Object.entries(h).filter(([k, v]) => k.startsWith('s:') && v > 0.1).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k.slice(2)} ${v.toFixed(2)}`).join(', '), g = w.civ.g.c!;
  console.log(`${String(y).padStart(3)} | ${String(h.pop).padStart(4)} ${h.homes} ${h.flats} ${num(h.tier, 1)} ${h.orgs} ${h.cars} | ${h.tech} ${num(h.idx, 2)} ${w.civ.regime} | ${num(h.cash)} ${num(h.tax * 100)} ${num(h.rent, 2)} ${num(h.P, 2)} | ${num(h.appr)} ${num(h.grudge)} ${num(h.jam, 2)} ${num(h.reach)}/${w.orgs.filter((o) => !o.dead).reduce((s, o) => s + o.posts.length, 0)} | tn ${num((g.jobless ?? 0) * 100)} thiếu ${num((g.hands ?? 0) * 100)} | ${top}`);
}
const drift = wealth(w) - w.civ.ext.in + w.civ.ext.out - m0; console.log(`\n${num((performance.now() - t0) / 1000, 1)} giây, ${num(w.log.length)} sự kiện, tiền lệch sổ ${num(drift, 2)} trên ${num(wealth(w))}`);
console.log('đếm:', Object.entries(w.civ.n).filter(([k]) => !k.startsWith('sev ')).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${num(v, v < 5 ? 1 : 0)}`).join(', ')); console.log('sổ:', Object.entries(w.stat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
console.log('việc:', w.log.filter((e) => e.k === 'act').slice(-30).map((e) => e.n.split('|')[0]).join(' ')); console.log('món:', w.log.filter((e) => e.k === 'invent').map((e) => `${e.n}@${Math.round(e.t / YEAR)}`).join(' '));
