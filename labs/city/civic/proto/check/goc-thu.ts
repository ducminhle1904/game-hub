// Cách chữa có ăn thua đúng gốc không. Nuôi một thành phố không ai chữa gì, đặt nó vào một cảnh (nhiều xe, treo giá nhà...), rồi chép ra nhiều bản y hệt: mỗi bản làm đúng một cách, một bản không làm gì.
// node check/goc-thu.ts <vấn đề> <seed> [cảnh] [xuất phát]. Mỗi dòng ra out/goc/<vấn đề>.jsonl; đọc bằng _tools/goc.py. Thành phố không biết bảng này.
import { appendFileSync } from 'node:fs';
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import type { World } from '../core/types.ts';
import { giveCar, jobless, marry } from '../core/money.ts';
import { join } from '../core/home.ts';
import { adult, age } from '../core/world.ts';
import { CURES, PROB, REM } from '../content/index.ts';
import { roots } from '../civ/root.ts';
import { act, allowed, KNOB } from '../civ/learn.ts';
import { put } from '../civ/effect.ts';
import { FLATS } from '../civ/land.ts';
import { town } from './setup.ts';
const [prob, seed, only = '', start = 'modern', out = prob, size = '400'] = process.argv.slice(2), P = PROB[prob], base = town(+seed, +size, start, 'off'); KNOB.fit = 1.15; KNOB.ep = 1; run(base, 8 * YEAR);
const pick = (w: World, k: number, n: number): boolean => ((k * 2654435761 + +seed * 977) >>> 0) % 100 < n, hs = (w: World) => w.hhs.filter((h) => h.who.length);
/** nhà nào cũng kín: không còn căn nào trống */
const full = (w: World): void => { for (const i of w.byTag.home) { const p = w.places[i]; if (!p.hhs.length) { p.cond = 0.1; continue; } while (p.tier > 0 && FLATS[p.tier - 1] >= p.hhs.length) p.tier--; } };
const SCENES: Record<string, Record<string, (w: World) => void>> = {
  'few-births': { thường: () => {}, 'có nhà trẻ': (w) => { put(w, 'care', 'c', -1); }, 'thiếu nhà': (w) => { full(w); for (const h of hs(w)) { if (h.who.length > 1 || w.places[h.home].kind !== 'home') continue; const p = w.people[h.who[0]], to = hs(w).find((x) => x.id !== h.id && x.who.length === 2 && w.people[x.who[0]].spouse === x.who[1] && pick(w, x.id, 60)); if (to) join(w, p, to); } }, túng: (w) => { for (const h of hs(w)) if (pick(w, h.id, 55)) h.money = -150; }, 'nhiều đôi': (w) => { const F = w.alive.map((i) => w.people[i]).filter((p) => p.spouse < 0 && adult(w, p) && age(w, p) < 42), M = F.filter((p) => p.sex === 0); for (const a of F) { if (a.sex !== 1) continue; const i = M.findIndex((b) => b.spouse < 0 && Math.abs(age(w, a) - age(w, b)) < 9 && b.mom !== a.mom); if (i >= 0) { marry(w, a, M[i], 1); M.splice(i, 1); } } } },
  'slow-roads': { thường: () => {}, 'nhiều xe': (w) => { for (const h of hs(w)) if (h.car < 0) giveCar(w, h, h.home); }, 'không xe': (w) => { for (const h of hs(w)) if (h.car >= 0) { w.cars[h.car].cond = 0; h.car = -1; } } },
  smoke: { thường: () => {}, 'nhiều xe': (w) => { for (const h of hs(w)) if (h.car < 0) giveCar(w, h, h.home); } },
  'high-rent': { thường: () => {}, 'thiếu nhà': (w) => { full(w); w.civ.rentK *= 1.5; }, 'treo giá': (w) => { w.civ.rentK *= 1.7; }, 'mất việc': (w) => { for (const i of [...w.alive]) { const p = w.people[i]; if (p.org >= 0 && pick(w, i, 30)) jobless(w, p, 'laid', [], -1); } w.civ.rentK *= 1.3; } },
};
const level = (w: World): number => { const b = (w.civ.base[`city|${prob}`] ?? []).slice(-4); return b.reduce((a, x) => a + x, 0) / Math.max(1, b.length); };
for (const [scene, f] of Object.entries(SCENES[prob])) {
  if (only && scene !== only) continue; const w0 = structuredClone(base); f(w0); run(w0, w0.t + (scene === 'có nhà trẻ' ? 2 : 1) * YEAR); const before = level(w0), R = roots(w0, prob), arms = ['', ...(CURES.get(`city|${prob}`) ?? []).filter((r) => allowed(w0, r, 'c')).map((r) => r.id)];
  for (const rem of arms) {
    const w = structuredClone(w0), t = w.t; w.civ.mode = 'off'; if (rem) act(w, { id: 90000, prob, level: 'city', scope: 0, state: 'named', ev: -1, t, sev0: before, track: [before], tried: [], now: '' }, REM[rem], 'c');
    const at: number[] = []; for (let s = 1; s <= 12; s++) { run(w, t + (s * YEAR) / 4); at.push(w.civ.base[`city|${prob}`].at(-1)!); }
    appendFileSync(new URL(`../../out/goc/${out}.jsonl`, import.meta.url), `${JSON.stringify({ seed: +seed, start, scene, rem, before, roots: R, at, made: w.civ.acts.length, n: { wed: w.log.filter((e) => e.k === 'wed' && e.t > t).length, divorce: w.log.filter((e) => e.k === 'divorce' && e.t > t).length, care: w.civ.n.care, jam: w.civ.n.jam, pop: w.alive.length }, raw: w.civ.g.c?.[P.gauge] })}\n`);
  }
}
