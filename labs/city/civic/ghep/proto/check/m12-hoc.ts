// Chuỗi học thật từ sổ: thành phố thử một cách, đo thấy không ăn thua, thôi cách ấy, chuyển sang cách khác, và chuyện ấy nhẹ đi thật.
// node check/m12-hoc.ts <seed> [người] [năm] [xuất phát] [mấy chuỗi]. "Nhẹ đi" lấy từ số đo hằng năm, không lấy lời thành phố tự chấm
import { run } from '../core/sim.ts';
import { YEAR, type Ev } from '../core/types.ts';
import { PROB, REM } from '../content/index.ts';
import { town } from './setup.ts';
const [seed, people = '400', years = '60', start = 'modern', many = '3'] = process.argv.slice(2), w = town(+seed, +people, start); run(w, +years * YEAR);
const yr = (e: Ev) => e.t / YEAR, sp = (e: Ev) => e.n.split('|'), sev = (p: string, a: number, b: number) => { const L = w.civ.hist.filter((h) => h.y > a && h.y <= b).map((h) => h[`s:${p}`] ?? 0); return L.length ? L.reduce((x, y) => x + y, 0) / L.length : -1; };
const acts = w.log.filter((e) => e.k === 'act' && sp(e)[1] === 'c'), after = (a: Ev, k: string[]) => w.log.find((e) => e.id > a.id && k.includes(e.k) && e.by.includes(a.id)), name = (i: number) => w.people[i]?.name ?? 'toà thị chính';
interface Chain { p: string; ev: Ev[]; was: number; now: number; linked: boolean } const out: Chain[] = [];
for (const a of acts) {
  const [rem, , p] = sp(a), j = after(a, ['failed', 'meh']); if (!j) continue; const drop = w.log.find((e) => e.id > a.id && e.k === 'repeal' && sp(e)[0] === rem && sp(e)[1] === 'c'); if (!drop) continue;
  const b = acts.find((e) => e.id > j.id && sp(e)[2] === p && sp(e)[0] !== rem && yr(e) < yr(j) + 12); if (!b) continue; const good = after(b, ['worked']); if (!good) continue; const named = w.log[a.by[0]], end = w.log.find((e) => e.id > good.id && e.k === 'solved' && e.n.startsWith(`${p}|c`) && yr(e) < yr(good) + 10);
  const was = sev(p, yr(b) - 3, yr(b)), now = sev(p, yr(good), yr(good) + 4); if (was < 0.15 || now < 0 || now > was * 0.6) continue; out.push({ p, ev: [named, a, j, drop, b, good, ...(end ? [end] : [])].filter(Boolean).sort((x, y) => x.id - y.id), was, now, linked: b.why.some((x) => x[0] === 'retry' && x[2] === a.id) });
}
console.log(`seed ${seed} ${start}: ${acts.length} việc cấp thành phố, ${out.length} chuỗi bỏ cách không ăn thua rồi khá lên, ${out.filter((c) => c.linked).length} chuỗi có dây nối thẳng`);
for (const c of out.sort((x, y) => Number(y.linked) - Number(x.linked) || (y.was - y.now) - (x.was - x.now)).slice(0, +many)) { console.log(`\n== ${PROB[c.p].name}: nặng ${c.was.toFixed(2)} trước khi đổi cách, ${c.now.toFixed(2)} trong bốn năm sau`); for (const e of c.ev) console.log(`#${e.id} năm ${yr(e).toFixed(1)} ${e.k} ${e.k === 'named' || e.k === 'solved' ? sp(e)[2] ?? '' : REM[sp(e)[0]].name} (${sp(e)[0]}) x=${Math.round(e.x)} [${e.who.slice(0, 2).map(name).join(', ')}] vì ${e.why.map((x) => `${x[0]}:${x[2]}`).join(' ') || '-'} bởi ${e.by.join(',')}`); }
