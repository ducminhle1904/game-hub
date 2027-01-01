// Cây đổ: thân nằm ở đâu, đè vùng nào, câu đố Dựng Lối chốt hướng ra sao. Server tính luật, client đoán va chạm và vẽ bằng cùng hàm.
import { FELL } from './config.ts';
import type { Box, FloorData, ObjDef, Puzzle, Shape, V2 } from './types.ts';
import { yawTo } from './shapes.ts';

/** hướng đổ là một trong 24 nấc 15 độ */
export const TURNS = 24;
const STEP = (Math.PI * 2) / TURNS;
export const fellYaw = (v: number): number => v * STEP;
export const turnOf = (v: number): number => ((Math.round(v) % TURNS) + TURNS) % TURNS;
/** nấc hướng đổ khi bị đánh từ `from`: về phía đối diện */
export const awayFrom = (o: V2, from: V2): number => turnOf(yawTo(from.x, from.z, o.x, o.z) / STEP);
/** hai hướng lệch nhau mấy nấc, 0..12 */
export const gapOf = (a: number, b: number): number => { const d = turnOf(a - b); return Math.min(d, TURNS - d); };

/** Thân nằm dài bao nhiêu theo hướng này: hết cây, tới mép phòng hoặc tới tảng đá cao thì gãy ngọn ở đó. Chỉ xét vật không bao giờ đổi, nên lúc nào và máy nào tính cũng ra một số. */
export function trunkLen(f: FloorData, o: Pick<ObjDef, 'x' | 'z' | 'room'>, v: number): number {
  const yaw = fellYaw(v), dx = Math.sin(yaw), dz = Math.cos(yaw), r = f.rooms.find((q) => q.id === o.room);
  let len: number = FELL.len;
  if (r) for (const [p, d, lo, hi] of [[o.x, dx, r.x0, r.x1], [o.z, dz, r.z0, r.z1]]) if (Math.abs(d) > 1e-6) len = Math.min(len, ((d > 0 ? hi : lo) - p) / d);
  for (const b of f.solids) {
    if (b.low || b.obj !== undefined) continue;
    const a = (b.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), rx = o.x - b.x, rz = o.z - b.z;
    if (Math.abs(rx) + Math.abs(rz) > len + b.hx + b.hz + 1) continue;
    let t0 = 0, t1 = len;
    for (const [p, q, h] of [[rx * c - rz * s, dx * c - dz * s, b.hx + FELL.half * 0.6], [rx * s + rz * c, dx * s + dz * c, b.hz + FELL.half * 0.6]]) {
      if (Math.abs(q) < 1e-9) { if (Math.abs(p) > h) t0 = Infinity; continue; }
      const i = (-h - p) / q, j = (h - p) / q;
      t0 = Math.max(t0, Math.min(i, j)); t1 = Math.min(t1, Math.max(i, j));
    }
    if (t0 <= t1) len = Math.min(len, t0);
  }
  return Math.max(0, Math.round(len * 100) / 100);
}
/** Hộp của thân đã nằm, từ gốc ra tới ngọn. */
export function trunkBox(f: FloorData, o: Pick<ObjDef, 'x' | 'z' | 'room'>, v: number): Box {
  const yaw = fellYaw(v), len = trunkLen(f, o, v), m = (len - FELL.half) / 2;
  return { x: o.x + Math.sin(yaw) * m, z: o.z + Math.cos(yaw) * m, hx: FELL.half, hz: (len + FELL.half) / 2, r: v * (360 / TURNS), low: true };
}
/** Vùng đè, đặt tại gốc cây và quay theo hướng đổ. Vòng báo và sát thương cùng lấy từ đây. */
export const crushZone = (f: FloorData, o: Pick<ObjDef, 'x' | 'z' | 'room'>, v: number): Shape => ({ k: 'line', l: trunkLen(f, o, v), w: FELL.w });

// ── Câu đố Dựng Lối ──
export type FordDef = Extract<Puzzle, { kind: 'ford' }>;
/** đổ lệch hướng khấc đá tối đa ngần này nấc thì tự khớp vào khấc */
const SNAP = 1;
/** Hướng đổ thật của một cây trong câu đố: gần đúng khấc thì khớp hẳn vào khấc. */
export function fordTurn(z: FordDef, tree: number, v: number): number {
  const l = z.links.find((q) => q.tree === tree);
  return l && gapOf(l.v, v) <= SNAP ? l.v : v;
}
/** Thân vừa nằm xuống thì gác lên khấc nào, có đè trúng bụi gai không. */
export function fordLand(f: FloorData, z: FordDef, tree: number, v: number): { notch: number; thorn: boolean } {
  const l = z.links.find((q) => q.tree === tree && q.v === v), o = f.objs[tree], t = f.solids.find((b) => b.obj === z.thorn)!, yaw = fellYaw(v), len = trunkLen(f, o, v);
  let thorn = false;
  for (let d = 0; d <= len && !thorn; d += 0.25) thorn = Math.abs(o.x + Math.sin(yaw) * d - t.x) <= t.hx && Math.abs(o.z + Math.cos(yaw) * d - t.z) <= t.hz;
  return { notch: l?.notch ?? -1, thorn };
}
