// Biến một quyết định thành việc thật: vặn hằng số, đặt luật, mở công trường, tuyển người, phát tiền, mời người ta tới gặp nhau.
// Cách chữa, tác dụng phụ, phát minh, luật đều đi qua đúng một cửa này.
import type { Effect, Group, OwnAct } from '../../schema.ts';
import type { Household, Org, Person, World } from '../core/types.ts';
import { DAY, HOUR} from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { join, rehome} from '../core/home.ts';
import { addUnit, giveCar, jobless } from '../core/money.ts';
import { invite } from '../core/life.ts';
import { metres } from '../core/city.ts';
import { adult, affOf, age, close, day, emit, eraOf, feel, hhOf, living, R, rel, roll, tagged, venue } from '../core/world.ts';
import { LAW } from '../content/index.ts';
import { VENUES } from '../content/pieces.ts';
import { crewRole, newest } from './era.ts';
import { folkOf, isIn } from './gauge.ts';
import { breakGround, bridgeSite, FLATS, freeLots, jammed, labour, rentOf, streetSite, topTier, UNIT } from './land.ts';
import { bump, ext, relever, type Action } from './state.ts';

export interface Ctx { src: string; ev: number; scope: string; side: boolean; at: number; act: Action | null; /** hệ số hợp hay không hợp với nơi này */ fit: (i: number) => number }
/** làm một danh sách tác dụng. Việc xây thì mở công trường, có hiệu lực khi xong */
export const enact = (w: World, list: Effect[], x: Ctx): void => {
  list.forEach((e, i) => {
    switch (e.do) {
      case 'lever': { const k = x.side ? 1 : x.fit(i), wide = 1 + (e.vary ? e.vary * (2 * roll(w, i, R.mind, 900 + x.src.length) - 1) : 0); w.civ.mods.push({ src: x.src, ev: x.ev, scope: x.scope, lever: e.lever, mul: e.mul === undefined ? 1 : 1 + (e.mul - 1) * k * wide, add: (e.add ?? 0) * k * wide, k: 1, at: x.at, side: x.side }); break; }
      case 'build': { const act = x.act; if (!act) break; const n = Math.max(1, Math.round((e.n ?? 1) * (e.tag === 'home' ? w.alive.length / 600 : 1))); for (let j = 0; j < n; j++) { const s = put(w, e.tag, x.scope, x.ev, j); if (s >= 0) act.sites.push(s); } break; }
      case 'road': { const act = x.act; if (!act) break; const edge = e.op === 'widen' ? jammed(w) : e.op === 'bridge' ? bridgeSite(w) : streetSite(w); if (edge < 0) break; act.sites.push(breakGround(w, { op: e.op, edge, kind: e.op, client: -1, ev: x.ev, cost: { widen: 1500, bridge: 3400, street: 2200 }[e.op] }).id); break; }
      case 'staff': { const o = orgTag(w, e.tag, x.scope); if (!o || !x.act) break; const def = venue(w, o.kind).posts[0]; for (let j = 0; j < e.n; j++) { x.act.posts.push([o.id, o.posts.length]); o.posts.push({ role: def.role, wage: def.wage * 0.8, shift: def.shifts[j % def.shifts.length], off: (o.posts.length * 5) % 6, who: -1, ev: x.ev, since: w.t }); } break; }
      case 'unit': { if (e.n < 0) { const u = w.units.filter((q) => q.help === e.help && q.state !== 'off'); if (u.length > 1) { const v = u.find((q) => q.state === 'idle'); if (v) { v.state = 'off'; x.act?.units.push(-1 - v.id); } } break; } const base = tagged(w, ({ med: 'heal', law: 'law', fire: 'fire', tow: 'tow' } as const)[e.help]); if (!base.length) break; const at = base[Math.floor(roll(w, w.units.length, R.org, 50) * base.length)], o = w.orgs[w.places[at].org]; const id = w.units.length; addUnit(w, e.help, at); x.act?.units.push(id); emit(w, 'unit', w.town.mayor >= 0 ? [w.town.mayor] : [], at, [], [x.ev], w.units.filter((q) => q.help === e.help && q.state !== 'off').length, e.help); if (o) { const v = venue(w, o.kind), role = crewRole(w, o.kind, e.help), def = v.posts.find((p) => p.role === role)!; for (const sh of def.shifts) { x.act?.posts.push([o.id, o.posts.length]); o.posts.push({ role, wage: def.wage, shift: sh, off: o.posts.length % 6, who: -1, ev: x.ev, since: w.t }); } } break; }
      case 'pay': if (e.when === 'once') { for (const p of folkOf(w, x.scope)) if (isIn(p, e.to)) grant(w, p, e.amount * UNIT); } else if (x.act) w.civ.gives.push({ act: x.act.id, to: e.to, amount: e.amount * UNIT, when: e.when }); break;
      case 'gather': if (x.act) w.civ.gathers.push({ act: x.act.id, who: e.who, every: Math.max(2, Math.round(24 / e.every) || 2), at: day(w.t) + 1 }); break;
      case 'hours': w.civ.hours[e.tag] = { open: e.open, close: e.close, act: x.act?.id ?? -1 }; break;
      case 'own': if (x.scope !== 'c') doOwn(w, e.what, x.scope, x.ev, x.act); break;
      default: break; // law, piece: đọc thẳng từ danh sách luật và phát minh đang có
    }
  });
  relever(w);
};
const orgTag = (w: World, tag: string, scope: string): Org | null => { if (scope[0] === 'o') { const o = w.orgs[Number(scope.slice(1))]; if (!o.dead && venue(w, o.kind).tag === tag) return o; } const l = (w.byTag[tag] ?? []).filter((i) => w.places[i].org >= 0); return l.length ? w.orgs[w.places[l[Math.floor(roll(w, l.length, R.org, 51) * l.length)]].org] : null; };
/** dựng một nơi mang thẻ này theo kiểu mới nhất đang có: đất trống trước, không có thì mặt bằng bỏ trống */
export const put = (w: World, tag: string, scope: string, ev: number, k = 0, client = -1): number => {
  const c = w.civ, lots = freeLots(w), u = (s: number) => roll(w, k + 7 * w.places.length, R.org, 52 + s), ward = scope[0] === 'w' ? Number(scope.slice(1)) : -1;
  if (tag === 'home') { if (!lots.length) return -1; let b = lots[0], s = Infinity; for (let i = 0; i < 6; i++) { const l = lots[Math.floor(u(i) * lots.length)]; if (c.lots[l].value < s) { s = c.lots[l].value; b = l; } } return breakGround(w, { op: 'build', lot: b, kind: 'home', tier: Math.max(2, topTier(w) - 1), client, ev, own: -1 }).id; }
  const def = VENUES.find((v) => v.def.tag === tag), piece = def && newest(w, def.line); if (!piece) return -1;
  const e = w.byTag.empty.filter((i) => w.places[i].site < 0 && w.places[i].closed && w.places[i].cond > 0.2); if (e.length && u(9) < 0.5) { const at = e[Math.floor(u(1) * e.length)]; w.byTag.empty.splice(w.byTag.empty.indexOf(at), 1); return breakGround(w, { op: 'convert', place: at, kind: piece.def.kind, client, ev, cost: 700, own: client === -1 ? -1 : -2 }).id; }
  if (!lots.length) return -1; const near = ward >= 0 ? lots.filter((l) => c.lots[l].ward === ward) : lots, pool = near.length ? near : lots, z = Math.min(0.999, piece.def.zone * (0.6 + 0.6 * u(2))); return breakGround(w, { op: 'build', lot: pool[Math.floor(z * pool.length)], kind: piece.def.kind, client, ev }).id;
};
const grant = (w: World, p: Person, x: number): void => { hhOf(w, p).money += x; w.town.cash -= x; w.civ.bud.out.schemes += x; };
/** tiền thưởng khi sinh con, khi cưới */
export const giveOnce = (w: World, when: 'birth' | 'wed', who: Person[], ev: number): void => { for (const g of w.civ.gives) if (g.when === when) { const p = who.find(living); if (!p || w.town.cash < g.amount) continue; grant(w, p, g.amount); bump(w, 'phát tiền'); p.trBy.kind ??= ev; } };
export const giveDaily = (w: World): void => { for (const g of w.civ.gives) if (g.when === 'day') for (const i of w.alive) if (isIn(w.people[i], g.to as Group) && w.town.cash > g.amount) grant(w, w.people[i], g.amount / 12); };
/** buổi gặp: mời thật, ai rảnh thì tới, tới rồi thì quen nhau thật */
export const gatherings = (w: World): void => {
  const c = w.civ, d = day(w.t); for (const g of c.gathers) { if (d < g.at) continue; g.at = d + g.every; const a = c.acts.find((x) => x.id === g.act), spots = (w.byTag.green ?? []).concat(tagged(w, 'hall')); if (!a || !spots.length) continue; const at = spots[Math.floor(roll(w, g.act, R.city, 60) * spots.length)], t = d * DAY + 18 * HOUR; if (g.who === 'single') c.ball = { at, end: t + 3 * HOUR }; let n = 0; for (const p of folkOf(w, a.scope)) if (isIn(p, g.who as Group) && age(w, p) >= 7 && n < 70 && roll(w, p.id, R.city, 61 + g.act) < 0.25 + 0.4 * p.tr.social) { n++; invite(p, { t: t + 2400 * roll(w, p.id, R.city, 62), end: t + 2.5 * HOUR, at, act: 'feast', ev: a.ev }); } bump(w, 'buổi gặp'); } };

