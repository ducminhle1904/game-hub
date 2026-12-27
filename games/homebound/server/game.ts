// Vòng chơi: input, bắn, máu và oxy, gục và cứu, lõi, snapshot.
import { clamp, rng } from '@hub/core/math.ts';
import { BODY, DOWN, DT, FOE, GUN, SNAP_EVERY, TICK, VITALS } from '../shared/config.ts';
import { buildMap, CAMP_R } from '../shared/map.ts';
import { BTN, F } from '../shared/types.ts';
import type { GameEvent, Input, ServerMsg, SnapFoe, SnapPlayer, V3 } from '../shared/types.ts';
import { newMove, step, World } from '../shared/world.ts';
import type { StepOpts } from '../shared/world.ts';
import { Core } from './core.ts';
import { Foes } from './foes.ts';
import type { Foe, FoeHost } from './foes.ts';
import type { Player } from './player.ts';

/** input chờ tối đa; hạn mức tích được tối đa, đủ nuốt một gói 6 tick tới trễ */
const MAX_QUEUE = 24, MAX_CREDIT = 12, EMPTY_AFTER = Math.round(0.25 * TICK);
/** lùi quái tối đa chừng này giây khi bù trễ */
const MAX_REWIND = 0.35;
/** tuột vì căng thì loạng choạng */
const STUMBLE = 0.4;
const fine = (v: unknown) => JSON.stringify(v, (_k, x: unknown) => (typeof x === 'number' ? Math.round(x * 1e5) / 1e5 : x));

export interface Host { readonly players: Map<number, Player>; readonly clock: { now: number }; readonly born: number }

export class Game implements FoeHost {
  seed!: number;
  world!: World;
  core!: Core;
  foes!: Foes;
  private random!: () => number;
  private events: GameEvent[] = [];
  private ticks = 0;
  readonly host: Host;

  constructor(host: Host, seed: number) { this.host = host; this.build(seed); }
  build(seed: number): void {
    this.seed = seed >>> 0;
    this.random = rng((this.seed ^ 0x5eed) | 0);
    this.world = new World(buildMap(this.seed));
    this.core = new Core(this.world);
    this.foes = new Foes(this);
    this.events = [];
  }

  get now(): number { return this.host.clock.now; }
  rand(): number { return this.random(); }
  players(): Player[] { return [...this.host.players.values()]; }
  carrying(p: Player): boolean { return this.core.holds(p.id); }
  ev(e: GameEvent): void { this.events.push(e); }

  /** Đứng vào một chỗ xuất phát còn trống. */
  spawn(p: Player): void {
    const spots = this.world.map.spawns;
    const at = spots.find((s) => this.players().every((q) => q === p || Math.hypot(q.m.x - s.x, q.m.z - s.z) > 1)) ?? spots[0];
    this.teleport(p, at.x, at.z);
  }
  teleport(p: Player, x: number, z: number): void {
    p.m = newMove({ x, z });
    p.m.y = this.world.map.height(x, z);
  }
  send(p: Player): void { p.out?.(JSON.stringify({ t: 'map', seed: this.seed, born: this.host.born } satisfies ServerMsg)); }

  again(): void {
    if (!this.core.docked) return;
    this.core.reset(); this.foes.reset();
    for (const p of this.players()) p.refill();
    this.ev({ e: 'reset' });
  }

