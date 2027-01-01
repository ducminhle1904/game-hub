// Câu đố Dắt Hồn Về: hồn tự bay theo lưới, nhóm gõ tre đổi đường và đứng chắn cho chúng quay đầu. Luật bay ở shared/guide.ts.
import { BAMBOO, PUZZLE } from '../shared/config.ts';
import { glide, newSoul, soulAt, solve, turnBack } from '../shared/guide.ts';
import type { GuideState, Soul } from '../shared/guide.ts';
import type { FloorRoom, ObjDef, Puzzle } from '../shared/types.ts';
import type { Bamboo } from './bamboo.ts';
import type { Part, Sim } from './sim.ts';

type Guide = Extract<Puzzle, { kind: 'guide' }>;
const G = BAMBOO.guide;
/** giây giữa hai lần tìm lời giải cho gợi ý lần hai; giây một hồn vừa quay đầu thì chưa bị chắn lại */
const THINK = 0.4, AGAIN = 0.5;

export class GuidePuzzle implements Part {
  private room: FloorRoom | null = null; private z!: Guide;
  private since = 0; private hint = 0; private thinkAt = 0;
  /** hồn còn phải dắt; id món → hồn */
  private souls = new Map<number, Soul>(); private turned = new Map<number, number>();
  private s: Sim; private bamboo: Bamboo;
  constructor(s: Sim, bamboo: Bamboo) { this.s = s; this.bamboo = bamboo; }

  start(r: FloorRoom): void {
    if (r.puzzle?.kind !== 'guide') return;
    const s = this.s, z = (this.z = r.puzzle), up = this.bamboo.state(r.id)!.up as 0 | 1;
    this.room = r; this.since = s.now; this.hint = 0; this.thinkAt = 0; this.souls.clear(); this.turned.clear();
    const n = Math.min(z.souls.length, this.here());
    z.souls.forEach((id, i) => { const o = s.obj(id); if (i < n) { this.souls.set(id, newSoul(z, i, up)); this.put(o, 0); } else s.setObj(o, 2); });
  }
  /** người còn kết nối */
  private here(): number { return this.s.party().filter((p) => !p.awaySince).length; }
  private put(o: ObjDef, st: number): void { const q = this.souls.get(o.id)!, at = soulAt(this.z, q); o.x = at.x; o.z = at.z; this.s.setObj(o, st, q.d); }
  /** số ô mỗi giây */
  get pace(): number { return (this.hint >= 2 ? G.slow : 1) / G.cell; }
  /** trạng thái để tìm lời giải (gợi ý lần hai và bot); null = chưa vào hoặc đã xong */
  view(): GuideState | null {
    const b = this.room && this.bamboo.state(this.room.id);
    if (!b || this.s.active !== this.room) return null;
    return { souls: [...this.souls.values()].map((q) => ({ ...q })), up: b.up as 0 | 1, swap: b.at ? b.at - this.s.now : -1, cd: Math.max(0, b.ready - this.s.now) };
  }

  tick(dt: number): void {
    const s = this.s, r = this.room, z = this.z;
    if (!r || s.active !== r) return;
    const t = s.now - this.since;
    if (this.hint < 2 && t >= PUZZLE.hint[this.hint]) { this.hint++; s.ev({ k: 'room', id: r.id, what: 'hint', n: this.hint }); s.setObj(s.obj(z.shrine), this.hint); }
    // chỉ còn một người thì chỉ còn một hồn
    if (this.souls.size > 1 && this.here() < 2) for (const [id, q] of this.souls) if (!q.home && this.souls.size > 1) { this.souls.delete(id); s.setObj(s.obj(id), 2); }
    if (t < G.wait) return;
    const up = this.bamboo.state(r.id)!.up as 0 | 1;
    for (const [id, q] of this.souls) {
      if (q.home) continue;
      const o = s.obj(id);
      glide(z, q, up, dt * this.pace);
      if (!q.home) this.block(id, q, o);
      this.put(o, q.home ? 3 : 1);
      if (q.home) s.ev({ k: 'soul', obj: id, id: 0 });
    }
    if ([...this.souls.values()].every((q) => q.home)) { this.room = null; this.flash(r.id, false); s.clear(r, 'solved'); return; }
    if (this.hint >= 2 && s.now >= this.thinkAt) { this.thinkAt = s.now + THINK; const v = this.view(), best = v && solve(z, v, this.pace); this.flash(r.id, !!best && best.at <= THINK); }
  }
  /** có người đứng ngay trước mặt thì hồn quay đầu */
  private block(id: number, q: Soul, o: ObjDef): void {
    const s = this.s, at = soulAt(this.z, q), dx = this.z.sx * [1, 0, -1, 0][q.d], dz = this.z.sz * [0, 1, 0, -1][q.d];
    if (s.now < (this.turned.get(id) ?? 0)) return;
    const who = s.alive().find((p) => { const x = p.m.x - at.x, zz = p.m.z - at.z; return x * dx + zz * dz > 0.1 && Math.hypot(x, zz) <= G.block; });
    if (!who) return;
    turnBack(this.z, q);
    this.turned.set(id, s.now + AGAIN);
    s.ev({ k: 'soul', obj: o.id, id: who.id });
  }
  /** gợi ý lần hai: gốc tre nháy đúng lúc cần gõ */
  private flash(room: number, on: boolean): void { for (const o of this.bamboo.stalks(room)) if (on ? o.st === 1 : o.st === 4) this.s.setObj(o, on ? 4 : 1); }

  reset(r: FloorRoom): void {
    if (this.room !== r) return;
    this.room = null;
    for (const id of this.z.souls) { const at = this.s.floor.objs[id], o = this.s.obj(id); o.x = at.x; o.z = at.z; this.s.setObj(o, 0, 0); }
    this.s.setObj(this.s.obj(this.z.shrine), 0);
  }
}
