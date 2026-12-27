// Máy trạng thái trận đấu: hide → hunt → roundEnd → (vòng sau | matchEnd) → lobby. Chạy tick 60Hz.
import { ABILITIES, DT, FX, HAUNT_CD, HUNTER_ABILITIES, HUNTER_HP, HUMAN, MATCH_END, PROP_ABILITIES, PROP_HP, RESPAWN, ROUND_END, SCORE, SNAP_EVERY, TICK, USE_REACH, WEAPONS } from '../shared/config.ts';
import { World, hitOf, moverAt, newMove, solidsOfModel, step } from '../shared/world.ts';
import type { Solid } from '../shared/world.ts';
import { bodyOf, sizeOf } from '../shared/catalog.ts';
import { F } from '../shared/types.ts';
import type { Ability, Act, Decoy, GameEvent, Input, MapData, Phase, Pickup, PickupKind, RoomSettings, ServerMsg, SnapPlayer, Team, Trap, V3 } from '../shared/types.ts';
import type { Player } from './player.ts';
import { detonate, fire, stepProjectiles } from './combat.ts';
import { isSoft } from '../shared/flight.ts';
import type { Proj } from './combat.ts';
import { chaosShuffle, doAbility, morph, scanFrom, unmorph } from './abilities.ts';
import { Bots } from './bots.ts';

export interface MapProvider { ids: string[]; build: (id: string, seed: number) => MapData }
export interface Host { players: Map<number, Player>; settings: RoomSettings; clock: { now: number }; changed: () => void; matchOver?: () => void }

const EMPTY_AFTER = Math.round(0.25 * TICK), MAX_QUEUE = 24, MAX_CREDIT = 12, HISTORY = 32;
const PICK_KINDS: PickupKind[] = ['heal', 'speed', 'charge', 'cloak', 'xray', 'armor'];
const FXTRAP = FX.trap;
export const dist2d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const r2 = (v: number) => Math.round(v * 100) / 100;

export class Game {
  readonly host: Host; readonly maps: MapProvider;
  phase: Phase = 'lobby';
  ends = 0; round = 0; seed = 0; ticks = 0;
  last: { winner: 'prop' | 'hunter'; reason: string } | null = null;
  map!: MapData; world!: World;
  events: GameEvent[] = [];
  decoys: Decoy[] = []; traps: Trap[] = []; pickups: Pickup[] = [];
  broken = new Set<number>(); states: (0 | 1)[] = []; useAt: number[] = []; offAt: number[] = [];
  projs: Proj[] = [];
  /** hộp đạn cho prop/đồ vỡ không chắn đường */ soft: Solid[] = [];
  /** hộp đạn của mọi đồ thật có thể bị ngắm */ hits: Solid[] = [];
  // Bắt đầu cao để không trùng id người chơi
  nextId = 100000;
  private nextWhistle = 0; private nextShuffle = 0; private nextPickup = 0; private nextScore = 0;
  private said = new Set<string>();
  private denyAt = new WeakMap<Player, number>();
  bots: Bots;

  constructor(host: Host, maps: MapProvider) {
    this.host = host; this.maps = maps; this.bots = new Bots(this);
  }
  get now(): number { return this.host.clock.now; }
  get players(): Player[] { return [...this.host.players.values()]; }
  get settings(): RoomSettings { return this.host.settings; }
  get running(): boolean { return this.phase !== 'lobby'; }
  emit(e: GameEvent): void { this.events.push(e); this.bots.onEvent(e); }
  send(p: Player, m: ServerMsg): void { p.out?.(JSON.stringify(m)); }

