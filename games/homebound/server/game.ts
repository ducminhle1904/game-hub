// Nối các phần của server: input, đi, phím E, bắn, máu và oxy, đồ nặng, màn mở đầu, robot, tin gửi xuống.
import { clamp, rng } from '@hub/core/math.ts';
import { BODY, CINE, DOWN, DT, FLY, GUN, PUMP_R, ROBOT, SNAP_EVERY, STORM, TICK, VITALS } from '../shared/config.ts';
import { hasUp, itemIndex, LOADS } from '../shared/data.ts';
import { buildMap, CAMP_R } from '../shared/map.ts';
import { buildShip } from '../shared/ship.ts';
import type { ShipMap } from '../shared/ship.ts';
import { built } from '../shared/state.ts';
import { BTN, F } from '../shared/types.ts';
import type { GameEvent, Input, SaveData, ServerMsg, Setup, SnapFoe, SnapPlayer, V2, V3 } from '../shared/types.ts';
import { useTarget } from '../shared/use.ts';
import type { UseTarget } from '../shared/use.ts';
import { newMove, step, World } from '../shared/world.ts';
import type { StepOpts } from '../shared/world.ts';
import { Camp } from './camp.ts';
import { BAY, Foes, GAI, ME } from './foes.ts';
import { Load } from './loads.ts';
import type { FoeBody, FoeHost } from './parts.ts';
import type { Player } from './player.ts';
import { Prologue } from './prologue.ts';
import { Robot } from './robot.ts';

/** input chờ tối đa; hạn mức tích được tối đa, đủ nuốt một gói 6 tick tới trễ */
const MAX_QUEUE = 24, MAX_CREDIT = 12, EMPTY_AFTER = Math.round(0.25 * TICK);
/** lùi quái tối đa chừng này giây khi bù trễ */
const MAX_REWIND = 0.35;
/** tuột vì căng thì loạng choạng */
const STUMBLE = 0.4;
/** gục trong tàu: giây tự dậy tại chỗ */
const SHIP_WAKE = 6;
/** tin `w` cách nhau ít nhất chừng này tick; bản lưu định kỳ; trạm oxy che trong chừng này mét */
const W_EVERY = 12, SAVE_EVERY = 60 * TICK;
/** vũng nhựa trừ máu từng nhịp */
const POOL_BEAT = TICK / 2;
/** màn mở đầu xong thì kho có ít nhất */
const MIN_STOCK = [['scrap', 2], ['berry', 1]] as const;
const fine = (v: unknown) => JSON.stringify(v, (_k, x: unknown) => (typeof x === 'number' ? Math.round(x * 1e5) / 1e5 : x));

export interface Host { readonly players: Map<number, Player>; readonly clock: { now: number } }

export class Game implements FoeHost {
  seed!: number;
  world!: World;
  loads: Load[] = [];
  foes!: Foes;
  camp!: Camp;
  prologue: Prologue | null = null;
  cine: { k: 'crash' | 'liftoff'; t: number } | null = null;
  private robot: Robot;
  private random!: () => number;
  private events: GameEvent[] = [];
  private ticks = 0;
  private sent = -W_EVERY;
  readonly host: Host;

  constructor(host: Host, seed: number, setup: Setup = {}) {
    this.host = host;
    this.robot = new Robot(this, {
      foes: () => (this.prologue ? null : this.foes), loads: () => this.loads, ship: () => this.prologue?.state ?? null,
      launch: () => this.camp.s.launch, seats: () => this.camp.s.seats,
    });
    const save = setup.save;
    this.build(save?.seed ?? seed, save || setup.skip ? 'reu' : 'ship');
    if (save) this.apply(save);
  }
  /** dựng thế giới mới ở `place` */
  private build(seed: number, place: 'ship' | 'reu'): void {
    this.seed = seed >>> 0;
    this.random = rng((this.seed ^ 0x5eed) | 0);
    const plan = this.camp?.plan, stock = this.camp?.s.stock;
    this.mount(new World(place === 'ship' ? buildShip(this.seed) : buildMap(this.seed)));
    if (plan) this.camp.plan = plan;
    if (stock) this.camp.s.stock = stock;
  }
  /** thay thế giới (test dùng bản đồ riêng) */
  mount(world: World): void {
    this.world = world;
    const ship = world.map.place === 'ship';
    this.loads = ship ? [] : LOADS.map((_, k) => new Load(world, k));
    this.camp = new Camp(this);
    this.foes = new Foes(this);
    this.prologue = ship ? new Prologue(this, world.map as ShipMap) : null;
    this.cine = null; this.events = [];
    if (ship) { this.foes.list.length = 0; this.camp.s.ship = this.prologue!.state; }
    else { this.camp.dawn(); this.camp.sync(); }
  }
  private apply(v: SaveData): void {
    this.camp.apply(v);
    this.camp.shieldUp(); this.camp.dawn(); this.camp.sync();
    this.events = [];
  }

