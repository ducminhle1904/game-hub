// Vùng đánh: server tính trúng, client vẽ báo trước, cùng một hàm nên không bao giờ lệch.
import type { Shape } from './types.ts';

/** Điểm (px,pz) có thân bán kính pad chạm vùng đặt tại (x,z) quay yaw không. line và cone toả từ (x,z) về phía trước. */
export function inShape(s: Shape, x: number, z: number, yaw: number, px: number, pz: number, pad = 0): boolean {
  const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz);
  if (s.k === 'circle') return d <= s.r + pad;
  if (s.k === 'ring') return d >= s.r0 - pad && d <= s.r1 + pad;
  const f = dx * Math.sin(yaw) + dz * Math.cos(yaw), side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
  if (s.k === 'line') return f >= -pad && f <= s.l + pad && side <= s.w / 2 + pad;
  if (d > s.r + pad) return false;
  if (d <= pad) return true;
  // nới góc theo bề ngang của thân
  return Math.atan2(side, f) <= s.a / 2 + Math.asin(Math.min(1, pad / d));
}
export const angDiff = (a: number, b: number): number => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
/** yaw nhìn từ a tới b */
export const yawTo = (ax: number, az: number, bx: number, bz: number): number => Math.atan2(bx - ax, bz - az);
