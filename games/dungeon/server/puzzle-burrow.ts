// Chui Lỗ: một người hoá gà chui qua lỗ sang nửa phòng bên kia, giẫm phiến đá thì song mở cho cả nhóm.
// Không ai bị nhốt: sang tới nơi rồi thì hết làm gà vẫn giẫm phiến được, hết giờ lúc đang ở trong lỗ thì bị đẩy ra một trong hai đầu, và lư hương cứ hồi lại mãi.
import { MOVE, PUZZLE, SMOKE } from '../shared/config.ts';
import { isHen } from '../shared/smoke.ts';
import type { FloorRoom, ObjDef, Puzzle } from '../shared/types.ts';
import type { Player } from './player.ts';
import type { Part, Sim } from './sim.ts';

type Def = Extract<Puzzle, { kind: 'burrow' }>;
/** tầm tính là đang giẫm phiến; đứng chắn miệng lỗ từng này giây mà chưa phải gà thì nhắc; hai lời nhắc giống nhau cách nhau từng này giây */
const PRESS = 0.95, LOITER = 1.2, AGAIN = 8;
/** số `n` của tin `hint`: 1, 2 gợi ý theo giờ; lời nhắc đúng lỗi vừa mắc */
export const NUDGE = { human: 3, missed: 4, late: 5 } as const;

export class Burrow implements Part {
  private room: FloorRoom | null = null;
  private since = 0; private hint = 0; private loiter = 0;
  private told = new Map<number, number>();
  /** lượt khói đang chạy: người đã thành gà, đã có ai qua lỗ chưa */ private puff: { at: number; hens: Set<number>; crossed: boolean } | null = null;
  private s: Sim;
  constructor(s: Sim) { this.s = s; }
  private get def(): Def { return this.room!.puzzle as Def; }
  /** đang ở nửa bên phiến đá */
  private past(p: Player): boolean { const s = this.s, d = this.def, hole = s.obj(d.burrow), plate = s.obj(d.plate); return (p.m.z - hole.z) * (plate.z - hole.z) > 0; }

  tick(dt: number): void {
    const s = this.s, r = s.active?.puzzle?.kind === 'burrow' ? s.active : null;
    if (r !== this.room) { this.room = r; this.since = s.now; this.hint = 0; this.puff = null; this.loiter = 0; this.told.clear(); }
    if (!r) return;
    const d = this.def, hole = s.obj(d.burrow), plate = s.obj(d.plate), up = s.alive();
    if (up.some((p) => Math.hypot(p.m.x - plate.x, p.m.z - plate.z) <= PRESS)) {
      s.setObj(plate, 1); s.setObj(s.obj(d.grate), 0); this.room = null;
      return s.clear(r, 'solved');
    }
    if (this.hint < 2 && s.now - this.since >= PUZZLE.hint[this.hint]) {
      s.setObj(hole, 0, ++this.hint);
      s.ev({ k: 'room', id: r.id, what: 'hint', n: this.hint });
    }
    const at = up.some((p) => !isHen(p.m) && !this.past(p) && Math.abs(p.m.x - hole.x) < 1 && Math.abs(p.m.z - hole.z) < SMOKE.hole.hz + MOVE.radius + 0.5);
    this.loiter = at ? this.loiter + dt : 0;
    if (this.loiter >= LOITER) this.nudge(NUDGE.human);
    this.watch(s.obj(d.censer), up);
  }
  /** Theo một lượt khói: không ai đứng lại trong khói, hay có gà mà hết giờ vẫn chưa qua lỗ, thì nhắc đúng lỗi đó. */
  private watch(c: ObjDef, up: Player[]): void {
    const s = this.s;
    if (c.st === 1) { this.puff ??= { at: c.v, hens: new Set(), crossed: false }; return; }
    const q = this.puff;
    if (!q) return;
    for (const p of up) { if (isHen(p.m)) q.hens.add(p.id); if (q.hens.has(p.id) && this.past(p)) q.crossed = true; }
    if (s.now < q.at + SMOKE.stay || up.some((p) => isHen(p.m))) return;
    this.puff = null;
    if (q.crossed) return;
    this.nudge(q.hens.size ? NUDGE.late : NUDGE.missed);
  }
  private nudge(n: number): void {
    const s = this.s;
    if (s.now < (this.told.get(n) ?? -99) + AGAIN) return;
    this.told.set(n, s.now);
    s.ev({ k: 'room', id: this.room!.id, what: 'hint', n });
  }
  use(_p: Player, o: ObjDef): boolean {
    if (o.kind !== 'burrow') return false;
    if (this.room) this.nudge(NUDGE.human);
    return true;
  }
  reset(r: FloorRoom): void {
    const z = r.puzzle;
    if (z?.kind !== 'burrow') return;
    this.s.setObj(this.s.obj(z.plate), 0); this.s.setObj(this.s.obj(z.grate), 1); this.s.setObj(this.s.obj(z.burrow), 0, 0);
    this.room = null;
  }
}