  // ── FoeHost ──
  get now(): number { return this.host.clock.now; }
  get day(): number { return this.camp.s.day; }
  get night(): number { return this.camp.night01(); }
  get storming(): boolean { return this.camp.storming; }
  get shield(): number { return this.camp.s.shield; }
  get caches(): number { return this.camp.s.caches; }
  rand(): number { return this.random(); }
  players(): Player[] { return [...this.host.players.values()]; }
  carrying(p: Player): boolean { return !!this.held(p); }
  lamps(): V2[] { return this.camp.lamps(); }
  biteShield(n: number): void { this.camp.biteShield(n); }
  pool(at: V2): void { this.camp.pool(at, FLY.pool); }
  steal(n: number): { k: number; n: number } | null { return this.camp.steal(n); }
  spill(at: V2, k: number, n: number): void { this.camp.spill(at, k, n); }
  ev(e: GameEvent): void {
    this.events.push(e);
    const stats = this.camp.plan.stats;
    if (e.e === 'down') stats.downs++;
    else if (e.e === 'dock') { stats.carried++; this.camp.saveDue = true; }
    else if (e.e === 'foeDie') {
      // nhựa gai chỉ có từ quái; bắt ở đây để đạn và hạt nổ đều tính
      stats.kills++;
      const f = this.foes.list.find((q) => q.id === e.id);
      const n = !f ? 0 : f.k === BAY ? 2 : f.k === ME ? 10 : f.k === GAI && this.rand() < 0.5 ? 1 : 0;
      if (f && n) this.camp.spill(f, itemIndex('gel'), n);
    }
  }
  hurt(p: Player, dmg: number, foe: number): void {
    if (p.down || this.cine) return;
    p.hp = Math.max(0, p.hp - dmg); p.hurtAt = this.now; p.act = null;
    this.camp.rise(p.id);
    this.ev({ e: 'hurt', id: p.id, foe, dmg });
    if (p.hp <= 0) return this.fall(p, 'foe');
    const c = this.held(p);
    if (!c) return;
    if (!c.b) { c.release(p.id); this.ev({ e: 'drop', k: c.k, why: 'hurt' }); }
    else if ((c.strain += 0.5) >= 1) { this.strained(c.k, [c.a, c.b]); c.a = c.b = c.strain = 0; }
  }

  held(p: Player): Load | undefined { return this.loads.find((l) => l.holds(p.id)); }
  private crate(p: Player): number { return this.prologue?.state.crates.findIndex((c) => c.by === p.id) ?? -1; }
  /** đang nằm, ngồi hay đoạn phim */
  busy(p: Player): boolean { return !!this.cine || this.camp.s.beds.includes(p.id) || this.camp.s.seats.includes(p.id); }