  // ───────── vòng đời ─────────
  start(): void {
    this.round = 0; this.last = null;
    for (const p of this.host.players.values()) { p.score = p.kills = p.finds = p.survived = 0; p.hunted = 0; p.team = 'spec'; }
    this.startRound();
  }
  stop(): void {
    this.phase = 'lobby'; this.ends = 0; this.events = []; this.projs = [];
    for (const p of this.host.players.values()) { p.team = 'spec'; p.alive = false; p.ready = false; p.d = null; p.queue = []; }
    this.host.changed();
  }
  private assignTeams(): void {
    const ps = this.players;
    const n = ps.length;
    const want = this.settings.hunters || Math.round(n / 3);
    const hunters = Math.max(1, Math.min(n - 1, want));
    const order = ps.map((p) => ({ p, k: p.hunted + Math.random() * 0.5 })).sort((a, b) => a.k - b.k);
    order.forEach(({ p }, i) => { p.team = i < hunters ? 'hunter' : 'prop'; if (i < hunters) p.hunted++; });
  }
  startRound(): void {
    this.round++;
    this.seed = 1 + Math.floor(Math.random() * 0x7ffffffe);
    this.map = this.maps.build(this.settings.map, this.seed);
    this.world = new World(this.map);
    this.broken.clear(); this.decoys = []; this.traps = []; this.pickups = []; this.projs = []; this.events = []; this.said.clear();
    this.states = this.map.interact.map((i) => i.init); this.useAt = []; this.offAt = [];
    this.soft = []; this.hits = [];
    this.map.placed.forEach((p, i) => {
      const soft = isSoft(p);
      if (!soft && !p.prop) return;
      const s = hitOf(p.m, p.x, p.y, p.z, (p.r * Math.PI) / 180, p.s, i);
      if (soft) this.soft.push(s);
      if (p.prop) this.hits.push(s);
    });
    this.assignTeams();
    this.phase = 'hide';
    this.ends = this.now + this.settings.hideTime;
    this.nextPickup = this.now + 12;
    let hi = 0, pi = 0;
    for (const p of this.host.players.values()) this.spawn(p, p.team === 'hunter' ? hi++ : pi++);
    this.bots.startRound();
    for (const p of this.host.players.values()) this.sendRound(p);
    this.emit({ e: 'announce', k: 'hide' });
    this.host.changed();
  }
  sendRound(p: Player): void {
    if (!p.out) return;
    const used: [number, 0 | 1][] = [];
    this.states.forEach((s, i) => { if (s !== this.map.interact[i].init) used.push([this.map.interact[i].id, s]); });
    this.send(p, { t: 'round', map: this.map.id, seed: this.seed, round: this.round, now: this.now, used, broken: [...this.broken], decoys: this.decoys, traps: this.traps, pickups: this.pickups });
  }
  private spawnPoint(team: Team, i: number): V3 {
    const list = team === 'hunter' ? this.map.hunterSpawns : this.map.propSpawns;
    const s = list.length ? list[i % list.length] : { x: 0, y: 0, z: 0 };
    const k = list.length ? Math.floor(i / list.length) : i;
    for (let t = 0; t < 8; t++) {
      const a = t * 2.4, r = (k + t) * 0.6;
      const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
      if (this.world.isFree(x, s.y + 0.02, z, HUMAN)) return { x, y: s.y, z };
    }
    return { ...s };
  }
  /** Đưa người chơi vào sân với vai hiện tại. */
  spawn(p: Player, i = Math.floor(Math.random() * 16)): void {
    const hunter = p.team === 'hunter';
    p.alive = true; p.d = null; p.tint = undefined; p.soft = false; p.lock = false;
    p.hp = p.mhp = hunter ? HUNTER_HP : PROP_HP;
    p.m = newMove(this.spawnPoint(p.team, i), Math.random() * 6.28);
    p.queue = []; p.credit = 0; p.idle = 0; p.history = [];
    p.ammo = WEAPONS.map((w) => w.mag); p.w = 0; p.reloadEnd = 0; p.nextFire = 0;
    p.cd = {}; p.uses = {}; p.morphs = 0; p.hauntAt = 0;
    for (const a of hunter ? HUNTER_ABILITIES : PROP_ABILITIES) if (ABILITIES[a].uses) p.uses[a] = ABILITIES[a].uses;
    p.cloakUntil = p.shieldUntil = p.revealUntil = p.respawnAt = p.moverImmune = 0; p.lastHurt = -99;
    p.found.clear(); p.damagers.clear();
  }
  addLate(p: Player): void {
    p.team = 'spec'; p.alive = false;
    this.sendRound(p);
  }
  removed(p: Player): void { this.bots.remove(p.id); p.alive = false; }

