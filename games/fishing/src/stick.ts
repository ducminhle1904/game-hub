// Độ lệch cần ảo (-1..1, y dương = lên) → đi, lái, ghìm cần. Thuần tính toán, để test.
import { clamp } from '@hub/core/math.ts';

type Vec = Readonly<{ x: number; y: number }>;
/** Mỗi trục như một cặp phím: gần giữa thì 0, tới 80% là hết cỡ; đẩy chéo hết cỡ thì cả hai trục đều hết cỡ. */
function axes(v: Vec): [number, number] {
  const top = Math.max(Math.abs(v.x), Math.abs(v.y)), k = top ? Math.hypot(v.x, v.y) / top : 0;
  const one = (a: number) => (Math.abs(a) < 0.15 ? 0 : clamp(a * 1.25, -1, 1));
  return [one(v.x * k), one(v.y * k)];
}
/** Đi bộ: đẩy vừa thì đi, đẩy hết cỡ thì chạy. */
export function walkStick(v: Vec, out: { x: number; y: number }): boolean {
  const d = Math.hypot(v.x, v.y), k = d ? Math.min(1, d / 0.85) / d : 0;
  out.x = v.x * k; out.y = v.y * k;
  return d >= 0.95;
}
/** Trận vừa hết mà ngón còn đẩy cần để ghìm: chưa tính là đi hay lái cho tới khi cần về giữa, không thì trôi khỏi chỗ đang đứng. */
export const stillFighting = (held: boolean, fighting: boolean, v: Vec): boolean => (held || fighting) && (v.x !== 0 || v.y !== 0);
/** Thuyền: x = lái, y = ga. */
export function boatStick(v: Vec, out: { x: number; y: number }): void { [out.x, out.y] = axes(v); }
/** Trận kéo cá: ngang = ghìm, kéo xuống = hạ cần. Hạ và ghìm cùng lúc được, như giữ hai phím. */
export function fightStick(v: Vec): { steer: number; lower: boolean } { const [x, y] = axes(v); return { steer: x, lower: y < -0.7 }; }
