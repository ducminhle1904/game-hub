// Sân Gốc Chiên Đàn tính theo thân Mộc Tinh: server dùng cho luật, client dùng để vẽ quả gỗ, lối lăn và góc camera. Tầng lật được nên không chỗ nào viết cứng hướng bắc nam.
import { TREANT } from './config.ts';
import type { FloorData, FloorRoom, V2 } from './types.ts';

export interface Yard { room: FloorRoom; /** tâm sân */ cx: number; cz: number; /** chỗ thân mọc */ x: number; z: number; /** mặt thân quay về phía z này: 1 hay -1 */ f: 1 | -1 }
const cache = new WeakMap<FloorData, Yard | null>();
export function yardOf(f: FloorData): Yard | null {
  let y = cache.get(f);
  if (y === undefined) {
    const room = f.rooms.find((r) => r.boss === 'treant');
    const cx = room ? (room.x0 + room.x1) / 2 : 0, cz = room ? (room.z0 + room.z1) / 2 : 0, edge = f.bamboo?.treant?.edge[0], s = edge && edge.z > cz ? -1 : 1;
    cache.set(f, (y = room && edge ? { room, cx, cz, x: cx, z: cz - s * TREANT.back, f: s } : null));
  }
  return y;
}
/** hướng mặt trước của thân */
export const frontYaw = (y: Yard): number => (y.f > 0 ? 0 : Math.PI);

/** chỗ trong sân: x tính từ giữa, z tính từ giữa về phía trước mặt trùm */
export const spot = (y: Yard, x: number, z: number): V2 => ({ x: y.cx + x, z: y.cz + y.f * z });
/** giữa rễ cái, chỗ cây phải đè trúng */
export const rootAt = (y: Yard): V2 => ({ x: y.x, z: y.z + y.f * TREANT.root.z });

/** Lệch tối đa bao nhiêu m thì mũi cọc còn đâm trúng, sau `miss` con nước trượt liền nhau. Số con trượt nằm ở `v` của món `brink`, nên vào lại giữa trận vẫn đúng. */
export const aimTol = (miss: number): number => Math.min(TREANT.flood.off, TREANT.flood.tol + TREANT.flood.ease * miss);

/** mép bãi đất ở đoạn cuối: trước nó là nước, cách tâm sân chừng này m về phía thân */
export const BRINK = 5;

const R = TREANT.roll;
/** đầu lối lăn của bên `side` (-1 phía x nhỏ, 1 phía x lớn) */
export const laneStart = (y: Yard, side: number): V2 => ({ x: y.cx + side * R.x, z: y.cz - y.f * R.from });
/** Quả gỗ sau `t` giây rời đầu lối; stop = quãng tới vách tre đang mọc, 0 = không có vách. back = đang dội về thân, done = đã hết đường. */
export function fruitAt(y: Yard, side: number, t: number, stop: number, out: { x: number; z: number; back: boolean; done: boolean } = { x: 0, z: 0, back: false, done: false }): typeof out {
  const a = laneStart(y, side), d = R.speed * Math.max(0, t), end = stop || R.len;
  out.back = false; out.done = false;
  if (d < end) { out.x = a.x; out.z = a.z + y.f * d; return out; }
  if (!stop) { out.x = a.x; out.z = a.z + y.f * end; out.done = true; return out; }
  const bx = a.x, bz = a.z + y.f * stop, l = Math.hypot(y.x - bx, y.z - bz), k = Math.min(1, (d - stop) / l);
  out.x = bx + (y.x - bx) * k; out.z = bz + (y.z - bz) * k; out.back = true; out.done = k >= 1;
  return out;
}
