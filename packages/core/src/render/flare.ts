// Ánh chớp hắt lên cảnh và sóng ép không khí, tính trong bước cuối của hậu kỳ (`FINAL`). Không phải đèn thật: thêm đèn giữa trận là mọi vật liệu phải dịch lại shader,
// để sẵn đèn tắt thì mọi điểm ảnh vẫn trả tiền cho nó ở mọi khung. Ở đây không có cú nào thì không tốn gì.
import * as THREE from 'three';

export interface Burst { x: number; y: number; z: number; color: THREE.ColorRepresentation; /** cùng thang với `intensity` của PointLight */ power: number; /** tầm sáng, mét */ r: number; sec: number }
export interface Wave { x: number; y: number; z: number; /** bán kính lúc tan, mét */ r: number; sec: number; /** méo nhiều nhất, phần của chiều cao màn hình */ k: number }
interface Light { at: THREE.Vector3; color: THREE.Color; power: number; r: number; t: number; sec: number }

/** số chớp cùng lúc */ export const BURSTS = 3;
/** Quá ba cú chớp trong một giây có thể gây co giật: cú thứ tư trở đi chỉ còn chừng này. */ const SOFT = 0.3;
/** dưới mức này thì không tính là chớp cả màn hình */ const STRONG = 40;

export class Flare {
  readonly lights: Light[] = Array.from({ length: BURSTS }, () => ({ at: new THREE.Vector3(), color: new THREE.Color(), power: 0, r: 1, t: 1, sec: 1 }));
  readonly ring = { at: new THREE.Vector3(), r: 1, k: 0, t: 1, sec: 1 };
  private now = 0; private recent = [-9, -9, -9];

  /** độ mạnh lúc này của một chớp */ static power(l: Light): number { const k = 1 - l.t / l.sec; return k > 0 ? l.power * k * k : 0; }
  get lit(): boolean { return this.lights.some((l) => l.t < l.sec); }
  get waving(): boolean { return this.ring.t < this.ring.sec; }
  get on(): boolean { return this.waving || this.lit; }

  burst(b: Burst): void {
    let { power } = b;
    if (power <= 0) return;
    // sát nhau dưới 0,1 giây thì mắt thấy là một cú
    if (power >= STRONG && this.now - this.recent[2] > 0.1) {
      if (this.now - this.recent[0] < 1) power *= SOFT;
      else { this.recent.shift(); this.recent.push(this.now); }
    }
    const l = this.lights.reduce((m, q) => (Flare.power(q) < Flare.power(m) ? q : m));
    if (Flare.power(l) > power) return;
    l.at.set(b.x, b.y, b.z); l.color.set(b.color); l.power = power; l.r = b.r; l.sec = Math.max(0.05, b.sec); l.t = 0;
  }
  wave(w: Wave): void {
    const { ring } = this;
    if (w.k <= 0 || (this.waving && ring.k * (1 - ring.t / ring.sec) > w.k)) return;
    ring.at.set(w.x, w.y, w.z); ring.r = w.r; ring.k = Math.min(0.03, w.k); ring.sec = Math.max(0.05, w.sec); ring.t = 0;
  }
  /** Gọi sau khi vẽ, để khung đầu tiên thấy đúng đỉnh. */
  step(dt: number): void { this.now += dt; for (const l of this.lights) l.t += dt; this.ring.t += dt; }
  clear(): void { for (const l of this.lights) l.t = l.sec; this.ring.t = this.ring.sec; }
}
