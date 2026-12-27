// Trại và hành trình: ngày giờ, bão, đợt tấn công, mạch, kho, công trình, vườn, đồ đặt, đồ rơi, khiên, ngủ, hâm máy. Sửa thẳng CampState.
import { BODY, BOOM, DAY, DT, HOP, HOURS, LAMP, LAUNCH, MOVE, PACK, RAID, SHIELD, STORM, TEAM_DIG, VITALS } from '../shared/config.ts';
import { CROP, itemIndex, N_ITEMS, NODES, SITES, TOOLS, UPGRADES } from '../shared/data.ts';
import type { ItemId, SiteId } from '../shared/data.ts';
import { CAMP_R, freshNodes } from '../shared/map.ts';
import { built, dynamicSolids, nightOf } from '../shared/state.ts';
import { needOf, packSize, partsIn, seedOf } from '../shared/use.ts';
import type { CampState, SaveData, Stats, V2, V3 } from '../shared/types.ts';
import type { Game } from './game.ts';
import { newJourney } from './protocol.ts';
import type { Player } from './player.ts';

/** đi vào trong chừng này mét thì tự nhặt; người vừa ném ra phải chờ */
const PICK = 1, REPICK = 1.5;
/** đồ đặt cách trước mặt; số đống đồ rơi tối đa */
const AHEAD = 1.4, MAX_DROPS = 80;
/** kho giấu */
const CACHE: [ItemId, number][] = [['crystal', 3], ['gel', 3], ['boom', 1]];
const zero = () => Array<number>(N_ITEMS).fill(0);

/** phần chạy giờ của riêng server, không gửi xuống */
export interface Plan {
  journey: string; names: string[]; won: boolean; stats: Stats;
  /** hôm nay: còn bão chờ tới, đợt tấn công đã báo, đã thả */ storm: boolean; warned: boolean; raided: boolean;
}

export function freshState(g: Game): CampState {
  return {
    place: g.world.map.place, day: 1, clock: HOURS.first, at: g.now, storm: null, raid: 0, stock: zero(), nodes: freshNodes(g.world.map),
    sites: SITES.map(() => ({ got: zero(), done: 0 })), plots: g.world.map.plots.map(() => ({ k: -1, g: 0 })), ups: 0, rocks: 0, caches: 0,
    laid: [], drops: [], shield: 0, beds: [], seats: [], launch: 0, left: 0, ship: null,
  };
}
export const freshPlan = (): Plan => ({ journey: newJourney(), names: [], won: false, stats: { sec: 0, kills: 0, mined: 0, downs: 0, carried: 0 }, storm: false, warned: false, raided: false });

export class Camp {
  s: CampState;
  plan = freshPlan();
  dirty = true;
  /** cần gửi bản lưu ở cuối tick */ saveDue = false;
  private g: Game;
  private ids = 1;
  private team = new Map<number, number>();
  private diggers = new Map<number, Map<number, number>>();
  private mine = new Map<number, { by: number; until: number }>();
  private booms: { at: V3; t: number; by: number }[] = [];
  private stormOn = false;
  private raidOn = false;
  private night = 0;
  constructor(g: Game) { this.g = g; this.s = freshState(g); }

  get power(): boolean { return !!this.g.loads[0]?.docked; }
  private on(id: SiteId): boolean { return built(this.s, id); }
  /** cập nhật vật cản và nấm cho World */
  sync(): void {
    this.g.world.setDynamic(dynamicSolids(this.g.world.map, this.s));
    this.g.world.setHops(this.s.laid.filter((l) => l.k === 'hop'));
    this.dirty = true;
  }
  lamps(): V2[] { return this.s.laid.filter((l) => l.k === 'lamp'); }
  shieldUp(): void {
    if (!this.on('shield') || !this.power) return;
    if (!this.s.shield) this.g.ev({ e: 'shield', k: 'up' });
    this.s.shield = SHIELD.hp; this.dirty = true;
  }
  biteShield(n: number): void {
    if (!this.s.shield) return;
    this.s.shield = Math.max(0, this.s.shield - n); this.dirty = true;
    if (!this.s.shield) this.g.ev({ e: 'shield', k: 'down' });
  }

