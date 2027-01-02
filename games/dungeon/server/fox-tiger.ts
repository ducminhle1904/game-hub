// Món nợ với con cọp, lúc Hồ Tinh sang đoạn cuối, một lần mỗi trận. Nó hoá cả nhóm thành gà rồi lao tới ăn, và số phận của con cọp quyết định chuyện gì xảy ra tiếp.
// Cứu: cọp lao ra từ kiệu, chặn nó giữa không trung rồi ở lại đánh cùng. Giết: nó khoác tấm da cọp mà săn nhóm. Chưa từng gặp: một cú vồ rồi khói tan.
// Con cọp ở đây không phải trùm: không ăn đòn, không bị ngắm, không giữ phòng, không chắn đạn. Trùm chỉ gọi `start`, `tick`, `pin`, `burn`, `roar`, `won`, `clear`.
import { FOX, LEVEL } from '../shared/config.ts';
import { DEBT, spot } from '../shared/fox.ts';
import type { Hall } from '../shared/fox.ts';
import { leapAt } from '../shared/leap.ts';
import { isHen } from '../shared/smoke.ts';
import { angDiff, yawTo } from '../shared/shapes.ts';
import { ACT } from '../shared/types.ts';
import type { Fate, FoxAct, GameEvent, V2 } from '../shared/types.ts';
import { footing } from './foes.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import { pounceAt, springTo } from './pounce.ts';
import type { Foe, Sim } from './sim.ts';
import type { Smoke } from './smoke.ts';

const D = FOX.debt, T = FOX.turn, TIGER_BY = 4, FANG_BY = 5;
type Ev = Extract<GameEvent, { k: 'fox' }>;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
export interface DebtHost { readonly hall: Hall; /** đang hở */ readonly open: boolean; say(k: Foe, what: FoxAct, dur: number, at?: V2, n?: number, t?: number): Ev; bare(by: number, sec?: number): boolean; hop(k: Foe, to: V2, sec: number, face?: V2): void; /** chỗ thân đáp khi vồ vào `at` */ brink(k: Foe, at: V2): V2 }

export class Debt {
  /** đang diễn cảnh: trùm không tự làm gì */ busy = false; /** đang khoác da cọp */ cloaked = false;
  /** cọp đồng minh */ cat: Foe | null = null;
  private list: { at: number; fn: () => void }[] = []; /** cả nhóm là gà tới giờ này */ private hensUntil = 0;
  private biteAt = 0; private bite: { at: number } | null = null; private pinAt = 0; private glare = 0; private walk: V2 | null = null; private orbit = 1; /** vừa đáp, đứng yên tới giờ này */ private still = 0; /** quay về phía nhóm rồi cúi đầu */ private nod = false; private told: Ev | null = null; private hide: Ev | null = null;
  private s: Sim; private foes: Foes; private smoke: Smoke; private host: DebtHost;
  constructor(s: Sim, foes: Foes, smoke: Smoke, host: DebtHost) { this.s = s; this.foes = foes; this.smoke = smoke; this.host = host; }

  clear(): void { this.busy = this.cloaked = false; this.cat = this.bite = this.walk = null; this.list = []; this.risen.clear(); this.hensUntil = this.pinAt = this.glare = this.still = 0; this.nod = false; this.told = this.hide = null; }
  private after(t: number, fn: () => void): void { this.list.push({ at: this.s.now + t, fn }); this.list.sort((a, b) => a.at - b.at); }
  private tell(k: Foe, n: number, dur: number, at: V2 = k): void { this.told = this.host.say(k, 'debt', dur, at, n); }
  private stage(x: readonly number[]): V2 { return spot(this.host.hall, x[0], x[1]); }

