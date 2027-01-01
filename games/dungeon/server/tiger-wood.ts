// Cọp đâm vào cây: đường vồ vướng cây đứng hay thân nằm nào. Để ngoài hàm vồ, vì hồn cọp của Mộc Tinh vồ xuyên qua cây.
import { TIGER } from '../shared/config.ts';
import { trunkBox } from '../shared/fell.ts';
import type { ObjDef, V2 } from '../shared/types.ts';
import type { Foe, Sim } from './sim.ts';

export interface Crash { o: ObjDef; /** chỗ thân cọp dừng lại */ stop: V2 }

/** Cây đầu tiên chắn trên đường thẳng từ cọp tới `to`. Cây cọp đang đứng sát sẵn thì không tính. */
export function inWay(s: Sim, f: Foe, to: V2): Crash | null {
  const far = Math.hypot(to.x - f.x, to.z - f.z), dx = (to.x - f.x) / (far || 1), dz = (to.z - f.z) / (far || 1), W = TIGER.wood;
  let at = far, hit: ObjDef | null = null;
  for (const d of s.floor.objs) {
    if (d.kind !== 'tree' || d.room !== f.room) continue;
    const o = s.obj(d.id);
    if (o.st === 2) continue;
    const t = o.st === 3 ? enterBox(s, f, o, dx, dz) : enterRound(f, o, dx, dz);
    if (t > 0 && t < at) { at = t; hit = o; }
  }
  if (!hit) return null;
  const d = Math.max(0, at - W.nose);
  return { o: hit, stop: { x: f.x + dx * d, z: f.z + dz * d } };
}
/** quãng đi tới lúc mép thân chạm gốc cây; không chạm thì Infinity */
function enterRound(f: V2, o: V2, dx: number, dz: number): number {
  const rx = o.x - f.x, rz = o.z - f.z, R = 0.45 + TIGER.wood.body, along = rx * dx + rz * dz, off = rx * dz - rz * dx;
  return Math.abs(off) >= R ? Infinity : along - Math.sqrt(R * R - off * off);
}
function enterBox(s: Sim, f: V2, o: ObjDef, dx: number, dz: number): number {
  const b = trunkBox(s.floor, o, o.v), a = (b.r * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), rx = f.x - b.x, rz = f.z - b.z, pad = TIGER.wood.body / 2;
  let t0 = -Infinity, t1 = Infinity;
  for (const [p, q, h] of [[rx * c - rz * n, dx * c - dz * n, b.hx + pad], [rx * n + rz * c, dx * n + dz * c, b.hz + pad]]) {
    if (Math.abs(q) < 1e-9) { if (Math.abs(p) > h) return Infinity; continue; }
    const i = (-h - p) / q, j = (h - p) / q;
    t0 = Math.max(t0, Math.min(i, j)); t1 = Math.min(t1, Math.max(i, j));
  }
  return t0 <= t1 ? t0 : Infinity;
}
