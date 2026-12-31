// Cụ Rùa Đội Bia: mai chắn phía trước. Nước ngập thì húc (cột và cửa cống làm cụ kẹt), nước cạn thì chậm và dậm chân.
import { ENEMIES, MAX_FOES, TIDE } from '../shared/config.ts';
import { leapAt } from '../shared/leap.ts';
import { yawTo } from '../shared/shapes.ts';
import { ACT } from '../shared/types.ts';
import type { FloorRoom, V2 } from '../shared/types.ts';
import { helpless } from './foes.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { BossPart, Foe, Sim } from './sim.ts';
import type { Tide } from './tide.ts';

const INTRO = 2, T = TIDE.turtle;

export class Turtle implements BossPart {
  king: Foe | null = null;
  private room: FloorRoom | null = null;
  private phase = 1; private n = 0;
  private s: Sim; private foes: Foes; private tide: Tide;
  constructor(s: Sim, foes: Foes, tide: Tide) { this.s = s; this.foes = foes; this.tide = tide; }

  start(r: FloorRoom): void {
    const s = this.s, at = r.spots?.[0] ?? { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    this.room = r; this.phase = 1; this.n = 0;
    const k = this.foes.spawn('turtle', at.x, at.z, r.id);
    k.spawn = s.now + INTRO; k.ai.next = s.now + INTRO + 0.8; k.shell = T.shell;
    this.king = k;
    s.ev({ k: 'boss', id: k.id, what: 'intro', n: 1 });
  }
  private get pillars(): V2[] {
    const r = this.room!;
    return this.s.floor.solids.filter((b) => b.hx === 0.75 && b.hz === 0.75 && b.x > r.x0 && b.x < r.x1 && b.z > r.z0 && b.z < r.z1);
  }

  tick(dt: number): void {
    const s = this.s, r = this.room, k = this.king;
    if (!r || !k || s.active !== r) return;
    if (k.dead) {
      s.ev({ k: 'boss', id: k.id, what: 'dead', n: this.phase });
      this.foes.clearRoom(r.id);
      this.king = null; this.room = null;
      s.clear(r, 'clear');
      return;
    }
    if (this.phase === 1 && k.hp <= k.mhp * T.phase) this.second(k, r);
    this.act(k, r, dt);
    if (k.leap && s.now < k.leap.t1) { const at = leapAt(k.leap, s.now); k.x = at.x; k.z = at.z; }
    const at = this.keep(r, k.x, k.z);
    k.x = at.x; k.z = at.z;
  }
  private keep(r: FloorRoom, x: number, z: number): V2 {
    const m = T.margin;
    return { x: Math.min(r.x1 - m, Math.max(r.x0 + m, x)), z: Math.min(r.z1 - m, Math.max(r.z0 + m, z)) };
  }
  private second(k: Foe, r: FloorRoom): void {
    const s = this.s;
    this.phase = 2; this.n = 0;
    this.tide.sink(r.id, T.longer);
    s.ev({ k: 'boss', id: k.id, what: 'phase', n: 2 });
    for (let i = 0; i < T.eels && s.foes.size < MAX_FOES; i++) { const a = this.tide.spot(r); this.foes.spawn('eel', a.x, a.z, r.id); }
  }
  private act(k: Foe, r: FloorRoom, dt: number): void {
    const s = this.s, ai = k.ai;
    k.vx = k.vz = 0;
    if (k.spawn > s.now || helpless(k, s.now)) {
      if (ai.state !== 'idle') { s.cancel(k); ai.state = 'idle'; }
      k.act = ACT.IDLE;
      return;
    }
    let p: Player | null = null, bd = Infinity;
    for (const q of s.alive()) {
      const d = q.id === k.taunt && k.tauntUntil > s.now ? -1 : Math.hypot(q.m.x - k.x, q.m.z - k.z);
      if (d < bd) { bd = d; p = q; }
    }
    if (this.foes.busy(k)) return;
    k.act = ACT.IDLE;
    if (!p) return;
    const d = Math.hypot(p.m.x - k.x, p.m.z - k.z), wet = this.tide.flooded(r.id), ready = s.now >= ai.next;
    this.foes.turn(k, p.m.x, p.m.z, wet ? 4 : T.dryTurn, dt);
    if (ready && this.phase === 2 && this.n >= 2) return this.wave(k, r);
    if (wet) {
      if (ready && d > 2) return this.charge(k, p);
      if (d > 3) this.foes.go(k, p, 1, dt);
    } else {
      if (ready && d <= T.stomp.r - 0.4) return this.stomp(k);
      if (d > T.stomp.r - 1) this.foes.go(k, p, T.dryPace, dt);
    }
  }
  private charge(k: Foe, p: Player): void {
    const s = this.s, r = this.room!, c = T.charge, yaw = yawTo(k.x, k.z, p.m.x, p.m.z), dx = Math.sin(yaw), dz = Math.cos(yaw);
    // quãng húc dừng ở vật cản, hoặc ở mép cách tường `margin`
    let len = s.world.ray(k.x, k.z, dx, dz, c.len, 1.1);
    for (const [at, d, lo, hi] of [[k.x, dx, r.x0, r.x1], [k.z, dz, r.z0, r.z1]]) if (Math.abs(d) > 1e-6) len = Math.min(len, Math.max(0, ((d > 0 ? hi - T.margin : lo + T.margin) - at) / d));
    const x = k.x + dx * len, z = k.z + dz * len;
    k.yaw = yaw; this.n++;
    // đâm vào cột hay cửa cống (giữa hai tường bên) mới kẹt, tường thường thì không
    const nose = { x: x + dx * 1.6, z: z + dz * 1.6 }, cz = (r.z0 + r.z1) / 2;
    const crash = len < c.len - 0.01 && [...this.pillars, { x: r.x0, z: cz }, { x: r.x1, z: cz }].some((a) => Math.hypot(a.x - nose.x, a.z - nose.z) < 2.2);
    const { tid, delay } = this.foes.attack(k, 0, {
      shape: { k: 'line', l: len + k.r, w: c.w }, x: k.x, z: k.z, yaw, delay: ENEMIES.turtle.windup, dmg: c.dmg, push: 10,
      then: () => {
        k.x = x; k.z = z;
        if (!crash) return;
        k.stun = s.now + T.stun;
        s.ev({ k: 'stagger', id: k.id, dur: T.stun });
      },
    }, 0.8);
    k.leap = { fx: k.x, fz: k.z, x, z, t0: s.now + delay - c.fly, t1: s.now + delay, up: 0 };
    s.ev({ k: 'leap', id: k.id, tid, ...k.leap });
  }
  private stomp(k: Foe): void {
    this.n++;
    this.foes.attack(k, 1, { shape: { k: 'circle', r: T.stomp.r }, x: k.x, z: k.z, delay: T.stomp.windup, dmg: T.stomp.dmg, push: 8 }, 1);
  }
  /** Sóng quét dọc phòng từ phía cụ: an toàn trên bốn bệ góc hoặc sau cột. */
  private wave(k: Foe, r: FloorRoom): void {
    const s = this.s, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, hz = (r.z1 - r.z0) / 2, dir = Math.sign(cz - k.z) || 1, yaw = dir > 0 ? 0 : Math.PI, pillars = this.pillars;
    this.n = 0;
    const safe = (x: number, z: number) => (Math.abs(x - cx) > 7 && Math.abs(z - cz) > 5) || pillars.some((a) => (z - a.z) * dir > 0 && (z - a.z) * dir < 3.2 && Math.abs(x - a.x) < 1.2);
    const { delay } = this.foes.attack(k, 2, {
      shape: { k: 'line', l: hz * 2, w: 14 }, x: cx, z: cz - dir * hz, yaw, delay: T.wave.windup, dmg: 0,
      then: () => { for (const p of s.alive()) if (!safe(p.m.x, p.m.z)) s.hurtPlayer(p, T.wave.dmg, { from: { x: p.m.x, z: p.m.z - dir * 3 }, push: 9 }); },
    }, 1);
    for (const side of [-1, 1]) s.tele({ kind: 'danger', shape: { k: 'line', l: 10, w: 6.4 }, x: cx + side * 10.2, z: cz - dir * 5, yaw, delay, dmg: 0, foe: k });
    // chỗ nấp sau hai cột giữa: vòng xanh
    for (const a of pillars) if (Math.abs(a.z - cz) < 1) s.tele({ kind: 'ally', shape: { k: 'circle', r: 1.1 }, x: a.x, z: a.z + dir * 1.9, delay, dmg: 0, foe: k });
  }

  reset(r: FloorRoom): void {
    if (this.room !== r) return;
    this.king = null; this.room = null;
  }
}
