import type { Boat } from '../contracts.ts';
import { DECKS, depthAt, DIORAMA_R, OBSTACLES, POI } from './island.ts';

const MAX = 7, BACK = 2, PAD = 0.9;
const TRY = [0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function blocked(x: number, z: number): boolean {
  if (depthAt(x, z) < 0.6 || Math.hypot(x, z) > DIORAMA_R + 4) return true;
  for (const k of DECKS) if (x > k.x0 - PAD && x < k.x1 + PAD && z > k.z0 - PAD && z < k.z1 + PAD) return true;
  for (const o of OBSTACLES) if (Math.hypot(x - o.x, z - o.z) < o.r + PAD) return true;
  return false;
}

/** throttle -1..1, steer -1..1 (dương = phải). Cập nhật tại chỗ. */
export function stepBoat(b: Boat, dt: number, throttle: number, steer: number, wind: number): void {
  const th = Math.min(1, Math.max(-1, throttle)), goal = th > 0 ? MAX * th : BACK * th;
  // Có quán tính; đạp ngược chiều thì hãm nhanh hơn
  b.speed += (goal - b.speed) * (1 - Math.exp(-dt * (goal * b.speed < 0 ? 1.6 : th ? 0.7 : 0.45)));
  if (Math.abs(b.speed) < 0.02 && !th) b.speed = 0;
  // Rẽ theo tốc độ; đang ga thì vẫn xoay nhẹ được để gỡ khỏi mép
  const turn = Math.max(-1, Math.min(1, b.speed / 3)) || (th ? Math.sign(th) * 0.25 : 0);
  const grip = th && Math.abs(turn) < 0.25 ? Math.sign(th) * 0.25 : turn;
  b.heading = wrap(b.heading + Math.min(1, Math.max(-1, steer)) * grip * 1.2 * dt);

  const vx = Math.sin(b.heading) * b.speed + (b.speed ? wind * 0.2 : 0), vz = -Math.cos(b.heading) * b.speed;
  const dx = vx * dt, dz = vz * dt;
  if (!blocked(b.x + dx, b.z + dz)) { b.x += dx; b.z += dz; return; }
  // Trượt dọc mép: thử lệch hướng dần
  for (const a of TRY) {
    const c = Math.cos(a), s = Math.sin(a), sx = (dx * c - dz * s) * c, sz = (dx * s + dz * c) * c;
    if (blocked(b.x + sx, b.z + sz)) continue;
    b.x += sx; b.z += sz;
    b.heading = wrap(b.heading + a * Math.min(1, dt * 1.5));
    b.speed *= Math.exp(-dt * 1.5);
    return;
  }
  b.speed *= -0.2;
}

export const atEdge = (b: Boat): boolean => Math.hypot(b.x, b.z) > DIORAMA_R - 5;
export const mooring = (): Boat => ({ x: POI.boat.x, z: POI.boat.z, heading: wrap(Math.PI - POI.boat.ry), speed: 0 });
/** Điểm trên cầu gần nhất trong 3 m để bước lên, không có thì null. */
export function canLand(b: Boat): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null, near = 3;
  for (const k of DECKS) {
    const d = Math.hypot(b.x - Math.min(k.x1, Math.max(k.x0, b.x)), b.z - Math.min(k.z1, Math.max(k.z0, b.z)));
    if (d > near) continue;
    near = d;
    best = { x: Math.min(k.x1 - 0.3, Math.max(k.x0 + 0.3, b.x)), z: Math.min(k.z1 - 0.3, Math.max(k.z0 + 0.3, b.z)) };
  }
  return best;
}
