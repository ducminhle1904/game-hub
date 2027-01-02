// Người áo trắng thấp thoáng ở rìa sân và cảnh cuối tầng. Không phải quái: server chỉ báo bằng sự kiện `fox`, hình do client dựng, nên không tốn snapshot và không dính luật đánh.
import { beatTime, sceneTime } from '../shared/fair-scene.ts';
import type { GameEvent, ObjDef, V2 } from '../shared/types.ts';
import { inside } from './encounters.ts';
import type { Player } from './player.ts';
import type { Part, Sim } from './sim.ts';

type Fox = Extract<GameEvent, { k: 'fox' }>;
/** tới gần `near` m thì tan; tan rồi `gap` giây sau mới hát ở góc kia, mỗi phòng tối đa `times` lần; vừa vào phòng `late` giây mới thấy */
const WHITE = { near: 5, gap: 9, times: 3, late: 2.5 };

export class Fair implements Part {
  /** lần hát đang diễn */ private song: Fox | null = null;
  private count = new Map<number, number>(); private at = 0; private room = -1;
  /** cảnh cuối tầng, đã diễn thì giữ nguyên để báo cho người vào lại */ private scene: Fox | null = null;
  private s: Sim;
  constructor(s: Sim) { this.s = s; }

  tick(): void {
    const s = this.s, B = s.floor.ball!, up = s.alive();
    if (!this.scene && s.done.has(B.rooms.at(-1)!) && up.some((p) => inside(s.floor.rooms[B.scene.room], p.m, 0.5))) {
      const k = B.scene.kieu;
      this.scene = { k: 'fox', what: 'scene', id: B.scene.room, x: k.x, z: k.z, t: s.now, dur: sceneTime(B.scene, s.fate), n: s.fate === 'saved' ? 1 : s.fate === 'slain' ? 2 : 0 };
      s.ev(this.scene);
    }
    const near = (p: V2, r: number) => up.some((q) => Math.hypot(q.m.x - p.x, q.m.z - p.z) < r);
    if (this.song) { if (near(this.song, WHITE.near) || !up.some((p) => inside(s.floor.rooms[this.room], p.m, 1))) this.hush(); return; }
    const here = B.white.find((w) => up.some((p) => inside(s.floor.rooms[w.room], p.m, -1)))?.room ?? -1;
    if (here !== this.room) { this.room = here; this.at = s.now + WHITE.late; }
    const n = this.count.get(here) ?? 0;
    if (here < 0 || s.now < this.at || n >= WHITE.times) return;
    const spots = B.white.filter((w) => w.room === here), i = (n + here) % spots.length, w = [spots[i], spots[1 - i]].find((q) => !near(q, WHITE.near + 3));
    if (!w) return;
    this.count.set(here, n + 1);
    this.song = { k: 'fox', what: 'sing', id: B.white.indexOf(w), x: w.x, z: w.z, t: s.now, dur: 0, n: here };
    s.ev(this.song);
  }
  /** món nợ với con cọp phải được thấy: cổng chờ xong nhịp chính. Chỉ tính theo giờ cảnh nên ai gục, rớt mạng hay đi trước cũng không làm nó kẹt. */
  bars(o: ObjDef): boolean {
    const s = this.s, S = s.floor.ball!.scene, beat = beatTime(S, s.fate);
    return o.kind === 'stairs' && beat > 0 && (!this.scene || s.now < this.scene.t + beat);
  }
  private hush(): void { const q = this.song!; this.song = null; this.at = this.s.now + WHITE.gap; this.s.ev({ ...q, what: 'hush', t: this.s.now, dur: 1 }); }
  wiped(): void { if (this.song) this.hush(); }
  resync(p: Player): void { for (const e of [this.song, this.scene]) if (e) this.s.evTo(p, e); }
}
