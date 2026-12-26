// Kẻ giả dạng: người trở về là xương đội lốt, người thật kẹt sau gương.
import { DOWN, MOVE, USE_RANGE } from '../../shared/config.ts';
import { yawTo } from '../../shared/shapes.ts';
import { MIMIC } from '../../shared/tricks.ts';
import { ACT, BTN } from '../../shared/types.ts';
import type { FloorRoom, GameEvent, ObjDef, V2 } from '../../shared/types.ts';
import { inside } from '../encounters.ts';
import type { Foes } from '../foes.ts';
import type { Player } from '../player.ts';
import type { Foe, Sim, Trick } from '../sim.ts';

/** gương cách mặt tường, đủ xa để đánh lén thì áp sát tới đâu, chờ thêm tối đa chừng này rồi đánh luôn */
const WALL = 0.6, CLOSE = 1.6, LATE = 4, CONE = { k: 'cone', r: 2.1, a: 1.4 } as const;

export class Mimic implements Trick {
  readonly id = 'mimic' as const;
  on = false;
  private p: Player | null = null; private f: Foe | null = null; private glass: ObjDef | null = null;
  private at = 0; private rest = 0; private walk = 0; private pry = 0; private fight = 0; private striking = false;
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) { this.s = s; this.foes = foes; }

  can(r: FloorRoom): boolean { return !this.on && r.kind !== 'boss' && this.s.alive().length >= 2; }
  /** director ép: bắt thẳng một người đang đứng ở cõi chung */
  start(r: FloorRoom): void {
    const up = this.s.alive().filter((p) => p.carry < 0);
    if (up.length) this.begin(up[Math.floor(this.s.rand() * up.length)], r);
  }
  /** Người này vừa thoát phòng giam: true = kẻ giả ra thay, mimic lo luôn việc đưa người thật về. Tự xét xác suất và cỡ nhóm. */
  swap(p: Player): boolean {
    const s = this.s, mate = s.alive().find((q) => q !== p);
    if (this.on || s.party().length < 2 || !mate || s.memo.seen.includes(this.id) || s.active?.kind === 'boss') return false;
    if (s.force !== this.id && s.rand() >= MIMIC.chance) return false;
    const r = s.active ?? s.floor.rooms.find((q) => !q.realm && inside(q, mate.m));
    return !!r && this.begin(p, r);
  }

  private begin(p: Player, r: FloorRoom): boolean {
    const s = this.s, mate = s.alive().find((q) => q !== p), spot = this.wall(r);
    if (!mate || !spot) return false;
    const near = this.near(r, mate.m);
    const glass = s.addObj({ kind: 'glass', x: spot.x, z: spot.z, r: spot.r, st: 1, v: p.id, room: r.id });
    const f = this.foes.spawn('mimic', near.x, near.z, r.id, true);
    // foes.ts thấy nó đang "gồng" nên để yên, mình tự lái; đòn đánh vẫn trúng như thường
    f.spawn = 0; f.ai.state = 'wind'; f.ai.until = Infinity;
    s.fakes.set(p.id, f);
    s.place(p, 0, glass);
    s.mind(p, { hold: 'glass', obj: glass.id, sight: 0, until: 0, left: 0 });
    for (const q of s.party()) if (q !== p) s.evTo(q, { k: 'back', id: p.id, x: f.x, z: f.z, how: 'free' });
    s.evTo(p, { k: 'trick', what: this.id, on: true, id: p.id });
    if (!s.memo.seen.includes(this.id)) s.memo.seen.push(this.id);
    this.on = true; this.p = p; this.f = f; this.glass = glass;
    this.at = s.now + MIMIC.patience; this.walk = s.now + 3; this.rest = 0; this.pry = 0; this.fight = s.active?.id ?? -1; this.striking = false;
    return true;
  }
  /** Chỗ trống sát tường, xa cửa; r = độ, mặt gương quay vào phòng. */
  private wall(r: FloorRoom): (V2 & { r: number }) | null {
    const s = this.s, list: (V2 & { r: number })[] = [];
    const doors = r.doors.map((id) => s.obj(id));
    const add = (x: number, z: number, deg: number) => {
      if (s.world.free(x, z, MOVE.radius) && doors.every((d) => Math.hypot(d.x - x, d.z - z) > 3)) list.push({ x, z, r: deg });
    };
    for (let x = r.x0 + 1.5; x <= r.x1 - 1.5; x++) { add(x, r.z0 + WALL, 0); add(x, r.z1 - WALL, 180); }
    for (let z = r.z0 + 1.5; z <= r.z1 - 1.5; z++) { add(r.x0 + WALL, z, 90); add(r.x1 - WALL, z, 270); }
    return list.length ? list[Math.floor(s.rand() * list.length)] : null;
  }
  private near(r: FloorRoom, m: V2): V2 {
    for (let k = 0; k < 8; k++) {
      const x = m.x + Math.sin(k * 0.8) * 1.5, z = m.z + Math.cos(k * 0.8) * 1.5;
      if (inside(r, { x, z }, MOVE.radius) && this.s.world.free(x, z, 0.6)) return { x, z };
    }
    return { x: m.x, z: m.z };
  }

  onHit(e: Extract<GameEvent, { k: 'hit' }>): void {
    if (this.on && e.id === this.f!.id && e.by) this.unmask(e.by);
  }
  use(_p: Player, o: ObjDef): boolean { return this.on && o.id === this.glass!.id; }

  tick(dt: number): void {
    if (!this.on) return;
    const s = this.s, f = this.f!, glass = this.glass!;
    if (f.dead || !s.foes.has(f.id) || (s.active && s.active.id !== this.fight)) return this.unmask(0);
    const up = s.alive();
    const saver = up.find((q) => q.last && q.last.b & BTN.USE && Math.hypot(q.m.x - glass.x, q.m.z - glass.z) <= USE_RANGE);
    this.pry = saver ? this.pry + dt : 0;
    if (saver && this.pry >= MIMIC.hold - 1e-9) return this.unmask(saver.id);
    f.act = this.striking ? ACT.WINDUP : ACT.IDLE;
    let t: Player | null = null, d = Infinity;
    for (const q of up) { const l = Math.hypot(q.m.x - f.x, q.m.z - f.z); if (l < d) { d = l; t = q; } }
    if (!t || this.striking) return;
    const late = s.now >= this.at;
    if (late && (d <= CLOSE || s.now >= this.at + LATE)) return this.strike(t);
    // đi theo nhóm, thỉnh thoảng đứng lại nhìn
    if (s.now >= this.walk) { this.rest = s.now + 1 + s.rand(); this.walk = this.rest + 2 + s.rand() * 3; }
    if (d > (late ? CLOSE : MIMIC.gap) && (late || s.now >= this.rest)) this.foes.go(f, t, 1, dt);
    this.foes.turn(f, t.m.x, t.m.z, 9, dt);
  }
  /** Đòn lén: báo trước rồi đánh, đánh xong là lộ. */
  private strike(t: Player): void {
    const s = this.s, f = this.f!;
    this.striking = true; f.act = ACT.WINDUP; f.yaw = yawTo(f.x, f.z, t.m.x, t.m.z);
    s.ev({ k: 'eatk', id: f.id, n: 0, dur: MIMIC.warn });
    s.tele({ kind: 'danger', shape: CONE, x: f.x, z: f.z, yaw: f.yaw, delay: MIMIC.warn, dmg: MIMIC.dmg, foe: f, then: () => { if (this.on && this.f === f) this.unmask(0); } });
  }

  private unmask(by: number): void {
    const s = this.s, f = this.f!, p = this.p!;
    s.ev({ k: 'unmask', id: f.id, pid: p.id, x: f.x, z: f.z, by });
    f.ai.state = 'idle'; f.ai.next = s.now + 1; f.act = ACT.IDLE;
    this.release();
    p.invulnUntil = s.now + DOWN.afterRevive;
    s.ev({ k: 'back', id: p.id, x: p.m.x, z: p.m.z, how: 'saved' });
  }
  /** Trả người thật ra khỏi gương. */
  private release(): void {
    const s = this.s, p = this.p!, glass = this.glass!;
    this.on = false;
    s.fakes.delete(p.id);
    s.setObj(glass, 2, 0);
    s.mind(p, { hold: '', obj: -1 });
    s.evTo(p, { k: 'trick', what: this.id, on: false, id: p.id });
  }
  /** Dọn ngay: bỏ luôn con giả. */
  private drop(): void {
    if (!this.on) return;
    this.s.cancel(this.f!); this.s.foes.delete(this.f!.id);
    this.release();
  }
  wiped(): void { this.drop(); }
  left(p: Player): void { if (p === this.p) this.drop(); }
}