  // ── đồ ──
  private room(p: Player): number { return PACK - packSize(p.pack); }
  /** bỏ vào ba lô, thừa thì rơi dưới chân */
  give(p: Player, k: number, n: number): void {
    const got = Math.min(n, this.room(p));
    if (got) { p.pack[k] += got; this.g.ev({ e: 'got', id: p.id, k, n: got, at: { x: p.m.x, z: p.m.z } }); if (!this.room(p)) this.g.ev({ e: 'full', id: p.id }); }
    if (n > got) this.spill(p.m, k, n - got);
  }
  spill(at: V2, k: number, n: number, by = 0): void {
    const d = this.s.drops.find((q) => q.k === k && Math.hypot(q.x - at.x, q.z - at.z) < 0.6);
    const id = d?.id ?? this.ids++;
    if (d) d.n += n; else this.s.drops.push({ id, k, n, x: at.x, z: at.z });
    if (by) this.mine.set(id, { by, until: this.g.now + REPICK });
    if (this.s.drops.length > MAX_DROPS) this.s.drops.shift();
    this.dirty = true;
  }
  steal(n: number): { k: number; n: number } | null {
    const kinds = this.s.stock.flatMap((c, k) => (c > 0 ? [k] : []));
    if (!kinds.length) return null;
    const k = kinds[Math.floor(this.g.rand() * kinds.length)], got = Math.min(n, this.s.stock[k]);
    this.s.stock[k] -= got; this.dirty = true;
    return { k, n: got };
  }
  private pickup(): void {
    for (const p of this.g.players()) {
      if (!p.active || p.bot) continue;
      for (let i = this.s.drops.length - 1; i >= 0; i--) {
        const d = this.s.drops[i], own = this.mine.get(d.id), room = this.room(p);
        if (!room || Math.hypot(d.x - p.m.x, d.z - p.m.z) > PICK || Math.abs(p.m.y - this.g.world.map.height(d.x, d.z)) > 2 || own && own.by === p.id && this.g.now < own.until) continue;
        const n = Math.min(d.n, room);
        if (!(d.n -= n)) { this.s.drops.splice(i, 1); this.mine.delete(d.id); }
        this.give(p, d.k, n); this.dirty = true;
      }
    }
  }
  toss(p: Player, k: number, n: number): void {
    const got = Math.min(n, p.pack[k]);
    if (!got || p.down) return;
    p.pack[k] -= got;
    this.spill({ x: p.m.x + Math.sin(p.m.yaw) * 1.2, z: p.m.z + Math.cos(p.m.yaw) * 1.2 }, k, got, p.id);
  }
  craft(p: Player, i: number): void {
    const u = UPGRADES[i], b = this.g.world.map.sites.bench;
    if (!u || p.down || !this.on('bench') || this.s.ups & (1 << i) || Math.hypot(p.m.x - b.x, p.m.z - b.z) > b.rad + 3) return;
    const cost = Object.entries(u.cost).map(([id, n]) => [itemIndex(id as ItemId), n] as const);
    if (cost.some(([k, n]) => p.pack[k] + this.s.stock[k] < n)) return;
    for (const [k, n] of cost) { const own = Math.min(n, p.pack[k]); p.pack[k] -= own; this.s.stock[k] -= n - own; }
    this.s.ups |= 1 << i; this.dirty = this.saveDue = true;
    this.g.ev({ e: 'made', up: i, id: p.id });
  }
  item(p: Player, i: number, yaw: number, pit: number): void {
    const id = TOOLS[i], k = itemIndex(id), w = this.g.world, m = p.m;
    if (!p.pack[k] || !p.active || this.g.busy(p) || this.s.place !== 'reu') return;
    if (id === 'berry') {
      p.hp = Math.min(VITALS.max, p.hp + VITALS.berryHp); p.o2 = Math.min(VITALS.max, p.o2 + VITALS.berryO2);
      this.g.ev({ e: 'eat', id: p.id });
    } else if (id === 'boom') {
      const from = { x: m.x, y: m.y + BODY.muzzle, z: m.z }, at = { ...from };
      let vx = Math.sin(yaw) * Math.cos(pit) * BOOM.speed, vy = Math.sin(pit) * BOOM.speed, vz = Math.cos(yaw) * Math.cos(pit) * BOOM.speed;
      for (let t = 0; t < BOOM.fuse; t += DT) {
        vy -= MOVE.gravity * DT;
        const l = Math.hypot(vx, vy, vz), d = { x: vx / l, y: vy / l, z: vz / l };
        // trúng đất hay vật thì nằm lại đó
        if (w.rayGround(at, d, l * DT) < l * DT - 1e-6) break;
        at.x += vx * DT; at.y += vy * DT; at.z += vz * DT;
      }
      this.booms.push({ at, t: BOOM.fuse, by: p.id });
      this.g.ev({ e: 'toss', id: p.id, from, to: { ...at }, for: BOOM.fuse });
    } else {
      const x = m.x + Math.sin(yaw) * AHEAD, z = m.z + Math.cos(yaw) * AHEAD, ground = w.map.height(x, z);
      if (w.near(x, z).some((c) => c.top > ground + 0.2 && Math.hypot(x - c.x, z - c.z) < c.r + 0.4)) return;
      const max = id === 'hop' ? HOP.max : LAMP.max, same = this.s.laid.filter((l) => l.k === id);
      if (same.length >= max) this.s.laid.splice(this.s.laid.indexOf(same[0]), 1);
      this.s.laid.push({ id: this.ids++, k: id as 'hop' | 'lamp', x, z, until: id === 'hop' ? 1e12 : this.g.now + LAMP.life * DAY });
      this.g.ev({ e: 'lay', id: p.id, k: id as 'hop' | 'lamp', x, z });
    }
    p.pack[k]--;
    this.sync();
  }
  pool(at: V2, sec: number): void { this.s.laid.push({ id: this.ids++, k: 'pool', x: at.x, z: at.z, until: this.g.now + sec }); this.dirty = true; }
  private explode(at: V3, by: number): void {
    this.g.ev({ e: 'boom', at });
    this.g.world.map.rocks.forEach((r, i) => {
      if (this.s.rocks & (1 << i) || Math.hypot(r.x - at.x, r.z - at.z) > BOOM.r + r.r) return;
      this.s.rocks |= 1 << i; this.g.ev({ e: 'rock', i });
    });
    this.g.foes.blast(at, BOOM.r, BOOM.dmg, by);
    for (const p of this.g.players()) {
      const dx = p.m.x - at.x, dz = p.m.z - at.z, d = Math.hypot(dx, dz);
      if (!p.active || d > BOOM.r || Math.abs(p.m.y - at.y) > BOOM.r) continue;
      p.m.vx += (dx / (d || 1)) * BOOM.knock; p.m.vz += (dz / (d || 1)) * BOOM.knock; p.m.vy = BOOM.knock * 0.6; p.m.air = 1; p.m.stun = 0.3;
      this.g.hurt(p, BOOM.self, 0);
    }
    this.sync();
  }