  /** Trả về giờ sớm nhất trùm được ra đòn thường. */
  start(fate: Fate | undefined, k: Foe): number {
    const s = this.s, slow = LEVEL.windup[s.level];
    this.busy = true;
    // đứng hát ở phía đối diện nhóm: cú lao tới nhóm cắt ngang trước kiệu
    const h = this.host.hall, side = (this.crowd().x - h.cx) * h.s > 0 ? -1 : 1;
    this.host.hop(k, this.stage([side * D.stage[0], D.stage[1]]), D.wait, this.crowd());
    this.after(D.wait, () => this.tell(k, DEBT.sing, D.sing));
    this.after(D.wait + D.sing, () => {
      // từ đây tới lúc phép tan không ai đánh được, nên nó cũng không mất máu
      k.ai.ward = true; k.stun = k.frozen = k.groggy = k.stagger = k.lull = 0; this.hensUntil = Infinity; this.tell(k, DEBT.hens, 0); this.flock();
    });
    const t = D.wait + D.sing + 0.5;
    if (fate === 'slain') this.hunt(k, t, slow); else this.after(t, () => this.tell(k, DEBT.growl, D.growl));
    if (fate === 'saved') this.rescue(k, t + D.growl);
    if (!fate) this.after(t + D.growl, () => { const end = this.leap(k, 0); this.after(end + D.clear, () => this.finish(k)); });
    return Infinity;
  }
  /** Cả nhóm thành gà; ai đang gục thì đứng dậy thành gà. Gọi mỗi nhịp để người vừa vào lại hay vừa đáp xuống cũng thành gà. */
  private flock(): void {
    const s = this.s;
    for (const p of s.all()) {
      if (p.awaySince) continue;
      if (p.life !== 'up' && p.life !== 'shade' && !this.risen.has(p.id)) { this.risen.add(p.id); s.standUp(p, D.up, null); }
      if (!p.active || (isHen(p.m) && p.m.hen! > 1)) continue;
      p.henAt = -99; this.smoke.hero(p, 20);
    }
  }
  /** ai đã được dựng dậy trong cảnh: gục lần nữa là gục thật */ private risen = new Set<number>();
  private finish(k: Foe, open = 0): void {
    const s = this.s;
    this.busy = false; this.hensUntil = 0; this.risen.clear(); k.ai.ward = false; k.ai.state = 'idle'; k.ai.next = s.now + 1;
    for (const p of s.party()) if (isHen(p.m)) { p.m.hen = 1e-3; p.henAt = s.now; }
    this.tell(k, DEBT.done, 0); this.told = null;
    if (open) this.host.bare(this.cloaked ? FANG_BY : TIGER_BY, open);
  }
  /** Lao tới ăn người thứ i; trả giây tới lúc đáp. */
  private leap(k: Foe, i: number): number {
    const s = this.s, up = s.alive(), who = up[i % (up.length || 1)];
    if (!who) return 0;
    const yaw = k.yaw, at = footing(s, k, who.m.x, who.m.z, k), { tid, delay } = pounceAt(this.foes, k, at, { windup: D.lunge, rest: FOX.pounce.rest, hit: FOX.pounce });
    springTo(s, k, this.host.brink(k, at), tid, delay, D.soar); k.yaw = yaw; this.tell(k, DEBT.lunge, delay, at);
    return delay;
  }

  // ── Đã cứu ──
  private rescue(k: Foe, t: number): void {
    const s = this.s;
    this.after(t, () => {
      const from = { x: k.x, z: k.z }, yaw = k.yaw, h = this.host.hall, mid0 = this.crowd(), l = dist(mid0, from) || 1, far = Math.min(10, Math.max(6, l));
      const at = footing(s, k, from.x + ((mid0.x - from.x) / l) * far, from.z + ((mid0.z - from.z) / l) * far, k), { tid, delay } = pounceAt(this.foes, k, at, { windup: D.lunge, rest: 0.4, hit: FOX.pounce });
      springTo(s, k, at, tid, delay, D.soar); k.yaw = yaw; this.tell(k, DEBT.lunge, delay, at);
      // húc vào sườn nó lúc nó đã qua đỉnh đường bay, sắp bổ xuống nhóm
      const j = k.leap!, mid = j.t0 + (j.t1 - j.t0) * D.meet, hit = leapAt(j, mid), door = spot(h, D.dais[0], D.dais[1] + 2.4), d = dist(hit, door) || 1, push = { x: (hit.x - door.x) / d, z: (hit.z - door.z) / d }, touch = { x: hit.x - push.x * D.bump, z: hit.z - push.z * D.bump }, up0 = mid - D.dash;
      this.after(up0 - s.now, () => {
        const c = this.enter(door, hit);
        // điểm chạm nằm ở nửa đường của cung này
        c.leap = { fx: door.x, fz: door.z, x: 2 * touch.x - door.x, z: 2 * touch.z - door.z, t0: up0, t1: up0 + D.dash * 2, up: hit.y };
        s.ev({ k: 'eatk', id: c.id, n: 1, dur: D.dash }); s.ev({ k: 'leap', id: c.id, tid: -1, ...c.leap });
        this.tell(k, DEBT.burst, D.dash, hit);
        this.after(D.dash, () => this.slam(k, c, hit, touch, push));
      });
    });
  }
  /** giữa nhóm */
  private crowd(): V2 { const up = this.s.alive(), n = up.length; return n ? { x: up.reduce((a, p) => a + p.m.x, 0) / n, z: up.reduce((a, p) => a + p.m.z, 0) / n } : spot(this.host.hall, 0, 6); }
  /** Va nhau giữa không trung: cáo văng đi theo hướng húc, cọp đáp xuống ngay chỗ nó vừa ở. */
  private slam(k: Foe, c: Foe, hit: V2 & { y: number }, touch: V2, push: V2): void {
    const s = this.s, land = footing(s, k, hit.x + push.x * D.fall, hit.z + push.z * D.fall, hit), to = footing(s, c, hit.x, hit.z, hit);
    // nửa sau của một cung có đỉnh ở điểm va nhau
    const drop = (f: Foe, from: V2, a: V2, sec: number) => { f.leap = { fx: 2 * from.x - a.x, fz: 2 * from.z - a.z, x: a.x, z: a.z, t0: s.now - sec, t1: s.now + sec, up: hit.y }; s.ev({ k: 'leap', id: f.id, tid: -1, ...f.leap }); };
    s.cancel(k);
    this.finish(k); this.host.bare(TIGER_BY);
    k.yaw = yawTo(land.x, land.z, hit.x, hit.z); drop(k, hit, land, 0.45); drop(c, touch, to, 0.35);
    c.ai.face = { x: land.x, z: land.z }; this.biteAt = s.now + D.ally.every; this.orbit = s.rand() < 0.5 ? 1 : -1;
    // đứng gầm vào mặt nó một hơi rồi mới lui ra rìa
    this.glare = s.now + 2.2; this.after(0.5, () => s.ev({ k: 'tiger', what: 'growl', id: c.id, x: land.x, z: land.z, dur: 1.4 }));
  }
  private enter(at: V2, face: V2): Foe {
    const c = (this.cat = this.foes.spawn('tiger', at.x, at.z, this.host.hall.room.id, true));
    c.spawn = 0; c.yaw = yawTo(at.x, at.z, face.x, face.z); c.immune = c.ai.ward = c.ai.hold = c.ai.air = true;
    return c;
  }
  /** Cáo vừa co nhỏ: cọp lao vào ghì. Trả số giây hở thêm. */
  pin(k: Foe): number {
    const c = this.cat;
    if (!c) return 0;
    this.spring(c, k); this.pinAt = this.s.now + 0.6; this.bite = null;
    return D.hold;
  }
  get pinned(): boolean { return !!this.pinAt && this.host.open; }
  /** nhảy tới sát cáo, phía gần mình */
  private spring(c: Foe, k: Foe): void {
    const s = this.s, l = dist(c, k) || 1, at = footing(s, c, k.x + ((c.x - k.x) / l) * 1.7, k.z + ((c.z - k.z) / l) * 1.7, c);
    s.ev({ k: 'eatk', id: c.id, n: 1, dur: D.ally.fly }); springTo(s, c, at, -1, D.ally.fly);
  }