  // ── Input ──
  input(p: Player, list: Input[]): void {
    // client đánh số lại từ đầu
    if (list.length && list[0].q < p.lastQ - 600) p.lastQ = list[0].q - 1;
    for (const i of list) if (i.q > p.lastQ) { p.lastQ = i.q; p.queue.push(i); }
    if (p.queue.length > MAX_QUEUE) p.queue.splice(0, p.queue.length - MAX_QUEUE);
  }
  stepOpts(p: Player): StepOpts {
    const c = this.core, core = c.docked || (!c.a && !c.b) ? { x: c.x, z: c.z } : null;
    if (p.down) return { mode: 'down', px: 0, pz: 0, core };
    if (!c.holds(p.id)) return { mode: 'free', px: 0, pz: 0, core };
    const mate = this.host.players.get(c.a === p.id ? c.b : c.a);
    return mate ? { mode: 'duo', px: mate.m.x, pz: mate.m.z } : { mode: 'drag', px: 0, pz: 0 };
  }
  private run(p: Player, i: Input): void {
    const pressed = i.b & ~p.held;
    p.held = i.b;
    step(this.world, p.m, i, this.stepOpts(p));
    p.cool = Math.max(0, p.cool - DT);
    if (p.down) return;
    if (pressed & BTN.USE) this.use(p);
    if (i.b & BTN.FIRE && !this.core.holds(p.id) && p.m.stun <= 0 && p.cool < 1e-6 && p.en >= GUN.cost) this.shoot(p, i);
  }
  private downedNear(p: Player): Player | undefined {
    return this.players().find((q) => q !== p && q.down && Math.hypot(q.m.x - p.m.x, q.m.z - p.m.z) <= DOWN.range);
  }
  /** đang cầm thì thả, có bạn gục thì để dành cho việc cứu, còn lại là cầm lõi */
  private use(p: Player): void {
    if (this.core.release(p.id)) this.ev({ e: 'drop', why: 'let' });
    else if (!this.downedNear(p) && this.core.grab(p)) this.ev({ e: 'grab', id: p.id, duo: !!this.core.b });
  }
  private shoot(p: Player, i: Input): void {
    p.cool = GUN.every; p.en -= GUN.cost; p.firedAt = this.now;
    const yaw = i.yaw + (this.rand() - 0.5) * 2 * GUN.spread, pit = i.pit + (this.rand() - 0.5) * 2 * GUN.spread;
    const from = { x: p.m.x, y: p.m.y + BODY.muzzle, z: p.m.z }, d = { x: Math.sin(yaw) * Math.cos(pit), y: Math.sin(pit), z: Math.cos(yaw) * Math.cos(pit) };
    let t = this.world.rayGround(from, d, GUN.range), hit: 'foe' | 'ground' | 'none' = t < GUN.range ? 'ground' : 'none', foe: Foe | null = null;
    const at = clamp(i.v, this.now - MAX_REWIND, this.now);
    for (const f of this.foes.list) {
      if (f.st === 5) continue;
      const k = rayFoe(from, d, this.foes.past(f, at));
      if (k < t) { t = k; hit = 'foe'; foe = f; }
    }
    this.ev({ e: 'shot', id: p.id, from, to: { x: from.x + d.x * t, y: from.y + d.y * t, z: from.z + d.z * t }, hit });
    if (!foe) return;
    this.ev({ e: 'foeHit', id: foe.id, dmg: GUN.dmg });
    if (this.foes.hit(foe, GUN.dmg, p.id)) this.ev({ e: 'foeDie', id: foe.id });
  }
  private movePlayers(): void {
    for (const p of this.host.players.values()) {
      p.helping = false;
      if (p.awaySince) {
        p.queue.length = 0; p.last = null; p.held = 0; p.m.vx = p.m.vz = 0;
        if (this.core.release(p.id)) this.ev({ e: 'drop', why: 'let' });
        continue;
      }
      p.credit = Math.min(MAX_CREDIT, p.credit + 1);
      if (p.queue.length) {
        p.idle = 0;
        for (let n = 0; n < 3 && p.queue.length && p.credit >= 1; n++) {
          const i = p.queue.shift()!;
          p.credit--; p.ack = i.q; p.last = i;
          this.run(p, i);
          // 1 bước mỗi tick, giữ vài khung đệm chống giật; dồn nhiều thì bù nhanh
          if (p.queue.length <= (n ? 9 : 3)) break;
        }
      } else if (p.last && ++p.idle > EMPTY_AFTER) {
        // im quá lâu: đứng lại, vẫn rơi và trượt cho đúng
        p.credit = Math.max(0, p.credit - 1);
        this.run(p, { ...p.last, b: 0, mx: 0, mz: 0 });
      }
    }
  }

