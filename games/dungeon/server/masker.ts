// Kẻ Đeo Mặt Nạ: múa theo cặp quanh một người, lần lượt xoay mình quét một vòng. Trúng đòn nặng, bị cầu đè hay choáng vì trống thì rơi mặt nạ: hết xoay, ăn đòn đau hơn.
import { ENEMIES, MASKER } from '../shared/config.ts';
import { yawTo } from '../shared/shapes.ts';
import { ACT, EF } from '../shared/types.ts';
import type { GameEvent } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Sim } from './sim.ts';

/** Rơi mặt nạ chưa. Bit `OPEN` trên loài này nghĩa là vậy, nên người vào lại cũng thấy. */
const bareOf = (f: Foe): boolean => !!((f.ai.efx ?? 0) & EF.OPEN);
export function unmask(s: Sim, f: Foe): void {
  if (bareOf(f)) return;
  f.ai.efx = EF.OPEN; f.frail = undefined;
  s.cancel(f);
  f.ai.state = 'idle'; f.stun = Math.max(f.stun, s.now + MASKER.dazed);
  s.ev({ k: 'eatk', id: f.id, n: 2, dur: 0 });
}

export class Masker {
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) { this.s = s; this.foes = foes; foes.brains.set('masker', (f, p, dt) => this.think(f, p, dt)); }

  onHit(e: Extract<GameEvent, { k: 'hit' }>): void {
    const f = this.s.foes.get(e.id);
    if (!f || f.dead || f.kind !== 'masker' || bareOf(f) || !e.dmg) return;
    if (e.heavy || f.hp < f.mhp * MASKER.half) unmask(this.s, f);
  }
  /** bạn múa: con còn mặt nạ gần nhất cùng phòng */
  private mate(f: Foe): Foe | undefined {
    const s = this.s, had = s.foes.get(f.ai.mate);
    if (had && !had.dead && had.ai.mate === f.id) return had;
    let best: Foe | undefined, bd = Infinity;
    for (const o of s.foes.values()) {
      if (o === f || o.dead || o.kind !== 'masker' || o.room !== f.room) continue;
      const m = s.foes.get(o.ai.mate), d = Math.hypot(o.x - f.x, o.z - f.z);
      if (m && !m.dead && m.ai.mate === o.id) continue;
      if (d < bd) { bd = d; best = o; }
    }
    if (best) { f.ai.mate = best.id; best.ai.mate = f.id; }
    return best;
  }
  private think(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, ai = f.ai, def = ENEMIES.masker, foes = this.foes, bare = bareOf(f);
    f.frail = ai.drum ? f.frail : bare ? MASKER.weak : MASKER.hard;
    if (foes.busy(f)) return;
    f.act = ACT.IDLE;
    if (!p) return;
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z), mate = bare ? undefined : this.mate(f);
    if (bare) {
      // mất mặt nạ: đánh như lính, chậm và yếu hơn
      foes.turn(f, p.m.x, p.m.z, 8, dt);
      if (d > def.reach - 0.5) foes.go(f, p, 0.85, dt);
      if (s.now >= ai.next && d <= def.reach) { f.yaw = yawTo(f.x, f.z, p.m.x, p.m.z); foes.attack(f, 1, { shape: { k: 'cone', r: def.reach, a: 1.5 }, x: f.x, z: f.z, yaw: f.yaw, delay: def.windup, dmg: def.dmg * 0.7 }, 0.7); }
      return;
    }
    // hai con ở hai phía đối nhau, cùng quay quanh người; con có lượt thì áp vào xoay
    const lead = mate ? Math.min(f.id, mate.id) : f.id, side = f.id === lead ? 0 : Math.PI, a = s.now * MASKER.turn + lead + side, mine = s.now >= ai.next && (!mate || mate.ai.state === 'idle') && (!mate || (ai.turn ?? 0) <= (mate.ai.turn ?? 0));
    const ring = mine ? 1.2 : MASKER.ring, gx = p.m.x + Math.sin(a) * ring, gz = p.m.z + Math.cos(a) * ring, far = Math.hypot(gx - f.x, gz - f.z);
    if (mine ? d > MASKER.spin.r - 0.9 : far > 0.4) { const v = foes.path(f, { x: gx, z: gz }); foes.step(f, v.x, v.z, far > 4 ? 1.1 : mine ? 1 : 0.8, dt); }
    foes.turn(f, p.m.x, p.m.z, 9, dt);
    if (mine && d <= MASKER.spin.r - 0.3) {
      ai.turn = s.now;
      foes.attack(f, 0, { shape: { k: 'circle', r: MASKER.spin.r }, x: f.x, z: f.z, delay: MASKER.spin.windup, dmg: def.dmg, push: 5 }, 0.9);
      if (mate) mate.ai.next = Math.max(mate.ai.next, s.now + MASKER.gap);
    }
  }
}
