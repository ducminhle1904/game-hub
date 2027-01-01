// Lõi có ra cùng lịch sử trên máy ảo JS khác không. Không dùng gì của Node, nên chạy được trong jsc (Safari) và trong Web Worker.
import { digest, run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { town } from './setup.ts';
declare const print: ((s: string) => void) | undefined;
const say = typeof print === 'function' ? print : console.log;
for (const [seed, people, era, years] of [[1, 300, 'modern', 10], [2, 300, 'modern', 10], [1, 300, 'medieval', 10], [1, 1000, 'modern', 2]] as const) { const t = Date.now(), w = town(seed, people, era); run(w, years * YEAR); say(`seed ${seed} ${era} ${people} người ${years} năm: băm ${digest(w)}, ${((Date.now() - t) / (years * 576)).toFixed(2)} ms mỗi giờ mô phỏng`); }
