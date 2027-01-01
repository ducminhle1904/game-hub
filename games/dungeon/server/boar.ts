// Lợn Lòi: cào đất rồi húc thẳng một mạch. Húc trúng cây thì cây đổ theo hướng húc, còn nó choáng.
import { BOAR, ENEMIES, LEVEL } from '../shared/config.ts';
import { turnOf } from '../shared/fell.ts';
import { yawTo } from '../shared/shapes.ts';
import { ACT } from '../shared/types.ts';
import type { ObjDef } from '../shared/types.ts';
import type { Bamboo } from './bamboo.ts';
import type { Fell } from './fell.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Sim } from './sim.ts';

export class Boar {
  private s: Sim; private foes: Foes; private fell: Fell; private bamboo?: Bamboo;
  constructor(s: Sim, foes: Foes, fell: Fell, bamboo?: Bamboo) { this.s = s; this.foes = foes; this.fell = fell; this.bamboo = bamboo; foes.brains.set('boar', (f, p, dt) => this.think(f, p, dt)); }

  private think(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, foes = this.foes;
    if (foes.busy(f)) { this.recheck(f); return; }
    f.act = ACT.IDLE;
    if (!p) return;
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z), ready = s.now >= f.ai.next, see = s.world.los(f, p.m);
    foes.turn(f, p.m.x, p.m.z, 6, dt);
    if (ready && see && d <= BOAR.len - 1 && !((f.snare ?? 0) > s.now)) {
      const yaw = yawTo(f.x, f.z, p.m.x, p.m.z), delay = (ENEMIES.boar.windup + BOAR.fly) * LEVEL.windup[s.level], { len, tree } = this.lane(f, yaw, s.now + delay);
      // quãng trống không tới được người thì đi vòng, đừng húc vào gốc bụi
      if (len >= Math.min(d - 0.6, 3) || tree) return this.charge(f, yaw, len, tree, ENEMIES.boar.windup + BOAR.fly);
    }
    if (d > 6 || !see) foes.go(f, p, 1, dt);
    else if (d < BOAR.near) foes.retreat(f, p.m, dt);
    else if (ready) foes.go(f, p, 0.7, dt);
  }
  /**
   * Gõ tre lúc nó đang cào đất: vách sẽ mọc ngang đường thì báo lại với quãng ngắn hơn. Chỉ xét trước khi rời chỗ là đủ,
   * vì tre báo trước 0,8 giây còn cú lao chỉ 0,4 giây; đổi giữa lúc lao thì hình bị kéo ngược.
   */
  private recheck(f: Foe): void {
    const s = this.s, l = f.leap;
    if (!l || s.now >= l.t0 || !this.bamboo?.rising(f.room, l.t1).length) return;
    const { len, tree } = this.lane(f, f.yaw, l.t1);
    if (len > Math.hypot(l.x - l.fx, l.z - l.fz) - 0.2) return;
    const { until, rec } = f.ai;
    f.leap = undefined; // chưa rời chỗ: đừng để `cancel` tìm chỗ đáp cho nó
    s.cancel(f);
    this.charge(f, f.yaw, len, tree, (l.t1 - s.now) / LEVEL.windup[s.level]);
    Object.assign(f.ai, { until, rec });
  }
  /** Quãng thân lọt qua được theo hướng này tới giờ `t` (kể cả vách tre sắp mọc), và cây chặn ở cuối quãng. */
  private lane(f: Foe, yaw: number, t: number): { len: number; tree: ObjDef | null } {
    const soon = this.bamboo?.rising(f.room, t) ?? [];
    return soon.length ? this.s.world.suppose(soon, -1, () => this.clear(f, yaw)) : this.clear(f, yaw);
  }
  private clear(f: Foe, yaw: number): { len: number; tree: ObjDef | null } {
    const s = this.s, r = s.room(f.room), dx = Math.sin(yaw), dz = Math.cos(yaw), pad = 0.6;
    let len = 0;
    while (len < BOAR.len) {
      const x = f.x + dx * (len + 0.25), z = f.z + dz * (len + 0.25);
      if (x < r.x0 + pad || x > r.x1 - pad || z < r.z0 + pad || z > r.z1 - pad || !s.world.free(x, z, pad)) break;
      len += 0.25;
    }
    const nose = { x: f.x + dx * (len + 0.9), z: f.z + dz * (len + 0.9) };
    const tree = len < BOAR.len ? s.floor.objs.find((o) => o.kind === 'tree' && s.obj(o.id).st === 0 && Math.hypot(o.x - nose.x, o.z - nose.z) < 0.9) : undefined;
    return { len, tree: tree ? s.obj(tree.id) : null };
  }
  /** sec: giây từ giờ tới lúc húc trúng, ở mức Vừa */
  private charge(f: Foe, yaw: number, len: number, tree: ObjDef | null, sec: number): void {
    const s = this.s, x = f.x + Math.sin(yaw) * len, z = f.z + Math.cos(yaw) * len;
    f.yaw = yaw; f.kx = f.kz = 0;
    const { tid, delay } = this.foes.attack(f, 0, {
      shape: { k: 'line', l: len + f.r, w: BOAR.w }, x: f.x, z: f.z, yaw, delay: sec, dmg: ENEMIES.boar.dmg, push: BOAR.push,
      then: () => {
        f.x = x; f.z = z;
        if (!tree || tree.st !== 0) return;
        this.fell.ram(tree, turnOf((yaw / (Math.PI * 2)) * 24));
        f.stun = s.now + BOAR.stun;
        s.ev({ k: 'stagger', id: f.id, dur: BOAR.stun });
      },
    }, 0.9);
    f.leap = { fx: f.x, fz: f.z, x, z, t0: s.now + delay - BOAR.fly, t1: s.now + delay, up: 0 };
    s.ev({ k: 'leap', id: f.id, tid, ...f.leap });
  }
}
