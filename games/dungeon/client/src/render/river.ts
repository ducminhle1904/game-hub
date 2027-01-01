// Hình của river.glb (sông, bè, hạc, ếch): nạp một lần, chỉ ở tầng Sông Bạch Hạc.
import type * as THREE from 'three';
import { loadSolids } from './assets.ts';

let glb = new Map<string, THREE.BufferGeometry>();
export async function loadRiver(): Promise<void> { glb = await loadSolids('river'); }
const flat = new Map<string, THREE.BufferGeometry>();
/** không chỉ số, để gộp chung được với hình dựng bằng code */
export function river(name: string): THREE.BufferGeometry {
  let g = flat.get(name);
  if (!g) { const src = glb.get(name); if (!src) throw new Error(`Thiếu hình ${name} trong river.glb`); flat.set(name, (g = src.toNonIndexed())); }
  return g;
}