  // ── việc của phím E ──
  bed(p: Player): void { this.toggle(this.s.beds, p.id); }
  seat(p: Player): void { this.toggle(this.s.seats, p.id); }
  private toggle(l: number[], id: number): void { const i = l.indexOf(id); if (i < 0) l.push(id); else l.splice(i, 1); this.dirty = true; }
  /** đứng dậy, rời ghế */
  rise(id: number): void { for (const l of [this.s.beds, this.s.seats]) if (l.includes(id)) this.toggle(l, id); }
  store(p: Player): void {
    let n = 0;
    for (let k = 0; k < N_ITEMS; k++) if (TOOLS.every((t) => itemIndex(t) !== k)) { n += p.pack[k]; this.s.stock[k] += p.pack[k]; p.pack[k] = 0; }
    if (n) { this.dirty = true; this.g.ev({ e: 'store', id: p.id, n }); return; }
    // không có gì để cất: lấy mỗi loại đồ dùng một món, hết chỗ thì dừng
    for (const t of TOOLS) {
      const k = itemIndex(t);
      if (!this.s.stock[k] || !this.room(p)) continue;
      this.s.stock[k]--; this.dirty = true;
      this.give(p, k, 1);
    }
  }
  cache(i: number, p: Player): void {
    this.s.caches |= 1 << i; this.dirty = true;
    this.g.ev({ e: 'cache', i });
    for (const [id, n] of CACHE) this.give(p, itemIndex(id), n);
  }
  /** giây một nhát đào: hai người cùng mạch thì nhanh hơn */
  digRate(p: Player, i: number): number {
    // nhớ ai vừa đào mạch nào: người kia xong trước trong cùng tick vẫn tính là đào chung
    let l = this.diggers.get(i);
    if (!l) this.diggers.set(i, (l = new Map()));
    l.set(p.id, this.g.now);
    return [...l].some(([id, at]) => id !== p.id && this.g.now - at < 0.1) ? TEAM_DIG : 1;
  }
  dig(i: number, p: Player): void {
    const n = this.g.world.map.nodes[i], k = itemIndex(NODES.find((d) => d.id === n.k)!.item), left = Number(this.s.nodes[i]);
    if (!left) return;
    this.s.nodes = this.s.nodes.slice(0, i) + (left - 1) + this.s.nodes.slice(i + 1); this.dirty = true;
    let got = 1;
    if (this.digRate(p, i) > 1) { const c = (this.team.get(i) ?? 0) + 1; this.team.set(i, c % 3); if (c === 3) got++; }
    got = Math.min(got, this.room(p));
    this.plan.stats.mined += got;
    this.give(p, k, got);
  }
  put(i: number, p: Player): void {
    const need = needOf(this.s, i), camp = Math.hypot(p.m.x, p.m.z) <= CAMP_R;
    let k = need.findIndex((n, j) => n && p.pack[j] > 0);
    if (k >= 0) p.pack[k]--;
    else if (camp && (k = need.findIndex((n, j) => n && this.s.stock[j] > 0)) >= 0) this.s.stock[k]--;
    else return;
    this.s.sites[i].got[k]++; this.dirty = true;
    this.g.ev({ e: 'put', site: i, k, id: p.id });
    if (needOf(this.s, i).some(Boolean)) return;
    this.s.sites[i].done = 1; this.saveDue = true;
    this.g.ev({ e: 'built', site: i });
    if (SITES[i].id === 'shield') this.shieldUp();
    this.sync();
  }
  plot(i: number, p: Player): void {
    const pl = this.s.plots[i];
    if (pl.k < 0) {
      const k = seedOf(p.pack);
      if (k < 0) return;
      p.pack[k]--; pl.k = k; pl.g = 0;
      this.g.ev({ e: 'plant', plot: i });
    } else if (pl.g >= 1) {
      const k = pl.k;
      pl.k = -1; pl.g = 0;
      this.g.ev({ e: 'pick', plot: i, id: p.id });
      this.give(p, k, CROP.yield);
    }
    this.dirty = true;
  }
  mend(): void {
    if (!this.power || !this.on('shield')) return;
    if (!this.s.shield) this.g.ev({ e: 'shield', k: 'up' });
    this.s.shield = Math.min(SHIELD.hp, this.s.shield + SHIELD.mend * DT); this.dirty = true;
  }
  private wave(boss: boolean): void {
    const mates = this.g.players().filter((p) => !p.bot && !p.awaySince).length;
    const n = Math.min(RAID.max, RAID.base + RAID.perDay * Math.max(0, this.s.day - RAID.from) + RAID.perMate * Math.max(0, mates - 1));
    this.g.foes.raid(n, boss);
    this.raidOn = true; this.s.raid = this.g.foes.raiders; this.dirty = true;
    this.g.ev({ e: 'raid', k: 'start', boss });
  }
  lever(): void {
    if (this.s.launch || !partsIn(this.g.loads) || !this.on('fuel')) return;
    this.s.launch = 1; this.s.left = LAUNCH.warm; this.s.beds = [];
    this.wave(true);
  }
  /** mọi người gục giữa đợt tấn công: mất nửa kho, đợt đó tan. Hành trình còn nguyên. */
  rout(): boolean {
    const on = this.g.players().filter((p) => !p.awaySince);
    if (!this.raidOn && this.s.launch !== 1 || !on.length || on.some((p) => !p.down)) return false;
    this.s.stock = this.s.stock.map((n) => n - Math.floor(n / 2));
    this.g.foes.reset();
    this.raidOn = false; this.s.raid = 0; this.dirty = true;
    if (this.s.launch === 1) this.s.launch = 0;
    this.g.ev({ e: 'raid', k: 'end', boss: false });
    return true;
  }