  // ───────── input & hành động ─────────
  input(p: Player, list: Input[]): void {
    // Client đánh số lại từ đầu
    if (list.length && list[0].q < p.lastQ - 600) p.lastQ = list[0].q - 1;
    for (const i of list) if (i.q > p.lastQ) { p.lastQ = i.q; p.queue.push(i); }
    if (p.queue.length > MAX_QUEUE) p.queue.splice(0, p.queue.length - MAX_QUEUE);
  }
  act(p: Player, a: Act): void {
    if (a.k === 'haunt') return this.haunt(p, a.i); // hồn ma: người đã bị hạ, đi trước chốt p.active
    if ((this.phase !== 'hide' && this.phase !== 'hunt' && this.phase !== 'roundEnd') || !p.active) return;
    if (a.k === 'emote') { if (this.now >= p.emoteAt) { p.emoteAt = this.now + 1; this.emit({ e: 'emote', id: p.id, k: a.n }); } return; }
    if (a.k === 'use') return this.use(p, a.id);
    if (this.phase === 'roundEnd') return;
    const hunterBusy = p.team === 'hunter' && (this.phase === 'hide' || p.m.stun > 0);
    switch (a.k) {
      case 'fire': if (p.team === 'hunter' && !hunterBusy) fire(this, p, a.w, a.aim, a.at); break;
      case 'reload': this.startReload(p); break;
      case 'weapon': if (p.team === 'hunter' && p.w !== a.w) { p.w = a.w; p.reloadEnd = 0; } break;
      case 'morph': if (p.team === 'prop') morph(this, p, a.i); break;
      case 'unmorph': if (p.team === 'prop' && this.phase === 'hide') unmorph(this, p); break;
      case 'lock': p.lock = a.on; break;
      case 'taunt': if (p.team === 'prop') doAbility(this, p, 'taunt', { x: p.m.x, y: p.m.y, z: p.m.z }, a.n); break;
      case 'ability': if (!hunterBusy) doAbility(this, p, a.a, a.aim); break;
    }
  }
  /** Đồ vật đã bị hạ ám một món đồ thật cho nó rung và kêu. Chế độ lây nhiễm: đang chờ hồi sinh nên không ám. */
  private haunt(p: Player, i: number): void {
    const q = this.map?.placed[i];
    if (this.phase !== 'hunt' || p.team !== 'prop' || p.alive || p.respawnAt || !q?.prop || this.broken.has(i) || this.now < p.hauntAt) return;
    p.hauntAt = this.now + HAUNT_CD;
    this.emit({ e: 'haunt', id: p.id, i, x: q.x, y: q.y, z: q.z });
  }
  startReload(p: Player): void {
    const w = WEAPONS[p.w];
    if (p.team !== 'hunter' || p.reloadEnd || p.ammo[p.w] >= w.mag) return;
    p.reloadEnd = this.now + w.reload;
  }
  private use(p: Player, id: number): void {
    const idx = this.map.interact.findIndex((i) => i.id === id), it = this.map.interact[idx];
    if (!it || it.locked || dist2d(p.m, it) > (it.reach || USE_REACH) + 1 || Math.abs(p.m.y - it.y) > 3 || this.now < (this.useAt[idx] ?? 0)) return;
    if (it.kind === 'teleport') {
      if (!it.to || (p.team === 'hunter' && this.phase === 'hide')) return;
      const from = { x: p.m.x, y: p.m.y, z: p.m.z };
      p.m.x = it.to.x; p.m.y = it.to.y; p.m.z = it.to.z; p.m.vx = p.m.vy = p.m.vz = 0;
      this.emit({ e: 'warp', id: p.id, from, to: { ...it.to } });
    } else if (it.kind === 'heal') {
      if (p.hp >= p.mhp) return;
      p.hp = Math.min(p.mhp, p.hp + p.mhp * 0.35);
    } else {
      const next = (this.states[idx] ? 0 : 1) as 0 | 1;
      if (!this.setState(idx, next, p.id)) {
        // chỉ cửa bị chắn mới thất bại; giãn 3,5 giây (đúng tuổi thọ toast) để bấm liên tục không xếp chồng
        if (this.now >= (this.denyAt.get(p) ?? 0)) { this.denyAt.set(p, this.now + 3.5); this.send(p, { t: 'deny', why: 'Có người đang đứng chắn cửa' }); }
        return;
      }
      if (it.kind === 'lever') for (const t of it.targets ?? []) {
        const j = this.map.interact.findIndex((i) => i.id === t);
        if (j >= 0) this.setState(j, this.states[j] ? 0 : 1, p.id);
      }
    }
    this.useAt[idx] = this.now + it.cooldown;
    if (it.kind === 'teleport' || it.kind === 'heal') this.emit({ e: 'use', id: it.id, st: 1, by: p.id });
  }
  private setState(idx: number, st: 0 | 1, by: number): boolean {
    const it = this.map.interact[idx];
    if (it.kind === 'door' && st === 0 && this.doorBlocked(it.id)) return false;
    this.states[idx] = st;
    this.world.setInteract(it.id, st);
    this.offAt[idx] = it.autoOff > 0 && st !== it.init ? this.now + it.autoOff : 0;
    this.emit({ e: 'use', id: it.id, st, by });
    return true;
  }
  private doorBlocked(id: number): boolean {
    const solids = this.world.solids.filter((s) => s.kind === 'i' && s.ref === id);
    return this.players.some((p) => {
      if (!p.active) return false;
      const b = bodyOf(p.d);
      return solids.some((s) => {
        if (s.y0 >= p.m.y + b.height || s.y1 <= p.m.y + 0.05) return false;
        const rx = p.m.x - s.x, rz = p.m.z - s.z;
        const dx = Math.max(0, Math.abs(rx * s.c - rz * s.s) - s.hx), dz = Math.max(0, Math.abs(rx * s.s + rz * s.c) - s.hz);
        return dx * dx + dz * dz < b.radius * b.radius;
      });
    });
  }

