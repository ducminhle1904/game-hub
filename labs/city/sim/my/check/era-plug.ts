// Thử cắm một thời kỳ thứ ba chỉ bằng dữ liệu, không đụng một dòng lõi: thuộc địa tương lai, xe bay, máy cứu thương, không ly hôn được thì vẫn chạy.
import { generate } from '../citygen/gen.ts';
import { create } from '../core/gen.ts';
import { plan } from '../core/plan.ts';
import { digest, run } from '../core/sim.ts';
import { Teller } from '../core/tell.ts';
import { Sifter } from '../core/story.ts';
import { HOUR, YEAR } from '../core/types.ts';
import { FUTURE } from '../era/future.ts';
import { audit } from './audit.ts';
import { flag } from './pool.ts';
const years = flag('years', 5), w = create({ seed: 1, people: 1000, era: FUTURE, plan: plan(generate('future', 1, 1000)), S: 30 }); let bad: string[] = [];
for (let t = 6 * HOUR; t <= years * YEAR && !bad.length; t += 6 * HOUR) { run(w, t); bad = audit(w); }
console.log(bad.length ? bad.join('\n') : `ĐẠT thời kỳ thứ ba chạy ${years} năm không lỗi, băm ${digest(w)}, ${w.log.length} sự kiện, ${Object.keys(w.stat).length} loại`);
for (const x of new Sifter().best(w, YEAR, years * YEAR, 3)) console.log('- ' + new Teller(w).story(x.id));
process.exit(bad.length ? 1 : 0);
