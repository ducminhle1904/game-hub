// Kiệu hoa của Đèo Rước Dâu: có người đứng cạnh thì đi, quái bám thì dừng, bỏ mặc thì bị kéo lùi. Kẻ Cướp Dâu quăng dây ở cuối tệp.
// Kiệu chỉ là một số mét trên tuyến có sẵn (shared/kieu.ts), không chắn chân ai và không có máu.
import { CHAPTER_DMG, ENEMIES, FOX, KIEU, MAX_FOES, MOVE, SCALE } from '../shared/config.ts';
import { boulderLane, legOf, markOf, paceOf, rolled, routeOf, spotAt } from '../shared/kieu.ts';
import type { Track } from '../shared/kieu.ts';
import { inShape, yawTo } from '../shared/shapes.ts';
import { ACT, EF } from '../shared/types.ts';
import type { EnemyKind, FloorRoom, GameEvent, KieuLeg, ObjDef, V2 } from '../shared/types.ts';
import type { Encounters } from './encounters.ts';
import { helpless } from './foes.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Foe, Part, Sim } from './sim.ts';

type What = Exclude<Extract<GameEvent, { k: 'kieu' }>['what'], 'rock'>;
/** nới vòng bám một chút lúc rời ra, kẻo quái đứng đúng mép thì kiệu giật cục */ const LOOSEN = 0.4;
/** không còn quái nào suốt chừng này giây trong lúc rước thì đợt kế tới sớm: cộng giây hiện hình là vẫn dưới KIEU.idle */ const QUIET = 1.2, /** nhưng không sớm hơn mét đã hẹn quá chừng này m, kẻo hết quái mà đường còn dài */ EARLY = 5;

/** người đầu tiên còn cách cuối lối ra chừng này m thì kiệu rời Quán Nghỉ đi theo */ const FOLLOW = 14;
/** cọc chỉ đường nghỉ chừng này giây giữa hai lần đổi, để một tràng đòn không làm nó quay lung tung */ const SIGN_CD = 0.6;
/** lính dạy luật ở Chân Đèo yếu bằng chừng này phần lính thường */ const DUMMY = 0.5;

/** Tảng đá đang lăn: bắt đầu từ (x,z) theo `yaw`, dài `len` m, từ giờ `t`. hit = ai đã trúng rồi */
export interface Rock { foe: Foe; x: number; z: number; yaw: number; len: number; t: number; dmg: number; hit: Set<Foe | Player> }

/** loài biết bám kiệu */ const GREEDY: ReadonlySet<EnemyKind> = new Set(['minion', 'guard', 'brute']);