  // ───────── sát thương ─────────
  /** Gây sát thương, trả true nếu chết. by = 0 là môi trường. */
  damage(p: Player, dmg: number, by: number, how: string, shieldable = true): boolean {
    if (!p.active || this.phase !== 'hunt' && this.phase !== 'hide') return false;
    if (shieldable && this.now < p.shieldUntil) dmg *= 0.25;
    p.hp -= dmg; p.lastHurt = this.now; p.cloakUntil = 0;
    if (by && by !== p.id) p.damagers.add(by);
    const kill = p.hp <= 0.001;
    if (by && by !== p.id) this.emit({ e: 'hit', by, id: p.id, dmg: Math.round(dmg), kill, x: r2(p.m.x), y: r2(p.m.y), z: r2(p.m.z) });
    if (kill) this.die(p, by, how);
    return kill;
  }
  private die(p: Player, by: number, how: string): void {
    p.hp = 0; p.alive = false; p.queue = []; p.m.vx = p.m.vy = p.m.vz = 0;
    this.emit({ e: 'kill', by, id: p.id, how });
    const killer = this.host.players.get(by);
    if (p.team === 'prop') {
      if (killer && killer.team === 'hunter') { killer.kills++; killer.score += SCORE.kill; }
      for (const id of p.damagers) { const h = this.host.players.get(id); if (h && h !== killer && h.team === 'hunter') h.score += SCORE.assist; }
      if (this.settings.mode === 'infection') p.respawnAt = this.now + RESPAWN;
    } else p.respawnAt = this.now + RESPAWN;
    this.host.changed();
  }

