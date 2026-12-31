// Đạo diễn: mỗi phòng đánh bốc nhiều nhất một trò trong DECK, đợi vài giây cho cả nhóm vào nhịp rồi mới ra tay.
import { BLIND, DECK } from '../../shared/tricks.ts';
import type { FloorRoom, TrickId } from '../../shared/types.ts';
import type { Player } from '../player.ts';
import type { Part, Sim, Trick } from '../sim.ts';

/** Chọn người để bắt: ngẫu nhiên, nghiêng về người đứng xa nhóm và người ít bị bắt; không bắt hai lần liền cùng một người khi còn người khác. */
export function pickVictim(s: Sim): Player | null {
  const up = s.alive().filter((p) => p.hp >= p.mhp * BLIND.minHp && !p.reviving && p.carry < 0);
  const pool = up.length > 1 ? up.filter((p) => p.id !== s.memo.last) : up;
  if (!pool.length) return null;
  const cx = up.reduce((n, p) => n + p.m.x, 0) / up.length, cz = up.reduce((n, p) => n + p.m.z, 0) / up.length;
  const weight = pool.map((p) => (1 + Math.min(12, Math.hypot(p.m.x - cx, p.m.z - cz)) * BLIND.stray) / (1 + (s.memo.taken.get(p.id) ?? 0)));
  let r = s.rand() * weight.reduce((a, b) => a + b, 0);
  const p = pool.find((_, i) => (r -= weight[i]) <= 0) ?? pool[pool.length - 1];
  s.memo.last = p.id; s.memo.taken.set(p.id, (s.memo.taken.get(p.id) ?? 0) + 1);
  return p;
}

export class Director implements Part {
  private room = -1; private at = 0; private next: Trick | null = null; private giveUp = 0;
  private s: Sim; private tricks: Trick[];
  constructor(s: Sim, tricks: Trick[]) { this.s = s; this.tricks = tricks; }

  tick(): void {
    const s = this.s, r = s.active;
    if (!r) { this.room = -1; this.next = null; return; }
    if (r.id !== this.room) {
      this.room = r.id; this.next = this.draw(r);
      this.at = s.now + 6 + s.rand() * 6; this.giveUp = this.at + 25;
    }
    const t = this.next;
    if (!t || s.now < this.at || this.tricks.some((q) => q.on)) return;
    // chưa chọn được ai (đang cứu, đang yếu máu) thì đợi thêm rồi thôi
    if (t.can(r)) { this.next = null; if (!s.memo.seen.includes(t.id)) s.memo.seen.push(t.id); t.start(r); } else if (s.now > this.giveUp) this.next = null;
  }
  private draw(r: FloorRoom): Trick | null {
    const s = this.s;
    if (r.kind !== 'fight') return null; // boss tự gọi trò của nó
    // chung màn hình: các trò khác phải giấu màn hình của người bị nhắm
    const tricks = s.couch ? this.tricks.filter((t) => t.id === 'coffin') : this.tricks;
    const forced = tricks.find((t) => t.id === s.force);
    if (forced) return forced;
    const i = s.floor.rooms.filter((q) => q.kind === 'fight').findIndex((q) => q.id === r.id);
    const deck = (DECK[s.chapter][`${s.n}:${i}`] ?? []).map((id) => tricks.find((t) => t.id === id)).filter((t): t is Trick => !!t);
    const fresh = deck.filter((t) => !s.memo.seen.includes(t.id)), pool = fresh.length ? fresh : deck;
    return pool.length ? pool[Math.floor(s.rand() * pool.length)] : null;
  }
  reset(): void { this.room = -1; this.next = null; }
}
/** Trò chưa làm hoặc không áp dụng: không bao giờ tới lượt. */
export const idle = (id: TrickId): Trick => ({ id, on: false, can: () => false, start() {}, tick() {} });
