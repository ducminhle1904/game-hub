// Trùm tạm: đứng yên cho đánh, chết thì phòng xong. Dùng cho trùm chưa có lớp điều khiển ở BOSSES (parts.ts), để tầng của nó vẫn qua được.
import type { EnemyKind, FloorRoom } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import type { BossPart, Foe, Sim } from './sim.ts';

export class IdleBoss implements BossPart {
  private king: Foe | null = null;
  private room: FloorRoom | null = null;
  private s: Sim; private foes: Foes; private kind: EnemyKind;
  constructor(s: Sim, foes: Foes, kind: EnemyKind) { this.s = s; this.foes = foes; this.kind = kind; }

  start(r: FloorRoom): void {
    const at = r.spots?.[0] ?? { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    this.room = r;
    this.king = this.foes.spawn(this.kind, at.x, at.z, r.id);
    this.s.ev({ k: 'boss', id: this.king.id, what: 'intro', n: 1 });
  }
  tick(): void {
    const s = this.s, r = this.room, k = this.king;
    if (!r || !k || s.active !== r || !k.dead) return;
    s.ev({ k: 'boss', id: k.id, what: 'dead', n: 1 });
    this.foes.clearRoom(r.id);
    this.king = null; this.room = null;
    s.clear(r, 'clear');
  }
  reset(r: FloorRoom): void { if (this.room === r) { this.king = null; this.room = null; } }
}