  // ── ngày giờ ──
  /** quyết định bão hôm nay */
  dawn(): void {
    const day = this.s.day;
    this.plan.storm = (day === STORM.day || day > STORM.day && this.g.rand() < STORM.chance) && this.s.clock < STORM.clock;
    this.plan.warned = false; this.plan.raided = day < RAID.from || this.s.clock >= RAID.clock;
  }
  private grow(sec: number, rain: boolean): void {
    for (const pl of this.s.plots) {
      if (pl.k < 0 || pl.g >= 1) continue;
      const was = pl.g;
      pl.g = Math.min(1, pl.g + (sec * (rain ? CROP.rain : 1)) / (CROP.days * DAY));
      if (pl.g >= 1 || Math.floor(pl.g * 20) !== Math.floor(was * 20)) this.dirty = true;
    }
  }
  private newDay(slept: boolean): void {
    const s = this.s;
    if (slept) {
      const skip = (1 - s.clock) * DAY;
      this.grow(skip, false);
      for (const l of s.laid) if (l.k === 'lamp') l.until -= skip;
      for (const p of this.g.players()) if (!p.awaySince) { const at = { m: p.m }; p.refill(); p.m = at.m; }
    }
    s.day++; s.clock = 0; s.beds = []; s.storm = null; this.stormOn = false;
    const fresh = freshNodes(this.g.world.map);
    s.nodes = [...s.nodes].map((c, i) => (NODES.find((d) => d.id === this.g.world.map.nodes[i].k)!.daily ? fresh[i] : c)).join('');
    this.g.ev({ e: 'day', day: s.day });
    this.shieldUp(); this.dawn(); this.sync();
    this.saveDue = true;
  }
  private weather(): void {
    const s = this.s, now = this.g.now;
    const warn = STORM.warn * (this.on('radar') && this.power ? 2 : 1);
    if (this.plan.storm && !this.plan.warned && s.clock >= STORM.clock - warn / DAY) {
      this.plan.warned = true;
      s.storm = { at: now + warn, until: now + warn + STORM.sec }; this.dirty = true;
      this.g.ev({ e: 'storm', k: 'warn' });
    }
    if (!s.storm) return;
    if (!this.stormOn && now >= s.storm.at) { this.stormOn = true; this.dirty = true; this.g.ev({ e: 'storm', k: 'start' }); }
    if (now >= s.storm.until) { s.storm = null; this.stormOn = this.plan.storm = false; this.dirty = true; this.g.ev({ e: 'storm', k: 'end' }); }
  }
  get storming(): boolean { return this.stormOn; }

