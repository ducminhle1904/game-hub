// Mộc Tinh (trùm cuối Rừng Rậm): thân đứng yên, mỗi đoạn một sân. Vỏ còn nguyên thì ăn nửa sát thương; làm đúng việc của đoạn thì tim hở.
// Rễ trồi, rễ quất là vùng báo cộng hình vẽ, không phải quái. Số ở TREANT, chỗ đứng và đường lăn ở shared/treant.ts.
import { DT, ENEMIES, FELL, LEVEL, MAX_FOES, MOVE, TREANT, hardOf } from '../shared/config.ts';
import { crushZone, fellYaw, gapOf, turnOf } from '../shared/fell.ts';
import { pullOf } from '../shared/raft.ts';
import { inShape, yawTo } from '../shared/shapes.ts';
import { aimTol, BRINK, frontYaw, fruitAt, laneStart, rootAt, yardOf } from '../shared/treant.ts';
import type { Yard } from '../shared/treant.ts';
import { ACT, EF } from '../shared/types.ts';
import type { FloorRoom, GameEvent, ObjDef, TreantAct, V2 } from '../shared/types.ts';
import type { Bamboo } from './bamboo.ts';
import type { Fell, FellHost } from './fell.ts';
import { helpless } from './foes.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import { Debt } from './treant-tiger.ts';
import type { BossPart, Foe, Sim } from './sim.ts';

