// Ông Ba Mươi (trùm Hang Cọp): rình quanh mép, vồ, vuốt kèm tiếng gầm vành khăn; nửa trận gọi Ma Trành; cùng đường thì vồ hai cú rồi thở dốc.
// Hết máu thì quỵ chứ không chết: nhóm chọn cứu hay giết (fate.ts), rồi diễn cảnh kết. Mọi lần đổi chỗ là chạy bộ hoặc cú nhảy có đường bay.
import { DT, LEVEL, MAX_FOES, TIGER, hardOf } from '../shared/config.ts';
import { leapAt } from '../shared/leap.ts';
import { ACT, EF } from '../shared/types.ts';
import type { FloorRoom, ObjDef, TigerAct, V2 } from '../shared/types.ts';
import { Ballot } from './fate.ts';
import { footing, helpless, visible } from './foes.ts';
import type { Fell } from './fell.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { BossPart, Foe, Sim } from './sim.ts';
import { inWay } from './tiger-wood.ts';
import type { Crash } from './tiger-wood.ts';
import type { Tranh } from './tranh.ts';
import { yawTo } from '../shared/shapes.ts';
import { touches } from '../shared/world.ts';

const INTRO = 2, T = TIGER;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
type Move = 'stalk' | 'growl' | 'pounce' | 'claw' | 'pant';
/** vòng báo của cú vồ thứ hai, đã hiện từ lúc cú đầu còn báo */
interface Mark { x: number; z: number; tid: number; at: number }

export class Tiger implements BossPart {
  king: Foe | null = null;
  private room: FloorRoom | null = null;
  private phase = 1;
  /** việc còn phải làm của vòng này, và giờ hết việc đang làm */ private todo: Move[] = []; private until = 0; private fresh = true;
  /** id người vừa bị vồ, người Ma Trành vừa chỉ */ private last = 0; private lured = 0;
  private turn = 1; private ring = true;
  /** cú vồ đang làm: nhắm đâu, vòng báo nổ lúc nào, vướng cây nào; `up` = đã bật */ private bound: { to: V2; tid: number; end: number; crash: Crash | null; up: boolean } | null = null;
  private next: Mark[] = []; private callAt = Infinity;
  private vote: Ballot | null = null;
  /** chỗ đứng cuối nhịp trước, và lúc đó có đang bay không */ private was: V2 | null = null; private aloft = false;
  /** cảnh kết: các bước theo giờ */ private scene: { at: number; fn: () => void }[] = [];
  private walk: { to: V2; pace: number; until: number; then: () => void } | null = null;
  private opened = false;
  private s: Sim; private foes: Foes; private tranh: Tranh; private trees: Fell;
  constructor(s: Sim, foes: Foes, tranh: Tranh, fell: Fell) { this.s = s; this.foes = foes; this.tranh = tranh; this.trees = fell; }

  private item(kind: ObjDef['kind'], room: number): ObjDef { return this.s.obj(this.s.floor.objs.find((o) => o.kind === kind && o.room === room)!.id); }
  private ev(what: TigerAct, dur: number, at: V2 = this.king!, pid?: number): void { this.s.ev({ k: 'tiger', what, id: this.king!.id, x: at.x, z: at.z, dur, pid }); }

  start(r: FloorRoom): void {
    const s = this.s, at = r.spots![0], k = this.foes.spawn('tiger', at.x, at.z, r.id);
    this.room = r; this.phase = 1; this.king = k; this.was = null; this.aloft = false;
    this.todo = []; this.next = []; this.last = this.lured = 0; this.fresh = this.ring = true; this.callAt = Infinity;
    k.hp = k.mhp *= T.hp[s.size - 1];
    k.spawn = s.now + INTRO; k.ai.next = 0; k.ai.kneel = true;
    // đáp đè lên người thì lách ra từ từ (6 m/giây), không trượt phắt đi
    k.ai.slide = 0.1;
    this.tranh.lured = (p) => { if (!this.king || this.vote) return false; this.lured = p.id; return true; };
    this.tranh.pick = () => this.prey();
    s.ev({ k: 'boss', id: k.id, what: 'intro', n: 1 });
  }

