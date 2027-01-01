// Ba điểm xuất phát: bộ món có sẵn, luật có sẵn, phố cổ, và một trang sử tóm tắt đúng thứ tự ghép. Sau đó ba thành phố chạy cùng một luật.
import type { EraId } from '../../schema.ts';
import type { World } from '../core/types.ts';
import { YEAR } from '../core/types.ts';
import { age, hhOf, living, R, roll } from '../core/world.ts';
import { INV, INVENTIONS, LAW, STARTS } from '../content/index.ts';
import { appraise, rentOf, wardAt, wards } from './land.ts';
import { labelOf } from './day.ts';
import { modsOf } from './invent.ts';
import { newCivic, relever, lv, type Civic, type Mode } from './state.ts';

export const startOf = (id: string) => STARTS.find((s) => s.id === id)!;
/** bộ món có sẵn: dựng trước khi có người, vì nơi chốn và nghề tuỳ vào nó */
export const outfit = (id: EraId, mode: Mode, cap: number): Civic => {
  const S = startOf(id), c = newCivic(mode, id, cap); c.regime = S.regime;
  for (const x of INVENTIONS) if (x.phase <= S.upto && !S.except.includes(x.id)) { c.tech[x.id] = { ev: 0, t: 0, by: -1, at: -1, share: 1, users: [], wait: false, faded: 0, gen: 1 }; c.mods.push(...modsOf(x, 0)); }
  for (const l of S.laws) { c.laws[l] = { ev: 0, t: 0, act: 0 }; for (const [list, side] of [[LAW[l].effects, false], [LAW[l].side, true]] as const) for (const e of list) if (e.do === 'lever') c.mods.push({ src: `l:${l}`, ev: 0, scope: 'c', lever: e.lever, mul: e.mul ?? 1, add: e.add ?? 0, k: 1, at: 0, side }); else if (e.do === 'hours') c.hours[e.tag] = { open: e.open, close: e.close, act: 0 }; }
  return c;
};
export const settle0 = (w: World): void => { const c = w.civ; relever(w); labelOf(w, true); c.Y = lv(w, 'yield'); c.P = c.Pold = Math.max(0.22, lv(w, 'goods')); c.rev++; };
/** chia khu, định giá đất, ai có nhà, nhà nào cũ */
export const survey = (w: World): void => {
  const c = w.civ, S = startOf(c.start), A = w.map.art; c.wards = wards(w); c.road = { flow: A.edges.map(() => 0), ft: A.edges.map(() => 0), cnt: A.edges.map(() => 0) }; for (const p of w.places) p.ward = wardAt(w, p.x, p.y); appraise(w);
  const rich = w.people.filter((p) => living(p) && age(w, p) > 26).sort((a, b) => hhOf(w, b).money - hhOf(w, a).money).slice(0, Math.max(4, Math.round(w.alive.length * 0.03)));
  for (const pl of w.places) if (pl.b >= 0) { const u = (k: number) => roll(w, pl.b, R.gen, 20 + k); pl.phase = A.buildings[pl.b].phase; pl.born = -Math.floor((u(0) < S.old ? 60 + 120 * u(2) : 30 * u(2)) * YEAR); }
  for (const i of w.byTag.home.concat(w.byTag.empty.filter((k) => w.places[k].kind === 'home'))) { const pl = w.places[i], u = (k: number) => roll(w, i, R.gen, 20 + k), hh = pl.hhs[0] !== undefined ? w.hhs[pl.hhs[0]] : null, head = hh?.who.find((q) => age(w, w.people[q]) > 18); pl.own = pl.closed ? -2 : head !== undefined && u(3) < 0.42 ? head : u(4) < 0.62 ? rich[Math.floor(u(5) * rich.length)].id : u(6) < 0.35 ? -1 : -2; pl.rent = rentOf(w, pl); }
};
export { INV };