const INTRO = 2;
/** nhờ gì mà tim hở */
export const BY = { tree: 1, fruit: 2, stake: 3, tiger: 4 } as const;
type Ev = Extract<GameEvent, { k: 'treant' }>;
/** quả gỗ: rung trên cành, rơi xuống lối (vùng báo), rồi lăn. t0 = giờ bắt đầu chặng này; stop = quãng tới vách tre sẽ dội nó, 0 = không dội */
export interface Fruit { side: 1 | -1; step: 'shake' | 'warn' | 'roll'; t0: number; t1: number; stop: number; hit: Set<Player>; /** chủ vùng báo của lối lăn: bản sao của trùm, vì trùm choáng thì đòn của nó đứt còn quả đã rung vẫn rơi */ body: Foe }
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export class Treant implements BossPart, FellHost {
  private king: Foe | null = null;
  private room: FloorRoom | null = null;
  yard!: Yard; readonly debt: Debt;
  phase = 1;
  private n = 0; private last = '';
  private openUntil = 0; private readyAt = 0; private gazeUntil = 0; private drumAt = 0;
  fruit: Fruit | null = null; private nextFruit = 0; /** đã làm đúng việc mấy lần trong đoạn này; mấy quả gỗ, mấy con nước trượt liền nhau */ private done = 0; private since = 0; private slip = 0; private miss = 0;
  /** đoạn 3: gốc cây đang lệch khỏi giữa sân bao nhiêu m, vận tốc, bên nước đang đẩy tới, giờ con nước kế tiếp, đã báo nó chưa */ off = 0; private vx = 0; private flow = 1; private waveAt = 0; private surging = false; private sunk = 0;
  /** rễ cái che tim ở đoạn 1; `spawn` là giờ nó trồi xong, từ đó cây mới đè trúng được */ root: Foe | null = null;
  /** chỗ rễ trồi thêm còn chờ: giờ và người bị nhắm */ private later: { at: number; id: number }[] = [];
  /** sự kiện còn đang diễn, để gửi lại cho người vào lại */ private live = new Map<'heart' | 'fruit' | 'gaze' | 'wave', Ev>();
  private s: Sim; private foes: Foes; private bamboo: Bamboo;
  constructor(s: Sim, foes: Foes, bamboo: Bamboo, fell: Fell) { this.s = s; this.foes = foes; this.bamboo = bamboo; fell.host = this; this.debt = new Debt(s, foes, this); }

  /** tim đang hở */
  get open(): boolean { return this.openUntil > 0; }
  /** vỏ đang ăn mấy phần sát thương */
  private get bark(): number {
    const C = TREANT.crack;
    return TREANT.bark + (this.done ? Math.max(0, this.s.now - this.since - C.from) * C.rate : 0);
  }
  /** tim hở lại được chưa */
  get ready(): boolean { return !!this.king && this.s.now >= this.readyAt; }

  start(r: FloorRoom): void {
    const s = this.s, y = (this.yard = yardOf(s.floor)!);
    this.clear(); this.room = r;
    const k = (this.king = this.foes.spawn('treant', y.x, y.z, r.id));
    k.hp = k.mhp = Math.round(k.mhp * TREANT.hp[s.size - 1]);
    k.yaw = frontYaw(y); k.frail = TREANT.bark;
    k.spawn = this.since = s.now + INTRO; k.ai.next = s.now + INTRO + 0.8;
    this.sprout(k.spawn);
    this.drum(1);
    s.ev({ k: 'boss', id: k.id, what: 'intro', n: 1 });
  }
  /** Về như lúc chưa vào phòng. */
  private clear(): void {
    this.king = null; this.room = null; this.phase = 1; this.n = 0; this.last = '';
    this.openUntil = this.readyAt = this.gazeUntil = this.drumAt = this.nextFruit = this.off = this.vx = this.waveAt = 0;
    this.done = this.slip = this.miss = this.sunk = 0; this.surging = false; this.fruit = this.root = null; this.later = []; this.live.clear(); this.debt.clear();
  }
  reset(r: FloorRoom): void { if (this.room === r) { this.clear(); this.drum(0); this.brink(0); } }

  tick(dt: number): void {
    const s = this.s, r = this.room, k = this.king;
    if (!r || !k || s.active !== r) return;
    if (this.phase === 3 && !k.dead) this.flood(k, dt);
    // rễ cắm sâu: không gì xê được, chỉ có bãi đất trôi so với nó
    k.x = this.yard.x + this.off; k.z = this.yard.z; k.kx = k.kz = k.vx = k.vz = 0;
    if (k.dead) {
      s.ev({ k: 'boss', id: k.id, what: 'dead', n: this.phase });
      this.miss = 0; this.bamboo.disarm(r.id); this.drum(0); this.brink(0); this.drop(); this.debt.end();
      this.foes.clearRoom(r.id);
      this.clear();
      s.clear(r, 'clear');
      return;
    }
    if (this.phase < 3 && k.hp <= k.mhp * TREANT.phases[this.phase - 1]) this.next(k, r, this.phase + 1);
    if (this.openUntil && s.now >= this.openUntil) this.shut(k);
    k.frail = Math.max(this.openUntil ? TREANT.heart.mul : 0, this.bark);
    this.debt.tick(dt);
    if (this.phase === 1) this.guard();
    if (this.drumAt && s.now >= this.drumAt) { this.drumAt = 0; this.drum(1); }
    if (this.fruit) this.roll(k, this.fruit);
    // quả chỉ rung khi lúc nó dội tới thân thì tim đã hở lại được: làm đúng việc là phải có thưởng
    else if (this.phase === 2 && s.now >= Math.max(this.nextFruit, this.readyAt - TREANT.heart.rest + TREANT.roll.wait[1])) this.shake(k);
    while (this.later.length && s.now >= this.later[0].at) this.follow(k, this.later.shift()!.id);
    this.act(k, dt);
  }
  private say(k: Foe, what: TreantAct, dur: number, at: V2 = k, n = 0, t = this.s.now): Ev {
    const e: Ev = { k: 'treant', what, id: k.id, x: at.x, z: at.z, t, dur, n };
    this.s.ev(e);
    return e;
  }

  // ── Đoạn và tim ──
  private next(k: Foe, r: FloorRoom, phase: number): void {
    const s = this.s;
    this.since = s.now; this.phase = phase; this.n = this.done = this.slip = this.miss = 0; this.last = '';
    s.cancel(k); k.ai.state = 'idle'; k.act = ACT.IDLE; k.ai.next = s.now + TREANT.calm;
    this.later = []; this.drop();
    s.ev({ k: 'boss', id: k.id, what: 'phase', n: phase });
    // mỗi đoạn một sân: rễ cái rút, cây gãy hết để nhường chỗ cho tre
    this.pull(); for (const id of s.floor.bamboo!.treant!.trees) { const o = s.obj(id); if (o.st === 0 || o.st === 3) s.setObj(o, 2); }
    if (phase === 2) { this.bamboo.arm(r.id); this.call(r); this.nextFruit = s.now + TREANT.calm; }
    else { this.bamboo.disarm(r.id); this.flow = s.rand() < 0.5 ? -1 : 1; this.waveAt = s.now + TREANT.flood.first; this.sunk = s.now + TREANT.flood.sink; this.owed(k); }
  }
  /** Sang đoạn cuối: tim khép lại, rồi tới món nợ của con cọp. */
  private owed(k: Foe): void {
    const s = this.s;
    if (this.openUntil) { this.shut(k); this.readyAt = s.now + TREANT.heart.rest; }
    k.ai.next = Math.max(k.ai.next, this.debt.start(s.fate ?? 'saved', k, this.readyAt));
  }
  tear(): void { this.bare(BY.tiger); }
  /** Làm đúng việc: tim hở. Trả false khi vừa khép chưa đủ lâu. */
  bare(by: number): boolean {
    const s = this.s, k = this.king;
    if (!k || k.dead || s.now < this.readyAt) return false;
    const H = TREANT.heart, y = this.yard;
    const open = H.open + (by === BY.tiger ? 0 : H.more * this.done++);
    this.openUntil = s.now + open; this.readyAt = this.openUntil + H.rest;
    k.frail = H.mul; k.ai.efx = EF.HEART;
    this.live.set('heart', this.say(k, 'open', open, k, by));
    // quả chín rơi trước gốc, ngoài tầm quét
    for (let i = 0, n = TREANT.ripe[s.size - 1]; i < n; i++) s.addObj({ kind: 'heart', x: k.x + (i - (n - 1) / 2) * 3, z: y.z + y.f * (TREANT.sweep.r + 1), r: 0, st: 0, v: 0, room: y.room.id });
    return true;
  }
  private shut(k: Foe): void {
    this.openUntil = 0; k.frail = this.bark; k.ai.efx = 0;
    this.live.delete('heart'); this.say(k, 'shut', 0);
  }
  private call(r: FloorRoom): void {
    const s = this.s, list = r.spots!, far = list.filter((a) => s.alive().every((p) => dist(p.m, a) > 6)), from = far.length ? far : list;
    for (let i = 0; i < TREANT.call && s.foes.size < MAX_FOES; i++) {
      const a = from[Math.floor(s.rand() * from.length)];
      this.foes.spawn(i === 0 && s.size >= 3 ? 'drummer' : 'minion', a.x, a.z, r.id);
    }
  }

  // ── Rễ cái và cây ──
  /** Rễ cái trồi lên, xong lúc `at`. Nằm trùng chỗ thân: không đòn nào chạm tới, cũng không chắn đòn đánh vào thân. */
  private sprout(at: number): void {
    const y = this.yard, f = (this.root = this.foes.spawn('root', y.x, y.z, y.room.id, true));
    f.yaw = frontYaw(y); f.spawn = at; f.immune = f.ai.ward = f.ai.hold = true; f.ai.efx = EF.UNDER;
  }
  private pull(): void { if (this.root) this.s.foes.delete(this.root.id); this.root = null; }
  private guard(): void {
    const s = this.s;
    if (!this.root) { if (s.now >= this.readyAt - TREANT.root.rise) this.sprout(Math.max(this.readyAt, s.now + TREANT.root.rise)); return; }
    if (s.now >= this.root.spawn) this.root.ai.efx = 0;
  }
  get rest(): boolean { return this.phase > 1; }
  snap(o: ObjDef, v: number): number | null {
    const f = this.root, s = this.s;
    if (!f || o.room !== this.yard.room.id || f.spawn > s.now + FELL.warn) return null;
    const at = rootAt(this.yard), to = turnOf((yawTo(o.x, o.z, at.x, at.z) / (Math.PI * 2)) * 24);
    return gapOf(v, to) <= TREANT.root.snap ? to : null;
  }
  fallen(o: ObjDef, v: number): void {
    const f = this.root, s = this.s;
    if (!this.king || o.room !== this.yard.room.id) return;
    // cây đang đổ dở lúc sang đoạn 2: nằm xuống là mục luôn
    if (this.phase > 1) { if (o.st !== 2) s.setObj(o, 2); return; }
    const at = rootAt(this.yard);
    if (!f || f.spawn > s.now || !inShape(crushZone(s.floor, o, v), o.x, o.z, fellYaw(v), at.x, at.z, TREANT.root.r)) return;
    this.pull(); this.bare(BY.tree);
  }

  // ── Nước lên ──
  /** giờ con nước kế tiếp xô bãi vào gốc */ get surge(): number { return this.waveAt; }
  private brink(st: number): void { const o = this.s.obj(this.s.floor.bamboo!.treant!.brink); if (o.st !== st || o.v !== this.miss) this.s.setObj(o, st, this.miss); }
  /** Dải đất sát gốc sụt dần: ai đứng đó bị xô lùi vào sân, lúc hết dải mới chắn. */
  private sink(): void {
    const s = this.s, y = this.yard, left = this.sunk - s.now;
    if (left <= 0) { this.sunk = 0; this.brink(1); return; }
    for (const p of s.alive()) {
      const gone = MOVE.radius + 0.1 - BRINK - (p.m.z - y.cz) * y.f;
      if (gone > 0) p.m.z += y.f * gone * Math.min(1, DT / left);
    }
  }
  private flood(k: Foe, dt: number): void {
    const s = this.s, F = TREANT.flood;
    if (this.sunk) this.sink();
    // sân đứng yên nên bãi trôi sang phải là gốc cây trôi sang trái
    const steer = pullOf(this.yard.room, s.alive().map((p) => p.m), [], F.board), want = -steer * F.steer + this.flow * F.drift * (1 - Math.abs(steer));
    this.vx += Math.max(-5 * dt, Math.min(5 * dt, want - this.vx));
    this.off += this.vx * dt;
    if (Math.abs(this.off) > F.off) { this.off = Math.sign(this.off) * F.off; this.vx = 0; }
    // tim chưa hở lại được thì con nước chờ: lái đúng là phải có thưởng
    if (!this.surging) {
      this.waveAt = Math.max(this.waveAt, this.readyAt);
      if (s.now < this.waveAt - F.surge) return;
      this.surging = true;
      this.live.set('wave', this.say(k, 'wave', this.waveAt - s.now));
    }
    const tol = aimTol(this.miss);
    // khoảng trúng đã nới thì con nước dồn bãi vào thẳng, để mũi cọc vẫn cắm đúng tim
    if (this.miss && Math.abs(this.off) <= tol) this.off -= Math.sign(this.off) * Math.min(Math.abs(this.off), ((tol - F.tol) / F.surge) * dt);
    if (s.now < this.waveAt) return;
    this.surging = false; this.live.delete('wave'); this.waveAt += F.every;
    const hit = Math.abs(this.off) <= tol;
    this.miss = hit ? 0 : this.miss + 1; this.brink(1);
    this.flow = s.rand() < 0.5 ? -1 : 1;
    if (hit) { this.bare(BY.stake); return; }
    const y = this.yard, r = y.room, R = F.rake, delay = R.warn * LEVEL.windup[s.level], z = y.cz - y.f * (BRINK - R.w / 2);
    s.tele({ kind: 'danger', shape: { k: 'line', l: r.x1 - r.x0, w: R.w }, x: r.x0, z, yaw: Math.PI / 2, delay, dmg: R.dmg, push: R.push, foe: k });
    this.say(k, 'rake', delay, { x: y.cx, z });
  }

  // ── Trống hội ──
  private drum(st: number): void { const o = this.s.obj(this.s.floor.bamboo!.treant!.drum); if (o.st !== st) this.s.setObj(o, st); }
  use(_p: Player, o: ObjDef): boolean {
    const s = this.s, k = this.king;
    if (o.kind !== 'drum' || !k || o.st !== 1) return false;
    this.gazeUntil = s.now + TREANT.drum.gaze; this.drumAt = s.now + TREANT.drum.cd;
    this.drum(3);
    this.live.set('gaze', this.say(k, 'gaze', TREANT.drum.gaze, o));
    return true;
  }

  // ── Quả gỗ ──
  /** dãy tre chắn lối bên `side` */
  private wall(side: number) { return this.bamboo.walls(this.yard.room.id).find((w) => (w.x - this.yard.cx) * side > 0)!; }
  private shake(k: Foe): void {
    const s = this.s, st = this.bamboo.state(this.yard.room.id)!;
    // tre còn đang mọc lúc mới sang đoạn
    if (st.up < 0 || st.at) return;
    // bên tre đang nằm: phải gõ mới dội được. Vừa hụt thì tặng một quả: nó về bên tre đang mọc, và Kẻ Gõ Tre không lật được tới khi nó dội xong
    const R = TREANT.roll, gift = this.slip >= R.miss, side = (this.wall(1).row === st.up) === gift ? 1 : -1;
    if (gift) this.bamboo.quiet = s.now + R.shake + R.warn * LEVEL.windup[s.level] + R.len / R.speed;
    this.fruit = { side, step: 'shake', t0: s.now, t1: s.now + TREANT.roll.shake, stop: 0, hit: new Set(), body: { ...k, stun: 0, frozen: 0, groggy: 0 } };
    this.live.set('fruit', this.say(k, 'shake', TREANT.roll.shake, laneStart(this.yard, side), side));
  }
  /** Vùng báo của lối lăn; sát thương tính theo chỗ quả đi tới. */
  private lane(q: Fruit, l: number, delay: number): void {
    this.s.tele({ kind: 'danger', shape: { k: 'line', l, w: TREANT.roll.w }, ...laneStart(this.yard, q.side), yaw: frontYaw(this.yard), delay, dmg: 0, foe: q.body });
  }
  private roll(k: Foe, q: Fruit): void {
    const s = this.s, y = this.yard, R = TREANT.roll, from = laneStart(y, q.side);
    if (q.step === 'shake') {
      if (s.now < q.t1) return;
      const warn = R.warn * LEVEL.windup[s.level];
      q.step = 'warn'; q.t0 = s.now; q.t1 = s.now + warn;
      this.lane(q, R.len, warn);
      this.live.set('fruit', this.say(k, 'roll', warn, from, q.side));
      return;
    }
    if (q.step === 'warn') {
      if (s.now < q.t1) return;
      q.step = 'roll'; q.t0 = q.t1;
      // tre mọc mất lâu hơn quãng lăn tới vách, nên rời cành là đã biết chắc dội hay không: báo sớm cho client vẽ đúng ngay
      const w = this.wall(q.side), gap = Math.abs(w.z - from.z) - R.thick, st = this.bamboo.state(y.room.id)!;
      const up = st.at && st.at <= q.t0 + gap / R.speed ? w.row !== st.up : w.row === st.up;
      q.stop = up ? gap : 0;
      this.lane(q, q.stop || R.len, (q.stop || R.len) / R.speed);
      if (up) this.live.set('fruit', this.say(k, 'bounce', gap / R.speed, from, q.side * gap, q.t0));
    }
    const at = fruitAt(y, q.side, s.now - q.t0, q.stop);
    if (!at.back) for (const p of s.alive()) {
      if (q.hit.has(p) || Math.abs(p.m.x - at.x) > R.w / 2 + MOVE.radius || Math.abs(p.m.z - at.z) > R.thick + MOVE.radius) continue;
      q.hit.add(p);
      s.hurtPlayer(p, R.dmg, { from: at, foe: k, push: 8 });
    }
    if (!at.done) return;
    if (at.back) { this.slip = 0; this.bare(BY.fruit); } else { this.slip++; this.say(k, 'burst', 0, at); }
    this.drop();
    this.nextFruit = s.now + R.wait[0];
  }
  private drop(): void { if (this.fruit) this.s.cancel(this.fruit.body); this.fruit = null; this.live.delete('fruit'); }

  // ── Ra đòn ──
  private act(k: Foe, dt: number): void {
    const s = this.s, ai = k.ai, up = s.alive();
    if (k.spawn > s.now || helpless(k, s.now)) {
      if (ai.state !== 'idle') { s.cancel(k); ai.state = 'idle'; }
      k.act = ACT.IDLE; this.later = [];
      return;
    }
    const gaze = s.now < this.gazeUntil ? s.obj(s.floor.bamboo!.treant!.drum) : null;
    if (!gaze) this.live.delete('gaze');
    const p = this.foes.target(k), look = gaze ?? p?.m;
    if (this.foes.busy(k)) return;
    k.act = ACT.IDLE;
    if (!look) return;
    this.foes.turn(k, look.x, look.z, 2.5, dt);
    if (s.now < ai.next || !up.length) return;
    this.pace(k, up.length);
    const near = !gaze && this.last !== 'sweep' && up.some((q) => dist(q.m, k) < TREANT.sweep.near);
    if (near) return this.sweep(k);
    // nhắm lần lượt từng người, không chỉ người đứng gần
    const aim = gaze ?? (k.tauntUntil > s.now && p ? p.m : up[this.n % up.length].m);
    if (this.n++ % 2 === 0) this.rise(k, aim, gaze ? null : up); else this.lash(k, aim);
  }
  /** Quãng nghỉ sau đòn theo số người còn đứng, không theo `haste` chung: có người gục thì trùm chậm lại, người còn lại mới kịp cứu. */
  private pace(k: Foe, up: number): void {
    const s = this.s;
    k.ai.haste = ((up === 1 && s.size > 1 ? TREANT.alone : TREANT.rest[up - 1]) * LEVEL.bossCd[s.level] * hardOf('cd', s.chapter, s.level, s.size)) / ENEMIES.treant.cd;
  }
  private sweep(k: Foe): void {
    const W = TREANT.sweep, { delay } = this.foes.attack(k, 2, { shape: { k: 'circle', r: W.r }, x: k.x, z: k.z, delay: W.warn, dmg: W.dmg, push: W.push }, 0.5);
    this.last = 'sweep'; this.say(k, 'sweep', delay);
  }
  private lash(k: Foe, at: V2): void {
    const L = TREANT.lash, yaw = yawTo(k.x, k.z, at.x, at.z);
    k.yaw = yaw; this.last = 'lash';
    const { delay } = this.foes.attack(k, 1, { shape: { k: 'line', l: L.len, w: L.w }, x: k.x, z: k.z, yaw, delay: L.warn, dmg: L.dmg, push: 5 }, 0.5);
    this.say(k, 'lash', delay, { x: k.x + Math.sin(yaw) * L.len, z: k.z + Math.cos(yaw) * L.len });
  }
  /** up = những người còn bị nhắm thêm, null = mọi rễ đang hướng vào trống */
  private rise(k: Foe, at: V2, up: Player[] | null): void {
    const s = this.s, R = TREANT.rise;
    this.last = 'rise';
    const { delay } = this.foes.attack(k, 0, { shape: { k: 'circle', r: R.r }, x: at.x, z: at.z, delay: R.warn, dmg: R.dmg, stun: 0.3 }, 0.4);
    this.say(k, 'rise', delay, at);
    if (up) this.later = Array.from({ length: R.more[up.length - 1] }, (_, i) => ({ at: s.now + R.gap * (i + 1), id: up[(this.n + i) % up.length].id }));
  }
  private follow(k: Foe, id: number): void {
    const s = this.s, R = TREANT.rise, p = s.alive().find((q) => q.id === id);
    if (!p || helpless(k, s.now) || s.now < this.gazeUntil) return;
    const at = { x: p.m.x, z: p.m.z }, delay = R.warn * LEVEL.windup[s.level];
    s.tele({ kind: 'danger', shape: { k: 'circle', r: R.r }, ...at, delay, dmg: R.small, foe: k });
    this.say(k, 'rise', delay, at, 1);
  }

  resync(p: Player): void { for (const e of this.live.values()) this.s.evTo(p, e); }
}