  tick(dt: number): void {
    if (!this.opened) this.settled();
    if (!this.room || !this.king) return;
    this.live(this.room, this.king, dt);
    if (this.king) this.steady(this.king);
  }
  private live(r: FloorRoom, k: Foe, dt: number): void {
    const s = this.s;
    if (this.vote) {
      const v = this.vote.tick(dt);
      if (v) this.decide(r, k, v.fate, v.by);
      return;
    }
    if (this.scene.length || this.walk) return this.play(k, dt);
    if (s.active !== r) return;
    if (k.hp <= 1) return this.fall(r, k);
    const phase = 1 + T.phases.filter((m) => k.hp <= k.mhp * m).length;
    // đang bay thì đáp xong mới sang đoạn
    if (phase > this.phase && !this.flying(k)) this.enter(k, r, phase);
    if (s.now >= this.callAt) this.beckon(r);
    this.wood(k);
    this.act(k, r, dt);
    if (k.leap && s.now < k.leap.t1) { const at = leapAt(k.leap, s.now); k.x = at.x; k.z = at.z; }
    const at = this.keep(r, k.x, k.z);
    k.x = at.x; k.z = at.z;
  }
  private flying(k: Foe): boolean { return !!k.leap && this.s.now < k.leap.t1; }
  private keep(r: FloorRoom, x: number, z: number): V2 {
    return { x: Math.min(r.x1 - T.margin, Math.max(r.x0 + T.margin, x)), z: Math.min(r.z1 - T.margin, Math.max(r.z0 + T.margin, z)) };
  }
  /** nhịp nghỉ theo số người, mức khó */
  private get pause(): number { const s = this.s; return T.stalk.sec[s.size - 1] * LEVEL.bossCd[s.level] * hardOf('cd', s.chapter, s.level, s.size) * (this.phase === 3 ? T.stalk.last : 1); }

  // ── Đánh ──
  private enter(k: Foe, r: FloorRoom, phase: number): void {
    const s = this.s;
    this.phase = phase; this.calm(k);
    s.ev({ k: 'boss', id: k.id, what: 'phase', n: phase });
    k.ai.state = 'rec'; k.ai.rec = 1.2; k.ai.until = s.now + 1.2;
    if (phase !== 2) return;
    this.beckon(r);
    this.summon('minion', T.call.minions, r);
  }
  /** Bỏ mọi việc đang làm. */
  private calm(k: Foe): void { this.s.cancel(k); k.ai.state = 'idle'; k.act = ACT.IDLE; k.frail = undefined; this.todo = []; this.next = []; this.bound = null; this.fresh = true; }
  private summon(kind: 'minion' | 'tranh', count: number, r: FloorRoom): void {
    const s = this.s, far = r.spots!.filter((a) => s.alive().every((p) => dist(p.m, a) > 6)), from = far.length ? far : r.spots!;
    for (let i = 0; i < count; i++) {
      let n = 0;
      for (const f of s.foes.values()) if (!f.dead && f.kind === 'minion') n++;
      if (s.foes.size >= MAX_FOES || (kind === 'minion' && n >= LEVEL.alive[s.level][s.size - 1])) return;
      const a = from[Math.floor(s.rand() * from.length)];
      this.foes.spawn(kind, a.x, a.z, r.id);
    }
  }
  private beckon(r: FloorRoom): void { this.callAt = Infinity; this.ev('call', 0.8); this.summon('tranh', 1, r); }