export class Kieu implements Part {
  readonly o: ObjDef;
  leg = 0; dist = 0; v = 0;
  /** mốc đã qua, không lùi quá đây */ mark = 0;
  private def: KieuLeg; private track: Track;
  private mood: What | '' = '';
  /** Cửa Hang: cửa đá đã mở mấy phần, 0..1 */ open = 0;
  readonly rocks: Rock[] = [];
  private signAt = 0; private taught = false;
  /** giờ cuối cùng còn thấy quái */ private seen = 0;
  private healAt = 0; private roarAt = 0;
  /** đếm cho máy đo: giây trong trận, giây bị bám, giây không ai giữ, mét lùi, số lần quăng dây trúng, số tiếng gầm, số quái và người bị đá đè, phần máu quầng kiệu đã hồi (cộng mọi người, 1 = đầy một người) */
  readonly tally = { time: 0, held: 0, alone: 0, back: 0, ropes: 0, roars: 0, crushed: 0, hurt: 0, healed: 0 };
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes, encounters: Encounters) {
    this.s = s; this.foes = foes;
    this.o = s.obj(s.floor.kieu!.kieu);
    this.def = legOf(s.floor, 0); this.track = routeOf(s.floor, 0, 0);
    encounters.hold = (r) => this.onRoad(r.id) && this.def.room !== r.id;
    for (const id of s.floor.kieu!.rooms) if (s.room(id).waves) encounters.pace.set(id, { due: (n) => this.due(n), put: (kind, r) => this.put(kind, r), done: () => false });
    foes.brains.set('snatcher', (f, p, dt) => this.snatcher(f, p, dt));
    foes.brains.set('roller', (f, p, dt) => this.roller(f, p, dt));
    foes.drawn = (f, p) => this.drawn(f, p);
    this.show();
  }
  /** Quái cận chiến ham kiệu: không ai chặn thì tới bám, có người áp sát hay vừa đánh nó thì quay ra đánh người. */
  private drawn(f: Foe, p: Player | null): V2 | null {
    const s = this.s, L = KIEU.lust;
    if (this.def.room !== f.room || s.active?.id !== f.room || this.arrived || !GREEDY.has(f.kind) || s.now < (f.ai.mad ?? 0) || f.tauntUntil > s.now) return null;
    return p && Math.hypot(p.m.x - f.x, p.m.z - f.z) < L.guard + f.r ? null : this.o;
  }
  private onRoad(room: number): boolean { return this.s.floor.kieu!.legs.some((l) => l.room === room); }
  get arrived(): boolean { return this.dist >= this.track.len - 1e-6; }
  get len(): number { return this.track.len; }
  /** quái đang bám: trong vòng, còn tỉnh, hoặc đang giữ dây */
  clinging(): Foe[] { return [...this.s.foes.values()].filter((f) => f.ai.cling || f.ai.rope); }
  guards(): Player[] { return this.s.alive().filter((p) => Math.hypot(p.m.x - this.o.x, p.m.z - this.o.z) <= KIEU.near); }

  /** số người góp tốc độ: phải có ít nhất một người trong quầng, rồi ai trong ánh đèn cũng tính, nên người đi chặn quái không bị coi như bỏ việc */
  crew(): number { return this.guards().length ? this.inLight().length : 0; }
  private inLight(): Player[] { return this.s.alive().filter((p) => Math.hypot(p.m.x - this.o.x, p.m.z - this.o.z) <= KIEU.ward.r); }

  /** nhảy tới chặng này, mét 0 */
  enter(leg: number): void {
    this.leg = leg; this.dist = this.mark = this.v = this.open = 0; this.mood = ''; this.seen = this.s.now;
    this.def = legOf(this.s.floor, leg);
    this.turn(0);
  }
  /** đổi sang tuyến khác của chặng; hai tuyến chung đoạn đã đi nên chỗ đứng không nhảy */
  turn(route: number): void {
    this.track = routeOf(this.s.floor, this.leg, route);
    this.place();
    this.s.setObj(this.o, this.leg, route);
  }
  private place(): void { const a = spotAt(this.track, this.dist); this.o.x = a.x; this.o.z = a.z; }
  private show(): void { this.s.kieu = { x: this.o.x, z: this.o.z, v: this.v, dist: this.dist }; }
  get route(): number { return this.o.v; }
  /** câu đố lái kiệu thì tự báo trạng thái, mỗi lần đổi một tin */
  say(what: What): void { if (what !== this.mood) { this.mood = what; this.tell(what); } }
  private tell(what: What, n = 0): void { this.s.ev({ k: 'kieu', what, obj: this.o.id, n }); }

  tick(dt: number): void {
    const s = this.s, K = s.floor.kieu!, r = this.def.room;
    this.roll();
    if (r === K.rooms[0]) { if (!this.taught) this.teach(); this.rule(dt); }
    // câu đố tự lái kiệu (puzzle-turntable.ts)
    else if (s.active?.id === r) { if (!s.active.puzzle) this.rule(dt); }
    else if (r < 0) {
      this.move(KIEU.glide, dt);
      if (this.arrived) this.next();
    } else if (s.done.has(r)) this.next();
    // phòng không có luật kiệu (Quán Nghỉ): đỗ đó, nhóm đi tiếp thì theo
    else if (!K.rooms.includes(r)) {
      const end = this.track.points[this.track.points.length - 1];
      if (this.v || this.dist || s.alive().some((p) => Math.hypot(p.m.x - end.x, p.m.z - end.z) < FOLLOW)) this.move(KIEU.glide, dt);
      if (this.arrived) this.next();
    }
    this.show();
  }
  private next(): void { if (this.leg < this.s.floor.kieu!.legs.length - 1) this.enter(this.leg + 1); }

  /** Chân Đèo: một lính đứng cạnh đường. Kiệu tới gần nó thì dừng, hạ nó thì kiệu đi tiếp. */
  private teach(): void {
    this.taught = true;
    const s = this.s, at = s.floor.kieu!.start.dummy, f = this.foes.spawn('minion', at.x, at.z, this.def.room, true);
    f.ai.hold = true; f.yaw = yawTo(at.x, at.z, this.o.x, this.o.z); f.hp = f.mhp = Math.round(f.mhp * DUMMY);
  }
  /** còn bị cửa đá chặn ở mét này; Infinity = không có gì chặn */
  private get stop(): number { const g = this.s.floor.kieu!.gate; return this.leg === g.leg && this.open < 1 ? g.at : Infinity; }
  /** Đứng trước cửa đá: có người giữ mà không con nào bám thì cửa mở dần, đông người mở nhanh hơn. */
  private lift(want: number, dt: number): void {
    const s = this.s, g = s.floor.kieu!.gate;
    if (this.dist < this.stop - 1e-6 || this.stop === Infinity || want <= 0) return;
    this.open = Math.min(1, this.open + ((want / KIEU.speed) * dt) / KIEU.gate.sec);
    const o = s.obj(g.stairs), v = Math.floor(this.open * 100 + 1e-6);
    if (v !== o.v) s.setObj(o, o.st, v);
  }
  /** Ngã rẽ: qua mốc thì chốt tuyến; đi đường vòng tới chỗ rương thì rương hiện ra. */
  private branch(): void {
    const s = this.s, F = s.floor.kieu!.fork;
    if (this.leg !== F.leg) return;
    const sign = s.obj(F.turn), chest = s.obj(F.chest);
    if (sign.st === 0 && this.dist >= F.at) { s.setObj(sign, 1); this.tell('turn', this.o.v); }
    if (this.o.v === 1 && chest.st === 2 && this.dist >= F.chestAt) s.setObj(chest, 0);
  }
  private choose(o: ObjDef): boolean {
    const s = this.s, F = s.floor.kieu!.fork;
    if (o.id !== F.turn || o.st !== 0 || this.leg !== F.leg || s.active?.id !== o.room) return false;
    if (s.now < this.signAt) return true;
    this.signAt = s.now + SIGN_CD;
    s.setObj(o, 0, 1 - o.v);
    this.turn(o.v);
    return true;
  }
  use(_p: Player, o: ObjDef): boolean { return o.kind === 'turn' && this.choose(o); }
  struck(o: ObjDef): void { if (o.kind === 'turn') this.choose(o); }

  private rule(dt: number): void {
    const s = this.s, room = this.def.room, t = this.tally;
    let cling = 0, ropes = 0, foes = 0;
    for (const f of s.foes.values()) {
      if (f.dead || f.room !== room) { f.ai.cling = false; continue; }
      foes++;
      const near = Math.hypot(f.x - this.o.x, f.z - this.o.z) <= KIEU.foe + (f.ai.cling ? LOOSEN : 0);
      // choáng, đóng băng, hoá lợn, bị nhấc lên thì không giữ được kiệu nữa
      f.ai.cling = near && f.spawn <= s.now && !f.held && !helpless(f, s.now) && !((f.pig ?? 0) > s.now);
      if (f.ai.cling) cling++;
      if (f.ai.rope) ropes++;
    }
    if (foes) this.seen = s.now;
    // kiệu đã đi quá chỗ nó gác thì nó bỏ chỗ mà đuổi theo
    for (const f of s.foes.values()) if (f.pace === 0 && this.dist > f.ai.post + KIEU.post + 4) f.pace = 1;
    const guards = this.guards(), held = [...s.foes.values()].filter((f) => f.ai.cling || f.ai.rope);
    if (s.fate === 'saved' && held.length >= FOX.debt.roar.from && s.now >= this.roarAt) { this.roar(held); cling = ropes = 0; }
    // cửa đá mở hết thì kiệu tự lọt vào trong: nó đi qua vách, không ai theo kịp mà giữ
    const inn = this.open >= 1;
    if (inn) cling = ropes = 0;
    const want = inn ? KIEU.speed * KIEU.turn.pace : paceOf(this.crew(), cling, ropes);
    const from = this.dist;
    this.move(want, dt);
    this.lift(want, dt); this.branch();
    if (!foes && want <= 0) this.seen = s.now;
    t.time += dt;
    if (cling || ropes) t.held += dt; else if (!guards.length) t.alone += dt;
    t.back += Math.max(0, from - this.dist);
    const what: What = this.v < 0 && this.dist > this.mark ? 'back' : cling || ropes ? 'stop' : guards.length ? 'go' : 'wait';
    if (what !== this.mood) { this.mood = what; this.tell(what, held.length); }
    const m = markOf(this.def, this.dist);
    if (m > this.mark) { this.mark = m; this.tell('mark', this.def.marks.indexOf(m)); }
    if (what === 'go' && s.now >= this.healAt) { this.healAt = s.now + 1; for (const p of this.inLight()) if (p.hp < p.mhp) t.healed += s.heal(p, p.mhp * KIEU.heal) / p.mhp; }
    if (this.arrived) this.finish(s.room(room));
  }
  /** Tới nơi là xong phòng: quái còn lại tan theo vầng sáng của kiệu, đợt chưa kịp ra thì thôi. */
  private finish(r: FloorRoom): void {
    const s = this.s;
    this.tell('end');
    for (const f of [...s.foes.values()]) if (f.room === r.id && !f.dead) s.hurtFoe(f, { by: null, dmg: 99999, chained: true });
    // Chân Đèo không phải phòng đánh: tới nơi thì cổng mở
    if (r.id === s.floor.kieu!.rooms[0]) { s.setObj(s.obj(s.floor.kieu!.start.gate), 0); this.next(); }
    else s.clear(r, 'clear');
  }
  move(want: number, dt: number): void {
    this.v += Math.max(-KIEU.accel * dt, Math.min(KIEU.accel * dt, want - this.v));
    // đang đi mà bị bám thì khựng ngay, không trôi thêm
    if (want <= 0 && this.v > 0) this.v = 0;
    const d = Math.min(this.track.len, this.stop, Math.max(this.mark, this.dist + this.v * dt));
    if (d === this.dist) { this.v = 0; return; }
    this.dist = d;
    this.place();
  }
  /** Đã cứu cọp: nó gầm trong rèm, quái đang bám choáng cả, dây đứt. */
  private roar(held: readonly Foe[]): void {
    const s = this.s, R = FOX.debt.roar;
    this.roarAt = s.now + R.cd; this.tally.roars++;
    for (const f of held) { s.cancel(f); this.slip(f); f.ai.cling = false; f.stun = Math.max(f.stun, s.now + R.stun); }
    this.tell('roar', held.length);
  }

  // ── Đợt quái theo mét đường ──
  private due(n: number): boolean {
    // kiệu còn ở lối nối thì chưa tới lịch của phòng nào
    if (!this.def.waves) return false;
    // đứng trước cửa đá thì giây giữ kiệu tính tiếp như mét đường
    const at = this.def.waves[this.o.v]?.[n] ?? 0, gone = this.dist + this.open * KIEU.gate.sec;
    if (gone < at && (gone < at - EARLY || this.s.now - this.seen < KIEU.idle - QUIET)) return false;
    this.seen = this.s.now;
    return true;
  }
  /** Hiện ra dọc tuyến, phía trước nhiều hơn phía sau, lệch sang hai bên đường. */
  private put(kind: EnemyKind, r: FloorRoom): void {
    const s = this.s, F = s.floor.kieu!.fork, [lo, hi] = this.leg === F.leg && this.o.v === 0 && s.obj(F.turn).st === 1 ? KIEU.ambush : KIEU.spawn, up = s.alive(), post = kind === 'shooter' || kind === 'caster' || kind === 'roller';
    let best: V2 = { x: this.o.x, z: this.o.z }, top = -Infinity;
    for (let i = 0; i < 10; i++) {
      const far = (post ? KIEU.post : lo) + s.rand() * (hi - lo), ahead = post || s.rand() < 0.7 ? 1 : -1, a = spotAt(this.track, this.dist + ahead * far), side = (s.rand() * 2 - 1) * (kind === 'roller' ? 1.5 : 5);
      const x = Math.min(r.x1 - 1, Math.max(r.x0 + 1, a.x + Math.cos(a.yaw) * side)), z = Math.min(r.z1 - 1, Math.max(r.z0 + 1, a.z - Math.sin(a.yaw) * side));
      if (!s.world.free(x, z, 0.9)) continue;
      const near = Math.min(Math.hypot(x - this.o.x, z - this.o.z), ...up.map((p) => Math.hypot(p.m.x - x, p.m.z - z))), score = Math.min(near, post ? KIEU.post - 2 : 7);
      if (score > top) { top = score; best = { x, z }; }
    }
    if (s.foes.size >= MAX_FOES) return;
    const f = this.foes.spawn(kind, best.x, best.z, r.id);
    if (post) { f.pace = 0; f.ai.post = this.dist; }
  }

  // ── Kẻ Cướp Dâu ──
  /** buông dây */
  private slip(f: Foe): void {
    if (!f.ai.rope) return;
    f.ai.rope = false; f.ai.efx = 0; f.ai.tug = 0; f.ai.throwAt = this.s.now + KIEU.rope.cd * (f.ai.haste ?? 1);
  }
  onHit(e: Extract<GameEvent, { k: 'hit' }>): void {
    const s = this.s, f = s.foes.get(e.id);
    if (f && e.by) f.ai.mad = s.now + KIEU.lust.mad;
    if (!f || f.dead || f.kind !== 'snatcher' || !e.dmg) return;
    if (!f.ai.rope && f.ai.aim === undefined) return;
    f.ai.tug = (f.ai.tug ?? 0) + 1;
    if (!e.heavy && f.ai.tug < KIEU.rope.hits) return;
    s.cancel(f); f.ai.aim = undefined; f.ai.rope = true; this.slip(f);
    f.ai.state = 'idle'; f.stun = Math.max(f.stun, s.now + KIEU.rope.dazed);
  }
  private snatcher(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, ai = f.ai, R = KIEU.rope, foes = this.foes, def = ENEMIES.snatcher, k = this.o, here = this.def.room === f.room && !this.arrived, d = Math.hypot(k.x - f.x, k.z - f.z);
    if (ai.rope) {
      if (!here || d > R.range + 2) { this.slip(f); return; }
      // căng người giật lùi, giữ dây luôn thẳng
      f.act = ACT.CAST; foes.turn(f, k.x, k.z, 8, dt);
      if (d < R.range - 0.8) { foes.retreat(f, k, dt); f.act = ACT.CAST; }
      return;
    }
    if (foes.busy(f)) return;
    ai.aim = undefined; f.act = ACT.IDLE;
    if (here && s.now >= (ai.throwAt ?? 0)) {
      if (d > R.range - 0.3 || !s.world.los(f, k)) { const v = foes.path(f, k); foes.step(f, v.x, v.z, 1.1, dt); foes.turn(f, k.x, k.z, 9, dt); return; }
      f.yaw = yawTo(f.x, f.z, k.x, k.z); ai.aim = 1; ai.tug = 0;
      foes.attack(f, 1, { kind: 'ally', shape: { k: 'circle', r: 0.7 }, x: k.x, z: k.z, delay: def.windup, dmg: 0, then: () => {
        ai.aim = undefined;
        if (Math.hypot(k.x - f.x, k.z - f.z) > R.range + 1.5) return;
        ai.rope = true; ai.efx = EF.OPEN; ai.tug = 0; this.tally.ropes++;
      } }, 0.1);
      return;
    }
    // tuột dây thì quay ra đánh người
    if (!p) return;
    const far = Math.hypot(p.m.x - f.x, p.m.z - f.z);
    foes.turn(f, p.m.x, p.m.z, 9, dt);
    if (far > def.reach - 0.4) foes.go(f, p, 1, dt);
    if (s.now >= ai.next && far <= def.reach) { f.yaw = yawTo(f.x, f.z, p.m.x, p.m.z); foes.attack(f, 0, { shape: { k: 'cone', r: def.reach, a: 1.5 }, x: f.x, z: f.z, yaw: f.yaw, delay: def.windup, dmg: def.dmg }, 0.5); }
  }

  // ── Kẻ Lăn Đá ──
  /** Đứng trên dốc canh đường, ai lọt vào tầm thì đẩy đá; áp sát thì nó lùi. */
  private roller(f: Foe, p: Player | null, dt: number): void {
    const s = this.s, B = KIEU.boulder, def = ENEMIES.roller, foes = this.foes;
    if (foes.busy(f)) return;
    f.act = ACT.IDLE;
    if (!p) return;
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z), see = s.world.los(f, p.m);
    foes.turn(f, p.m.x, p.m.z, 6, dt);
    if (!see || d > B.len - 2) { foes.go(f, p, 1, dt); return; }
    if (d < 4) foes.retreat(f, p.m, dt);
    if (s.now < f.ai.next) return;
    const yaw = yawTo(f.x, f.z, p.m.x, p.m.z), len = s.world.ray(f.x, f.z, Math.sin(yaw), Math.cos(yaw), B.len), x = f.x, z = f.z;
    f.yaw = yaw;
    foes.attack(f, 0, { shape: boulderLane(len), x, z, yaw, delay: def.windup, dmg: 0, then: () => this.push({ foe: f, x, z, yaw, len, t: s.now, dmg: def.dmg * (CHAPTER_DMG[s.chapter]?.roller ?? 1), hit: new Set([f]) }) }, 0.6);
  }
  private push(k: Rock): void {
    this.rocks.push(k);
    this.s.ev({ k: 'kieu', what: 'rock', obj: k.foe.id, x: k.x, z: k.z, yaw: k.yaw, len: k.len, t: k.t });
  }
  /** Đá lăn: đè cả quái lẫn người, chỉ trong vùng đã báo và chỉ ở khúc nó đang lăn qua. */
  private roll(): void {
    const s = this.s, B = KIEU.boulder;
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const k = this.rocks[i], at = rolled(k.t, s.now), dx = Math.sin(k.yaw), dz = Math.cos(k.yaw), lane = boulderLane(k.len);
      if (at >= k.len) { this.rocks.splice(i, 1); continue; }
      const under = (x: number, z: number, pad: number) => inShape(lane, k.x, k.z, k.yaw, x, z, pad) && Math.abs((x - k.x) * dx + (z - k.z) * dz - at) <= B.r + pad;
      for (const f of s.foes.values()) {
        if (f.dead || f.held || f.spawn > s.now || k.hit.has(f) || !under(f.x, f.z, f.r)) continue;
        k.hit.add(f); this.tally.crushed++;
        s.hurtFoe(f, { by: null, dmg: B.foe * SCALE.hp[s.size - 1], heavy: true, push: { x: dx, z: dz, v: B.push } });
      }
      for (const p of s.alive()) {
        if (k.hit.has(p) || !under(p.m.x, p.m.z, MOVE.radius)) continue;
        k.hit.add(p);
        if (s.hurtPlayer(p, k.dmg, { from: { x: p.m.x - dx, z: p.m.z - dz }, foe: k.foe, push: B.shove }) > 0) this.tally.hurt++;
      }
    }
  }

  /** cả nhóm gục: về đầu phòng, cọc chỉ đường và cửa đá trở lại như cũ */
  reset(r: FloorRoom): void {
    const s = this.s, K = s.floor.kieu!;
    this.rocks.length = 0;
    if (this.def.room !== r.id) return;
    if (this.leg === K.fork.leg) { s.setObj(s.obj(K.fork.turn), 0, 0); const c = s.obj(K.fork.chest); if (c.st === 0) s.setObj(c, 2); }
    if (this.leg === K.gate.leg) s.setObj(s.obj(K.gate.stairs), 0, 0);
    this.enter(this.leg); this.show();
  }
  resync(p: Player): void { if (this.mood) this.s.evTo(p, { k: 'kieu', what: this.mood, obj: this.o.id, n: this.clinging().length }); }
}
