// Sông Bạch Hạc: lái bè, đá ngầm, hàng trôi, ba ngã sông, quái từ bờ nhảy lên, Ếch Ương và Kẻ Chống Sào.
// Bè đứng yên nên va chạm, đường đi, vùng báo không biết gì về nó: cả luật chỉ là ba số `s.raft` (shared/raft.ts).
import { ENEMIES, LEAP, LEVEL, PUZZLE, RAFT } from '../shared/config.ts';
import { course, forkAt, GATES, gateOf, laneAt, leftBehind, lockDist, middle, midOf, pullOf, rockDmg, rushLeft } from '../shared/raft.ts';
import type { Course, Goods } from '../shared/raft.ts';
import { inShape, yawTo } from '../shared/shapes.ts';
import { ACT } from '../shared/types.ts';
import type { EnemyKind, FloorRoom, GameEvent, Shape, V2 } from '../shared/types.ts';
import { inside } from './encounters.ts';
import type { Encounters } from './encounters.ts';
import { footing, helpless } from './foes.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim } from './sim.ts';

/** Bến của chặng bè vừa xong: chỗ đứng chắc chắn còn đi tiếp được. null = chưa xong chặng nào, hoặc tầng không có bè. */
export function landing(s: Sim): V2 | null {
  const def = s.floor.raft, id = def?.rooms.filter((k) => s.done.has(k)).at(-1);
  if (!def || id === undefined) return null;
  const r = s.room(id), c = middle(r), d = r.doors.map((k) => s.obj(k)).find((o) => (o.z - c.z) * def.dir > 0);
  return d ? { x: d.x, z: d.z + def.dir * 2 } : null;
}

type What = Extract<GameEvent, { k: 'raft' }>['what'];

