import type { Rod } from '../contracts.ts';
import { depthAt, DIORAMA_R, onDeck } from './island.ts';
import { clamp } from '@hub/core/math.ts';

type V3 = { x: number; y: number; z: number };

/** yaw 0 = -Z, dương = quay trái. */
export function castTarget(from: { x: number; z: number }, yaw: number, charge: number, rod: Rod): { x: number; z: number; dist: number } {
  const c = clamp(charge, 0, 1), dist = 3 + (rod.cast - 3) * c ** 1.1;
  return { x: from.x - Math.sin(yaw) * dist, z: from.z - Math.cos(yaw) * dist, dist };
}
export const flightTime = (dist: number): number => 0.6 + 0.7 * clamp((dist - 3) / 25, 0, 1);
/** Cung bay, k 0..1. Truyền `out` để khỏi cấp phát mỗi khung. */
export function flight(from: V3, to: { x: number; z: number }, k: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
  const t = clamp(k, 0, 1), h = 0.8 + 0.12 * Math.hypot(to.x - from.x, to.z - from.z);
  out.x = from.x + (to.x - from.x) * t;
  out.z = from.z + (to.z - from.z) * t;
  out.y = from.y * (1 - t) + 4 * h * t * (1 - t);
  return out;
}
export const validWater = (x: number, z: number): boolean => depthAt(x, z) > 0.35 && Math.hypot(x, z) <= DIORAMA_R - 4 && !onDeck(x, z);
