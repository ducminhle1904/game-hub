// Giếng Ngập: nhịp nước theo phòng, ướt một lần mỗi con nước, Trụ Sấm, cần cống, Phòng Cống, Cá Xương và Thợ Kéo Chài.
import { ENEMIES, GUARD, MOVE, PUZZLE, STATUS, TIDE } from '../shared/config.ts';
import { angDiff, yawTo } from '../shared/shapes.ts';
import { grooveAt, nearestWet, stepAt, swimTo } from '../shared/tide.ts';
import { ACT } from '../shared/types.ts';
import type { FloorRoom, Groove, ObjDef, Puzzle, TideStep, V2 } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim } from './sim.ts';

type Sluice = Extract<Puzzle, { kind: 'sluice' }>;
const VALVE_GAP = 0.5;
const mid = (g: Groove): V2 => ({ x: (g.x0 + g.x1) / 2, z: (g.z0 + g.z1) / 2 });
/** thùng đang trôi: leg 0 tới van, leg 1 tới phiến */
interface Drift { id: number; at: number; leg: 0 | 1; side: number; dur: number; path: V2[] }

/** phần đường thùng còn phải trôi khi còn `left` giây */
function rest(path: V2[], dur: number, left: number): { path: V2[]; dur: number } {
  const seg = path.slice(1).map((b, i) => Math.hypot(b.x - path[i].x, b.z - path[i].z));
  let gone = seg.reduce((a, b) => a + b, 0) * Math.min(1, Math.max(0, 1 - left / dur)), i = 0;
  while (i < seg.length - 1 && gone > seg[i]) gone -= seg[i++];
  const a = path[i], b = path[i + 1], k = Math.min(1, gone / Math.max(0.01, seg[i]));
  return { path: [{ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, ...path.slice(i + 1)], dur: Math.max(0.05, left) };
}

export class Tide implements Part {
  private flood = new Map<number, number>();
  private floods = 0;
  /** phòng đã kéo cần trong con nước này */ private pulled = new Set<number>();
  private zaps: { at: number; obj: number; room: number; by: Player | null }[] = [];
  private drifts: Drift[] = [];
  /** thùng đã được nước đưa tới phiến: id thùng → bên */ private delivered = new Map<number, number>();
  private since = 0; private turned = 0;
  /** đoạn 2 của Cụ Rùa: phòng có bệ giữa chìm và số giây ngập thêm */ private sunk = new Map<number, number>();
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) {
    this.s = s; this.foes = foes;
    const brain = (run: (f: Foe, p: Player, d: number, dt: number) => void) => (f: Foe, p: Player | null, dt: number) => {
      if (foes.busy(f)) return;
      f.act = ACT.IDLE;
      if (p) run(f, p, Math.hypot(p.m.x - f.x, p.m.z - f.z), dt);
    };
    foes.brains.set('eel', brain((f, p, d) => this.eel(f, p, d)));
    foes.brains.set('hooker', brain((f, p, d, dt) => this.hooker(f, p, d, dt)));
  }

  private grooves(room: number): Groove[] { return this.s.floor.tide?.grooves.filter((g) => g.room === room && (!g.sunk || this.sunk.has(room))) ?? []; }
  flooded(room: number): boolean { return stepAt(this.s.tides.get(room), this.s.now) === 'flood'; }

  /** Chỗ Cá Xương hiện ra: một điểm trong rãnh, ưu tiên xa người. */
  spot(r: FloorRoom): V2 {
    const s = this.s, list = this.grooves(r.id), up = s.alive();
    let best: V2 = mid(list[0]), far = -1;
    for (let i = 0; i < 12; i++) {
      const g = list[Math.floor(s.rand() * list.length)], x = g.x0 + 0.8 + s.rand() * (g.x1 - g.x0 - 1.6), z = g.z0 + 0.8 + s.rand() * (g.z1 - g.z0 - 1.6);
      if (!s.world.free(x, z, 0.6)) continue;
      const d = Math.min(7, ...up.map((p) => Math.hypot(p.m.x - x, p.m.z - z)));
      if (d > far) { far = d; best = { x, z }; }
    }
    return best;
  }
  /** Cụ Rùa sang đoạn 2: bệ giữa chìm, con nước dài thêm. */
  sink(room: number, longer: number): void {
    this.sunk.set(room, longer);
    const t = this.s.tides.get(room);
    if (t) this.send(room, t.st, t.until);
  }
  private send(room: number, st: TideStep, until: number): void {
    const t = { st, until, ...(this.sunk.has(room) && { sunk: true }) };
    this.s.tides.set(room, t);
    this.s.ev({ k: 'tide', room, ...t });
  }
  private times(room: number): { first: number; dry: number; warn: number; flood: number } {
    return this.s.room(room).puzzle?.kind === 'sluice' ? TIDE.puzzle : TIDE;
  }
  private objsIn(room: number, kind: ObjDef['kind']): ObjDef[] { return this.s.floor.objs.filter((o) => o.kind === kind && o.room === room).map((o) => this.s.obj(o.id)); }

  tick(): void {
    const s = this.s, all = s.floor.tide?.grooves;
    if (!all) return;
    for (const r of s.floor.rooms) {
      if (!all.some((g) => g.room === r.id)) continue;
      // phòng đầu chảy mãi để xem trước; phòng khác chỉ khi đang đánh
      const on = r.kind === 'start' || (s.active === r && !s.done.has(r.id)), t = s.tides.get(r.id);
      if (!on) { if (t?.until) this.drain(r); continue; }
      const k = this.times(r.id);
      if (!t?.until) { this.since = s.now; this.send(r.id, 'dry', s.now + k.first); }
      else if (s.now >= t.until) {
        if (t.st === 'dry') this.send(r.id, 'warn', s.now + k.warn);
        else if (t.st === 'warn') this.rise(r, k.flood + (this.sunk.get(r.id) ?? 0));
        else { this.ebb(r); this.send(r.id, 'dry', s.now + k.dry); }
      }
      if (this.flooded(r.id)) this.soak(r);
      if (r.puzzle?.kind === 'sluice' && s.active === r) this.puzzle(r, r.puzzle);
    }
    for (let i = 0; i < this.zaps.length; i++) if (s.now >= this.zaps[i].at) this.strike(this.zaps.splice(i--, 1)[0]);
    this.strand();
  }
  private rise(r: FloorRoom, sec: number): void {
    this.flood.set(r.id, ++this.floods);
    this.pulled.delete(r.id);
    this.send(r.id, 'flood', this.s.now + sec);
    for (const o of this.objsIn(r.id, 'pylon')) this.s.setObj(o, 1);
  }
  /** nước rút: trụ tắt, cần gạt về chỗ cũ, thùng trôi sai quay về */
  private ebb(r: FloorRoom): void {
    this.idle(r);
    if (r.puzzle?.kind === 'sluice') this.takeBack(r, r.puzzle);
  }
  private idle(r: FloorRoom): void {
    this.pulled.delete(r.id);
    for (const o of this.objsIn(r.id, 'pylon')) if (o.st === 1) this.s.setObj(o, 0);
    for (const o of this.objsIn(r.id, 'lever')) if (o.st) this.s.setObj(o, 0);
  }
  private drain(r: FloorRoom): void { this.idle(r); this.send(r.id, 'dry', 0); }
  /** quái đứng trong rãnh ngập bị ướt, mỗi con nước một lần */
  private soak(r: FloorRoom): void {
    const s = this.s, id = this.flood.get(r.id);
    for (const f of s.foes.values()) {
      if (f.dead || f.room !== r.id || f.ai.flood === id || !grooveAt(s.floor, f.x, f.z, this.sunk.has(r.id), r.id)) continue;
      f.ai.flood = id; f.wet = s.now + STATUS.wet; f.wetBy = 0;
    }
  }
  /** Cá Xương: nước rút thì mắc cạn, chịu thêm sát thương; không bao giờ rời rãnh. */
  private strand(): void {
    const s = this.s;
    for (const f of s.foes.values()) {
      if (f.dead || f.kind !== 'eel') continue;
      const wet = this.flooded(f.room), flying = !!f.leap && s.now < f.leap.t1;
      f.frail = wet ? 1 : TIDE.stranded;
      if (!wet && !flying) {
        if (f.ai.state !== 'idle') { s.cancel(f); f.ai.state = 'idle'; }
        f.act = ACT.IDLE; f.kx = f.kz = f.vx = f.vz = 0;
      }
      // cú lao thẳng có thể cắt góc lõm vài phân: đang lao thì kẹp đúng mép, không giật vào trong
      if (!grooveAt(s.floor, f.x, f.z, this.sunk.has(f.room), f.room)) { const at = nearestWet(this.grooves(f.room), f.x, f.z, flying ? 0 : 0.3); if (at) { f.x = at.x; f.z = at.z; } }
    }
  }

  private eel(f: Foe, p: Player, d: number): void {
    const s = this.s, def = ENEMIES.eel;
    if (!this.flooded(f.room)) return;
    const list = this.grooves(f.room), yaw = yawTo(f.x, f.z, p.m.x, p.m.z), sin = Math.sin(yaw), cos = Math.cos(yaw);
    // quãng lao được mà còn trong nước
    let len = 0;
    while (len < def.reach && grooveAt(s.floor, f.x + sin * (len + 0.25), f.z + cos * (len + 0.25), this.sunk.has(f.room), f.room) && s.world.free(f.x + sin * (len + 0.25), f.z + cos * (len + 0.25), 0.4)) len += 0.25;
    if (s.now >= f.ai.next && !((f.snare ?? 0) > s.now) && d <= def.reach + 0.4 && len >= Math.min(d, def.reach) - 0.8) {
      f.yaw = yaw;
      const x = f.x + sin * len, z = f.z + cos * len;
      const { tid, delay } = this.foes.attack(f, 0, { shape: { k: 'line', l: len + 0.6, w: TIDE.eel.w }, x: f.x, z: f.z, yaw, delay: def.windup, dmg: def.dmg, then: () => { f.x = x; f.z = z; } }, 0.7);
      f.leap = { fx: f.x, fz: f.z, x, z, t0: s.now + delay - TIDE.eel.fly, t1: s.now + delay, up: 0 };
      s.ev({ k: 'leap', id: f.id, tid, ...f.leap });
      return;
    }
    const to = swimTo(list, f, p.m), dx = to.x - f.x, dz = to.z - f.z, l = Math.hypot(dx, dz);
    this.foes.turn(f, to.x, to.z, 10, 1 / 60);
    if (l > 0.3 && d > 1.4) this.foes.step(f, dx / l, dz / l, 1, 1 / 60);
  }

  private hooker(f: Foe, p: Player, d: number, dt: number): void {
    const s = this.s, def = ENEMIES.hooker, see = s.world.los(f, p.m), yaw = yawTo(f.x, f.z, p.m.x, p.m.z);
    if (!see || d > def.reach - 1.5) this.foes.go(f, p, 1, dt);
    else if (d < 4) { const dx = (f.x - p.m.x) / d, dz = (f.z - p.m.z) / d; if (s.world.free(f.x + dx, f.z + dz, f.r)) this.foes.step(f, dx, dz, 0.8, dt); }
    this.foes.turn(f, p.m.x, p.m.z, 6, dt);
    if (s.now < f.ai.next || !see || d > def.reach) return;
    f.yaw = yaw;
    const l = s.world.ray(f.x, f.z, Math.sin(yaw), Math.cos(yaw), def.reach);
    this.foes.attack(f, 0, { shape: { k: 'line', l, w: TIDE.hook.w }, x: f.x, z: f.z, yaw, delay: def.windup, dmg: def.dmg, then: (hit) => { for (const q of hit) this.pull(q, f); } }, TIDE.hook.rec);
  }
  /** Móc trúng: kéo người về phía rãnh gần nhất. Khiên giơ đúng hướng hay đang lướt thì không. */
  private pull(p: Player, f: Foe): void {
    const s = this.s;
    if (!p.active || s.now < p.invulnUntil || (p.blocking && Math.abs(angDiff(yawTo(p.m.x, p.m.z, f.x, f.z), p.m.yaw)) <= GUARD.arc / 2)) return;
    const to = nearestWet(this.grooves(f.room), p.m.x, p.m.z, MOVE.radius + 0.2);
    if (!to) return;
    const dx = to.x - p.m.x, dz = to.z - p.m.z, l = Math.hypot(dx, dz);
    if (l < 0.1) return;
    // lực hất tắt dần theo knockDamp nên quãng đường = vận tốc / knockDamp
    const v = Math.min(TIDE.hook.pull, l) * MOVE.knockDamp;
    p.m.kx = (dx / l) * v; p.m.kz = (dz / l) * v;
  }

  // ── Trụ Sấm, cần cống, van ──
  private hit(o: ObjDef, by: Player | null): boolean {
    const s = this.s, t = s.tides.get(o.room);
    if (o.kind === 'pylon') {
      if (o.st !== 1) return false;
      s.setObj(o, 2);
      this.zaps.push({ at: s.now + TIDE.zap, obj: o.id, room: o.room, by });
      s.ev({ k: 'zap', obj: o.id, ids: [...s.foes.values()].filter((f) => !f.dead && f.room === o.room && f.wet > s.now).map((f) => f.id), dur: TIDE.zap });
      return true;
    }
    if (o.kind === 'lever' && s.floor.tide?.grooves.some((g) => g.room === o.room)) {
      if (!t || !this.flooded(o.room) || this.pulled.has(o.room)) return false;
      this.pulled.add(o.room);
      s.setObj(o, 1);
      this.send(o.room, 'flood', t.until + TIDE.lever);
      return true;
    }
    if (o.kind === 'valve' && s.now >= this.turned) {
      this.turned = s.now + VALVE_GAP;
      s.setObj(o, o.st, 1 - o.v);
      return true;
    }
    return false;
  }
  private strike(z: { obj: number; room: number; by: Player | null }): void {
    const s = this.s, o = s.obj(z.obj), def = TIDE.pylon;
    if (o.st === 2) s.setObj(o, 0);
    let lead = true;
    for (const f of [...s.foes.values()]) {
      if (f.dead || f.room !== z.room || f.wet <= s.now) continue;
      f.wet = 0;
      if (z.by) z.by.stats.combos++;
      s.ev({ k: 'react', id: f.id, kind: 'conduct', x: f.x, z: f.z, duo: false, by: z.by?.id ?? 0, pylon: lead ? 'first' : 'next' });
      lead = false;
      s.hurtFoe(f, { by: z.by, dmg: def.dmg, elem: 'shock', stun: def.stun, chained: true });
    }
  }
  use(p: Player, o: ObjDef): boolean { return this.hit(o, p); }
  struck(o: ObjDef, by: Player | null): void { this.hit(o, by); }

  // ── Phòng Cống ──
  private puzzle(r: FloorRoom, z: Sluice): void {
    const s = this.s, [low, channel, top] = this.grooves(r.id), valve = s.obj(z.valve);
    const plates = z.plates.map((id) => s.obj(id)).sort((a, b) => a.x - b.x);
    const easy = s.now - this.since >= PUZZLE.hint[1], taken = (side: number) => [...this.delivered.values()].includes(side);
    if (this.flooded(r.id)) for (const o of this.objsIn(r.id, 'crate')) {
      if (o.st !== 0 || this.delivered.has(o.id) || this.drifts.some((q) => q.id === o.id) || !grooveAt({ tide: { grooves: [low] } }, o.x, o.z)) continue;
      this.float(o, 0, 0, [{ x: o.x, z: o.z }, { x: mid(channel).x, z: mid(low).z }]);
    }
    for (let i = 0; i < this.drifts.length; i++) {
      const q = this.drifts[i];
      if (s.now < q.at) continue;
      this.drifts.splice(i--, 1);
      const o = s.obj(q.id), x = mid(channel).x, zz = mid(top).z;
      if (q.leg === 0) {
        // gợi ý lần hai: van tự xoay về phiến còn trống
        if (easy && taken(valve.v)) s.setObj(valve, valve.st, 1 - valve.v);
        else if (easy && taken(1 - valve.v) === false && taken(valve.v) === false) s.setObj(valve, valve.st, valve.v);
        const side = valve.v, to = plates[side];
        o.x = x; o.z = mid(low).z;
        this.float(o, 1, side, [{ x, z: mid(low).z }, { x, z: zz }, { x: to.x, z: zz }, { x: to.x, z: to.z }]);
        continue;
      }
      const to = plates[q.side], free = !taken(q.side);
      o.x = to.x; o.z = free ? to.z : zz;
      s.setObj(o, 0, 0);
      if (free) { this.delivered.set(o.id, q.side); s.setObj(to, 1); }
    }
    if (this.delivered.size >= plates.length) {
      for (const id of z.gates) s.setObj(s.obj(id), 0);
      this.drifts = [];
      s.clear(r, 'solved');
    }
  }
  private float(o: ObjDef, leg: 0 | 1, side: number, path: V2[]): void {
    const s = this.s;
    let len = 0;
    for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    const dur = Math.max(0.2, len / TIDE.puzzle.drift);
    s.setObj(o, 1, 0);
    this.drifts.push({ id: o.id, at: s.now + dur, leg, side, dur, path });
    s.ev({ k: 'drift', obj: o.id, path, dur });
  }
  private home(o: ObjDef): void {
    const at = this.s.floor.objs[o.id];
    o.x = at.x; o.z = at.z;
    this.s.setObj(o, 0, 0);
  }
  /** nước rút: thùng còn đang trôi hay đã lạc qua phía bên kia rãnh dưới (mà không nằm trên phiến) về chỗ cũ */
  private takeBack(r: FloorRoom, z: Sluice): void {
    const [low, , top] = this.grooves(r.id), dir = Math.sign(mid(low).z - mid(top).z);
    for (const o of this.objsIn(r.id, 'crate')) {
      if (this.delivered.has(o.id)) continue;
      const moving = this.drifts.some((q) => q.id === o.id);
      if (moving || (o.st === 0 && (o.z - mid(low).z) * dir < -1.6)) this.home(o);
    }
    this.drifts = [];
    for (const id of z.plates) { const o = this.s.obj(id); if (o.st && ![...this.delivered.values()].length) this.s.setObj(o, 0); }
  }

  reset(r: FloorRoom): void {
    const s = this.s;
    this.zaps = this.zaps.filter((z) => z.room !== r.id);
    for (const o of this.objsIn(r.id, 'pylon')) if (o.st) s.setObj(o, 0);
    this.sunk.delete(r.id);
    if (s.tides.get(r.id)) this.drain(r);
    const z = r.puzzle;
    if (z?.kind !== 'sluice') return;
    this.drifts = []; this.delivered.clear();
    for (const o of this.objsIn(r.id, 'crate')) this.home(o);
    for (const id of z.plates) s.setObj(s.obj(id), 0);
    for (const id of z.gates) s.setObj(s.obj(id), 1);
    s.setObj(s.obj(z.valve), 0, 0);
  }
  cleared(r: FloorRoom): void {
    this.zaps = this.zaps.filter((z) => z.room !== r.id);
    for (const o of this.objsIn(r.id, 'pylon')) if (o.st) this.s.setObj(o, 0);
    this.sunk.delete(r.id);
    if (this.s.tides.get(r.id)?.until) this.drain(r);
  }
  resync(p: Player): void {
    for (const [room, t] of this.s.tides) this.s.evTo(p, { k: 'tide', room, ...t });
    for (const q of this.drifts) this.s.evTo(p, { k: 'drift', obj: q.id, ...rest(q.path, q.dur, q.at - this.s.now) });
  }
}
