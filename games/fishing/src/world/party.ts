// Ăn mừng: hoa giấy + tia nước; huyền thoại thì thêm pháo hoa và chớp sáng cảnh.
import * as THREE from 'three';
import { ATMOS } from './atmos.ts';
import { PAPER, SPARK, type Bits } from './bits.ts';

const HEX = [0xff5a6e, 0xffc23d, 0x4fe0a8, 0x49b8ff, 0xc77dff, 0xff8a3d, 0xfff2c4];
const COLS = HEX.map((h) => new THREE.Color(h)), HOT = HEX.map((h) => new THREE.Color(h).multiplyScalar(1.5)), WET = new THREE.Color(1.2, 1.5, 1.6);
const R = () => Math.random() - 0.5;
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** `shell`: một quả pháo hoa vừa bay lên, 0,6 giây nữa thì nở */
export function buildParty(bits: Bits, shell: (x: number, z: number) => void) {
  const N = 7, sh = Array.from({ length: N }, () => ({ t: -1, x: 0, y: 0, z: 0, c: 0, up: false }));
  let burst = 0;
  const confetti = (x: number, y: number, z: number, n: number, spread: number) => {
    for (let i = 0; i < n; i++) bits.emit(PAPER, x + R() * 0.4, y, z + R() * 0.4, R() * spread, 2.5 + Math.random() * 3.5, R() * spread, 1.8 + Math.random() * 1.2, 0.07 + Math.random() * 0.05, 4.5, 1.3, pick(COLS));
  };
  const at = new THREE.Vector3(), vel = new THREE.Vector3();
  /** bắn từ NGOÀI hai góc dưới, lệch nhau tới 0,25 s: lúc làm chậm thời gian cũng chỉ thấy giấy bay vào. Xa hơn con cá đang khoe (0,9 m) để không che nó */
  const cannons = (cam: THREE.Camera, big: boolean) => {
    const e = cam.projectionMatrix.elements;
    cam.updateWorldMatrix(true, false);
    for (let i = 0, n = big ? 220 : 110; i < n; i++) {
      const side = i % 2 ? 1 : -1, depth = 1.55 + Math.random() * 0.8, k = depth / 1.9;
      at.set((side * depth) / e[0] * (1.08 + Math.random() * 0.45), (-depth / e[5]) * (0.55 + Math.random() * 0.85), -depth).applyMatrix4(cam.matrixWorld);
      vel.set(-side * (1.2 + Math.random() * 4.8) * k, (2.8 + Math.random() * 4.6) * k, R() * 0.5).applyQuaternion(cam.quaternion);
      bits.emit(PAPER, at.x, at.y, at.z, vel.x, vel.y, vel.z, 1.6 + Math.random() * 1.3, 0.017 + Math.random() * 0.012, 1.9, 2.5, pick(COLS), Math.random() * 0.25);
    }
  };
  return {
    celebrate(x: number, z: number, big: boolean, cam?: THREE.Camera) {
      if (cam) cannons(cam, big);
      else {
        confetti(x, 0.5, z, big ? 110 : 45, big ? 7 : 3.5);
        for (let i = 0; i < 24; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 2; bits.emit(SPARK, x, 0.2, z, Math.cos(a) * v, 3 + Math.random() * 3, Math.sin(a) * v, 0.8, 0.035, 9.8, 0.2, WET); }
      }
      if (!big) return;
      const n = 5 + Math.floor(Math.random() * 3);
      for (let i = 0; i < N; i++) {
        const s = sh[i];
        s.t = i < n ? 0.6 + (i * 3.3) / n : -1; s.up = false;
        s.x = x + (i % 2 ? 1 : -1) * (2 + Math.random() * 11); s.z = z - 12 + R() * 14; s.y = 7 + Math.random() * 7; s.c = (i * 3 + 1) % HOT.length;
      }
    },
    update(dt: number) {
      for (const s of sh) {
        if (s.t < 0) continue;
        s.t -= dt;
        if (!s.up && s.t < 0.6) {
          // quả đạn bay lên
          s.up = true; shell(s.x, s.z);
          for (let i = 0; i < 5; i++) bits.emit(SPARK, s.x + R() * 0.1, 0.5 - i * 0.25, s.z, 0, (s.y - 0.5) / 0.6, 0, 0.6 - i * 0.02, 0.11 - i * 0.015, 0, 0, HOT[6]);
        }
        if (s.t >= 0) continue;
        const n = ATMOS.lowFx ? 36 : 80, speed = 10 + Math.random() * 4, second = HOT[(s.c + 2) % HOT.length];
        for (let i = 0; i < n; i++) {
          // phân bố đều trên mặt cầu
          const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, v = speed * (i % 4 ? 1 : 0.55);
          bits.emit(SPARK, s.x, s.y, s.z, Math.cos(a) * r * v, y * v, Math.sin(a) * r * v, 1.3 + Math.random() * 0.5, 0.13, 3.2, 2, i % 4 ? HOT[s.c] : second);
        }
        burst = 1; ATMOS.burst.copy(COLS[s.c]);
      }
      burst = Math.max(0, burst - dt * 2.2);
      ATMOS.burstK = burst * burst * ATMOS.motion;
    },
  };
}
