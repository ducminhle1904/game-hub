// Bot chơi như người: đọc những gì thấy trên màn hình, chỉ tác động qua Input, có độ trễ phản xạ và sai số ngắm.
import { rng } from '@hub/core/math.ts';
import { CLASSES, COMBO_GAP, DOWN, ENEMIES, MEDUSA, MOVE, ORPHEUS, PERSEUS, USE_RANGE, ZEUS, cleave } from '../shared/config.ts';
import { angDiff, inShape, yawTo } from '../shared/shapes.ts';
import { BTN } from '../shared/types.ts';
import type { Fate, FloorData, FloorRoom, Input, ObjDef, Puzzle, Shape, Slot, V2 } from '../shared/types.ts';
import type { Game } from './game.ts';
import { Nav } from './nav.ts';
import type { Player } from './player.ts';
import { hotZone, play as playBall, strike as strikeBall } from './botplay/ball.ts';
import { beat as puffBeat, play as playSmoke, puffs, strike as strikeSmoke } from './botplay/smoke.ts';
import { escorting, leash, play as playKieu, rockLanes, stroll, weigh } from './botplay/kieu.ts';
import { chop, play as playFell, wayOut } from './botplay/fell.ts';
import { play as playBamboo } from './botplay/bamboo.ts';
import { play as playLantern } from './botplay/lantern.ts';
import { play as playRaft } from './botplay/raft.ts';
import { play as playKeeper } from './botplay/keeper.ts';
import { play as playTiger } from './botplay/tiger.ts';
import { play as playTreant } from './botplay/treant.ts';
import { lure, play as playFox } from './botplay/fox.ts';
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
  /** lối đang lách qua khe cây, đích đang muốn tới */ private way: V2[] = []; private wayUntil = 0; private aim: V2 = { x: 0, z: 0 }; /** con giơ khiên đang đánh: đứng ở đâu, bao nhiêu máu, từ lúc nào */ private wall = { x: 0, z: 0, hp: 0, at: 0 }; /** ngoài trận: cứ bước mà vẫn quanh chỗ này, từ lúc nào */ private loop = { x: 0, z: 0, at: 0 };
  /** biết lái bè; tắt để đo phần lợi của việc lái. helm = bên đang muốn lái */ steer = true; helm: -1 | 0 | 1 = 0; helmAt = 0; /** giờ thôi chờ trên bè chưa chịu đi, 0 = chưa lên */ boardAt = 0; /** lần cuối bỏ đánh để chạy đi nhặt tim: lúc đó không bị giữ chân cạnh kiệu */ fetchAt = -1; /** được rời quầng kiệu tới giờ này */ looseUntil = 0;
  /** người yếu máu nhất theo lần liếc gần nhất */ private frail = { who: null as Player | null, k: 1, at: 0 };
  /** đang cứu ai, bắt đầu từ lúc nào; cứu mãi không xong thì tới giờ `off` mới cứu tiếp */ private aid = { id: 0, at: 0, seen: 0, off: 0 };
  /** ép phiếu cho số phận con cọp; trống = xen kẽ theo hạt */ vote?: Fate; /** biết nấp sau cây lúc cọp rình */ hide = false;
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
    if (p.life !== 'ghost' && (playCapture(this) || playMind(this) || playRooms(this) || playTide(this) || playSleep(this) || playKeeper(this) || playTreant(this) || playFox(this) || playLantern(this) || playTiger(this) || playFell(this) || playRaft(this) || playBamboo(this) || playBall(this) || playSmoke(this) || playKieu(this))) { /* trò tách người tự lo */ }
    else if (p.life === 'ghost') this.ghost();
    else if (p.life === 'shade') this.follow();
    else if (p.life === 'up' && p.skyUntil <= g.now && !this.parry() && !this.dodge() && !this.revive()) {
      const r = g.active;
      if (!r) this.travel();
      else if (r.puzzle) this.puzzle(r);
      else { this.fight(r); leash(this, r); }
    }
    this.unstick();
    this.avert();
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
    this.aim.x = x; this.aim.z = z;
    const v = this.nav.dir(m.x, m.z, x, z, this.dirv), k = Math.min(1, Math.max(0.35, (d - stop) / 0.8));
    this.out.mx = v.x * k; this.out.mz = v.z * k;
    this.face(m.x + v.x * 3, m.z + v.z * 3);
    return false;
  }
  private unstick(): void {
    const g = this.g, m = this.p.m, o = this.out;
    while (this.way.length && (g.now > this.wayUntil || dist(m, this.way[0]) < 0.12)) this.way.shift();
    if (this.way.length) { const t = this.way[0], d = dist(m, t); o.mx = (t.x - m.x) / d; o.mz = (t.z - m.z) / d; return; }
    if (g.now - this.stuckAt >= 0.7) {
      const stuck = Math.hypot(o.mx, o.mz) > 0.5 && dist(m, this.last) < 0.5;
      this.jam = stuck ? this.jam + 1 : 0;
      // bị thùng vây kín thì bốc một cái lên
      if (this.jam >= 4 && this.p.carry < 0) this.tap(BTN.USE);
      // lắc qua lại giữa hai lối thì mỗi nhịp vẫn đi được: quẩn trong 12 m suốt 12 giây cũng là kẹt
      const l = this.loop;
      if (g.active || Math.hypot(o.mx, o.mz) < 0.5 || dist(m, l) > 12) { l.x = m.x; l.z = m.z; l.at = g.now; }
      const lost = g.now - l.at > 12;
      if ((this.jam >= 8 || lost) && g.floor.fell) { l.at = g.now; this.jam = 0; this.way = wayOut(this, this.aim.x, this.aim.z, lost ? 240 : 80); this.wayUntil = g.now + (lost ? 15 : 8); if (!this.way.length) this.skip.add(this.want); }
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

  /** Người yếu máu nhất và phần máu còn lại. Như người: chừng nửa giây mới liếc thanh máu cả nhóm một lần, không biết ngay lúc ai đó vừa mất máu. */
  weakest(): { who: Player; k: number } {
    const f = this.frail, now = this.g.now;
    if (now >= f.at || !f.who?.active || f.who.realm !== this.p.realm) {
      f.who = this.team().reduce((a, b) => (b.hp / b.mhp < a.hp / a.mhp ? b : a), this.p);
      f.k = f.who.hp / f.who.mhp; f.at = now + 0.4 + this.rand() * 0.3;
    }
    return { who: f.who, k: f.k };
  }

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
    for (const red of [hotZone(g), ...rockLanes(g)]) if (red) { hot.push(red); if (inShape(red.shape, red.x, red.z, red.yaw, m.x, m.z, pad)) soon = Math.min(soon, now + red.sec(m)); }
    for (const h of puffs(this)) { hot.push(h); if (inShape(h.shape, h.x, h.z, h.yaw, m.x, m.z, pad)) soon = Math.min(soon, h.t1); }
    if (soon === Infinity) return false;
    const safe = (x: number, z: number) => hot.every((h) => !inShape(h.shape, h.x, h.z, h.yaw, x, z, pad));
    for (const d of [1, 2, 3, 4, 5.5, 7]) {
      const a0 = this.rand() * 6.28;
      for (let k = 0; k < 16; k++) {
        const a = a0 + (k * Math.PI) / 8, x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d;
        if (!safe(x, z) || !this.nav.clear(m.x, m.z, x, z) || !g.world.free(x, z, MOVE.radius)) continue;
        this.out.mx = Math.sin(a); this.out.mz = Math.cos(a);
        const late = d / MOVE.speed > soon - now - 0.08;
        if (late && this.brace(from)) return true;
        if (late && CLASSES[this.p.cls].guard && from && d > 2) { this.out.mx = this.out.mz = 0; this.face(from.x, from.z); this.out.b |= BTN.B; return true; }
        this.face(x, z);
        if (late) this.tap(BTN.DASH);
        return true;
      }
    }
    if (this.brace(from)) return true;
    this.tap(BTN.DASH);
    return false;
  }

  /** có người gục phải cứu trước mọi việc khác */
  fallen(): boolean { return this.g.now >= this.aid.off && this.g.all().some((q) => q.life === 'down' && !q.awaySince); }
  private revive(): boolean {
    const m = this.p.m, now = this.g.now, aid = this.aid;
    if (now < aid.off) return false;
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
    if (aid.id !== who.id || now - aid.seen > 3) { aid.id = who.id; aid.at = now; }
    aid.seen = now;
    // cứu dở mãi vì bị bắn liên tục: dẹp bớt quái đã rồi quay lại
    if (now - aid.at > 15) { aid.off = now + 8; return false; }
    if (this.go(who.m.x, who.m.z, DOWN.range - 0.5)) this.out.b |= BTN.USE;
    return true;
  }
  /** làm bóng: nấp sau lưng người gọi mình về */
  private follow(): void {
    const o = this.g.player(this.p.shade!.by);
    if (o) this.go(o.m.x - Math.sin(o.m.yaw) * 2.5, o.m.z - Math.cos(o.m.yaw) * 2.5, 0.5);
  }
  /** Orpheus đang dẫn bóng: không được quay mặt về phía họ */
  private avert(): void {
    const g = this.g, m = this.p.m, o = this.out;
    const shades = g.all(this.p.realm).filter((q) => q.shade?.by === this.p.id);
    if (!shades.length) return;
    const bad = (yaw: number) => shades.some((q) => Math.abs(angDiff(yawTo(m.x, m.z, q.m.x, q.m.z), yaw)) <= ORPHEUS.half + 0.2);
    if (!bad(o.yaw)) return;
    for (const turn of [0.9, -0.9, 1.8, -1.8, Math.PI]) {
      if (bad(o.yaw + turn)) continue;
      o.yaw += turn; o.ax = m.x + Math.sin(o.yaw) * 3; o.az = m.z + Math.cos(o.yaw) * 3; o.b &= ~BTN.A;
      return;
    }
  }
  /** Perseus: đạn sắp tới thì quay gương về phía đó. Đòn gần thì né lợi hơn đứng đỡ (đo: đỡ cả đòn gần, một mình thắng 4% thay vì 50%). */
  private parry(): boolean {
    const g = this.g, p = this.p, m = p.m;
    if (p.cls !== 'perseus') return false;
    const from = g.projs.find((j) => j.foe && dist(j, m) < 7 && (m.x - j.x) * j.dx + (m.z - j.z) * j.dz > 0 && Math.abs((m.x - j.x) * j.dz - (m.z - j.z) * j.dx) < 0.9);
    if (!from || (p.mirrorUntil <= g.now && !this.ready('q'))) return false;
    this.face(from.x, from.z);
    if (p.mirrorUntil <= g.now) this.tap(BTN.Q);
    // đang giơ gương vẫn chém con ở sát mặt
    if ([...g.foes.values()].some((e) => !e.dead && dist(e, m) < 2 + e.r)) this.out.b |= BTN.A;
    return true;
  }
  /** Perseus không kịp bước ra mà cũng chưa lướt được: quay gương đỡ đòn gần */
  private brace(from?: Foe): boolean {
    const p = this.p, now = this.g.now;
    if (p.cls !== 'perseus' || !from || p.m.dashCd <= 0 || dist(from, p.m) > PERSEUS.reach + from.r || (p.mirrorUntil <= now && !this.ready('q'))) return false;
    this.face(from.x, from.z); this.out.mx = this.out.mz = 0;
    if (p.mirrorUntil <= now) this.tap(BTN.Q);
    return true;
  }
  /** cú đánh tới của mình có phải đòn nặng */
  private heavyNext(): boolean {
    const p = this.p, c = CLASSES[p.cls];
    return p.lionUntil > this.g.now || p.hiddenUntil > this.g.now || !!c.finish && p.combo === c.combo! - 2 && this.g.now - p.comboAt <= COMBO_GAP;
  }
  /** còn ai khác trong nhóm đánh nặng được để đánh thức */
  private hammer(): boolean { return this.team().some((q) => q !== this.p && (CLASSES[q.cls].melee || q.cls === 'mage') && this.g.now >= q.cd.q - 1); }
  private ghost(): void {
    const mate = this.team()[0];
    if (!mate) return;
    this.go(mate.m.x, mate.m.z, 2);
    for (const f of this.g.foes.values()) if (dist(f, this.p.m) <= DOWN.ghostR && this.ready('a')) { this.tap(BTN.A); break; }
  }

  // ── Đi giữa các phòng ──
  /** lỡ nhặt thùng thì ném đi cho khỏi tự vây mình; true = đang ném */
  toss(): boolean {
    const m = this.p.m;
    if (this.p.carry < 0) return false;
    this.face(m.x * 0.5, m.z + (m.z > 0 ? -7 : 7)); this.tap(BTN.A);
    return true;
  }
  private travel(): void {
    const g = this.g, m = this.p.m, hp = this.p.hp / this.p.mhp;
    let goal: ObjDef | null = null;
    if (this.toss()) return;
    // song của Chui Lỗ chưa mở thì mọi thứ phía sau không có đường tới
    const shut = g.floor.rooms.find((r) => r.puzzle?.kind === 'burrow' && !g.done.has(r.id));
    for (const o of g.objs.values()) {
      if (this.skip.has(o.id) || (shut && o.room > shut.id)) continue;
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
        // hành lang chông: dừng trước lưới, đừng đi vào giữa phòng; Chui Lỗ: giữa phòng là vách, chỉ nửa có lư hương là tới được
        const mz = z?.kind === 'seer' ? (z.dir === 1 ? next.z0 + 1.8 : next.z1 - 1.8) : z?.kind === 'burrow' ? g.obj(z.censer).z : (next.z0 + next.z1) / 2 + (this.nth > 2 ? 1.2 : 0);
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
      if (f.dead || f.immune || f.held || f.spawn > this.g.now) continue;
      let s = dist(m, f);
      if (f.ai.state === 'revive') s -= 8;
      else if (f.kind === 'caster' || f.kind === 'shooter') s -= 3;
      else if (f.kind === 'skull') s -= 2;
      else if (f.kind === 'moth') s -= 3;
      // đang ngủ: để dành cho người đánh nặng; đã hoá đá: ai đánh nặng được thì đập trước
      if (((f.lull ?? 0) > this.g.now || (f.pig ?? 0) > this.g.now) && !this.heavyNext() && this.hammer()) s += 12;
      if ((f.pig ?? 0) > this.g.now && this.heavyNext()) s -= 4;
      s -= puffBeat(this, f) + lure(this, f);
      // tượng: Medusa luôn cắn trước cho kịp lúc còn đứng yên, người khác cần sẵn đòn nặng
      const still = this.statue(f);
      if (still && this.p.cls === 'medusa') s -= 6;
      else if (still && CLASSES[this.p.cls].melee && CLASSES[this.p.cls].skills.q.heavy && this.ready('q')) s -= 4;
      // con bị trói: nốt nhạc vào là Ngân Vỡ
      if (this.p.cls === 'orpheus' && (f.bound ?? 0) > this.g.now) s -= 8;
      s += weigh(this, f);
      if (s < bs && !this.g.world.los(m, f)) s += 10;
      if (s < bs) { bs = s; best = f; }
    }
    return best;
  }
  /** còn đứng yên thành tượng đủ lâu để đáng đánh */
  private statue(f: Foe): boolean { return Math.min(f.stone ?? 0, f.frozen) - this.g.now > 0.5; }
  /** Medusa hé mắt: chỉ khi không có tượng nào trong tầm cắn; true = đang nhìn, khỏi cắn */
  private gaze(f: Foe): boolean {
    const g = this.g, m = this.p.m, o = this.out, shape = CLASSES.medusa.skills.b.shape!, bite = (CLASSES.medusa.skills.a.shape as { r: number }).r;
    const live = [...g.foes.values()].filter((e) => !e.dead && !e.immune && !e.held && e.spawn <= g.now && (ENEMIES[e.kind].mass < 30 || (e.stagger > 60 && e.groggy <= g.now)) && g.world.los(m, e));
    if (live.some((e) => this.statue(e) && dist(e, m) < bite + e.r + 1)) return false;
    const fresh = live.filter((e) => !((e.stone ?? 0) > g.now) && dist(e, m) < (shape as { r: number }).r - 0.3);
    // một con lẻ thì cắn luôn cho nhanh; nhìn là để khoá cả nhóm, con tinh nhuệ, hay lúc sắp gục
    if (!fresh.length || (fresh.length < 2 && !ENEMIES[fresh[0].kind].elite && this.p.hp > this.p.mhp * 0.5)) return false;
    // quái sát người đang gồng mà chưa kịp hoá đá thì lùi ra, không đứng nhìn
    const danger = fresh.find((e) => e.ai.state === 'wind' && dist(e, m) < ENEMIES[e.kind].reach + 0.8 && MEDUSA.need - (e.gaze ?? 0) > e.ai.until - g.now);
    // nhìn hướng trùm được nhiều con nhất
    const seen = (a: Foe) => fresh.filter((e) => inShape(shape, m.x, m.z, yawTo(m.x, m.z, a.x, a.z), e.x, e.z, e.r)).length;
    const at = fresh.includes(f) && seen(f) > 1 ? f : fresh.reduce((a, b) => (seen(b) > seen(a) || (seen(b) === seen(a) && dist(b, m) < dist(a, m)) ? b : a));
    const d = dist(m, at), dx = (m.x - at.x) / (d || 1), dz = (m.z - at.z) / (d || 1), back = d < 3 || !!danger;
    o.b &= ~BTN.A;
    o.mx = back ? dx : 0; o.mz = back ? dz : 0;
    if (back && !g.world.free(m.x + dx, m.z + dz, MOVE.radius)) { o.mx = -dz; o.mz = dx; }
    if (danger) return true;
    this.face(at.x, at.z);
    o.b |= BTN.B;
    return true;
  }
  /** bấm một chiêu đặt xuống chỗ `at` */
  private put(b: number, at: { x: number; z: number }): void { this.tap(b); this.out.ax = at.x; this.out.az = at.z; }
  /** Perseus: tàng hình, vòng ra sau lưng rồi mới chém; đám đông thì bổ xuống */
  private stalk(f: Foe, d: number, elite: boolean): void {
    const g = this.g, m = this.p.m, o = this.out, hidden = this.p.hiddenUntil > g.now;
    // bổ từ trời: đội mũ trước thì đau gấp đôi; đòn nặng nên phá được khiên
    if (this.ready('r') && d < 11 && this.g.world.los(m, f) && (hidden || elite || f.block || this.around(f.x, f.z, 3) >= 2)) {
      if (!hidden && this.ready('b') && d < 5) { this.tap(BTN.B); o.b &= ~BTN.A; return; }
      return this.put(BTN.R, f);
    }
    // chém hụt là lộ mình oan: chỉ vung khi lưỡi liềm tới được
    if (d > (CLASSES.perseus.skills.a.shape as { r: number }).r + f.r - 0.1) o.b &= ~BTN.A;
    // có đồng đội thì tàng hình là đẩy quái sang họ: chỉ đội mũ khi mình đang yếu
    const crowded = this.team().length > 1 ? this.p.hp < this.p.mhp * 0.6 : this.around(m.x, m.z, 5) >= 2 || this.p.hp < this.p.mhp * 0.6 || elite;
    if (this.ready('b') && !hidden && d < 5 && crowded) { this.tap(BTN.B); o.b &= ~BTN.A; return; }
    // yếu máu thì lùi ra chờ mũ hay gương hồi lại, đừng đứng đổi đòn; đang tàng hình thì cứ chém
    if (this.p.hp < this.p.mhp * 0.3 && !hidden && this.p.mirrorUntil <= g.now && Math.min(this.p.cd.b, this.p.cd.q) > g.now && f.ai.target === this.p.id && d < 4) {
      const away = { x: m.x + (m.x - f.x), z: m.z + (m.z - f.z) };
      if (g.world.free(away.x, away.z, MOVE.radius)) { this.go(away.x, away.z, 0.2); o.b &= ~BTN.A; return; }
    }
    const behind = { x: f.x - Math.sin(f.yaw) * 1.5, z: f.z - Math.cos(f.yaw) * 1.5 };
    const back = Math.abs(angDiff(yawTo(f.x, f.z, m.x, m.z), f.yaw)) > PERSEUS.front;
    if (!back && d < 5 && (hidden || f.ai.target !== this.p.id) && g.world.free(behind.x, behind.z, MOVE.radius)) {
      this.go(behind.x, behind.z, 0.2);
      // vừa đội mũ thì vòng ra sau đã, quá một giây chưa tới thì chém luôn: đòn đầu trúng mặt vẫn đau gấp đôi
      if (hidden && this.p.hiddenUntil - g.now > 2) o.b &= ~BTN.A;
      this.face(f.x, f.z);
    }
  }
  private around(x: number, z: number, r: number): number {
    let n = 0;
    for (const f of this.g.foes.values()) if (!f.dead && !f.immune && Math.hypot(f.x - x, f.z - z) <= r + f.r) n++;
    return n;
  }
  /** hướng (chỉ bằng một con quái) để vùng thẳng toả từ mình trùm nhiều quái nhất */
  private lane(shape: Shape): { x: number; z: number; n: number } | null {
    const g = this.g, m = this.p.m;
    const live = [...g.foes.values()].filter((f) => !f.dead && !f.immune && !f.held && f.spawn <= g.now && g.world.los(m, f));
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
    const { who: low, k: lowHp } = this.weakest();
    if (p.cls === 'orpheus' && this.ready('r')) {
      const down = g.all().some((q) => (q.life === 'down' || q.life === 'ghost') && dist(q.m, m) < 11);
      if (down || team.filter((q) => q.hp < q.mhp * 0.5 && dist(q.m, m) < 11).length >= Math.min(2, team.length)) this.tap(BTN.R);
    }
    if (p.held) {
      const at = this.lane({ k: 'cone', r: 9, a: 6.3 }) ?? f;
      if (at) this.face(at.x, at.z);
      this.tap(BTN.B);
      return;
    }
    if (CLASSES[p.cls].tie) {
      const hurt = team.filter((q) => q.hp < q.mhp * 0.55).length, down = g.all().some((q) => q.life === 'down' && dist(q.m, m) < 8.5);
      if (this.ready('r') && (down || hurt >= Math.min(2, team.length))) {
        // sét giáng tại chỗ bấm: đang khoẻ và không ai gấp thì vào sát quái rồi mới bấm
        const near = f && dist(f, m) < 8 && g.world.los(m, f) ? f : null;
        if (!down && lowHp > 0.35 && p.hp > p.mhp * 0.6 && near && dist(near, m) > ZEUS.r - 1) { this.go(near.x, near.z, ZEUS.r - 1.5); return; }
        this.tap(BTN.R);
      }
      if (this.ready('q') && lowHp < 0.8 && dist(low.m, m) < 11) { this.tap(BTN.Q); this.face(low.m.x + this.err.x, low.m.z + this.err.z); return; }
    }
    if (p.hp < p.mhp * 0.5) for (const h of g.objs.values()) if (h.kind === 'heart' && h.st !== 2 && dist(h, m) < 9 && this.nav.clear(m.x, m.z, h.x, h.z)) { this.go(h.x, h.z, 0.3); this.fetchAt = g.now; return; }
    // sau phần hồi máu, cứu bạn: đánh cầu không gấp bằng
    if (strikeBall(this, r) || strikeSmoke(this, r)) return;
    if (!f && escorting(g, r)) { stroll(this); return; }
    if (!f) { this.go((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 4); return; }
    // con vướng sau thân cây, hay lính khiên đỡ hết: đứng bắn mãi thì không xong, phải vòng tới tận nơi
    const w = this.wall, hid = !g.world.los(m, f);
    if (!g.floor.fell || (f.kind !== 'guard' && !hid) || f.hp !== w.hp || dist(f, w) > 2) { w.x = f.x; w.z = f.z; w.hp = f.hp; w.at = g.now; }
    else if (g.now - w.at > 5 && dist(m, f) > (hid ? 1.8 : 2.4)) {
      // lắc qua lại giữa hai lối thì bộ đếm kẹt không đầy: quá 10 giây thì tự dò đường vòng
      if (g.now - w.at > 10 && !this.way.length) { this.way = wayOut(this, f.x, f.z); this.wayUntil = g.now + 8; }
      this.go(f.x, f.z, 1.6); return;
    }
    const d = dist(m, f), see = g.world.los(m, f), elite = f.mhp >= 250;
    const lead = CLASSES[p.cls].melee ? 0 : d / (CLASSES[p.cls].skills.a.speed ?? 20);
    const ax = f.x + f.vx * lead + this.err.x, az = f.z + f.vz * lead + this.err.z;
    if (CLASSES[p.cls].melee) {
      const reach = p.cls === 'perseus' ? 1.5 + f.r : (p.cls === 'medusa' ? 2.8 : 2.2) + f.r * 0.6;
      if (d > reach) this.go(f.x, f.z, reach);
      this.face(ax, az);
      if (d <= reach + 0.5) {
        // giáo đâm thẳng: chọn hướng xiên được nhiều con nhất
        const beats = CLASSES[p.cls].combo ?? 1, next = p.combo === beats - 1 || g.now - p.comboAt > COMBO_GAP - 0.1 ? 0 : p.combo + 1;
        // nhịp ba của Medusa xuyên: con đang nhắm dính nọc thì đâm đúng nó
        const row = beats > 1 && (next < beats - 1 || (p.cls === 'medusa' && !((f.venom ?? 0) > g.now))) ? this.lane(cleave(next, p.cls)) : null;
        if (row && row.n > 1) this.face(row.x, row.z);
        o.b |= BTN.A;
      }
      const stone = (f.stone ?? 0) > g.now;
      // đang ngủ mà mình không đánh nặng được ngay thì chờ người khác
      if (((f.lull ?? 0) > g.now || (f.pig ?? 0) > g.now) && !this.heavyNext() && this.hammer()) o.b &= ~BTN.A;
      if (p.cls === 'perseus') return this.stalk(f, d, elite);
      if (p.cls === 'heracles') {
        const row = this.ready('q') ? this.lane(CLASSES[p.cls].skills.q.shape!) : null;
        if (row && (row.n >= 2 || elite || stone)) this.put(BTN.Q, row);
        if (this.ready('b') && d < 2.2 + f.r) this.tap(BTN.B);
        // vòm đỡ đòn: đông quái quanh mình, hay quái sắp bổ vào bạn đứng trong vòm
        const reach = (CLASSES[p.cls].skills.r.shape as { r: number }).r;
        const threat = [...g.foes.values()].some((e) => !e.dead && e.ai.state === 'wind' && team.some((q) => q !== p && q.id === e.ai.target && dist(q.m, m) < reach));
        if (this.ready('r') && (this.around(m.x, m.z, reach) >= 2 || threat)) this.tap(BTN.R);
        return;
      }
      if (p.cls === 'medusa') {
        if (this.ready('r') && (this.around(m.x, m.z, 7) >= 3 || (elite && d < 7) || p.hp < p.mhp * 0.4)) this.tap(BTN.R);
        else if (this.ready('q') && (this.around(m.x, m.z, CLASSES[p.cls].skills.q.range!) >= 2 || elite)) this.tap(BTN.Q);
        this.gaze(f);
        return;
      }
      if (this.ready('q') && d < 5 && (d > 2 || f.ai.state === 'revive' || stone)) this.tap(BTN.Q);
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
    else if (!see || d > 12) { /* tầng kiệu có đá rải giữa sân: cách 2 m mà còn khuất góc đá thì phải áp sát hẳn */ this.go(f.x, f.z, see ? 9 : g.kieu ? 0.9 : 2); mx = o.mx; mz = o.mz; }
    else if (close) {
      // lùi vòng theo tâm phòng để không bị dồn góc
      const dx = m.x - close.x, dz = m.z - close.z, l = Math.hypot(dx, dz) || 1;
      const cx = (r.x0 + r.x1) / 2 - m.x, cz = (r.z0 + r.z1) / 2 - m.z, c = Math.hypot(cx, cz) || 1, pull = Math.min(1, c / 7);
      mx = dx / l + (cx / c) * pull; mz = dz / l + (cz / c) * pull;
      if (!g.world.free(m.x + mx, m.z + mz, MOVE.radius)) { mx = -dz / l; mz = dx / l; }
      const n = Math.hypot(mx, mz) || 1;
      mx /= n; mz /= n;
    }
    // không có đòn nặng: quái giơ khiên đang nhìn người khác thì vòng ra sau lưng nó
    if ((p.cls === 'orpheus' || p.cls === 'circe') && f.block && team.length > 1 && f.ai.target !== p.id && see) {
      this.go(f.x - Math.sin(f.yaw) * 5, f.z - Math.cos(f.yaw) * 5, 0.5); mx = o.mx; mz = o.mz;
    }
    this.face(ax, az);
    o.mx = mx; o.mz = mz;
    if (see && !(((f.lull ?? 0) > g.now || (f.pig ?? 0) > g.now) && !this.heavyNext() && this.hammer())) o.b |= BTN.A;
    const crowd = this.around(f.x, f.z, 3);
    if (p.cls === 'mage') {
      if (p.el !== 'fire') this.tap(BTN.B);
      const ride = this.ready('r') ? this.lane(CLASSES[p.cls].skills.r.shape!) : null;
      if (ride && (ride.n >= 3 || (elite && see))) { this.tap(BTN.R); this.face(ride.x, ride.z); }
      else if (this.ready('q') && see && (crowd >= 2 || elite || f.block)) this.tap(BTN.Q);
    } else if (p.cls === 'archer') {
      if (this.ready('r') && (crowd >= 3 || elite)) this.tap(BTN.R);
      else if (this.ready('q') && (elite || crowd >= 2 || f.block)) this.tap(BTN.Q);
      // táo: đang bị áp sát, hoặc gom đám cho Mưa tên sắp hồi
      else if (this.ready('b') && (close && dist(close, m) < 3 || crowd >= 3 && p.cd.r <= g.now + 2)) this.tap(BTN.B);
    } else if (p.cls === 'odysseus') {
      const oil = g.zones.find((z) => z.kind === 'oil' && this.around(z.x, z.z, 4) > 0), near = close && dist(close, m) < 9 ? close : undefined;
      const traps = g.zones.filter((z) => z.kind === 'snare' && z.by === p && near && dist(z, near) < 4).length;
      if (this.ready('r') && (crowd >= 3 || elite)) this.put(BTN.R, oil ?? f);
      // bẫy nằm giữa mình và con đang áp tới
      else if (this.ready('q') && near && !traps) this.put(BTN.Q, { x: m.x + (near.x - m.x) * 0.6, z: m.z + (near.z - m.z) * 0.6 });
      else if (this.ready('b') && crowd >= 3) this.put(BTN.B, f);
    } else if (p.cls === 'circe') {
      const winding = [...g.foes.values()].filter((e) => !e.dead && e.ai.state === 'wind' && Math.hypot(e.x - f.x, e.z - f.z) < 2.2 + e.r).length;
      if (this.ready('r') && (crowd >= 2 || elite)) this.tap(BTN.R);
      else if (this.ready('q') && (f.block || winding >= 2 || (elite && d < 8) || (close && dist(close, m) < 2.5))) this.put(BTN.Q, f);
      else if (this.ready('b') && crowd >= 2) this.put(BTN.B, f);
    } else if (p.cls === 'orpheus') {
      // sông đặt ngang bầy
      const row = this.ready('q') ? this.lane(CLASSES[p.cls].skills.q.shape!) : null;
      if (this.ready('r') && (crowd >= 4 || elite)) this.tap(BTN.R);
      if (row && (row.n >= 2 || elite || (close && dist(close, m) < 3))) this.put(BTN.Q, row);
      // đang có đoàn hồn: đi vòng quanh bầy cho vết chân cắt qua chúng
      else if (p.train && see && d < 9) { const dx = (f.x - m.x) / (d || 1), dz = (f.z - m.z) / (d || 1), pull = d > 4.5 ? 0.6 : d < 3 ? -0.6 : 0; if (g.world.free(m.x - dz, m.z + dx, MOVE.radius)) { o.mx = -dz + dx * pull; o.mz = dx + dz * pull; } }
      // đàn khi đồng đội đang chờ hồi chiêu, xen với đánh
      else if (!close && Math.floor(g.now / 2) % 3 === 0 && team.some((q) => q !== p && dist(q.m, m) < 6.5 && (q.cd.q > g.now + 2 || q.cd.r > g.now + 4))) o.b = (o.b & ~BTN.A) | BTN.B;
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
