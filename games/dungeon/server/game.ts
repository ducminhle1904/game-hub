// Vòng chơi một lượt: tầng, input, gục và cứu, wipe, snapshot. Cài Sim cho quái, câu đố, boss.
import { rng } from '@hub/core/math.ts';
import { CHAPTERS, lastFloor, testEntry } from '../shared/chapters.ts';
import type { ChapterId } from '../shared/chapters.ts';
import { BOONS, CLASSES, DOWN, DT, ENEMIES, GUARD, INTERP, MEDUSA, MOVE, SNAP_EVERY, SOULS, STAGGER, STATUS, TICK, soulsOf } from '../shared/config.ts';
import { WHISPER } from '../shared/tricks.ts';
import { stepOpts } from '../shared/pace.ts';
import { isHen } from '../shared/smoke.ts';
import { inWater } from '../shared/tide.ts';
import { BTN, EF, ENEMY_KINDS, PF } from '../shared/types.ts';
import type { ClassId, ClientMsg, Fate, FloorData, FloorRoom, GameEvent, Input, Mind, ObjDef, ObjState, Phase, TideState, ReactKind, RunStats, SnapEnemy, SnapPlayer, V2, ZoneKind, EnemyKind } from '../shared/types.ts';
import { World, newMove, step } from '../shared/world.ts';
import * as combat from './combat.ts';
import type { Proj, Tele } from './combat.ts';
import { giveRandomBoon, pick, sendDraft, settle, startDraft } from './draft.ts';
import type { Draft } from './draft.ts';
import { debtOf, heartOf } from './fate.ts';
import { dropCarry, tickItems, useKey } from './items.ts';
import type { Flight } from './items.ts';
import { createParts } from './parts.ts';
import type { Parts } from './parts.ts';
import { landing } from './raft.ts';
import { newStats } from './player.ts';
import type { Player, Stats } from './player.ts';
import type { Foe, Hit, Sim, TeleOpts } from './sim.ts';
import { dropDome, release, tickBeats, tickCasts, tickDomes, tickGazes, tickHeld, tickQuakes, tickRides, tickShades, tickTethers, tickTrains, useSkills } from './skills.ts';
import type { Quake, Ride, River, Trench } from './skills.ts';
import { petSnap, tickPets, tickPigCrates } from './heroes3.ts';
import type { Pet, PigCrate } from './heroes3.ts';
import { addZone, endZone, ignite, tickZones, zoneEvent } from './zones.ts';
import type { Zone } from './zones.ts';

export type FloorBuilder = (n: number, seed: number, size: number, ch?: ChapterId) => FloorData;
/** thứ Game cần ở phòng */
export interface Host {
  readonly players: Map<number, Player>; readonly clock: { now: number };
  readonly level: 0 | 1 | 2;
  /** chương đang chọn ở sảnh */ readonly chapter: ChapterId;
  changed(): void;
  ended(win: boolean, stats: RunStats[]): void;
}
export interface GameOpts { seed?: () => number; parts?: (sim: Sim) => Parts; /** ép một trò ('blind', 'senses'…), câu đố ('veil', 'realms'), một màn ('relics', 'whisper', 'win', 'lose'), hoặc vào thẳng một tầng (`testEntry`) để thử */ force?: string; /** nhiều người chơi chung một màn hình, điện thoại làm tay cầm: bỏ mọi trò và câu đố phải giấu màn hình, snapshot mỗi tick */ couch?: boolean }

const EMPTY_AFTER = Math.round(0.25 * TICK), MAX_QUEUE = 24, MAX_CREDIT = 12, HISTORY = 20;
const WIPE_DELAY = 1.5, BURN_TICK = 0.5, EMOTE_GAP = 1;

