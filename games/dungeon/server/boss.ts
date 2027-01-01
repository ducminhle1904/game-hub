// Vua Xương: ba đoạn. Mọi đòn né được bằng đi hoặc lướt.
import { BOSS, DT, ENEMIES, LEVEL, MAX_FOES, USE_RANGE } from '../shared/config.ts';
import { yawTo } from '../shared/shapes.ts';
import { ACT, BTN } from '../shared/types.ts';
import type { FloorRoom, ObjDef } from '../shared/types.ts';
import { helpless, visible } from './foes.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim } from './sim.ts';
import type { Crypt } from './tricks/crypt.ts';

const LIGHT_HOLD = 1.2, INTRO = 2, CRYPT_AFTER = 4;
type Move = 'sweep' | 'chop' | 'stack' | 'summon' | 'spread' | 'ring' | 'rain' | 'skulls';
const CYCLE: Record<number, Move[]> = {
  1: ['sweep', 'chop', 'stack', 'sweep', 'summon', 'chop'],
  2: ['chop', 'skulls', 'sweep', 'chop', 'stack', 'sweep'],
  3: ['sweep', 'spread', 'ring', 'chop', 'rain', 'stack', 'spread'],
};

export class Boss implements Part {
  king: Foe | null = null;
  private room: FloorRoom | null = null;
  /** 1..3, 0 = đang rã xương */ private phase = 1;
  private i = 0;
  private piles: { x: number; z: number; f: Foe }[] = [];
  private splitAt = 0; private brokeAt = 0;
  private braziers: number[] = [];
  private hold = new Map<number, number>();
  private openUntil = 0; private nextSkull = 0; private cryptAt = 0;
  private s: Sim; private foes: Foes;
  /** hầm nến: đoạn khiên bóng tối gọi */ protected crypt: Crypt | null;
  constructor(s: Sim, foes: Foes, crypt: Crypt | null = null) {
    this.s = s; this.foes = foes; this.crypt = crypt;
    if (crypt) crypt.onBroken = (sec) => this.shatter(sec);
  }

