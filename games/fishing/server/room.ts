// Phòng chơi chung: đảo, giờ, đàn cá, chuỗi cá, thanh gọi mực, mực khổng lồ, nhiệm vụ chung và bỏ phiếu đi đảo.
import { Room as BaseRoom } from '@hub/core/server/room.ts';
import { isActive } from '../src/sim/active.ts';
import { validWater } from '../src/sim/cast.ts';
import { createClock } from '../src/sim/clock.ts';
import { SPECIES } from '../src/sim/data.ts';
import { makeCatch } from '../src/sim/economy.ts';
import { createGiant } from '../src/sim/giant.ts';
import type { Giant, GiantInput } from '../src/sim/giant.ts';
import { withIsle } from '../src/sim/island.ts';
import { createMissions } from '../src/sim/missions.ts';
import type { Missions } from '../src/sim/missions.ts';
import { createSchool } from '../src/sim/school.ts';
import type { Angler, Clock, FishAgent, IsleId, LegendId, School } from '../src/contracts.ts';
import { CHUM, DT, GIANT, GIFT_R, HELP_R, MAX_PLAYERS, METER, POT, POT_AT, SCOOP_R, STREAK, STRIKE_GRACE, TICK, VOTE_SEC } from '../shared/coop.ts';
import type { ClientMsg, CoopEvent, FishState, GiantState, Job, JobKind, Order, PState, RoomInfo, RoomListing, Shared, Voyage, Zone } from '../shared/coop.ts';
import type { Player } from './player.ts';
import { parseSettings } from './protocol.ts';

/** giây giữ chỗ khi rớt mạng; giây từ lúc quăng trúng tới lúc mắc dây; nới tầm với để bù trễ */
const AWAY = 60, HOOK_DELAY = 1, SLACK = 0.5;
/** giây kéo cùng tối thiểu để được chia dù đã buông; giây lời vợt còn hiệu lực */
const HELP_SEC = 3, SCOOP_TTL = 3;
/** m: vùng mồi nhỏ giấu quanh mồi đang nhử cá ngậm nhẫn, cho nó cắn nhanh */
const RING_CHUM = 2;

const r2 = (v: number) => Math.round(v * 100) / 100;
const fishState = (f: FishAgent): FishState => ({
  id: f.id, species: f.species, cm: f.cm, kg: f.kg, x: r2(f.x), y: r2(f.y), z: r2(f.z), heading: r2(f.heading), speed: r2(f.speed), state: f.state, by: f.by,
});
const giantState = (g: GiantState): GiantState => ({
  ...g, x: r2(g.x), y: r2(g.y), z: r2(g.z), h: r2(g.h), k: r2(g.k), hp: Math.ceil(g.hp * 1000) / 1000, heave: r2(g.heave), left: r2(g.left),
  warn: g.warn && { action: g.warn.action, k: r2(g.warn.k) }, lines: g.lines.map((l) => ({ id: l.id, tension: r2(l.tension), wear: r2(l.wear) })),
});

function jobState(j: Job): Job {
  const ends = r2(j.ends);
  switch (j.k) {
    case 'relay': return { ...j, ends };
    case 'crate': return { ...j, ends, x: r2(j.x), z: r2(j.z), far: r2(j.far), warn: r2(j.warn), lines: j.lines.map((l) => ({ id: l.id, tension: r2(l.tension), wear: r2(l.wear) })) };
    case 'chest': return { ...j, ends, x: r2(j.x), z: r2(j.z), dig: r2(j.dig) };
    default: return { ...j, ends, x: r2(j.x), z: r2(j.z) };
  }
}

export class Room extends BaseRoom<Player> {
  isle: IsleId;
  school: School;
  readonly env: Clock;
  meter = 0; streak = 0; streakEnds = 0; private lastBy = 0;
  chum: Zone | null = null;
  giant: Giant | null = null;
  voyage: Voyage | null = null;
  private rng: () => number;
  private events: CoopEvent[] = [];
  private beat = 0;
  readonly missions: Missions;
  /** vùng mồi chung đang là của việc 'đàn cá về' */ private rushing = false;

  constructor(code: string, clock: { now: number }, settings: unknown = {}, rng: () => number = Math.random) {
    super(code, clock, { maxPlayers: MAX_PLAYERS, awayGrace: AWAY, awayGraceLobby: AWAY, resync: TICK * 2 });
    const s = parseSettings(settings);
    this.rng = rng;
    this.isle = s.isle;
    this.env = createClock(rng, s);
    this.school = createSchool(rng);
    this.missions = createMissions(rng, clock, (e) => this.mission(e), () => this.here());
  }
  /** đơn đang làm (missions ẩn nó khi còn một mình); đơn nạp lại đang chờ đủ người; còn lại bao nhiêu giây */
  private order: Order | null = null;
  private parked: (Order & { left: number }) | null = null;

