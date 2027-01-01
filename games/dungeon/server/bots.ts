// Bot chơi như người: đọc những gì thấy trên màn hình, chỉ tác động qua Input, có độ trễ phản xạ và sai số ngắm.
import { rng } from '@hub/core/math.ts';
import { CLASSES, COMBO_GAP, DOWN, ENEMIES, MOVE, USE_RANGE, ZEUS, cleave } from '../shared/config.ts';
import { inShape, yawTo } from '../shared/shapes.ts';
import { BTN } from '../shared/types.ts';
import type { FloorData, FloorRoom, Input, ObjDef, Puzzle, Shape, Slot, V2 } from '../shared/types.ts';
import type { Game } from './game.ts';
import { Nav } from './nav.ts';
import type { Player } from './player.ts';
import { chop, play as playFell } from './botplay/fell.ts';
import { play as playBamboo } from './botplay/bamboo.ts';
import { play as playLantern } from './botplay/lantern.ts';
import { play as playRaft } from './botplay/raft.ts';
import { play as playKeeper } from './botplay/keeper.ts';
import { play as playCapture } from './botplay/capture.ts';
import { play as playMind } from './botplay/mind.ts';
import { play as playRooms } from './botplay/rooms.ts';
import { play as playTide } from './botplay/tide.ts';
import { play as playSleep } from './botplay/sleep.ts';
import { mirrorSolution } from './puzzles.ts';
import type { Foe } from './sim.ts';

