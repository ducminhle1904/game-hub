// Vua Xương bịt mắt: ở đoạn khiên bóng tối, vua kéo một người xuống hầm; dập hết nến tim thì khiên vỡ.
import { MAX_FOES, USE_RANGE } from '../../shared/config.ts';
import { BLIND, CRYPT } from '../../shared/tricks.ts';
import { BTN } from '../../shared/types.ts';
import type { FloorRoom, ObjDef, Pockets } from '../../shared/types.ts';
import type { Foes } from '../foes.ts';
import type { Player } from '../player.ts';
import type { Sim, Trick } from '../sim.ts';
import { freeNear, homeSpot } from './capture.ts';
import { pickVictim } from './director.ts';

const LATE_HP = 0.4;

export class Crypt implements Trick {
  readonly id = 'crypt' as const;
  on = false;
  victim: Player | null = null;
  /** boss đặt: gọi khi nến tắt hết, khiên mở `sec` giây */ onBroken: (sec: number) => void = () => {};
  private below = false; private at = 0;
  private room: FloorRoom | null = null;
  private hold = new Map<number, number>();
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) { this.s = s; this.foes = foes; }

  private get pocket(): NonNullable<Pockets['crypt']> { return this.s.floor.pockets.crypt!; }

  can(_r: FloorRoom): boolean { return !this.on && !!this.s.floor.pockets.crypt && this.s.alive().length >= 2; }
  start(r: FloorRoom): void {
    const s = this.s, p = this.can(r) ? pickVictim(s) : null;
    if (!p) return;
    this.on = true; this.below = false; this.victim = p; this.room = r; this.at = s.now + BLIND.warn;
    s.ev({ k: 'bell', id: p.id, ...freeNear(s, p.m, 3, 5, r), t1: this.at, how: 'crypt' });
  }
  private drag(p: Player): void {
    const s = this.s, c = this.pocket, from = { x: p.m.x, z: p.m.z }, room = s.room(c.room);
    this.below = true; this.at = s.now + CRYPT.limit; this.hold.clear();
    s.place(p, c.realm, c.at);
    s.ev({ k: 'taken', id: p.id, ...from });
    s.mind(p, { hold: '', obj: -1, sight: CRYPT.sight, until: this.at, left: 0 });
    for (const id of c.candles) s.setObj(s.obj(id), 1);
    for (let i = 0; i < CRYPT.minions && s.foes.size < MAX_FOES; i++) {
      const a = freeNear(s, c.at, 4, 7, room);
      this.foes.spawn('minion', a.x, a.z, room.id);
    }
    s.ev({ k: 'room', id: room.id, what: 'enter', n: 0 });
    s.ev({ k: 'trick', what: 'crypt', on: true, id: p.id });
  }

  tick(dt: number): void {
    const s = this.s, p = this.victim;
    if (!this.on || !p) return;
    if (!this.below) {
      if (!p.active || s.active !== this.room) this.cancel();
      else if (s.now >= this.at) this.drag(p);
      return;
    }
    if (p.awaySince || s.now >= this.at) return this.back(p, 'late');
    for (const id of this.pocket.candles) {
      const o = s.obj(id), near = !!p.last && !!(p.last.b & BTN.USE) && Math.hypot(p.m.x - o.x, p.m.z - o.z) <= USE_RANGE;
      const t = near ? (this.hold.get(id) ?? 0) + dt : 0;
      this.hold.set(id, t);
      if (o.st === 1 && t >= CRYPT.hold) this.snuff(o);
      if (!this.on) return;
    }
  }
  struck(o: ObjDef): void {
    if (this.on && this.below && o.st === 1 && this.pocket.candles.includes(o.id)) this.snuff(o);
  }
  private snuff(o: ObjDef): void {
    const s = this.s;
    s.setObj(o, 0);
    const left = this.pocket.candles.filter((id) => s.obj(id).st === 1).length;
    s.ev({ k: 'snuff', obj: o.id, left });
    if (left) return;
    this.onBroken(CRYPT.open);
    this.back(this.victim!, 'free');
  }
  private end(p: Player): void {
    const s = this.s, c = this.pocket;
    this.on = this.below = false; this.victim = null;
    this.foes.clearRoom(c.room);
    for (const id of c.candles) s.setObj(s.obj(id), 0);
    s.ev({ k: 'trick', what: 'crypt', on: false, id: p.id });
  }
  private back(p: Player, how: 'free' | 'late'): void {
    const s = this.s;
    this.end(p);
    if (how === 'late') p.hp = Math.round(p.mhp * LATE_HP);
    s.place(p, 0, homeSpot(s, p, this.room));
    s.mind(p, { sight: 0, until: 0 });
    s.ev({ k: 'back', id: p.id, x: p.m.x, z: p.m.z, how });
  }
  /** vua chết hoặc hết đoạn khiên: đưa về ngay */
  cancel(): void {
    const p = this.victim;
    if (!this.on || !p) return;
    if (this.below) this.back(p, 'free');
    else { this.on = false; this.victim = null; }
  }
  fell(p: Player): boolean {
    if (!this.on || !this.below || p !== this.victim) return false;
    this.back(p, 'late');
    return true;
  }
  left(p: Player): void { if (p === this.victim) this.wiped(); }
  wiped(): void {
    const p = this.victim;
    if (!this.on || !p) return;
    if (this.below) this.end(p);
    else { this.on = false; this.victim = null; }
  }
}
