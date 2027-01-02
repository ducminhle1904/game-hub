// Điện Ngủ: quái có sẵn và đang ngủ, tiếng ồn đánh thức chúng, Mõ Canh, Bà Ru, Tướng Ngủ, chìa khoá và câu đố mượn chân lính canh.
import { CLASSES, ENEMIES, LEVEL, MAX_FOES, PUZZLE, SCALE, SLEEP } from '../shared/config.ts';
import { yawTo } from '../shared/shapes.ts';
import { OIL_NOISE, coneSees, noiseOf } from '../shared/sleep.ts';
import { ACT, BTN, EF } from '../shared/types.ts';
import type { EnemyKind, FloorRoom, GameEvent, ObjDef, Puzzle, V2 } from '../shared/types.ts';
import { waveList } from './encounters.ts';
import { helpless } from './foes.ts';
import type { Foes } from './foes.ts';
import { Nav } from './nav.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim } from './sim.ts';

type Lure = Extract<Puzzle, { kind: 'lure' }>;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
/** quái do Sleep lái cả khi đã thức */
const OWN: ReadonlySet<EnemyKind> = new Set(['lull', 'general']);

export class Sleep implements Part {
  private nav: Nav;
  private out: V2 = { x: 0, z: 0 };
  /** phòng đang diễn và giờ vào */ private live = -1; private since = 0;
  /** tiếng nổ chậm của chiêu đặt vùng */ private later: { at: number; x: number; z: number; r: number; key: string }[] = [];
  /** đạn người chơi đang bay: pid → tiếng nó sẽ gây */ private shots = new Map<number, { r: number; key: string }>();
  private noises = 0;
  private thief = 0; private stolen = 0;
  private hint = 0;
  /** lính Tướng Ngủ đã gọi mà chưa có chỗ hiện */ private queue: EnemyKind[] = []; /** giờ lượt lính sau được ra */ private nextCall = 0;
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) { this.s = s; this.foes = foes; this.nav = new Nav(s); }

  /** Vào tầng: bày sẵn phòng ngủ đầu tiên và lính canh sau song. */
  open(): void {
    this.spawnNext();
    for (const r of this.s.floor.rooms) if (r.puzzle?.kind === 'lure') this.guard(r, r.puzzle);
  }
  private inRoom(id: number): Foe[] { return [...this.s.foes.values()].filter((f) => f.room === id && !f.dead); }
  private spawnNext(): void {
    const r = this.s.floor.rooms.find((x) => x.sleep && !this.s.done.has(x.id));
    if (r && !this.inRoom(r.id).length) this.fill(r);
  }
  private add(kind: EnemyKind, at: V2, room: number, yaw: number): Foe {
    const f = this.foes.spawn(kind, at.x, at.z, room, true);
    f.spawn = 0; f.yaw = yaw; f.ai.hold = true; f.ai.ward = true;
    return f;
  }
  /** Quái của một phòng ngủ theo số người và mức khó, không quá `SLEEP.max` con. */
  private fill(r: FloorRoom): void {
    const s = this.s, plan = r.sleep!, easy = s.level === 0 ? SLEEP.easy : 1;
    const many = (c: number, kind: EnemyKind) => kind === 'general' ? c : Math.max(1, Math.round(c * easy * (ENEMIES[kind].few ? SCALE.few : SLEEP.count)[s.size - 1]));
    const groups = plan.groups.map((g) => {
      const base = new Map<EnemyKind, number>();
      for (const k of g.kinds) base.set(k, (base.get(k) ?? 0) + 1);
      return { g, list: [...base].flatMap(([k, c]) => Array<EnemyKind>(many(c, k)).fill(k)) };
    });
    // đông quá thì bớt lính thường ở cụm đông nhất
    const plain = (l: EnemyKind[]) => l.filter((k) => !ENEMIES[k].few && k !== 'general').length;
    for (let total = plan.patrols.length + groups.reduce((n, g) => n + g.list.length, 0); total > SLEEP.max; total--) {
      const big = groups.reduce((a, b) => (plain(b.list) > plain(a.list) ? b : a));
      big.list.splice(big.list.findLastIndex((k) => !ENEMIES[k].few), 1);
    }
    for (const { g, list } of groups) {
      const ring = list.filter((k) => k !== 'lull' && k !== 'general');
      let i = 0, lulls = 0;
      for (const kind of list) {
        let at: V2 = { x: g.x, z: g.z };
        if (kind === 'lull') at = { x: g.x + lulls++ * 2.2, z: g.z };
        else if (kind !== 'general') {
          const a = (i / ring.length) * Math.PI * 2 + g.x, d = ring.length < 2 ? 0 : (ring.length > 5 && i % 2 ? 2.4 : 1.5);
          i++;
          const p = { x: g.x + Math.sin(a) * d, z: g.z + Math.cos(a) * d };
          if (s.world.free(p.x, p.z, 0.6)) at = p;
        }
        const f = this.add(kind, at, r.id, s.rand() * Math.PI * 2 - Math.PI);
        if (kind !== 'lull') { f.ai.sleep = true; f.ai.efx = EF.SLEEP; }
      }
    }
    // mỗi đường tuần đúng một lính canh ở mọi cỡ nhóm: đông người vốn đã khó nấp hơn
    for (const { points } of plan.patrols) {
      const [a, b] = points, f = this.add('watch', a, r.id, yawTo(a.x, a.z, b.x, b.z));
      f.ai.route = points; f.ai.i = 1; f.ai.see = 0; f.ai.efx = EF.CONE;
    }
    const key = this.keyOf(r);
    if (key) s.setObj(key, this.generalOf(r) ? 0 : 1, 0);
  }
  private keyOf(r: FloorRoom): ObjDef | null {
    const d = this.s.floor.objs.find((o) => o.kind === 'key' && o.room === r.id);
    return d ? this.s.obj(d.id) : null;
  }
  private generalOf(r: FloorRoom): boolean { return !!r.sleep?.groups.some((g) => g.kinds.includes('general')); }
  private guard(r: FloorRoom, z: Lure): void {
    const [a, b] = z.walk, f = this.add('watch', { x: (a.x + b.x) / 2, z: a.z }, r.id, yawTo(a.x, a.z, b.x, b.z));
    f.ai.route = z.walk; f.ai.i = 1; f.ai.see = 0; f.ai.efx = EF.CONE; f.ai.tame = true;
  }

  // ── Nghe ──
  hear(e: GameEvent): void {
    const s = this.s, r = s.active;
    if (!r || !(r.sleep || r.puzzle?.kind === 'lure')) return;
    switch (e.k) {
      case 'skill': {
        const p = s.party().find((q) => q.id === e.id);
        // bóng mở mắt: tiếng đã tính lúc bấm
        if (!p || p.life === 'ghost' || (e.n && e.s === 'r' && p.cls === 'medusa')) return;
        const n = noiseOf(p.cls, e.s);
        if (!n || n.at === 'proj') return;
        const at = n.at === 'self' ? { x: e.x, z: e.z } : { x: e.ax, z: e.az };
        this.later.push({ at: s.now + (CLASSES[p.cls].skills[e.s].delay ?? 0), ...at, r: n.r, key: `${e.id}:${e.q}:${e.s}` });
        break;
      }
      case 'proj': {
        const p = e.by > 0 ? s.party().find((q) => q.id === e.by) : undefined, n = p && noiseOf(p.cls, 'a');
        // hai tia của một phát chỉ là một tiếng
        if (n) this.shots.set(e.pid, { r: n.r, key: `${e.by}:${e.q}:a` });
        break;
      }
      case 'projEnd': {
        const q = this.shots.get(e.pid);
        this.shots.delete(e.pid);
        if (q) this.noise(e.x, e.z, q.r, q.key);
        break;
      }
      case 'zone': if (e.kind === 'oil' || e.kind === 'apple') this.noise(e.x, e.z, OIL_NOISE, `z${e.zid}`); break;
      case 'boom': this.noise(e.x, e.z, SLEEP.noise.barrel, `b${++this.noises}`); break;
      case 'hurt': if (e.id === this.thief) this.stolen = 0; break;
      case 'hit': {
        const f = s.foes.get(e.id);
        if (!f || e.blocked) return;
        if (e.kill) { if (f.ai.drum) this.hush(f, 0); if (f.kind === 'lull') this.lullDied(f); if (f.kind === 'general') this.drop(f); return; }
        if (f.ai.sleep) this.wake(f);
        else if (f.kind === 'lull') f.ai.provoked = s.now + 4;
        else if (f.kind === 'watch' && f.ai.hold) {
          if (f.ai.drum && e.heavy) this.hush(f, -1);
          const by = s.party().find((q) => q.id === e.by);
          if (by && !f.ai.drum) f.ai.goal = { x: by.m.x, z: by.m.z };
        }
        break;
      }
    }
  }
  /** Một tiếng ồn: key giống nhau là cùng một tiếng. */
  noise(x: number, z: number, r: number, key: string): void {
    const s = this.s, room = s.active!;
    s.ev({ k: 'noise', x, z, r });
    for (const f of this.inRoom(room.id)) {
      if (Math.hypot(f.x - x, f.z - z) > r || helpless(f, s.now)) continue;
      if (f.ai.sleep) {
        if (f.ai.wake || f.chill > s.now || f.ai.heard === key || this.deep(f)) continue;
        f.ai.heard = key;
        if (f.ai.stir > s.now) this.wake(f);
        else { f.ai.stir = s.now + SLEEP.stir; s.ev({ k: 'stir', id: f.id, x: f.x, z: f.z }); }
      } else if (f.kind === 'watch' && f.ai.hold && !f.ai.drum) {
        if (f.ai.tame) this.lured(f, x, z); else f.ai.goal = { x, z };
        f.ai.look = 0;
      }
    }
  }
  /** lính canh của câu đố chỉ đi trong khoang của nó: tiếng gần phiến sáng thì nó tới đúng phiến */
  private lured(f: Foe, x: number, z: number): void {
    const p = this.s.active!.puzzle as Lure, lit = p.plates.map((id) => this.s.obj(id)).find((o) => o.st !== 2);
    if (!lit) return;
    const near = Math.abs(x - lit.x) <= 2, r = this.s.active!;
    f.ai.goal = { x: near ? lit.x : Math.min(r.x1 - 1, Math.max(r.x0 + 1, x)), z: lit.z };
    f.ai.from = { x, z };
  }
  private deep(f: Foe): boolean {
    return this.inRoom(f.room).some((o) => o.kind === 'lull' && o !== f && dist(o, f) <= SLEEP.lull.deep);
  }
  private lullDied(lull: Foe): void {
    for (const f of this.inRoom(lull.room)) if (f.ai.sleep && dist(f, lull) <= SLEEP.lull.deep) this.wake(f);
  }
  wake(f: Foe): void {
    if (!f.ai.sleep || f.ai.wake) return;
    f.ai.wake = this.s.now + SLEEP.rise; f.ai.efx = 0;
    this.s.ev({ k: 'wake', id: f.id, x: f.x, z: f.z });
  }

  // ── Chạy ──
  tick(dt: number): void {
    const s = this.s, r = s.active;
    if (!r || !(r.sleep || r.puzzle?.kind === 'lure')) { this.live = -1; return; }
    if (r.id !== this.live) {
      this.live = r.id; this.since = s.now; this.hint = 0;
      this.later.length = 0; this.shots.clear(); this.thief = this.stolen = 0; this.queue.length = 0;
      for (const f of this.inRoom(r.id)) if (!f.ai.tame) f.ai.ward = false;
    }
    for (let i = 0; i < this.later.length; i++) {
      const n = this.later[i];
      if (s.now < n.at) continue;
      this.later.splice(i--, 1);
      this.noise(n.x, n.z, n.r, n.key);
    }
    for (const f of this.inRoom(r.id)) if (f.ai.hold) this.think(f, dt);
    if (r.sleep) { this.reinforce(r); this.key(r, dt); } else this.lure(r, r.puzzle as Lure, dt);
  }
  private think(f: Foe, dt: number): void {
    const s = this.s, ai = f.ai;
    f.vx = f.vz = 0;
    // cú húc hay vụ nổ không xô được kẻ đang ngủ, Bà Ru
    f.kx = f.kz = 0;
    if (ai.sleep) {
      if (ai.wake && s.now >= ai.wake) {
        ai.sleep = false; ai.wake = 0; ai.efx = 0;
        ai.hold = OWN.has(f.kind); ai.next = s.now + 0.3;
      } else { f.act = ACT.IDLE; if (!ai.wake) ai.efx = EF.SLEEP | (ai.stir > s.now ? EF.STIR : 0); return; }
      if (f.kind !== 'general') return;
    }
    if (f.kind === 'watch') return this.watch(f, dt);
    if (f.kind === 'general' && ai.roared && !ai.half && f.hp < f.mhp * SLEEP.rage.half) { ai.half = true; this.call(1); }
    if (helpless(f, s.now)) {
      if (ai.state !== 'idle') { s.cancel(f); ai.state = 'idle'; }
      f.act = ACT.IDLE; return;
    }
    if (this.foes.busy(f)) return;
    f.act = ACT.IDLE;
    if (f.kind === 'lull') this.lull(f); else if (f.kind === 'general') this.general(f, dt);
  }
  private lull(f: Foe): void {
    const s = this.s, near = s.alive().some((p) => dist(p.m, f) <= SLEEP.lull.near);
    if (s.now < f.ai.next || !(near || f.ai.provoked > s.now)) return;
    const d = ENEMIES.lull;
    this.foes.attack(f, 0, { shape: { k: 'circle', r: SLEEP.lull.ring }, x: f.x, z: f.z, delay: d.windup, dmg: d.dmg, then: (hit) => { for (const p of hit) p.m.slow = Math.max(p.m.slow, SLEEP.lull.slow); } }, 0.5);
  }
  private general(f: Foe, dt: number): void {
    const s = this.s, ai = f.ai, d = ENEMIES.general;
    // dậy là gầm, đẩy mọi người ra
    if (!ai.roared) {
      ai.roared = true;
      this.call(0);
      this.foes.attack(f, 0, { shape: { k: 'circle', r: SLEEP.roar.r }, x: f.x, z: f.z, delay: SLEEP.roar.wind, dmg: SLEEP.roar.dmg, push: SLEEP.roar.push }, 0.4);
      return;
    }
    const p = this.foes.target(f);
    if (!p) return;
    const far = dist(p.m, f), yaw = yawTo(f.x, f.z, p.m.x, p.m.z);
    this.foes.turn(f, p.m.x, p.m.z, 4, dt);
    if (far > d.reach - 0.8) this.foes.go(f, p, 1, dt);
    if (s.now < ai.next || far > (ai.n % 2 ? SLEEP.slam.l : d.reach)) return;
    f.yaw = yaw;
    if (ai.n++ % 2) this.foes.attack(f, 2, { shape: { k: 'line', l: SLEEP.slam.l, w: SLEEP.slam.w }, x: f.x, z: f.z, yaw, delay: SLEEP.slam.wind, dmg: d.dmg * SLEEP.slam.mul, push: 5 }, 0.8);
    else this.foes.attack(f, 1, { shape: { k: 'cone', r: d.reach, a: 3.4 }, x: f.x, z: f.z, yaw, delay: d.windup, dmg: d.dmg, push: 8 }, 0.8);
  }
  private call(n: number): void {
    this.queue.push(...waveList(SLEEP.rage.waves[n], this.s.size, this.s.level));
    this.s.ev({ k: 'rage' });
  }
  /** Thả lính đã gọi: từ cửa hoặc góc phòng, xa người chơi, trong trần quái đang đánh của mức khó. Tướng chết thì thôi. */
  private reinforce(r: FloorRoom): void {
    const s = this.s;
    if (!this.queue.length) return;
    const room = this.inRoom(r.id);
    if (!room.some((f) => f.kind === 'general')) { this.queue.length = 0; return; }
    if (s.now < this.nextCall) return;
    // lính ra nhỏ giọt: mỗi lượt vài con, chạm trần thì hạ bớt mới có con khác vào thế chỗ, không vây kín người chơi
    const most = Math.min(LEVEL.alive[s.level][s.size - 1], SLEEP.rage.alive[s.size - 1]);
    let n = room.filter((f) => !f.ai.hold).length;
    if (n >= most || s.foes.size >= MAX_FOES) return;
    const mid = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    const doors = r.doors.map((id) => { const d = s.obj(id), dx = mid.x - d.x, dz = mid.z - d.z, l = Math.hypot(dx, dz) || 1; return { x: d.x + (dx / l) * 1.6, z: d.z + (dz / l) * 1.6 }; });
    const corners = [r.x0 + 1.5, r.x1 - 1.5].flatMap((x) => [r.z0 + 1.5, r.z1 - 1.5].map((z) => ({ x, z })));
    const up = s.alive(), spots = [...doors, ...corners].filter((a) => s.world.free(a.x, a.z, 0.8) && up.every((p) => dist(p.m, a) >= SLEEP.rage.far));
    // không có chỗ đủ xa thì chờ
    if (spots.length) this.nextCall = s.now + SLEEP.rage.gap;
    for (let k = SLEEP.rage.batch[s.size - 1]; k > 0 && spots.length && this.queue.length && n < most && s.foes.size < MAX_FOES; k--) {
      const a = spots[Math.floor(s.rand() * spots.length)], x = a.x + s.rand() - 0.5, z = a.z + s.rand() - 0.5;
      const at = s.world.free(x, z, 0.6) && up.every((p) => Math.hypot(p.m.x - x, p.m.z - z) >= SLEEP.rage.far) ? { x, z } : a;
      this.foes.spawn(this.queue.shift()!, at.x, at.z, r.id);
      n++;
    }
  }
  private hush(f: Foe, see: number): void {
    f.ai.drum = 0; f.ai.see = see; f.ai.efx = EF.CONE; f.act = ACT.IDLE;
    this.s.ev({ k: 'alarm', id: f.id, x: f.x, z: f.z, r: SLEEP.alarm.r, dur: 0 });
  }
  private watch(f: Foe, dt: number): void {
    const s = this.s, ai = f.ai;
    if (helpless(f, s.now)) { if (ai.drum) this.hush(f, 0); ai.see = 0; f.act = ACT.IDLE; ai.efx = EF.CONE; return; }
    if (ai.drum) {
      f.act = ACT.CAST;
      if (s.now < ai.drum) return;
      ai.drum = 0; ai.see = 0;
      s.ev({ k: 'alarm', id: f.id, x: f.x, z: f.z, r: SLEEP.alarm.r, dur: 0, ok: true });
      // câu đố: phiến đang đếm làm lại từ đầu, lính canh đi tiếp
      if (ai.tame) { ai.again = true; ai.goal = null; ai.efx = EF.CONE; ai.calm = s.now + 2; return; }
      for (const o of this.inRoom(f.room)) if (o.ai.sleep && dist(o, f) <= SLEEP.alarm.r) this.wake(o);
      ai.hold = false; ai.efx = 0; ai.next = s.now + 0.6;
      return;
    }
    const seen = s.now >= this.since + SLEEP.grace && s.now >= (ai.calm ?? 0) ? s.alive().find((p) => !(p.hiddenUntil > s.now) && coneSees(s.world, f, f.yaw, p.m)) : undefined;
    ai.see = seen ? ai.see + dt : Math.min(0, ai.see + dt);
    ai.efx = EF.CONE | (seen ? EF.SEEING : 0);
    if (seen) {
      // thấy người thì đứng lại nhìn
      f.act = ACT.IDLE;
      if (ai.see < SLEEP.view.see) return;
      const dur = SLEEP.alarm.wind * LEVEL.windup[s.level];
      f.yaw = yawTo(f.x, f.z, seen.m.x, seen.m.z); ai.drum = s.now + dur; ai.efx = EF.CONE | EF.SEEING | EF.ALARM;
      s.ev({ k: 'alarm', id: f.id, x: f.x, z: f.z, r: SLEEP.alarm.r, dur });
      s.ev({ k: 'eatk', id: f.id, n: 1, dur });
      return;
    }
    if (ai.look) {
      f.act = ACT.IDLE;
      // ngó quanh; lính canh của câu đố đứng yên, quay về phía tiếng động
      if (!ai.tame) f.yaw = ai.yaw + Math.sin((ai.look - s.now) * 2.2) * 1.2;
      if (s.now >= ai.look) { ai.look = 0; ai.goal = null; }
      return;
    }
    const to: V2 = ai.goal ?? ai.route[ai.i];
    const far = dist(f, to);
    // đứng ì (đích trong cột, sát tường) thì coi như tới
    ai.jam = far < (ai.near ?? Infinity) - 0.05 ? 0 : (ai.jam ?? 0) + dt;
    ai.near = ai.jam ? ai.near : far;
    if (far < 0.25 || ai.jam > 1.5) {
      ai.jam = 0; ai.near = Infinity;
      if (ai.goal) {
        ai.look = s.now + SLEEP.look; ai.yaw = f.yaw;
        if (ai.tame && dist(ai.from, f) > 0.5) f.yaw = yawTo(f.x, f.z, ai.from.x, ai.from.z);
      } else ai.i = (ai.i + 1) % ai.route.length;
      return;
    }
    const v = this.nav.dir(f.x, f.z, to.x, to.z, this.out);
    this.foes.turn(f, f.x + v.x, f.z + v.z, 5, dt);
    this.foes.step(f, v.x, v.z, ai.goal ? 1.3 : 1, dt);
  }

  // ── Chìa khoá ──
  private drop(f: Foe): void {
    const r = this.s.room(f.room), key = this.keyOf(r);
    if (!key) return;
    key.x = f.x; key.z = f.z;
    this.s.setObj(key, 1, 0);
  }
  private key(r: FloorRoom, dt: number): void {
    const s = this.s, key = this.keyOf(r);
    if (!key) return;
    const general = this.inRoom(r.id).find((f) => f.kind === 'general');
    if (key.st === 0 && general && (!general.ai.sleep || general.ai.wake)) s.setObj(key, 3, 0);
    if (key.st === 1) {
      const who = s.alive().find((p) => Math.hypot(p.m.x - key.x, p.m.z - key.z) <= SLEEP.steal.touch);
      if (who) this.won(r, key, who);
      return;
    }
    if (key.st !== 0) return;
    const holds = (p: Player) => !p.reviving && !!p.last && !!(p.last.b & BTN.USE) && Math.hypot(p.m.x - key.x, p.m.z - key.z) <= SLEEP.steal.range;
    const up = s.alive();
    let who = up.find((p) => p.id === this.thief && holds(p));
    if (!who) { who = up.find(holds); this.thief = who?.id ?? 0; this.stolen = 0; }
    if (who) this.stolen += dt / SLEEP.steal.time[s.level];
    if (this.stolen >= 1 - 1e-9) return this.won(r, key, who!);
    const v = Math.floor(this.stolen * 20) * 5;
    if (v !== key.v) s.setObj(key, 0, v);
  }
  /** Lấy được chìa: quái còn lại rã thành bụi, cửa mở. */
  private won(r: FloorRoom, key: ObjDef, who: Player): void {
    const s = this.s;
    this.thief = this.stolen = 0; this.queue.length = 0;
    s.setObj(key, 2, 0);
    s.ev({ k: 'use', id: who.id, obj: key.id });
    this.crumble(r.id);
    s.clear(r, 'clear');
  }
  private crumble(room: number): void {
    for (const f of this.inRoom(room)) {
      this.s.cancel(f);
      this.s.ev({ k: 'puff', id: f.id, x: f.x, z: f.z });
      this.s.foes.delete(f.id);
    }
  }

  // ── Câu đố ──
  private lure(r: FloorRoom, z: Lure, dt: number): void {
    const s = this.s, guard = this.inRoom(r.id).find((f) => f.ai.tame);
    const plates = z.plates.map((id) => s.obj(id));
    if (this.hint < 2 && s.now - this.since >= PUZZLE.hint[this.hint]) {
      this.hint++;
      s.ev({ k: 'room', id: r.id, what: 'hint', n: this.hint });
      // gợi ý thứ hai: coi như đã xong hai phiến
      if (this.hint === 2) for (const o of plates.filter((p) => p.st !== 2).slice(0, Math.max(0, 2 - plates.filter((p) => p.st === 2).length))) s.setObj(o, 2, 100);
    }
    const lit = plates.find((o) => o.st !== 2);
    if (!lit) {
      for (const id of z.grates) s.setObj(s.obj(id), 0);
      this.crumble(r.id);
      s.clear(r, 'solved');
      return;
    }
    if (!guard) return;
    if (guard.ai.again) { guard.ai.again = false; guard.ai.press = 0; }
    const on = !guard.ai.drum && Math.hypot(guard.x - lit.x, guard.z - lit.z) <= SLEEP.lure.on;
    guard.ai.press = on ? (guard.ai.press ?? 0) + dt / SLEEP.lure.press : 0;
    if (guard.ai.press >= 1 - 1e-9) { guard.ai.press = 0; s.setObj(lit, 2, 100); return; }
    const st = this.hint ? 3 : 1, v = Math.floor(guard.ai.press * 20) * 5;
    if (lit.st !== st || lit.v !== v) s.setObj(lit, st, v);
  }

  // ── Dọn ──
  reset(r: FloorRoom): void {
    this.live = -1; this.later.length = 0; this.shots.clear(); this.thief = this.stolen = 0; this.queue.length = 0;
    if (r.sleep) this.fill(r);
    const z = r.puzzle;
    if (z?.kind !== 'lure') return;
    for (const id of z.plates) this.s.setObj(this.s.obj(id), 0, 0);
    this.guard(r, z);
  }
  cleared(r: FloorRoom): void { if (r.sleep) this.spawnNext(); }
  left(p: Player): void { if (p.id === this.thief) this.thief = this.stolen = 0; }
}