export class Raft implements Part {
  private room: FloorRoom | null = null;
  private plan!: Course;
  /** vận tốc trôi và lái ngang */ private v = 0; private vx = 0;
  private rock = 0; private goods = 0; /** món vớt được, để dọn khi cả nhóm gục */ private loot: number[] = [];
  /** giây đã trôi; từ `limit` thì vướng bãi bồi */ private time = 0; private stuck = false; /** đang bị cuốn lùi: từ đâu, tới đâu, bắt đầu lúc nào */ private whirl: { dist: number; off: number; to: number; mid: number; at: number } | null = null;
  private hint = 0; private since = 0; private put = 0; /** số ngã đã qua */ private passed = 0;
  /** Đã nhắc còn rương bỏ lại trước chặng `room`: những ai đứng trên bè từ lúc nhắc, ai trong số đó đã bước xuống; go = có người lên lại rồi, khỏi chờ */
  private nag: { room: FloorRoom; on: Set<number>; off: Set<number>; go: boolean } | null = null;
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes, encounters: Encounters) {
    this.s = s; this.foes = foes;
    encounters.hold = (r) => this.wait(r);
    for (const id of s.floor.raft!.rooms) encounters.pace.set(id, {
      // vướng bãi bồi thì mốc sông không tới nữa, chỉ còn xét quân số
      due: (n) => n === 0 || this.stuck || (s.raft?.dist ?? 0) >= n * RAFT.wave,
      put: (kind, r) => this.board(kind, r),
      done: () => this.dock(),
    });
    foes.brains.set('frog', (f, p, dt) => this.frog(f, p, dt));
    foes.brains.set('poler', (f, p, dt) => this.poler(f, p, dt));
  }
  private ev(what: What, n = 0): void { this.s.ev({ k: 'raft', room: this.room!.id, what, n }); }

  tick(dt: number): void {
    const s = this.s, r = s.active;
    if (!r || !s.floor.raft!.rooms.includes(r.id)) { this.room = null; s.raft = null; this.boarding(); return; }
    if (this.room !== r || !s.raft) {
      this.room = r; this.plan = course(s.floor, r.id); this.v = this.vx = this.time = this.hint = 0; this.whirl = null;
      this.rock = this.goods = this.put = this.passed = 0; this.stuck = false; this.since = s.now;
      s.raft = { dist: 0, off: 0, end: 0 };
      this.ev('go');
    }
    if (this.whirl) return this.spin();
    this.steer(dt);
    this.drift(dt);
    if (r.puzzle?.kind === 'fork') this.forks();
    else if (!s.raft.end) { this.rocks(r); this.catches(r); }
  }
  wiped(): void {
    for (const id of this.loot) if (this.s.obj(id).st !== 2) this.s.setObj(this.s.obj(id), 2);
    this.loot = []; this.room = null; this.s.raft = null;
  }
  /** Còn rương chưa mở mà bè đi là mất: lần đầu thì nhắc rồi chờ, tới khi rương mở hoặc có người bước xuống rồi lên lại. */
  private wait(r: FloorRoom): boolean {
    const s = this.s;
    if (!leftBehind(s.floor, s.floor.objs.map((o) => s.obj(o.id)), r.id)) return false;
    if (this.nag?.room !== r) { this.nag = { room: r, on: new Set(), off: new Set(), go: false }; s.ev({ k: 'raft', room: r.id, what: 'chest', n: 0 }); }
    return !this.nag.go;
  }
  private boarding(): void {
    const g = this.nag;
    if (!g || g.go) return;
    for (const p of this.s.alive()) {
      if (!inside(g.room, p.m)) { if (g.on.has(p.id)) g.off.add(p.id); }
      else if (g.off.has(p.id) && inside(g.room, p.m, 1)) g.go = true;
      else g.on.add(p.id);
    }
  }
  /** Bè đã sang bến mới: cửa phía bến cũ đóng lại, sau nó chỉ còn sông. */
  cleared(r: FloorRoom): void {
    const s = this.s, def = s.floor.raft!;
    if (!def.rooms.includes(r.id)) return;
    for (const id of r.doors) { const d = s.obj(id); if ((d.z - middle(r).z) * def.dir < 0) s.setObj(d, 1); }
  }

  // ── Lái và trôi ──
  /** Kẻ Chống Sào tính như một người. */
  pull(): number {
    const r = this.room!, s = this.s;
    return pullOf(r, s.alive().map((p) => p.m), [...s.foes.values()].filter((f) => f.kind === 'poler' && !f.dead && f.room === r.id && f.spawn <= s.now && !helpless(f, s.now)));
  }
  private steer(dt: number): void {
    const q = this.s.raft!, F = RAFT.fork, fork = this.plan.forks[forkAt(this.plan, q.dist)], mid = midOf(this.plan, q.dist);
    // câu đố: gợi ý hai thì cây trôi bịt cửa sai, nước đưa vào cửa đúng; sát cửa thì bị hút vào cửa gần nhất
    const sucked = fork && !q.end ? (this.hint >= 2 ? fork.gate : fork.at - q.dist < F.pull ? gateOf(q.off - mid) : -1) : -1;
    const pull = q.end || sucked >= 0 ? 0 : this.pull(), rel = q.off - mid - (sucked >= 0 ? GATES[sucked] : 0), top = fork ? F.steer : RAFT.steer;
    // cập bến thì về giữa dòng cho kịp khớp cửa
    const home = -Math.sign(rel) * Math.min(sucked >= 0 ? F.steer : q.end ? 2.5 : RAFT.back, Math.abs(rel) / 0.4);
    const want = pull ? pull * top : home, half = fork ? F.gate : RAFT.half;
    this.vx += Math.max(-9 * dt, Math.min(9 * dt, want - this.vx));
    q.off += this.vx * dt;
    if (Math.abs(q.off - mid) > half) { q.off = mid + Math.sign(q.off - mid) * half; this.vx = 0; }
  }
  /** Đã bị hút và đã thẳng cửa: hết việc để lái thì nước cuốn qua luôn. */
  private caught(): boolean {
    const q = this.s.raft!, k = this.plan.forks[forkAt(this.plan, q.dist)], rel = q.off - (k?.mid ?? 0);
    return !!k && k.at - q.dist < RAFT.fork.pull && Math.abs(rel - GATES[gateOf(rel)]) < 2;
  }
  private drift(dt: number): void {
    const q = this.s.raft!, D = RAFT.dock;
    let want: number = RAFT.speed;
    if (q.end) want = Math.min(D.v, Math.sqrt(2 * D.a * Math.max(0, q.end - q.dist)));
    else if (this.stuck) want = 0;
    else {
      if (this.room!.puzzle) want *= rushLeft(this.plan, q.dist) || this.caught() ? RAFT.fork.rush : RAFT.fork.slow;
      this.time += dt;
      if (!this.room!.puzzle && this.time >= RAFT.limit) { this.stuck = true; this.ev('stuck'); }
    }
    this.v += Math.max(-4 * dt, Math.min(3 * dt, want - this.v));
    if (q.end && this.v > want) this.v = want;
    q.dist += this.v * dt;
  }
  /** Sạch quái rồi: bến trôi tới. true = đã khớp cửa. */
  private dock(): boolean {
    const q = this.s.raft;
    if (!q || !this.room) return false;
    if (!q.end) { q.end = q.dist + RAFT.dock.len; this.ev('dock'); return false; }
    if (q.end - q.dist > 0.05 || Math.abs(q.off - this.plan.end) > 0.02) return false;
    q.dist = q.end; q.off = this.plan.end;
    this.ev('end');
    return true;
  }

  // ── Đá ngầm ──
  private rocks(r: FloorRoom): void {
    const s = this.s, q = s.raft!, k = this.plan.rocks[this.rock], delay = RAFT.rock.warn * LEVEL.windup[s.level];
    if (!k || q.dist < k.at - lockDist(delay)) return;
    this.rock++;
    // vệt thò ra ngoài mạn thì cắt ở mép bè: không báo trên mặt nước, không quét quái còn đứng trên bờ. Trôi hẳn ngoài mạn thì thôi
    const lane = laneAt(k, q), left = Math.max(lane - RAFT.rock.w / 2, -RAFT.w / 2), right = Math.min(lane + RAFT.rock.w / 2, RAFT.w / 2);
    if (right - left < 0.5) return;
    const shape: Shape = { k: 'line', l: RAFT.d, w: right - left };
    const c = middle(r), dir = s.floor.raft!.dir, x = c.x + (left + right) / 2, z = c.z + (dir * RAFT.d) / 2, yaw = dir === 1 ? Math.PI : 0;
    s.tele({ kind: 'danger', shape, x, z, yaw, delay, dmg: RAFT.rock.dmg, push: RAFT.rock.push, then: () => this.sweep(r, shape, x, z, yaw) });
    s.ev({ k: 'rock', x, z, dur: delay });
  }
  private sweep(r: FloorRoom, lane: Shape, x: number, z: number, yaw: number): void {
    const s = this.s;
    for (const f of s.foes.values()) {
      if (f.dead || f.room !== r.id || (f.leap && s.now > f.leap.t0 && s.now < f.leap.t1) || !inShape(lane, x, z, yaw, f.x, f.z, f.r)) continue;
      s.hurtFoe(f, { by: null, dmg: rockDmg(s.size), chained: true, stun: RAFT.rock.stun, push: { x: Math.sign(f.x - x) || 1, z: 0, v: 9 } });
    }
  }

  // ── Hàng trôi ──
  private catches(r: FloorRoom): void {
    const s = this.s, q = s.raft!, g = this.plan.goods[this.goods];
    if (!g || q.dist < g.at) return;
    this.goods++;
    if (q.off * g.side < RAFT.goods.reach) return;
    this.haul(r, g);
    this.ev('catch', this.goods - 1);
  }
  private haul(r: FloorRoom, g: Goods): void {
    const s = this.s, c = middle(r), n = g.kind === 'heart' ? s.size + 1 : 1;
    for (let i = 0; i < n; i++) this.loot.push(s.addObj({ kind: g.kind, x: c.x + g.side * (RAFT.w / 2 - 1.4), z: c.z + (i - (n - 1) / 2) * 1.3, r: 0, st: 0, v: 0, room: r.id }).id);
    if (g.kind === 'heart') for (const p of s.alive()) { p.sh = Math.max(p.sh, RAFT.goods.armor[s.size - 1]); p.shUntil = Math.max(p.shUntil, s.now + RAFT.goods.last); }
  }

  // ── Ngã Ba Hạc ──
  private forks(): void {
    const s = this.s, q = s.raft!, F = RAFT.fork;
    if (this.hint < 2 && s.now - this.since >= PUZZLE.hint[this.hint]) { this.hint++; s.ev({ k: 'room', id: this.room!.id, what: 'hint', n: this.hint }); }
    // vừa chạm mốc cửa của ngã nào thì xét ngã đó; `passed` chỉ tăng khi vào đúng
    const k = this.plan.forks[this.passed];
    if (!k) { if (this.dock()) s.clear(this.room!, 'solved'); return; }
    if (q.dist < k.at) return;
    if (gateOf(q.off - k.mid) === k.gate) { this.ev('pass', this.passed++); return; }
    q.dist = k.at - 0.001; this.v = this.vx = 0;
    this.whirl = { dist: q.dist, off: q.off, to: k.at - F.len, mid: k.mid, at: s.now };
    this.ev('whirl', this.passed);
  }
  /** Vào sai: nước cuốn bè lùi về đúng đầu ngã đó, không mất máu. */
  private spin(): void {
    const q = this.s.raft!, w = this.whirl!, t = Math.min(1, (this.s.now - w.at) / RAFT.fork.whirl), k = t * t * (3 - 2 * t);
    q.dist = w.dist + (w.to - w.dist) * k; q.off = w.off + (w.mid - w.off) * k;
    if (t >= 1) this.whirl = null;
  }

  // ── Quái nhảy từ bờ lên ──
  /** Bờ gần hơn thì nhảy từ đó; bè ở giữa dòng thì hai bờ thay nhau. */
  private board(kind: EnemyKind, r: FloorRoom): void {
    const s = this.s, c = middle(r), off = s.raft?.off ?? 0, n = this.put++, side = Math.abs(off) > 1.5 ? Math.sign(off) : n % 2 ? 1 : -1;
    const shore = RAFT.w / 2 + RAFT.half - side * off + 1.2, z = c.z + ((n * 0.382) % 1 - 0.5) * (RAFT.d - 4);
    const f = this.foes.spawn(kind, c.x + side * shore, z, r.id), up = s.alive();
    if (kind === 'frog' && up.length) { const p = up[Math.floor(s.rand() * up.length)]; f.spawn = s.now; this.pounce(f, p.m, RAFT.leap.crouch, RAFT.leap.fly); return; }
    const at = footing(s, f, c.x + side * (3.5 + s.rand() * 3), z + (s.rand() - 0.5) * 2, c), wait = RAFT.leap.crouch + (n % 4) * 0.15, t0 = s.now + wait;
    const tid = s.tele({ kind: 'ally', shape: { k: 'circle', r: f.r + 0.3 }, x: at.x, z: at.z, delay: wait + RAFT.leap.fly, dmg: 0, foe: f });
    this.fly(f, at, tid, t0, t0 + RAFT.leap.fly);
    f.spawn = f.leap!.t1; f.ai.next = Math.max(f.ai.next, f.leap!.t1 + 0.3);
  }
  private fly(f: Foe, at: V2, tid: number, t0: number, t1: number): void {
    f.yaw = yawTo(f.x, f.z, at.x, at.z); f.kx = f.kz = 0;
    f.leap = { fx: f.x, fz: f.z, x: at.x, z: at.z, t0, t1, up: Math.min(LEAP.maxUp + 0.6, LEAP.up + Math.hypot(at.x - f.x, at.z - f.z) * LEAP.perM) };
    this.s.ev({ k: 'leap', id: f.id, tid, ...f.leap });
  }

  /** Ếch Ương nhảy đè: chỗ đáp chốt trước khi báo; đáp xong ngồi thở, đó là lúc đánh nó. */
  private pounce(f: Foe, to: V2, crouch: number, air: number): void {
    const s = this.s, at = footing(s, f, to.x, to.z, middle(s.room(f.room)));
    const { tid, delay } = this.foes.attack(f, 0, { shape: { k: 'circle', r: RAFT.frog.r }, x: at.x, z: at.z, delay: crouch + air - 1e-6, dmg: ENEMIES.frog.dmg, push: 5, then: () => { f.x = at.x; f.z = at.z; } }, RAFT.frog.pant);
    this.fly(f, at, tid, s.now + delay * (crouch / (crouch + air)), s.now + delay);
  }
  private frog(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, def = ENEMIES.frog;
    if (this.foes.busy(f)) return;
    f.act = ACT.IDLE;
    if (!p) return;
    this.foes.turn(f, p.m.x, p.m.z, 5, dt);
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z);
    if (s.now >= f.ai.next && !((f.snare ?? 0) > s.now) && d <= def.reach) this.pounce(f, p.m, LEAP.crouch, def.windup - LEAP.crouch);
    else if (d > 4) this.foes.go(f, p, 1, dt);
  }

  /** Kẻ Chống Sào: lên ván bên ít người mà chống ngược lại; ai tới gần thì quét sào. */
  private poler(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, r = s.room(f.room), ai = f.ai, def = ENEMIES.poler, c = middle(r);
    if (this.foes.busy(f)) return;
    f.act = ACT.IDLE;
    if (p && s.now >= ai.next && Math.hypot(p.m.x - f.x, p.m.z - f.z) <= def.reach) {
      const yaw = yawTo(f.x, f.z, p.m.x, p.m.z);
      f.yaw = yaw;
      this.foes.attack(f, 0, { shape: { k: 'line', ...RAFT.pole }, x: f.x, z: f.z, yaw, delay: def.windup, dmg: def.dmg, push: 6 }, 0.8);
      return;
    }
    let n = 0;
    for (const q of s.alive()) n += Math.sign(q.m.x - c.x);
    if (n && s.now >= (ai.turnAt ?? 0)) { ai.board = -Math.sign(n); ai.turnAt = s.now + 3; }
    const x = c.x + (ai.board ?? ai.side) * (RAFT.w / 2 - RAFT.board / 2);
    if (Math.abs(x - f.x) > 0.5) { const v = this.foes.path(f, { x, z: f.z }); this.foes.step(f, v.x, v.z, 1, dt); this.foes.turn(f, x, f.z, 8, dt); }
    else if (p) this.foes.turn(f, p.m.x, p.m.z, 5, dt);
  }
}