  tick(): void {
    const s = this.s, launching = s.launch === 1 || s.launch === 2;
    if (!launching) {
      s.clock += DT / DAY;
      if (s.clock >= 1) this.newDay(false);
    }
    // client chỉ có giờ lúc nhận `w`: qua mốc nào thì gửi lại
    const phase = [HOURS.dusk, HOURS.sleep, HOURS.night].filter((h) => s.clock >= h).length;
    if (phase !== this.night) { this.night = phase; this.dirty = true; }
    this.weather();
    this.grow(DT, this.stormOn);
    if (!this.plan.raided && !launching) {
      const at = RAID.clock - RAID.warn / DAY;
      if (s.clock >= RAID.clock) { this.plan.raided = true; this.wave(false); }
      else if (s.clock >= at && s.clock - DT / DAY < at) this.g.ev({ e: 'raid', k: 'warn', boss: false });
    }
    if (this.raidOn) {
      const n = this.g.foes.raiders;
      if (n !== s.raid) { s.raid = n; this.dirty = true; }
      if (!n) { this.raidOn = false; this.g.ev({ e: 'raid', k: 'end', boss: false }); }
    }
    for (let i = this.booms.length - 1; i >= 0; i--) {
      const b = this.booms[i];
      if ((b.t -= DT) <= 0) { this.booms.splice(i, 1); this.explode(b.at, b.by); }
    }
    if (s.laid.some((l) => l.until <= this.g.now)) { s.laid = s.laid.filter((l) => l.until > this.g.now); this.sync(); }
    this.pickup();
    if (s.launch === 1) {
      const pad = this.g.world.map.pad;
      if (!this.g.foes.list.some((f) => f.st !== 5 && Math.hypot(f.x - pad.x, f.z - pad.z) <= LAUNCH.near)) { s.left = Math.max(0, s.left - DT); this.dirty = true; }
      if (!s.left) { s.launch = 2; this.dirty = true; }
    }
    const humans = this.g.players().filter((p) => !p.bot && !p.awaySince);
    if (!humans.length) return;
    if (s.launch === 2 && humans.every((p) => s.seats.includes(p.id))) this.g.liftoff();
    else if (!s.launch && s.clock >= HOURS.sleep && !s.raid && humans.every((p) => s.beds.includes(p.id))) this.newDay(true);
  }
  night01(): number { return nightOf(this.s.clock); }

