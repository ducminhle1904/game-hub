// Đổi hằng số thời kỳ giữa ván: năm 3 thành phố trung cổ có xe hơi, năm 4 có điện thoại, năm 5 có y học hiện đại và xe cứu thương máy.
// Cùng seed có còn cùng lịch sử không, kể cả khi chia nhỏ bước chạy và nạp ảnh chụp nằm giữa các lần đổi. node check/swap.ts [--years 7]
import { generate } from '../citygen/gen.ts';
import { annals, frame, memo, revive } from '../core/frame.ts';
import { plan } from '../core/plan.ts';
import { digest, onYear, run } from '../core/sim.ts';
import { DAY, YEAR, type World } from '../core/types.ts';
import { addEra, eraOf } from '../core/world.ts';
import type { Era } from '../era/era.ts';
import { MODERN } from '../era/modern.ts';
import { audit } from './audit.ts';
import { flag } from './pool.ts';
import { num, town } from './setup.ts';
const years = flag('years', 7), P = 600;
/** mỗi món là một hàm Era -> Era. Đây là chỗ `Piece` của `civic` cắm vào */
const STEP: Record<number, [string, (e: Era) => Era]> = {
  3: ['xe hơi', (e) => ({ ...e, ride: { ...MODERN.ride, own: 0.35 } })], 4: ['điện thoại', (e) => ({ ...e, call: 'phone' })],
  5: ['y học, xe cứu thương máy', (e) => ({ ...e, medicine: MODERN.medicine, mortality: MODERN.mortality, rescue: { ...e.rescue, med: { ...e.rescue.med, v: MODERN.rescue.med.v, unit: MODERN.rescue.med.unit } } })],
};
const learn = (w: World): void => void onYear.set(w, (x) => { const s = STEP[Math.round(x.t / YEAR)]; if (!s) return; const e = s[1](eraOf(x)); e.id = `${x.era}+${s[0]}`; addEra(e); x.era = e.id; });
const stat = (w: World, a: number, b: number) => { const E = w.log.filter((e) => e && e.t >= a * YEAR && e.t < b * YEAR), r = E.filter((e) => e.k === 'reach').map((e) => e.x).sort((p, q) => p - q), n = (k: string) => E.filter((e) => e.k === k).length / (b - a); return `cứu thương tới sau ${num(r[r.length >> 1])} phút, mất ${num(n('die'), 1)} người mỗi năm, tai nạn ${num(n('crash'), 1)} vụ mỗi năm`; };
const A = town(1, P, 'medieval'); learn(A); let bad: string[] = []; for (let t = 6 * 3600; t <= years * YEAR; t += 6 * 3600) { run(A, t); if (!bad.length) bad = audit(A); } run(A, years * YEAR);
const B = town(1, P, 'medieval'); learn(B); run(B, years * YEAR);
const C = town(1, P, 'medieval'); learn(C); run(C, 4.5 * YEAR); const m = memo(), D = revive(frame(C, m), annals(C, m), plan(generate('medieval', 1, P))); learn(D); run(D, years * YEAR);
const N = town(1, P, 'medieval'); run(N, years * YEAR); const h = [A, B, D].map(digest), same = h.every((x) => x === h[0]) && !bad.length;
console.log(`trước khi đổi (năm 1 tới 3): ${stat(A, 1, 3)}\nsau khi đổi (năm 5 tới ${years}): ${stat(A, 5, years)}\nđối chứng không đổi gì (năm 5 tới ${years}): ${stat(N, 5, years)}`);
console.log(bad.length ? `HỎNG ${bad.join('\n')}` : 'ĐẠT  soi trạng thái mỗi 6 giờ, không lỗi'); console.log(`${same ? 'ĐẠT ' : 'HỎNG'} chia nhỏ từng 6 giờ ${h[0]}, chạy liền ${h[1]}, nạp ảnh giữa hai lần đổi ${h[2]}`); console.log(`không đổi món nào thì ra lịch sử khác: ${digest(N)}`); void DAY; process.exit(same ? 0 : 1);
