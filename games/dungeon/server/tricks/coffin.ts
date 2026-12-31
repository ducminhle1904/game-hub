// Quan tài sống: một người bị nhốt trong một trong bốn quan tài, gõ nắp để đồng đội tìm ra.
import { MAX_FOES } from '../../shared/config.ts';
import { BLIND, COFFIN } from '../../shared/tricks.ts';
import { BTN } from '../../shared/types.ts';
import type { FloorRoom, Input, ObjDef, V2 } from '../../shared/types.ts';
import { inside } from '../encounters.ts';
import type { Foes } from '../foes.ts';
import type { Player } from '../player.ts';
import type { Sim, Trick } from '../sim.ts';
import { centre, freeNear, homeSpot } from './capture.ts';
import { pickVictim } from './director.ts';

const HITS = 3, WALL = 2, APART = 2.5;

export class Coffin implements Trick {
  readonly id = 'coffin' as const;
  on = false;
  victim: Player | null = null;
  /** quan tài vừa phát tiếng gõ, -1 = chưa gõ */ knocked = -1;
  boxes: ObjDef[] = [];
  private locked = false; private at = 0; private knockAt = 0;
  private room: FloorRoom | null = null; private last: FloorRoom | null = null;
  /** phòng còn đang đánh lúc nhốt: sạch thì bật nắp */ private fighting = false;
  private hits = new Map<number, number>();
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) { this.s = s; this.foes = foes; }

  can(r: FloorRoom): boolean {
    const s = this.s;
    return !this.on && r.kind === 'fight' && s.alive().length >= 2 && s.alive().some((p) => p.hp >= p.mhp * BLIND.minHp && !p.reviving && p.carry < 0);
  }
  start(r: FloorRoom): void {
    const s = this.s, p = this.can(r) ? pickVictim(s) : null;
    if (!p) return;
    this.on = true; this.locked = false; this.victim = p; this.room = this.last = r; this.at = s.now + BLIND.warn;
    s.ev({ k: 'bell', id: p.id, ...freeNear(s, p.m, 3, 5, r), t1: this.at, how: 'coffin' });
  }
  /** Nhốt thẳng người này (thua ở phòng giam). false = không nhốt được, người gọi tự lo đưa họ về. */
  lock(p: Player): boolean {
    const s = this.s;
    if (this.on && (this.locked || this.victim !== p)) return false;
    const mates = s.alive().filter((q) => q !== p), act = s.active;
    const r = act ? (act.kind === 'fight' ? act : null) : this.last && mates.some((q) => inside(this.last!, q.m)) ? this.last : null;
    if (!r || !mates.length) return false;
    const spots = this.spots(r);
    if (spots.length < COFFIN.count) return false;
    this.boxes = spots.map((a) => s.addObj({ kind: 'coffin', x: a.x, z: a.z, r: 0, st: 0, v: 0, room: r.id }));
    const box = this.boxes[Math.floor(s.rand() * this.boxes.length)];
    this.on = this.locked = true; this.victim = p; this.room = r; this.fighting = act === r;
    this.knocked = -1; this.knockAt = 0; this.hits.clear(); this.at = s.now + COFFIN.limit;
    const from = { x: p.m.x, z: p.m.z }, moved = p.realm !== 0;
    s.place(p, 0, box);
    if (!moved) s.ev({ k: 'taken', id: p.id, ...from });
    s.mind(p, { hold: 'coffin', obj: box.id, sight: 0, until: this.at, left: 0 });
    s.ev({ k: 'trick', what: 'coffin', on: true, id: p.id });
    return true;
  }
  private spots(r: FloorRoom): V2[] {
    const s = this.s, out: V2[] = [];
    const fits = (a: V2) => inside(r, a, WALL) && s.world.free(a.x, a.z, 0.8) && out.every((b) => Math.hypot(a.x - b.x, a.z - b.z) >= APART);
    for (const a of r.spots ?? []) if (out.length < COFFIN.count && fits(a)) out.push(a);
    for (let k = 0; k < 300 && out.length < COFFIN.count; k++) {
      const a = { x: r.x0 + WALL + s.rand() * (r.x1 - r.x0 - 2 * WALL), z: r.z0 + WALL + s.rand() * (r.z1 - r.z0 - 2 * WALL) };
      if (fits(a)) out.push(a);
    }
    return out;
  }

  tick(): void {
    const s = this.s;
    if (s.active?.kind === 'fight') this.last = s.active;
    const p = this.victim, r = this.room;
    if (!this.on || !p || !r) return;
    if (!this.locked) {
      if (!p.active || s.active !== r) { this.on = false; this.victim = null; }
      else if (s.now >= this.at && !this.lock(p)) { this.on = false; this.victim = null; }
      return;
    }
    // hết giờ, phòng sạch, nhóm sang phòng khác, rớt mạng hoặc không còn ai tới đập: bật nắp
    if (s.now >= this.at || (this.fighting && s.done.has(r.id)) || (s.active && s.active !== r) || p.awaySince || !s.party().some((q) => q !== p && !q.awaySince))
      this.open(p, 'late');
  }
  held(p: Player, _i: Input, pressed: number): void {
    const s = this.s;
    if (!this.locked || p !== this.victim || !(pressed & BTN.A) || s.now < this.knockAt) return;
    this.knockAt = s.now + COFFIN.knockCd; this.knocked = p.mind.obj;
    s.ev({ k: 'knock', obj: this.knocked, id: p.id });
  }
  struck(o: ObjDef): void {
    const s = this.s, p = this.victim;
    if (!this.locked || !p || o.st !== 0 || !this.boxes.includes(o)) return;
    const n = (this.hits.get(o.id) ?? 0) + 1;
    this.hits.set(o.id, n);
    if (n < HITS) return;
    const full = o.id === p.mind.obj;
    s.setObj(o, 1);
    s.ev({ k: 'crackOpen', obj: o.id, full });
    if (full) {
      p.hp = Math.round(p.mhp * COFFIN.backHp);
      this.open(p, 'saved');
    } else for (let i = 0; i < COFFIN.minions && s.foes.size < MAX_FOES; i++) {
      const a = freeNear(s, o, 0.6, 1.5, this.room);
      this.foes.spawn('minion', a.x, a.z, this.room!.id);
    }
  }
  private open(p: Player, how: 'late' | 'saved'): void {
    const s = this.s, r = this.room!, box = s.obj(p.mind.obj);
    const at = s.active && s.active !== r ? homeSpot(s, p, r) : s.world.free(box.x, box.z, 0.4) ? box : centre(r);
    if (box.st === 0) { s.setObj(box, 1); s.ev({ k: 'crackOpen', obj: box.id, full: true }); }
    this.clean(p);
    s.place(p, 0, { x: at.x, z: at.z });
    s.mind(p, { hold: '', obj: -1, until: 0 });
    s.ev({ k: 'back', id: p.id, x: p.m.x, z: p.m.z, how });
  }
  private clean(p: Player): void {
    const s = this.s;
    for (const o of this.boxes) if (o.id !== p.mind.obj && o.st !== 2) s.setObj(o, 2);
    this.on = this.locked = false; this.victim = null; this.boxes = []; this.knocked = -1;
    s.ev({ k: 'trick', what: 'coffin', on: false, id: p.id });
  }
  left(p: Player): void { if (p === this.victim) this.wiped(); }
  wiped(): void {
    const p = this.victim;
    if (!this.on || !p) return;
    if (!this.locked) { this.on = false; this.victim = null; return; }
    this.s.setObj(this.s.obj(p.mind.obj), 2);
    this.clean(p);
  }
}