  tick(dt: number): void {
    const s = this.s;
    if (this.hensUntil > s.now) this.flock();
    while (this.list.length && s.now >= this.list[0].at - 1e-6) this.list.shift()!.fn();
    const c = this.cat;
    if (!c) return;
    c.vx = c.vz = 0; c.act = ACT.IDLE;
    if (c.leap) {
      const at = leapAt(c.leap, s.now), over = s.now >= c.leap.t1;
      c.x = at.x; c.z = at.z;
      const k = this.king();
      if (k && s.now >= c.leap.t0) this.foes.turn(c, k.x, k.z, T.air, dt);
      if (!over) return;
      c.leap = undefined; this.still = s.now + D.ally.land;
    }
    this.ally(c, dt);
  }
  private king(): Foe | undefined { for (const f of this.s.foes.values()) if (f.kind === 'fox') return f; return undefined; }
  private ally(c: Foe, dt: number): void {
    const s = this.s, k = this.king(), A = D.ally, h = this.host.hall, now = s.now;
    if (this.walk) {
      if (dist(c, this.walk) < 0.6) { this.walk = null; return; }
      const v = this.foes.path(c, this.walk); this.foes.step(c, v.x, v.z, A.pace, dt); this.foes.turn(c, c.x + c.vx, c.z + c.vz, 5, dt);
      return;
    }
    if (now < this.still && !this.bite) return;
    if (this.nod) { const q = this.crowd(); this.foes.turn(c, q.x, q.z, T.stand, dt); if (Math.abs(angDiff(yawTo(c.x, c.z, q.x, q.z), c.yaw)) < 0.12) { this.nod = false; c.ai.face = { x: c.x + Math.sin(c.yaw), z: c.z + Math.cos(c.yaw) }; this.told = this.host.say(c, 'debt', 4, c, DEBT.bow); } return; }
    if (!k || k.ai.ward) { const f = k ?? c.ai.face; if (f) this.foes.turn(c, f.x, f.z, T.stand, dt); return; }
    // đang gầm thì đứng yên, quay xong mới gầm
    if (now < this.glare) return;
    if (this.pinAt) { if (this.host.open) { this.foes.turn(c, k.x, k.z, T.stand, dt); return; } this.pinAt = 0; }
    if (this.bite) {
      if (now < this.bite.at) return;
      // gầm gừ xong mới vồ; đáp xuống thì cắn
      if (!c.ai.sprung) { c.ai.sprung = true; this.bite.at = now + A.fly; this.spring(c, k); return; }
      c.ai.sprung = false; this.bite = null; this.biteAt = now + A.every;
      if (dist(c, k) < k.r + 2.6) { s.hurtFoe(k, { by: null, dmg: (A.bite * k.mhp) / (k.frail || 1), chained: true, heavy: true }); }
      return;
    }
    if (now >= this.biteAt && !(k.leap && now < k.leap.t1) && k.ai.state !== 'wind') { if (Math.abs(angDiff(yawTo(c.x, c.z, k.x, k.z), c.yaw)) > 0.6) { this.foes.turn(c, k.x, k.z, T.stand, dt); return; } this.bite = { at: now + A.warn }; c.ai.sprung = false; s.ev({ k: 'tiger', what: 'growl', id: c.id, x: k.x, z: k.z, dur: A.warn }); return; }
    // giữ rìa sân, đi vòng chậm
    const a = Math.atan2((c.x - h.cx) / A.x, (c.z - h.cz - h.f * 2) / A.z) + this.orbit * 0.35, to = { x: h.cx + Math.sin(a) * A.x, z: h.cz + h.f * 2 + Math.cos(a) * A.z };
    if (dist(to, k) < 3.5) this.orbit = -this.orbit;
    const v = this.foes.path(c, to); this.foes.step(c, v.x, v.z, A.pace, dt); this.foes.turn(c, c.x + c.vx, c.z + c.vz, 5, dt);
  }

