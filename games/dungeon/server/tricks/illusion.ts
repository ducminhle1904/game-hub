// Ảo giác riêng: một người thấy thêm quái không có thật.
import { CLASSES, ENEMIES, LEVEL } from '../../shared/config.ts';
import { angDiff, yawTo } from '../../shared/shapes.ts';
import { ILLUSION } from '../../shared/tricks.ts';
import { ACT, PF } from '../../shared/types.ts';
import type { EnemyKind, FloorRoom, Slot } from '../../shared/types.ts';
import type { Player } from '../player.ts';
import type { Foe, Sim, Trick } from '../sim.ts';

const REGROW = 4, AIM = (25 * Math.PI) / 180;
const KINDS: ReadonlySet<EnemyKind> = new Set(['minion', 'shooter', 'guard', 'caster', 'skull', 'brute']);
const HITS: Slot[] = ['a', 'q', 'r'];

export class Illusion implements Trick {
  readonly id = 'illusion' as const;
  on = false;
  private p: Player | null = null; private room: FloorRoom | null = null;
  private until = 0; private grow = 0; private ids = 0; private cd: number[] = [];
  private s: Sim;
  constructor(s: Sim) { this.s = s; }

  can(r: FloorRoom): boolean { return !this.on && r.kind !== 'boss' && this.s.alive().length > 0; }
  start(r: FloorRoom): void {
    // không dùng pickVictim: đây không phải bị bắt
    const s = this.s, up = s.alive();
    if (!up.length) return;
    const p = up[Math.floor(s.rand() * up.length)];
    this.on = true; this.p = p; this.room = r; this.until = s.now + ILLUSION.dur; this.cd = HITS.map((k) => p.cd[k]);
    s.flag(p, PF.DREAM, true);
    s.dreams.set(p.id, []);
    s.ev({ k: 'trick', what: this.id, on: true, id: p.id });
    this.fill();
  }

  private fill(): void {
    const s = this.s, p = this.p!, r = this.room!, list = s.dreams.get(p.id)!;
    this.grow = s.now + REGROW;
    const kinds = [...s.foes.values()].filter((f) => !f.dead && f.room === r.id && KINDS.has(f.kind)).map((f) => f.kind);
    while (list.length < ILLUSION.count) {
      const kind = kinds.length ? kinds[Math.floor(s.rand() * kinds.length)] : 'minion';
      let x = p.m.x, z = p.m.z;
      for (let k = 0; k < 12; k++) {
        const a = s.rand() * 6.28, d = 4 + s.rand() * 3, tx = p.m.x + Math.sin(a) * d, tz = p.m.z + Math.cos(a) * d;
        if (tx > r.x0 + 0.6 && tx < r.x1 - 0.6 && tz > r.z0 + 0.6 && tz < r.z1 - 0.6 && s.world.free(tx, tz, 0.6)) { x = tx; z = tz; break; }
      }
      const d = ENEMIES[kind], yaw = yawTo(x, z, p.m.x, p.m.z), id = -++this.ids;
      list.push({
        id, kind, x, z, yaw, vx: 0, vz: 0, kx: 0, kz: 0, hp: d.hp, mhp: d.hp, r: d.r, room: r.id, act: ACT.IDLE, dead: false,
        wet: 0, oiled: 0, burn: 0, frozen: 0, mark: 0, chill: 0, stun: 0, groggy: 0, spawn: 0, wetBy: 0, oiledBy: 0, frozenBy: 0, markBy: 0, burnBy: 0,
        stagger: 0, immune: false, block: false, taunt: 0, tauntUntil: 0, hist: [], ai: { next: s.now + 1, wind: 0 },
      });
      s.evTo(p, { k: 'spawn', id, kind, x, z, yaw });
    }
  }
  private puff(f: Foe): void {
    const list = this.s.dreams.get(this.p!.id)!;
    list.splice(list.indexOf(f), 1);
    this.s.evTo(this.p!, { k: 'puff', id: f.id, x: f.x, z: f.z });
  }

  tick(dt: number): void {
    if (!this.on) return;
    const s = this.s, p = this.p!, list = s.dreams.get(p.id);
    if (!list || s.now >= this.until || p.life !== 'up' || p.realm || (s.active && s.active.id !== this.room!.id)) return this.end();
    // vừa ra chiêu: con gần nhất nằm trong tầm và đúng hướng thì tan
    HITS.forEach((k, i) => {
      if (p.cd[k] <= this.cd[i]) return;
      const def = CLASSES[p.cls].skills[k], range = def.range ?? (def.shape && 'r' in def.shape ? def.shape.r : 0);
      let best: Foe | null = null, bd = Infinity;
      for (const f of list) {
        const d = Math.hypot(f.x - p.m.x, f.z - p.m.z);
        if (d < bd && d <= range + f.r && Math.abs(angDiff(yawTo(p.m.x, p.m.z, f.x, f.z), p.m.yaw)) < AIM) { best = f; bd = d; }
      }
      if (best) this.puff(best);
    });
    this.cd = HITS.map((k) => p.cd[k]);
    const mates = s.alive().filter((q) => q !== p);
    for (const f of [...list]) {
      if (mates.some((q) => Math.hypot(q.m.x - f.x, q.m.z - f.z) <= ILLUSION.near)) { this.puff(f); continue; }
      const def = ENEMIES[f.kind], d = Math.hypot(p.m.x - f.x, p.m.z - f.z);
      f.yaw = yawTo(f.x, f.z, p.m.x, p.m.z);
      // chỉ giơ tay: không báo vùng, không gây sát thương
      if (s.now < f.ai.wind) { f.act = ACT.WINDUP; continue; }
      f.act = ACT.IDLE;
      if (d > Math.min(def.reach, 2) - 0.3) {
        f.x += Math.sin(f.yaw) * def.speed * dt; f.z += Math.cos(f.yaw) * def.speed * dt; f.act = ACT.MOVE;
        s.world.push(f, Math.min(f.r, 0.9));
      } else if (s.now >= f.ai.next) {
        // cùng nhịp với quái thật ở mức này, kẻo nhìn là biết giả
        const wind = def.windup * LEVEL.windup[s.level];
        f.ai.wind = s.now + wind; f.ai.next = f.ai.wind + def.cd * LEVEL.cd[s.level];
        s.evTo(p, { k: 'eatk', id: f.id, n: 0, dur: wind });
      }
    }
    if (s.now >= this.grow) this.fill();
  }

  private end(): void {
    if (!this.on) return;
    const s = this.s, p = this.p!;
    for (const f of [...(s.dreams.get(p.id) ?? [])]) this.puff(f);
    this.on = false;
    s.dreams.delete(p.id);
    s.flag(p, PF.DREAM, false);
    s.ev({ k: 'trick', what: this.id, on: false, id: p.id });
  }
  cleared(): void { this.end(); }
  wiped(): void { this.end(); }
  left(p: Player): void { if (p === this.p) this.end(); }
}