  // ───────── tick ─────────
  tick(): void {
    if (!this.running) return;
    this.ticks++;
    if (this.phase === 'hide' || this.phase === 'hunt') this.simulate();
    else if (this.phase === 'roundEnd') { this.movePlayers(); }
    this.advance();
    if (this.running && this.ticks % SNAP_EVERY === 0) this.flush();
  }
  private advance(): void {
    const now = this.now;
    if (this.phase === 'hide' || this.phase === 'hunt') {
      const ps = this.players;
      const props = ps.filter((p) => p.team === 'prop' && p.alive);
      const anyHunter = ps.some((p) => p.team === 'hunter');
      if (!props.length) return this.endRound('hunter', 'Đã tóm hết đồ vật');
      if (!anyHunter) return this.endRound('prop', 'Không còn thợ săn');
      if (this.phase === 'hide') {
        if (now >= this.ends) {
          this.phase = 'hunt'; this.ends = now + this.settings.huntTime;
          this.nextWhistle = now + this.settings.whistle; this.nextShuffle = now + 20; this.nextScore = now + 10;
          this.emit({ e: 'announce', k: 'hunt' }); this.host.changed();
        }
        return;
      }
      const left = this.ends - now;
      if (left <= 0) return this.endRound('prop', 'Hết giờ');
      this.once('last30', left <= 30); this.once('last10', left <= 10);
      if (props.length === 1 && ps.filter((p) => p.team !== 'spec').length > 2 && !this.said.has('lastProp')) this.once('lastProp', true);
      if (left <= 30) this.nextWhistle = Math.min(this.nextWhistle, now + 8);
      if (now >= this.nextWhistle) {
        this.nextWhistle = now + (left <= 30 ? 8 : this.settings.whistle);
        const j = () => (Math.random() - 0.5) * 3.5;
        this.emit({ e: 'whistle', at: props.map((p) => ({ x: r2(p.m.x + j()), y: r2(p.m.y), z: r2(p.m.z + j()) })) });
      }
      if (this.settings.mode === 'chaos' && now >= this.nextShuffle) { this.nextShuffle = now + 20; chaosShuffle(this); }
      if (now >= this.nextScore) { this.nextScore = now + 10; for (const p of props) p.score += SCORE.surviveTick; }
    } else if (this.phase === 'roundEnd' && now >= this.ends) {
      if (this.round < this.settings.rounds) this.startRound();
      else { this.phase = 'matchEnd'; this.ends = now + MATCH_END; this.host.matchOver?.(); this.host.changed(); }
    } else if (this.phase === 'matchEnd' && now >= this.ends) this.stop();
  }
  private once(k: 'last30' | 'last10' | 'lastProp', cond: boolean): void {
    if (cond && !this.said.has(k)) { this.said.add(k); this.emit({ e: 'announce', k }); }
  }
  endRound(winner: 'prop' | 'hunter', reason: string): void {
    for (const p of this.host.players.values()) {
      if (p.team !== winner) continue;
      if (winner === 'hunter') p.score += SCORE.hunterWin;
      else if (p.alive) { p.score += SCORE.surviveWin; p.survived++; }
    }
    this.last = { winner, reason };
    this.phase = 'roundEnd'; this.ends = this.now + ROUND_END; this.projs = [];
    this.emit({ e: 'announce', k: winner === 'prop' ? 'propWin' : 'hunterWin' });
    this.host.changed();
  }