  // ── Đã giết ──
  private hunt(k: Foe, t: number, slow: number): void {
    this.after(t, () => { this.cloaked = true; this.tell(k, DEBT.cloak, D.cloak); });
    this.after(t + D.cloak, () => this.roar(k));
    const gap = D.lunge * slow + FOX.pounce.rest, from = t + D.cloak + D.ring.warn * slow + 0.5;
    for (let i = 0; i < D.pounces; i++) this.after(from + i * gap, () => this.leap(k, i));
    const end = from + D.pounces * gap;
    this.after(end, () => this.tell(k, DEBT.fang, D.flare));
    this.after(end + D.flare, () => this.finish(k, D.daze));
  }
  /** Gầm vành khăn: sát nó hay ra xa đều thoát. */
  roar(k: Foe): void {
    const R = D.ring, { delay } = this.foes.attack(k, 0, { shape: { k: 'ring', r0: R.r0, r1: R.r1 }, x: k.x, z: k.z, delay: R.warn, dmg: R.dmg }, 0.4);
    this.host.say(k, 'ring', delay);
  }
  /** Khói đầu tiên đốt rụng tấm da. */
  burn(k: Foe): void { if (!this.cloaked) return; this.cloaked = false; this.hide = this.host.say(k, 'hide', 1, { x: k.x, z: k.z }); }

  // ── Hạ xong ──
  /** Cọp nhìn theo con cáo nhỏ nhưng không đuổi, rồi quay lại cúi đầu trước nhóm. */
  won(k: Foe): void {
    const s = this.s, c = this.cat;
    this.list = []; this.hensUntil = 0; this.bite = null; this.pinAt = 0;
    if (!c) return;
    c.ai.face = { x: this.host.hall.out.x, z: this.host.hall.out.z };
    this.tell(k, DEBT.watch, 3);
    this.after(3.2, () => {
      const m = this.crowd(), l = dist(m, c) || 1;
      const far = Math.abs(l - D.bow) > 0.8, to = far ? footing(s, c, m.x + ((c.x - m.x) / l) * D.bow, m.z + ((c.z - m.z) / l) * D.bow, c) : c;
      if (far) this.walk = to;
      this.after(far ? Math.min(6, dist(to, c) / 2.9) + 0.3 : 0.5, () => { this.walk = null; this.nod = true; });
    });
  }
  resync(p: Player): void {
    const s = this.s, k = this.king();
    if (this.told) s.evTo(p, this.told);
    if (k && this.cloaked && this.told?.n !== DEBT.cloak) s.evTo(p, { k: 'fox', what: 'debt', id: k.id, x: k.x, z: k.z, t: s.now - 9, dur: D.cloak, n: DEBT.cloak });
    // cọp đã ra khỏi kiệu từ trước: rèm đã rách, không diễn lại
    if (this.cat && this.told?.n !== DEBT.burst) s.evTo(p, { k: 'fox', what: 'debt', id: this.cat.id, x: this.cat.x, z: this.cat.z, t: s.now - 9, dur: D.dash, n: DEBT.burst });
    if (this.hide) s.evTo(p, this.hide);
  }
}
