// Phép kiểm riêng cho ba cờ luật. Sai một lần ở một seed là hỏng.
//   given: chỉ có sẵn từ đầu, không ai đề xuất. once: bỏ rồi không quay lại. by: tới năm ấy phải đã bỏ.
// node check/m10-law.ts [--seeds 12] [--years 90] [--people 200] [--jobs 4]. Chạy cả ba điểm xuất phát, cả hai chế độ chọn (có học, bốc đại): bốc đại là kẻ thử phá khoẻ nhất vì nó chọn mọi thứ được phép chọn
import { run } from '../core/sim.ts';
import { DAY, YEAR } from '../core/types.ts';
import { LAWS } from '../content/index.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { town } from './setup.ts';

interface Out { seed: number; start: string; mode: string; bad: string[]; ends: Record<string, number>; pleas: number; proposed: number }
const RULED = LAWS.filter((l) => l.given || l.once || l.by);
const one = (seed: number, start: string, mode: string, years: number, people: number): Out => {
  const w = town(seed, people, start, mode as 'learn'), bad: string[] = [], had = new Set(Object.keys(w.civ.laws)), gone = new Map<string, number>(), ends: Record<string, number> = {};
  for (let d = 1; d <= years * 12; d++) { // soi từng ngày, không phải từng năm: luật quay lại một ngày cũng là quay lại
    run(w, d * DAY); const y = w.t / YEAR; for (const l of RULED) {
      const on = l.id in w.civ.laws; if (on && l.given && !had.has(l.id)) bad.push(`${l.id} tự mọc ra năm ${y.toFixed(1)}`); if (on && gone.has(l.id)) bad.push(`${l.id} quay lại năm ${y.toFixed(1)}`); if (on && l.by && y >= l.by) bad.push(`${l.id} còn ở năm ${y.toFixed(1)}`);
      if (!on && had.has(l.id) && !(l.id in ends)) ends[l.id] = Math.round(10 * y) / 10; if (on) had.add(l.id); if (!on && had.has(l.id) && (l.once || l.given)) gone.set(l.id, y);
    }
    if (bad.length > 5) break;
  }
  const ids = new Set(RULED.filter((l) => l.given).map((l) => l.id)); for (const e of w.log) if (e.k === 'act' || e.k === 'reject') { const id = e.n.split('|')[0]; if (ids.has(id)) bad.push(`có người đề xuất ${id}`); }
  if (w.log.some((e) => e.k === 'struck' && LAWS.find((l) => l.id === e.n)?.by && !e.by.length)) bad.push('luật hết hạn mà không ai đòi: thiếu nguyên nhân');
  return { seed, start, mode, bad, ends, pleas: w.log.filter((e) => e.k === 'plea').length, proposed: w.log.filter((e) => e.k === 'act' && LAWS.some((l) => l.id === e.n.split('|')[0])).length };
};
if (isJob) { const [seed, start, mode, years, people] = jobArgs(); reply(one(+seed, start, mode, +years, +people)); }
else {
  const N = flag('seeds', 12), years = flag('years', 90), people = flag('people', 200), J = Array.from({ length: N }, (_, i) => i + 1).flatMap((s) => [[s, 'medieval', 'learn', years], [s, 'medieval', 'blind', years], [s, 'modern', 'blind', Math.round(years / 3)], [s, 'future', 'blind', Math.round(years / 3)]].map((x) => [...x, people].map(String))), R = await pool<Out>(J), wrong = R.filter((r) => r.bad.length), M = R.filter((r) => r.start === 'medieval');
  for (const r of wrong) console.log(`HỎNG seed ${r.seed} ${r.start} ${r.mode}: ${r.bad.slice(0, 3).join('; ')}`);
  for (const l of RULED) { const E = M.map((r) => r.ends[l.id]).filter((x) => x !== undefined).sort((a, b) => a - b); console.log(`${l.id.padEnd(10)} ${[l.given && 'given', l.once && 'once', l.by && `by ${l.by}`].filter(Boolean).join(' ').padEnd(18)} ${E.length ? `bỏ ở ${E.length}/${M.length} ván, năm ${E[0]} tới ${E.at(-1)}, giữa ${E[E.length >> 1]}` : 'không ván nào bỏ'}`); }
  console.log(`${R.length} ván, ${M.reduce((s, r) => s + r.pleas, 0)} lá đơn, ${R.reduce((s, r) => s + r.proposed, 0)} luật được đề xuất. ${wrong.length ? `HỎNG ${wrong.length} ván` : 'ĐẠT: 0 lần sai'}`); process.exitCode = wrong.length ? 1 : 0;
}