  /** bản lưu hành trình: đồ trong ba lô tính vào kho */
  toSave(seed: number): SaveData {
    const s = this.s, stock = [...s.stock];
    for (const p of this.g.players()) p.pack.forEach((n, k) => { stock[k] += n; });
    return {
      v: 1, id: this.plan.journey, at: Date.now(), seed, names: [...this.plan.names], day: s.day, clock: Math.min(0.999, s.clock), stock, nodes: s.nodes,
      sites: s.sites.map((q) => ({ got: [...q.got], done: q.done })), plots: s.plots.map((q) => ({ ...q })), ups: s.ups, rocks: s.rocks, caches: s.caches,
      loads: this.g.loads.map((l) => ({ x: l.x, z: l.z, docked: l.docked })), lamps: this.lamps().map(({ x, z }) => ({ x, z })), won: this.plan.won, stats: { ...this.plan.stats, sec: Math.floor(this.plan.stats.sec) },
    };
  }
  apply(v: SaveData): void {
    Object.assign(this.s, { day: v.day, clock: v.clock, stock: [...v.stock], nodes: v.nodes, sites: structuredClone(v.sites), plots: structuredClone(v.plots), ups: v.ups, rocks: v.rocks, caches: v.caches });
    this.s.laid = v.lamps.map((l) => ({ id: this.ids++, k: 'lamp' as const, x: l.x, z: l.z, until: this.g.now + LAMP.life * DAY }));
    Object.assign(this.plan, { journey: v.id, names: [...v.names], won: v.won, stats: { ...v.stats } });
    v.loads.forEach((q, i) => {
      const l = this.g.loads[i];
      if (q.docked) l.dock(); else l.place(q.x, q.z);
    });
  }
  setDrops(l: CampState['drops']): void { this.s.drops = l; this.ids = Math.max(this.ids, ...l.map((d) => d.id + 1)); }
}
