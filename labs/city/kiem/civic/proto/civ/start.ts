// Ba điểm xuất phát: bộ món có sẵn, luật có sẵn, phố cổ, và một trang sử tóm tắt đúng thứ tự ghép. Sau đó ba thành phố chạy cùng một luật.
import type { EraId, Phase } from '../../schema.ts';
import type { World } from '../core/types.ts';
import { roll, R, living, hhOf } from '../core/world.ts';
import { INV, INVENTIONS, LAW, STARTS } from '../content/index.ts';
import {} from '../content/pieces.ts';
import { xy } from '../core/city.ts';
import { appraise } from './land.ts';
import { labelOf } from './day.ts';
import { modsOf } from './invent.ts';
import { newCivic, relever, lv, type Civic, type Mode } from './state.ts';

export const startOf = (id: string) => STARTS.find((s) => s.id === id)!;
/** bộ món có sẵn: dựng trước khi có người, vì nơi chốn và nghề tuỳ vào nó */
export const outfit = (id: EraId, mode: Mode, cap: number, pace: number): Civic => {
  const S = startOf(id), c = newCivic(mode, id, cap, pace); c.regime = S.regime;
  for (const x of INVENTIONS) if (x.phase <= S.upto && !S.except.includes(x.id)) { c.tech[x.id] = { ev: 0, t: 0, by: -1, at: -1, share: 1, users: [], wait: false, faded: 0, gen: 1 }; c.mods.push(...modsOf(x, 0)); }
  for (const l of S.laws) { c.laws[l] = { ev: 0, t: 0, act: 0 }; for (const [list, side] of [[LAW[l].effects, false], [LAW[l].side, true]] as const) for (const e of list) if (e.do === 'lever') c.mods.push({ src: `l:${l}`, ev: 0, scope: 'c', lever: e.lever, mul: e.mul ?? 1, add: e.add ?? 0, k: 1, at: 0, side }); else if (e.do === 'hours') c.hours[e.tag] = { open: e.open, close: e.close, act: 0 }; }
  return c;
};
export const settle0 = (w: World): void => { const c = w.civ; relever(w); labelOf(w, true); c.Y = lv(w, 'yield'); c.P = c.Pold = Math.max(0.22, lv(w, 'goods')); c.rev++; };
/** chia lô, chia khu, ai có nhà, nhà nào cũ */
export const survey = (w: World, spots: { edge: number; off: number; side: 1 | -1 }[], used: Map<string, number>): void => {
  const c = w.civ, S = startOf(c.start), xs = w.map.nodes.map((n) => n.x), ys = w.map.nodes.map((n) => n.y), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(1, Math.max(...xs) - x0), H = Math.max(1, Math.max(...ys) - y0), g = Math.max(2, Math.round(Math.sqrt(w.map.nodes.length / 14)));
  c.wards = g * g; for (const s of spots) { const p = xy(w.map, s.edge, s.off), wx = Math.min(g - 1, Math.floor(((p.x - x0) / W) * g)), wy = Math.min(g - 1, Math.floor(((p.y - y0) / H) * g)), id = c.lots.length, pl = used.get(`${s.edge}|${s.off}|${s.side}`) ?? -1; c.lots.push({ id, edge: s.edge, off: s.off, side: s.side, ward: wy * g + wx, state: pl >= 0 ? 'used' : w.map.open[s.edge] ? 'empty' : 'wild', place: pl, value: 100, since: 0 }); if (pl >= 0) w.places[pl].lot = id; }
  appraise(w); const rich = w.people.filter((p) => living(p) && p.kids !== undefined && (w.t - p.born) / 86400 > 12 * 26).sort((a, b) => hhOf(w, b).money - hhOf(w, a).money).slice(0, Math.max(4, Math.round(w.alive.length * 0.03)));
  for (const i of w.byTag.home) { const pl = w.places[i], u = (k: number) => roll(w, i, R.gen, 20 + k), hh = pl.hhs[0] !== undefined ? w.hhs[pl.hhs[0]] : null, head = hh?.who.find((q) => (w.t - w.people[q].born) / 86400 > 12 * 18); const old = u(0) < S.old; pl.phase = Math.min(S.upto, old ? Math.floor(u(1) * Math.max(1, S.upto)) : S.upto) as Phase; pl.born = -Math.floor((old ? 60 + 120 * u(2) : 30 * u(2)) * 12 * 86400); pl.own = head !== undefined && u(3) < 0.42 ? head : u(4) < 0.62 ? rich[Math.floor(u(5) * rich.length)].id : u(6) < 0.35 ? -1 : -2; }
};
export { INV };