  private mission(e: CoopEvent): void {
    if (e.e === 'order' && e.k === 'new') {
      const o = this.missions.order!, was = this.parked;
      this.order = o; this.parked = null;
      // đơn dở từ trước khi khởi động lại: đè lên đơn vừa mở, không báo là đơn mới
      if (was) { Object.assign(o, { lines: was.lines, by: was.by, reward: was.reward, ends: this.clock.now + was.left }); return; }
    } else if (e.e === 'order' && (e.k === 'done' || e.k === 'late')) {
      if (e.k === 'done') this.record('order', { isle: this.isle }, e.share.flatMap((id) => {
        const p = this.players.get(id);
        return p ? [{ p, result: { coins: e.coins, helped: !!this.order?.by.includes(id) } }] : [];
      }));
      this.order = null;
    }
    this.events.push(e);
  }
  save(): unknown {
    const { hour, day, weather } = this.env.env, o = this.order;
    return {
      ...(super.save() as object), isle: this.isle, hour, day, weather, meter: this.meter, streak: this.streak, streakEnds: this.streakEnds, lastBy: this.lastBy,
      order: o ? { ...o, left: o.ends - this.clock.now } : this.parked, pot: this.missions.pot,
    };
  }
  /** Việc bất chợt, mực và trận kéo dở thì bỏ. */
  restore(v: unknown): void {
    super.restore(v);
    const s = v as { isle?: unknown; hour?: unknown; day?: unknown; weather?: unknown; meter?: number; streak?: number; streakEnds?: number; lastBy?: number; order?: Order & { left: number }; pot?: Missions['pot'] };
    const set = parseSettings(s);
    this.isle = set.isle;
    Object.assign(this.env.env, createClock(this.rng, set).env);
    const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
    this.meter = n(s.meter); this.streak = n(s.streak); this.streakEnds = n(s.streakEnds); this.lastBy = n(s.lastBy);
    if (s.order && Array.isArray(s.order.lines) && Array.isArray(s.order.by) && s.order.left > 0) this.parked = s.order;
    if (s.pot && Array.isArray(s.pot.by) && Array.isArray(s.pot.kinds)) Object.assign(this.missions.pot, { by: s.pot.by, kinds: s.pot.kinds, cool: n(s.pot.cool) });
  }

  // Vào là chơi, không có trận
  get running(): boolean { return true; }
  start(): void {}
  stop(): void {}
  abort(): void { this.reset(); }
  protected applySettings(): void {}
  protected entering(p: Player): void { p.pose = null; p.legends = []; p.luck = false; p.idle(); }
  protected joined(p: Player): void { this.snapshot(p, true); }
  protected removed(p: Player): void { this.drop(p); }
  resume(p: Player): void { this.drop(p); this.snapshot(p, true); }
  info(): RoomInfo { return { ...super.info(), isle: this.isle }; }
  listing(): RoomListing { return { ...super.listing(), isle: this.isle }; }

  private here(): Player[] { return [...this.players.values()].filter((p) => !p.awaySince); }

