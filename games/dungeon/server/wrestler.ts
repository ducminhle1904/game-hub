// Đô Vật: tranh quả cầu. Đi vòng ra sau cầu, giẫm chân gồng rồi đánh nó đỏ rực về phía người hoặc về hố cáo. Ai đánh cầu đi trước khi hắn kịp ra tay thì hắn ngớ ra.
import { hotLane } from '../shared/ball.ts';
import { BALL, ENEMIES, LEVEL } from '../shared/config.ts';
import { yawTo } from '../shared/shapes.ts';
import { ACT } from '../shared/types.ts';
import type { ObjDef, V2 } from '../shared/types.ts';
import type { Balls, Play } from './ball.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Sim } from './sim.ts';

const H = BALL.hot, ARM = BALL.r + 0.9;
/** xa cầu hơn chừng này thì thấy người ở gần là vật luôn, khỏi chạy tới cầu */ const FAR = 9;

export class Wrestler {
  private s: Sim; private foes: Foes; private balls?: Balls;
  constructor(s: Sim, foes: Foes, balls?: Balls) { this.s = s; this.foes = foes; this.balls = balls; foes.brains.set('wrestler', (f, p, dt) => this.think(f, p, dt)); }

  private think(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, ai = f.ai, foes = this.foes, b = this.balls?.of(f.room), up = b && !b.back ? b : undefined;
    if (ai.aim !== undefined) {
      if (ai.state !== 'wind') ai.aim = undefined;
      // cầu bị đánh đi mất trong lúc gồng
      else if (!up || up.touched > ai.from || up.vx || up.vz) { ai.aim = undefined; this.robbed(f); return; }
    }
    if (foes.busy(f)) return;
    f.act = ACT.IDLE;
    if (!p) return;
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z);
    if (up && s.now >= (ai.kick ?? 0) && (Math.hypot(up.x - f.x, up.z - f.z) < FAR || d > 5) && this.free(f)) {
      if (this.stalk(f, p, up, dt)) return;
    }
    this.grapple(f, p, d, dt);
  }
  /** cả sân mỗi lúc chỉ chừng này con gồng đánh cầu */
  private free(f: Foe): boolean {
    let n = 0;
    for (const o of this.s.foes.values()) if (o !== f && !o.dead && o.room === f.room && o.ai.aim !== undefined) n++;
    return n < H.at[this.s.size - 1];
  }
  /** Chọn đích: hố cáo khi phe mình đang đau và đường tới đó thông, không thì người. */
  private target(b: Play, f: Foe, p: Player): V2 {
    const s = this.s, fox: ObjDef | undefined = b.goals.find((g) => g.v === 1);
    if (fox) {
      let hp = 0, n = 0;
      for (const o of s.foes.values()) if (!o.dead && o.room === f.room) { hp += o.hp / o.mhp; n++; }
      if (hp / Math.max(1, n) < 0.7 && hotLane(b.pitch, b.goals, b, yawTo(b.x, b.z, fox.x, fox.z)).goal === fox) return fox;
    }
    return p.m;
  }
  /** true = đang lo việc đánh cầu */
  private stalk(f: Foe, p: Player, b: Play, dt: number): boolean {
    const s = this.s, ai = f.ai, to = this.target(b, f, p), yaw = yawTo(b.x, b.z, to.x, to.z);
    const at = { x: b.x - Math.sin(yaw) * ARM, z: b.z - Math.cos(yaw) * ARM }, r = s.room(f.room), pad = f.r;
    // cầu nằm sát vách: không đứng được phía sau thì đứng cạnh
    const stand = at.x > r.x0 + pad && at.x < r.x1 - pad && at.z > r.z0 + pad && at.z < r.z1 - pad && s.world.free(at.x, at.z, pad) ? at : { x: b.x, z: b.z };
    const far = Math.hypot(stand.x - f.x, stand.z - f.z), near = Math.hypot(b.x - f.x, b.z - f.z) < BALL.r + f.r + 0.5;
    if (far > 0.5 && !(near && far < 1.1)) {
      if (Math.hypot(b.vx, b.vz) > 4) return false;
      const v = this.foes.path(f, stand); this.foes.step(f, v.x, v.z, 1.15, dt); this.foes.turn(f, b.x, b.z, 9, dt);
      return true;
    }
    if (b.vx || b.vz) { if (Math.hypot(b.vx, b.vz) > 2.5) return false; b.vx = b.vz = 0; }
    const lane = hotLane(b.pitch, b.goals, b, yaw);
    if (lane.len < 2) return false;
    f.yaw = yaw; ai.aim = yaw; ai.from = s.now;
    this.foes.attack(f, 1, { shape: lane.shape, x: b.x, z: b.z, yaw, delay: H.windup, dmg: 0, then: () => {
      const aim = ai.aim; ai.aim = undefined; ai.kick = s.now + H.cd[s.size - 1] * (s.level === 0 ? LEVEL.cd[0] : 1);
      if (aim !== undefined && !b.back && !(b.touched > ai.from)) this.balls!.kick(b, f, aim);
    } }, 0.7);
    return true;
  }
  private robbed(f: Foe): void {
    const s = this.s;
    s.cancel(f);
    f.ai.state = 'idle'; f.ai.kick = s.now + H.cd[s.size - 1];
    f.stun = Math.max(f.stun, s.now + H.dazed);
    this.balls!.tally.robbed++;
    s.ev({ k: 'stagger', id: f.id, dur: H.dazed });
  }
  /** không có cầu thì vật: giậm đất một vòng quanh mình */
  private grapple(f: Foe, p: Player, d: number, dt: number): void {
    const s = this.s, def = ENEMIES.wrestler;
    this.foes.turn(f, p.m.x, p.m.z, 6, dt);
    if (d > def.reach - 0.6) this.foes.go(f, p, 1, dt);
    if (s.now >= f.ai.next && d <= def.reach) { f.yaw = yawTo(f.x, f.z, p.m.x, p.m.z); this.foes.attack(f, 0, { shape: { k: 'cone', r: def.reach + 0.4, a: 2.4 }, x: f.x, z: f.z, yaw: f.yaw, delay: def.windup, dmg: def.dmg, push: 7 }, 0.9); }
  }
}
