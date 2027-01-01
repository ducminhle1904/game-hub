// Chạy trong Web Worker thật: không dùng gì ngoài ngôn ngữ và `postMessage`.
import { frame, memo, revive, annals } from '../core/frame.ts';
import { digest, run } from '../core/sim.ts';
import { HOUR, YEAR } from '../core/types.ts';
import { generate } from '../citygen/gen.ts';
import { plan } from '../core/plan.ts';
import { town } from '../check/setup.ts';
export interface Ask { id: number; seed: number; people: number; era: 'modern' | 'medieval'; days: number }
export interface Got { id: number; hash: string; make: number; run: number; perHour: number; back: string; revive: number; events: number }
export const work = (q: Ask): Got => {
  const t0 = performance.now(), w = town(q.seed, q.people, q.era, 30), t1 = performance.now(), end = q.days * 24 * HOUR;
  for (let t = 0; t < end; t += HOUR) run(w, t); run(w, end); // chia nhỏ từng giờ như lúc chơi thật
  const t2 = performance.now(), hash = digest(w), m = memo(), f = frame(w, m), a = annals(w, m), t3 = performance.now();
  const r = revive(f, a, plan(generate(q.era, q.seed, q.people))), t4 = performance.now();
  return { id: q.id, hash, make: t1 - t0, run: t2 - t1, perHour: (t2 - t1) / (q.days * 24), back: digest(r), revive: t4 - t3, events: w.log.length };
};
void YEAR;
const scope = globalThis as unknown as { onmessage: ((e: { data: Ask }) => void) | null; postMessage?: (x: unknown) => void; document?: unknown; process?: unknown };
if (!scope.document && !scope.process) scope.onmessage = (e) => scope.postMessage!(work(e.data));
