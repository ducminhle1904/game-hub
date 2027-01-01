// Hình học của vách tre, dùng cho luật khép, vùng báo và bot.
import type { BambooWall, Shape } from './types.ts';

/** tên người chơi gọi hai dãy, theo `BambooRow` */
export const ROW_NAME = ['ngà', 'lam'] as const;
/** vùng khép của một vách, để `inShape` và `tele` cùng đọc */
export const bandOf = (w: BambooWall): { shape: Shape; x: number; z: number; yaw: number } =>
  (w.r ? { shape: { k: 'line', l: w.len, w: w.w }, x: w.x, z: w.z - w.len / 2, yaw: 0 } : { shape: { k: 'line', l: w.len, w: w.w }, x: w.x - w.len / 2, z: w.z, yaw: Math.PI / 2 });
