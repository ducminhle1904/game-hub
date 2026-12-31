// Đường Rước Đèn: cây đèn chung (khiêng, treo, tắt, tự về), luật "quái chỉ mất máu trong ánh đèn", cổng có bóng đứng, ba loài quái nhắm vào đèn và câu đố bóng in cửa.
// Luật sáng cho trùm sau này: chỉ cần `s.lit(x, z)` và `s.lamp`, không phải gọi gì vào lớp này.
import { ENEMIES, LANTERN, PUZZLE, USE_RANGE } from '../shared/config.ts';
import { covers, longReach } from '../shared/lantern.ts';
import { angDiff, inShape, yawTo } from '../shared/shapes.ts';
import { ACT } from '../shared/types.ts';
import type { Elem, FloorRoom, ObjDef, Puzzle, Shape, V2 } from '../shared/types.ts';
import { inside } from './encounters.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim } from './sim.ts';

/** chỗ đèn tự về: cột treo, bàn thờ, hoặc ngay trong cửa vào của một phòng */
interface Spot { room: number; x: number; z: number; hook?: ObjDef }
type Shadow = Extract<Puzzle, { kind: 'shadow' }>;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export class Lantern implements Part {
  private id: number;
  /** giây đèn còn tắt, và giây đã khiêng khi đang tắt */ private out = 0; private carried = 0;
  private alone = 0; private room = -1;
  private hooks: number[];
  /** bóng đứng ở cổng, 0 = chưa thả */ private shade = 0;
  private since = 0; private hint = 0; private hold = 0;
  private s: Sim; private foes: Foes;

  constructor(s: Sim, foes: Foes) {
    this.s = s; this.foes = foes;
    this.id = s.floor.objs.find((o) => o.kind === 'lantern')!.id;
    this.hooks = s.floor.objs.filter((o) => o.kind === 'hook').map((o) => o.id);
    foes.brains.set('shade', () => {});
    foes.brains.set('moth', (f, _p, dt) => this.moth(f, dt));
    foes.brains.set('blower', (f, _p, dt) => this.blower(f, dt));
    foes.brains.set('longarm', (f, p, dt) => this.longarm(f, p, dt));
    this.light();
  }

  private get obj(): ObjDef { return this.s.obj(this.id); }
  private carrier(): Player | undefined {
    const o = this.obj;
    return o.st === 1 ? this.s.party().find((p) => p.carry === this.id) : undefined;
  }

  tick(dt: number): void {
    const s = this.s, o = this.obj, p = this.carrier();
    if (o.st === 1) {
      if (!p) s.setObj(o, 0, 0);
      // vắng, mất mạng, bị giữ hay sang cõi khác: đèn ở lại cõi chung
      else if (!p.active || p.realm) s.place(p, p.realm, p.m);
      else { o.x = p.m.x; o.z = p.m.z; }
    }
    const r = s.active;
    if (!r) this.room = -1;
    else if (r.id !== this.room) {
      this.room = r.id;
      if (o.st !== 1 && !inside(r, o, -0.6)) this.recall();
    }
    this.alone = o.st !== 1 && s.up().length && s.up().every((q) => dist(q.m, o) > LANTERN.near) ? this.alone + dt : 0;
    if (this.alone >= LANTERN.lost) this.recall();
    if (this.out > 0) {
      this.out -= dt;
      this.carried = o.st === 1 ? this.carried + dt : 0;
      if (this.carried >= LANTERN.outCarried) this.out = 0;
    }
    this.light();
    this.gate();
    this.puzzle(dt);
  }

  /** Ghi đèn lên Sim rồi áp luật sáng cho mọi con quái. */
  private light(): void {
    const s = this.s, o = this.obj;
    let moths = 0;
    for (const f of s.foes.values()) if (!f.dead && f.ai.sit) moths++;
    const base = o.st === 1 ? LANTERN.radius.carry : o.st === 3 ? LANTERN.radius.hung : LANTERN.radius.ground;
    s.lamp = { x: o.x, z: o.z, r: this.out > 0 ? 0 : Math.max(LANTERN.min, base - moths * LANTERN.moth) };
    for (const f of s.foes.values()) {
      if (f.ai.sit) { f.x = o.x; f.z = o.z; }
      // thiêu thân tự phát sáng; kẻ thổi đèn lộ miệng lúc đang thổi
      f.immune = f.kind !== 'moth' && !(f.kind === 'blower' && f.ai.state !== 'idle') && !s.lit(f.x, f.z);
      f.pace = f.immune ? LANTERN.darkPace : 1;
    }
  }

  // ── Cây đèn ──
  private spots(): Spot[] {
    const s = this.s, start = s.floor.spawn[0];
    const list: Spot[] = this.hooks.map((id) => { const hook = s.obj(id); return { room: hook.room, x: hook.x, z: hook.z, hook }; });
    for (const r of s.floor.rooms) {
      const doors = r.kind === 'fight' || r.kind === 'puzzle' || r.kind === 'boss' ? r.doors.map((id) => s.obj(id)) : [];
      if (!doors.length) continue;
      const d = doors.reduce((a, b) => (dist(b, start) < dist(a, start) ? b : a));
      const dx = (r.x0 + r.x1) / 2 - d.x, dz = (r.z0 + r.z1) / 2 - d.z, l = Math.hypot(dx, dz) || 1;
      list.push({ room: r.id, x: d.x + (dx / l) * 2.5, z: d.z + (dz / l) * 2.5 });
    }
    return list;
  }
  /** Đặt đèn ở một chỗ: cột thì treo, bàn thờ hay sàn thì đặt. */
  private put(at: Spot): void {
    const o = this.obj, hook = at.hook;
    o.x = at.x; o.z = at.z; this.alone = 0;
    this.s.setObj(o, hook && !hook.v ? 3 : 0, hook ? (hook.v ? 1 : hook.id) : 0);
  }
  /** Đèn hiện lại ở cột hay chỗ đầu phòng gần nhóm nhất: đang đánh thì trong phòng đó, cổng còn khoá thì trong phòng cổng. */
  private recall(): void {
    const s = this.s, up = s.up().length ? s.up() : s.party();
    if (!up.length) return;
    const at = { x: up.reduce((n, p) => n + p.m.x, 0) / up.length, z: up.reduce((n, p) => n + p.m.z, 0) / up.length };
    const room = s.active?.id ?? (s.done.has(s.floor.rooms[0].id) ? -1 : s.floor.rooms[0].id);
    const list = this.spots(), here = list.filter((a) => room < 0 || a.room === room);
    this.put((here.length ? here : list).reduce((a, b) => (dist(b, at) < dist(a, at) ? b : a)));
  }
  /** Kẻ Dắt Hồn cúi nhặt được đèn: tắt `sec` giây rồi đứng trên cột gần nhất. Hắn không bao giờ giữ đèn. */
  snatch(sec: number): void {
    const o = this.obj, hooks = this.spots().filter((a) => a.hook && !a.hook.v && a.room === (this.s.active?.id ?? a.room));
    if (hooks.length) this.put(hooks.reduce((a, b) => (dist(b, o) < dist(a, o) ? b : a)));
    this.out = sec; this.carried = 0; this.light();
  }
  private relight(): void { this.out = 0; this.light(); }
  private blowOut(): void { this.out = LANTERN.out; this.carried = 0; this.light(); }

  use(p: Player, o: ObjDef): boolean {
    if (o.id !== this.id) return false;
    if (this.out > 0) { this.relight(); return true; }
    if (o.st !== 3) return false;
    p.carry = o.id; p.tie = 0; p.blocking = false;
    this.s.setObj(o, 1, p.id);
    return true;
  }
  /** E khi đang khiêng: gần cột thì treo lên thay vì đặt xuống. */
  putDown(p: Player): boolean {
    if (p.carry !== this.id) return false;
    const hook = this.hooks.map((id) => this.s.obj(id)).find((h) => dist(h, p.m) <= USE_RANGE);
    if (!hook) return false;
    p.carry = -1;
    this.put({ room: hook.room, x: hook.x, z: hook.z, hook });
    return true;
  }
  /** Đèn ném chạm đất: sát cột thì tự treo, rơi vào vật cản thì lùi về phía người ném. */
  landed(o: ObjDef, by: Player): boolean {
    if (o.id !== this.id) return false;
    const hook = this.hooks.map((id) => this.s.obj(id)).find((h) => dist(h, o) <= LANTERN.snap);
    if (hook) { this.put({ room: hook.room, x: hook.x, z: hook.z, hook }); return true; }
    for (let k = 0; k < 20 && !this.s.world.free(o.x, o.z, 0.3); k++) { o.x += (by.m.x - o.x) * 0.15; o.z += (by.m.z - o.z) * 0.15; }
    this.s.setObj(o, 0, 0);
    return true;
  }
  struck(o: ObjDef, _by: Player | null, elem?: Elem): void { if (o.id === this.id && elem === 'fire' && this.out > 0) this.relight(); }

  wiped(): void {
    this.out = 0; this.alone = 0; this.room = -1;
    const start = this.s.floor.spawn[0], list = this.spots();
    this.put(list.reduce((a, b) => (dist(b, start) < dist(a, start) ? b : a)));
  }
  reset(r: FloorRoom): void {
    // chỗ đầu phòng đang đánh là chỗ không phải cột trong phòng đó
    const at = this.spots().find((a) => a.room === r.id && !a.hook);
    if (at) this.put(at);
    if (r.puzzle?.kind === 'shadow') {
      this.since = 0;
      for (const id of r.puzzle.locks) this.s.setObj(this.s.obj(id), 0, 0);
      for (const d of this.s.floor.objs) if (d.kind === 'crate' && d.room === r.id) { const c = this.s.obj(d.id); c.x = d.x; c.z = d.z; this.s.setObj(c, 0, 0); }
    }
  }

  // ── Cổng ──
  /** Bóng đứng ngoài vùng sáng của bàn thờ, đánh tan nó thì cửa mở: học luật đèn khi chưa có gì nguy hiểm. */
  private gate(): void {
    const s = this.s, r = s.floor.rooms[0];
    if (s.done.has(r.id)) return;
    if (!this.shade) {
      const altar = s.floor.objs[this.id];
      this.shade = this.foes.spawn('shade', r.x0 + r.x1 - altar.x, r.z0 + r.z1 - altar.z, r.id).id;
    } else if (!s.foes.has(this.shade)) s.clear(r, 'clear');
  }

  // ── Quái ──
  /** Thiêu thân: bay thẳng tới đèn, lượn một vòng (báo trước) rồi bám, mỗi con che bớt một mét sáng. */
  private moth(f: Foe, dt: number): void {
    const s = this.s, ai = f.ai, o = this.obj, lamp = s.lamp!;
    if (ai.sit) { f.act = ACT.CAST; f.kx = f.kz = 0; return; }
    const d = dist(f, lamp);
    if (ai.state !== 'idle') {
      const a = s.now * 5 * ai.side + f.id;
      f.x += (lamp.x + Math.sin(a) * 1.2 - f.x) * Math.min(1, dt * 8); f.z += (lamp.z + Math.cos(a) * 1.2 - f.z) * Math.min(1, dt * 8);
      f.yaw = yawTo(f.x, f.z, lamp.x, lamp.z); f.act = ACT.WINDUP;
    } else if (d > 1.4) {
      const v = ENEMIES.moth.speed * dt;
      f.x += ((lamp.x - f.x) / d) * v; f.z += ((lamp.z - f.z) / d) * v;
      f.yaw = yawTo(f.x, f.z, lamp.x, lamp.z); f.act = ACT.MOVE;
    } else this.foes.attack(f, 0, { shape: { k: 'circle', r: 1.4 }, x: lamp.x, z: lamp.z, follow: o.st === 1 ? this.carrier() : undefined, delay: LANTERN.orbit, dmg: 0, then: () => { ai.sit = true; ai.state = 'idle'; } }, 0);
  }

  /** Kẻ thổi đèn: giữ xa, tới gần đủ để đèn soi tới rồi thổi một hình quạt. */
  private blower(f: Foe, dt: number): void {
    const s = this.s, ai = f.ai, lamp = s.lamp!, def = ENEMIES.blower, B = LANTERN.blow;
    if (this.foes.busy(f)) return;
    const d = dist(f, lamp), yaw = yawTo(f.x, f.z, lamp.x, lamp.z), ready = s.now >= ai.next && lamp.r > 0;
    f.act = ACT.IDLE;
    this.foes.turn(f, lamp.x, lamp.z, 6, dt);
    if (ready && d <= Math.min(Math.max(lamp.r - 0.6, 3), B.range - 0.5) && s.world.los(f, lamp)) {
      f.yaw = yaw;
      const shape: Shape = { k: 'cone', r: B.range, a: B.arc };
      this.foes.attack(f, 0, { shape, x: f.x, z: f.z, yaw, delay: def.windup, dmg: 0, then: (hit) => this.gust(f, shape, yaw, hit) }, 0.8);
      // dùng chung trạng thái 'revive' của xương phép: đòn nặng ngắt được
      ai.state = 'revive'; ai.next = s.now + def.cd * ai.haste;
    } else if (ready || d > B.keep[1]) {
      const v = this.foes.path(f, lamp);
      this.foes.step(f, v.x, v.z, 1, dt);
    } else if (d < B.keep[0]) this.foes.retreat(f, lamp, dt);
  }
  /** Ai đứng giữa miệng nó và đèn thì đèn được che; khiên giơ đúng hướng không mất máu. */
  private gust(f: Foe, shape: Shape, yaw: number, hit: Player[]): void {
    const s = this.s, lamp = s.lamp!, d = dist(f, lamp);
    let covered = false;
    for (const p of hit) {
      if (p.carry !== this.id && dist(f, p.m) < d) covered = true;
      if (!(p.blocking && Math.abs(angDiff(yawTo(p.m.x, p.m.z, f.x, f.z), p.m.yaw)) < 1.2)) s.hurtPlayer(p, ENEMIES.blower.dmg, { foe: f });
    }
    if (!covered && lamp.r > 0 && inShape(shape, f.x, f.z, yaw, lamp.x, lamp.z, 0.3)) this.blowOut();
  }

  /** Bóng dài: đèn càng xa thì tay càng dài; đứng sát thì quét vòng. */
  private longarm(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, ai = f.ai, def = ENEMIES.longarm, R = LANTERN.reach, lamp = s.lamp!;
    if (this.foes.busy(f)) return;
    f.act = ACT.IDLE;
    if (!p) return;
    const d = dist(f, p.m), reach = longReach(dist(f, lamp), lamp.r > 0), yaw = yawTo(f.x, f.z, p.m.x, p.m.z);
    this.foes.turn(f, p.m.x, p.m.z, 4, dt);
    if (s.now >= ai.next && d <= R.sweep) {
      f.yaw = yaw;
      this.foes.attack(f, 1, { shape: { k: 'cone', r: R.sweepR, a: 3.4 }, x: f.x, z: f.z, yaw, delay: R.sweepWindup, dmg: def.dmg, push: 6 }, 0.9);
    } else if (s.now >= ai.next && d <= reach && s.world.los(f, p.m)) {
      f.yaw = yaw;
      this.foes.attack(f, 0, { shape: { k: 'line', l: reach, w: R.w }, x: f.x, z: f.z, yaw, delay: def.windup, dmg: def.dmg }, 0.9);
    } else if (d > 2.4) this.foes.go(f, p, 1, dt);
  }

  // ── Bóng in cửa ──
  private puzzle(dt: number): void {
    const s = this.s, r = s.active, z = r?.puzzle;
    if (!r || z?.kind !== 'shadow') { this.since = 0; return; }
    if (!this.since) { this.since = s.now; this.hint = 0; this.hold = 0; }
    if (this.hint < 2 && s.now - this.since >= PUZZLE.hint[this.hint]) {
      this.hint++;
      for (const id of z.locks) s.setObj(s.obj(id), s.obj(id).st, this.hint);
      s.ev({ k: 'room', id: r.id, what: 'hint', n: this.hint });
    }
    this.hold = this.locks(r, z) === 3 ? this.hold + dt : 0;
    if (this.hold >= LANTERN.shadow.hold) s.clear(r, 'solved');
  }
  /** Ổ nào đang bị bóng che thì sáng; trả số ổ được che. Gợi ý lần hai: ổ thứ ba tự mở, sai số gấp đôi. */
  private locks(r: FloorRoom, z: Shadow): number {
    const s = this.s, lamp = s.lamp!, tol = LANTERN.shadow.tol * (this.hint >= 2 ? 2 : 1);
    const casters: V2[] = s.alive().filter((p) => p.carry !== this.id && Math.hypot(p.m.vx, p.m.vz) < 1).map((p) => p.m);
    for (const d of s.floor.objs) if (d.kind === 'crate' && d.room === r.id && s.obj(d.id).st === 0) casters.push(s.obj(d.id));
    let n = 0;
    z.locks.forEach((id, i) => {
      const o = s.obj(id), statue = i < 2 ? s.obj(z.statues[i]) : null;
      const on = statue ? s.lit(statue.x, statue.z) && covers(lamp, statue, o, tol) : this.hint >= 2 || (lamp.r > 0 && casters.some((c) => covers(lamp, c, o, tol)));
      if (o.st !== (on ? 1 : 0)) s.setObj(o, on ? 1 : 0);
      if (on) n++;
    });
    return n;
  }
}
