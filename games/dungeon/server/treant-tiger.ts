// Món nợ của con cọp, lúc Mộc Tinh sang đoạn cuối, một lần mỗi trận. Cứu: cọp lao từ bìa rừng ra xé vỏ cho tim hở. Giết: hồn cọp vồ hai lượt rồi tan.
// Con cọp ở đây không phải trùm: không ăn đòn, không bị ngắm, không giữ phòng, đi xuyên mọi thứ. Trùm chỉ gọi `start`, `tick`, `clear`; bỏ file này ra thì ba đoạn đánh vẫn nguyên.
import { LEVEL, TIGER, TREANT } from '../shared/config.ts';
import { leapAt } from '../shared/leap.ts';
import { yawTo } from '../shared/shapes.ts';
import { spot } from '../shared/treant.ts';
import type { Yard } from '../shared/treant.ts';
import { EF } from '../shared/types.ts';
import type { Fate, V2 } from '../shared/types.ts';
import { footing } from './foes.ts';
import type { Foes } from './foes.ts';
import { pounceAt, springTo } from './pounce.ts';
import type { Foe, Sim } from './sim.ts';

const D = TREANT.debt;
export interface DebtHost { readonly yard: Yard; /** gốc cây đang lệch bao nhiêu m */ readonly off: number; /** xé vỏ xong */ tear(): void }

export class Debt {
  private cat: Foe | null = null; private list: { at: number; fn: () => void }[] = []; private dash: { x: number; z: number; v: number } | null = null;
  private s: Sim; private foes: Foes; private host: DebtHost;
  constructor(s: Sim, foes: Foes, host: DebtHost) { this.s = s; this.foes = foes; this.host = host; }

  /** ready: giờ tim hở lại được. Trả về giờ trùm được ra đòn tiếp. */
  start(fate: Fate, k: Foe, ready: number): number {
    const t0 = this.s.now + D.wait;
    return fate === 'slain' ? this.haunt(k, t0) : this.repay(k, Math.max(t0, ready - D.tear), t0);
  }
  clear(): void { this.cat = null; this.list = []; this.dash = null; }
  /** Trùm gục giữa cảnh: cọp tan vào sương chứ không nằm chết. */
  end(): void { if (this.cat) this.say('leave', 1); }

  tick(dt: number): void {
    const s = this.s, c = this.cat;
    while (this.list.length && s.now >= this.list[0].at) this.list.shift()!.fn();
    if (!c) return;
    c.vx = c.vz = 0;
    if (c.leap && s.now < c.leap.t1) { const at = leapAt(c.leap, s.now); c.x = at.x; c.z = at.z; return; }
    const d = this.dash;
    if (!d) return;
    const dx = d.x - c.x, dz = d.z - c.z, l = Math.hypot(dx, dz), go = Math.min(l, d.v * dt);
    if (l < 0.05) { this.dash = null; return; }
    c.x += (dx / l) * go; c.z += (dz / l) * go; c.vx = (dx / l) * d.v; c.vz = (dz / l) * d.v; c.yaw = yawTo(0, 0, dx, dz);
  }
  private say(what: 'call' | 'dig' | 'leave', dur: number): void { const c = this.cat!; this.s.ev({ k: 'tiger', what, id: c.id, x: c.x, z: c.z, dur }); }
  private tell(k: Foe, n: number, dur: number): void { this.s.ev({ k: 'treant', what: 'debt', id: k.id, x: this.cat!.x, z: this.cat!.z, t: this.s.now, dur, n }); }
  private at(t: number, fn: () => void): void { this.list.push({ at: t, fn }); }
  private enter(at: V2, face: V2, efx: number): Foe {
    const c = (this.cat = this.foes.spawn('tiger', at.x, at.z, this.host.yard.room.id, true));
    c.spawn = 0; c.yaw = yawTo(at.x, at.z, face.x, face.z); c.immune = c.ai.ward = c.ai.hold = c.ai.air = true; c.ai.efx = efx;
    return c;
  }
  private gone(): void { if (this.cat) { this.s.cancel(this.cat); this.s.foes.delete(this.cat.id); } this.cat = null; }
  /** chạy thẳng tới đó, vừa kịp trong `sec` giây */
  private run(to: V2, sec: number): void { const c = this.cat!; this.dash = { ...to, v: Math.hypot(to.x - c.x, to.z - c.z) / sec }; }
  /** nhảy không kèm vòng báo; tid 0 đã là dấu của quái bị Heracles ném nên dùng -1 */
  private hop(to: V2, sec: number): void { const c = this.cat!; this.dash = null; c.yaw = yawTo(c.x, c.z, to.x, to.z); this.s.ev({ k: 'eatk', id: c.id, n: 1, dur: sec }); springTo(this.s, c, to, -1, sec); }

  // ── Trả nợ ──
  private repay(k: Foe, t: number, rest: number): number {
    const y = this.host.yard, [in_, bank, land] = [spot(y, ...D.in), spot(y, ...D.bank), spot(y, ...D.land)];
    const front = () => ({ x: k.x + 1.5, z: spot(y, 0, D.front).z });
    const [a, b, c] = D.legs, t1 = t + a, t2 = t1 + b, t3 = t2 + c, hit = t + D.tear, back = hit + D.stay;
    this.at(t, () => { this.enter(in_, bank, 0); this.tell(k, 1, D.tear); this.run(bank, a); });
    this.at(t1, () => this.hop(land, b));
    this.at(t2, () => this.run(front(), c));
    this.at(t3, () => { const q = this.cat!; this.dash = null; q.yaw = yawTo(q.x, q.z, k.x, k.z); this.say('dig', (hit - t3) * 2); });
    this.at(hit, () => this.host.tear());
    this.at(back, () => { this.tell(k, 2, D.stay); this.run(land, c); });
    this.at(back + c, () => this.hop(bank, b));
    this.at(back + c + b, () => { this.run(in_, a * 1.6); this.say('leave', a * 1.6); });
    this.at(back + c + b + a * 1.6, () => this.gone());
    return rest;
  }

  // ── Đòi nợ ──
  private haunt(k: Foe, t: number): number {
    const y = this.host.yard, rest = TIGER.pounce.rest, slow = LEVEL.windup[this.s.level], gap = TIGER.pounce.windup * slow + rest;
    this.at(t, () => {
      const at = spot(y, 0, D.front), face = spot(y, 0, 5);
      this.enter(at, face, EF.UNDER); this.tell(k, -1, D.rise); this.say('call', D.rise);
    });
    for (let i = 0; i < D.pounces; i++) this.at(t + D.rise + i * gap, () => this.pounce(i));
    const end = t + D.rise + D.pounces * gap;
    this.at(end, () => { this.tell(k, -2, 1.2); this.say('leave', 1.2); });
    this.at(end + 1.2, () => this.gone());
    return end;
  }
  /** Lần lượt từng người; bay xuyên cây, không đâm vào đâu. */
  private pounce(i: number): void {
    const s = this.s, c = this.cat!, up = s.alive(), who = up[i % up.length];
    if (!who) return;
    const at = footing(s, c, who.m.x, who.m.z, c), { tid, delay } = pounceAt(this.foes, c, at, { windup: TIGER.pounce.windup, rest: TIGER.pounce.rest, then: () => { c.x = at.x; c.z = at.z; } });
    springTo(s, c, at, tid, delay);
  }
}
