// Ngã Rẽ Đá: ba mâm đá nằm trên đường kiệu, đánh hay bấm E thì mâm xoay một nấc. Kiệu tới sát mâm nào thì đi theo đường mâm đó đang nối:
// đúng thì qua, vào đường cụt thì tự lùi ra rồi xoay lại, không khớp thì đứng chờ. Không mất gì nên không có ngõ cụt.
import { KIEU, PUZZLE } from '../shared/config.ts';
import { hintOf, linkOf, notchOf, paceOf } from '../shared/kieu.ts';
import type { TurnDef } from '../shared/kieu.ts';
import type { FloorRoom, ObjDef } from '../shared/types.ts';
import type { Kieu } from './kieu.ts';
import type { Player } from './player.ts';
import type { Part, Sim } from './sim.ts';

export class Turntable implements Part {
  private room: FloorRoom | null = null;
  private since = 0; private hint = 0;
  /** mâm kế tiếp kiệu phải qua */ next = 0;
  /** đang ở trên mâm `next`; back = vừa chạm cuối đường cụt, đang lùi ra */ private on = false; private back = false; /** nấc vừa dẫn vào đường cụt: mâm còn ở nấc này thì kiệu đứng chờ. Người xoay mâm cũng đang đứng cạnh kiệu, không chặn thì nó lao vào lại ngay */ private dud = -1;
  private spun = new Map<number, number>();
  private s: Sim; private kieu: Kieu;
  constructor(s: Sim, kieu: Kieu) { this.s = s; this.kieu = kieu; }
  private get def(): TurnDef { return this.room!.puzzle as TurnDef; }

  tick(dt: number): void {
    const s = this.s, k = this.kieu, r = s.active?.puzzle?.kind === 'turntable' ? s.active : null;
    if (r !== this.room) { this.room = r; this.next = this.hint = 0; this.on = this.back = false; this.dud = -1; this.since = s.now; }
    if (!r || k.leg !== this.def.leg) return;
    const T = KIEU.turn, turns = this.def.turns;
    if (this.hint < 2 && s.now - this.since >= PUZZLE.hint[this.hint]) {
      // lần một sáng mâm đang sai, lần hai vẽ luôn nấc đúng: số lần nằm ở `v` của từng mâm
      this.hint++;
      for (const t of turns) { const o = s.obj(t.obj); s.setObj(o, o.st, notchOf(o.v) | (this.hint << 2)); }
      s.ev({ k: 'room', id: r.id, what: 'hint', n: this.hint });
    }
    const t = turns[this.next], line = t ? t.at - T.wait : Infinity;
    if (this.back) {
      k.move(-T.back, dt);
      if (k.dist > line) return;
      this.back = this.on = false; k.turn(0); k.v = 0;
      this.dud = notchOf(s.obj(t.obj).v);
      s.setObj(s.obj(t.obj), 0);
      return;
    }
    const want = T.pace * paceOf(k.crew(), 0, 0);
    if (!this.on && k.dist >= line) {
      const v = s.obj(t.obj).v, way = linkOf(t, v);
      if (way === 'none' || notchOf(v) === this.dud) { k.move(0, dt); k.say(want > 0 ? 'stop' : 'wait'); return; }
      this.on = true; this.dud = -1;
      s.setObj(s.obj(t.obj), 1);
      if (way === 'wrong') k.turn(t.stub);
    }
    k.move(want, dt);
    k.say(want > 0 ? 'go' : 'wait');
    if (this.on && k.route === 0 && k.dist > t.at + T.wait) { this.on = false; this.next++; }
    if (!k.arrived) return;
    if (k.route) { this.back = true; k.v = 0; k.say('back'); return; }
    k.say('end');
    this.room = null;
    s.clear(r, 'solved');
  }
  private spin(o: ObjDef): boolean {
    const s = this.s;
    if (o.kind !== 'turn' || !this.room || o.st !== 0 || !this.def.turns.some((t) => t.obj === o.id)) return false;
    if (s.now < (this.spun.get(o.id) ?? 0)) return true;
    this.spun.set(o.id, s.now + KIEU.turn.cd);
    s.setObj(o, 0, ((notchOf(o.v) + 1) & 3) | (hintOf(o.v) << 2));
    return true;
  }
  use(_p: Player, o: ObjDef): boolean { return this.spin(o); }
  struck(o: ObjDef): void { this.spin(o); }
  reset(r: FloorRoom): void {
    if (r.puzzle?.kind !== 'turntable') return;
    for (const t of r.puzzle.turns) { const o = this.s.obj(t.obj); this.s.setObj(o, 0, notchOf(o.v)); }
    this.room = null;
  }
}
