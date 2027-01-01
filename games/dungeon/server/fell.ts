// Cây đổ: đếm nhát, chốt hướng bằng cách dò lối mỗi nhịp một hướng, báo vùng đè, đè, rồi đưa ai bị kẹt dưới thân ra chỗ trống.
import { ENEMIES, FELL, MOVE, SCALE } from '../shared/config.ts';
import { awayFrom, crushZone, fellYaw, fordLand, fordTurn, trunkBox, trunkLen, turnOf } from '../shared/fell.ts';
import { inShape } from '../shared/shapes.ts';
import { touches } from '../shared/world.ts';
import type { Box, Elem, FloorRoom, GameEvent, ObjDef, V2 } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import { Nav } from './nav.ts';
import type { Player } from './player.ts';
import type { Blow, Part, Sim } from './sim.ts';

/** thứ tự thử hướng: đúng ý trước, rồi lệch dần mỗi lần một nấc 15 độ tới vuông góc */
const TRY = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6];
/** thân nằm phải cách rương, lửa trại chừng này mới còn chỗ đứng bấm */
const KEEP = 1.5;

/** Trùm đứng giữa bãi cây (Mộc Tinh). snap: hướng đổ này phải khớp về hướng nào để đè trúng thứ nó canh, null = theo luật chung; cây đã khớp thì vỡ khi chạm nên không cần dò lối. fallen: thân vừa chạm đất. rest: cây đã mất thì thôi, không mọc lại. */
export interface FellHost { snap(o: ObjDef, v: number): number | null; fallen(o: ObjDef, v: number): void; readonly rest: boolean }
interface Choosing { o: ObjDef; want: number; by: Player | null; /** đang thử tới phương án thứ mấy */ k: number }
interface Falling { o: ObjDef; v: number; by: Player | null; t0: number; t1: number; tid: number; broken: boolean; /** `Nav.version` lúc chốt hướng */ ver: number }

export class Fell implements Part {
  private choosing: Choosing[] = [];
  private falling: Falling[] = [];
  /** cây của câu đố sắp mục rồi mọc lại: giờ mục, giờ mọc */ private rots: { o: ObjDef; rot: number; grow: number }[] = [];
  /** phòng đã hết cây từ lúc nào */ private bare = new Map<number, number>();
  private taught = false;
  /** đếm cho máy đo: cú đổ, thân vỡ vì không có chỗ nằm, nấc lệch, quái bị đè, quái chết vì cây, người phải dời */
  readonly tally = { falls: 0, broken: 0, turned: 0, crushed: 0, kills: 0, moved: 0 };
  host: FellHost | null = null;
  private s: Sim; private foes: Foes;
  /** lưới riêng, chỉ tính lối rộng từ 1,2 m: người và quái vừa còn đi thoải mái giữa hai thân */ private nav: Nav;
  constructor(s: Sim, foes: Foes) { this.s = s; this.foes = foes; this.nav = new Nav(s, 0.6); if (s.floor.fell) this.nav.version(); }

  /** Phòng đầu: một con lính đứng yên đúng tầm cây đổ, không đánh ai. */
  private teach(at: V2): void {
    this.taught = true;
    const f = this.foes.spawn('minion', at.x, at.z, this.s.floor.rooms[0].id);
    f.ai.hold = true;
  }
  private trees(room: number): ObjDef[] { return this.s.floor.objs.filter((o) => o.kind === 'tree' && o.room === room).map((o) => this.s.obj(o.id)); }
  private busy(o: ObjDef): boolean { return this.choosing.some((c) => c.o === o); }

  struck(o: ObjDef, by: Player | null, _elem?: Elem, blow?: Blow): void {
    if (o.kind !== 'tree' || o.st !== 0 || this.busy(o)) return;
    const hits = Math.min(FELL.hits, o.v + (blow?.heavy ? 2 : 1)), from = blow?.from ?? by?.m;
    this.s.setObj(o, 0, hits);
    if (hits >= FELL.hits) this.choosing.push({ o, want: from ? awayFrom(o, from) : 0, by, k: 0 });
  }
  /** Lợn Lòi húc trúng: gãy ngay, đổ theo hướng húc. */
  ram(o: ObjDef, v: number): void {
    if (o.st !== 0 || this.busy(o)) return;
    this.s.setObj(o, 0, FELL.hits);
    this.choosing.push({ o, want: v, by: null, k: 0 });
  }

  /** Cọp đâm vào thân đang nằm: thân vỡ, lối đi thông lại. */
  smash(o: ObjDef): void { if (o.kind === 'tree' && o.st === 3) this.s.setObj(o, 2); }

