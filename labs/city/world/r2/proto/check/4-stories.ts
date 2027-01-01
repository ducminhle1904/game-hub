// Phép kiểm 4: chuỗi nhân quả dài nhất, mười chuyện hay nhất, và chuyện dở. Lời kể sinh từ dữ kiện, không viết tay.
import { run } from '../core/sim.ts';
import { chain, Sifter } from '../core/story.ts';
import { Teller } from '../core/tell.ts';
import { KINDS } from '../core/kinds.ts';
import { YEAR } from '../core/types.ts';
import { flag } from './pool.ts';
import { num, town } from './setup.ts';
const seed = flag('seed', 1), years = flag('years', 40), era = process.argv.includes('medieval') ? 'medieval' : 'modern', w = town(seed, flag('people', 300), era);
run(w, years * YEAR);
const S = new Sifter(), best = S.best(w, YEAR, years * YEAR, 10), tell = (id: number, max = 12) => new Teller(w).story(id, max);
console.log(`# Chuyện của ván seed ${seed}, thời ${era}, ${years} năm, ${num(w.log.length)} sự kiện\n\n## Mười chuyện bộ chọn cho điểm cao nhất\n`);
best.forEach((x, i) => console.log(`${i + 1}. (${num(x.s)} điểm, sự kiện ${x.id}) ${tell(x.id)}\n`));
// hai ví dụ trong đề, tìm trong sổ chứ không dàn dựng
const kids = new Map<number, number>(); for (const e of w.log) for (const b of e.by) kids.set(b, (kids.get(b) ?? 0) + 1);
const under = (id: number) => { const s = new Set([id]); const ks: string[] = []; for (let i = id + 1; i < w.log.length && w.log[i].t - w.log[id].t < 60 * 86400; i++) if (w.log[i].by.some((b) => s.has(b))) { s.add(i); ks.push(w.log[i].k); } return ks; };
const wreck = w.log.filter((e) => e.k === 'crash' && e.why.some((x) => x[0] === 'drunk')).map((e) => ({ e, ks: under(e.id) })).filter((x) => ['call', 'reach', 'admit', 'clean'].every((k) => x.ks.includes(k))).sort((a, b) => new Set(b.ks).size - new Set(a.ks).size);
console.log(`## Ví dụ 1 của đề: say, lái xe, tai nạn, cấp cứu, dọn hiện trường\n\nCó ${wreck.length} vụ đủ cả bốn khâu trong ${years} năm. Vụ nhiều hậu quả nhất:\n\n${wreck.length ? new Teller(w).aftermath(wreck[0].e.id) : 'không có'}\n`);
const fam = w.log.filter((e) => e.k === 'grown' && e.who.length).map((e) => { const p = w.people[e.who[0]], b = w.log.find((x) => x.k === 'born' && x.who[0] === p.id); return { e, b }; }).filter((x) => x.b && chain(w, x.b.id).some((c) => c.k === 'met') && chain(w, x.b.id).some((c) => c.k === 'wed'));
console.log(`## Ví dụ 2 của đề: hai người lạ gặp, yêu, cưới, sinh con, con lớn\n\nCó ${fam.length} đứa trẻ như vậy đã thành người lớn.\n`);
if (fam.length) { const { b, e } = fam[Math.floor(fam.length / 2)], T = new Teller(w), k = e.who[0]; console.log(T.story(b!.id)); for (const x of w.log) if (x.id > b!.id && x.id <= e.id + 400 && x.who.includes(k) && KINDS[x.k].w >= 8 && x.k !== 'met') console.log(`- ${Math.floor((x.t - w.people[k].born) / YEAR)} tuổi: ${T.line(x)}`); console.log(''); }
let deep = -1, len = 0, deepP = -1, lenP = 0;
for (const e of w.log) { const c = chain(w, e.id, 9999); if (c.length > len) { len = c.length; deep = e.id; } let k = 1; for (let i = c.length - 1; i > 0 && c[i].who.some((p) => c[i - 1].who.includes(p)); i--) k++; if (k > lenP) { lenP = k; deepP = e.id; } }
console.log(`## Chuỗi dài nhất: ${len} mắt\n\n${chain(w, deep, 9999).map((e) => e.k).join(' → ')}\n\nĐoạn cuối: ${tell(deep, 14)}\n`);
console.log(`## Chuỗi dài nhất mà mắt nào cũng chung người với mắt trước: ${lenP} mắt\n\n${tell(deepP, lenP)}\n`);
const mid = w.log.filter((e) => e.t > YEAR && KINDS[e.k].w >= 30).map((e) => ({ id: e.id, s: S.score(w, e.id) })).sort((a, b) => a.s - b.s);
console.log('## Năm chuyện dở nhất trong số sự kiện đáng kể\n'); for (let i = 0; i < 5; i++) { const x = mid[Math.floor((i * mid.length) / 60)]; console.log(`- (${num(x.s)} điểm) ${tell(x.id)}\n`); }
console.log('## Năm chuyện lấy ngẫu nhiên (không chọn lọc)\n'); for (let i = 0; i < 5; i++) console.log(`- ${tell(mid[(i * 7919 + 1231) % mid.length].id)}\n`);