  /** Đứng vào một chỗ xuất phát còn trống. */
  spawn(p: Player): void {
    const spots = this.world.map.spawns;
    const at = spots.find((s) => this.players().every((q) => q === p || Math.hypot(q.m.x - s.x, q.m.z - s.z) > 1)) ?? spots[0];
    this.teleport(p, at.x, at.z);
    if (!p.bot && !this.camp.plan.names.includes(p.name)) this.camp.plan.names = [...this.camp.plan.names, p.name].slice(-8);
  }
  teleport(p: Player, x: number, z: number): void {
    p.m = newMove({ x, z });
    p.m.y = this.world.map.height(x, z);
  }
  private mapMsg(): string { return JSON.stringify({ t: 'map', place: this.world.map.place, seed: this.seed } satisfies ServerMsg); }
  private wMsg(): string { this.camp.s.at = this.now; return JSON.stringify({ t: 'w', s: this.camp.s } satisfies ServerMsg); }
  send(p: Player): void { p.out?.(this.mapMsg()); p.out?.(this.wMsg()); }
  private all(msg: string): void { for (const p of this.host.players.values()) p.out?.(msg); }
  left(p: Player): void {
    const l = this.held(p);
    if (l?.release(p.id)) this.ev({ e: 'drop', k: l.k, why: 'let' });
    this.prologue?.letgo(p);
    this.camp.rise(p.id);
    // đồ trong ba lô về kho, không mất theo người
    p.pack.forEach((n, k) => { this.camp.s.stock[k] += n; });
    p.pack.fill(0); this.camp.dirty = true;
  }

  // ── tin riêng ──
  item(p: Player, i: number, yaw: number, pit: number): void { this.camp.item(p, i, yaw, pit); }
  craft(p: Player, i: number): void { if (!this.prologue) this.camp.craft(p, i); }
  toss(p: Player, k: number, n: number): void { if (!this.prologue) this.camp.toss(p, k, n); }
  skip(): void { if (this.prologue && !this.cine) this.crash(); }

  // ── chuyển cảnh ──
  private crash(): void { this.cine = { k: 'crash', t: CINE.crash }; this.ev({ e: 'cine', k: 'crash' }); }
  liftoff(): void {
    if (this.cine) return;
    this.cine = { k: 'liftoff', t: CINE.liftoff }; this.ev({ e: 'cine', k: 'liftoff' });
  }
  private cut(): void {
    const k = this.cine!.k;
    this.cine = null;
    if (k === 'liftoff') {
      this.camp.s.launch = 3; this.camp.plan.won = true; this.camp.dirty = this.camp.saveDue = true;
      this.all(fine({ t: 'end', stats: this.camp.plan.stats, day: this.camp.s.day }));
      return;
    }
    const loot = this.prologue!.loot();
    for (const [id, n] of MIN_STOCK) loot[itemIndex(id)] = Math.max(n, loot[itemIndex(id)]);
    const events = this.events;
    this.build(this.seed, 'reu');
    this.events = events;
    this.camp.s.stock = loot;
    for (const p of this.players()) { p.refill(); p.pack.fill(0); this.teleport(p, 0, -999); }
    for (const p of this.players()) this.spawn(p);
    this.all(this.mapMsg());
    this.camp.saveDue = true;
  }
  /** tick ném lỗi: dựng lại từ bản lưu */
  restart(): void {
    if (this.prologue) this.build(this.seed, 'ship');
    else { const save = this.camp.toSave(this.seed); this.build(this.seed, 'reu'); for (const p of this.players()) p.pack.fill(0); this.apply(save); }
  }
  dump(): unknown {
    if (this.prologue) return { seed: this.seed, ship: true };
    const s = this.camp.s, save = this.camp.toSave(this.seed);
    // ba lô lưu theo người nên kho ghi riêng
    return { seed: this.seed, save: { ...save, stock: s.stock }, plan: this.camp.plan, drops: s.drops, laid: s.laid, shield: s.shield, launch: s.launch === 3 ? 3 : 0, loads: this.loads.map((l) => l.y) };
  }
  load(v: unknown, parse: (v: unknown) => SaveData | null): void {
    const d = (typeof v === 'object' && v ? v : {}) as Record<string, unknown>;
    if (typeof d.seed !== 'number') return;
    const save = d.ship ? null : parse(d.save);
    if (!save) return this.build(d.seed, d.ship ? 'ship' : 'reu');
    this.build(save.seed, 'reu');
    this.apply(save);
    const s = this.camp.s, plan = d.plan as Partial<Camp['plan']> | undefined;
    if (plan) Object.assign(this.camp.plan, { storm: !!plan.storm, warned: !!plan.warned, raided: !!plan.raided });
    if (Array.isArray(d.drops)) this.camp.setDrops(d.drops as typeof s.drops);
    if (Array.isArray(d.laid)) s.laid = d.laid as typeof s.laid;
    if (typeof d.shield === 'number') s.shield = d.shield;
    if (d.launch === 3) s.launch = 3;
    if (Array.isArray(d.loads)) this.loads.forEach((l, i) => { const y: unknown = (d.loads as unknown[])[i]; if (typeof y === 'number' && !l.docked) l.place(l.x, l.z, y); });
    this.camp.sync();
  }

