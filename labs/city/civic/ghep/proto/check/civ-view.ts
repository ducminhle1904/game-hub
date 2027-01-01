// Bản chụp cho giao diện có đủ tên, không có ô trống, và nhẹ. Ghi một mẫu thật ra civic/ghep/mau-goi-tin.json
// node check/civ-view.ts [seed] [người] [năm] [xuất phát]
import { writeFileSync } from 'node:fs';
import { digest, run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { viewOf } from '../civ/view.ts';
import { town } from './setup.ts';
const [seed = '3', people = '400', years = '12', start = 'modern'] = process.argv.slice(2), w = town(+seed, +people, start, 'learn'); run(w, +years * YEAR + 5 * 3600);
const h0 = digest(w), v = viewOf(w), s = JSON.stringify(v), bad: string[] = [];
const walk = (x: unknown, at: string): void => { if (x === undefined || (typeof x === 'number' && !Number.isFinite(x))) bad.push(at); else if (x && typeof x === 'object') for (const k in x) walk((x as Record<string, unknown>)[k], `${at}.${k}`); }; walk(v, '');
for (const k of ['laws', 'gone', 'tech', 'tries', 'issues', 'doing', 'blocs'] as const) for (const x of v[k]) if (!x.name) bad.push(`${k} ${x.id} không tên`);
for (const k of ['laws', 'gone', 'tech', 'tries', 'issues', 'doing', 'sites'] as const) for (const x of v[k]) if (x.ev >= 0 && !w.log[x.ev]) bad.push(`${k} ${x.id} trỏ sự kiện ${x.ev} không có`);
if (digest(w) !== h0) bad.push('chụp làm đổi thế giới');
writeFileSync(new URL('../../mau-goi-tin.json', import.meta.url), JSON.stringify(v, null, 1));
console.log(`${start} seed ${seed}, năm ${years}: ${(s.length / 1024).toFixed(1)} KB; ${Object.entries(v).filter(([, x]) => Array.isArray(x)).map(([k, x]) => `${k} ${(x as unknown[]).length}`).join(', ')}`);
console.log(bad.length ? `HỎNG ${bad.length}: ${bad.slice(0, 8).join('; ')}` : 'ĐẠT'); process.exit(bad.length ? 1 : 0);