/** bỏ một cách chữa: gỡ đúng những gì nó đã đặt. Nhà và cầu thì ở lại */
export const undo = (w: World, a: Action): void => {
  const c = w.civ, src = `a${a.id}`; a.on = false; c.mods = c.mods.filter((m) => m.src !== src); c.gives = c.gives.filter((g) => g.act !== a.id); c.gathers = c.gathers.filter((g) => g.act !== a.id); for (const k in c.hours) if (c.hours[k].act === a.id) delete c.hours[k]; for (const l in c.laws) if (c.laws[l].act === a.id) { if (LAW[l].once) c.gone[l] = a.ev; delete c.laws[l]; }
  for (const u of a.units) if (u < 0) { const x = w.units[-1 - u]; if (x.state === 'off') x.state = 'idle'; }
  relever(w);
};

// ---------- việc riêng của một hộ, cửa hàng, chỗ làm ----------
export const doOwn = (w: World, what: OwnAct, scope: string, ev: number, act: Action | null): void => {
  bump(w, `tự ${what}`); const n = Number(scope.slice(1));
  if (scope[0] === 'h') { household(w, what, w.hhs[n], ev); return; }
  const o = w.orgs[n], pl = w.places[o.at], v = venue(w, o.kind); if (o.dead) return;
  switch (what) {
    case 'price-up': o.priceK = clamp(o.priceK + 0.06, 0.7, 1.4); break; case 'price-down': o.priceK = clamp(o.priceK - 0.08, 0.7, 1.4); break; case 'longer': o.priceK = clamp(o.priceK - 0.03, 0.7, 1.4); break;
    case 'fix-up': if (o.cash > 250) { o.cash -= 220; labour(w, 220); pl.cond = 1; } break;
    case 'wage-up': o.wageK = Math.min(1.35, o.wageK + 0.08); o.anger *= 0.6; o.wageEv = ev; break; case 'wage-down': o.wageK = Math.max(0.7, o.wageK - 0.08); o.anger = Math.min(100, o.anger + 16); o.angerEv = ev; break;
    case 'expand': case 'hire-teacher': { const d = v.posts[0], k = what === 'expand' ? Math.max(1, Math.round(o.posts.length * 0.12)) : 1; for (let i = 0; i < k; i++) { act?.posts.push([o.id, o.posts.length]); o.posts.push({ role: d.role, wage: d.wage, shift: d.shifts[i % d.shifts.length], off: v.rest ? 5 : (o.posts.length * 5) % 6, who: -1, ev, since: w.t }); } break; }
    case 'layoff': { const s = o.posts.filter((x) => x.who >= 0 && x.who !== o.owner).map((x) => w.people[x.who]).sort((a, b) => a.exp - b.exp).slice(0, Math.ceil(o.posts.length * 0.12)); for (const p of s) jobless(w, p, 'laid', [], ev); break; }
    case 'stagger': o.posts.forEach((x, i) => { if (x.shift > 5 && x.shift < 10) x.shift = clamp(x.shift + (i % 3) - 1, 5, 10.5); }); break;
    case 'guard': o.cash -= 60; ext(w, -60); break; default: break;
  }
};
const household = (w: World, what: OwnAct, h: Household, ev: number): void => {
  if (!h.who.length || h.leaving > -2) return; const A = h.who.map((i) => w.people[i]), head = A.filter((p) => adult(w, p)).sort((a, b) => b.tr.ambition - a.tr.ambition)[0], pl = w.places[h.home]; if (!head) return;
  const free = (f: (i: number) => number): number => { let b = -1, s = Infinity; for (const i of w.byTag.home) { const q = w.places[i]; if (i === h.home || q.closed || q.site >= 0 || q.fire >= 0 || q.cond < 0.3 || q.hhs.length >= FLATS[q.tier]) continue; const x = f(i); if (x < s) { s = x; b = i; } } return b; }, move = (i: number): void => { if (i < 0 || pl.own >= 0 && w.people[pl.own].hh === h.id) return; rehome(w, h, i); emit(w, 'moved', A.slice(0, 3).map((p) => p.id), i, [], [ev], 0, what); };
  switch (what) {
    case 'move-near': { const far = A.filter((p) => p.org >= 0 && p.comm >= 0).sort((a, b) => b.comm - a.comm)[0]; if (far) { const at = w.places[w.orgs[far.org].at], now = metres(w.map, pl, at), i = free((k) => metres(w.map, w.places[k], at) + 6 * rentOf(w, w.places[k])); if (i >= 0 && metres(w.map, w.places[i], at) < now * 0.75) { move(i); far.comm *= 0.7; } } break; }
    case 'move-cheap': { const r = rentOf(w, pl), i = free((k) => rentOf(w, w.places[k])); if (i >= 0 && rentOf(w, w.places[i]) < r * 0.85) move(i); break; }
    case 'with-parents': { const k = close(w, head, false).find((q) => q.hh !== h.id && (q.id === head.mom || q.id === head.dad) && w.places[hhOf(w, q).home].kind === 'home' && hhOf(w, q).who.length + A.length <= w.places[hhOf(w, q).home].cap + 1); if (k) { const to = hhOf(w, k); for (const p of [...A]) join(w, p, to); emit(w, 'moved', [head.id, k.id], to.home, [], [ev], 0, what); } break; }
    case 'extend': if (h.money > 160) { h.money -= 150; labour(w, 150); pl.cap++; } break;
    case 'buy-ride': if (h.car < 0 && h.money > eraOf(w).ride.price * 1.4) { h.money -= eraOf(w).ride.price; ext(w, -eraOf(w).ride.price); giveCar(w, h, tagged(w, 'tow')[0]); } break;
    case 'borrow': { const k = close(w, head).filter((q) => adult(w, q) && q.hh !== h.id && hhOf(w, q).money > 260 && affOf(q, head.id) > 10).sort((a, b) => affOf(b, head.id) - affOf(a, head.id))[0]; if (k) { const x = Math.min(180, hhOf(w, k).money * 0.3); hhOf(w, k).money -= x; h.money += x; emit(w, 'aid', [k.id, head.id], h.home, [['kind', 1 + k.tr.kind, k.trBy.kind ?? -1]], [ev], x, 'cash'); rel(w, head, k).aff = Math.min(100, affOf(head, k.id) + 10); } else if (h.money < 0) feel(w, head, ev, -1, 8); break; }
    case 'leave': h.leaving = ev; break; default: break;
  }
};
