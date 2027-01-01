// Phép đo 3: có ngẫu nhiên không. Cùng một vấn đề cấp thành phố, mỗi seed chọn cách nào trước, và đi qua những cách nào. node check/m3-random.ts [xuất phát] [người] [năm]
import { readdirSync, readFileSync } from 'node:fs';
import { CURES, PROB } from '../content/index.ts';
import type { Run } from './civ-run.ts';
import { num } from './setup.ts';
const [start = 'modern', people = '400', years = '60'] = process.argv.slice(2), dir = new URL('../../out/', import.meta.url), R = readdirSync(dir).filter((f) => f.startsWith(`${start}-learn-`) && f.endsWith(`-${people}-${years}.json`)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Run).sort((a, b) => a.seed - b.seed);
console.log(`${start}, ${R.length} seed, ${years} năm. "khác nhau": số lời giải khác nhau được chọn đầu tiên trên số seed gặp vấn đề ấy; "bộ": số bộ cách đã thử khác nhau\n`);
const P = [...new Set(R.flatMap((r) => r.acts.filter((a) => a.scope === 'c').map((a) => a.prob)))]; let k = 0, tot = 0;
for (const p of P) { const L = R.map((r) => r.acts.filter((a) => a.scope === 'c' && a.prob === p).map((a) => a.rem)).filter((x) => x.length); if (L.length < 3) continue; const first = new Map<string, number>(); for (const x of L) first.set(x[0], (first.get(x[0]) ?? 0) + 1); const sets = new Set(L.map((x) => [...new Set(x)].sort().join('+'))); k++; tot += first.size / Math.min(L.length, CURES.get(`city|${p}`)?.length ?? 1); console.log(`${PROB[p].name.padEnd(26)} gặp ở ${String(L.length).padStart(2)} seed, cách đầu tiên khác nhau ${first.size}/${CURES.get(`city|${p}`)?.length}, bộ ${sets.size}/${L.length} | ${[...first].sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a}×${b}`).join(', ')}`); }
console.log(`\nTrung bình dùng ${num((100 * tot) / k)}% số lời giải có thể có làm lựa chọn đầu tiên. Thứ tự phát minh năm món đầu: ${new Set(R.map((r) => r.inv.slice(0, 5).map((x) => x.id).join('>'))).size}/${R.length} seed khác nhau`);
