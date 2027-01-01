// Soi số để chỉnh: hằng số lúc xuất phát, ngân sách, số đo cả thành phố, chỗ bó tay. node check/civ-look.ts [seed] [người] [năm] [xuất phát]
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { AT, CURES } from '../content/index.ts';
import { sev, scopesOf } from '../civ/gauge.ts';
import type { Level } from '../../schema.ts';
import { town } from './setup.ts';
const [seed = '1', people = '600', years = '8', start = 'modern'] = process.argv.slice(2), w = town(+seed, +people, start), r = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${Math.round(v * 100) / 100}`).join(', ');
console.log(start, 'hằng số:', r(w.civ.lev.c as Record<string, number>)); run(w, 1.4 * YEAR); const T = { ...w.civ.bud.in }, O = { ...w.civ.bud.out }; console.log('thu', r(T), '| chi', r(O)); run(w, (+years - 0.1) * YEAR);
console.log('thu', r(w.civ.bud.in), '| chi', r(w.civ.bud.out), '| năm', w.civ.bud.years.map((y) => `${Math.round(y.in / 1000)}/${Math.round(y.out / 1000)}/${Math.round(y.cash / 1000)}`).join(' ')); console.log('số đo', r(w.civ.g.c as Record<string, number>));
const L: Record<string, string> = {}; for (const l of ['kin', 'school', 'market', 'work', 'ward', 'city'] as Level[]) for (const p of AT[l]) { const S = scopesOf(w, l).map((k) => sev(p, w.civ.g[k][p.gauge])); L[`${l} ${p.id}`] = `${(S.reduce((a, b) => a + b, 0) / S.length).toFixed(2)}/${(CURES.get(`${l}|${p.id}`) ?? []).length}`; } console.log('mức trung bình / số cách:', Object.entries(L).map(([k, v]) => `${k} ${v}`).join(', '));
