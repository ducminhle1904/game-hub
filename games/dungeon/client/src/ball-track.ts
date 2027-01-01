// Quả cầu phía client: snapshot chỉ là mốc, giữa hai mốc thì lăn tiếp bằng đúng hàm của server tới giờ server lúc này. Nhờ vậy máy trễ nhiều hay ít đều thấy nó ở cùng một chỗ.
// Mốc mới lệch với hình đang vẽ thì trượt dần về, và không bao giờ kéo lùi: hình chờ tại chỗ cho quả cầu thật đuổi kịp.
import { falls, roll, speedOf } from '../../shared/ball.ts';
import type { BallState, Pitch } from '../../shared/ball.ts';
import { DT } from '../../shared/config.ts';
import type { ObjDef } from '../../shared/types.ts';

/** giây để nửa độ lệch tan đi; lệch hơn `SNAP` m là quả mới hay vừa vào lại, đặt thẳng vào chỗ; lăn tiếp không có mốc mới lâu nhất `BLIND` giây */
const HALF = 0.05, SNAP = 5, BLIND = 0.5;

export class BallTrack {
  /** chỗ đang vẽ */ x: number; z: number; /** vận tốc thật ở giờ đang vẽ */ vx = 0; vz = 0;
  private from: BallState & { t: number }; private cur: BallState = { x: 0, z: 0, vx: 0, vz: 0 }; private last = -1;
  private pitch: Pitch; private goals: readonly ObjDef[];
  constructor(pitch: Pitch, goals: readonly ObjDef[], x: number, z: number) { this.pitch = pitch; this.goals = goals; this.x = x; this.z = z; this.from = { x, z, vx: 0, vz: 0, t: -1 }; }

  /** mốc của server ở giờ `t`; quả nằm yên thì vận tốc 0 */
  push(t: number, x: number, z: number, vx: number, vz: number): void { if (t >= this.from.t) this.from = { t, x, z, vx, vz }; }
  /** đặt thẳng vào chỗ, không trượt: quả mới lăn ra, rơi hố, vào lại */
  set(t: number, x: number, z: number): void { this.from = { t, x, z, vx: 0, vz: 0 }; this.x = x; this.z = z; this.vx = this.vz = 0; }

  update(now: number, dt: number): void {
    const c = Object.assign(this.cur, this.from);
    let left = Math.min(BLIND, Math.max(0, now - this.from.t));
    // rơi hố là việc server báo: tới miệng hố thì đứng chờ tin
    while (left > 0 && speedOf(c) > 0) { if (this.goals.some((g) => falls(c, g))) break; const step = Math.min(DT, left); roll(this.pitch, c, step); left -= step; }
    this.vx = c.vx; this.vz = c.vz;
    const ex = this.x + c.vx * dt - c.x, ez = this.z + c.vz * dt - c.z;
    if (this.last < 0 || Math.hypot(ex, ez) > SNAP) { this.x = c.x; this.z = c.z; this.last = now; return; }
    this.last = now;
    const k = 0.5 ** (dt / HALF), nx = c.x + ex * k, nz = c.z + ez * k, v = speedOf(c);
    let dx = nx - this.x, dz = nz - this.z;
    // đang lăn mà bước này lùi so với chiều lăn: bỏ phần lùi, giữ phần lệch ngang
    if (v > 0.5) { const back = (dx * c.vx + dz * c.vz) / v; if (back < 0) { dx -= (back * c.vx) / v; dz -= (back * c.vz) / v; } }
    this.x += dx; this.z += dz;
  }
}
