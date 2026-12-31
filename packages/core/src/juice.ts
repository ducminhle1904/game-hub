// Một khoảnh khắc, mọi giác quan: camera, ánh chớp, sóng ép và nhạc cùng phản ứng trong một khung, cùng độ mạnh, cùng tắt theo khoảng cách.
// Mỗi game khai một bảng khoảnh khắc rồi gọi `fire`; muốn chỉnh cú nổ thì sửa một dòng, không đi tìm bốn chỗ.
import type * as THREE from 'three';
import type { Flare } from './render/flare.ts';
import type { Shaker } from './render/shake.ts';

/** Lớp nào bỏ trống thì lớp đó im. Rung, giật, sóng tính bằng phần của chiều cao màn hình: 0,01 = 1%. */
export interface Moment {
  /** rung: [ở đỉnh, tắt trong mấy giây] */ shake?: readonly [a: number, sec: number];
  /** giật theo `dir`, không có hướng thì đẩy ra xa `at` */ kick?: number;
  /** bật góc nhìn: dương là lùi ra, âm là chúi vào */ punch?: number;
  /** ánh chớp hắt lên cảnh. `up`: cao hơn `at` mấy mét */ flash?: { color: number; power: number; r: number; sec: number; up?: number };
  /** sóng ép không khí: bán kính mét, giây, độ méo */ wave?: readonly [r: number, sec: number, k: number];
  /** nhạc lùi: [còn lại 0..1, giữ mấy giây] */ duck?: readonly [to: number, sec: number];
  /** mét: từ đây trở ra camera và nhạc không phản ứng. Không khai thì xa mấy cũng như nhau */ range?: number;
}
export interface Cue {
  at?: { x: number; y?: number; z: number } | null;
  /** hướng của lực, dài 1; `y` là lên trên */ dir?: { x: number; y?: number; z: number } | null;
  /** độ mạnh, nhân vào mọi lớp */ k?: number;
  /** thay màu, tầm của bảng: nổ lửa hay nổ băng, bom to hay nhỏ */ color?: number; r?: number;
}
/** `dir` của súng mình: nòng hất lên dù đang ngắm ngang hay chúi xuống */
export const RECOIL = { x: 0, y: 1, z: 0 };
export interface JuiceOptions<K extends string> {
  /** `createPipeline(...)` */ pipe: { readonly shaker: Shaker; readonly flare: Flare }; camera: THREE.PerspectiveCamera;
  moments: Record<K, Moment>;
  /** chỗ người chơi đang đứng, để tính xa gần */ ear(): { x: number; z: number };
  /** 0..1: thanh rung màn hình của người chơi */ amount(): number;
  /** máy hoặc người chơi xin giảm chuyển động: rung còn 30%, chớp dịu, không bật góc nhìn, không méo hình */ calm(): boolean;
  duck?(to: number, sec: number): void;
}

export function createJuice<K extends string>(o: JuiceOptions<K>) {
  const { shaker, flare } = o.pipe, E = o.camera.matrixWorld.elements;
  return {
    fire(name: K, { at, dir, k = 1, color, r }: Cue = {}): void {
      const m = o.moments[name], calm = o.calm(), ear = o.ear();
      const dx = at ? ear.x - at.x : 0, dz = at ? ear.z - at.z : 0, far = Math.hypot(dx, dz);
      const near = m.range && at ? Math.max(0, 1 - far / m.range) * k : k, body = near * o.amount() * (calm ? 0.3 : 1);
      if (m.shake) shaker.shake(m.shake[0] * body, m.shake[1]);
      if (m.kick && body > 0) {
        const x = dir ? dir.x : far > 0.01 ? dx / far : 0, y = dir?.y ?? 0, z = dir ? dir.z : far > 0.01 ? dz / far : 0;
        // hướng trên mặt đất chiếu lên màn hình; camera nhìn ngang thì lực dội thẳng vào mặt không có hướng nào trên màn hình: hất lên
        const flat = 1 - Math.hypot(E[4], E[6]), sx = x * E[0] + y * E[1] + z * E[2], sy = x * E[4] + y * E[5] + z * E[6] + (x * E[8] + z * E[10]) * 0.6 * flat, l = Math.max(1, Math.hypot(sx, sy));
        shaker.kick((sx / l) * m.kick * body, (sy / l) * m.kick * body);
      }
      if (m.punch && !calm) shaker.punch(m.punch * body);
      if (at && m.flash) { const f = m.flash; flare.burst({ x: at.x, y: (at.y ?? 0) + (f.up ?? 0), z: at.z, color: color ?? f.color, power: f.power * k * (calm ? 0.4 : 1), r: r ? r * 3 : f.r, sec: f.sec }); }
      if (at && m.wave && !calm) flare.wave({ x: at.x, y: at.y ?? 0, z: at.z, r: r ?? m.wave[0], sec: m.wave[1], k: m.wave[2] * k * o.amount() });
      if (m.duck && near > 0.05) o.duck?.(1 - (1 - m.duck[0]) * Math.min(1, near), m.duck[1]);
    },
  };
}
export type Juice<K extends string> = ReturnType<typeof createJuice<K>>;