const navs = new WeakMap<FloorData, Nav>();
/** tỉ lệ đòn bot không để ý */
const LAPSE = 0.2;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export class Bot {
  private q = 0; private prev = 0;
  private rand: () => number;
  readonly out: Input = { q: 0, mx: 0, mz: 0, yaw: 0, b: 0, ax: 0, az: 0 };
  private dirv: V2 = { x: 0, z: 0 };
  private err: V2 = { x: 0, z: 0 }; private errAt = 0;
  private react = new Map<number, number>();
  private floor: FloorData | null = null; private nav!: Nav;
  private seen = new Set<number>(); private seenRoom = -1;
  private want = -1; private wantAt = 0; private skip = new Set<number>();
  private jam = 0; private stuckAt = 0; private last: V2 = { x: 0, z: 0 }; private sideUntil = 0; private side = 1;
  /** biết lái bè; tắt để đo phần lợi của việc lái. helm = bên đang muốn lái */ steer = true; helm: -1 | 0 | 1 = 0; helmAt = 0;
  readonly g: Game; readonly p: Player;
  constructor(g: Game, p: Player, seed = p.id) { this.g = g; this.p = p; this.rand = rng(seed * 2654435761); }

  /** Tin server gửi riêng cho mình: chỉ cần ô an toàn. */
  hear(raw: string): void {
    if (!raw.startsWith('{"t":"seer"')) return;
    const m = JSON.parse(raw) as { room: number; safe: number[] | null };
    if (m.room !== this.seenRoom) { this.seenRoom = m.room; this.seen.clear(); }
    for (const i of m.safe ?? []) this.seen.add(i);
  }
  pickBoon(offer: readonly string[]): number {
    for (const id of ['vigor', 'might', 'breaker', 'haste']) { const i = offer.indexOf(id); if (i >= 0) return i; }
    return 0;
  }

  think(): Input {
    const g = this.g, p = this.p, o = this.out;
    if (this.floor !== g.floor) {
      this.floor = g.floor;
      let nav = navs.get(g.floor);
      if (!nav) navs.set(g.floor, (nav = new Nav(g)));
      this.nav = nav; this.seen.clear(); this.react.clear(); this.skip.clear();
    }
    if (g.now >= this.errAt) { this.errAt = g.now + 0.4; this.err.x = (this.rand() - 0.5) * 0.8; this.err.z = (this.rand() - 0.5) * 0.8; }
    // đánh lại phòng thì đường an toàn đổi, quên cái cũ
    if (!g.active) this.seen.clear();
    o.q = ++this.q; o.mx = o.mz = o.b = 0; o.yaw = p.m.yaw;
    o.ax = p.m.x + Math.sin(p.m.yaw) * 3; o.az = p.m.z + Math.cos(p.m.yaw) * 3;
    if (p.life !== 'ghost' && (playCapture(this) || playMind(this) || playRooms(this) || playTide(this) || playSleep(this) || playKeeper(this) || playLantern(this) || playFell(this) || playRaft(this) || playBamboo(this))) { /* trò tách người tự lo */ }
    else if (p.life === 'ghost') this.ghost();
    else if (p.life === 'up' && !this.dodge() && !this.revive()) {
      const r = g.active;
      if (!r) this.travel();
      else if (r.puzzle) this.puzzle(r);
      else this.fight(r);
    }
    this.unstick();
    this.prev = o.b;
    return o;
  }

  // ── Việc cơ bản ──
  /** thứ tự trong nhóm, từ 1: dùng để đứng so le. Không dùng id vì lane đánh số cộng dồn qua các phòng. */
  private get nth(): number { return [...this.g.all()].indexOf(this.p) + 1; }
  face(x: number, z: number): void { const o = this.out; o.ax = x; o.az = z; o.yaw = yawTo(this.p.m.x, this.p.m.z, x, z); }
  /** đi tới (x,z), dừng cách `stop`; true = đã tới */
  go(x: number, z: number, stop = 0.3): boolean {
    const m = this.p.m, d = Math.hypot(x - m.x, z - m.z);
    if (d <= stop) return true;
    const v = this.nav.dir(m.x, m.z, x, z, this.dirv), k = Math.min(1, Math.max(0.35, (d - stop) / 0.8));
    this.out.mx = v.x * k; this.out.mz = v.z * k;
    this.face(m.x + v.x * 3, m.z + v.z * 3);
    return false;
  }
  private unstick(): void {
    const g = this.g, m = this.p.m, o = this.out;
    if (g.now - this.stuckAt >= 0.7) {
      const stuck = Math.hypot(o.mx, o.mz) > 0.5 && dist(m, this.last) < 0.5;
      this.jam = stuck ? this.jam + 1 : 0;
      // bị thùng vây kín thì bốc một cái lên
      if (this.jam >= 4 && this.p.carry < 0) this.tap(BTN.USE);
      if (stuck) { this.sideUntil = g.now + 0.4; this.side = this.rand() < 0.5 ? 1 : -1; }
      this.stuckAt = g.now; this.last.x = m.x; this.last.z = m.z;
    }
    if (this.sideUntil > g.now && (o.mx || o.mz)) { const x = o.mx; o.mx = -o.mz * this.side; o.mz = x * this.side; }
  }
  /** nút bấm một phát: phải nhả giữa hai lần */
  tap(b: number): void { if (!(this.prev & b)) this.out.b |= b; }
  /** món này đã thử mà không tới được */ skipped(id: number): boolean { return this.skip.has(id); }
  /** ngẫu nhiên có hạt của riêng bot này */ roll(): number { return this.rand(); }
  ready(s: Slot): boolean { return this.g.now >= this.p.cd[s]; }
  team(): Player[] { return this.g.alive(this.p.realm).sort((a, b) => a.id - b.id); }

  // ── Né ──
  dodge(): boolean {
    const g = this.g, m = this.p.m, now = g.now, pad = MOVE.radius + 0.25;
    let soon = Infinity, from: Foe | undefined;
    const hot: { x: number; z: number; shape: Parameters<typeof inShape>[0]; yaw: number }[] = [];
    for (const t of g.teles) {
      const q = t.o;
      if (q.kind === 'ally' || q.kind === 'stack' || (q.dmg <= 0 && (q.shape.k !== 'line' || !q.foe))) continue;
      let at = this.react.get(t.tid);
      // như người: phản xạ một phần tư giây, thỉnh thoảng mải đánh mà không thấy
      if (at === undefined) this.react.set(t.tid, (at = this.rand() < LAPSE ? Infinity : t.t1 - q.delay + 0.25 + this.rand() * 0.25));
      if (now < at) continue;
      const h = { x: q.follow?.m.x ?? q.x, z: q.follow?.m.z ?? q.z, shape: q.shape, yaw: q.yaw ?? 0 };
      hot.push(h);
      if (t.t1 < soon && inShape(h.shape, h.x, h.z, h.yaw, m.x, m.z, pad)) { soon = t.t1; from = q.foe; }
    }
    for (const j of g.projs) {
      if (!j.foe) continue;
      const dx = m.x - j.x, dz = m.z - j.z, f = dx * j.dx + dz * j.dz;
      if (f < 0 || f > 7 || Math.abs(dx * j.dz - dz * j.dx) > 0.9) continue;
      hot.push({ x: j.x, z: j.z, shape: { k: 'line', l: 9, w: 0.8 }, yaw: Math.atan2(j.dx, j.dz) });
      soon = Math.min(soon, now + f / j.speed); from = j.foe;
    }
    if (soon === Infinity) return false;
    const safe = (x: number, z: number) => hot.every((h) => !inShape(h.shape, h.x, h.z, h.yaw, x, z, pad));
    for (const d of [1, 2, 3, 4, 5.5, 7]) {
      const a0 = this.rand() * 6.28;
      for (let k = 0; k < 16; k++) {
        const a = a0 + (k * Math.PI) / 8, x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d;
        if (!safe(x, z) || !this.nav.clear(m.x, m.z, x, z) || !g.world.free(x, z, MOVE.radius)) continue;
        this.out.mx = Math.sin(a); this.out.mz = Math.cos(a);
        const late = d / MOVE.speed > soon - now - 0.08;
        if (late && CLASSES[this.p.cls].guard && from && d > 2) { this.out.mx = this.out.mz = 0; this.face(from.x, from.z); this.out.b |= BTN.B; return true; }
        this.face(x, z);
        if (late) this.tap(BTN.DASH);
        return true;
      }
    }
    this.tap(BTN.DASH);
    return false;
  }

  private revive(): boolean {
    const m = this.p.m;
    let who: Player | null = null;
    for (const q of this.g.all()) if (q !== this.p && q.life === 'down' && !q.awaySince && (!who || dist(m, q.m) < dist(m, who.m))) who = q;
    if (!who) return false;
    // không lội vào lưới chông để cứu: chỉ đứng ngoài mép mà với
    const z = this.g.active?.puzzle;
    if (z?.kind === 'seer') {
      const lo = z.z0, hi = z.z0 + z.nz * z.size, edge = z.dir === 1 ? lo - 0.8 : hi + 0.8;
      const tz = who.m.z > lo - 0.5 && who.m.z < hi + 0.5 ? edge : who.m.z;
      if (Math.abs(tz - who.m.z) > DOWN.range - 0.2 || (m.z > lo && m.z < hi)) return false;
      if (this.go(who.m.x, tz, 0.3)) this.out.b |= BTN.USE;
      return true;
    }
    // chỉ người gần nhất đi cứu
    if (this.team().some((q) => q !== this.p && dist(q.m, who!.m) < dist(m, who!.m) - 0.5)) return false;
    if (this.go(who.m.x, who.m.z, DOWN.range - 0.5)) this.out.b |= BTN.USE;
    return true;
  }
  private ghost(): void {
    const mate = this.team()[0];
    if (!mate) return;
    this.go(mate.m.x, mate.m.z, 2);
    for (const f of this.g.foes.values()) if (dist(f, this.p.m) <= DOWN.ghostR && this.ready('a')) { this.tap(BTN.A); break; }
  }

  // ── Đi giữa các phòng ──
  private travel(): void {
    const g = this.g, m = this.p.m, hp = this.p.hp / this.p.mhp;
    let goal: ObjDef | null = null;
    // lỡ nhặt thùng thì ném đi cho khỏi tự vây mình
    if (this.p.carry >= 0) { this.face(m.x * 0.5, m.z + (m.z > 0 ? -7 : 7)); return this.tap(BTN.A); }
    for (const o of g.objs.values()) {
      if (this.skip.has(o.id)) continue;
      if (o.kind === 'heart' && o.st !== 2 && hp < 0.8 && dist(o, m) < 8 && this.nav.clear(m.x, m.z, o.x, o.z)) { this.go(o.x, o.z, 0.3); return; }
      if (o.kind === 'camp' && o.st === 0 && this.team().some((q) => q.hp < q.mhp * 0.8)) goal = o;
      else if (o.kind === 'chest' && o.st === 0 && !goal && (g.done.has(o.room) || ['camp', 'exit'].includes(g.room(o.room).kind))) goal = o;
    }
    if (goal) {
      if (goal.id !== this.want) { this.want = goal.id; this.wantAt = g.now; }
      else if (g.now - this.wantAt > 20) this.skip.add(goal.id);
    }
    if (!goal) {
      const next = g.floor.rooms.find((r) => (r.kind === 'fight' || r.kind === 'puzzle' || r.kind === 'boss') && !g.done.has(r.id));
      if (next) {
        const z = next.puzzle;
        // hành lang chông: dừng trước lưới, đừng đi vào giữa phòng
        const mz = z?.kind === 'seer' ? (z.dir === 1 ? next.z0 + 1.8 : next.z1 - 1.8) : (next.z0 + next.z1) / 2 + (this.nth > 2 ? 1.2 : 0);
        this.go((next.x0 + next.x1) / 2 + (this.nth % 2 ? 1 : -1), mz, z?.kind === 'seer' ? 0.4 : 1);
        return;
      }
      goal = [...g.objs.values()].find((o) => o.kind === 'stairs' && o.st === 1) ?? null;
    }
    if (goal && this.go(goal.x, goal.z, USE_RANGE - 0.08)) { this.face(goal.x, goal.z); this.tap(BTN.USE); }
  }

  // ── Đánh ──
  pickFoe(): Foe | null {
    const m = this.p.m;
    let best: Foe | null = null, bs = Infinity;
    for (const f of this.g.foes.values()) {
      if (f.dead || f.immune || f.spawn > this.g.now) continue;
      let s = dist(m, f);
      if (f.ai.state === 'revive') s -= 8;
      else if (f.kind === 'caster' || f.kind === 'shooter') s -= 3;
      else if (f.kind === 'skull') s -= 2;
      else if (f.kind === 'moth') s -= 3;
      if (!this.g.world.los(m, f)) s += 10;
      if (s < bs) { bs = s; best = f; }
    }
    return best;
  }
  private around(x: number, z: number, r: number): number {
    let n = 0;
    for (const f of this.g.foes.values()) if (!f.dead && !f.immune && Math.hypot(f.x - x, f.z - z) <= r + f.r) n++;
    return n;
  }
  /** hướng (chỉ bằng một con quái) để vùng thẳng toả từ mình trùm nhiều quái nhất */
  private lane(shape: Shape): { x: number; z: number; n: number } | null {
    const g = this.g, m = this.p.m;
    const live = [...g.foes.values()].filter((f) => !f.dead && !f.immune && f.spawn <= g.now && g.world.los(m, f));
    let best: { x: number; z: number; n: number } | null = null;
    for (const f of live) {
      const yaw = yawTo(m.x, m.z, f.x, f.z);
      if (!inShape(shape, m.x, m.z, yaw, f.x, f.z, f.r)) continue;
      const n = live.filter((o) => inShape(shape, m.x, m.z, yaw, o.x, o.z, o.r)).length;
      if (!best || n > best.n) best = { x: f.x, z: f.z, n };
    }
    return best;
  }
  private light(r: FloorRoom): boolean {
    const g = this.g, p = this.p;
    const boss = [...g.foes.values()].find((f) => ENEMIES[f.kind].boss);
    if (!boss?.immune || [...g.foes.values()].some((f) => f.kind === 'pile')) return false;
    const dark = [...g.objs.values()].filter((o) => o.kind === 'brazier' && o.room === r.id && o.st === 0);
    if (!dark.length) return false;
    // mỗi người một chậu cho đỡ giẫm chân nhau
    const team = this.team(), o = dark[Math.max(0, team.indexOf(p)) % dark.length];
    if (CLASSES[p.cls].elem && p.el === 'fire' && dist(p.m, o) < 14 && g.world.los(p.m, o)) { this.face(o.x, o.z); this.out.b |= BTN.A; }
    else if (this.go(o.x, o.z, USE_RANGE - 0.3)) { this.face(o.x, o.z); this.out.b |= BTN.USE; }
    return true;
  }
  fight(r: FloorRoom): void {
    const g = this.g, p = this.p, m = p.m, o = this.out;
    const stack = g.teles.find((t) => t.o.kind === 'stack' && t.o.follow && t.o.follow !== p);
    if (stack) { this.go(stack.o.follow!.m.x, stack.o.follow!.m.z, 1.5); return; }
    if (this.light(r) || chop(this, r)) return;
    const f = this.pickFoe(), team = this.team();
    const low = team.reduce((a, b) => (b.hp / b.mhp < a.hp / a.mhp ? b : a), p), lowHp = low.hp / low.mhp;
    if (CLASSES[p.cls].tie) {
      const hurt = team.filter((q) => q.hp < q.mhp * 0.55).length, down = g.all().some((q) => q.life === 'down' && dist(q.m, m) < 8.5);
      if (this.ready('r') && (down || hurt >= Math.min(2, team.length))) {
        // sét giáng tại chỗ bấm: đang khoẻ và không ai gấp thì vào sát quái rồi mới bấm
        const near = f && dist(f, m) < 8 && g.world.los(m, f) ? f : null;
        if (!down && lowHp > 0.35 && p.hp > p.mhp * 0.6 && near && dist(near, m) > ZEUS.r - 1) { this.go(near.x, near.z, ZEUS.r - 1.5); return; }
        this.tap(BTN.R);
      }
      if (this.ready('q') && lowHp < 0.8 && dist(low.m, m) < 11) { this.tap(BTN.Q); this.face(low.m.x, low.m.z); return; }
    }
    if (p.hp < p.mhp * 0.5) for (const h of g.objs.values()) if (h.kind === 'heart' && h.st !== 2 && dist(h, m) < 9 && this.nav.clear(m.x, m.z, h.x, h.z)) { this.go(h.x, h.z, 0.3); return; }
    if (!f) { this.go((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 4); return; }
    const d = dist(m, f), see = g.world.los(m, f), elite = f.mhp >= 250;
    const lead = CLASSES[p.cls].melee ? 0 : d / (CLASSES[p.cls].skills.a.speed ?? 20);
    const ax = f.x + f.vx * lead + this.err.x, az = f.z + f.vz * lead + this.err.z;
    if (CLASSES[p.cls].melee) {
      const reach = 2.2 + f.r * 0.6;
      if (d > reach) this.go(f.x, f.z, reach);
      this.face(ax, az);
      if (d <= reach + 0.5) {
        // giáo đâm thẳng: chọn hướng xiên được nhiều con nhất
        const next = p.combo === 2 || g.now - p.comboAt > COMBO_GAP - 0.1 ? 0 : p.combo + 1;
        const row = next < 2 ? this.lane(cleave(next)) : null;
        if (row && row.n > 1) this.face(row.x, row.z);
        o.b |= BTN.A;
      }
      if (this.ready('q') && d < 5 && (d > 2 || f.ai.state === 'revive')) this.tap(BTN.Q);
      if (this.ready('r') && (this.around(m.x, m.z, 8) >= 4 || lowHp < 0.5 || elite)) this.tap(BTN.R);
      return;
    }
    const near = CLASSES[p.cls].tie ? 5 : 6;
    let close: Foe | null = null;
    for (const e of g.foes.values()) if (!e.dead && e.spawn <= g.now && e.kind !== 'pile' && dist(e, m) < near - 1 + e.r && (!close || dist(e, m) < dist(close, m))) close = e;
    // khiên chắn đạn: một mình thì dụ nó đập rồi đánh lúc hở, có bạn thì vòng ra
    const bait = f.block && team.length === 1;
    let mx = 0, mz = 0;
    if (bait && d > 2.4) { this.go(f.x, f.z, 2.2); mx = o.mx; mz = o.mz; }
    else if (bait) {/* đứng chờ, né lo phần còn lại */}
    else if (!see || d > 12) { this.go(f.x, f.z, see ? 9 : 2); mx = o.mx; mz = o.mz; }
    else if (close) {
      // lùi vòng theo tâm phòng để không bị dồn góc
      const dx = m.x - close.x, dz = m.z - close.z, l = Math.hypot(dx, dz) || 1;
      const cx = (r.x0 + r.x1) / 2 - m.x, cz = (r.z0 + r.z1) / 2 - m.z, c = Math.hypot(cx, cz) || 1, pull = Math.min(1, c / 7);
      mx = dx / l + (cx / c) * pull; mz = dz / l + (cz / c) * pull;
      if (!g.world.free(m.x + mx, m.z + mz, MOVE.radius)) { mx = -dz / l; mz = dx / l; }
      const n = Math.hypot(mx, mz) || 1;
      mx /= n; mz /= n;
    }
    this.face(ax, az);
    o.mx = mx; o.mz = mz;
    if (see) o.b |= BTN.A;
    const crowd = this.around(f.x, f.z, 3);
    if (p.cls === 'mage') {
      if (p.el !== 'fire') this.tap(BTN.B);
      const ride = this.ready('r') ? this.lane(CLASSES[p.cls].skills.r.shape!) : null;
      if (ride && (ride.n >= 3 || (elite && see))) { this.tap(BTN.R); this.face(ride.x, ride.z); }
      else if (this.ready('q') && see && (crowd >= 2 || elite || f.block)) this.tap(BTN.Q);
    } else if (p.cls === 'archer') {
      if (this.ready('r') && (crowd >= 3 || elite)) this.tap(BTN.R);
      else if (this.ready('q') && (elite || crowd >= 2 || f.block)) this.tap(BTN.Q);
      else if (this.ready('b') && crowd >= 3) this.tap(BTN.B);
    } else if (lowHp < 0.85 && low !== p && dist(low.m, m) < 10.5) { o.b |= BTN.B; o.ax = low.m.x; o.az = low.m.z; }
  }

  // ── Câu đố ──
  private puzzle(r: FloorRoom): void {
    const z = r.puzzle!;
    if (z.kind === 'plates') this.plates(z, r.id);
    else if (z.kind === 'mirrors') this.mirrors(z);
    else if (z.kind === 'seer') this.seerRoom(r, z);
  }
  private plates(z: Extract<Puzzle, { kind: 'plates' }>, room: number): void {
    const g = this.g, p = this.p, team = this.team(), me = team.indexOf(p);
    const plates = z.plates.map((id) => g.obj(id));
    const crates = [...g.objs.values()].filter((o) => o.kind === 'crate' && o.st !== 2 && o.room === room);
    const covered = (a: V2) => crates.some((c) => c.st === 0 && dist(c, a) <= 0.9);
    if (me === 0) {
      // thiếu người thì lấy thùng đè phần còn lại
      const empty = plates.slice(team.length).find((a) => !covered(a));
      if (empty) {
        if (p.carry >= 0) {
          if (dist(p.m, empty) > 7) this.go(empty.x, empty.z, 6);
          else { this.face(empty.x, empty.z); this.tap(BTN.A); }
          return;
        }
        const c = crates.find((c) => c.st === 0 && !plates.some((a) => dist(c, a) <= 0.9));
        if (c && this.go(c.x, c.z, 1.7)) { this.face(c.x, c.z); this.tap(BTN.USE); }
        return;
      }
    }
    const mine = plates[me];
    if (mine) this.go(mine.x, mine.z, 0.4);
  }
  private mirrors(z: Extract<Puzzle, { kind: 'mirrors' }>): void {
    const g = this.g, team = this.team(), me = team.indexOf(this.p);
    const sol = mirrorSolution(g.floor, z), i = z.mirrors.findIndex((id, k) => g.obj(id).v % 4 !== sol[k] % 4);
    if (me === 0 && i >= 0) {
      const o = g.obj(z.mirrors[i]);
      if (this.go(o.x, o.z, 1.5)) { this.face(o.x, o.z); if (g.now >= this.errAt - 0.2) this.tap(BTN.USE); }
    } else if (z.plate !== null && me === Math.min(1, team.length - 1)) {
      const o = g.obj(z.plate);
      this.go(o.x, o.z, 0.4);
    }
  }
  private seerRoom(r: FloorRoom, z: Extract<Puzzle, { kind: 'seer' }>): void {
    const g = this.g, p = this.p, m = p.m, team = this.team(), altar = g.obj(z.altar), lever = g.obj(z.lever), s = z.size;
    const archer = team.find((q) => CLASSES[q.cls].pull), walker = team.find((q) => CLASSES[q.cls].melee) ?? team[0];
    if (archer) {
      if (p === archer) {
        if (this.go(altar.x - 1.6, altar.z, 0.6)) { this.face(lever.x, lever.z); this.out.b |= BTN.A; }
      } else this.go(altar.x - 3 - this.nth, altar.z, 1);
      return;
    }
    const centre = (i: number): V2 => ({ x: z.x0 + ((i % z.nx) + 0.5) * s, z: z.z0 + (Math.floor(i / z.nx) + 0.5) * s });
    const row = Math.floor((m.z - z.z0) / s), inGrid = row >= 0 && row < z.nz;
    const past = z.dir === 1 ? row >= z.nz : row < 0;
    if (p !== walker) {
      // đứng né sang bên, nhường bục cho người dò đường
      this.go(altar.x - 2.5 - this.nth, altar.z - z.dir * 0.3, 0.5);
      return;
    }
    if (past) { if (this.go(lever.x, lever.z, 1.8)) { this.face(lever.x, lever.z); this.tap(BTN.USE); } return; }
    // đang đứng trong lưới thì tìm đường từ ô của mình, không quay ra đầu
    const cell = inGrid ? row * z.nx + Math.min(z.nx - 1, Math.max(0, Math.floor((m.x - z.x0) / s))) : -1;
    const path = this.seenRoom === r.id ? this.route(z, cell) : null;
    if (!path) { this.go(altar.x, altar.z, 1.3); return; }
    const here = inGrid ? path.indexOf(cell) : -1;
    let to: V2;
    if (here < 0) {
      const a = centre(path[0]), edge = z.dir === 1 ? z.z0 : z.z0 + z.nz * s, out = Math.abs(m.z - edge);
      const aligned = Math.abs(m.x - a.x) < 0.35 && (z.dir === 1 ? m.z < a.z : m.z > a.z);
      if (!aligned) {
        // sát mép lưới thì lùi ra trước; còn lại để tìm đường lo, khỏi vướng bục
        if (out < 0.2) to = { x: m.x, z: edge - z.dir * 0.4 };
        else { this.go(a.x, edge - z.dir * 0.38, 0.1); return; }
      } else to = a;
    } else {
      const a = centre(path[here]), b = here + 1 < path.length ? centre(path[here + 1]) : { x: a.x, z: a.z + z.dir * (s + 0.5) };
      // lệch ngang quá thì về giữa ô rồi mới rẽ, khỏi quẹt góc ô sai
      const off = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? Math.abs(m.z - a.z) : Math.abs(m.x - a.x);
      to = off > 0.35 ? a : b;
    }
    const d = dist(m, to);
    if (d < 0.05) return;
    const k = Math.min(1, Math.max(0.3, d / 1.2));
    this.out.mx = ((to.x - m.x) / d) * k; this.out.mz = ((to.z - m.z) / d) * k;
    this.face(to.x, to.z);
  }
  /** đường trong những ô đã thấy, từ hàng lối vào tới hàng cuối */
  private route(z: Extract<Puzzle, { kind: 'seer' }>, at: number): number[] | null {
    const first = z.dir === 1 ? 0 : z.nz - 1, end = z.dir === 1 ? z.nz - 1 : 0;
    const from = new Map<number, number>(), queue: number[] = [];
    if (this.seen.has(at)) { from.set(at, -1); queue.push(at); }
    else for (let x = 0; x < z.nx; x++) { const i = first * z.nx + x; if (this.seen.has(i)) { from.set(i, -1); queue.push(i); } }
    for (let h = 0; h < queue.length; h++) {
      const i = queue[h], x = i % z.nx, y = Math.floor(i / z.nx);
      if (y === end) {
        const path = [i];
        for (let c = from.get(i)!; c >= 0; c = from.get(c)!) path.unshift(c);
        return path;
      }
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const n = b * z.nx + a;
        if (a >= 0 && a < z.nx && b >= 0 && b < z.nz && this.seen.has(n) && !from.has(n)) { from.set(n, i); queue.push(n); }
      }
    }
    return null;
  }
}