  /** Người đứng xa đồng đội nhất, trừ người vừa bị vồ; ai đang khiêu khích thì nhắm người đó. */
  private prey(but = 0): Player | null {
    const s = this.s, k = this.king!, up = visible(s.alive(), s.now);
    if (k.tauntUntil > s.now) { const t = up.find((p) => p.id === k.taunt && p.id !== but); if (t) return t; }
    const pool = up.filter((p) => p.id !== this.last && p.id !== but), list = pool.length ? pool : up.filter((p) => p.id !== but);
    let best: Player | null = null, bd = -1;
    for (const p of list) {
      const gap = up.length > 1 ? Math.min(...up.filter((q) => q !== p).map((q) => dist(p.m, q.m))) : 0;
      if (gap > bd) { bd = gap; best = p; }
    }
    return best;
  }
  private act(k: Foe, r: FloorRoom, dt: number): void {
    const s = this.s, ai = k.ai;
    k.vx = k.vz = 0;
    if (k.spawn > s.now || helpless(k, s.now)) {
      if (ai.state !== 'idle' || this.todo.length || this.next.length) this.calm(k);
      k.act = ACT.IDLE;
      return;
    }
    if (this.foes.busy(k)) return;
    k.act = ACT.IDLE;
    // cú thứ hai của cặp: vòng báo đã có sẵn, chỉ còn bật đi
    if (this.next.length) return this.spring(k, this.next.shift()!);
    if (!s.alive().length) return;
    // bị chỉ thì vồ ngay: bỏ phần rình, bỏ cú vuốt; lúc thở dốc thì không cắt, đó là lượt của người chơi
    if (this.lured && this.todo[0] === 'claw') this.todo = ['pounce', 'claw'];
    if (!this.todo.length) this.todo = this.phase === 3 ? ['stalk', 'growl', 'pounce', 'pounce', 'pant', 'claw'] : ['stalk', 'growl', 'pounce', ...Array<Move>(T.claw.n[s.size - 1]).fill('claw')];
    if (this.lured) while (this.todo[0] === 'stalk' || this.todo[0] === 'growl') { this.todo.shift(); this.fresh = true; }
    const done = this.step(this.todo[0], k, r, dt);
    this.fresh = false;
    if (done) { this.todo.shift(); this.fresh = true; }
  }
  /** Làm tiếp một việc, true = xong. */
  private step(m: Move, k: Foe, r: FloorRoom, dt: number): boolean {
    const s = this.s;
    if (m === 'stalk') return this.stalk(k, r, dt);
    if (m === 'growl') {
      const p = this.prey();
      if (this.fresh) { this.until = s.now + T.stalk.growl; this.ring = true; this.ev('growl', T.stalk.growl); }
      if (p) this.foes.turn(k, p.m.x, p.m.z, 9, dt);
      return s.now >= this.until;
    }
    if (m === 'pounce') { this.pounce(k); return true; }
    if (m === 'pant') {
      if (this.fresh) { this.until = s.now + T.last.pant; k.frail = T.last.mul; this.ring = true; this.ev('pant', T.last.pant); }
      if (s.now < this.until) return false;
      k.frail = undefined;
      return true;
    }
    return this.claw(k, dt);
  }
  /** Chạy ra mép rồi đi vòng quanh sân. Giờ rình tính từ lúc tới mép. */
  private stalk(k: Foe, r: FloorRoom, dt: number): boolean {
    const s = this.s, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, R = Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2 - T.stalk.rim, d = Math.hypot(k.x - cx, k.z - cz), rim = d > R - 1.5;
    if (this.fresh) { this.until = 0; this.callAgain(); if (s.rand() < 0.5) this.turn = -this.turn; }
    if (this.fresh || (rim && !this.until)) {
      if (rim) this.until = s.now + this.pause;
      this.ev('stalk', rim ? this.pause : 0);
    }
    // vướng đường quá lâu thì cũng vồ
    if (!rim && !this.until && s.now - (k.ai.out ??= s.now) > 2.5) this.until = s.now;
    if (this.until && s.now >= this.until) { k.ai.out = undefined; return true; }
    const a = Math.atan2(k.x - cx, k.z - cz) + this.turn * (rim ? 0.35 : 0.2), to = { x: cx + Math.sin(a) * R, z: cz + Math.cos(a) * R }, v = this.foes.path(k, to);
    this.foes.step(k, v.x, v.z, this.until ? T.stalk.pace : T.stalk.run, dt);
    this.foes.turn(k, k.x + k.vx, k.z + k.vz, 8, dt);
    return false;
  }
  /** Ma Trành chết thì hẹn giờ gọi con khác, chỉ ở đoạn 2. */
  private callAgain(): void {
    if (this.phase !== 2 || this.callAt !== Infinity) return;
    for (const f of this.s.foes.values()) if (f.kind === 'tranh' && !f.dead) return;
    this.callAt = this.s.now + T.call.again[this.s.size - 1];
  }
  private pounce(k: Foe): void {
    const s = this.s, P = T.pounce, who = s.alive().find((p) => p.id === this.lured) ?? this.prey();
    this.lured = 0;
    if (!who) return;
    this.last = who.id; this.ring = true;
    const windup = this.phase === 3 ? T.last.windup : P.windup, at = footing(s, k, who.m.x, who.m.z, k);
    k.yaw = yawTo(k.x, k.z, at.x, at.z);
    const { tid, delay } = this.foes.attack(k, 1, { shape: { k: 'circle', r: P.r }, x: at.x, z: at.z, delay: windup, dmg: P.dmg, push: P.push, then: () => this.land(k, at) }, P.rest * T.rest[s.size - 1]);
    this.leap(k, at, tid, delay);
    // hai vùng báo cùng lúc; đoạn cuối mỗi cú một vòng
    let from = at;
    for (let i = 1; i < P.marks[s.size - 1] && this.phase < 3; i++) {
      const q = this.prey(who.id);
      if (!q) break;
      const to = footing(s, k, q.m.x, q.m.z, from), t = delay + i * P.gap * LEVEL.windup[s.level];
      const id = s.tele({ kind: 'danger', shape: { k: 'circle', r: P.r }, x: to.x, z: to.z, delay: t, dmg: P.dmg, push: P.push, foe: k, then: () => this.land(k, to) });
      this.next.push({ ...to, tid: id, at: s.now + t });
      this.last = q.id; from = to;
    }
  }
  private land(k: Foe, at: V2): void { k.x = at.x; k.z = at.z; this.was = { x: at.x, z: at.z }; this.aloft = false; this.s.world.push(k, 0.9); }
  /** Bật sang vòng đã báo từ trước. */
  private spring(k: Foe, m: Mark): void {
    const s = this.s, left = m.at - s.now;
    if (left <= 0) return;
    k.yaw = yawTo(k.x, k.z, m.x, m.z);
    k.ai.state = 'wind'; k.ai.until = m.at; k.ai.rec = T.pounce.rest * T.rest[s.size - 1]; k.act = ACT.WINDUP;
    s.ev({ k: 'eatk', id: k.id, n: 1, dur: left });
    this.leap(k, m, m.tid, left);
  }
  /** Vồ tới `to`, nhưng đường bay vướng cây thì chỉ tới cây. */
  private leap(k: Foe, to: V2, tid: number, delay: number): void {
    const crash = inWay(this.s, k, to);
    this.bound = { to, tid, end: this.s.now + delay, crash, up: false };
    this.fly(k, crash?.stop ?? to, tid, delay - (crash ? T.wood.early : 0));
  }
  /** Lúc bật thì xem lại đường bay, vì cây có thể vừa đổ hay vừa mọc; tới cây thì đâm sầm vào: vòng báo tắt, cọp choáng, thân nằm vỡ. */
  private wood(k: Foe): void {
    const s = this.s, b = this.bound, l = k.leap;
    if (!b || !l || s.now < l.t0) return;
    if (!b.up) {
      b.up = true;
      const now = inWay(s, k, b.to);
      if (now?.o !== b.crash?.o || now?.stop.x !== b.crash?.stop.x || now?.stop.z !== b.crash?.stop.z) { b.crash = now; this.fly(k, now?.stop ?? b.to, b.tid, b.end - s.now - (now ? T.wood.early : 0)); }
    }
    if (s.now < k.leap!.t1) return;
    const c = b.crash;
    this.bound = null;
    if (!c) return;
    k.x = c.stop.x; k.z = c.stop.z; k.leap = undefined; this.was = { ...c.stop }; this.aloft = false;
    this.calm(k);
    k.stun = s.now + T.wood.stun;
    this.ev('crash', T.wood.stun, { x: c.o.st === 3 ? k.x + Math.sin(k.yaw) * T.wood.nose : c.o.x, z: c.o.st === 3 ? k.z + Math.cos(k.yaw) * T.wood.nose : c.o.z });
    this.trees.smash(c.o);
  }
  /** Chốt chỗ đứng cuối nhịp: cây đổ trúng hay mọc lên đúng chỗ, người chen vào, thứ gì đẩy thì cọp cũng lách ra từ từ chứ không bị dời phắt đi. Đã quỵ thì nằm yên, thân đè lên nó vỡ. */
  private steady(k: Foe): void {
    const s = this.s, l = k.leap, /* vừa đáp thì tính từ điểm đáp; bị choáng giữa đường bay thì từ chỗ đang bay */ w = this.aloft && l && s.now >= l.t1 ? { x: l.x, z: l.z } : this.was, down = !!(this.vote || this.scene.length || this.walk);
    this.aloft = !!k.leap && s.now >= k.leap.t0 - DT && s.now < k.leap.t1;
    if (down) { for (const o of s.world.solids) if (o.on && o.obj >= 0 && touches(o, k.x, k.z, 0.9)) this.trees.smash(s.obj(o.obj)); }
    else if (!this.aloft) s.world.push(k, 0.9);
    if (w && !this.aloft) {
      const d = dist(k, w), cap = T.slide * DT;
      if (d > cap) { k.x = w.x + ((k.x - w.x) * cap) / d; k.z = w.z + ((k.z - w.z) * cap) / d; }
    }
    this.was = { x: k.x, z: k.z };
  }
  private fly(k: Foe, to: V2, tid: number, delay: number): void {
    const s = this.s, P = T.pounce, d = dist(k, to), air = Math.min(delay * 0.75, P.fly[1], Math.max(P.fly[0], d / P.speed));
    k.kx = k.kz = 0;
    k.leap = { fx: k.x, fz: k.z, x: to.x, z: to.z, t0: s.now + delay - air, t1: s.now + delay, up: P.up + d * P.perM };
    s.ev({ k: 'leap', id: k.id, tid, ...k.leap });
  }
  /** Đuổi người gần nhất cho vào tầm rồi quật. Cú đầu sau mỗi lần vồ kèm tiếng gầm: an toàn là vòng ra sau lưng, hoặc chạy hẳn ra xa. */
  private claw(k: Foe, dt: number): boolean {
    const s = this.s, C = T.claw, R = T.roar;
    let p: Player | null = null;
    for (const q of visible(s.alive(), s.now)) if (!p || dist(q.m, k) < dist(p.m, k)) p = q;
    if (!p) return true;
    if (this.fresh) this.until = s.now + C.chase;
    const d = dist(p.m, k);
    this.foes.turn(k, p.m.x, p.m.z, 7, dt);
    if (d > C.r - 1 && s.now < this.until) { this.foes.go(k, p, 1, dt); return false; }
    // đuổi không kịp: cú đầu vẫn gầm, cú sau thì thôi
    if (d > C.r + 1 && !this.ring) return true;
    const ring = this.ring;
    this.ring = false;
    const yaw = (k.yaw = yawTo(k.x, k.z, p.m.x, p.m.z)), slow = LEVEL.windup[s.level], tail = (R.windup - C.windup) * slow;
    this.foes.attack(k, 0, {
      shape: { k: 'cone', r: C.r, a: C.a }, x: k.x, z: k.z, yaw, delay: C.windup, dmg: C.dmg, push: C.push,
      then: () => { if (ring) s.ev({ k: 'eatk', id: k.id, n: 2, dur: tail }); },
    }, C.rest * T.rest[s.size - 1] + (ring ? tail : 0));
    if (ring) s.tele({ kind: 'danger', shape: { k: 'ring', r0: R.r0, r1: R.r1 }, x: k.x, z: k.z, delay: R.windup * slow, dmg: R.dmg, foe: k });
    return true;
  }

