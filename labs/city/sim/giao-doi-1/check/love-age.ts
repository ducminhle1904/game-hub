// Luật tuổi trong chuyện yêu. Dò trong sổ và trong trạng thái, không tin lời lõi:
//  1. không ai dưới 18 có chuyện yêu, kể cả thầm thích, ngoại tình, làm mai, và cả chuyện cũ dựng sẵn lúc mở ván;
//  2. cặp lệch hơn 3 tuổi mà quen nhau từ lúc một người chưa đủ 18 thì không bao giờ có chuyện yêu, và dấu ghi điều đó không bao giờ mất;
//  3. thư chuyền tay giờ học: lệch tối đa 2 tuổi, không ghép người đủ 18 với người chưa đủ.
// node check/love-age.ts [thời] --seeds 3 --years 5 --people 500; thêm --break để cố ý phá và xem phép kiểm có bắt được không
import { parseArgs } from 'node:util';
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import type { Ev, World } from '../core/types.ts';
import { pick } from './seeds.ts';
import { town } from './setup.ts';
const { values: o, positionals: [era = 'modern'] } = parseArgs({ allowPositionals: true, options: { seeds: { type: 'string', default: '3' }, from: { type: 'string', default: '1' }, years: { type: 'string', default: '5' }, people: { type: 'string', default: '500' }, break: { type: 'boolean', default: false } } });
const LOVE = new Set(['phai-long', 'crush', 'date', 'refuse', 'affair', 'propose', 'wed', 'lam-mai', 'split', 'divorce', 'hai-nha-gap', 'huy-hon', 'chup-anh-cuoi', 'lay-nham-com']), key = (a: number, b: number): string => `${Math.min(a, b)},${Math.max(a, b)}`;
interface Found { n: number; letters: number; minor: string[]; grown: string[]; letter: string[]; lost: number }
const look = (w: World, log: readonly (Ev | undefined)[]): Found => {
  const age = (i: number, t: number) => (t - w.people[i].born) / YEAR, F: Found = { n: 0, letters: 0, minor: [], grown: [], letter: [], lost: 0 }, met = new Map<string, number>(), say = (e: Ev, a: number, b: number) => `${e.k} ${age(a, e.t).toFixed(1)} và ${age(b, e.t).toFixed(1)}`;
  for (const e of log) if (e && e.who.length >= 2 && e.who[0] >= 0 && e.who[1] >= 0) { const k = key(e.who[0], e.who[1]), t = met.get(k); if (e.k === 'met' && (t === undefined || e.t < t)) met.set(k, e.t); }
  for (const e of log) {
    if (!e) continue; const [a, b] = e.k === 'lam-mai' ? e.who.slice(1, 3) : e.who; if (!(a >= 0 && b >= 0)) continue; const A = age(a, e.t), B = age(b, e.t);
    if (e.k === 'la-thu-gio-hoc') { F.letters++; if (Math.abs(A - B) > 2.001 || A < 18 !== B < 18) F.letter.push(say(e, a, b)); continue; }
    if (!LOVE.has(e.k)) continue; F.n++; const m = met.get(key(a, b)); if (Math.min(A, B) < 18) F.minor.push(say(e, a, b)); else if (m !== undefined && Math.abs(A - B) > 3 && Math.min(age(a, m), age(b, m)) < 18) F.grown.push(`${say(e, a, b)}, quen lúc ${age(a, m).toFixed(1)} và ${age(b, m).toFixed(1)}`);
  }
  for (const [k, t] of met) { const [a, b] = k.split(',').map(Number), [y, x] = w.people[a].born > w.people[b].born ? [a, b] : [b, a], gap = (w.people[y].born - w.people[x].born) / YEAR; if (w.people[y].died < 0 && w.people[x].died < 0 && gap > 3 && gap < 17 && age(y, t) < 18 && !w.people[y].elder.includes(x)) F.lost++; }
  return F;
};
/** đang yêu, đang thích, đang có tình riêng: soi thẳng trạng thái, vì không phải lúc nào cũng có dòng trong sổ */
const now = (w: World): string[] => w.alive.flatMap((i) => { const p = w.people[i]; return [p.lover, p.affair, p.crush, p.spouse].filter((j) => j >= 0).flatMap((j) => { const q = w.people[j], a = (w.t - p.born) / YEAR, b = (w.t - q.born) / YEAR; return Math.min(a, b) < 18 || p.elder.includes(j) || q.elder.includes(i) ? [`trạng thái ${a.toFixed(1)} và ${b.toFixed(1)}`] : []; }); });
const play = (seed: number, years: number, each?: (w: World) => void): { w: World; state: string[] } => { const w = town(seed, +o.people, era), state = now(w); for (let m = 1; m <= years * 12; m++) { run(w, (m * YEAR) / 12); each?.(w); state.push(...now(w)); } return { w, state }; };
let bad = 0;
if (o.break) {
  const { w } = play(1, 1), t = w.t, at = (lo: number, hi: number, not = -1) => w.alive.find((i) => i !== not && (t - w.people[i].born) / YEAR >= lo && (t - w.people[i].born) / YEAR < hi)!, ev = (k: string, who: number[], d = 0): Ev => ({ ...w.log.find((e) => e?.k === 'met')!, k, who, t: t - d }), a = at(16, 17.5), b = at(24, 30), c = at(18.2, 20), d = at(12, 14), e = at(18, 19);
  const T: [string, boolean][] = [['người 16, 17 tuổi được tỏ tình', look(w, [ev('date', [b, a])]).minor.length === 1], ['người 16, 17 tuổi được làm mai', look(w, [ev('lam-mai', [b, a, b])]).minor.length === 1], ['quen từ lúc chưa đủ 18 rồi yêu', look(w, [ev('met', [b, c], 2.5 * YEAR), ev('phai-long', [b, c])]).grown.length === 1], ['thư giữa 12, 13 và 18 tuổi', look(w, [ev('la-thu-gio-hoc', [e, d])]).letter.length === 1], ['mất dấu quen từ nhỏ', look(w, [ev('met', [b, a])]).lost === (w.people[a].elder.includes(b) ? 0 : 1)]];
  // phá thật: mỗi tháng xoá sạch dấu của mọi người, như thể quên nhau là mất dấu
  let hit = ''; for (let s = 1; s <= 8 && !hit; s++) { const r = play(s, 4, (x) => { for (const p of x.people) p.elder = []; }), f = look(r.w, r.w.log); if (f.lost && f.grown.length) hit = `seed ${s}: mất ${f.lost} dấu, ${f.grown.length} chuyện yêu sai, ${f.grown[0]}`; } T.push([`xoá dấu mỗi tháng (${hit || 'không bắt được trong 8 ván'})`, !!hit]);
  for (const [s, ok] of T) { if (!ok) bad++; console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} ${era}, cố ý phá, phải bắt được: ${s}`); }
} else for (const seed of pick(+o.seeds, +o.from, false)) {
  const { w, state } = play(seed, +o.years), f = look(w, w.log), ok = !f.minor.length && !f.grown.length && !f.letter.length && !f.lost && !state.length && f.n > 20; if (!ok) bad++;
  const S = (x: string[]) => `${x.length}${x.length ? ` (${x.slice(0, 3).join('; ')})` : ''}`; console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} seed ${seed} ${era} ${o.years} năm: ${f.n} chuyện yêu, dưới 18: ${S(f.minor)}, quen từ lúc nhỏ: ${S(f.grown)}, dấu bị mất: ${f.lost}, trạng thái sai: ${S(state)}; ${f.letters} thư giờ học, sai tuổi: ${S(f.letter)}; mỗi người ghi ${(w.alive.reduce((n, i) => n + w.people[i].elder.length, 0) / w.alive.length).toFixed(0)} người`);
}
process.exit(bad ? 1 : 0);
