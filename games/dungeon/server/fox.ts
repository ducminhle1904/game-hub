// Hồ Tinh (trùm cuối Núi Cáo): ba đoạn, mỗi đoạn một việc và mất ba đuôi. Chưa hở thì ăn nửa sát thương; làm đúng việc của đoạn thì nó hở.
// Luật quả cầu, kiệu, khói là của ball.ts, kieu.ts, smoke.ts: file này chỉ nghe chúng báo. Con cọp ở fox-tiger.ts. Số ở FOX, chỗ đứng ở shared/fox.ts.
import { BALL, ENEMIES, FOX, LEVEL, hardOf } from '../shared/config.ts';
import { hotLane, speedOf } from '../shared/ball.ts';
import { frontYaw, hallOf, spot } from '../shared/fox.ts';
import type { Hall } from '../shared/fox.ts';
import { leapAt } from '../shared/leap.ts';
import { angDiff, yawTo } from '../shared/shapes.ts';
import { ACT, EF } from '../shared/types.ts';
import type { FloorRoom, FoxAct, GameEvent, ObjDef, V2 } from '../shared/types.ts';
import type { Balls, Play } from './ball.ts';
import { footing, helpless } from './foes.ts';
import type { Foes } from './foes.ts';
import { Bride } from './fox-bride.ts';
import { Debt } from './fox-tiger.ts';
import type { Player } from './player.ts';
import { pounceAt, springTo } from './pounce.ts';
import type { Smoke } from './smoke.ts';
import type { BossPart, Foe, Sim } from './sim.ts';