  /** Vật cản động đối với thợ săn: prop giả dạng và mồi nhử. */
  extraSolids(): Solid[] {
    const out: Solid[] = [];
    for (const p of this.host.players.values()) if (p.active && p.team === 'prop' && p.d && !p.soft) out.push(...solidsOfModel(p.d, p.m.x, p.m.y, p.m.z, p.m.yaw, 1, 'p', p.id));
    for (const d of this.decoys) if (!d.soft) out.push(...solidsOfModel(d.m, d.x, d.y, d.z, d.yaw, 1, 'p', d.id));
    return out;
  }
  private movePlayers(): void {
    const extra = this.extraSolids();
    const EMPTY: Input = { q: 0, b: 0, mx: 0, mz: 0, yaw: 0 };
    for (const p of this.host.players.values()) {
      if (!p.active) { p.queue.length = 0; continue; }
      p.credit = Math.min(MAX_CREDIT, p.credit + 1);
      const hunter = p.team === 'hunter';
      const run = (inp: Input) => {
        const o = step(this.world, p.m, inp, { body: bodyOf(p.d), hunter, extra: hunter ? extra : undefined, frozen: hunter && this.phase === 'hide' });
        p.btn = inp.b;
        if (o.jumped || o.padded) this.emit({ e: 'jump', id: p.id, pad: o.padded });
        if (o.dashed) this.emit({ e: 'dash', id: p.id });
      };
      if (p.queue.length) {
        p.idle = 0;
        for (let n = 0; n < 3 && p.queue.length && p.credit >= 1; n++) {
          const i = p.queue.shift()!;
          p.credit--; p.ack = i.q; run(i);
          // 1 bước mỗi tick; để vài khung làm đệm chống giật, chỉ bù nhẹ khi dồn nhiều (dồn quá thì bù nhanh)
          if (p.queue.length <= (n ? 9 : 3)) break;
        }
      } else if (++p.idle > EMPTY_AFTER) { p.credit = Math.max(0, p.credit - 1); run({ ...EMPTY, yaw: p.m.yaw }); }
    }
  }
  private simulate(): void {
    const now = this.now;
    this.bots.tick();
    this.movePlayers();
    for (const p of this.host.players.values()) {
      if (!p.alive && p.respawnAt && now >= p.respawnAt && p.team !== 'spec') {
        const infected = p.team === 'prop';
        if (infected) { p.team = 'hunter'; this.emit({ e: 'announce', k: 'infected', n: p.id }); }
        this.spawn(p); this.emit({ e: 'respawn', id: p.id }); this.host.changed();
      }
      if (!p.active) continue;
      const m = p.m, b = this.map.bounds;
      if (![m.x, m.y, m.z, m.vx, m.vy, m.vz].every(Number.isFinite) || m.y < -10 || m.y > 200 || m.x < b.x0 - 1 || m.x > b.x1 + 1 || m.z < b.z0 - 1 || m.z > b.z1 + 1) p.m = newMove(this.spawnPoint(p.team, p.id), 0);
      if (p.reloadEnd && now >= p.reloadEnd) { p.ammo[p.w] = WEAPONS[p.w].mag; p.reloadEnd = 0; }
      this.environment(p);
      if (!p.active) continue;
      p.history.push({ t: now, x: p.m.x, y: p.m.y, z: p.m.z, yaw: p.m.yaw, d: p.d });
      if (p.history.length > HISTORY) p.history.shift();
    }
    stepProjectiles(this);
    this.offAt.forEach((t, i) => { if (t && now >= t && !this.setState(i, this.map.interact[i].init, 0)) this.offAt[i] = now + 0.5; });
    this.stepPickups();
  }
  private environment(p: Player): void {
    const m = p.m, now = this.now;
    for (const z of this.map.zones) {
      if (z.kind === 'hurt' && Math.abs(m.x - z.x) <= z.hx && Math.abs(m.z - z.z) <= z.hz && m.y >= z.y0 - 0.05 && m.y <= z.y1) {
        p.hp -= z.power * DT;
        if (p.hp <= 0) return this.die(p, 0, 'zone');
      }
    }
    if (now >= p.moverImmune) for (const mv of this.map.movers) {
      const at = moverAt(mv, now), [w, h, d] = sizeOf(mv.m), r = (Math.max(w, d) / 2) * mv.s;
      const dx = m.x - at.x, dz = m.z - at.z, l = Math.hypot(dx, dz);
      if (l > r * 0.8 + bodyOf(p.d).radius || m.y > mv.y + h * mv.s || m.y + bodyOf(p.d).height < mv.y) continue;
      p.moverImmune = now + 1;
      const nx = l > 0.01 ? dx / l : 1, nz = l > 0.01 ? dz / l : 0;
      m.vx = nx * mv.knock; m.vz = nz * mv.knock; m.vy = mv.knock * 0.5; m.ground = false;
      this.emit({ e: 'knock', id: p.id });
      this.damage(p, mv.dmg, 0, 'mover');
      break;
    }
    if (p.team === 'prop') for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i];
      if (dist2d(m, t) > FXTRAP.r + bodyOf(p.d).radius * 0.5 || Math.abs(m.y - t.y) > 0.8) continue;
      this.traps.splice(i, 1);
      m.stun = FXTRAP.hold; m.vx = m.vz = 0; p.revealUntil = now + FXTRAP.hold;
      this.emit({ e: 'trapGone', id: t.id, victim: p.id });
      this.damage(p, FXTRAP.dmg, t.owner, 'trap');
    }
  }
  private stepPickups(): void {
    const now = this.now;
    if (now >= this.nextPickup) {
      this.nextPickup = now + 12;
      const free = this.map.pickups.filter((s) => !this.pickups.some((q) => q.x === s.x && q.z === s.z && q.y === s.y));
      if (free.length && this.pickups.length < 4) {
        const s = free[Math.floor(Math.random() * free.length)];
        const pickup = { id: this.nextId++, kind: PICK_KINDS[Math.floor(Math.random() * PICK_KINDS.length)], x: s.x, y: s.y, z: s.z };
        this.pickups.push(pickup);
        this.emit({ e: 'pickup', pickup });
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const q = this.pickups[i];
      const p = this.players.find((p) => p.active && dist2d(p.m, q) < bodyOf(p.d).radius + 0.7 && Math.abs(p.m.y - q.y) < 1.5);
      if (!p) continue;
      this.pickups.splice(i, 1);
      this.emit({ e: 'pickupGone', id: q.id, by: p.id, kind: q.kind });
      this.takePickup(p, q.kind);
    }
  }
  takePickup(p: Player, kind: PickupKind): void {
    const now = this.now;
    if (kind === 'heal') p.hp = Math.min(p.mhp, p.hp + p.mhp * 0.5);
    else if (kind === 'speed') p.m.fast = 6;
    else if (kind === 'charge') { p.cd = {}; for (const a of Object.keys(p.uses) as Ability[]) p.uses[a]!++; }
    else if (kind === 'cloak') p.cloakUntil = now + 4;
    else if (kind === 'armor') p.shieldUntil = now + 3;
    else scanFrom(this, p, 14);
  }
  /** Nổ đồ dễ nổ (dùng bởi combat và test). */
  detonate(i: number, by: number): void { detonate(this, i, by); }

  // ───────── gửi ─────────
  flags(p: Player): number {
    const now = this.now, m = p.m;
    return (m.ground ? F.GROUND : 0) | (m.stun > 0 ? F.STUN : 0) | (now < p.cloakUntil ? F.CLOAK : 0) | (p.alive ? 0 : F.DEAD)
      | (p.btn & 2 && Math.hypot(m.vx, m.vz) > 6.5 ? F.SPRINT : 0) | (p.lock ? F.LOCK : 0) | (p.reloadEnd ? F.RELOAD : 0)
      | (m.slow > 0 ? F.SLOW : 0) | (m.fast > 0 ? F.FAST : 0) | (m.dash > 0 ? F.DASH : 0) | (now < p.shieldUntil ? F.SHIELD : 0) | (now < p.revealUntil ? F.REVEAL : 0) | (p.d && p.soft ? F.SOFT : 0);
  }
  flush(): void {
    if (this.events.length) {
      const s = JSON.stringify({ t: 'ev', l: this.events } satisfies ServerMsg);
      for (const p of this.host.players.values()) p.out?.(s);
      this.events = [];
    }
    const list: SnapPlayer[] = [];
    for (const p of this.host.players.values()) if (p.team !== 'spec') list.push({
      id: p.id, x: r2(p.m.x), y: r2(p.m.y), z: r2(p.m.z), yaw: r2(p.m.yaw), d: p.d, f: this.flags(p), hp: Math.ceil(p.hp), mhp: p.mhp, w: p.w, ...(p.d && p.tint !== undefined && { tint: p.tint }),
    });
    const tail = `,"p":${JSON.stringify(list)}}`, head = `{"t":"s","now":${Math.round(this.now * 1000) / 1000},"ack":`;
    for (const p of this.host.players.values()) {
      if (!p.out) continue;
      const me = p.team === 'spec' ? null : { m: p.m, ammo: p.ammo, reload: p.reloadEnd ? r2(p.reloadEnd - this.now) : 0, cd: p.cd, uses: p.uses, haunt: p.hauntAt };
      p.out(`${head}${p.ack},"me":${JSON.stringify(me)}${tail}`);
    }
  }
}
