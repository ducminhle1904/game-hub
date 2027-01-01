// Đưa Cầu: đánh quả cầu từ chỗ đặt vào đủ ba hố. Mọi cú cùng một lực nên đường lăn chỉ tuỳ hướng; hụt hay vào đều về chỗ đặt, nên không có ngõ cụt.
import { puttShot, puttYaw, shotsOf } from '../shared/ball.ts';
import type { PuttDef, Shot } from '../shared/ball.ts';
import { BALL, PUZZLE } from '../shared/config.ts';
import type { FloorRoom, ObjDef } from '../shared/types.ts';
import type { BallHost, Balls, Play } from './ball.ts';
import type { Player } from './player.ts';
import type { Part, Sim } from './sim.ts';

export class Putt implements Part, BallHost {
  private room: FloorRoom | null = null;
  private since = 0; private hint = 0; private home = 0;
  private shots: Shot[] = [];
  private s: Sim; private balls: Balls;
  constructor(s: Sim, balls: Balls) { this.s = s; this.balls = balls; }
  private get def(): PuttDef { return this.room!.puzzle as PuttDef; }

  tick(): void {
    const s = this.s, r = s.active?.puzzle?.kind === 'putt' ? s.active : null;
    if (r !== this.room) {
      this.room = r; this.balls.host = r ? this : null; this.home = 0; this.hint = 0; this.since = s.now;
      if (r) { this.shots = shotsOf(s.floor, r.id, this.def); this.balls.serve(this.balls.of(r.id)!); }
    }
    if (!r) return;
    const b = this.balls.of(r.id)!;
    if (this.hint < 2 && s.now - this.since >= PUZZLE.hint[this.hint]) {
      // lần một chỉ chỗ dội đầu tiên, lần hai vẽ cả đường lăn: số lần nằm ở `v` của quả cầu
      s.setObj(b.o, b.o.st, ++this.hint);
      s.ev({ k: 'room', id: r.id, what: 'hint', n: this.hint });
    }
    if (this.home && s.now >= this.home) {
      this.home = 0;
      this.balls.serve(b);
      if (this.def.goals.every((id) => s.obj(id).st === 1)) { this.balls.host = null; this.room = null; s.clear(r, 'solved'); }
    }
  }
  /** chỉ nhận đòn khi quả cầu đang nằm ở chỗ đặt */
  strike(b: Play, by: Player | null, yaw: number): boolean {
    if (this.home || b.vx || b.vz) return true;
    Object.assign(b, puttShot(b.home, puttYaw(this.shots, yaw)), { by, still: 0 });
    this.balls.tally.hits++;
    this.balls.tell(b, by?.id ?? 0);
    return true;
  }
  scored(b: Play, g: ObjDef): boolean {
    const s = this.s;
    b.vx = b.vz = 0; b.x = b.o.x = g.x; b.z = b.o.z = g.z; b.still = s.now;
    s.setObj(b.o, 1);
    if (g.st !== 1) { s.setObj(s.obj(g.id), 1); this.since = s.now - (this.hint ? PUZZLE.hint[this.hint - 1] : 0); }
    s.ev({ k: 'goal', obj: b.o.id, hole: g.id, v: 0 });
    this.home = s.now + BALL.putt.rest;
    return true;
  }
  rested(): void { this.home ||= this.s.now + BALL.putt.rest; }
  reset(r: FloorRoom): void {
    if (r.puzzle?.kind !== 'putt') return;
    for (const id of r.puzzle.goals) this.s.setObj(this.s.obj(id), 0);
    this.s.setObj(this.s.obj(r.puzzle.ball), 0, 0);
    this.room = null; this.balls.host = null;
  }
}