const INTRO = 2;
/** nhờ gì mà hở */
export const BY = { ball: 1, kieu: 2, smoke: 3, tiger: 4, fang: 5 } as const;
type Ev = Extract<GameEvent, { k: 'fox' }>;
type Live = 'ball' | 'heart' | 'hide';
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export class Fox implements BossPart {
  king: Foe | null = null; hall!: Hall; readonly debt: Debt; readonly bride: Bride;
  phase = 1;
  private room: FloorRoom | null = null;
  private n = 0; private last = ''; /** đã làm đúng việc mấy lần trong đoạn này */ private done = 0; private since = 0;
  private openUntil = 0; private readyAt = 0; /** đang hở nhờ gì */ private by = 0;
  /** đoạn 1: mấy cú đánh cầu hụt liền nhau, giờ được đi hất cầu, đang chạy tới hất thì bỏ cuộc lúc nào, thấy cầu lao tới từ lúc nào */ miss = 0; private kickAt = 0; private chase = 0; private lined = false; private scared = 0; private orbit = 1;
  /** thân phải quay về đâu lúc gồng, hay lúc sắp đáp */ private face: V2 | null = null;
  /** đoạn 3: đang ở cạnh lư nào, còn mấy đòn nữa thì nhảy chỗ khác */ pot: ObjDef | null = null; private stay = 0;
  /** đã thua, đang chạy trốn từ giờ này */ private gone = 0;
  /** sự kiện còn đang diễn, để gửi lại cho người vào lại */ private live = new Map<Live, Ev>();
  readonly s: Sim; private foes: Foes; private balls: Balls;
  constructor(s: Sim, foes: Foes, balls: Balls, smoke: Smoke) {
    this.s = s; this.foes = foes; this.balls = balls; this.bride = new Bride(s, foes, () => this.hall); this.debt = new Debt(s, foes, smoke, this);
    balls.aim = (b, yaw) => this.aim(b, yaw);
    balls.rammed = (b, f) => { if (f === this.king && this.phase === 1 && this.bare(BY.ball)) this.balls.stow(b, Infinity); };
    smoke.caught = (f, o) => { if (f === this.king) this.smoked(f, o); };
  }
  /** đang hở */ get open(): boolean { return this.openUntil > 0; }
  /** hở lại được chưa */ get ready(): boolean { return !!this.king && !this.debt.busy && this.s.now >= this.readyAt; }
  private get ball(): Play { return this.balls.of(this.hall.room.id)!; }
  /** hụt nhiều quá rồi: nó mải nhìn quả cầu, không né, không vồ đi chỗ khác */ private get rapt(): boolean { return this.phase === 1 && this.miss >= FOX.ball.rapt; }
  /** quả cầu đang nằm hay lăn trên sân */ get inPlay(): boolean { return this.phase === 1 && !this.ball.back && this.ball.o.st === 0; }
  private get fur(): number { const C = FOX.crack; return FOX.fur + (this.done ? Math.max(0, this.s.now - this.since - C.from) * C.rate : 0); }

  start(r: FloorRoom): void {
    const s = this.s, h = (this.hall = hallOf(s.floor)!);
    this.clear(); this.room = r;
    const k = (this.king = this.foes.spawn('fox', spot(h, 0, -1.8).x, spot(h, 0, -1.8).z, r.id));
    k.hp = k.mhp = Math.round(k.mhp * FOX.hp[s.size - 1]);
    k.yaw = frontYaw(h); k.frail = FOX.fur; k.ai.kneel = true;
    k.spawn = this.since = s.now + INTRO; k.ai.next = s.now + INTRO + 0.8;
    this.toss(s.now + INTRO + FOX.ball.first); this.kickAt = s.now + INTRO + FOX.ball.kick.every[s.size - 1];
    s.ev({ k: 'boss', id: k.id, what: 'intro', n: 1 });
  }
  /** Về như lúc chưa vào phòng. */
  private clear(): void {
    this.king = null; this.room = null; this.phase = 1; this.n = this.done = this.miss = this.openUntil = this.readyAt = this.by = this.chase = this.scared = this.stay = this.gone = 0; this.last = ''; this.pot = null; this.lined = false; this.face = null;
    this.air = undefined; this.live.clear(); this.debt.clear(); this.bride.end(); this.down = 0; this.balls.stow(this.ball, Infinity);
  }
  reset(r: FloorRoom): void { if (this.room === r) this.clear(); }

  tick(dt: number): void {
    const s = this.s, r = this.room, k = this.king;
    if (this.gone) { this.flee(k!, dt); this.debt.tick(dt); return; }
    if (!r || !k || s.active !== r) { this.debt.tick(dt); return; }
    k.vx = k.vz = k.kx = k.kz = 0;
    if (!this.debt.busy && k.hp <= 1 && !this.aloft(k)) return this.fall(r, k);
    if (this.phase < 3 && k.hp <= k.mhp * FOX.phases[this.phase - 1] && !this.flying(k)) this.next(k, this.phase + 1);
    if (this.openUntil && s.now >= this.openUntil) this.shut(k);
    k.frail = Math.max(this.openUntil ? FOX.heart.mul : 0, this.fur);
    this.debt.tick(dt);
    if (this.phase === 2) this.greed(k, dt);
    this.look(k, dt);
    if (this.fly(k)) return;
    if (!this.debt.busy) this.act(k, dt);
    this.keep(k);
  }
  say(k: Foe, what: FoxAct, dur: number, at: V2 = k, n = 0, t = this.s.now): Ev {
    const e: Ev = { k: 'fox', what, id: k.id, x: at.x, z: at.z, t, dur, n };
    this.s.ev(e);
    return e;
  }
  /** Xoay thân: trên không thì vặn nhanh, nửa đầu theo đường bay, nửa sau về phía phải nhìn khi đáp; đứng gồng thì xoay vừa cho chân bước kịp. */
  private look(k: Foe, dt: number): void {
    const now = this.s.now, l = k.leap, T = FOX.turn;
    if (l && now >= l.t0) { const to = this.face && now > (l.t0 + l.t1) / 2 ? this.face : l; if (dist(to, k) > 0.3) this.foes.turn(k, to.x, to.z, T.air, dt); }
    else if (!l && this.face && k.ai.state === 'wind') this.foes.turn(k, this.face.x, this.face.z, T.stand, dt);
  }
  /** cú nhảy của nhịp trước */ private air: Foe['leap'];
  flying(k: Foe): boolean { return !!k.leap && this.s.now < k.leap.t1; }
  /** đang bay ngang trên bệ hay lư: cắt cú nhảy lúc này thì nó bị dịch sang chỗ khác */
  private aloft(k: Foe): boolean { return !!k.leap && this.s.now >= k.leap.t0 && !this.s.world.free(k.x, k.z, 0.9); }
  /** Thân đi theo cú nhảy; true = còn đang bay. */
  private fly(k: Foe): boolean {
    const now = this.s.now, air = this.air;
    // bị khống chế lúc đang ngang qua bệ hay lư: `cancel` đặt nó sang chỗ trống gần nhất, ở đây cho nó bay nốt cung cũ
    if (!k.leap && air && now >= air.t0 && now < air.t1 && !this.open) { const at = leapAt(air, now); if (!this.s.world.free(at.x, at.z, 0.9)) { k.leap = air; k.x = at.x; k.z = at.z; } }
    const l = (this.air = k.leap);
    if (!l) return false;
    // gục choáng giữa đường bay thì rơi xuống ngay chỗ đó, trừ khi dưới chân là bệ hay lư: bay nốt qua đã
    if (now >= l.t0 && now < l.t1 && helpless(k, now) && this.s.world.free(k.x, k.z, 0.9)) { k.leap = undefined; return false; }
    const at = leapAt(l, now);
    k.x = at.x; k.z = at.z;
    if (now < l.t1) return now >= l.t0;
    k.leap = undefined;
    return false;
  }
  private keep(k: Foe): void {
    const r = this.hall.room, m = 1.4;
    this.s.world.push(k, 0.9);
    k.x = Math.min(r.x1 - m, Math.max(r.x0 + m, k.x)); k.z = Math.min(r.z1 - m, Math.max(r.z0 + m, k.z));
  }

  // ── Đoạn và lúc hở ──
  private next(k: Foe, phase: number): void {
    const s = this.s;
    if (this.openUntil) { this.shut(k); this.readyAt = s.now + FOX.heart.rest; }
    this.since = s.now; this.phase = phase; this.n = this.done = this.miss = this.chase = this.stay = 0; this.last = ''; this.pot = null;
    s.cancel(k); k.ai.state = 'idle'; k.act = ACT.IDLE; k.ai.next = s.now + FOX.calm; k.leap = undefined; k.groggy = k.lull = 0;
    this.balls.stow(this.ball, Infinity); this.live.delete('ball');
    s.ev({ k: 'boss', id: k.id, what: 'phase', n: phase });
    this.down = 0; if (phase === 2) this.bride.start(); else this.bride.end();
    if (phase === 3) k.ai.next = this.debt.start(s.fate, k);
  }
  /** Làm đúng việc: nó hở. Trả false khi vừa khép chưa đủ lâu. */
  bare(by: number, sec?: number): boolean {
    const s = this.s, k = this.king;
    if (!k || k.hp <= 1 || s.now < this.readyAt) return false;
    // đang bay ngang qua bệ hay lư thì chưa rơi xuống được
    if (by <= BY.smoke && this.aloft(k)) return false;
    const H = FOX.heart, own = by <= BY.smoke, open = (sec ?? H.open) + (own ? H.more * this.done++ : 0) + (by === BY.smoke ? this.debt.pin(k) : 0);
    s.cancel(k); k.leap = undefined; k.ai.state = 'idle'; k.act = ACT.IDLE; this.chase = 0;
    this.openUntil = s.now + open; this.readyAt = this.openUntil + H.rest; this.by = by; this.miss = 0;
    k.frail = H.mul; k.ai.efx = EF.HEART | (by === BY.smoke ? EF.HEN : 0); k.ai.next = this.openUntil + 0.6;
    this.live.set('heart', this.say(k, 'open', open, k, by));
    if (by === BY.ball) this.toss(this.readyAt);
    for (let i = 0, n = FOX.ripe[s.level]; i < n; i++) { const a = footing(s, k, k.x + (i - (n - 1) / 2) * 3, k.z + this.hall.f * 3.4, k); s.addObj({ kind: 'heart', ...a, r: 0, st: 0, v: 0, room: this.hall.room.id }); }
    return true;
  }
  private shut(k: Foe): void {
    if (this.by === BY.kieu) this.bride.back();
    this.openUntil = this.by = 0; k.frail = this.fur; k.ai.efx = 0; this.pot = null; this.stay = 0;
    this.live.delete('heart'); this.say(k, 'shut', 0);
  }

  // ── Tú cầu ──
  /** Nó hất quả tú cầu ra giữa điện, chạm đất lúc `land`: luôn đúng lúc nó hở lại được, nên đánh trúng là có thưởng. */
  private toss(land: number): void { const b = this.ball; this.balls.stow(b, Infinity); this.tossAt = land; }
  private tossAt = Infinity;
  private lob(k: Foe): void {
    const s = this.s, b = this.ball, sec = FOX.ball.lob;
    if (this.phase !== 1 || s.now < this.tossAt - sec) return;
    this.tossAt = Infinity; this.balls.stow(b, s.now + sec);
    this.live.set('ball', this.say(k, 'toss', sec, b.home));
  }
  /** Đánh gần đúng hướng nó thì khớp hẳn vào, hụt mấy quả thì khớp rộng thêm. Nó đang chạy thì đón đầu. */
  private aim(b: Play, yaw: number): number {
    const k = this.king, B = FOX.ball;
    if (!k || this.phase !== 1 || b.room !== this.room) return yaw;
    const t = dist(b, k) / (BALL.push + 2), to = yawTo(b.x, b.z, k.x + k.vx * t, k.z + k.vz * t), near = Math.abs(angDiff(to, yaw)) <= Math.min(B.most, B.snap + B.ease * this.miss);
    this.miss++;
    return near ? to : yaw;
  }
  /** Cầu đang lao vào nó: né sang bên, nếu kịp thấy. */
  private evade(k: Foe): V2 | null {
    const s = this.s, b = this.ball, v = speedOf(b);
    if (!this.inPlay || v < BALL.hit.from || b.hot) { this.scared = 0; return null; }
    const dx = k.x - b.x, dz = k.z - b.z, along = (dx * b.vx + dz * b.vz) / v, side = (dx * b.vz - dz * b.vx) / v;
    if (along < 0 || along > v * 1.4 || Math.abs(side) > BALL.r + k.r + 0.6) { this.scared = 0; return null; }
    this.scared ||= s.now + FOX.roam.react;
    if (s.now < this.scared) return null;
    const q = side < 0 ? -1 : 1, to = { x: (b.vz / v) * q, z: (-b.vx / v) * q };
    return s.world.free(k.x + to.x * 1.6, k.z + to.z * 1.6, 0.9) ? to : { x: -to.x, z: -to.z };
  }
  /** Chạy tới sau quả cầu rồi hất nó đỏ rực về phía nhóm, theo đúng vùng báo của Đô Vật. true = đang lo việc này. */
  private kick(k: Foe, p: Player, dt: number): boolean {
    const s = this.s, b = this.ball, K = FOX.ball.kick;
    if (!this.inPlay || s.now < this.kickAt) return false;
    const off = () => { this.chase = 0; this.kickAt = s.now + K.every[s.size - 1]; return false; };
    if (!this.chase) { this.chase = s.now + K.chase; this.lined = false; }
    if (s.now > this.chase || speedOf(b) > 3) return off();
    const yaw = yawTo(b.x, b.z, p.m.x, p.m.z), arm = BALL.r + k.r + 0.25, at = { x: b.x - Math.sin(yaw) * arm, z: b.z - Math.cos(yaw) * arm };
    // vòng ra sau quả cầu rồi mới chạy tới, nên lúc hất thì mặt đã hướng đúng
    const back = { x: b.x - Math.sin(yaw) * (arm + K.run), z: b.z - Math.cos(yaw) * (arm + K.run) };
    if (!this.lined && (dist(back, k) < 0.8 || !s.world.free(back.x, back.z, 0.9))) this.lined = true;
    if (!this.lined || dist(at, k) > 0.7) { this.run(k, this.lined ? at : back, FOX.roam.dash, dt); return true; }
    const lane = hotLane(b.pitch, [], b, yaw);
    if (lane.len < 3) return off();
    b.vx = b.vz = 0; this.face = { x: b.x, z: b.z }; this.chase = 0;
    this.foes.attack(k, 0, { shape: lane.shape, x: b.x, z: b.z, yaw, delay: K.windup, dmg: 0, then: () => { off(); if (this.inPlay && !(b.touched > from)) this.balls.kick(b, k, yaw); } }, 0.6);
    const from = s.now;
    this.last = 'kick';
    return true;
  }

  // ── Rước dâu ──
  /** đang nhảy xuống kiệu, tới đất lúc này */ private down = 0;
  /** Kiệu tới bệ thì nó bỏ hết, nhảy xuống trước rèm mà vén. */
  private greed(k: Foe, dt: number): void {
    const s = this.s, b = this.bride, L = FOX.bride.leap;
    b.tick(k, dt);
    if (this.down) { if (s.now < this.down) return; this.down = 0; k.leap = undefined; this.bare(BY.kieu); return; }
    if (!b.home || this.open || s.now < this.readyAt || this.flying(k) || helpless(k, s.now)) return;
    s.cancel(k); this.hop(k, spot(this.hall, 0, FOX.debt.dais[1] + 3.4), L, spot(this.hall, 0, FOX.debt.dais[1])); this.down = s.now + L;
  }

  // ── Khói ──
  private smoked(k: Foe, o: ObjDef): void { if (this.phase === 3 && !this.debt.busy && this.bare(BY.smoke)) { this.pot = o; this.debt.burn(k); } }
  private spots(): V2[] {
    const s = this.s, h = this.hall, side = FOX.hop.side, pots = h.pots.map((id) => s.obj(id));
    // chưa hở lại được thì đừng đứng cạnh lư: khói lúc đó vô ích
    if (s.now < this.readyAt - 1) return [spot(h, 0, 2), spot(h, 0, 9), spot(h, -10.5, 1.5), spot(h, 10.5, 1.5)];
    const ready = pots.filter((o) => o.st === 0), list = ready.length ? ready : pots;
    return list.map((o) => { const a = yawTo(o.x, o.z, h.cx, h.cz + h.f * 1.5); return { x: o.x + Math.sin(a) * side, z: o.z + Math.cos(a) * side }; });
  }
  /** Nhảy sang chỗ khác, có đường bay; đáp xuống thì mặt nhìn về `face`. */
  hop(k: Foe, to: V2, sec: number, face: V2 | null = null): void {
    const s = this.s, at = footing(s, k, to.x, to.z, k);
    this.face = face;
    s.ev({ k: 'eatk', id: k.id, n: 1, dur: sec });
    springTo(s, k, at, -1, sec);
    k.ai.state = 'rec'; k.ai.rec = sec; k.ai.until = s.now + sec + 0.15;
  }

  // ── Ra đòn ──
  private run(k: Foe, to: V2, pace: number, dt: number): void {
    const v = this.foes.path(k, to);
    this.foes.step(k, v.x, v.z, pace, dt);
    this.foes.turn(k, k.x + k.vx, k.z + k.vz, 8, dt);
  }
  private act(k: Foe, dt: number): void {
    const s = this.s, ai = k.ai, up = s.alive();
    if (k.spawn > s.now) return;
    if (this.openUntil) { this.lie(k, dt); this.lob(k); return; }
    this.lob(k);
    if (helpless(k, s.now)) { if (ai.state !== 'idle') { s.cancel(k); ai.state = 'idle'; } k.act = ACT.IDLE; return; }
    if (this.foes.busy(k)) return;
    k.act = ACT.IDLE;
    if (!up.length) return;
    const p = this.foes.target(k), foe = k.tauntUntil > s.now && p ? p : this.phase === 3 && this.stay > 1 ? this.ahead(k, up) : up[this.n % up.length];
    this.pace(k, up.length);
    const dodge = this.phase === 1 && !this.rapt ? this.evade(k) : null;
    if (dodge) { this.foes.step(k, dodge.x, dodge.z, FOX.roam.dash, dt); this.foes.turn(k, k.x + k.vx, k.z + k.vz, 8, dt); return; }
    if (this.phase === 1 && this.kick(k, foe, dt)) return;
    if (this.phase === 3 && this.stay <= 0) {
      const list = this.spots().filter((a) => dist(a, k) > 3), to = list.length ? list.reduce((a, b) => (dist(b, foe.m) < dist(a, foe.m) ? b : a)) : null;
      // lần trước khói không bắt được nó thì lần này nó nán lại thêm một đòn
      this.stay = FOX.hop.stay + (s.now < this.readyAt - 1 ? 0 : Math.min(FOX.hop.more, this.miss++));
      if (to) return this.hop(k, to, FOX.hop.fly, foe.m);
    }
    // sắp ra đòn thì chạy vòng về phía người bị nhắm; đứng tại chỗ mà quay phắt là chân bị quét theo
    if (s.now < ai.next) {
      if (this.phase < 3 && s.now < ai.next - 0.5) return this.roam(k, dt);
      if (this.phase < 3 && dist(foe.m, k) > FOX.turn.near) this.run(k, foe.m, FOX.roam.pace, dt); else this.foes.turn(k, foe.m.x, foe.m.z, FOX.turn.stand, dt);
      return;
    }
    this.stay--;
    if (this.last !== 'sweep' && up.some((q) => dist(q.m, k) < FOX.sweep.near)) return this.sweep(k);
    if (this.debt.cloaked && this.n % 3 === 2) this.debt.roar(k);
    // vừa đáp cạnh lư thì phun lửa trước, cú vồ để sau: kịp đốt lư lúc nó còn đứng đó
    else if (!this.rapt && (this.phase === 3 ? this.stay <= 0 : this.n % 2 === 0)) this.pounce(k, foe); else this.fire(k, foe.m);
    for (let i = 0, n = Number(this.phase === 3) + FOX.hop.wisp.more[s.level][s.size - 1]; i < n; i++) this.wisp(k, up[(up.indexOf(foe) + 1 + i) % up.length], foe, i);
    this.n++;
  }
  /** người gần hướng mặt nó nhất */
  private ahead(k: Foe, up: Player[]): Player { const off = (p: Player) => Math.abs(angDiff(yawTo(k.x, k.z, p.m.x, p.m.z), k.yaw)); return up.reduce((a, b) => (off(b) < off(a) ? b : a)); }
  /** Quãng nghỉ sau đòn theo số người còn đứng, không theo `haste` chung. */
  private pace(k: Foe, up: number): void {
    const s = this.s;
    k.ai.haste = ((up === 1 && s.size > 1 ? FOX.alone : FOX.rest[up - 1]) * (this.phase === 3 ? FOX.hop.quick : 1) * LEVEL.bossCd[s.level] * hardOf('cd', s.chapter, s.level, s.size)) / ENEMIES.fox.cd;
  }
  /** Giữa hai đòn: chạy vòng quanh điện, tránh xa quả cầu. */
  private roam(k: Foe, dt: number): void {
    const s = this.s, h = this.hall, R = this.phase === 2 ? { ...FOX.roam, x: FOX.bride.rim[0], z: FOX.bride.rim[1] } : FOX.roam;
    if (this.phase === 3) return;
    const a = Math.atan2((k.x - h.cx) / R.x, (k.z - h.cz - h.f) / R.z) + this.orbit * 0.45, to = { x: h.cx + Math.sin(a) * R.x, z: h.cz + h.f + Math.cos(a) * R.z };
    if (this.inPlay && dist(to, this.ball) < R.shy) { const b = this.ball, d = dist(to, b) || 1; to.x = b.x + ((to.x - b.x) / d) * R.shy; to.z = b.z + ((to.z - b.z) / d) * R.shy; }
    if (!s.world.free(to.x, to.z, 0.9)) { this.orbit = s.rand() < 0.1 ? -this.orbit : this.orbit; }
    this.run(k, to, R.pace, dt);
  }
  /** Đang hở: nằm choáng, hay lúp xúp chạy lúc là con cáo nhỏ. */
  private lie(k: Foe, dt: number): void {
    k.act = ACT.IDLE;
    if (this.by !== BY.smoke || this.debt.pinned) return;
    const near = this.s.alive().reduce<Player | null>((a, b) => (!a || dist(b.m, k) < dist(a.m, k) ? b : a), null);
    if (!near || dist(near.m, k) > 6) return;
    const a = yawTo(near.m.x, near.m.z, k.x, k.z), h = this.hall, c = yawTo(k.x, k.z, h.cx, h.cz);
    // lùi khỏi người gần nhất, lệch dần về giữa điện cho khỏi kẹt góc
    this.run(k, { x: k.x + Math.sin(a) * 2 + Math.sin(c), z: k.z + Math.cos(a) * 2 + Math.cos(c) }, FOX.small, dt);
  }
  private recover(sec: number): number { return sec * FOX.recover[this.s.level]; }
  private sweep(k: Foe): void {
    const W = FOX.sweep;
    this.foes.attack(k, 0, { shape: { k: 'circle', r: W.r }, x: k.x, z: k.z, delay: W.warn, dmg: W.dmg, push: W.push }, this.recover(W.rest));
    this.last = 'sweep';
  }
  /** chỗ thân đáp khi vồ vào `at` */
  brink(k: Foe, at: V2): V2 { const l = dist(at, k), q = Math.max(0, 1 - FOX.pounce.short / (l || 1)); return footing(this.s, k, k.x + (at.x - k.x) * q, k.z + (at.z - k.z) * q, at); }
  pounce(k: Foe, p: Player): void {
    const s = this.s, P = FOX.pounce, yaw = k.yaw, at = footing(s, k, p.m.x, p.m.z, k), { tid, delay } = pounceAt(this.foes, k, at, { windup: P.warn, rest: this.recover(P.rest), hit: P });
    springTo(s, k, this.brink(k, at), tid, delay); k.yaw = yaw; this.face = null; this.last = 'pounce';
  }
  private fire(k: Foe, at: V2): void {
    const F = FOX.fire, yaw = yawTo(k.x, k.z, at.x, at.z);
    this.face = { x: at.x, z: at.z };
    this.foes.attack(k, 2, { shape: { k: 'cone', r: F.r, a: F.a }, x: k.x, z: k.z, yaw, delay: F.warn, dmg: F.dmg }, this.recover(F.rest));
    this.last = 'fire';
  }
  /** Đốm lửa thứ hai của đoạn cuối: chỗ người khác đứng, một mình thì chặn đầu hướng đang chạy. */
  private wisp(k: Foe, p: Player, main: Player, i: number): void {
    const s = this.s, W = FOX.hop.wisp, ahead = p === main ? 0.7 : 0, r = this.hall.room;
    const x = Math.min(r.x1 - 1, Math.max(r.x0 + 1, p.m.x + p.m.vx * ahead)), z = Math.min(r.z1 - 1, Math.max(r.z0 + 1, p.m.z + p.m.vz * ahead));
    s.tele({ kind: 'danger', shape: { k: 'circle', r: W.r }, x, z, delay: FOX.fire.warn * LEVEL.windup[s.level] + W.gap * (i + 1), dmg: W.dmg, foe: k });
  }

  // ── Thua ──
  /** Hết máu thì co thành con cáo nhỏ bỏ chạy, không chết. */
  private fall(r: FloorRoom, k: Foe): void {
    const s = this.s;
    s.cancel(k); k.leap = undefined; k.hp = 1; k.ai.state = 'idle'; k.act = ACT.IDLE;
    k.wet = k.oiled = k.burn = k.frozen = k.mark = k.chill = k.stun = k.groggy = k.stagger = k.taunt = 0; k.venom = k.lull = 0;
    k.ai.ward = k.ai.hold = true; k.ai.efx = EF.HEN; this.openUntil = 0; this.gone = s.now;
    this.live.clear(); this.balls.stow(this.ball, Infinity); this.tossAt = Infinity;
    for (const f of [...s.foes.values()]) if (f !== k && f.room === r.id && f.kind !== 'tiger') { s.cancel(f); s.foes.delete(f.id); }
    s.ev({ k: 'boss', id: k.id, what: 'dead', n: 3 });
    this.say(k, 'flee', FOX.flee.cower + 3, this.hall.out);
    this.debt.won(k);
  }
  private flee(k: Foe, dt: number): void {
    const s = this.s, F = FOX.flee, t = s.now - this.gone, r = this.room;
    if (r && t >= F.open) { this.room = null; s.clear(r, 'clear'); }
    if (!this.king) return;
    k.vx = k.vz = 0; k.act = ACT.IDLE;
    if (t < F.cower) return;
    const o = this.hall.out, past = { x: o.x, z: o.z - this.hall.f * 1.5 };
    if (dist(k, o) < 1 || t > F.most) { s.foes.delete(k.id); this.king = null; return; }
    const v = dist(k, o) < 3 ? { x: (past.x - k.x) / dist(k, past), z: (past.z - k.z) / dist(k, past) } : this.foes.path(k, o);
    this.foes.step(k, v.x, v.z, F.pace, dt); this.foes.turn(k, k.x + k.vx, k.z + k.vz, 12, dt);
  }

  resync(p: Player): void {
    const k = this.king, s = this.s;
    if (k && !this.gone) s.evTo(p, { k: 'fox', what: 'phase', id: k.id, x: k.x, z: k.z, t: this.since, dur: 0, n: this.phase });
    for (const e of this.live.values()) s.evTo(p, e);
    if (this.bride.told) s.evTo(p, this.bride.told);
    this.debt.resync(p);
  }
}
