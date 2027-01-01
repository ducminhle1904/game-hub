// Soi bất biến mỗi giờ mô phỏng: tsx check/audit-run.ts <seed> <dân> <năm> <thời>
import { create } from '../core/gen.ts';
import { run } from '../core/sim.ts';
import { HOUR, YEAR } from '../core/types.ts';
import { MODERN } from '../era/modern.ts';
import { MEDIEVAL } from '../era/medieval.ts';
import { audit } from './audit.ts';
const [seed = '1', people = '300', years = '10', era = 'modern'] = process.argv.slice(2);
const w = create({ seed: +seed, people: +people, era: era === 'modern' ? MODERN : MEDIEVAL });
const seen = new Map<string, number>(); let first = '', n = 0;
for (let t = 6 * HOUR; t <= +years * YEAR; t += HOUR) { run(w, t); n++; for (const b of audit(w)) { const k = b.replace(/[\d.]+/g, '#'); if (!seen.has(k)) first += b + '\n'; seen.set(k, (seen.get(k) ?? 0) + 1); } if (seen.size > 14) break; }
console.log(seen.size ? first : `seed ${seed} ${people} người ${years} năm ${era}: ${n} lần soi, không lỗi`);
process.exit(seen.size ? 1 : 0);
