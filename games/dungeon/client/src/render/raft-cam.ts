// Camera ở Ngã Ba Hạc và trận Mộc Tinh: lùi hết cỡ, dời tâm nhìn và xoay cho thấy thứ cần thấy, xong thì trả lại y như cũ. Chỉ lớp này giữ và trả góc nhìn.
import type { V2 } from '../../../shared/types.ts';

export interface Scout extends V2 { yaw: number; /** cần lùi xa hơn mức chung thì ghi ở đây (m) */ far?: number }
/** giây chuyển vào và ra */ const SEC = 1.8;
const ease = (k: number) => k * k * (3 - 2 * k);

export class RaftCam {
  private k = 0; private turn = 0; private last: Scout = { x: 0, z: 0, yaw: 0 };
  /** Kéo `cam` về chỗ nên nhìn, xoay rig; trả khoảng cách camera thay cho `dist`. far: xa hết cỡ được phép. */
  update(to: Scout | null, rig: { yawTo: number }, cam: V2, dist: number, far: number, dt: number): number {
    if (to) {
      if (!this.k) { const d = (to.yaw - rig.yawTo) % (Math.PI * 2); this.turn = d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; }
      this.last = to;
    }
    const was = ease(this.k);
    this.k = Math.min(1, Math.max(0, this.k + (to ? dt : -dt) / SEC));
    const e = ease(this.k);
    // cộng dồn phần xoay: người chơi tự xoay thêm lúc này thì vẫn giữ phần họ xoay
    rig.yawTo += this.turn * (e - was);
    cam.x += (this.last.x - cam.x) * e; cam.z += (this.last.z - cam.z) * e;
    return dist + (Math.max(far, this.last.far ?? 0, dist) - dist) * e;
  }
  /** góc trước trận trùm; null = không giữ */ private home: number | null = null;
  /** vào trận trùm: nhớ góc đang nhìn. Trong trận góc đổi kiểu gì thì lúc xong vẫn về đúng góc này */
  hold(rig: { yawTo: number }): void { this.home ??= rig.yawTo; }
  /** thắng trùm: góc về dần cùng lúc camera lại gần */
  release(rig: { yawTo: number }): void {
    if (this.home === null) return;
    const e = ease(this.k);
    if (e) this.turn = (rig.yawTo - this.home) / e; else rig.yawTo = this.home;
    this.home = null;
  }
  /** cả nhóm gục, đổi tầng, hết ván: trả góc ngay */
  reset(rig: { yawTo: number }): void { rig.yawTo = this.home ?? rig.yawTo - this.turn * ease(this.k); this.home = null; this.k = 0; }
}
