// Luật quả cầu của Hội Cầu Đêm: đòn nào trúng cũng đẩy nó, lăn nhanh thì đè quái, rơi hố hội thì quái choáng, rơi hố cáo thì quái hồi máu.
// Quả cầu chỉ làm đau người khi Đô Vật vừa đánh nó (`hot`), và chỉ trong đúng vùng đã báo. Câu đố Đưa Cầu ở puzzle-putt.ts.
import { BALL, ENEMIES, MOVE, SCALE, hardOf } from '../shared/config.ts';
import { falls, fits, goalsOf, hotLane, pitchOf, roll, speedOf, struckBy } from '../shared/ball.ts';
import type { BallState, Pitch } from '../shared/ball.ts';
import { yawTo } from '../shared/shapes.ts';
import type { Elem, FloorRoom, ObjDef, V2 } from '../shared/types.ts';
import { inside } from './encounters.ts';
import type { Foes } from './foes.ts';
import { unmask } from './masker.ts';
import type { Player } from './player.ts';
import type { Blow, Foe, Part, Sim } from './sim.ts';

/** quả cầu đang đỏ: ai đánh, còn đỏ tới khi lăn đủ `left` mét, đã trúng ai */
interface Hot { foe: Foe; left: number; x: number; z: number; yaw: number; len: number; hit: Set<number> }
export interface Play extends BallState {
  room: FloorRoom; o: ObjDef; home: V2; pitch: Pitch; goals: ObjDef[];
  /** người đẩy sau cùng, để tính công */ by: Player | null;
  hot: Hot | null; /** giờ quả mới lăn ra, 0 = đang ở trên sân */ back: number;
  /** nằm yên từ lúc nào */ still: number; /** con nào được phép bị đè lại từ giờ nào */ again: Map<number, number>;
  /** lần cuối có ai đánh: con đang gồng nhìn vào đây để biết cầu đã bị cướp */ touched: number;
}
/** Câu đố đổi cách quả cầu nhận đòn và lọt hố. */
export interface BallHost { strike(b: Play, by: Player | null, yaw: number): boolean; scored(b: Play, g: ObjDef): boolean; rested(b: Play): void }