  tick(): void {
    const s = this.s, dummy = s.floor.fell!.dummy;
    if (dummy && !this.taught) this.teach(dummy);
    const due = this.falling.filter((f) => s.now >= f.t1 - 1e-6);
    if (due.length) { this.falling = this.falling.filter((f) => !due.includes(f)); for (const f of due) this.land(f); }
    // nhịp có thân chạm đất đã dựng lại lưới rồi, để nhịp sau mới dò tiếp
    else if (this.choosing.length) this.choose();
    this.regrow();
  }

  /** Mỗi nhịp dò nhiều nhất một hướng, chốt xong mới báo vùng đè. */
  private choose(): void {
    const c = this.choosing[0], { s } = this, f = s.floor, o = c.o, r = s.room(o.room), z = r.puzzle;
    const settle = (v: number, broken: boolean) => { this.choosing.shift(); this.start(o, v, c.by, broken); };
    if (z?.kind === 'ford') return settle(fordTurn(z, o.id, c.want), false);
    if (f.fell!.hide.includes(o.id)) return settle(c.want, true);
    const snap = this.host?.snap(o, c.want) ?? null;
    if (snap !== null) return settle(snap, true);
    for (; c.k < TRY.length; c.k++) {
      const v = turnOf(c.want + TRY[c.k]);
      if (trunkLen(f, o, v) < FELL.min) continue;
      const box = trunkBox(f, o, v);
      if (this.blocks(box, o)) continue;
      c.k++;
      if (!this.passes(r, box, o.id)) return;
      this.tally.turned += Math.abs(TRY[c.k - 1]);
      return settle(v, false);
    }
    settle(c.want, true);
  }
  /** Thân nằm có chèn cây khác đang đứng, hay lấn chỗ đứng trước rương và lửa trại không. */
  private blocks(b: Box, self: ObjDef): boolean {
    const a = (b.r * Math.PI) / 180, solid = { ...b, c: Math.cos(a), s: Math.sin(a), low: true, obj: -1, on: true, stamp: 0 };
    return this.s.floor.objs.some((d) => {
      if (d.room !== self.room || d.id === self.id) return false;
      const o = this.s.obj(d.id);
      if (o.kind === 'tree') return o.st < 2 && touches(solid, o.x, o.z, 0.5);
      return (o.kind === 'chest' || o.kind === 'camp' || o.kind === 'stairs') && touches(solid, o.x, o.z, KEEP);
    });
  }
  /** Lối đi còn đủ không nếu thân này và mọi thân đang đổ dở đều nằm xuống. */
  private passes(r: FloorRoom, box: Box, without: number): boolean {
    const more = this.falling.filter((q) => q.o.room === r.id && !q.broken && q.o.id !== without).map((q) => trunkBox(this.s.floor, q.o, q.v));
    return this.nav.probe(r, [box, ...more], without).ok;
  }
  private start(o: ObjDef, v: number, by: Player | null, broken: boolean): void {
    const s = this.s, t0 = s.now, t1 = t0 + FELL.warn;
    s.setObj(o, 1, v);
    const tid = s.tele({ kind: 'danger', shape: crushZone(s.floor, o, v), x: o.x, z: o.z, yaw: fellYaw(v), delay: FELL.warn, dmg: FELL.hurt });
    this.falling.push({ o, v, by, t0, t1, tid, broken, ver: this.nav.version() });
    s.ev(this.event(this.falling[this.falling.length - 1]));
  }
  private event(f: Falling): Extract<GameEvent, { k: 'fell' }> { return { k: 'fell', obj: f.o.id, v: f.v, t0: f.t0, t1: f.t1, broken: f.broken || undefined }; }