  // ── Input ──
  input(p: Player, list: Input[]): void {
    // client đánh số lại từ đầu
    if (list.length && list[0].q < p.lastQ - 600) p.lastQ = list[0].q - 1;
    for (const i of list) if (i.q > p.lastQ) { p.lastQ = i.q; p.queue.push(i); }
    if (p.queue.length > MAX_QUEUE) p.queue.splice(0, p.queue.length - MAX_QUEUE);
  }
  stepOpts(p: Player): StepOpts {
    const cores = this.loads.filter((l) => !l.a && !l.b && (!l.docked || !l.k)).map((l) => ({ x: l.x, z: l.z, y: l.y }));
    const o = (mode: StepOpts['mode'], mate?: Player): StepOpts => ({ mode, px: mate?.m.x ?? 0, pz: mate?.m.z ?? 0, cores });
    if (p.down) return o('down');
    if (this.busy(p) || p.act) return o('busy');
    const c = this.held(p);
    if (c) { const mate = this.host.players.get(c.a === p.id ? c.b : c.a); return mate ? o('duo', mate) : o('drag'); }
    return o(this.crate(p) >= 0 ? 'crate' : 'free');
  }
  target(p: Player): UseTarget | null {
    const players = this.players().filter((q) => !q.awaySince).map((q) => ({ id: q.id, x: q.m.x, y: q.m.y, z: q.m.z, o2: q.o2, f: q.down ? F.DOWN : 0 }));
    return useTarget(this.world, this.camp.s, { id: p.id, m: p.m, pack: p.pack, crate: this.crate(p) }, this.loads, players);
  }
  private run(p: Player, i: Input): void {
    const pressed = i.b & ~p.held;
    p.held = i.b;
    if (!(i.b & BTN.USE)) p.act = null;
    if (step(this.world, p.m, i, this.stepOpts(p)).bounced) this.ev({ e: 'bounce', id: p.id });
    p.cool = Math.max(0, p.cool - DT);
    if (p.down || this.cine) { p.act = null; return; }
    if (i.b & BTN.USE) this.use(p, !!(pressed & BTN.USE));
    if (i.b & BTN.FIRE && !p.act && !this.busy(p) && !this.held(p) && this.crate(p) < 0 && p.m.stun <= 0 && p.cool < 1e-6 && p.en >= GUN.cost) this.shoot(p, i);
  }
  /** bấm thì làm ngay; việc giữ thì cộng tiến độ theo từng input, nhả ra là mất */
  private use(p: Player, pressed: boolean): void {
    const t = this.target(p);
    if (!t || t.hold <= 0 || p.act && (p.act.k !== t.k || p.act.id !== t.id)) p.act = null;
    if (!t || t.hold < 0) return;
    if (!t.hold) { if (pressed) this.press(p, t); return; }
    if (p.m.air || p.m.stun > 0) { p.act = null; return; }
    if (!p.act) { p.act = { k: t.k, id: t.id, t: 0 }; p.m.vx = p.m.vz = 0; }
    const a = p.act;
    if (a.k === 'mate') a.t = this.host.players.get(a.id)?.rev ?? 0;
    else if (a.k === 'fire' || a.k === 'leak') a.t = this.prologue!.work(a.k, a.id, p);
    else if (a.k === 'mend') { this.camp.mend(); a.t = this.camp.s.shield / 100; }
    else a.t += (DT / t.hold) * (a.k === 'node' ? this.camp.digRate(p, a.id) : 1);
    if (a.k === 'mate' || a.k === 'mend' || a.t < 1 - 1e-9) return;
    p.act = null;
    if (a.k === 'node') this.camp.dig(a.id, p);
    else if (a.k === 'site') this.camp.put(a.id, p);
    else if (a.k === 'plot') this.camp.plot(a.id, p);
    else if (a.k === 'pod') this.prologue!.launch();
    else if (a.k === 'lever') this.camp.lever();
  }
  private press(p: Player, t: UseTarget): void {
    switch (t.k) {
      case 'letgo': {
        const l = this.held(p);
        if (l?.release(p.id)) this.ev({ e: 'drop', k: l.k, why: 'let' });
        else this.prologue?.letgo(p);
        break;
      }
      case 'load': { const l = this.loads[t.id]; if (l.grab(p)) this.ev({ e: 'grab', k: l.k, id: p.id, duo: !!l.b }); break; }
      case 'crate': this.prologue?.crate(t.id, p); break;
      case 'bed': this.camp.bed(p); break;
      case 'seat': this.camp.seat(p); break;
      case 'store': this.camp.store(p); break;
      case 'cache': this.camp.cache(t.id, p); break;
      // bench: client tự mở bảng rồi gửi `craft`
    }
  }
  private shoot(p: Player, i: Input): void {
    p.cool = GUN.every; p.en -= GUN.cost; p.firedAt = this.now;
    const yaw = i.yaw + (this.rand() - 0.5) * 2 * GUN.spread, pit = i.pit + (this.rand() - 0.5) * 2 * GUN.spread;
    const from = { x: p.m.x, y: p.m.y + BODY.muzzle, z: p.m.z }, d = { x: Math.sin(yaw) * Math.cos(pit), y: Math.sin(pit), z: Math.cos(yaw) * Math.cos(pit) };
    let t = this.world.rayGround(from, d, GUN.range), hit: 'foe' | 'ground' | 'none' = t < GUN.range ? 'ground' : 'none', foe: FoeBody | null = null;
    const at = clamp(i.v, this.now - MAX_REWIND, this.now);
    for (const f of this.foes.list) {
      if (f.st === 5) continue;
      const k = rayFoe(from, d, this.foes.past(f, at), this.foes.size(f));
      if (k < t) { t = k; hit = 'foe'; foe = f; }
    }
    this.ev({ e: 'shot', id: p.id, from, to: { x: from.x + d.x * t, y: from.y + d.y * t, z: from.z + d.z * t }, hit });
    if (!foe) return;
    const dmg = hasUp(this.camp.s.ups, 'gun') ? GUN.up : GUN.dmg;
    this.ev({ e: 'foeHit', id: foe.id, dmg });
    if (this.foes.hit(foe, dmg, p.id)) this.ev({ e: 'foeDie', id: foe.id });
  }
  private movePlayers(): void {
    for (const p of this.host.players.values()) {
      if (p.bot) {
        const i = this.robot.think(p);
        p.lastQ = p.ack = i.q; p.last = i;
        this.run(p, i);
        continue;
      }
      if (p.awaySince) {
        p.queue.length = 0; p.last = null; p.held = 0; p.act = null; p.m.vx = p.m.vz = 0;
        const l = this.held(p);
        if (l?.release(p.id)) this.ev({ e: 'drop', k: l.k, why: 'let' });
        this.camp.rise(p.id);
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
    p.wake = this.now + (this.prologue ? SHIP_WAKE : DOWN.wake); p.rev = 0; p.hp = why === 'foe' ? 0 : p.hp;
    p.m.vx = p.m.vz = 0; p.act = null;
    this.camp.rise(p.id);
    const l = this.held(p);
    if (l?.release(p.id)) this.ev({ e: 'drop', k: l.k, why: 'hurt' });
    this.prologue?.letgo(p);
    this.ev({ e: 'down', id: p.id, why });
  }
  /** tuột vì căng: những người vừa cầm loạng choạng */
  private strained(k: number, ids: number[]): void {
    for (const id of ids) { const p = this.host.players.get(id); if (p) p.m.stun = STUMBLE; }
    this.ev({ e: 'drop', k, why: 'strain' });
  }
  /** chỗ có oxy: trại và trạm đã dựng */
  private air(p: Player): 'camp' | 'pump' | null {
    if (Math.hypot(p.m.x, p.m.z) <= CAMP_R) return 'camp';
    return (['pump1', 'pump2', 'pump3'] as const).some((id) => built(this.camp.s, id) && Math.hypot(p.m.x - this.world.map.sites[id].x, p.m.z - this.world.map.sites[id].z) <= PUMP_R) ? 'pump' : null;
  }
  private vitals(): void {
    const now = this.now, list = this.players(), s = this.camp.s;
    for (const p of list) {
      if (p.awaySince) { if (p.wake) p.wake += DT; continue; }
      if (now - p.firedAt >= GUN.rest) p.en = Math.min(VITALS.max, p.en + GUN.regen * DT);
      if (p.down) {
        const by = list.find((q) => q !== p && q.active && q.act?.k === 'mate' && q.act.id === p.id);
        if (by) {
          p.wake += DT; p.rev += DT / (by.bot ? ROBOT.help : DOWN.help);
          if (p.rev >= 1 - 1e-9) {
            p.wake = p.rev = 0; p.hp = Math.max(p.hp, DOWN.hp); p.o2 = Math.max(p.o2, DOWN.o2); p.hurtAt = now; by.act = null;
            this.ev({ e: 'up', id: p.id, by: by.id });
          }
        } else {
          p.rev = Math.max(0, p.rev - DT / DOWN.help);
          if (now >= p.wake) {
            p.refill(); if (!this.prologue) this.spawn(p);
            this.ev({ e: 'wake', id: p.id });
          }
        }
        continue;
      }
      if (this.prologue) continue;
      const air = this.air(p), dome = built(s, 'dome') ? 2 : 1;
      if (air || p.bot) {
        p.o2 = Math.min(VITALS.max, p.o2 + VITALS.o2In * DT);
        if (air === 'camp') p.hp = Math.min(VITALS.max, p.hp + VITALS.hpIn * dome * DT);
      } else {
        const storm = !this.storming ? 1 : STORM.drain * (list.some((q) => q !== p && q.active && Math.hypot(q.m.x - p.m.x, q.m.z - p.m.z) <= STORM.huddle) ? STORM.share / STORM.drain : 1);
        p.o2 = Math.max(0, p.o2 - (VITALS.max / (VITALS.o2Out * (hasUp(s.ups, 'tank') ? VITALS.tank : 1))) * storm * DT);
        if (p.o2 <= 0) this.fall(p, 'o2');
      }
      if (!p.down && air !== 'camp' && now - p.hurtAt >= VITALS.calm) p.hp = Math.min(VITALS.max, p.hp + VITALS.hpCalm * DT);
    }
  }
  private pools(): void {
    const pools = this.camp.s.laid.filter((l) => l.k === 'pool');
    for (const p of this.players()) {
      if (p.active && !p.m.air && pools.some((l) => Math.hypot(l.x - p.m.x, l.z - p.m.z) <= FLY.poolR)) this.hurt(p, (FLY.poolDps * POOL_BEAT) / TICK, 0);
    }
  }

  tick(): void {
    this.ticks++;
    const s = this.camp.s;
    this.movePlayers();
    if (this.cine) {
      if ((this.cine.t -= DT) <= 1e-9) this.cut();
    } else if (this.prologue) {
      this.prologue.tick();
      this.world.setPulls(this.prologue.state.leaks.map((i) => (this.world.map as ShipMap).leaks[i]));
      this.vitals();
      s.ship = this.prologue.state; this.camp.dirty = true;
      if (this.prologue.over) this.crash();
    } else {
      this.camp.plan.stats.sec += DT;
      for (const l of this.loads) {
        const got = l.tick(this.host.players, !l.k || built(this.camp.s, 'frame'));
        if (got === 'dock') { this.ev({ e: 'dock', k: l.k }); if (!l.k) this.camp.shieldUp(); this.camp.dirty = true; }
        else if (got) this.strained(l.k, got);
      }
      this.foes.tick();
      this.camp.tick();
      if (this.ticks % POOL_BEAT === 0) this.pools();
      this.vitals();
      if (this.camp.rout()) for (const p of this.players()) { p.refill(); this.spawn(p); this.ev({ e: 'wake', id: p.id }); }
    }
    if (this.camp.dirty && this.ticks - this.sent >= W_EVERY) { this.camp.dirty = false; this.sent = this.ticks; this.all(this.wMsg()); }
    else this.camp.s.at = this.now;
    if (!this.prologue && !this.cine && (this.camp.saveDue || this.ticks % SAVE_EVERY === 0)) {
      this.camp.saveDue = false;
      this.all(JSON.stringify({ t: 'save', s: this.camp.toSave(this.seed) } satisfies ServerMsg));
    }
    if (this.ticks % SNAP_EVERY === 0) this.snapshot();
  }

  private flags(p: Player): number {
    const mode = this.stepOpts(p).mode, v = Math.hypot(p.m.vx, p.m.vz), b = p.last?.b ?? 0;
    return (b & BTN.RUN && v > 4 ? F.RUN : 0) | (p.m.air ? F.AIR : 0) | (mode === 'free' && b & (BTN.AIM | BTN.FIRE) ? F.AIM : 0)
      | (p.down ? F.DOWN : 0) | (mode === 'drag' ? F.DRAG : 0) | (mode === 'duo' ? F.DUO : 0) | (p.act?.k === 'mate' ? F.HELP : 0)
      | (this.crate(p) >= 0 ? F.CRATE : 0) | (p.act ? F.WORK : 0) | (p.act?.k === 'node' ? F.DIG : 0) | (this.camp.s.beds.includes(p.id) ? F.BED : 0) | (this.camp.s.seats.includes(p.id) ? F.SEAT : 0);
  }
  private snapshot(): void {
    const ev = this.events.length ? fine({ t: 'ev', l: this.events }) : '';
    this.events = [];
    const players: SnapPlayer[] = this.players().map((p) => ({
      id: p.id, x: p.m.x, y: p.m.y, z: p.m.z, yaw: p.m.yaw, pit: p.last?.pit ?? 0, vx: p.m.vx, vz: p.m.vz, f: this.flags(p),
      hp: Math.ceil(p.hp), o2: Math.ceil(p.o2), en: Math.floor(p.en),
    }));
    const foes: SnapFoe[] = this.prologue ? [] : this.foes.list.map((f) => ({ id: f.id, k: f.k, x: f.x, y: f.y, z: f.z, yaw: f.yaw, st: f.st, hp: f.hp / f.max }));
    const now = fine(this.now), shared = `"p":${fine(players)},"f":${fine(foes)},"c":${fine(this.loads.map((l) => l.snap()))}`;
    for (const p of this.host.players.values()) {
      if (!p.out) continue;
      if (ev) p.out(ev);
      p.out(`{"t":"s","now":${now},"ack":${p.ack},"me":{"m":${fine(p.m)},"rev":${fine(p.rev)},"wake":${fine(p.wake)},"pack":${JSON.stringify(p.pack)},"act":${fine(p.act)},"crate":${this.crate(p)}},${shared}}`);
    }
  }
}
/** quãng tia trúng thân quái (trụ đứng), Infinity nếu trượt */
function rayFoe(o: V3, d: V3, f: V3, size: { r: number; h: number }): number {
  const ox = o.x - f.x, oz = o.z - f.z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, disc = b * b - a * (ox * ox + oz * oz - size.r * size.r);
  if (a < 1e-9 || disc <= 0) return Infinity;
  const k = Math.sqrt(disc);
  let t0 = Math.max(0, (-b - k) / a), t1 = (-b + k) / a;
  if (Math.abs(d.y) < 1e-9) { if (o.y < f.y || o.y > f.y + size.h) return Infinity; }
  else {
    const u = (f.y - o.y) / d.y, v = (f.y + size.h - o.y) / d.y;
    t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 <= t1 ? t0 : Infinity;
}
