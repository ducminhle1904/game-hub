// Phép giữa tầng: chọn ngẫu nhiên có hạt, lọc theo class của mình và đồng đội.
import { lastFloor } from '../shared/chapters.ts';
import { BOONS, DRAFT_TIME } from '../shared/config.ts';
import { WHISPER } from '../shared/tricks.ts';
import type { FloorRoom } from '../shared/types.ts';
import type { Game } from './game.ts';
import type { Player } from './player.ts';
import type { Sim } from './sim.ts';

export interface Draft { ends: number; offers: Map<number, string[]>; done: Set<number>; /** id người được thì thầm */ whisper?: number }

/** theo từng lượt: đã mời chưa, nhận sau tầng mấy */
const runs = new WeakMap<Sim['memo'], { floor: number }>();

export function pool(g: Game, p: Player): string[] {
  return Object.keys(BOONS).filter((id) => {
    const b = BOONS[id];
    return id !== WHISPER.boon && !p.has(id) && (!b.cls || b.cls === p.cls) && (!b.duo || g.players().some((q) => q !== p && q.cls === b.duo));
  });
}
export function give(g: Game, p: Player, id: string): void {
  if (p.has(id)) return;
  p.boons.push(id);
  if (id === 'vigor') { p.mhp += 30; if (p.life === 'up') p.hp = p.mhp; }
  g.changed();
}
function take(g: Game, list: string[]): string { return list.splice(Math.floor(g.rand() * list.length), 1)[0]; }
export function giveRandomBoon(g: Game, p: Player): void {
  const list = pool(g, p);
  if (list.length) give(g, p, take(g, list));
}

export function startDraft(g: Game): Draft {
  const d: Draft = { ends: g.now + DRAFT_TIME, offers: new Map(), done: new Set() };
  for (const p of g.players()) {
    const list = pool(g, p), offer: string[] = [];
    while (offer.length < 3 && list.length) offer.push(take(g, list));
    d.offers.set(p.id, offer);
    if (!offer.length) d.done.add(p.id);
  }
  whisper(g, d);
  return d;
}
/** Lời thì thầm: mỗi lượt một lần, sau một trong hai tầng đầu tiên tính ngược từ tầng cuối của chương. */
function whisper(g: Game, d: Draft): void {
  const last = lastFloor(g.chapter), forced = g.force === 'whisper', list = g.players().filter((p) => !d.done.has(p.id));
  if (!forced && (g.n >= last || runs.has(g.memo) || g.souls < WHISPER.minSouls || g.players().length < 2 || g.players().some((p) => p.has(WHISPER.boon)))) return;
  // trước đó tung đồng xu, chưa trúng thì sau tầng áp chót chắc chắn có
  if (!list.length || (!forced && g.n < last - 1 && g.rand() >= 0.5)) return;
  d.whisper = list[Math.floor(g.rand() * list.length)].id;
  runs.set(g.memo, { floor: g.n });
}
/** Lộ lời thì thầm: khi nhóm đã xuống thêm một tầng nữa (bấm cầu thang tầng kế), hoặc hạ vua (`r` = phòng vừa xong). */
export function revealPact(s: Sim, r?: FloorRoom): void {
  const pact = s.memo.pact;
  if (!pact || (r?.kind !== 'boss' && s.n < (runs.get(s.memo)?.floor ?? s.n) + 2)) return;
  s.memo.pact = null;
  s.ev({ k: 'whisper', id: pact.id, boon: pact.boon });
}
export function sendDraft(d: Draft, p: Player): void {
  p.out?.(JSON.stringify({ t: 'draft', list: d.offers.get(p.id) ?? [], ends: d.ends, done: [...d.done], whisper: d.whisper === p.id ? { boon: WHISPER.boon, cost: WHISPER.cost } : undefined }));
}
export function pick(g: Game, d: Draft, p: Player, i: number): void {
  if (i === 3) {
    if (d.whisper !== p.id || d.done.has(p.id)) return;
    g.souls = Math.max(1, g.souls - WHISPER.cost);
    g.memo.pact = { id: p.id, boon: WHISPER.boon };
    give(g, p, WHISPER.boon);
    d.done.add(p.id);
    return;
  }
  const id = d.offers.get(p.id)?.[i];
  if (!id || d.done.has(p.id)) return;
  give(g, p, id);
  d.done.add(p.id);
}
/** true = đi tiếp được. Người vắng và người hết giờ được chọn hộ. */
export function settle(g: Game, d: Draft): boolean {
  const late = g.now >= d.ends;
  // phòng không còn ai nối (server vừa khởi động lại) thì đợi hết giờ
  let all = g.players().some((p) => !p.awaySince), changed = false;
  for (const p of g.players()) {
    const offer = d.offers.get(p.id);
    if (!offer?.length || d.done.has(p.id)) continue;
    if (late) { pick(g, d, p, Math.floor(g.rand() * offer.length)); changed = true; }
    else if (!p.awaySince) all = false;
  }
  // chỉ chọn hộ người vắng khi mọi người có mặt đã chọn xong, để họ kịp nối lại
  if (all && !late) for (const p of g.players()) if (p.awaySince && !d.done.has(p.id) && d.offers.get(p.id)?.length) pick(g, d, p, 0);
  if (changed) for (const p of g.players()) sendDraft(d, p);
  return all;
}