  private land(f: Falling): void {
    const s = this.s, { o, v, by } = f, r = s.room(o.room), z = r.puzzle, soft = s.floor.fell!.soft.includes(o.id), shape = crushZone(s.floor, o, v), yaw = fellYaw(v), push = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    this.tally.falls++;
    for (const q of [...s.foes.values()]) {
      if (q.dead || q.spawn > s.now || q.room !== o.room || !inShape(shape, o.x, o.z, yaw, q.x, q.z, q.r)) continue;
      const side = (q.x - o.x) * push.x + (q.z - o.z) * push.z < 0 ? -1 : 1;
      const lost = s.hurtFoe(q, { by, dmg: FELL.dmg * SCALE.hp[s.size - 1], heavy: true, stun: FELL.stun, push: { x: push.x * side, z: push.z * side, v: 4 } });
      if (lost > 0) { this.tally.crushed++; if (q.dead) this.tally.kills++; }
    }
    // thùng gỗ ném hay đặt xuống trong lúc cây đang đổ có thể đã làm lối hẹp đi; không gì đổi thì khỏi dò lại
    const broken = f.broken || (!soft && this.nav.version() !== f.ver && !this.passes(r, trunkBox(s.floor, o, v), o.id));
    if (broken) this.tally.broken++;
    s.setObj(o, broken ? 2 : 3, v);
    this.host?.fallen(o, v);
    if (z?.kind === 'ford') {
      const hit = fordLand(s.floor, z, o.id, v);
      if (hit.thorn) { const t = s.obj(z.thorn); if (t.st !== 2) s.setObj(t, 2); }
      if (hit.notch >= 0) s.setObj(s.obj(hit.notch), 1); else this.rots.push({ o, rot: s.now + FELL.rot - FELL.sprout, grow: s.now + FELL.rot });
    } else if (!broken) this.rescue(r, o, FELL.len + 2);
  }
  /** Ai đứng trong tầm `near` mét quanh gốc mà chạm vật hay hết đường ra cửa thì dời tới chỗ trống gần nhất còn lối đi. Trùm thì không dời, nó tự lo. */
  private rescue(r: FloorRoom, at: V2, near: number): void {
    const s = this.s, close = (p: V2) => Math.hypot(p.x - at.x, p.z - at.z) <= near;
    const people = s.party().filter((p) => p.realm === 0 && p.m.x >= r.x0 - 0.5 && p.m.x <= r.x1 + 0.5 && p.m.z >= r.z0 - 0.5 && p.m.z <= r.z1 + 0.5 && close(p.m)), beasts = [...s.foes.values()].filter((f) => !f.dead && !ENEMIES[f.kind].boss && f.room === r.id && !(f.leap && s.now < f.leap.t1) && close(f));
    if (!people.length && !beasts.length) return;
    const spot = this.nav.haven(r);
    for (const p of people) {
      const to = spot(p.m.x, p.m.z, MOVE.radius);
      if (!to) continue;
      p.m.x = to.x; p.m.z = to.z; p.m.kx = p.m.kz = 0;
      this.tally.moved++;
    }
    for (const f of beasts) { const to = spot(f.x, f.z, Math.min(f.r, 0.9)); if (to) { f.x = to.x; f.z = to.z; f.kx = f.kz = 0; } }
  }

  private grow(o: ObjDef): void {
    this.s.setObj(o, 0, 0);
    this.rescue(this.s.room(o.room), o, 2.5);
  }
  /** Câu đố: thân sai khấc mục đi rồi cây mọc lại. Đang đánh mà hết cây: thân mục, cây con mọc ở đúng chỗ cũ. */
  private regrow(): void {
    const s = this.s, now = s.now;
    for (let i = 0; i < this.rots.length; i++) {
      const q = this.rots[i];
      if (q.o.st === 3 && now >= q.rot) s.setObj(q.o, 2);
      if (now >= q.grow) { this.rots.splice(i--, 1); this.grow(q.o); }
    }
    const r = s.active;
    if (!r || r.puzzle || this.host?.rest || !s.floor.fell!.rooms.includes(r.id)) { if (this.bare.size) this.bare.clear(); return; }
    const from = this.bare.get(r.id);
    if (from === undefined) {
      if (s.now % 0.25 > 1 / 30) return;
      const list = this.trees(r.id);
      if (list.length && list.every((o) => o.st >= 2)) this.bare.set(r.id, now);
      return;
    }
    if (now >= from + FELL.regrow) { this.bare.delete(r.id); for (const o of this.trees(r.id)) if (o.st >= 2) this.grow(o); }
    else if (now >= from + FELL.regrow - FELL.sprout) for (const o of this.trees(r.id)) if (o.st === 3) s.setObj(o, 2);
  }

  wiped(): void {
    for (const f of this.falling) this.s.setObj(f.o, 0, 0);
    for (const c of this.choosing) this.s.setObj(c.o, 0, 0);
    this.falling = []; this.choosing = []; this.bare.clear();
  }
  reset(r: FloorRoom): void {
    const s = this.s, z = r.puzzle;
    this.rots = this.rots.filter((q) => q.o.room !== r.id);
    for (const o of this.trees(r.id)) if (o.st || o.v) s.setObj(o, 0, 0);
    if (z?.kind !== 'ford') return;
    for (const l of z.links) s.setObj(s.obj(l.notch), 0, 0);
    s.setObj(s.obj(z.thorn), 0);
  }
  resync(p: Player): void {
    for (const f of this.falling) {
      this.s.evTo(p, this.event(f));
      this.s.evTo(p, { k: 'tele', tid: f.tid, kind: 'danger', shape: crushZone(this.s.floor, f.o, f.v), x: f.o.x, z: f.o.z, yaw: fellYaw(f.v), t0: f.t0, t1: f.t1 });
    }
  }
}
