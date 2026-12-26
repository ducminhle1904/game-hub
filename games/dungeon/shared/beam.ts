// Đường đi của tia sáng qua các gương. Server dùng để biết đã giải xong, client dùng để vẽ.
import type { ObjDef, V2 } from './types.ts';
import type { World } from './world.ts';

const DIR = Math.PI / 4;
/** Hướng 0..7 thành véc-tơ: hướng i = góc i * 45°, 0 nhìn về +Z, 2 nhìn về +X. */
export const dirOf = (i: number): V2 => ({ x: Math.sin(i * DIR), z: Math.cos(i * DIR) });
export interface BeamPath { /** các điểm gãy, từ nguồn */ pts: V2[]; /** tia tới được pha lê */ lit: boolean }

/** `objs` là trạng thái hiện tại của gương và pha lê (v của gương là hướng pháp tuyến). Gương hai mặt đều phản xạ. */
export function trace(w: World, src: ObjDef, mirrors: ObjDef[], crystal: ObjDef, max = 40): BeamPath {
  const pts: V2[] = [{ x: src.x, z: src.z }];
  let d = dirOf(src.v), at = pts[0], last: ObjDef | null = null;
  for (let bounce = 0; bounce < 12; bounce++) {
    let best = w.ray(at.x, at.z, d.x, d.z, max), hit: ObjDef | null = null;
    for (const o of [...mirrors, crystal]) {
      if (o === last) continue;
      const f = (o.x - at.x) * d.x + (o.z - at.z) * d.z, side = Math.abs((o.x - at.x) * d.z - (o.z - at.z) * d.x);
      if (f > 0.05 && side < 0.6 && f < best + 0.7) { best = f; hit = o; }
    }
    if (!hit) { pts.push({ x: at.x + d.x * best, z: at.z + d.z * best }); return { pts, lit: false }; }
    at = { x: hit.x, z: hit.z }; pts.push(at);
    if (hit === crystal) return { pts, lit: true };
    const n = dirOf(hit.v), k = d.x * n.x + d.z * n.z;
    // tia trượt dọc mặt gương thì tắt
    if (Math.abs(k) < 0.05) return { pts, lit: false };
    d = { x: d.x - 2 * k * n.x, z: d.z - 2 * k * n.z }; last = hit;
  }
  return { pts, lit: false };
}
