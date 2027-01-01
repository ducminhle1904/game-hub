// Chạy đúng một ván rồi ghi số liệu ra civic/out/<tên>.json. Các phép đo khác đọc lại file này nên không phải chạy lại.
// node check/civ-run.ts <seed> <người> <năm> <xuất phát> <chế độ> [trần]. Thử biến thể: KNOB='again=0,cost=0' TAG=ten node check/civ-run.ts ... (ghi thêm đuôi tên)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { digest, run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { wealth } from '../civ/state.ts';
import { fitOf, KNOB, TRUTH } from '../civ/learn.ts';
import { audit } from './audit.ts';
import { town } from './setup.ts';
export interface Act { rem: string; scope: string; prob: string; y: number; got: string; x: number; dropped: boolean; side: boolean }
export interface Run { seed: number; people: number; years: number; start: string; mode: string; hist: Record<string, number>[]; /** mức độ trung bình mỗi năm theo cấp và vấn đề */ sev: Record<string, number[]>; n: Record<string, number>; stat: Record<string, number>; acts: Act[]; named: { prob: string; scope: string; y: number; from: string }[]; inv: { id: string; y: number }[]; reg: { id: string; y: number }[]; sites: Record<string, number>[]; bad: string[]; drift: number; money: number; sec: number; digest: string; events: number; /** niềm tin cuối ván của từng cách (m, n) cạnh độ hợp thật */ know: { k: string; m: number; n: number; fit: number }[] }
const [seed, people, years, start, mode, cap = ''] = process.argv.slice(2), TAG = process.env.TAG ?? ''; for (const x of (process.env.KNOB ?? '').split(',').filter(Boolean)) { const [k, v] = x.split('='); KNOB[k] = +v; }
if (KNOB.oracle) Object.assign(TRUTH, JSON.parse(readFileSync(new URL(`../../out/${process.env.TRUTH ?? 'truth.json'}`, import.meta.url), 'utf8')));
const w = town(+seed, +people, start, mode as 'learn', cap ? +cap : undefined), t0 = performance.now(), m0 = wealth(w) - w.civ.ext.in + w.civ.ext.out, sev: Run['sev'] = {}, sites: Run['sites'] = [], bad: string[] = [], OPS = ['xong build', 'xong raise', 'xong raze', 'xong convert', 'xong widen', 'xong bridge', 'xong street', 'phát minh', 'xe thêm', 'xe bỏ'];
for (let y = 1; y <= +years; y++) {
  run(w, y * YEAR + 5 * 3600); if (y % 5 === 0 && bad.length < 5) bad.push(...audit(w).slice(0, 3));
  for (const k in w.civ.base) { const b = w.civ.base[k].slice(-4), a = (sev[k] ??= []); while (a.length < y - 1) a.push(0); a.push(Math.round((1000 * b.reduce((s, x) => s + x, 0)) / b.length) / 1000); }
  sites.push(Object.fromEntries(OPS.map((k) => [k, w.civ.n[k] ?? 0])));
}
const yr = (t: number) => Math.round((10 * t) / YEAR) / 10, acts: Act[] = [], byEv = new Map<number, Act>(), named: Run['named'] = [];
for (const e of w.log) {
  const [rem, scope, prob] = e.n.split('|'); if (e.k === 'act') { const a: Act = { rem, scope, prob, y: yr(e.t), got: '', x: 0, dropped: false, side: false }; acts.push(a); byEv.set(e.id, a); }
  else if (e.k === 'named') { named.push({ prob: rem, scope, y: yr(e.t), from: prob }); for (const x of e.why) if (x[0] === 'sidefx') { const a = byEv.get(x[2]); if (a && a.prob !== rem) a.side = true; } }
  else if (e.k === 'worked' || e.k === 'failed' || e.k === 'meh') { const a = byEv.get(e.by[0]); if (a) { a.got = e.k; a.x = e.x; } } else if (e.k === 'repeal') { const a = [...acts].reverse().find((x) => x.rem === rem && x.scope === scope); if (a) a.dropped = true; }
}
mkdirSync(new URL(`../../out/${TAG}`, import.meta.url), { recursive: true });
const pick = (k: string) => w.log.filter((e) => e.k === k), out: Run = { seed: +seed, people: +people, years: +years, start, mode, hist: w.civ.hist, sev, n: w.civ.n, stat: w.stat, acts, named, inv: pick('invent').map((e) => ({ id: e.n, y: yr(e.t) })), reg: pick('regime').map((e) => ({ id: e.n, y: yr(e.t) })), sites, bad, drift: wealth(w) - w.civ.ext.in + w.civ.ext.out - m0, money: wealth(w), sec: (performance.now() - t0) / 1000, digest: digest(w), events: w.log.length, know: Object.entries(w.civ.bel).flatMap(([k, T]) => Object.entries(T).map(([r, b]) => ({ k: `${k}|${r}`, m: b.m, n: b.n, fit: fitOf(w, r, w.civ.way[`${k.split('|')[0]}|${r}`]?.x ?? 0) }))) };
writeFileSync(new URL(`../../out/${TAG ? `${TAG}/` : ''}${start}-${mode}-${seed}-${people}-${years}${cap ? `-${cap}` : ''}.json`, import.meta.url), JSON.stringify(out));
console.log(`${TAG} ${start} ${mode} seed ${seed}: ${years} năm, ${out.sec.toFixed(0)} giây, dân ${w.alive.length}, lỗi ${bad.length}`);