  /** Người đi hoặc rớt mạng: bỏ mồi, cá mắc câu coi như sổng, gỡ dây khỏi mực. */
  private drop(p: Player): void {
    if (p.fight) this.lose(p, 'escaped');
    this.giant?.leave(p.id);
    this.missions.leave(p.id);
    p.idle();
  }
  private lose(p: Player, res: 'snapped' | 'escaped'): void {
    const f = this.school.agents.find((a) => a.id === p.fight!.fish);
    p.fight = null;
    if (!f) return;
    this.events.push({ e: 'lost', by: p.id, res, species: f.species });
    this.school.release(f.id, true);
  }
  private helping(q: Player, p: Player): boolean {
    const a = q.pose, b = p.pose;
    return q !== p && !q.awaySince && !q.fight && !!a && !!b && a.help === p.id && Math.hypot(a.x - b.x, a.z - b.z) <= HELP_R + SLACK;
  }
  private land(p: Player, net: number): void {
    const fight = p.fight!, f = this.school.agents.find((a) => a.id === fight.fish);
    p.fight = null;
    if (!f) return;
    // Người vợt chỉ tính khi server đã thấy cú vợt đó
    const netted = fight.scoop?.from === net && this.clock.now - fight.scoop.at <= SCOOP_TTL && this.players.has(net) ? net : 0;
    const share = this.here().filter((q) => q !== p && (q.id === netted || this.helping(q, p) || (fight.help.get(q.id) ?? 0) >= HELP_SEC - 1e-6)).map((q) => q.id);
    const c = makeCatch(f), now = this.clock.now, live = now < this.streakEnds;
    // Câu nối tiếp của người khác, hoặc có người giúp: tăng một bậc
    if (share.length || (live && this.lastBy !== p.id)) {
      this.streak = Math.min(STREAK.max, (live ? this.streak : 0) + 1);
      this.streakEnds = now + STREAK.sec; this.lastBy = p.id;
    } else if (!live) { this.streak = 0; this.streakEnds = now + STREAK.sec; this.lastBy = p.id; }
    this.fill(METER.fish + METER.streak * this.streak);
    this.events.push({ e: 'landed', by: p.id, c, share, net: netted, streak: this.streak, bonus: Math.round(c.value * STREAK.bonus * this.streak) });
    this.school.release(f.id, false);
    this.missions.landed(p.id, share, c, this.env.env.night > 0.5);
  }
  /** Chỉ đầy được khi có từ 2 người; đang có mực thì không tính. */
  private fill(v: number): void {
    if (!this.giant) this.meter = Math.min(this.here().length >= 2 ? 1 : 0.95, this.meter + v);
  }
  private sail(isle: IsleId): void {
    for (const p of this.players.values()) { if (p.fight) this.lose(p, 'escaped'); p.idle(); }
    if (this.giant) { this.giant = null; this.meter = 0; }
    this.isle = isle; this.chum = null; this.rushing = false;
    this.missions.reset();
    this.order = this.parked = null;
    this.school = createSchool(this.rng);
  }
  private reset(): void {
    for (const p of this.players.values()) p.idle();
    this.school = createSchool(this.rng);
    this.chum = null; this.giant = null; this.voyage = null; this.meter = 0; this.rushing = false;
    this.missions.reset(true);
    this.order = this.parked = null;
  }
  /** Vùng mồi của đàn cá: 'đàn cá về' dùng luôn vùng mồi chung; đang nhử cá ngậm nhẫn thì đè một vùng nhỏ không ai thấy. */
  private bait(): void {
    const j = this.missions.job;
    // quá giờ mà còn người đang kéo thì vùng cá vẫn còn
    if (j?.k === 'rush') { this.rushing = true; this.chum = { x: j.x, z: j.z, left: Math.max(1, j.ends - this.clock.now) }; }
    else if (this.rushing) { this.rushing = false; this.chum = null; }
    const lure = j?.k === 'ring' && this.players.get(j.by)?.lure, c = this.chum;
    this.school.setChum(lure ? { x: lure.x, z: lure.z, r: RING_CHUM } : c && { x: c.x, z: c.z, r: CHUM.r });
  }
  private vote(): void {
    const v = this.voyage;
    if (!v) return;
    const on = this.here(), all = on.length > 0 && on.every((p) => v.yes.includes(p.id));
    if (!all && this.clock.now < v.ends) return;
    this.voyage = null;
    this.events.push({ e: 'voyage', k: all ? 'go' : 'cancel', isle: v.isle, by: v.by });
    if (all) { this.sail(v.isle); this.changed(); }
  }

