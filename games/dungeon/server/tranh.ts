// Ma Trành: đứng xa, chỉ tay vào một người. Trúng đòn nào cũng thôi; chỉ xong thì cọp vồ người đó, không có cọp thì cả phòng dồn vào.
import { ENEMIES, LEVEL, TRANH } from '../shared/config.ts';
import { ACT } from '../shared/types.ts';
import type { GameEvent } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Sim } from './sim.ts';

export class Tranh {
  /** cọp nghe: Ma Trành vừa chỉ xong người này. Trả false = không có cọp */ lured: (p: Player) => boolean = () => false;
  /** cọp chọn hộ người để chỉ */ pick: (() => Player | null) | null = null;
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) { this.s = s; this.foes = foes; foes.brains.set('tranh', (f, p, dt) => this.think(f, p, dt)); }

  onHit(e: Extract<GameEvent, { k: 'hit' }>): void {
    const f = e.dmg > 0 ? this.s.foes.get(e.id) : undefined;
    if (f?.kind === 'tranh' && f.ai.point) this.stop(f);
  }
  /** đang chỉ ai đó không */
  static pointing(f: Foe): number { return f.ai.point?.id ?? 0; }
  private stop(f: Foe): void {
    f.ai.point = undefined; f.ai.next = this.s.now + ENEMIES.tranh.cd * f.ai.haste;
    this.s.ev({ k: 'tiger', what: 'mute', id: f.id, x: f.x, z: f.z, dur: 0 });
  }
  private think(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, ai = f.ai, foes = this.foes;
    f.act = ACT.IDLE;
    if (ai.point) {
      const who = s.alive(s.realmOf(f.room)).find((q) => q.id === ai.point.id);
      if (!who) return this.stop(f);
      foes.turn(f, who.m.x, who.m.z, 9, dt);
      f.act = ACT.CAST;
      if (s.now < ai.point.until) return;
      ai.point = undefined; ai.next = s.now + ENEMIES.tranh.cd * ai.haste;
      s.ev({ k: 'tiger', what: 'lure', id: f.id, x: who.m.x, z: who.m.z, dur: 0, pid: who.id });
      if (this.lured(who)) return;
      who.m.slow = Math.max(who.m.slow, TRANH.slow);
      for (const o of s.foes.values()) if (o !== f && !o.dead && o.room === f.room && !ENEMIES[o.kind].boss) { o.taunt = who.id; o.tauntUntil = s.now + TRANH.taunt; }
      return;
    }
    if (!p) return;
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z), [near, far] = TRANH.keep;
    foes.turn(f, p.m.x, p.m.z, 7, dt);
    if (s.now >= ai.next) {
      const who = this.pick?.() ?? p, dur = ENEMIES.tranh.windup * LEVEL.windup[s.level];
      ai.point = { id: who.id, until: s.now + dur };
      f.vx = f.vz = 0; f.act = ACT.CAST;
      s.ev({ k: 'tiger', what: 'point', id: f.id, x: who.m.x, z: who.m.z, dur, pid: who.id });
    } else if (d < near) foes.retreat(f, p.m, dt);
    else if (d > far) foes.go(f, p, 1, dt);
  }
}
