// Ép từng cờ luật, vì trong ván thường có luật không bao giờ được ban hành nên m10-law đạt rỗng với nó.
// Mọi vấn đề cấp thành phố chỉ còn đúng một cách chữa là luật đang xét, hội đồng luôn thuận, quỹ luôn đủ tiền, hạn nghỉ bị xoá mỗi mùa. Bỏ luật bằng từng đường rồi chạy tiếp: luật không được quay lại.
// Mỗi phép có bản đối chứng tháo cờ ra: bản ấy PHẢI quay lại, không thì phép thử này không bắt được gì.
// node check/m10b-ep.ts [--law <tên>] [--seeds 2] [--years 10]. Mỗi luật một tiến trình thì nhanh hơn
import { run } from '../core/sim.ts';
import { DAY, YEAR } from '../core/types.ts';
import { CURES, LAW, LAWS, REM, STARTS } from '../content/index.ts';
import { act, KNOB, repeal } from '../civ/learn.ts';
import { undo } from '../civ/effect.ts';
import { flag } from './pool.ts';
import { town } from './setup.ts';
const only = process.argv.includes('--law') ? process.argv[process.argv.indexOf('--law') + 1] : '', N = flag('seeds', 2), Y = flag('years', 10), keep = new Map(CURES); KNOB.ep = 1; let wrong = 0, n = 0;
for (const L of LAWS.filter((l) => (l.given || l.once) && (!only || l.id === only))) for (const way of L.given ? ['tự bỏ'] : ['tự bỏ', 'gỡ việc']) for (const real of [true, false]) {
  const was = { given: LAW[L.id].given, once: LAW[L.id].once }, need = REM[L.id].need, back: string[] = []; let tested = 0;
  for (let s = 1; s <= N; s++) {
    for (const [k, v] of keep) CURES.set(k, v); const start = L.phase === 0 || STARTS.find((x) => x.id === 'medieval')!.laws.includes(L.id) ? 'medieval' : 'modern', w = town(s, 200, start, 'blind'); REM[L.id].need = [];
    let d = 12; for (; d < 20 * 12 && !w.civ.issues.some((x) => x.level === 'city' && x.state !== 'closed'); d++) run(w, d * DAY); const is = w.civ.issues.find((x) => x.level === 'city' && x.state !== 'closed'); if (!is) continue;
    if (!(L.id in w.civ.laws)) act(w, is, REM[L.id], 'c'); if (!(L.id in w.civ.laws)) { back.push(`seed ${s}: không ban hành được`); continue; }
    const a = w.civ.acts.find((x) => x.id === w.civ.laws[L.id].act); if (way === 'gỡ việc' && a) undo(w, a); else repeal(w, L.id, is.ev); if (L.id in w.civ.laws) { back.push(`seed ${s}: bỏ rồi mà vẫn còn`); continue; }
    if (!real) { LAW[L.id].given = false; LAW[L.id].once = false; w.civ.gone = {}; } for (const k of keep.keys()) if (k.startsWith('city|')) CURES.set(k, [REM[L.id]]); tested++;
    for (let e = d + 1; e <= d + Y * 12; e++) { if (e % 3 === 0) { w.civ.cool = {}; w.town.cash = Math.max(w.town.cash, 200000); } run(w, e * DAY); if (L.id in w.civ.laws) { back.push(`seed ${s}: quay lại năm ${(w.t / YEAR).toFixed(1)}`); break; } }
    Object.assign(LAW[L.id], was);
  }
  REM[L.id].need = need; const ok = tested === N && (real ? back.length === 0 : back.length === N); n++; if (!ok) wrong++;
  console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} ${L.id.padEnd(10)} ${way.padEnd(8)} ${real ? 'cờ thật, phải ở yên' : 'tháo cờ, phải quay lại'}: thử ${tested}/${N} ván; ${back.join('; ') || 'không quay lại'}`);
}
console.log(wrong ? `HỎNG ${wrong}/${n} phép` : `ĐẠT ${n}/${n} phép`); process.exitCode = wrong ? 1 : 0;