  handle(p: Player, msg: { t: string }): void {
    withIsle(this.isle, () => this.act(p, msg as ClientMsg));
  }
  private act(p: Player, m: ClientMsg): void {
    const now = this.clock.now;
    switch (m.t) {
      case 'me': p.pose = m.p; p.legends = m.legends; p.luck = m.luck; break;
      case 'cast': {
        if (p.fight || !p.pose || !validWater(m.x, m.z)) break;
        this.events.push({ e: 'splash', id: p.id, x: r2(m.x), z: r2(m.z), power: 0.4 });
        this.school.splash(m.x, m.z);
        const g = this.giant?.state;
        const crate = this.missions.cast(p.id, m.x, m.z);
        // Mồi trong vòng quanh mực hoặc thùng hàng: đàn cá bỏ qua, lát nữa mắc dây
        if (crate || (g && Math.hypot(m.x - g.x, m.z - g.z) <= GIANT.castR)) { p.lure = null; p.hookAt = now + HOOK_DELAY; }
        else { p.lure = { x: m.x, z: m.z, bait: m.bait }; p.hookAt = 0; }
        break;
      }
      case 'reel': p.lure = null; p.hookAt = 0; this.giant?.leave(p.id); this.missions.leave(p.id); break;
      case 'twitch':
        for (const e of this.school.twitch(p.id)) this.events.push({ e: e.type, by: e.by, fish: fishState(e.fish) });
        break;
      case 'strike': {
        if (p.fight) break;
        const early = this.school.agents.some((a) => a.by === p.id && (a.state === 'approach' || a.state === 'nibble'));
        const f = this.school.strike(p.id, STRIKE_GRACE);
        if (f) {
          p.fight = { fish: f.id, help: new Map(), scoop: null }; p.lure = null;
          this.events.push({ e: 'hooked', by: p.id, fish: fishState(f) });
        } else if (early) this.events.push({ e: 'early', by: p.id });
        break;
      }
      case 'end':
        if (p.fight?.fish !== m.fish) break;
        if (m.res === 'landed') this.land(p, m.net); else this.lose(p, m.res);
        break;
      case 'scoop': {
        const q = this.players.get(m.to), f = q?.fight && this.school.agents.find((a) => a.id === q.fight!.fish);
        if (!q || q === p || !f || !p.pose || Math.hypot(p.pose.x - f.x, p.pose.z - f.z) > SCOOP_R + SLACK) break;
        q.fight!.scoop = { from: p.id, at: now };
        this.events.push({ e: 'scoop', from: p.id, to: q.id });
        break;
      }
      case 'missed':
        if (p.fight?.scoop?.from !== m.from) break;
        p.fight.scoop = null;
        this.events.push({ e: 'scoopMiss', from: m.from, to: p.id });
        break;
      case 'chum':
        if (!validWater(m.x, m.z) || this.missions.job?.k === 'rush') break;
        this.chum = { x: m.x, z: m.z, left: CHUM.sec };
        this.school.setChum({ x: m.x, z: m.z, r: CHUM.r });
        this.fill(METER.chum);
        this.events.push({ e: 'chum', id: p.id, x: r2(m.x), z: r2(m.z) });
        break;
      case 'pot':
        if (p.pose && Math.hypot(p.pose.x - POT_AT.x, p.pose.z - POT_AT.z) <= POT.r + SLACK) this.missions.addPot(p.id, m.species);
        break;
      case 'gift': {
        const q = this.players.get(m.to);
        if (q && q !== p && !q.awaySince && p.pose && q.pose && Math.hypot(p.pose.x - q.pose.x, p.pose.z - q.pose.z) <= GIFT_R + SLACK)
          this.events.push({ e: 'gift', from: p.id, to: q.id, c: m.c });
        break;
      }
      case 'point': this.events.push({ e: 'point', id: p.id, x: r2(m.x), z: r2(m.z) }); break;
      case 'emote': this.events.push({ e: 'emote', id: p.id, n: m.n }); break;
      case 'sail':
        if (this.voyage || m.isle === this.isle) break;
        this.voyage = { isle: m.isle, by: p.id, yes: [p.id], ends: now + VOTE_SEC };
        this.events.push({ e: 'voyage', k: 'ask', isle: m.isle, by: p.id });
        break;
      case 'vote': {
        const v = this.voyage;
        if (!v) break;
        if (m.on) { if (!v.yes.includes(p.id)) v.yes.push(p.id); }
        else { this.voyage = null; this.events.push({ e: 'voyage', k: 'cancel', isle: v.isle, by: p.id }); }
        break;
      }
      case 'chat':
        // Lệnh thử máy, chỉ khi bật biến môi trường: gọi mực, mở việc, xong đơn, nguội nồi
        // Cloudflare không có biến này nên mặc định tắt
        if (!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.COOP_DEV || !this.cheat(m.text)) super.handle(p, m);
        break;
      default: super.handle(p, m);
    }
  }

  private cheat(text: string): boolean {
    const job = /^\/viec (rush|relay|crate|ring|chest)$/.exec(text)?.[1] as JobKind | undefined;
    if (text === '/muc') this.meter = 1;
    else if (job) { if (!this.giant) { this.missions.start(job); this.bait(); } }
    else if (text === '/don') this.missions.finishOrder();
    else if (text === '/noi') this.missions.cool();
    else return false;
    return true;
  }

