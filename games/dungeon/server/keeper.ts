// Kẻ Dắt Hồn (trùm Bến Hồn): rung chuông và tay xương, chia bốn cái bóng, đòi đèn. Luật sáng do server/lantern.ts áp: ngoài đèn hắn không mất máu.
// Bóng giả là quái cùng loại, cùng số liệu với con thật; chỉ khi đèn đủ gần con thật mới có bit EF.SHADOW.
import { DT, LANTERN, LEVEL, MAX_FOES, MOVE } from '../shared/config.ts';
import { leapAt } from '../shared/leap.ts';
import { yawTo } from '../shared/shapes.ts';
import { ACT, EF } from '../shared/types.ts';
import type { FloorRoom, GameEvent, V2 } from '../shared/types.ts';
import { helpless } from './foes.ts';
import type { Foes } from './foes.ts';
import type { Lantern } from './lantern.ts';
import type { Player } from './player.ts';
import type { BossPart, Foe, Sim } from './sim.ts';

const INTRO = 2, K = LANTERN.keeper;
/** bóng giả giữ máu gấp ngần này: cùng phần nghìn với con thật mà không đòn nào hạ được. Luỹ thừa của 2 nên chia ra không lệch */
const HUSK = 1024;
type What = Extract<GameEvent, { k: 'keeper' }>['what'];
/** dồn vào giữa, lướt ra cột, đứng chờ, rung chuông trước khi đổi chỗ */
type Step = 'gather' | 'fan' | 'wait' | 'ring';
interface Split { step: Step; t0: number; t1: number; to: Map<Foe, V2>; hp: number; /** đã nhân bóng chưa */ made: boolean }
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export class Keeper implements BossPart {
  private king: Foe | null = null;
  private room: FloorRoom | null = null;
  private phase = 1; private n = 0;
  private split: Split | null = null;
  /** con thật và bóng giả đang đứng, thứ tự ngẫu nhiên */ private figures: Foe[] = [];
  private splitAt = 0; private callAt = 0;
  /** những bàn tay còn chờ trồi: giờ và người bị nhắm */ private later: { at: number; id: number }[] = [];
  /** id người vừa khiêng đèn */ private holder = 0;
  private turnUntil = 0; private bendUntil = 0; private idle = 0;
  private s: Sim; private foes: Foes; private lantern: Lantern;
  constructor(s: Sim, foes: Foes, lantern: Lantern) { this.s = s; this.foes = foes; this.lantern = lantern; }

  start(r: FloorRoom): void {
    const s = this.s, at = r.spots![0];
    this.room = r; this.phase = 1; this.n = 0; this.split = null; this.figures = []; this.later = [];
    this.holder = 0; this.turnUntil = this.bendUntil = this.idle = 0;
    const k = this.foes.spawn('keeper', at.x, at.z, r.id);
    k.spawn = s.now + INTRO; k.ai.next = s.now + INTRO + 0.8;
    this.callAt = s.now + INTRO + K.callAt;
    this.king = k;
    s.ev({ k: 'boss', id: k.id, what: 'intro', n: 1 });
  }

  tick(dt: number): void {
    const s = this.s, r = this.room, k = this.king;
    if (!r || !k || s.active !== r) return;
    if (k.dead) {
      s.ev({ k: 'boss', id: k.id, what: 'dead', n: this.phase });
      this.foes.clearRoom(r.id);
      this.king = null; this.room = null;
      s.clear(r, 'clear');
      return;
    }
    if (this.phase === 1 && k.hp <= k.mhp * K.phases[0]) { this.next(k, 2); this.divide(k); }
    if (this.phase === 1 && this.callAt && s.now >= this.callAt) { this.callAt = 0; this.call(k, r); }
    while (this.later.length && s.now >= this.later[0].at) this.follow(k, this.later.shift()!.id);
    if (this.split) this.apart(k, r, this.split);
    else {
      // đoạn 3 chờ hắn hết choáng của cú tìm ra
      if (this.phase === 2 && k.hp <= k.mhp * K.phases[1]) { this.next(k, 3); this.call(k, r); }
      this.act(k, r, dt);
      if (this.phase === 2 && !this.split && s.now >= this.splitAt && !this.foes.busy(k) && !helpless(k, s.now)) this.divide(k);
    }
    if (k.leap && s.now < k.leap.t1) { const at = leapAt(k.leap, s.now); k.x = at.x; k.z = at.z; }
    const m = K.margin;
    for (const f of this.split ? this.figures : [k]) { f.x = Math.min(r.x1 - m, Math.max(r.x0 + m, f.x)); f.z = Math.min(r.z1 - m, Math.max(r.z0 + m, f.z)); }
  }
  private say(k: Foe, what: What, dur: number, at: V2 = k): void { this.s.ev({ k: 'keeper', what, id: k.id, x: at.x, z: at.z, dur }); }
  private next(k: Foe, phase: number): void {
    this.phase = phase; this.n = 0; this.calm(k);
    this.s.ev({ k: 'boss', id: k.id, what: 'phase', n: phase });
  }
  /** Bỏ mọi việc đang làm. */
  private calm(k: Foe): void {
    this.s.cancel(k); k.ai.state = 'idle'; k.act = ACT.IDLE; k.frail = k.back = undefined; k.ai.efx = 0;
    this.later = []; this.turnUntil = this.bendUntil = this.idle = 0;
  }
  private call(k: Foe, r: FloorRoom): void {
    const s = this.s, far = r.spots!.slice(1).filter((a) => s.alive().every((p) => dist(p.m, a) > 6));
    const from = far.length ? far : r.spots!;
    for (let i = 0; i < K.call; i++) {
      let n = 0;
      for (const f of s.foes.values()) if (!f.dead && f.kind === 'minion') n++;
      if (s.foes.size >= MAX_FOES || n >= LEVEL.alive[s.level][s.size - 1]) break;
      const a = from[Math.floor(s.rand() * from.length)];
      this.foes.spawn('minion', a.x, a.z, r.id);
    }
    this.say(k, 'call', 0.8);
  }

  // ── Chia bóng ──
  private divide(k: Foe): void {
    this.calm(k);
    // hold: chồng nhau giữa phòng mà không bị phần chen lấn của Foes đẩy ra
    k.leap = undefined; k.ai.ward = k.ai.hold = true; this.figures = [k];
    this.split = { step: 'gather', t0: this.s.now, t1: 0, to: new Map(), hp: k.hp, made: false };
  }
  private center(): V2 { const r = this.room!; return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }; }
  /** Đủ bóng giả (một người thì ba hình, còn lại bốn), xoá mọi dấu vết riêng của con thật, đánh lại số theo thứ tự ngẫu nhiên. */
  private multiply(k: Foe, r: FloorRoom): void {
    const s = this.s, n = s.party().filter((p) => !p.awaySince).length === 1 ? 3 : 4;
    k.wet = k.oiled = k.burn = k.frozen = k.mark = k.chill = k.stun = k.groggy = k.stagger = k.taunt = k.kx = k.kz = 0;
    k.yaw = 0;
    while (this.figures.length < n && s.foes.size < MAX_FOES) {
      const f = this.foes.spawn('keeper', k.x, k.z, r.id, true);
      f.spawn = 0; f.yaw = 0; f.mhp = k.mhp * HUSK; f.hp = f.ai.hp = k.hp * HUSK; f.ai.ward = f.ai.hold = true;
      this.figures.push(f);
    }
    this.shuffle(this.figures);
    for (const f of this.figures) this.foes.renumber(f);
  }
  private shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.s.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  private apart(k: Foe, r: FloorRoom, z: Split): void {
    const s = this.s, C = K.split, c = this.center();
    if (z.step === 'gather') {
      let far = 0;
      for (const f of this.figures) {
        const d = dist(f, c), v = Math.min(d, C.gather * DT);
        if (d > 1e-6) { f.x += ((c.x - f.x) / d) * v; f.z += ((c.z - f.z) / d) * v; }
        f.act = ACT.MOVE; far = Math.max(far, d - v);
      }
      if (far > 0.05) return;
      for (const f of this.figures) { f.x = c.x; f.z = c.z; }
      if (!z.made) { z.made = true; this.multiply(k, r); }
      const posts = s.floor.objs.filter((o) => o.kind === 'hook' && o.room === r.id).map((o) => {
        const d = dist(o, c) || 1;
        return { x: o.x + ((c.x - o.x) / d) * C.post, z: o.z + ((c.z - o.z) / d) * C.post };
      });
      this.shuffle(posts);
      z.step = 'fan'; z.t0 = s.now; z.t1 = s.now + C.glide; z.to = new Map(this.figures.map((f, i) => [f, posts[i]]));
      for (const f of this.figures) this.say(f, 'split', C.glide);
      return;
    }
    if (z.step === 'fan') {
      const u = Math.min(1, (s.now - z.t0) / C.glide), e = u * u * (3 - 2 * u);
      for (const f of this.figures) { const to = z.to.get(f)!; f.x = c.x + (to.x - c.x) * e; f.z = c.z + (to.z - c.z) * e; f.yaw = yawTo(to.x, to.z, c.x, c.z); f.act = ACT.MOVE; }
      if (u < 1) return;
      z.step = 'wait'; z.t1 = s.now + C.limit; z.hp = k.hp;
      for (const f of this.figures) { f.ai.ward = false; f.act = ACT.IDLE; }
      return;
    }
    // đứng yên ở cột, người hay quái chen cũng không xê
    for (const f of this.figures) { const to = z.to.get(f)!; f.x = to.x; f.z = to.z; }
    k.ai.efx = s.lit(k.x, k.z) && s.lamp!.r > 0 ? EF.SHADOW : 0;
    if (z.step === 'wait') {
      if (k.hp < z.hp) return this.found(k);
      for (const f of this.figures) if (f !== k && !f.ai.burst && f.hp < f.ai.hp) this.burst(f);
      if (s.now < z.t1) return;
      // không ai tìm ra: mọi hình cùng lắc chuông (không đòn nào ăn), sóng toả từ con thật
      for (const f of this.figures) if (!f.ai.burst) { f.ai.ward = true; f.act = ACT.WINDUP; this.say(f, 'ring', K.ring.windup * LEVEL.windup[s.level]); }
      z.step = 'ring'; z.t1 = s.now + K.ring.windup * LEVEL.windup[s.level];
      this.wave(k);
      return;
    }
    if (s.now < z.t1) return;
    for (const f of this.figures) f.ai.ward = true;
    k.ai.efx = 0; z.step = 'gather';
  }
  private burst(f: Foe): void {
    const s = this.s, B = K.burst, delay = B.windup * LEVEL.windup[s.level];
    f.ai.burst = true; f.ai.ward = true; f.act = ACT.WINDUP;
    this.say(f, 'burst', delay);
    s.tele({ kind: 'danger', shape: { k: 'circle', r: B.r }, x: f.x, z: f.z, delay, dmg: B.dmg, push: 7, foe: f, then: () => { this.drop(f); this.figures = this.figures.filter((q) => q !== f); } });
  }
  private drop(f: Foe): void { this.s.cancel(f); this.s.foes.delete(f.id); }
  private found(k: Foe): void {
    const s = this.s, sec = K.split.stun;
    for (const f of this.figures) if (f !== k) this.drop(f);
    this.figures = []; this.split = null;
    k.ai.ward = k.ai.hold = false; k.ai.efx = 0; k.act = ACT.IDLE; k.stun = s.now + sec;
    this.splitAt = s.now + sec + K.split.rest; k.ai.next = s.now + sec + 0.6;
    this.say(k, 'found', sec);
    s.ev({ k: 'stagger', id: k.id, dur: sec });
  }

  // ── Ra đòn ──
  private act(k: Foe, r: FloorRoom, dt: number): void {
    const s = this.s, ai = k.ai;
    k.vx = k.vz = 0;
    if (k.spawn > s.now || helpless(k, s.now)) {
      if (ai.state !== 'idle' || this.bendUntil || this.turnUntil) this.calm(k);
      k.act = ACT.IDLE;
      return;
    }
    if (this.bendUntil) return this.bend(k);
    let p: Player | null = null, bd = Infinity;
    for (const q of s.alive()) {
      const d = q.id === k.taunt && k.tauntUntil > s.now ? -1 : dist(q.m, k);
      if (d < bd) { bd = d; p = q; }
    }
    const lamp = s.lamp!, holder = this.phase === 3 ? this.holding() : null;
    if (holder) {
      this.idle = 0;
      if (this.holder && this.holder !== holder.id) { this.calm(k); this.turnUntil = s.now + K.turn.sec; k.back = K.turn.mul; k.ai.efx = EF.OPEN; this.say(k, 'turn', K.turn.sec); }
      this.holder = holder.id;
    } else if (this.phase === 3 && lamp.r > 0) this.idle += dt;
    else this.idle = 0;
    if (this.turnUntil) {
      if (holder) this.foes.turn(k, holder.m.x, holder.m.z, 4, dt);
      k.act = ACT.IDLE;
      if (s.now < this.turnUntil) return;
      this.turnUntil = 0; k.back = undefined; k.ai.efx = 0;
    }
    if (this.foes.busy(k)) return;
    k.act = ACT.IDLE;
    // đèn bỏ không: hắn đi tới đòi, không đánh gì trên đường
    if (this.idle > K.bend.idle) {
      if (dist(k, lamp) > K.bend.reach) { const v = this.foes.path(k, lamp); this.foes.step(k, v.x, v.z, 1, dt); return; }
      this.bendUntil = s.now + K.bend.sec; k.yaw = yawTo(k.x, k.z, lamp.x, lamp.z);
      // trạng thái 'revive' của xương phép: đòn nặng ngắt được (foes.onHit)
      ai.state = 'revive'; k.act = ACT.CAST; k.frail = K.bend.mul; ai.efx = EF.OPEN;
      this.say(k, 'bend', K.bend.sec);
      return;
    }
    const q = holder ?? p;
    if (!q) return;
    const d = dist(q.m, k), ready = s.now >= ai.next;
    this.foes.turn(k, q.m.x, q.m.z, 5, dt);
    if (ready && holder && d <= K.grab.len) return this.grab(k, r, holder);
    if (ready && !holder && d <= K.ring.r1) return this.n++ % 3 === 0 ? this.ring(k) : this.hand(k, q);
    if (d > (holder ? 2 : 4)) this.foes.go(k, q, 1, dt);
  }
  private holding(): Player | null {
    const o = this.s.floor.objs.find((q) => q.kind === 'lantern')!;
    return this.s.obj(o.id).st === 1 ? this.s.alive().find((p) => p.carry === o.id) ?? null : null;
  }
  private bend(k: Foe): void {
    const s = this.s, lamp = s.lamp!;
    // đòn nặng ngắt, hoặc người chơi nhấc đèn đi mất
    const cut = k.ai.state !== 'revive' || lamp.r === 0 || !!this.holding() || dist(k, lamp) > K.bend.reach + 1;
    if (!cut && s.now < this.bendUntil) { k.act = ACT.CAST; return; }
    if (!cut) { this.lantern.snatch(K.bend.out); this.say(k, 'got', 0.8); }
    this.bendUntil = this.idle = 0; k.frail = undefined; k.ai.efx = 0; k.ai.state = 'idle'; k.act = ACT.IDLE;
    k.ai.next = s.now + 1;
  }
  /** vòng sóng quanh hắn lúc đang chia bóng (đòn thường thì đi qua `ring`), sát hắn là an toàn */
  private wave(k: Foe): void {
    const s = this.s, R = K.ring;
    s.tele({ kind: 'danger', shape: { k: 'ring', r0: R.r0, r1: R.r1 }, x: k.x, z: k.z, delay: R.windup * LEVEL.windup[s.level], dmg: R.dmg, push: 6, foe: k });
  }
  private ring(k: Foe): void {
    const R = K.ring, { delay } = this.foes.attack(k, 0, { shape: { k: 'ring', r0: R.r0, r1: R.r1 }, x: k.x, z: k.z, delay: R.windup, dmg: R.dmg, push: 6 }, 0.8 * this.pause());
    this.say(k, 'ring', delay);
    // ba bốn người: đang chạy vào sát hắn thì đất dưới chân cũng trồi tay
    if (this.s.size >= 3) this.reachFor(null);
  }
  private hand(k: Foe, p: Player): void {
    const H = K.hand, at = { x: p.m.x, z: p.m.z };
    const { delay } = this.foes.attack(k, 1, { shape: { k: 'circle', r: H.r }, x: at.x, z: at.z, delay: H.windup, dmg: H.dmg, stun: 0.3 }, 0.6 * this.pause());
    this.say(k, 'hand', delay, at);
    this.reachFor(p);
  }
  /** nhóm đông thì quãng nghỉ sau đòn ngắn lại */
  private pause(): number { return K.group.rest[this.s.size - 1]; }
  /** đặt lịch thêm tay dưới chân những người khác `p`, mỗi người một bàn, cách nhau theo `group.gap` */
  private reachFor(p: Player | null): void {
    const s = this.s, others = this.shuffle(s.alive().filter((q) => q !== p));
    this.later = others.slice(0, K.group.hands[s.size - 1]).map((q, i) => ({ at: s.now + K.group.gap[s.size - 1] * (i + 1), id: q.id }));
  }
  private follow(k: Foe, id: number): void {
    const s = this.s, H = K.hand, p = s.alive().find((q) => q.id === id);
    if (!p || helpless(k, s.now)) return;
    const at = { x: p.m.x, z: p.m.z }, delay = H.windup * LEVEL.windup[s.level];
    s.tele({ kind: 'danger', shape: { k: 'circle', r: H.r }, x: at.x, z: at.z, delay, dmg: H.dmg, stun: 0.3, foe: k });
    this.say(k, 'hand', delay, at);
  }
  private grab(k: Foe, r: FloorRoom, p: Player): void {
    const s = this.s, G = K.grab, yaw = yawTo(k.x, k.z, p.m.x, p.m.z), dx = Math.sin(yaw), dz = Math.cos(yaw);
    let len = s.world.ray(k.x, k.z, dx, dz, Math.min(G.len, dist(k, p.m) + 1.5), 0.8);
    for (const [at, d, lo, hi] of [[k.x, dx, r.x0, r.x1], [k.z, dz, r.z0, r.z1]]) if (Math.abs(d) > 1e-6) len = Math.min(len, Math.max(0, ((d > 0 ? hi - K.margin : lo + K.margin) - at) / d));
    const x = k.x + dx * len, z = k.z + dz * len;
    k.yaw = yaw;
    const { tid, delay } = this.foes.attack(k, 2, { shape: { k: 'line', l: len + MOVE.radius, w: G.w }, x: k.x, z: k.z, yaw, delay: G.windup, dmg: G.dmg, push: 9, then: () => { k.x = x; k.z = z; } }, 0.9);
    k.leap = { fx: k.x, fz: k.z, x, z, t0: s.now + delay - G.fly, t1: s.now + delay, up: 0 };
    s.ev({ k: 'leap', id: k.id, tid, ...k.leap });
    this.say(k, 'grab', delay);
    // ba bốn người: lúc hắn chộp, người đứng ngoài cũng không được rảnh chân
    if (s.size >= 3) this.reachFor(p);
  }

  reset(r: FloorRoom): void {
    if (this.room !== r) return;
    this.king = null; this.room = null; this.split = null; this.figures = []; this.later = [];
  }
}
