// Điện Ngủ: luật tiếng ồn và vùng nhìn của Mõ Canh. Server tính, client vẽ bằng đúng hàm này.
import { SLEEP } from './config.ts';
import { angDiff, yawTo } from './shapes.ts';
import type { ClassId, Slot, V2 } from './types.ts';
import type { World } from './world.ts';

/** self: tại người làm · aim: tại chỗ đặt chiêu · proj: chỗ đạn dừng */
export type NoiseAt = 'self' | 'aim' | 'proj';
export interface Noise { r: number; at: NoiseAt }
const n = (r: number, at: NoiseAt): Noise => ({ r, at });
const { a: A, q: Q, r: R, oil: OIL } = SLEEP.noise;
const NOISE: Record<ClassId, Record<Slot, Noise | null>> = {
  warrior: { a: n(A, 'self'), b: null, q: n(Q, 'self'), r: n(R, 'self') },
  mage: { a: n(A, 'proj'), b: null, q: n(Q, 'aim'), r: n(R, 'aim') },
  healer: { a: n(A, 'proj'), b: null, q: null, r: n(R, 'self') },
  // bình dầu kêu lúc vũng dầu hiện ra, chung với bình dầu khiêng ném
  archer: { a: n(A, 'proj'), b: null, q: n(Q, 'aim'), r: n(R, 'aim') },
  heracles: { a: n(A, 'self'), b: n(A, 'self'), q: n(Q, 'self'), r: n(R, 'self') },
  orpheus: { a: n(A, 'proj'), b: null, q: null, r: n(R, 'self') },
  medusa: { a: n(A, 'self'), b: null, q: n(Q, 'aim'), r: n(R, 'self') },
  perseus: { a: n(A, 'self'), b: null, q: null, r: n(R, 'aim') },
  // bình dầu kêu lúc vũng dầu hiện ra, chung với bình dầu khiêng ném; ngựa gỗ kêu lúc nổ
  odysseus: { a: n(A, 'proj'), b: null, q: n(Q, 'aim'), r: n(R, 'aim') },
  circe: { a: n(A, 'proj'), b: n(Q, 'aim'), q: n(Q, 'aim'), r: n(R, 'self') },
};
/** tiếng ồn của một chiêu, null = êm */
export const noiseOf = (cls: ClassId, s: Slot): Noise | null => NOISE[cls][s];
export const OIL_NOISE = OIL;

/** tầm nhìn theo một hướng: tường và cột cao chặn */
export const coneRay = (w: World, x: number, z: number, yaw: number): number => w.ray(x, z, Math.sin(yaw), Math.cos(yaw), SLEEP.view.r);
/** Người đứng ở p có lọt vùng nhìn của lính canh ở e (quay yaw) không. */
export function coneSees(w: World, e: V2, yaw: number, p: V2): boolean {
  const d = Math.hypot(p.x - e.x, p.z - e.z);
  if (d > SLEEP.view.r) return false;
  if (d < 1e-3) return true;
  const to = yawTo(e.x, e.z, p.x, p.z);
  return Math.abs(angDiff(to, yaw)) <= SLEEP.view.a / 2 && coneRay(w, e.x, e.z, to) >= d - 1e-3;
}
