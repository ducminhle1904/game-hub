// Phần thuần của điều khiển: phím đang giữ -> bit nút và hướng đi. Tách riêng để test không cần trình duyệt.
import { BTN } from '../../../shared/types.ts';

export function btnBits(k: ReadonlySet<string>): number {
  return (k.has('ShiftLeft') || k.has('ShiftRight') ? BTN.RUN : 0) | (k.has('Space') ? BTN.JUMP : 0)
    | (k.has('MouseR') ? BTN.AIM : 0) | (k.has('MouseL') ? BTN.FIRE : 0) | (k.has('KeyE') ? BTN.USE : 0);
}
/** WASD theo hướng camera nhìn (sin yaw, cos yaw); bên phải màn hình là (-cos, sin). Dài tối đa 1. */
export function moveDir(k: ReadonlySet<string>, yaw: number, out = { mx: 0, mz: 0 }): { mx: number; mz: number } {
  const f = +k.has('KeyW') - +k.has('KeyS'), r = +k.has('KeyD') - +k.has('KeyA'), n = Math.hypot(f, r) || 1, s = Math.sin(yaw), c = Math.cos(yaw);
  out.mx = (f * s - r * c) / n; out.mz = (f * c + r * s) / n;
  return out;
}