  start(r: FloorRoom): void {
    const s = this.s, at = r.spots?.[0] ?? { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    this.room = r; this.phase = 1; this.i = 0; this.piles = []; this.openUntil = 0; this.cryptAt = 0; this.hold.clear();
    this.braziers = s.floor.objs.filter((o) => o.kind === 'brazier' && o.room === r.id).map((o) => o.id);
    this.light(true);
    const k = this.foes.spawn('king', at.x, at.z, r.id);
    k.spawn = s.now + INTRO; k.ai.next = s.now + INTRO + 0.5;
    this.king = k;
    s.ev({ k: 'boss', id: k.id, what: 'intro', n: 1 });
  }
  private light(on: boolean): void {
    for (const id of this.braziers) { const o = this.s.obj(id); if (o.st !== (on ? 1 : 0)) this.s.setObj(o, on ? 1 : 0); }
    this.hold.clear();
  }
  private connected(): number { return Math.max(1, this.s.all().filter((p) => !p.awaySince).length); }

  tick(dt: number): void {
    const s = this.s, r = this.room, k = this.king;
    if (!r || !k || s.active !== r) return;
    if (k.dead) {
      s.ev({ k: 'boss', id: k.id, what: 'dead', n: this.phase });
      this.crypt?.cancel();
      this.foes.clearRoom(r.id); this.light(true);
      this.king = null; this.room = null;
      s.clear(r, 'clear');
      return;
    }
    if (this.phase === 0) return this.split(k, r);
    if (this.phase === 1 && k.hp <= k.mhp * BOSS.phases[0]) return this.breakUp(k, r);
    if (this.phase === 2) {
      if (k.hp <= k.mhp * BOSS.phases[1]) {
        this.phase = 3; this.i = 0; k.immune = false; this.light(true);
        this.crypt?.cancel();
        s.ev({ k: 'boss', id: k.id, what: 'phase', n: 3 });
      } else this.dark(k, r, dt);
    }
    this.act(k, r, dt);
  }

  // ── Đoạn chuyển: rã xương ──
  private breakUp(k: Foe, r: FloorRoom): void {
    const s = this.s, n = Math.min(4, s.size + 1), cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const dx = (r.x1 - r.x0) / 2 - 5, dz = (r.z1 - r.z0) / 2 - 5;
    const spots = [[-1, -1], [1, 1], [1, -1], [-1, 1]].slice(0, n).map(([x, z]) => ({ x: cx + x * dx, z: cz + z * dz }));
    s.cancel(k);
    this.phase = 0; this.splitAt = s.now; this.brokeAt = 0;
    k.hp = k.mhp * BOSS.phases[0]; k.immune = true; k.act = ACT.IDLE; k.ai.state = 'idle';
    s.ev({ k: 'boss', id: k.id, what: 'split', n });
    this.piles = spots.map((a) => ({ ...a, f: this.pile(a.x, a.z, r) }));
  }
  private pile(x: number, z: number, r: FloorRoom): Foe {
    const f = this.foes.spawn('pile', x, z, r.id);
    f.spawn = 0;
    return f;
  }
  private split(k: Foe, r: FloorRoom): void {
    const s = this.s, dead = this.piles.filter((p) => p.f.dead).length;
    if (dead && !this.brokeAt) this.brokeAt = s.now;
    const late = s.now - this.splitAt >= BOSS.split.limit;
    if (dead < this.piles.length && !late) {
      if (this.brokeAt && s.now - this.brokeAt >= (this.connected() === 1 ? BOSS.split.windowSolo : BOSS.split.window)) {
        for (const p of this.piles) if (p.f.dead) p.f = this.pile(p.x, p.z, r); else p.f.hp = p.f.mhp;
        this.brokeAt = 0;
      }
      return;
    }
    for (const p of this.piles) if (!p.f.dead) s.foes.delete(p.f.id);
    if (late && dead < this.piles.length) k.hp = Math.min(k.mhp, k.hp + k.mhp * BOSS.split.heal);
    this.piles = []; this.phase = 2; this.i = 0; this.openUntil = 0;
    k.immune = true; k.ai.next = s.now + 1.5; this.nextSkull = s.now + 3; this.cryptAt = s.now + CRYPT_AFTER;
    this.light(false);
    s.ev({ k: 'boss', id: k.id, what: 'join', n: 2 });
    s.ev({ k: 'boss', id: k.id, what: 'phase', n: 2 });
  }

  // ── Đoạn 2: khiên bóng tối ──
  private dark(k: Foe, r: FloorRoom, dt: number): void {
    const s = this.s;
    if (this.cryptAt && s.now >= this.cryptAt) { this.cryptAt = 0; if (this.crypt?.can(r)) this.crypt.start(r); }
    if (this.openUntil) {
      if (s.now < this.openUntil) return;
      this.openUntil = 0; k.immune = true; this.light(false);
      return;
    }
    let lit = 0;
    for (const id of this.braziers) {
      const o = s.obj(id);
      if (o.st === 0) {
        const held = s.alive().some((p) => !!p.last && !!(p.last.b & BTN.USE) && Math.hypot(p.m.x - o.x, p.m.z - o.z) <= USE_RANGE);
        const t = held ? (this.hold.get(id) ?? 0) + dt : 0;
        this.hold.set(id, t);
        if (t >= LIGHT_HOLD) s.setObj(o, 1);
      }
      if (o.st === 1) lit++;
    }
    const size = Math.min(s.size, this.connected());
    if (lit >= BOSS.dark.need[size - 1]) { this.openUntil = s.now + BOSS.dark.open; k.immune = false; }
    if (s.now >= this.nextSkull) { this.nextSkull = s.now + 9; this.summon(r, 'skull', 2); }
  }
  /** nến tim tắt hết: khiên vỡ hẳn trong `sec` giây */
  private shatter(sec: number): void {
    const k = this.king;
    if (!k || this.phase !== 2) return;
    this.openUntil = Math.max(this.openUntil, this.s.now + sec); k.immune = false; this.light(true);
  }
  struck(o: ObjDef): void {
    if (this.phase === 2 && !this.openUntil && this.braziers.includes(o.id) && o.st === 0) this.s.setObj(o, 1);
  }

  private summon(r: FloorRoom, kind: 'minion' | 'skull', base: number): void {
    const s = this.s, n = Math.round(base * LEVEL.count[s.level][s.size - 1]);
    for (let i = 0; i < n && s.foes.size < MAX_FOES; i++) {
      const a = r.spots![1 + Math.floor(s.rand() * (r.spots!.length - 1))] ?? r.spots![0];
      this.foes.spawn(kind, a.x, a.z, r.id);
    }
  }

  // ── Ra đòn ──
  private act(k: Foe, r: FloorRoom, dt: number): void {
    const s = this.s, ai = k.ai;
    if (k.spawn > s.now || helpless(k, s.now)) {
      if (ai.state !== 'idle') { s.cancel(k); ai.state = 'idle'; }
      k.act = ACT.IDLE;
      return;
    }
    const up = s.alive();
    let p: Player | null = null, bd = Infinity;
    for (const q of visible(up, s.now)) {
      const d = q.id === k.taunt && k.tauntUntil > s.now ? -1 : Math.hypot(q.m.x - k.x, q.m.z - k.z);
      if (d < bd) { bd = d; p = q; }
    }
    if (this.foes.busy(k)) return;
    k.act = ACT.IDLE;
    if (!p) return;
    const d = Math.hypot(p.m.x - k.x, p.m.z - k.z), fast = this.phase === 3 ? 1.3 : 1, def = ENEMIES.king;
    this.foes.turn(k, p.m.x, p.m.z, 3, dt);
    if (d > def.reach - 0.5) this.foes.go(k, p, fast, DT);
    if (s.now < ai.next) return;
    // nhóm từ ba người: chen thêm một đợt mưa xương hay vòng tản
    const cycle = s.size >= 3 ? [...CYCLE[this.phase], this.phase === 3 ? 'spread' as const : 'rain' as const] : CYCLE[this.phase];
    const move = cycle[this.i % cycle.length];
    const yaw = yawTo(k.x, k.z, p.m.x, p.m.z);
    // đòn cận chiến chỉ ra khi đã tới gần
    if (move === 'sweep' && d > 7) return;
    this.i++;
    k.yaw = yaw;
    const quick = this.phase === 3 ? 0.85 : 1, slow = LEVEL.windup[s.level], pause = () => { ai.next = s.now + (def.cd * ai.haste) / fast; };
    switch (move) {
      case 'sweep': this.foes.attack(k, 0, { shape: { k: 'cone', r: 6.5, a: 2.6 }, x: k.x, z: k.z, yaw, delay: 1.1 * quick, dmg: def.dmg, push: 9 }, 0.7); break;
      case 'chop': this.foes.attack(k, 1, { shape: { k: 'line', l: 12, w: 2.6 }, x: k.x, z: k.z, yaw, delay: 1.2 * quick, dmg: def.dmg * 1.15, stun: 0.5 }, 0.9); break;
      case 'stack': {
        const t = up[Math.floor(s.rand() * up.length)];
        // một mình thì không có ai chia: thành vòng né được
        const solo = this.connected() === 1;
        this.foes.attack(k, 2, { kind: solo ? 'danger' : 'stack', shape: { k: 'circle', r: 3 }, x: t.m.x, z: t.m.z, follow: solo ? undefined : t, delay: 2, dmg: solo ? def.dmg : BOSS.stackDmg }, 0.5);
        break;
      }
      case 'summon': this.summon(r, 'minion', 2); s.ev({ k: 'eatk', id: k.id, n: 3, dur: 0.8 }); k.act = ACT.CAST; pause(); break;
      case 'skulls': this.summon(r, 'skull', 2); s.ev({ k: 'eatk', id: k.id, n: 3, dur: 0.8 }); k.act = ACT.CAST; pause(); break;
      case 'spread':
        s.ev({ k: 'eatk', id: k.id, n: 4, dur: 1.6 * slow });
        for (const q of up) s.tele({ kind: 'spread', shape: { k: 'circle', r: 2.2 }, x: q.m.x, z: q.m.z, delay: 1.6 * slow, dmg: BOSS.spreadDmg });
        pause();
        break;
      case 'ring': {
        const x = k.x, z = k.z;
        // vành ngoài trước, rồi tới lòng trong
        this.foes.attack(k, 5, {
          shape: { k: 'ring', r0: 4.5, r1: 11 }, x, z, delay: 1.5, dmg: def.dmg,
          then: () => { this.foes.attack(k, 5, { shape: { k: 'circle', r: 4.5 }, x, z, delay: 1.3, dmg: def.dmg }, 0.6); },
        }, 1.4);
        break;
      }
      case 'rain':
        s.ev({ k: 'eatk', id: k.id, n: 6, dur: 1.3 * slow });
        for (let n = 0; n < 6 + up.length * 2; n++) {
          const q = n < up.length ? up[n].m : null;
          s.tele({ kind: 'danger', shape: { k: 'circle', r: 1.8 }, x: q?.x ?? r.x0 + 3 + s.rand() * (r.x1 - r.x0 - 6), z: q?.z ?? r.z0 + 3 + s.rand() * (r.z1 - r.z0 - 6), delay: (1.3 + (n % 3) * 0.25) * slow, dmg: def.dmg * 0.7 });
        }
        pause();
        break;
    }
  }

  reset(r: FloorRoom): void {
    if (this.room !== r) return;
    this.light(true);
    this.king = null; this.room = null; this.piles = [];
  }
}
