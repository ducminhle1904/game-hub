// Camera phản ứng với cú mạnh: rung, giật theo hướng lực, bật góc nhìn.
// Dời hình bằng ma trận chiếu ngay trước khi vẽ rồi trả lại như cũ: phép ngắm, nhãn tên, vật gắn vào camera và luật chơi không bao giờ thấy camera lệch.
// Đơn vị là phần của chiều cao màn hình (0,01 = hình dời 1%), nên một con số cho cùng cảm giác ở mọi game dù camera gần hay xa, góc nhìn rộng hay hẹp.
import type * as THREE from 'three';
import { Spring } from '../math.ts';

/** hơn mức này là chóng mặt chứ không thêm lực */ const MOST = 0.03;
const cap = (v: number) => Math.min(MOST, Math.max(-MOST, v));

export class Shaker {
  private amp = 0; private left = 0; private span = 1; private t = 0; private sx = 1; private sy = 1;
  private kx = new Spring(4.5, 0.35); private ky = new Spring(4.5, 0.35); private zoom = new Spring(2.5, 0.6);
  private kept = [0, 0, 0, 0]; private inverse: THREE.Matrix4 | null = null;

  private get level(): number { const k = this.left / this.span; return this.amp * k * k; }
  /** Rung: `a` ở đỉnh, tắt dần trong `sec` giây. Chồng nhau thì cộng theo năng lượng: mười cú nhỏ không thành một cơn chóng mặt. */
  shake(a: number, sec = 0.35): void {
    if (a <= 0) return;
    const now = this.level;
    // cú mới át cú cũ thì bắt nhịp lại từ đỉnh, không thì nó có thể rơi đúng lúc hình đang đi qua chỗ yên
    if (a > now) { this.t = 0; this.sx = Math.random() < 0.5 ? -1 : 1; this.sy = Math.random() < 0.5 ? -1 : 1; }
    this.amp = cap(Math.hypot(now, a)); this.span = this.left = Math.max(this.left, sec);
  }
  /** Giật: camera bị đẩy về (x phải, y lên) trên màn hình rồi nảy về. */
  kick(x: number, y: number): void { this.kx.x = cap(this.kx.x + x); this.ky.x = cap(this.ky.x + y); }
  /** Bật góc nhìn: 0,03 = hình lùi ra 3% rồi về, âm = chúi vào. */
  punch(k: number): void { this.zoom.x = Math.min(0.08, Math.max(-0.08, this.zoom.x + k)); }
  /** Dời hình cho khung sắp vẽ. Trả false khi đang yên: không đụng gì tới camera. */
  push(cam: THREE.PerspectiveCamera): boolean {
    const { kx, ky, zoom, t, kept } = this, a = this.level;
    if (!a && kx.still && ky.still && zoom.still) return false;
    // cos: khung đầu tiên đã ở đỉnh, trùng với chớp và tiếng. Hai nhịp lệch nhau cho khỏi đều như máy
    const x = cap((Math.cos(t * 65) * 0.6 + Math.cos(t * 107) * 0.4) * a * this.sx + kx.x), y = cap((Math.cos(t * 75) * 0.6 + Math.cos(t * 99) * 0.4) * a * this.sy + ky.x);
    const P = cam.projectionMatrix, e = P.elements, k = 1 / (1 + zoom.x);
    (this.inverse ??= P.clone()).copy(cam.projectionMatrixInverse);
    kept[0] = e[0]; kept[1] = e[5]; kept[2] = e[8]; kept[3] = e[9];
    e[0] *= k; e[5] *= k; e[8] = e[8] * k + (2 * x) / cam.aspect; e[9] = e[9] * k + 2 * y;
    cam.projectionMatrixInverse.copy(P).invert();
    return true;
  }
  pop(cam: THREE.PerspectiveCamera): void {
    const e = cam.projectionMatrix.elements, k = this.kept;
    e[0] = k[0]; e[5] = k[1]; e[8] = k[2]; e[9] = k[3];
    cam.projectionMatrixInverse.copy(this.inverse!);
  }
  /** Gọi sau khi vẽ, để khung đầu tiên thấy đúng đỉnh. */
  step(dt: number): void {
    this.t += dt; this.left = Math.max(0, this.left - dt);
    this.kx.step(dt); this.ky.step(dt); this.zoom.step(dt);
  }
  /** cắt cảnh, đổi màn */
  clear(): void { this.left = 0; for (const s of [this.kx, this.ky, this.zoom]) s.x = s.v = 0; }
}
