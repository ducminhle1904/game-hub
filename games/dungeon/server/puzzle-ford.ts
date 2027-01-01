// Dựng Lối: cây nằm đúng khấc thành cầu, đủ mọi khấc là qua. Luật cây đổ, mục và mọc lại ở fell.ts; đây chỉ lo gợi ý và lúc xong.
import { PUZZLE } from '../shared/config.ts';
import type { FloorRoom } from '../shared/types.ts';
import type { Part, Sim } from './sim.ts';

export class Ford implements Part {
  private room: FloorRoom | null = null;
  private since = 0; private hint = 0;
  private s: Sim;
  constructor(s: Sim) { this.s = s; }
  tick(): void {
    const s = this.s, r = s.active, z = r?.puzzle;
    if (!r || z?.kind !== 'ford') { this.room = null; return; }
    if (this.room !== r) { this.room = r; this.since = s.now; this.hint = 0; }
    if (this.hint < 2 && s.now - this.since >= PUZZLE.hint[this.hint]) {
      this.hint++;
      s.ev({ k: 'room', id: r.id, what: 'hint', n: this.hint });
      // lần một khấc đá sáng lên, lần hai bụi gai tự héo
      for (const l of z.links) { const o = s.obj(l.notch); s.setObj(o, o.st, this.hint); }
      if (this.hint === 2 && s.obj(z.thorn).st !== 2) s.setObj(s.obj(z.thorn), 2);
    }
    if (z.links.every((l) => s.obj(l.notch).st === 1)) { this.room = null; s.clear(r, 'solved'); }
  }
  reset(r: FloorRoom): void { if (this.room === r) this.room = null; }
}
