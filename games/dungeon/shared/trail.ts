// Vết chân của đoàn hồn theo sau Orpheus: đường anh vừa đi, cắt còn `len` mét. Server tính trúng, client vẽ theo đúng hàm này.
import type { V2 } from './types.ts';

/** điểm cách nhau dưới ngần này thì chỉ dời đầu đường, khỏi dồn cả trăm điểm một chỗ */
const GAP = 0.3;

/** Lúc mới gọi: đoạn thẳng `len` m sau lưng. Điểm đầu là chỗ đang đứng. */
export const newTrail = (x: number, z: number, yaw: number, len: number): V2[] => [{ x, z }, { x: x - Math.sin(yaw) * len, z: z - Math.cos(yaw) * len }];

/** Ghi chỗ đang đứng rồi cắt đuôi cho đường dài đúng `len` m. Sửa thẳng vào `t`. */
export function pushTrail(t: V2[], x: number, z: number, len: number): void {
  if (t.length > 1 && Math.hypot(x - t[1].x, z - t[1].z) < GAP) t[0] = { x, z };
  else t.unshift({ x, z });
  let left = len;
  for (let i = 1; i < t.length; i++) {
    const a = t[i - 1], b = t[i], d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d < left) { left -= d; continue; }
    const k = d ? left / d : 0;
    t[i] = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
    t.length = i + 1;
    return;
  }
}

/** Điểm trên đường gần (x,z) nhất nếu (x,z) nằm trong dải rộng `w` (cộng bán kính `pad`), không thì null. */
export function inTrail(t: readonly V2[], x: number, z: number, w: number, pad = 0): V2 | null {
  for (let i = 1; i < t.length; i++) {
    const a = t[i - 1], b = t[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const k = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0, px = a.x + dx * k, pz = a.z + dz * k;
    if (Math.hypot(x - px, z - pz) <= w / 2 + pad) return { x: px, z: pz };
  }
  return null;
}
