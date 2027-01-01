// Luật tre của Làng Trong Luỹ Tre: hai dãy, luôn đúng một dãy mọc, gõ gốc bằng E thì 0,8 giây sau dãy kia mọc và kẹp quái trên luống.
// Trùm Mộc Tinh dùng lại: `arm` cho tre mọc, `disarm` cho rút hết, `knock` gõ hộ, `state` đọc dãy đang mọc.
import { BAMBOO, ENEMIES, MOVE, SCALE, USE_RANGE } from '../shared/config.ts';
import { bandOf } from '../shared/bamboo.ts';
import { inShape, yawTo } from '../shared/shapes.ts';
import { ACT, EF } from '../shared/types.ts';
import type { BambooRoom, BambooRow, BambooWall, Box, FloorRoom, GameEvent, ObjDef, V2 } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim } from './sim.ts';

/** up = dãy đang mọc (-1 = cả hai nằm yên), at = giờ đổi thế (0 = không), ready = giờ gõ lại được */
export interface Stand { def: BambooRoom; up: BambooRow | -1; at: number; ready: number; by: Player | null; byId: number; teles: Extract<GameEvent, { k: 'tele' }>[]; /** khoảng giờ gạt người ra khỏi chân vách */ easeFrom: number; easeTo: number }

/** tâm người cách giữa vách chừng này là không chạm */
const CLEAR = BAMBOO.thick / 2 + MOVE.radius;
const inBand = (w: BambooWall, x: number, z: number, pad: number) => { const b = bandOf(w); return inShape(b.shape, b.x, b.z, b.yaw, x, z, pad); };
const other = (row: BambooRow) => (1 - row) as BambooRow;