  protected step(): void {
    this.vote();
    withIsle(this.isle, () => this.sim());
  }
  private sim(): void {
    for (const p of this.players.values()) if (p.awaySince && (p.fight || p.lure || p.hookAt || p.pose?.help || this.giant?.state.lines.some((l) => l.id === p.id))) this.drop(p);
    for (const e of this.env.update(DT)) if (e === 'thunder') this.events.push({ e: 'thunder' });

    const online = this.here(), anglers: Angler[] = [];
    for (const p of online) {
      if (!p.pose) continue;
      anglers.push({ id: p.id, x: p.pose.x, z: p.pose.z, lure: p.lure, luck: p.luck ? 1 : 0 });
      const fight = p.fight;
      if (!fight) continue;
      // Cá mắc câu nằm đúng chỗ máy của chủ nó tính
      const f = this.school.agents.find((a) => a.id === fight.fish), at = p.pose.f;
      if (f && at && at.fish === f.id) { f.x = at.x; f.y = at.y; f.z = at.z; f.heading = at.h; }
      for (const q of online) if (this.helping(q, p)) fight.help.set(q.id, (fight.help.get(q.id) ?? 0) + DT);
    }
    if (this.chum && (this.chum.left -= DT) <= 0) this.chum = null;
    this.missions.step(DT, !!this.giant || this.meter >= 1);
    this.bait();
    for (const e of this.school.update(DT, anglers, this.env.env, this.legend(online), false)) this.events.push({ e: e.type, by: e.by, fish: fishState(e.fish) });
    this.squid(online);

    this.beat++;
    for (const p of online) this.snapshot(p, this.beat % 2 === 0);
    if (this.events.length) { this.broadcast({ t: 'ev', l: this.events }); this.events = []; }
  }
  /** Huyền thoại của đảo, đúng giờ đúng trời và có người đủ điều kiện gặp. */
  private legend(online: Player[]): LegendId | null {
    for (const p of online) for (const id of p.legends) if (isActive(SPECIES[id], this.env.env, this.isle)) return id;
    return null;
  }
  private squid(online: Player[]): void {
    const say = (k: 'near' | 'hook' | 'snap' | 'phase' | 'win' | 'gone', id = 0, share: number[] = []) => this.events.push({ e: 'giant', k, id, share });
    if (!this.giant) {
      // Dây vào thùng hàng; thùng không còn thì lời hẹn mắc dây cũng bỏ
      if (!this.giant) for (const p of online) if (p.hookAt && this.clock.now >= p.hookAt) { p.hookAt = 0; if (!p.fight) this.missions.hook(p.id); }
      // Đang có việc thì mực chờ việc xong mới nổi
      if (this.meter < 1 || online.length < 2 || this.missions.job) return;
      this.giant = createGiant(GIANT.spot, this.rng, online.length, this.isle);
      say('near');
    }
    const g = this.giant, inputs = new Map<number, GiantInput>();
    for (const p of online) {
      if (p.hookAt && this.clock.now >= p.hookAt) { p.hookAt = 0; if (!p.fight && g.join(p.id)) say('hook', p.id); }
      if (p.pose?.k === 'giant') inputs.set(p.id, p.pose);
    }
    for (const e of g.step(DT, inputs)) {
      const share = e.k === 'win' ? [...g.veterans].filter((id) => this.players.has(id)) : [];
      say(e.k, e.id, share);
      if (e.k === 'win') this.record('giant', { isle: this.isle }, share.map((id) => ({ p: this.players.get(id)!, result: {} })));
      if (e.k === 'win' || e.k === 'gone') { this.giant = null; this.meter = 0; for (const p of this.players.values()) p.hookAt = 0; }
    }
  }

  private shared(): Shared {
    const o = this.school.omen, c = this.chum;
    return {
      isle: this.isle, hour: Math.round(this.env.env.hour * 1000) / 1000, day: this.env.env.day, weather: this.env.env.weather,
      legend: o && { id: o.id, x: o.x, z: o.z, k: r2(o.k) }, meter: r2(this.meter), streak: this.clock.now < this.streakEnds ? this.streak : 0, streakEnds: r2(this.streakEnds),
      chum: c && { x: r2(c.x), z: r2(c.z), left: r2(c.left) }, giant: this.giant && giantState(this.giant.state), voyage: this.voyage,
      ...this.missionState(),
    };
  }
  private missionState(): Pick<Shared, 'order' | 'job' | 'pot'> {
    const { order, job, pot } = this.missions;
    return {
      order: order && { ...order, ends: r2(order.ends), lines: order.lines.map((l) => ({ ...l })) },
      job: job && jobState(job), pot: { by: pot.by, kinds: pot.kinds, cool: r2(pot.cool) },
    };
  }
  private snapshot(to: Player, fish: boolean): void {
    if (!to.out) return;
    const p: PState[] = [];
    for (const q of this.players.values()) {
      const s = q.pose;
      if (!s) continue;
      p.push({ ...s, id: q.id, x: r2(s.x), y: r2(s.y), z: r2(s.z), yaw: r2(s.yaw), pitch: r2(s.pitch), v: r2(s.v) });
    }
    to.out(JSON.stringify({ t: 's', now: this.clock.now, p, ...(fish ? { f: this.school.agents.map(fishState) } : {}), w: this.shared() }));
  }
}
