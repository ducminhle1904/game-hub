// Chấm bảng chuyện cũ và mới trên cùng một ván. tsx boards.ts <seed> <năm>  →  một dòng JSON
import { run } from './proto/core/sim.ts';
import { brief, chain, Sifter } from './proto/core/story.ts';
import { KINDS } from './proto/core/kinds.ts';
import { YEAR, YEAR_DAYS } from './proto/core/types.ts';
import { town } from './proto/check/setup.ts';
import { barred, binOf, Board, healed, pure, themeOf } from './board.ts';
const seed = +process.argv[2], years = +(process.argv[3] ?? 40), win = 5, w = town(seed, 300); run(w, years * YEAR);
const ev = (id: number) => brief(chain(w, id)).slice(-12), measure = (pick: (a: number, b: number) => number[]) => {
  const o = { boards: 0, n: 0, vui: 0, cang: 0, buon: 0, healed: 0, pure: 0, affair: 0, jail: 0, barred: 0, themes: 0, kinds: 0, overlap: 0, pairs: {} as Record<string, number> };
  for (let y = 0; y < years; y += win) { const ids = pick(Math.max(YEAR, y * YEAR), (y + win) * YEAR), sets = ids.map((i) => new Set(ev(i).map((e) => e.id))); o.boards++; o.n += ids.length;
    for (const i of ids) { const c = ev(i); o[binOf(w, i)]++; if (healed(w, i)) o.healed++; if (pure(w, i)) o.pure++; if (c.some((e) => e.k === 'affair' || e.k === 'exposed')) o.affair++; if (c.some((e) => e.k === 'jailed' || e.k === 'wrong')) o.jail++; if (barred(w, c)) o.barred++; for (let j = 1; j < c.length; j++) { const k = `${c[j - 1].k}>${c[j].k}`; o.pairs[k] = (o.pairs[k] ?? 0) + 1; } }
    o.themes += new Set(ids.map((i) => themeOf(brief(chain(w, i)).slice(-6)))).size; o.kinds += new Set(ids.flatMap((i) => ev(i).map((e) => e.k))).size;
    for (let a = 0; a < sets.length; a++) for (let b = a + 1; b < sets.length; b++) if ([...sets[a]].filter((x) => sets[b].has(x)).length * 2 > Math.min(sets[a].size, sets[b].size)) o.overlap++; }
  return o; };
const S = new Sifter(), B = new Board(), old = measure((a, b) => S.best(w, a, b, 10).map((x) => x.id)), neu = measure((a, b) => B.best(w, a, b, 10).map((x) => x.id));
// khung 2 mắt, 3 mắt trong cả ván, và số lần mỗi loại
const two = new Set<string>(), three = new Set<string>(); let big = 0, glad = 0; for (const e of w.log) if (KINDS[e.k].w >= 30) { big++; if (KINDS[e.k].v > 0 && e.k !== 'freed') glad++; const c = brief(chain(w, e.id)).map((x) => x.k); two.add(c.slice(-2).join('>')); three.add(c.slice(-3).join('>')); }
const notable = w.log.filter((e) => KINDS[e.k].w >= 30), take = (m: number, lv: 2 | 3) => { const s = new Set<string>(), step = notable.length / m; if (step < 1) return 0; for (let i = 0; i < m; i++) s.add(brief(chain(w, notable[Math.floor(i * step)].id)).map((x) => x.k).slice(-lv).join('>')); return s.size; }, sub2 = take(1500, 2), sub3 = take(1500, 3), by: Record<string, number> = {}; for (const f of two) for (const k of new Set(f.split('>'))) by[k] = (by[k] ?? 0) + 1;
const kid = w.log.filter((e) => (e.k === 'brawl' || e.k === 'murder') && e.who.slice(0, 2).some((i) => (e.t - w.people[i].born) / YEAR < 16)).length, py = w.alive.length * years;
console.log(JSON.stringify({ seed, yd: YEAR_DAYS, warm: process.env.WARM ?? '0', alive: w.alive.length, ev: w.log.length, big, glad, two: two.size, sub2, sub3, by, three: three.size, kid, brawl: w.stat.brawl ?? 0, old, neu, stat: w.stat, py }));
