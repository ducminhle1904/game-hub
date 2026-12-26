// Mù, câm, điếc: mỗi người mất một giác quan tới hết phòng, chạm nhau để đổi.
import { SENSES } from '../../shared/tricks.ts';
import { PF } from '../../shared/types.ts';
import type { FloorRoom } from '../../shared/types.ts';
import { revealPact } from '../draft.ts';
import type { Player } from '../player.ts';
import type { Sim, Trick } from '../sim.ts';

const ALL = PF.BLIND | PF.MUTE | PF.DEAF;

export class Senses implements Trick {
  readonly id = 'senses' as const;
  on = false;
  private room = 0; private turn = 0;
  private last = new Map<number, number>(); private stuck = new Set<string>();
  private s: Sim;
  constructor(s: Sim) { this.s = s; }

  can(r: FloorRoom): boolean { return !this.on && r.kind !== 'boss' && this.s.alive().length > 0; }
  start(r: FloorRoom): void {
    const s = this.s, rest = s.alive(), who: Player[] = [], bits: number[] = [PF.BLIND, PF.MUTE, PF.DEAF];
    if (!rest.length) return;
    while (rest.length) who.push(rest.splice(Math.floor(s.rand() * rest.length), 1)[0]);
    this.on = true; this.room = r.id; this.turn = s.now + SENSES.solo; this.last.clear(); this.stuck.clear();
    s.ev({ k: 'trick', what: this.id, on: true, id: 0 });
    if (s.party().length === 1) return this.set(who[0], s.rand() < 0.5 ? PF.BLIND : PF.DEAF);
    for (const p of who) if (bits.length) this.set(p, bits.splice(Math.floor(s.rand() * bits.length), 1)[0]);
    // đang đứng sát nhau sẵn thì phải tách ra rồi mới đổi được
    for (const a of who) for (const b of who) if (a.id < b.id && this.gap(a, b) < SENSES.touch * 1.6) this.stuck.add(`${a.id}:${b.id}`);
  }
  private gap(a: Player, b: Player): number { return Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z); }
  private set(p: Player, bit: number): void {
    this.s.flag(p, ALL, false);
    this.s.flag(p, bit, true);
    this.s.mind(p, { sight: bit === PF.BLIND ? SENSES.sight : 0 });
  }

  tick(): void {
    // tick và cleared của trò này cũng là chỗ lời thì thầm lộ ra
    revealPact(this.s);
    if (!this.on) return;
    const s = this.s;
    if (s.active && s.active.id !== this.room) return this.end();
    if (s.party().length === 1) {
      const p = s.party()[0];
      if (s.now >= this.turn) { this.turn = s.now + SENSES.solo; this.set(p, p.fx & PF.BLIND ? PF.DEAF : PF.BLIND); }
      return;
    }
    const up = s.alive();
    for (const a of up) for (const b of up) {
      if (a.id >= b.id) continue;
      const key = `${a.id}:${b.id}`, d = this.gap(a, b);
      if (d > SENSES.touch * 1.6) this.stuck.delete(key);
      if (d >= SENSES.touch || this.stuck.has(key)) continue;
      const x = a.fx & ALL, y = b.fx & ALL;
      if (x === y || s.now - (this.last.get(a.id) ?? -99) < SENSES.cd || s.now - (this.last.get(b.id) ?? -99) < SENSES.cd) continue;
      this.set(a, y); this.set(b, x);
      this.last.set(a.id, s.now); this.last.set(b.id, s.now); this.stuck.add(key);
      s.ev({ k: 'swap', a: a.id, b: b.id });
    }
  }

  private end(): void {
    if (!this.on) return;
    this.on = false;
    for (const p of this.s.party()) if (p.fx & ALL) this.set(p, 0);
    this.s.ev({ k: 'trick', what: this.id, on: false, id: 0 });
  }
  cleared(r: FloorRoom): void { this.end(); revealPact(this.s, r); }
  wiped(): void { this.end(); }
}