  // ── Quỵ, chọn, cảnh kết ──
  private fall(r: FloorRoom, k: Foe): void {
    const s = this.s;
    this.calm(k); k.leap = undefined; k.hp = 1;
    k.wet = k.oiled = k.burn = k.frozen = k.mark = k.chill = k.stun = k.groggy = k.stagger = k.taunt = k.kx = k.kz = 0;
    k.ai.ward = k.ai.hold = true; k.ai.efx = EF.FELLED;
    for (const f of [...s.foes.values()]) if (f !== k && f.room === r.id) { s.cancel(f); s.foes.delete(f.id); }
    this.ev('fell', 1.5);
    const bone = this.item('bone', r.id), blade = this.item('blade', r.id), spots = this.sides(k);
    [bone, blade].forEach((o, i) => { o.x = spots[i].x; o.z = spots[i].z; s.setObj(o, 0, 0); });
    this.vote = new Ballot(s, bone, blade);
  }
  /** Hai bên đầu cọp; vướng vật cản thì xoay dần quanh nó cho cả hai cùng có chỗ đứng, không bao giờ sát nhau. */
  private sides(k: Foe): V2[] {
    const s = this.s, r = this.room!, D = T.vote.side;
    const ok = (p: V2) => p.x > r.x0 + 0.8 && p.x < r.x1 - 0.8 && p.z > r.z0 + 0.8 && p.z < r.z1 - 0.8 && s.world.free(p.x, p.z, 0.7);
    for (let i = 0; i < 24; i++) {
      const a = k.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12), pair = [-1, 1].map((d) => ({ x: k.x + Math.sin(a + (d * Math.PI) / 2) * D, z: k.z + Math.cos(a + (d * Math.PI) / 2) * D }));
      if (pair.every(ok)) return pair;
    }
    // góc hẹp: mỗi món tự tìm chỗ trống ở một phía
    return [-1, 1].map((d) => footing(s, k, k.x + Math.cos(k.yaw) * d * D, k.z - Math.sin(k.yaw) * d * D, k));
  }
  private decide(r: FloorRoom, k: Foe, fate: 'saved' | 'slain', by: Player | null): void {
    const s = this.s, now = s.now, bone = this.item('bone', r.id), blade = this.item('blade', r.id), at = (t: number, fn: () => void) => this.scene.push({ at: now + t, fn });
    s.ev(this.vote!.event(fate));
    this.vote = null; s.fate = fate;
    if (fate === 'slain') {
      s.setObj(bone, 2, 0); s.setObj(blade, 1, 0);
      this.ev('slay', 1, k, by?.id);
      at(1, () => { s.setObj(blade, 2, 0); this.ev('die', 2.4); });
      at(3, () => s.clear(r, 'clear'));
      at(4.4, () => this.gone(k));
      return;
    }
    s.setObj(blade, 2, 0); s.setObj(bone, 1, 0);
    this.ev('free', 1.3, k, by?.id);
    at(1.3, () => { s.setObj(bone, 2, 0); k.ai.efx = 0; this.ev('bow', 4); });
    at(3.6, () => s.clear(r, 'clear'));
    at(5.4, () => {
      const d = s.floor.wild!.sets.find((q) => q.kind === 'den')!, a = (d.r * Math.PI) / 180, front = { x: d.x + Math.sin(a) * 4.5, z: d.z + Math.cos(a) * 4.5 };
      this.walk = { to: front, pace: 0.75, until: s.now + 7, then: () => this.dig(r, k, d) };
    });
  }
  private dig(r: FloorRoom, k: Foe, den: V2): void {
    const s = this.s, chest = this.item('chest', r.id), at = s.now;
    k.yaw = yawTo(k.x, k.z, den.x, den.z);
    this.ev('dig', 0.9, chest);
    this.scene.push({ at: at + 0.9, fn: () => s.setObj(chest, 0) }, { at: at + 1.8, fn: () => {
      // mép phòng gần nhất không phải phía hang
      const out = [{ x: r.x0, z: k.z }, { x: r.x1, z: k.z }, { x: k.x, z: r.z0 }, { x: k.x, z: r.z1 }].filter((p) => dist(p, den) > dist(p, k)).sort((a, b) => dist(a, k) - dist(b, k))[0], to = this.keep(r, out.x, out.z);
      this.walk = { to, pace: 0.75, until: s.now + 5, then: () => { this.ev('leave', 1.4); this.scene.push({ at: s.now + 1.4, fn: () => this.gone(k) }); } };
    } });
  }
  private gone(k: Foe): void { this.s.foes.delete(k.id); this.king = null; this.room = null; this.scene = []; this.walk = null; }
  private play(k: Foe, dt: number): void {
    const s = this.s, w = this.walk;
    k.vx = k.vz = 0; k.act = ACT.IDLE;
    if (w) {
      if (dist(k, w.to) < 0.5 || s.now >= w.until) { this.walk = null; w.then(); return; }
      const v = this.foes.path(k, w.to);
      this.foes.step(k, v.x, v.z, w.pace, dt); this.foes.turn(k, k.x + k.vx, k.z + k.vz, 5, dt);
      return;
    }
    while (this.scene.length && s.now >= this.scene[0].at) this.scene.shift()!.fn();
  }
  /** Lượt dựng lại từ đầu tầng mà nhóm đã chọn rồi: cọp không còn ở đây, đã cứu thì hang mở sẵn. */
  private settled(): void {
    this.opened = true;
    const s = this.s, r = s.floor.rooms.find((q) => q.boss === 'tiger');
    if (!r || !s.fate || s.done.has(r.id)) return;
    s.done.add(r.id);
    const chest = this.item('chest', r.id);
    if (s.fate === 'saved' && chest.st === 2) s.setObj(chest, 0);
  }

  reset(r: FloorRoom): void {
    if (this.room !== r) return;
    this.king = null; this.room = null; this.vote = null; this.scene = []; this.walk = null;
    for (const kind of ['bone', 'blade'] as const) this.s.setObj(this.item(kind, r.id), 2, 0);
  }
  left(p: Player): void { this.vote?.drop(p); }
  resync(p: Player): void { if (this.vote) this.s.evTo(p, this.vote.event()); }
}