export class Bamboo implements Part {
  private stands = new Map<number, Stand>();
  private pinned = new Set<Foe>();
  private out = new Map<number, [far: number, all: number]>();
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) {
    this.s = s; this.foes = foes;
    for (const def of s.floor.bamboo?.rooms ?? []) this.stands.set(def.room, { def, up: def.asleep ? -1 : def.first, at: 0, ready: 0, by: null, byId: 0, teles: [], easeFrom: 0, easeTo: 0 });
    foes.brains.set('drummer', (f, p, dt) => this.drummer(f, p, dt));
  }
  /** lính mẫu ở Cổng Làng: đứng im trên luống cho người ta gõ thử */
  open(): void {
    const d = this.s.floor.bamboo?.dummy;
    if (!d) return;
    const f = this.foes.spawn('minion', d.x, d.z, d.room, true), at = this.s.floor.spawn[0];
    f.ai.hold = true; f.yaw = yawTo(d.x, d.z, at.x, at.z);
    // sống qua một cú kẹp để người mới kịp thấy nó dính chân
    f.hp = f.mhp = Math.round(BAMBOO.dmg * SCALE.hp[this.s.size - 1] * 1.3);
  }
  state(room: number): Stand | undefined { return this.stands.get(room); }
  walls(room: number, row?: BambooRow): BambooWall[] { return (this.s.floor.bamboo?.walls ?? []).filter((w) => w.room === room && (row === undefined || w.row === row)); }
  /** Hộp chắn của các vách chưa mọc nhưng sẽ mọc trước giờ `t`. */
  rising(room: number, t: number): Box[] {
    const b = this.stands.get(room);
    if (!b?.at || b.at >= t) return [];
    const walls = this.walls(room, b.up < 0 ? b.def.first : other(b.up as BambooRow));
    return this.s.floor.solids.filter((o) => walls.some((w) => w.obj === o.obj)).map((o) => ({ ...o, obj: undefined }));
  }
  stalks(room: number): ObjDef[] { return this.s.floor.objs.filter((o) => o.kind === 'stalk' && o.room === room).map((o) => this.s.obj(o.id)); }

  /** tới giờ này Kẻ Gõ Tre không lật được tre (quả gỗ tặng của Mộc Tinh đang rơi) */ quiet = 0;
  /** Gõ: dãy đang nằm sẽ mọc sau `warn` giây. Trả false khi còn hồi hoặc tre đang nằm yên. */
  knock(room: number, by: Player | null, foe?: Foe): boolean {
    const s = this.s, b = this.stands.get(room);
    if (!b || b.up < 0 || b.at || s.now < b.ready || (foe && s.now < this.quiet)) return false;
    this.rise(b, other(b.up as BambooRow), by, by?.id ?? (foe ? -foe.id : 0));
    return true;
  }
  /** Đánh thức tre của phòng đang nằm yên: dãy đầu mọc như một cú gõ. */
  arm(room: number): void { const b = this.stands.get(room); if (b && b.up < 0 && !b.at) this.rise(b, b.def.first, null, 0); }
  /** Rút cả hai dãy, gõ không ăn nữa. */
  disarm(room: number): void { const b = this.stands.get(room); if (b) { this.drop(b); this.pose(b, -1); } }

  private rise(b: Stand, row: BambooRow, by: Player | null, byId: number): void {
    const s = this.s, room = b.def.room;
    b.at = s.now + BAMBOO.warn; b.ready = s.now + b.def.cd; b.by = by; b.byId = byId; b.teles = []; b.easeFrom = b.at - BAMBOO.ease[0]; b.easeTo = b.at + BAMBOO.ease[1];
    for (const w of this.walls(room, row)) {
      const t = { kind: 'danger' as const, ...bandOf(w) }, tid = s.tele({ ...t, delay: BAMBOO.warn, dmg: 0 });
      b.teles.push({ k: 'tele', tid, ...t, t0: s.now, t1: b.at });
    }
    for (const o of this.stalks(room)) s.setObj(o, 3, row);
    s.ev({ k: 'bamboo', room, row, dur: BAMBOO.warn, cd: b.def.cd, id: byId });
  }
  /** bỏ cú gõ đang chờ */
  private drop(b: Stand): void {
    if (b.at) for (const t of b.teles) this.s.ev({ k: 'teleEnd', tid: t.tid, hit: false });
    b.at = b.ready = b.easeTo = 0; b.teles = []; b.by = null;
  }
  /** Đặt cả phòng vào một thế trong cùng một nhịp. */
  private pose(b: Stand, up: BambooRow | -1): void {
    const s = this.s, room = b.def.room;
    b.up = up;
    for (const w of this.walls(room)) { const o = s.obj(w.obj), st = w.row === up ? 1 : 0; if (o.st !== st) s.setObj(o, st); }
    for (const o of this.stalks(room)) s.setObj(o, up < 0 ? 0 : s.now >= b.ready ? 1 : 3, up < 0 ? b.def.first : other(up as BambooRow));
  }

  tick(): void {
    const s = this.s;
    for (const f of this.pinned) if (f.dead || s.now >= f.ai.pin) this.release(f);
    for (const b of this.stands.values()) {
      if (b.at && s.now >= b.at - 1e-6) this.close(b);
      if (s.now >= b.easeFrom && s.now < b.easeTo) this.ease(b);
      if (b.up >= 0 && !b.at && s.now >= b.ready) for (const o of this.stalks(b.def.room)) if (o.st === 3) s.setObj(o, 1);
    }
  }
  private close(b: Stand): void {
    const s = this.s, row = b.teles.length && b.up < 0 ? b.def.first : other(b.up as BambooRow), by = b.by;
    b.at = 0; b.teles = []; b.by = null;
    this.pose(b, row);
    // người rớt mạng không tự bước ra được
    for (const p of s.party()) if (p.awaySince) s.world.push(p.m, MOVE.radius);
    const walls = this.walls(b.def.room, row);
    for (const f of [...s.foes.values()]) {
      // đang bay trên đầu tre hay bị Heracles nâng thì không dính, lao sát đất (Lợn Lòi) thì có; trùm không bao giờ dính
      if (f.dead || f.held || f.room !== b.def.room || ENEMIES[f.kind].boss || s.now < (f.ai.pinRest ?? 0) || (f.leap?.up && s.now < f.leap.t1)) continue;
      if (walls.some((w) => inBand(w, f.x, f.z, f.r))) this.pin(f, by);
    }
  }
  /**
   * Gạt người ra khỏi chân vách từ trước lúc nó mọc: máy người chơi biết tre đã khép trễ hơn server vài chục mili giây,
   * để họ chạy thẳng vào vách rồi mới chặn thì hình bị kéo ngược cả mét trong vài khung.
   */
  private ease(b: Stand): void {
    const s = this.s, left = b.at ? b.at - s.now : 0, rising = b.at ? (b.up < 0 ? b.def.first : other(b.up as BambooRow)) : b.up;
    for (const w of this.walls(b.def.room)) if (w.row === rising) for (const p of s.party()) {
      const m = p.m, along = w.r ? m.z - w.z : m.x - w.x, d = w.r ? m.x - w.x : m.z - w.z, side = d < 0 ? -1 : 1, off = Math.abs(d);
      if (m.dash > 0 || Math.abs(along) > w.len / 2 + CLEAR || off > CLEAR * 2) continue;
      // v > 0: đang đi về phía vách
      const v = -side * (w.r ? m.vx : m.vz);
      // kịp sang hẳn bên kia thì để yên
      if (v > 1 && (off + CLEAR) / v < left) continue;
      const push = Math.max(off < CLEAR ? Math.min(4, (CLEAR - off) / Math.max(0.1, left)) : 0, v > 0 ? v * Math.min(1, (CLEAR * 2 - off) / CLEAR) : 0);
      if (push <= 0) continue;
      if (w.r) m.kx = side * push; else m.kz = side * push;
    }
  }
  private pin(f: Foe, by: Player | null): void {
    const s = this.s, sec = ENEMIES[f.kind].elite ? BAMBOO.pinElite : BAMBOO.pin;
    f.ai.pinRest = s.now + BAMBOO.rest;
    if (by) by.stats.combos++;
    s.hurtFoe(f, { by, dmg: BAMBOO.dmg * SCALE.hp[s.size - 1], chained: true });
    if (f.dead) { f.ai.pinned = true; return; }
    s.cancel(f);
    s.world.push(f, Math.min(f.r, 0.9));
    Object.assign(f.ai, { hold: true, pin: s.now + sec, state: 'idle', skull: undefined, efx: (f.ai.efx ?? 0) | EF.PINNED });
    f.frail = BAMBOO.mul; f.block = false; f.act = ACT.IDLE; f.vx = f.vz = f.kx = f.kz = 0;
    this.pinned.add(f);
  }
  private release(f: Foe): void {
    this.pinned.delete(f);
    f.ai.hold = false; f.ai.efx &= ~EF.PINNED; f.ai.next = Math.max(f.ai.next ?? 0, this.s.now + 0.4);
    f.frail = undefined; f.kx = f.kz = 0;
  }

  // ── Kẻ Gõ Tre ──
  /** Bỏ qua người, tới gốc gần nhất gõ phá thế; trúng đòn là đứt. Chỉ còn đám gõ tre với nhau thì đánh người. */
  private drummer(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, ai = f.ai, def = ENEMIES.drummer, b = this.stands.get(f.room);
    if (ai.knock) {
      if (f.hp < ai.hp) { ai.knock = 0; ai.state = 'idle'; f.act = ACT.IDLE; ai.next = s.now + BAMBOO.drummer.dazed; s.ev({ k: 'eatk', id: f.id, n: 2, dur: 0 }); return; }
      f.act = ACT.WINDUP;
      if (s.now < ai.knock) return;
      ai.knock = 0; ai.next = s.now + def.cd; ai.until = s.now + 0.5; ai.state = 'rec'; f.act = ACT.STRIKE;
      this.knock(f.room, null, f);
      return;
    }
    if (this.foes.busy(f)) return;
    f.act = ACT.IDLE;
    const alone = ![...s.foes.values()].some((o) => o !== f && !o.dead && o.room === f.room && o.kind !== 'drummer');
    if (!b || b.up < 0 || alone) {
      if (!p) return;
      const d = Math.hypot(p.m.x - f.x, p.m.z - f.z);
      if (d > def.reach - 0.4) this.foes.go(f, p, 1, dt);
      this.foes.turn(f, p.m.x, p.m.z, 9, dt);
      if (s.now >= ai.next && d <= def.reach) { f.yaw = yawTo(f.x, f.z, p.m.x, p.m.z); this.foes.attack(f, 0, { shape: { k: 'cone', r: def.reach, a: 1.6 }, x: f.x, z: f.z, yaw: f.yaw, delay: def.windup, dmg: def.dmg }, 0.5); }
      return;
    }
    // giữ gốc đã chọn cho khỏi chạy qua chạy lại
    const list = this.stalks(f.room), goal = list.find((o) => o.id === ai.post) ?? list.reduce((a, o) => (Math.hypot(o.x - f.x, o.z - f.z) < Math.hypot(a.x - f.x, a.z - f.z) ? o : a));
    ai.post = goal.id;
    const d = Math.hypot(goal.x - f.x, goal.z - f.z);
    if (d > USE_RANGE - 0.8) { const v: V2 = this.foes.path(f, goal); this.foes.step(f, v.x, v.z, 1.1, dt); this.foes.turn(f, f.x + v.x, f.z + v.z, 9, dt); ai.wait = 0; return; }
    this.foes.turn(f, goal.x, goal.z, 9, dt);
    if (s.now < ai.next || b.at || s.now < b.ready - def.windup) return;
    // đồng bọn đang đứng trên luống sắp mọc thì nán lại một lúc
    ai.wait ||= s.now;
    const rising = this.walls(f.room, other(b.up as BambooRow)), mates = [...s.foes.values()].some((o) => o !== f && !o.dead && o.room === f.room && rising.some((w) => inBand(w, o.x, o.z, o.r)));
    if (mates && s.now - ai.wait < BAMBOO.drummer.wait) return;
    ai.wait = 0; ai.knock = s.now + def.windup; ai.hp = f.hp; f.act = ACT.WINDUP;
    s.ev({ k: 'eatk', id: f.id, n: 1, dur: def.windup });
  }

  // ── Chỗ quái hiện ──
  /** Phần lớn quái hiện ở dải sân xa nhóm, để chúng phải đi qua luống. null = phòng này không có luật tre. */
  spot(r: FloorRoom): V2 | null {
    const s = this.s, c = (r.z0 + r.z1) / 2, up = s.alive();
    if (!this.stands.has(r.id) || !r.spots?.length || !up.length) return null;
    const mean = up.reduce((a, p) => a + p.m.z, 0) / up.length, n = this.out.get(r.id) ?? [0, 0];
    const far = n[0] < (n[1] + 1) * BAMBOO.far, side = (mean > c ? -1 : 1) * (far ? 1 : -1);
    const list = r.spots.filter((a) => (a.z - c) * side > 0), from = list.length ? list : r.spots;
    // ở dải gần thì tránh hiện ngay cạnh người
    const clear = from.filter((a) => up.every((p) => Math.hypot(p.m.x - a.x, p.m.z - a.z) > 5)), pool = clear.length ? clear : far ? from : r.spots.filter((a) => (a.z - c) * side < 0);
    const a = pool[Math.floor(s.rand() * pool.length)], x = a.x + s.rand() - 0.5, z = a.z + s.rand() - 0.5;
    this.out.set(r.id, [n[0] + ((a.z - c) * (mean > c ? -1 : 1) > 0 ? 1 : 0), n[1] + 1]);
    return s.world.free(x, z, 0.6) ? { x, z } : a;
  }

  use(p: Player, o: ObjDef): boolean { return o.kind === 'stalk' && this.knock(o.room, p); }
  /** cả nhóm gục: mọi phòng về thế đầu (phòng trùm lại nằm yên) */
  wiped(): void {
    for (const f of this.pinned) this.release(f);
    this.out.clear();
    for (const b of this.stands.values()) { this.drop(b); this.pose(b, b.def.asleep ? -1 : b.def.first); }
  }
  resync(p: Player): void {
    const s = this.s;
    for (const b of this.stands.values()) {
      if (s.now >= b.ready) continue;
      const row = b.at ? (b.up < 0 ? b.def.first : other(b.up as BambooRow)) : (b.up as BambooRow);
      for (const t of b.at ? b.teles : []) s.evTo(p, t);
      s.evTo(p, { k: 'bamboo', room: b.def.room, row, dur: Math.max(0, b.at - s.now), cd: b.ready - s.now, id: b.byId });
    }
  }
}