  // ── Máu, oxy, gục ──
  private fall(p: Player, why: 'foe' | 'o2'): void {
    p.wake = this.now + DOWN.wake; p.rev = 0; p.hp = why === 'foe' ? 0 : p.hp;
    p.m.vx = p.m.vz = 0;
    if (this.core.release(p.id)) this.ev({ e: 'drop', why: 'hurt' });
    this.ev({ e: 'down', id: p.id, why });
  }
  tele(f: Foe): void { this.ev({ e: 'foeTele', id: f.id, for: FOE.tele }); }
  bite(f: Foe, p: Player): void {
    p.hp = Math.max(0, p.hp - FOE.dmg); p.hurtAt = this.now;
    this.ev({ e: 'hurt', id: p.id, foe: f.id, dmg: FOE.dmg });
    const c = this.core;
    if (p.hp <= 0) return this.fall(p, 'foe');
    if (!c.holds(p.id)) return;
    if (!c.b) { c.release(p.id); this.ev({ e: 'drop', why: 'hurt' }); }
    else if ((c.strain += 0.5) >= 1) { this.strained([c.a, c.b]); c.a = c.b = c.strain = 0; }
  }
  /** tuột vì căng: những người vừa cầm loạng choạng */
  private strained(ids: number[]): void {
    for (const id of ids) { const p = this.host.players.get(id); if (p) p.m.stun = STUMBLE; }
    this.ev({ e: 'drop', why: 'strain' });
  }
  private vitals(): void {
    const now = this.now, list = this.players();
    for (const p of list) {
      if (p.awaySince) { if (p.wake) p.wake += DT; continue; }
      if (now - p.firedAt >= GUN.rest) p.en = Math.min(VITALS.max, p.en + GUN.regen * DT);
      if (p.down) {
        const by = list.find((q) => q !== p && q.active && !q.helping && !!(q.held & BTN.USE) && !this.core.holds(q.id) && Math.hypot(q.m.x - p.m.x, q.m.z - p.m.z) <= DOWN.range);
        if (by) {
          by.helping = true; p.wake += DT; p.rev += DT / DOWN.help;
          if (p.rev >= 1 - 1e-9) {
            p.wake = p.rev = 0; p.hp = Math.max(p.hp, DOWN.hp); p.o2 = Math.max(p.o2, DOWN.o2); p.hurtAt = now;
            this.ev({ e: 'up', id: p.id, by: by.id });
          }
        } else {
          p.rev = Math.max(0, p.rev - DT / DOWN.help);
          if (now >= p.wake) {
            p.refill(); this.spawn(p);
            this.ev({ e: 'wake', id: p.id });
          }
        }
        continue;
      }
      if (Math.hypot(p.m.x, p.m.z) <= CAMP_R) {
        p.o2 = Math.min(VITALS.max, p.o2 + VITALS.o2In * DT);
        p.hp = Math.min(VITALS.max, p.hp + VITALS.hpIn * DT);
      } else {
        p.o2 = Math.max(0, p.o2 - (VITALS.max / VITALS.o2Out) * DT);
        if (now - p.hurtAt >= VITALS.calm) p.hp = Math.min(VITALS.max, p.hp + VITALS.hpCalm * DT);
        if (p.o2 <= 0) this.fall(p, 'o2');
      }
    }
  }

  tick(): void {
    this.ticks++;
    this.movePlayers();
    const got = this.core.tick(this.host.players);
    if (got === 'dock') this.ev({ e: 'dock' });
    else if (got) this.strained(got);
    this.foes.tick();
    this.vitals();
    if (this.ticks % SNAP_EVERY === 0) this.snapshot();
  }

  private flags(p: Player): number {
    const mode = this.stepOpts(p).mode, v = Math.hypot(p.m.vx, p.m.vz), b = p.last?.b ?? 0;
    return (b & BTN.RUN && v > 4 ? F.RUN : 0) | (p.m.air ? F.AIR : 0) | (mode === 'free' && b & (BTN.AIM | BTN.FIRE) ? F.AIM : 0)
      | (p.down ? F.DOWN : 0) | (mode === 'drag' ? F.DRAG : 0) | (mode === 'duo' ? F.DUO : 0) | (p.helping ? F.HELP : 0);
  }
  private snapshot(): void {
    const ev = this.events.length ? fine({ t: 'ev', l: this.events }) : '';
    this.events = [];
    const players: SnapPlayer[] = this.players().map((p) => ({
      id: p.id, x: p.m.x, y: p.m.y, z: p.m.z, yaw: p.m.yaw, pit: p.last?.pit ?? 0, vx: p.m.vx, vz: p.m.vz, f: this.flags(p),
      hp: Math.ceil(p.hp), o2: Math.ceil(p.o2), en: Math.floor(p.en),
    }));
    const foes: SnapFoe[] = this.foes.list.map((f) => ({ id: f.id, x: f.x, y: f.y, z: f.z, yaw: f.yaw, st: f.st, hp: f.hp / FOE.hp }));
    const now = fine(this.now), shared = `"p":${fine(players)},"f":${fine(foes)},"c":${fine(this.core.snap())}`;
    for (const p of this.host.players.values()) {
      if (!p.out) continue;
      if (ev) p.out(ev);
      p.out(`{"t":"s","now":${now},"ack":${p.ack},"me":{"m":${fine(p.m)},"rev":${fine(p.rev)},"wake":${fine(p.wake)}},${shared}}`);
    }
  }
}
/** quãng tia trúng thân quái (trụ đứng), Infinity nếu trượt */
function rayFoe(o: V3, d: V3, f: V3): number {
  const ox = o.x - f.x, oz = o.z - f.z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, disc = b * b - a * (ox * ox + oz * oz - FOE.r * FOE.r);
  if (a < 1e-9 || disc <= 0) return Infinity;
  const k = Math.sqrt(disc);
  let t0 = Math.max(0, (-b - k) / a), t1 = (-b + k) / a;
  if (Math.abs(d.y) < 1e-9) { if (o.y < f.y || o.y > f.y + FOE.h) return Infinity; }
  else {
    const u = (f.y - o.y) / d.y, v = (f.y + FOE.h - o.y) / d.y;
    t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 <= t1 ? t0 : Infinity;
}