export class Balls implements Part {
  readonly plays: Play[] = [];
  host: BallHost | null = null;
  /** trùm dùng quả cầu (server/fox.ts): chỉnh hướng một cú đánh của người, cầu lăn đủ nhanh trúng nó */ aim?: (b: Play, yaw: number) => number; rammed?: (b: Play, f: Foe) => void;
  /** đếm cho máy đo: cú đánh của người, vào hố hội, vào hố cáo, lần đè trúng, người trúng cầu đỏ, cú đánh của Đô Vật, số cú bị cướp */
  readonly tally = { hits: 0, fair: 0, fox: 0, crushed: 0, hurt: 0, kicks: 0, robbed: 0 };
  /** quái từng bị cầu làm chết hay choáng */ readonly byBall = new Set<Foe>();
  private taught = false;
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) {
    this.s = s; this.foes = foes;
    for (const room of s.floor.ball!.rooms) {
      const def = s.floor.objs.find((o) => o.kind === 'ball' && o.room === room)!, r = s.floor.rooms.find((q) => q.id === room)!;
      this.plays.push({ room: r, o: s.obj(def.id), home: { x: def.x, z: def.z }, pitch: pitchOf(s.floor, room), goals: goalsOf(s.floor, room), x: def.x, z: def.z, vx: 0, vz: 0, by: null, hot: null, back: 0, still: 0, again: new Map(), touched: -9 });
    }
  }
  of(room: number): Play | undefined { return this.plays.find((b) => b.room.id === room); }
  /** Quả cầu đang chơi: của phòng đang đánh, ngoài trận thì của phòng có người đứng. Các quả khác nằm yên. */
  live(): Play | undefined {
    const s = this.s, r = s.active;
    if (r) return this.of(r.id);
    const up = s.party();
    return this.plays.find((b) => up.some((p) => inside(b.room, p.m, -0.5)));
  }

  /** Cổng Hội: ba lính đứng thành hàng giữa quả cầu và hố, một cú là đổ cả hàng. */
  private teach(): void {
    this.taught = true;
    if (!this.s.floor.ball!.row.length) return;
    const s = this.s, at = s.floor.spawn[0];
    for (const p of s.floor.ball!.row) {
      const f = this.foes.spawn('minion', p.x, p.z, this.plays[0].room.id, true);
      f.ai.hold = true; f.yaw = yawTo(p.x, p.z, at.x, at.z);
      f.hp = f.mhp = Math.round(BALL.hit.dmg * SCALE.hp[s.size - 1] * 0.6);
    }
  }

  struck(o: ObjDef, by: Player | null, _elem?: Elem, blow?: Blow): void {
    if (o.kind !== 'ball' || o.st !== 0) return;
    const b = this.plays.find((q) => q.o === o), from = blow?.from ?? by?.m;
    if (!b || b !== this.live()) return;
    this.push(b, by, blow?.yaw ?? (from ? yawTo(from.x, from.z, b.x, b.z) : 0), BALL.push * (blow?.heavy ? BALL.heavy : 1));
  }
  private push(b: Play, by: Player | null, yaw: number, v: number): void {
    const s = this.s;
    b.touched = s.now;
    if (this.host?.strike(b, by, yaw)) return;
    this.cool(b);
    struckBy(b, this.aim?.(b, yaw) ?? yaw, v);
    b.by = by; b.again.clear(); this.tally.hits++;
    this.tell(b, by?.id ?? 0);
  }
  /** báo cú đẩy: client vẽ bụi, kêu tiếng gỗ ngay, không đợi suy từ vận tốc */
  tell(b: Play, id: number, hot?: true): void { this.s.ev({ k: 'ball', obj: b.o.id, id, x: b.x, z: b.z, vx: b.vx, vz: b.vz, hot }); }
  private cool(b: Play): void { b.hot = null; }

  /** Đô Vật đánh: quả cầu đỏ lăn thẳng theo `yaw` tới hết vùng đã báo. */
  kick(b: Play, foe: Foe, yaw: number): void {
    const { len } = hotLane(b.pitch, b.goals, b, yaw);
    b.vx = Math.sin(yaw) * BALL.hot.speed; b.vz = Math.cos(yaw) * BALL.hot.speed;
    b.hot = { foe, left: len, x: b.x, z: b.z, yaw, len, hit: new Set() };
    b.by = null; b.again.clear(); b.again.set(foe.id, this.s.now + 2); b.touched = this.s.now; this.tally.kicks++;
    this.tell(b, -foe.id, true);
  }

  tick(): void {
    const s = this.s;
    if (!this.taught) this.teach();
    this.calm();
    const b = this.live();
    s.ball = null;
    if (!b) return;
    if (b.back) { if (s.now >= b.back) this.serve(b); return; }
    // câu đố: cầu đang nằm dưới hố chờ về chỗ đặt, không được tính là vào hố thêm lần nữa
    if (b.o.st !== 0) return;
    const was = speedOf(b);
    if (was < BALL.nudge + 0.5) this.nudge(b);
    const px = b.x, pz = b.z, turned = roll(b.pitch, b), v = speedOf(b);
    b.o.x = b.x; b.o.z = b.z;
    if (b.hot) {
      this.burn(b, px, pz);
      b.hot.left -= Math.hypot(b.x - px, b.z - pz);
      if (turned || b.hot.left <= 1e-6 || v <= BALL.hit.from) { this.cool(b); this.tell(b, 0); }
    }
    if (v > BALL.hit.from) this.crush(b);
    if (b.back) return;
    const g = b.goals.find((q) => falls(b, q));
    if (g && !this.host?.scored(b, g)) return this.score(b, g);
    if (b.o.st !== 0) return;
    if (v > 0) { b.still = 0; s.ball = { x: b.x, z: b.z, vx: b.vx, vz: b.vz, obj: b.o.id }; return; }
    // vừa dừng: gửi chỗ nằm một lần, từ đó tin `s` không mang quả cầu nữa
    if (!b.still) { b.still = s.now; s.setObj(b.o, 0); this.host?.rested(b); }
    else if (!this.host && s.now - b.still > BALL.home.idle && this.cornered(b)) this.homeward(b);
  }

  /** Người đi chạm thì quả cầu lăn theo bước chân, chậm hơn mức đè được quái. */
  private nudge(b: Play): void {
    for (const p of this.s.alive()) {
      const dx = b.x - p.m.x, dz = b.z - p.m.z, d = Math.hypot(dx, dz) || 1, near = BALL.r + MOVE.radius - d;
      if (near <= 0 || this.host) continue;
      const nx = dx / d, nz = dz / d, walk = p.m.vx * nx + p.m.vz * nz;
      if (walk < 0.5) continue;
      const v = Math.min(BALL.hit.from - 0.5, Math.max(BALL.nudge, walk)), along = b.vx * nx + b.vz * nz;
      if (along < v) { b.vx += nx * (v - along); b.vz += nz * (v - along); b.by = p; }
    }
  }
  /** sức đè: tính theo máu quái của cỡ nhóm và của chương, nên ở mức Vừa lính thường trúng là chết dù nhóm mấy người */
  private get weight(): number { const s = this.s; return BALL.hit.dmg * SCALE.hp[s.size - 1] * hardOf('hp', s.chapter, s.level, s.size); }
  private crush(b: Play): void {
    const s = this.s, H = BALL.hit;
    for (const f of [...s.foes.values()]) {
      if (f.dead || f.held || f.spawn > s.now || f.room !== b.room.id || (f.leap?.up && s.now < f.leap.t1) || Math.hypot(f.x - b.x, f.z - b.z) > BALL.r + f.r || s.now < (b.again.get(f.id) ?? 0)) continue;
      const v = speedOf(b), dx = b.vx / v, dz = b.vz / v, side = (f.x - b.x) * -dz + (f.z - b.z) * dx < 0 ? -1 : 1;
      b.again.set(f.id, s.now + H.again);
      // văng chéo ra khỏi đường lăn, không dồn mãi trước mũi cầu
      const px = dx - dz * side * 0.7, pz = dz + dx * side * 0.7, l = Math.hypot(px, pz);
      const lost = s.hurtFoe(f, { by: b.by, dmg: this.weight, heavy: true, chained: true, push: { x: px / l, z: pz / l, v: H.push } });
      if (lost > 0) { this.tally.crushed++; if (f.dead) this.byBall.add(f); }
      if (ENEMIES[f.kind].mass >= H.mass) { b.vx *= H.big; b.vz *= H.big; this.cool(b); }
      this.tell(b, 0, b.hot ? true : undefined);
      if (ENEMIES[f.kind].boss && !f.dead) this.rammed?.(b, f);
      if (b.back || speedOf(b) < H.from) break;
    }
  }
  /** Cầu đỏ: người nằm trên đoạn vừa lăn qua thì dính một lần. */
  private burn(b: Play, px: number, pz: number): void {
    const s = this.s, h = b.hot!, dx = b.x - px, dz = b.z - pz, l2 = dx * dx + dz * dz || 1;
    for (const p of s.alive()) {
      if (h.hit.has(p.id)) continue;
      const t = Math.min(1, Math.max(0, ((p.m.x - px) * dx + (p.m.z - pz) * dz) / l2));
      if (Math.hypot(p.m.x - px - dx * t, p.m.z - pz - dz * t) > BALL.r + MOVE.radius) continue;
      h.hit.add(p.id);
      // đứng lùi sau một đoạn để hướng hất là hướng lăn, không phải từ tâm cầu
      if (s.hurtPlayer(p, ENEMIES.wrestler.dmg, { from: { x: p.m.x - Math.sin(h.yaw), z: p.m.z - Math.cos(h.yaw) }, foe: h.foe, push: BALL.hot.push }) > 0) this.tally.hurt++;
    }
  }

  private score(b: Play, g: ObjDef): void {
    const s = this.s, G = BALL.goal;
    b.x = b.o.x = g.x; b.z = b.o.z = g.z;
    this.stow(b, s.now + G.back);
    s.ev({ k: 'goal', obj: b.o.id, hole: g.id, v: g.v as 0 | 1 });
    const live = [...s.foes.values()].filter((f) => !f.dead && f.room === b.room.id && f.spawn <= s.now && !ENEMIES[f.kind].boss);
    if (g.v === 1) {
      this.tally.fox++;
      for (const f of live) f.hp = Math.min(f.mhp, f.hp + f.mhp * G.heal);
      return;
    }
    this.tally.fair++;
    if (b.by) b.by.stats.combos++;
    for (const f of live) {
      s.cancel(f);
      if (f.kind === 'masker') unmask(s, f);
      f.stun = Math.max(f.stun, s.now + G.stun); f.frail = G.mul; f.ai.drum = s.now + G.stun;
      this.byBall.add(f);
    }
    const B = s.floor.ball!;
    if (b.room.id !== B.rooms[0] || s.obj(B.gate).st === 0 || s.done.has(s.floor.rooms[B.rooms[1]].id)) return;
    // Cổng Hội: cổng mở, hàng lính tan
    s.setObj(s.obj(B.gate), 0);
    for (const f of live) s.hurtFoe(f, { by: b.by, dmg: 9999, chained: true });
  }
  /** Cất quả cầu khỏi sân tới giờ `back`. */
  stow(b: Play, back: number): void { this.cool(b); b.vx = b.vz = 0; b.back = back; this.s.setObj(b.o, 1); this.s.ball = null; }
  /** Quả mới lăn ra từ giữa sân. */
  serve(b: Play): void {
    Object.assign(b, { x: b.home.x, z: b.home.z, vx: 0, vz: 0, back: 0, still: this.s.now, by: null, hot: null, touched: this.s.now });
    b.o.x = b.x; b.o.z = b.z; b.again.clear();
    this.s.setObj(b.o, 0);
    this.tell(b, 0);
  }
  private cornered(b: Play): boolean {
    const e = BALL.home.edge, p = b.pitch;
    return b.x < p.x0 + e || b.x > p.x1 - e || b.z < p.z0 + e || b.z > p.z1 - e || [[e, 0], [-e, 0], [0, e], [0, -e]].some(([x, z]) => !fits(p, b.x + x, b.z + z));
  }
  /** Tự lăn về phía giữa sân; có cọc chắn thì chọn hướng lệch gần nhất mà lăn được xa. */
  private homeward(b: Play): void {
    const c = { x: (b.pitch.x0 + b.pitch.x1) / 2, z: (b.pitch.z0 + b.pitch.z1) / 2 }, yaw = yawTo(b.x, b.z, c.x, c.z);
    const turn = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2].find((t) => hotLane(b.pitch, [], b, yaw + t).len > 3) ?? 0;
    b.vx = Math.sin(yaw + turn) * BALL.home.speed; b.vz = Math.cos(yaw + turn) * BALL.home.speed; b.still = 0; b.by = null;
  }

  /** hết choáng vì trống thì hết ăn đòn thêm */
  private calm(): void { for (const f of this.s.foes.values()) if (f.ai.drum && this.s.now >= f.ai.drum) { f.ai.drum = 0; f.frail = undefined; } }

  wiped(): void { for (const b of this.plays) if (b !== this.plays[0] || b.back) this.serve(b); this.s.ball = null; }
  /** một phòng vừa xong: quả cầu đỏ đang lăn hết làm đau người */
  cleared(r: FloorRoom): void { const b = this.of(r.id); if (b?.hot) { this.cool(b); this.tell(b, 0); } }
  resync(p: Player): void {
    const b = this.live();
    if (b?.hot) this.s.evTo(p, { k: 'ball', obj: b.o.id, id: -b.hot.foe.id, x: b.x, z: b.z, vx: b.vx, vz: b.vz, hot: true });
  }
}
