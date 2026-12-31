// Cú nhảy hay lao của quái: server dời thân, client vẽ, cùng một hàm nên không lệch nhau.

/** t0 rời đất, t1 chạm đất (giờ server), up = đỉnh cao (m), 0 = lao sát đất */
export interface Leap { fx: number; fz: number; x: number; z: number; t0: number; t1: number; up: number }
export interface LeapPos { x: number; z: number; y: number; /** 0..1 */ k: number }

/** Chỗ của thân lúc t: ngang gần đều, nhanh chậm nhẹ ở hai đầu; cao theo parabol. out: khỏi cấp phát mỗi khung. */
export function leapAt(l: Leap, t: number, out: LeapPos = { x: 0, z: 0, y: 0, k: 0 }): LeapPos {
  const k = Math.min(1, Math.max(0, (t - l.t0) / (l.t1 - l.t0))), e = k + (k * k * (3 - 2 * k) - k) * 0.35;
  // hai đầu trả đúng số gốc, không lệch vì làm tròn
  out.x = k === 1 ? l.x : l.fx + (l.x - l.fx) * e; out.z = k === 1 ? l.z : l.fz + (l.z - l.fz) * e;
  out.y = l.up * 4 * k * (1 - k); out.k = k;
  return out;
}
