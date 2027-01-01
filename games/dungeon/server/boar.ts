// Lợn Lòi: cào đất rồi húc thẳng một mạch. Húc trúng cây thì cây đổ theo hướng húc, còn nó choáng.
import { BOAR, ENEMIES } from '../shared/config.ts';
import { turnOf } from '../shared/fell.ts';
import { yawTo } from '../shared/shapes.ts';
import { ACT } from '../shared/types.ts';
import type { ObjDef } from '../shared/types.ts';
import type { Fell } from './fell.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Sim } from './sim.ts';

export class Boar {
  private s: Sim; private foes: Foes; private fell: Fell;
  constructor(s: Sim, foes: Foes, fell: Fell) { this.s = s; this.foes = foes; this.fell = fell; foes.brains.set('boar', (f, p, dt) => this.think(f, p, dt)); }

  private think(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, foes = this.foes;
    if (foes.busy(f)) return;
    f.act = ACT.IDLE;
    if (!p) return;
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z), ready = s.now >= f.ai.next, see = s.world.los(f, p.m);
    foes.turn(f, p.m.x, p.m.z, 6, dt);
    if (ready && see && d <= BOAR.len - 1) {
      const yaw = yawTo(f.x, f.z, p.m.x, p.m.z), { len, tree } = this.lane(f, yaw);
      // quãng trống không tới được người thì đi vòng, đừng húc vào gốc bụi
      if (len >= Math.min(d - 0.6, 3) || tree) return this.charge(f, yaw, len, tree);
    }
    if (d > 6 || !see) foes.go(f, p, 1, dt);
    else if (d < BOAR.near) foes.retreat(f, p.m, dt);
    else if (ready) foes.go(f, p, 0.7, dt);
  }
  /** Quãng thân lọt qua được theo hướng này, và cây chặn ở cuối quãng. */
  private lane(f: Foe, yaw: number): { len: number; tree: ObjDef | null } {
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
  private charge(f: Foe, yaw: number, len: number, tree: ObjDef | null): void {
    const s = this.s, x = f.x + Math.sin(yaw) * len, z = f.z + Math.cos(yaw) * len;
    f.yaw = yaw; f.kx = f.kz = 0;
    const { tid, delay } = this.foes.attack(f, 0, {
      shape: { k: 'line', l: len + f.r, w: BOAR.w }, x: f.x, z: f.z, yaw, delay: ENEMIES.boar.windup + BOAR.fly, dmg: ENEMIES.boar.dmg, push: BOAR.push,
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