const round = (_k: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
const json = (v: unknown) => JSON.stringify(v, round);
/** Trạng thái di chuyển của chính người chơi: client mô phỏng tiếp từ đây nên làm tròn thô là lệch, nhất là đồng hồ lướt. */
const fine = (v: unknown) => JSON.stringify(v, (_k, x: unknown) => (typeof x === 'number' ? Math.round(x * 1e5) / 1e5 : x));

export class Game implements Sim {
  phase: Phase = 'lobby';
  n = 0; seed = 0; chapter: ChapterId = 1; souls = SOULS.start; size = 1;
  floor!: FloorData; world!: World; parts!: Parts;
  readonly foes = new Map<number, Foe>();
  readonly objs = new Map<number, ObjDef>();
  readonly done = new Set<number>();
  readonly tides = new Map<number, TideState>();
  active: FloorRoom | null = null;
  lamp: Sim['lamp'] = null;
  raft: Sim['raft'] = null;
  ball: Sim['ball'] = null;
  kieu: Sim['kieu'] = null; /** phần kiệu của snapshot vừa gửi, '' = gửi lại cho mọi người */ private kieuSent = '';
  fate?: Fate; savers: string[] = [];
  projs: Proj[] = []; teles: Tele[] = []; zones: Zone[] = []; flights: Flight[] = [];
  draft: Draft | null = null;
  private timers: { at: number; fn: () => void }[] = [];
  /** xe rồng đang chạy */ rides: Ride[] = [];
  /** hào của Achilles, sông Lethe của Orpheus */ trenches: Trench[] = []; rivers: River[] = [];
  /** khe nứt đang chạy */ quakes: Quake[] = []; /** tượng đá đang nằm: id món -> giờ vỡ vụn */ readonly idols = new Map<number, number>();
  /** thú của Circe, thùng đang hoá lợn */ pets: Pet[] = []; pigCrates: PigCrate[] = [];
  /** realm = -1: mọi người; to: chỉ một người */
  private events: { e: GameEvent; realm: number; to: number }[] = [];
  readonly fakes = new Map<number, Foe>();
  readonly dreams = new Map<number, Foe[]>();
  memo: Sim['memo'] = { seen: [], last: 0, taken: new Map(), pact: null };
  private dirty = new Set<number>();
  private ids = 1;
  private random: () => number = Math.random;
  private started = 0; private wipeAt = 0; private ticks = 0;
  private burnAt = new WeakMap<Foe, number>();
  private venomAt = new WeakMap<Foe, number>();
  private over: { chapter: ChapterId; win: boolean; floor: number; time: number; stats: RunStats[]; fate?: Fate; trial?: true } | null = null;
  readonly host: Host;
  private build: FloorBuilder;
  private opts: GameOpts;

  constructor(host: Host, build: FloorBuilder, opts: GameOpts = {}) { this.host = host; this.build = build; this.opts = opts; }

  get now(): number { return this.host.clock.now; }
  get level(): 0 | 1 | 2 { return this.host.level; }
  get running(): boolean { return this.phase === 'floor' || this.phase === 'draft'; }

  players(): Player[] { return [...this.host.players.values()]; }
  player(id: number): Player | undefined { return this.host.players.get(id); }
  alive(realm = 0): Player[] { return this.players().filter((p) => p.active && p.realm === realm); }
  all(realm = 0): Player[] { return this.players().filter((p) => p.realm === realm); }
  up(): Player[] { return this.players().filter((p) => p.active); }
  party(): Player[] { return this.players(); }
  realmOf(room: number): number { return this.floor.rooms.find((r) => r.id === room)?.realm ?? 0; }
  get force(): string { return this.opts.force ?? ''; }
  /** lượt vừa xong là lượt thắng */
  get won(): boolean { return this.phase === 'over' && !!this.over?.win; }
  get couch(): boolean { return !!this.opts.couch; }
  lit(x: number, z: number): boolean { const l = this.lamp; return !l || (l.r > 0 && Math.hypot(x - l.x, z - l.z) <= l.r); }
  anyHas(boon: string): boolean { return this.players().some((p) => p.has(boon)); }
  changed(): void { this.host.changed(); }
  rand(): number { return this.random(); }
  nextId(): number { return this.ids++; }
  /** Sự kiện của phòng tách riêng chỉ người ở cõi đó nhận. */
  ev(e: GameEvent): void { this.events.push({ e, realm: e.k === 'room' ? this.realmOf(e.id) : -1, to: 0 }); }
  evTo(p: Player, e: GameEvent): void { this.events.push({ e, realm: -1, to: p.id }); }
  evRealm(realm: number, e: GameEvent): void { this.events.push({ e, realm, to: 0 }); }
  later(delay: number, fn: () => void): void { this.timers.push({ at: this.now + delay, fn }); }
  foeMass(f: Foe): number { return ENEMIES[f.kind].mass; }
  foeElite(f: Foe): boolean { return !!ENEMIES[f.kind].elite; }
  lag(p: Player | null): number { return combat.lagOf(p); }
  /** vị trí của quái vào lúc t */
  past(f: Foe, t: number): V2 {
    // quái đang nhảy được máy người chơi vẽ đúng giờ, không lùi INTERP như quái khác
    if (f.leap && t < f.leap.t1 && t + INTERP > f.leap.t0) t += INTERP;
    for (let i = f.hist.length - 1; i >= 0; i--) if (f.hist[i].t <= t + 1e-6) return f.hist[i];
    return f.hist[0] ?? f;
  }

  // ── Sim: phần chuyển tiếp ──
  hurtFoe(f: Foe, h: Hit): number { return combat.hurtFoe(this, f, h); }
  hurtPlayer(p: Player, dmg: number, o?: { from?: V2; foe?: Foe; stun?: number; push?: number; pure?: boolean }): number { return combat.hurtPlayer(this, p, dmg, o); }
  heal(p: Player, n: number, by?: Player | null): number { return combat.heal(this, p, n, by); }
  react(f: Foe, kind: ReactKind, by: Player | null, setter: number): void { combat.react(this, f, kind, by, setter); }
  tele(o: TeleOpts): number { return combat.tele(this, o); }
  cancel(f: Foe): void { combat.cancel(this, f); }
  shoot(f: Foe, o: { yaw: number; speed: number; range: number; dmg: number; look: 'bolt' | 'bone'; delay?: number }): void {
    const fire = () => {
      if (f.dead) return;
      const pid = this.nextId(), x = f.x, z = f.z;
      this.projs.push({ pid, by: null, foe: f, x, z, dx: Math.sin(o.yaw), dz: Math.cos(o.yaw), speed: o.speed, left: o.range, dmg: o.dmg, mend: 0, pierce: 0, hit: new Set(), from: { x, z } });
      this.ev({ k: 'proj', pid, by: -f.id, q: 0, look: o.look, x, z, yaw: o.yaw, speed: o.speed, range: o.range });
    };
    if (o.delay) this.later(o.delay, fire); else fire();
  }
  zone(kind: ZoneKind, x: number, z: number, r: number, dur: number, by: Player | null): number { return addZone(this, kind, x, z, r, dur, by).zid; }
  ignite(x: number, z: number, r: number, by: Player | null): void { ignite(this, x, z, r, by); }
  spawn(kind: EnemyKind, x: number, z: number, room: number): Foe { return this.parts.spawn(kind, x, z, room); }

  obj(id: number): ObjDef {
    const o = this.objs.get(id);
    if (!o) throw new Error(`không có món ${id}`);
    return o;
  }
  setObj(o: ObjDef, st: number, v = o.v): void {
    o.st = st; o.v = v;
    this.world.setObj([o.id, st, v, o.x, o.z]);
    this.dirty.add(o.id);
  }
  addObj(def: Omit<ObjDef, 'id'>): ObjDef {
    let id = this.floor.objs.length;
    for (const k of this.objs.keys()) if (k >= id) id = k + 1;
    const o = { ...def, id };
    this.objs.set(id, o);
    this.ev({ k: 'obj', o: { ...o } });
    return o;
  }
  room(id: number): FloorRoom { return this.floor.rooms.find((r) => r.id === id)!; }
  clear(r: FloorRoom, what: 'clear' | 'solved'): void {
    if (this.done.has(r.id)) return;
    this.done.add(r.id);
    if (this.active?.id === r.id) this.active = null;
    this.pigCrates = this.pigCrates.filter((c) => { const o = this.objs.get(c.obj); if (o?.room !== r.id) return true; this.ev({ k: 'hexbox', obj: c.obj, on: false }); return false; });
    for (const id of r.doors) { const d = this.objs.get(id); if (d) this.setObj(d, 0); }
    for (const p of this.all()) if (p.life !== 'up') this.standUp(p, DOWN.clearHp, null);
    this.ev({ k: 'room', id: r.id, what, n: 0 });
    for (const part of this.parts.list) part.cleared?.(r);
  }
  seer(p: Player, room: number, safe: number[] | null, altar?: boolean): void {
    p.seer = !!safe;
    p.out?.(JSON.stringify({ t: 'seer', room, safe, altar: altar || undefined }));
  }

  place(p: Player, realm: number, at: V2): void {
    dropCarry(this, p);
    p.tie = 0; p.realm = realm;
    for (const q of this.players()) if (q.tie === p.id) q.tie = 0;
    p.m.x = at.x; p.m.z = at.z; p.m.vx = p.m.vz = p.m.kx = p.m.kz = p.m.dash = p.m.stun = 0;
  }
  mind(p: Player, m: Partial<Mind>): void { Object.assign(p.mind, m); this.sendMind(p); }
  private sendMind(p: Player): void { p.out?.(json({ t: 'mind', m: p.mind })); }
  flag(p: Player, bits: number, on: boolean): void { p.fx = on ? p.fx | bits : p.fx & ~bits; }
  /** Có trò nào lo cho người vừa hết máu không. */
  fell(p: Player): boolean { return this.parts.list.some((part) => part.fell?.(p) ?? false); }

  standUp(p: Player, frac: number, by: Player | null): void {
    if (p.life === 'up') return;
    p.life = 'up'; p.shade = null; p.hp = Math.round(p.mhp * frac); p.revive = 0; p.invulnUntil = this.now + DOWN.afterRevive; p.guard = 100; p.brokenUntil = 0;
    if (by && by !== p) by.stats.revives++;
    this.ev({ k: 'up', id: p.id, by: by?.id ?? p.id });
  }

  // ── Vòng chơi ──
  /** carry: số phận con cọp của lượt vừa xong, khi đi tiếp từ chương trước */
  start(carry?: Fate): void {
    this.seed = (this.opts.seed?.() ?? Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    this.chapter = this.host.chapter;
    this.souls = soulsOf(this.chapter, this.level); this.started = this.now; this.over = null;
    // đi tiếp từ phòng thử sang chương sau thì vào từ tầng 1 như thường
    const entry = testEntry(this.force), test = entry?.chapter === this.chapter ? entry : undefined;
    const owes = this.chapter === 4, all = this.players();
    this.fate = test ? test.fate : owes ? carry ?? debtOf(all) : undefined;
    this.savers = (test ? owes && test.fate === 'saved' ? all : [] : owes ? all.filter((p) => p.tiger === 'saved') : []).map((p) => p.name);
    const floors = CHAPTERS[this.chapter].floors.map((_, i) => i + 1);
    const has = (...kinds: string[]) => floors.some((n) => this.build(n, this.seed, 1, this.chapter).rooms.some((r) => kinds.includes(r.puzzle?.kind ?? '')));
    // ép câu đố: dò hạt tới khi có tầng chứa nó
    if (this.force === 'veil' || this.force === 'realms') for (let k = 0; k < 200; k++, this.seed++) if (has(this.force)) break;
    // chung màn hình: không tầng nào có câu đố phải giấu màn hình
    if (this.couch) for (let k = 0; k < 200 && has('veil', 'realms'); k++) this.seed++;
    this.memo = { seen: [], last: 0, taken: new Map(), pact: null };
    for (const p of this.players()) { p.boons = []; p.stats = newStats(); p.ready = false; }
    this.enterFloor(test?.floor ?? 1);
    // xem thử các màn ngoài trận: vào tầng hai giây rồi nhảy thẳng tới đó
    const f = this.force;
    if (f === 'relics' || f === 'whisper') this.later(2, () => this.nextFloor());
    else if (f === 'win' || f === 'lose') this.later(2, () => this.finish(f === 'win'));
  }
  stop(): void {
    this.phase = 'lobby'; this.draft = null; this.over = null; this.fate = undefined; this.savers = []; this.active = null; this.lamp = null; this.raft = null; this.ball = null; this.kieu = null;
    this.projs = []; this.teles = []; this.zones = []; this.flights = []; this.rides = []; this.trenches = []; this.rivers = []; this.quakes = []; this.idols.clear(); this.timers = []; this.events = []; this.pets = []; this.pigCrates = [];
    this.foes.clear(); this.objs.clear(); this.done.clear(); this.tides.clear(); this.dirty.clear(); this.fakes.clear(); this.dreams.clear();
    for (const p of this.players()) { p.heart = 0; p.freshen(); p.ready = false; p.boons = []; }
    this.changed();
  }
  enterFloor(n: number): void {
    this.n = n; this.phase = 'floor'; this.draft = null;
    this.size = Math.min(4, Math.max(1, this.host.players.size));
    this.random = rng((this.seed + n * 7919) | 0);
    const floor = this.build(n, this.seed, this.size, this.chapter);
    this.floor = floor; this.world = new World(floor);
    this.foes.clear(); this.objs.clear(); this.done.clear(); this.tides.clear(); this.dirty.clear();
    this.projs = []; this.teles = []; this.zones = []; this.flights = []; this.rides = []; this.trenches = []; this.rivers = []; this.quakes = []; this.idols.clear(); this.timers = []; this.events = []; this.pets = []; this.pigCrates = [];
    this.fakes.clear(); this.dreams.clear();
    this.active = null; this.wipeAt = 0; this.lamp = null; this.raft = null; this.ball = null; this.kieu = null; this.kieuSent = '';
    for (const o of floor.objs) this.objs.set(o.id, { ...o });
    this.players().forEach((p, i) => {
      p.heart = this.heart;
      p.freshen();
      p.m = newMove(floor.spawn[i % floor.spawn.length]);
    });
    this.parts = (this.opts.parts ?? createParts)(this);
    for (const p of this.players()) this.sendFloor(p);
    this.changed();
  }
  nextFloor(): void {
    if (this.n >= lastFloor(this.chapter)) return this.finish(true);
    this.draft = startDraft(this);
    this.phase = 'draft';
    for (const p of this.players()) { p.queue = []; sendDraft(this.draft, p); }
    this.changed();
  }
  private finish(win: boolean): void {
    this.phase = 'over';
    this.over = {
      chapter: this.chapter, win, floor: this.n, time: Math.round(this.now - this.started),
      stats: this.players().map((p) => ({ id: p.id, name: p.name, cls: p.cls, ...(Object.fromEntries(Object.entries(p.stats).map(([k, v]) => [k, Math.round(v)])) as unknown as Stats) })),
      fate: this.fate, trial: testEntry(this.force) ? true : undefined,
    };
    for (const p of this.players()) { p.ready = false; if (this.chapter === 3 && this.fate) p.tiger = this.fate; p.out?.(JSON.stringify({ t: 'over', ...this.over })); }
    this.host.ended(win, this.over.stats);
    this.changed();
  }
  get elapsed(): number { return this.now - this.started; }
  /** rương đã mở của tầng này: lưu lại để dựng lại không phát phép lần nữa */
  openChests(): number[] { return [...this.objs.values()].filter((o) => o.kind === 'chest' && o.st === 1).map((o) => o.id); }
  /** Tiếp tục lượt đã lưu, từ đầu tầng (hoặc từ vòng chọn phép). */
  resumeRun(n: number, seed: number, souls: number, drafting: boolean, chapter: ChapterId = 1, elapsed = 0, chests: number[] = [], fate?: Fate, savers: string[] = []): void {
    this.chapter = chapter; this.fate = fate; this.savers = savers; this.seed = seed; this.souls = souls; this.started = this.now - elapsed;
    this.enterFloor(n);
    for (const id of chests) { const o = this.objs.get(id); if (o?.kind === 'chest') this.setObj(o, 1); }
    for (const p of this.players()) { p.heart = this.heart; p.freshen(); }
    if (drafting) this.nextFloor();
  }

  /** máu tối đa thêm của mỗi người, từ rương tim */
  private get heart(): number { return heartOf(this.fate, this.chapter, this.n, this.objs.values()); }
  /** Mở rương tim: ai cũng đứng dậy, đầy máu, và thêm máu tối đa tới hết lượt. */
  giveHeart(by: Player): void {
    for (const q of this.players()) {
      q.mhp += this.heart - q.heart; q.heart = this.heart;
      if (q.life !== 'up') this.standUp(q, 1, by);
      else this.heal(q, q.mhp, by);
    }
  }

  private sendFloor(p: Player): void {
    const objs: ObjState[] = [], extra: ObjDef[] = [];
    for (const o of this.objs.values()) {
      if (this.floor.objs.some((q) => q.id === o.id)) objs.push([o.id, o.st, o.v, o.x, o.z]);
      else extra.push(o);
    }
    p.out?.(json({ t: 'floor', ch: this.chapter, n: this.n, seed: this.seed, size: this.size, objs, extra, done: [...this.done], active: this.active?.id, zones: this.zones.map(zoneEvent), fate: this.fate, savers: this.savers.length ? this.savers : undefined, now: this.now }));
  }
  /** người vừa nối lại */
  resend(p: Player): void {
    this.kieuSent = '';
    if (this.phase === 'lobby') return;
    if (this.phase === 'over') { p.out?.(JSON.stringify({ t: 'over', ...this.over })); return; }
    this.sendFloor(p); this.sendMind(p);
    for (const part of this.parts.list) part.resync?.(p);
    if (this.draft) sendDraft(this.draft, p);
  }
  /** vào giữa lượt: đứng cạnh đồng đội, cân bằng giữ tới tầng sau */
  addLate(p: Player): void {
    p.boons = []; p.stats = newStats();
    p.heart = this.heart; p.freshen();
    const mate = this.alive().find((q) => q !== p) ?? this.players().find((q) => q !== p);
    p.m = newMove(mate ? mate.m : this.base);
    // bù phép bằng đồng đội ít phép nhất; lời thì thầm không tính
    const counts = this.players().filter((q) => q !== p).map((q) => q.boons.filter((b) => b !== WHISPER.boon).length);
    for (let i = counts.length ? Math.min(...counts) : 0; i > 0; i--) giveRandomBoon(this, p);
    this.resend(p);
  }
  removed(p: Player): void {
    if (!this.running) return;
    dropCarry(this, p);
    release(this, p);
    dropDome(this, p);
    p.tie = 0;
    this.pets = this.pets.filter((q) => q.by !== p);
    for (let i = this.zones.length - 1; i >= 0; i--) if (this.zones[i].by === p && (this.zones[i].kind === 'snare' || this.zones[i].kind === 'horse')) endZone(this, i);
    for (const part of this.parts.list) part.left?.(p);
    this.fakes.delete(p.id); this.dreams.delete(p.id);
    this.draft?.offers.delete(p.id);
    this.draft?.done.delete(p.id);
  }

  // ── Tin từ người chơi ──
  handle(p: Player, m: ClientMsg): void {
    if (m.t === 'in') { if (this.phase === 'floor') this.input(p, m.i); }
    else if (m.t === 'pick') {
      if (this.phase !== 'draft' || !this.draft) return;
      pick(this, this.draft, p, m.i);
      for (const q of this.players()) sendDraft(this.draft, q);
    } else if (this.phase !== 'floor') return;
    else if (m.t === 'mark' || m.t === 'emote') {
      if (this.now < p.emoteAt || p.fx & PF.MUTE) return;
      p.emoteAt = this.now + EMOTE_GAP;
      if (m.t === 'mark') { this.ev({ k: 'mark', id: p.id, x: m.x, z: m.z, e: m.e }); for (const part of this.parts.list) part.marked?.(p, m, m.e); }
      else this.ev({ k: 'emote', id: p.id, n: m.n });
    }
  }
  input(p: Player, list: Input[]): void {
    // Client đánh số lại từ đầu
    if (list.length && list[0].q < p.lastQ - 600) p.lastQ = list[0].q - 1;
    for (const i of list) if (i.q > p.lastQ) { p.lastQ = i.q; p.queue.push(i); }
    if (p.queue.length > MAX_QUEUE) p.queue.splice(0, p.queue.length - MAX_QUEUE);
  }
  private run(p: Player, i: Input): void {
    const pressed = i.b & ~p.m.held, hen = isHen(p.m);
    p.blocking = !hen && !!CLASSES[p.cls].guard && !!(i.b & BTN.B) && p.life === 'up' && p.carry < 0 && p.guard > 0 && this.now >= p.brokenUntil;
    const c = CLASSES[p.cls], holdB = !hen && !!(i.b & BTN.B) && p.life === 'up' && p.carry < 0;
    p.beating = !!c.beat && holdB; p.gazing = !!c.gaze && holdB;
    // da sư tử, Gánh Trời: không bị choáng hay đẩy; đứng dưới vòm thì không bị đẩy
    const holding = !!p.dome && p.dome.until > this.now && p.dome.realm === p.realm;
    if (p.lionUntil > this.now || holding) p.m.stun = p.m.kx = p.m.kz = 0;
    else if (combat.domed(this, p)) p.m.kx = p.m.kz = 0;
    const o = step(this.world, p.m, i, stepOpts({ cls: p.cls, st: this.flags(p), carry: p.carry >= 0, boons: p.boons, b: i.b, guard: p.guard, wet: inWater(this.floor, this.tides, p.m.x, p.m.z, this.now), hen }));
    if (p.mind.hold) { for (const part of this.parts.list) part.held?.(p, i, pressed); return; }
    if (o.dashed) { p.invulnUntil = Math.max(p.invulnUntil, this.now + MOVE.iframe); this.ev({ k: 'dash', id: p.id, q: i.q }); }
    // gà không có tay: không đánh, không dùng chiêu, không bấm E
    if (hen) return;
    // bấm E cạnh người gục là để cứu, không nhặt đồ
    if (pressed & BTN.USE && !holding && !(p.life === 'up' && this.downedNear(p))) useKey(this, p);
    if (this.phase === 'floor') useSkills(this, p, i, pressed);
  }
  private movePlayers(): void {
    for (const p of this.host.players.values()) {
      if (p.awaySince) { p.queue.length = 0; p.last = null; p.blocking = p.beating = p.gazing = false; continue; }
      p.credit = Math.min(MAX_CREDIT, p.credit + 1);
      if (p.queue.length) {
        p.idle = 0;
        for (let n = 0; n < 3 && p.queue.length && p.credit >= 1 && this.phase === 'floor'; n++) {
          const i = p.queue.shift()!;
          p.credit--; p.ack = i.q; p.last = i;
          this.run(p, i);
          // 1 bước mỗi tick, giữ vài khung đệm chống giật; dồn nhiều thì bù nhanh
          if (p.queue.length <= (n ? 9 : 3)) break;
        }
      } else if (p.last && ++p.idle > EMPTY_AFTER) { p.credit = Math.max(0, p.credit - 1); this.run(p, p.last); }
      if (this.phase !== 'floor') return;
    }
  }
  private downedNear(p: Player): Player | undefined {
    return this.players().find((q) => q !== p && q.life === 'down' && q.realm === p.realm && Math.hypot(q.m.x - p.m.x, q.m.z - p.m.z) <= DOWN.range);
  }

  private tickLife(dt: number): void {
    const now = this.now, list = this.players();
    for (const p of list) p.reviving = false;
    for (const p of list) {
      if (p.sh > 0 && now >= p.shUntil) p.sh = 0;
      if (!p.blocking && now >= p.brokenUntil) p.guard = Math.min(100, p.guard + GUARD.regen * dt);
      if (p.life !== 'down') continue;
      const helper = list.find((q) => q.active && !isHen(q.m) && !q.reviving && !!q.last && !!(q.last.b & BTN.USE) && Math.hypot(q.m.x - p.m.x, q.m.z - p.m.z) <= DOWN.range);
      if (helper) {
        helper.reviving = true;
        p.revive += dt / DOWN.revive;
        p.downUntil += dt;
        if (p.revive >= 1 - 1e-9) this.standUp(p, DOWN.reviveHp, helper);
      } else {
        p.revive = Math.max(0, p.revive - dt / DOWN.revive);
        if (now >= p.downUntil) { p.life = 'ghost'; p.revive = 0; this.ev({ k: 'ghost', id: p.id }); }
      }
    }
    const here = list.filter((p) => !p.awaySince);
    // người trong quan tài hay sau gương không tự cứu được ai
    if (!here.length || here.some((p) => p.life === 'shade' || (p.life === 'up' && p.mind.hold !== 'coffin' && p.mind.hold !== 'glass'))) this.wipeAt = 0;
    else if (!this.wipeAt) this.wipeAt = now + WIPE_DELAY;
    else if (now >= this.wipeAt) this.wipe();
  }
  /** Chỗ đứng khi không dựa được vào phòng hay đồng đội nào: đầu tầng, hoặc bến bè mới nhất vì cửa về đầu tầng đã khoá hẳn. */
  private get base(): V2 { return landing(this) ?? this.floor.spawn[0]; }
  /** Chỗ đứng ngoài cửa vào của phòng đang đánh. */
  private doorStep(r: FloorRoom | null): V2 {
    const start = this.base;
    const doors = (r?.doors ?? []).map((id) => this.objs.get(id)).filter((d): d is ObjDef => !!d);
    if (!r || !doors.length) return start;
    const d = doors.reduce((a, b) => (Math.hypot(b.x - start.x, b.z - start.z) < Math.hypot(a.x - start.x, a.z - start.z) ? b : a));
    const dx = d.x - (r.x0 + r.x1) / 2, dz = d.z - (r.z0 + r.z1) / 2, l = Math.hypot(dx, dz) || 1;
    const at = { x: d.x + (dx / l) * 2, z: d.z + (dz / l) * 2 };
    return this.world.free(at.x, at.z, MOVE.radius) ? at : start;
  }
  private wipe(): void {
    this.wipeAt = 0;
    this.souls--;
    this.ev({ k: 'wipe', souls: this.souls });
    if (this.souls <= 0) { this.sendSnapshot(); return this.finish(false); }
    for (const q of this.foes.values()) this.cancel(q);
    for (const t of this.teles) this.ev({ k: 'teleEnd', tid: t.tid, hit: false });
    while (this.zones.length) endZone(this, 0);
    for (const f of this.flights) this.setObj(f.obj, 0, 0);
    this.teles = []; this.projs = []; this.flights = []; this.rides = []; this.trenches = []; this.rivers = []; this.quakes = []; this.idols.clear(); this.timers = []; this.pets = []; this.pigCrates = [];
    for (const p of this.players()) { dropCarry(this, p); release(this, p); }
    const r = this.active;
    for (const part of this.parts.list) part.wiped?.();
    this.fakes.clear(); this.dreams.clear();
    if (r) for (const part of this.parts.list) part.reset?.(r);
    this.active = null;
    const at = this.doorStep(r);
    this.players().forEach((p, i) => {
      p.freshen(SOULS.hp); this.sendMind(p);
      const x = at.x + ((i % 2) - 0.5), z = at.z + (i > 1 ? 1 : 0);
      p.m = newMove(this.world.free(x, z, MOVE.radius) ? { x, z } : at);
      p.invulnUntil = this.now + DOWN.afterRevive;
      this.ev({ k: 'up', id: p.id, by: p.id });
    });
    this.changed();
  }

  private tickFoes(dt: number): void {
    const now = this.now;
    for (const f of this.foes.values()) {
      if (f.dead) continue;
      if (f.stagger > 0) f.stagger = Math.max(0, f.stagger - STAGGER.decay * dt);
      if (f.burn > now && now >= (this.burnAt.get(f) ?? 0)) {
        this.burnAt.set(f, now + BURN_TICK);
        const by = this.player(f.burnBy) ?? null;
        this.hurtFoe(f, { by, dmg: STATUS.burnDps * BURN_TICK * (by?.has('ember') ? 1.5 : 1), chained: true });
      }
      if (!f.dead && (f.venom ?? 0) > now && now >= (this.venomAt.get(f) ?? 0)) {
        this.venomAt.set(f, now + BURN_TICK);
        const by = this.player(f.venomBy ?? 0) ?? null;
        this.hurtFoe(f, { by, dmg: MEDUSA.venom * BURN_TICK * (by?.has('venom') ? MEDUSA.venomMul : 1), chained: true });
      }
    }
  }

  tick(): void {
    this.ticks++;
    if (this.phase === 'draft' && this.draft) {
      if (settle(this, this.draft)) this.enterFloor(this.n + 1);
      return;
    }
    if (this.phase !== 'floor') return;
    const dt = DT;
    this.movePlayers();
    if ((this.phase as Phase) !== 'floor') return;
    for (let i = 0; i < this.timers.length; i++) if (this.now >= this.timers[i].at) this.timers.splice(i--, 1)[0].fn();
    combat.tickProjs(this, dt);
    combat.tickTeles(this);
    tickZones(this);
    tickCasts(this);
    tickTethers(this);
    tickRides(this);
    tickQuakes(this);
    tickDomes(this);
    tickTrains(this);
    tickHeld(this);
    tickShades(this);
    tickBeats(this);
    tickGazes(this);
    tickPets(this, dt);
    tickPigCrates(this, dt);
    tickItems(this);
    this.tickFoes(dt);
    for (const part of this.parts.list) part.tick(dt);
    this.tickLife(dt);
    if ((this.phase as Phase) !== 'floor') return;
    for (const f of this.foes.values()) {
      if (f.dead) { this.foes.delete(f.id); continue; }
      const h = f.hist.length >= HISTORY ? f.hist.shift()! : { t: 0, x: 0, z: 0 };
      h.t = this.now; h.x = f.x; h.z = f.z;
      f.hist.push(h);
    }
    if (this.couch || this.ticks % SNAP_EVERY === 0) this.sendSnapshot();
  }

  private flags(p: Player): number {
    return (p.blocking ? PF.BLOCK : 0) | (p.life === 'down' ? PF.DOWN : 0) | (p.life === 'ghost' ? PF.GHOST : 0) | (p.m.stun > 0 && !(p.skyUntil > this.now) ? PF.STUN : 0)
      | p.fx | (p.mind.hold ? PF.STUCK : 0) | (p.reviving ? PF.REVIVING : 0) | (p.awaySince ? PF.AWAY : 0) | (p.seer ? PF.SEER : 0) | (p.charge >= GUARD.charge ? PF.CHARGED : 0) | (p.lionUntil > this.now ? PF.LION : 0) | (p.beating ? PF.BEAT : 0) | (p.gazing ? PF.GAZE : 0) | (p.life === 'shade' ? PF.SHADE : 0) | (p.dome && p.dome.until > this.now ? PF.DOME : 0) | (p.hiddenUntil > this.now ? PF.HIDDEN : 0) | (p.mirrorUntil > this.now ? PF.MIRROR : 0) | (p.skyUntil > this.now ? PF.SKY : 0) | (p.m.slow > 0 ? PF.SLOW : 0) | (isHen(p.m) ? PF.HEN : 0);
  }
  private snapFoe(f: Foe): SnapEnemy {
    const now = this.now, st = (f.wet > now ? EF.WET : 0) | (f.oiled > now ? EF.OILED : 0) | (f.burn > now ? EF.BURN : 0) | (f.frozen > now ? EF.FROZEN : 0)
      | (f.mark > now ? EF.MARKED : 0) | (f.stun > now ? EF.STUN : 0) | (f.immune ? EF.IMMUNE : 0) | (f.chill > now ? EF.CHILL : 0)
      | (f.groggy > now ? EF.GROGGY : 0) | (f.spawn > now ? EF.SPAWN : 0) | (f.block ? EF.BLOCK : 0) | ((f.frail ?? 1) > 1 ? EF.STRANDED : 0)
      | (f.ai.efx ?? 0) | (f.held ? EF.HELD : 0) | ((f.stone ?? 0) > now && f.frozen > now ? EF.STONE : 0) | ((f.lull ?? 0) > now ? EF.LULL : 0) | ((f.venom ?? 0) > now ? EF.VENOM : 0)
      | ((f.pig ?? 0) > now ? EF.PIG : 0) | ((f.snare ?? 0) > now ? EF.SNARE : 0) | (f.lure && f.lure.until > now ? EF.LURED : 0) | ((f.hen ?? 0) > now ? EF.HEN : 0);
    return [f.id, ENEMY_KINDS.indexOf(f.kind), f.x, f.z, f.yaw, Math.ceil((f.hp / f.mhp) * 1000), st, f.act, Math.round(f.stagger)];
  }
  /** Quái mà người này thấy: cùng cõi; đeo khăn chỉ thấy bóng ẩn; bóng ẩn chỉ hiện với khăn hoặc Mắt Đêm; kẻ đội lốt chỉ lộ với người bị nó đội. */
  private seenFoes(p: Player): Foe[] {
    const out: Foe[] = [], veil = !!(p.fx & PF.VEIL), eye = !!(p.fx & PF.EYE);
    for (const f of this.foes.values()) {
      if (f.dead || this.realmOf(f.room) !== p.realm) continue;
      if (f.kind === 'lurker' ? !veil && !eye : veil) continue;
      out.push(f);
    }
    for (const [id, f] of this.fakes) if (id !== p.id) { const i = out.indexOf(f); if (i >= 0) out.splice(i, 1); }
    return out;
  }
  private sendSnapshot(): void {
    const now = this.now;
    const players: SnapPlayer[] = this.players().map((p) => ({
      id: p.id, cls: p.cls, x: p.m.x, y: p.m.y, z: p.m.z, yaw: p.m.yaw, hp: p.hp, mhp: p.mhp, sh: p.sh, st: this.flags(p),
      el: CLASSES[p.cls].elem ? p.el : undefined, tie: p.tie || undefined, carry: p.carry >= 0 ? this.objs.get(p.carry)?.kind : undefined,
      down: p.life === 'down' ? Math.max(0, p.downUntil - now) : undefined, up: p.life === 'down' && p.revive > 0 ? p.revive : undefined,
      re: p.realm || undefined, ho: p.mind.hold || undefined,
    }));
    /** người khác thấy kẻ đội lốt đứng ở chỗ nó, trạng thái như người thường */
    const masked = players.map((q) => {
      const f = this.fakes.get(q.id);
      return f && !f.dead ? { ...q, x: f.x, z: f.z, yaw: f.yaw, st: (q.st & ~(PF.STUCK | PF.STUN)) | PF.FAKE, re: undefined, ho: undefined } : q;
    });
    const o: ObjState[] = [];
    for (const id of this.dirty) { const d = this.objs.get(id)!; o.push([d.id, d.st, d.v, d.x, d.z]); }
    // kiệu đứng yên thì không gửi lại
    const kieu = this.kieu ? `,"kieu":${json([Math.round(this.kieu.dist * 100) / 100, Math.round(this.kieu.v * 100) / 100])}` : '';
    const objs = (this.lamp ? `,"lamp":${json([this.lamp.x, this.lamp.z, this.lamp.r])}` : '') + (this.raft ? `,"raft":${json([this.raft.dist, this.raft.off, this.raft.end])}` : '') + (this.ball ? `,"ball":${json([this.ball.x, this.ball.z, this.ball.vx, this.ball.vz, this.ball.obj])}` : '') + (kieu !== this.kieuSent ? kieu : '') + (o.length ? `,"o":${json(o)}` : '');
    // phần giống nhau chỉ mã hoá một lần: người, quái và sự kiện khác nhau tuỳ cõi và trò đang dính
    const cache = new Map<string, string>(), once = (k: string, make: () => unknown) => { let s = cache.get(k); if (s === undefined) cache.set(k, (s = json(make()))); return s; };
    const loose = this.events.some((q) => q.realm >= 0 || q.to);
    for (const p of this.host.players.values()) {
      if (!p.out) continue;
      const own = this.fakes.has(p.id) ? p.id : 0, dreams = this.dreams.get(p.id);
      const pl = once(`p${own}`, () => (this.fakes.size ? players.map((q, i) => (q.id === own ? q : masked[i])) : players));
      const e = once(dreams ? `e:${p.id}` : `e${p.realm}|${p.fx & (PF.VEIL | PF.EYE)}|${own}`, () => [...this.seenFoes(p), ...(dreams ?? [])].map((f) => this.snapFoe(f)));
      const ev = this.events.length ? once(loose ? `v:${p.id}` : 'v', () => this.events.filter((q) => (q.to ? q.to === p.id : q.realm < 0 || q.realm === p.realm)).map((q) => q.e)) : '[]';
      const pets = this.pets.length ? once(`a${p.realm}`, () => petSnap(this, p.realm)) : '[]';
      p.out(`{"t":"s","now":${json(now)},"ack":${p.ack},"me":{"m":${fine(p.m)},"cd":${json(p.cd)},"guard":${json(p.guard)},"boons":${json(p.boons)}},"p":${pl},"e":${e}${pets === '[]' ? '' : `,"pets":${pets}`}${objs}${ev === '[]' ? '' : `,"ev":${ev}`}}`);
    }
    this.events = []; this.dirty.clear(); this.kieuSent = kieu;
  }

  /** class đầu tiên chưa ai cầm */
  freeClass(except: Player): ClassId {
    const used = new Set(this.players().filter((p) => p !== except && p.picked).map((p) => p.cls));
    return (Object.keys(CLASSES) as ClassId[]).find((c) => !used.has(c)) ?? 'warrior';
  }
  static knownBoon(id: unknown): id is string { return typeof id === 'string' && Object.hasOwn(BOONS, id); }
}
