// Cáo Con: lượn giữ khoảng, nhảy né ngang một nhịp rồi nhổ lửa ma trơi. Sợ khói: lư hương sắp phun gần nó là nó bỏ chạy, hết khói còn run một lúc.
import { ENEMIES, VIXEN } from '../shared/config.ts';
import { yawTo } from '../shared/shapes.ts';
import { ACT } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Sim } from './sim.ts';
import type { Smoke } from './smoke.ts';

export class Vixen {
  private s: Sim; private foes: Foes; private smoke?: Smoke;
  constructor(s: Sim, foes: Foes, smoke?: Smoke) { this.s = s; this.foes = foes; this.smoke = smoke; foes.brains.set('vixen', (f, p, dt) => this.think(f, p, dt)); }

  private think(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, ai = f.ai, foes = this.foes, F = VIXEN.fear;
    if (this.scared(f, dt)) return;
    if (ai.hop && ai.state === 'idle') {
      if (s.now < ai.hop.until) { foes.step(f, ai.hop.x, ai.hop.z, VIXEN.hop.pace, dt); if (p) foes.turn(f, p.m.x, p.m.z, 12, dt); return; }
      ai.hop = undefined;
      if (p) return this.spit(f, p);
    }
    if (foes.busy(f)) return;
    f.act = ACT.IDLE;
    if (!p) return;
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z), [near, far] = VIXEN.keep, see = s.world.los(f, p.m);
    foes.turn(f, p.m.x, p.m.z, 9, dt);
    if (s.now >= ai.next && see && d <= ENEMIES.vixen.reach && s.now >= (ai.calm ?? 0) + F.react) return this.hop(f, p, d);
    if (!see || d > far) foes.go(f, p, 1, dt);
    else if (d < near) foes.retreat(f, p.m, dt);
    // chờ hồi thì lượn quanh người
    else { const k = ai.side / (d || 1); foes.step(f, -(p.m.z - f.z) * k, (p.m.x - f.x) * k, 0.55, dt); }
  }
  /** nhảy sang bên nào còn trống; bên nào cũng vướng thì nhổ luôn */
  private hop(f: Foe, p: Player, d: number): void {
    const s = this.s, dx = (p.m.x - f.x) / (d || 1), dz = (p.m.z - f.z) / (d || 1), far = ENEMIES.vixen.speed * VIXEN.hop.pace * VIXEN.hop.dur, r = s.room(f.room);
    const side = [f.ai.side, -f.ai.side].find((k) => [0.5, 1].every((t) => { const x = f.x - dz * k * far * t, z = f.z + dx * k * far * t; return x > r.x0 + f.r && x < r.x1 - f.r && z > r.z0 + f.r && z < r.z1 - f.r && s.world.free(x, z, f.r); }));
    if (side === undefined) return this.spit(f, p);
    f.ai.side = -side; f.ai.hop = { x: -dz * side, z: dx * side, until: s.now + VIXEN.hop.dur };
    s.ev({ k: 'eatk', id: f.id, n: 1, dur: VIXEN.hop.dur });
  }
  private spit(f: Foe, p: Player): void {
    const d = ENEMIES.vixen;
    f.yaw = yawTo(f.x, f.z, p.m.x, p.m.z);
    this.foes.attack(f, 0, { shape: { k: 'cone', r: VIXEN.spit.r, a: VIXEN.spit.a }, x: f.x, z: f.z, yaw: f.yaw, delay: d.windup, dmg: d.dmg }, 0.5);
  }
  /** đang chạy trốn khói, hay còn run */
  private scared(f: Foe, dt: number): boolean {
    const s = this.s, ai = f.ai, F = VIXEN.fear, o = this.smoke?.near(f, F.near);
    if (o) {
      ai.fright ??= s.now + F.react;
      if (s.now < ai.fright) return false;
      ai.calm = s.now + F.calm; ai.hop = undefined;
      if (ai.state !== 'idle') { s.cancel(f); ai.state = 'idle'; }
      const d = Math.hypot(f.x - o.x, f.z - o.z) || 1;
      let dx = (f.x - o.x) / d, dz = (f.z - o.z) / d;
      if (!s.world.free(f.x + dx, f.z + dz, f.r)) { const t = dx; dx = -dz * ai.side; dz = t * ai.side; }
      this.foes.step(f, dx, dz, F.pace, dt); f.yaw = Math.atan2(dx, dz);
      return true;
    }
    ai.fright = undefined;
    if (s.now >= (ai.calm ?? 0)) return false;
    f.act = ACT.IDLE;
    return true;
  }
}
