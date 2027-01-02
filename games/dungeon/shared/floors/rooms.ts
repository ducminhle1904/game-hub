// Phần chung của mọi bộ dựng tầng: chỗ đứng, chỗ quái hiện, phòng giao tranh, rương, cầu thang và cụm phòng tách riêng.
import { CELL } from '../config.ts';
import type { EnemyKind, FloorData, RaftDef, V2 } from '../types.ts';
import { World } from '../world.ts';
import type { dress } from './decor.ts';
import type { Yard } from './forest.ts';
import { CANDLE } from './kit.ts';
import type { Kit, Room, Shell, Slot } from './kit.ts';

export type Theme = Parameters<typeof dress>[3];
export interface Plan { /** vỏ rừng: tầng tự bày phòng `own` */ furnish?: (k: Kit, r: Room, slots: Slot[], y: Yard) => void; name: string; spawn: V2[]; themes: (Theme | null)[]; /** quái hiện ra ngoài các đợt của phòng */ extra?: EnemyKind[]; /** kiểu vỏ, bỏ trống = đá. Vỏ rừng không đọc `themes` */ shell?: Shell; /** các chặng bè */ raft?: Omit<RaftDef, 'dir'> }
/** alt: hạt chọn câu đố thay thế */
export type Builder = (k: Kit, alt: boolean) => Plan;

export const mid = (r: Room): V2 => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
export const spawnAt = (r: Room): V2[] => { const c = mid(r); return [[-1.2, 0.8], [1.2, 0.8], [-1.2, 2.6], [1.2, 2.6]].map(([x, z]) => ({ x: c.x + x, z: c.z + z })); };
/** Chỗ quái hiện ra: hai vành trong phòng, sau khi bày đồ xong chỉ giữ chỗ còn trống. */
export const spots = (r: Room): V2[] => {
  const c = mid(r), hx = (r.x1 - r.x0) / 2 - 3.5, hz = (r.z1 - r.z0) / 2 - 3.5;
  return [1, 0.6].flatMap((s) => [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([x, z]) => ({ x: c.x + x * hx * s, z: c.z + z * hz * s })));
};
export function trimSpots(k: Kit): void {
  const w = new World({ solids: k.solids, objs: [], bounds: { x0: -1e4, z0: -1e4, x1: 1e4, z1: 1e4 } } as unknown as FloorData);
  for (const r of k.rooms) if (r.spots) r.spots = r.spots.filter((p) => w.free(p.x, p.z, 0.9)).slice(0, 8);
}

/** Phòng giao tranh: cột làm chỗ nấp, thùng nổ theo cụm, bình dầu, thùng gỗ, một rương góc. */
export function arena(k: Kit, r: Room): void {
  const c = mid(r), hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2;
  const px = hx * 0.42, pz = hz * 0.38;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.pillar(c.x + x * px, c.z + z * pz, z < 0);
  const put = (kind: 'barrel' | 'oil' | 'crate', x: number, z: number) => k.obj(kind, c.x + x, c.z + z, k.pick([0, 30, 60, 90]), r.id);
  const s = k.rand() < 0.5 ? 1 : -1;
  // đèn lồng cạnh cột: giữa phòng rộng vẫn có quầng ấm
  for (const d of [-1, 1]) { const x = c.x + d * s * px * 0.5, z = c.z + d * (hz - 2.6); k.prop('hall/lantern_standing', x, z, 0, { s: 1.4 }); k.light(x, 1.6, z, 0xffa04a, 5, 10); }
  put('barrel', s * (hx - 3), -hz * 0.15); put('barrel', s * (hx - 3), -hz * 0.15 + 1.3); put('barrel', -s * px, pz + 2);
  put('oil', -s * (hx - 3), hz * 0.2); put('oil', s * px, -pz - 2);
  put('crate', -px - 1.8, -pz); put('crate', px + 1.8, pz); put('crate', -s * (hx - 3), hz * 0.2 - 1.4);
}
/** Rương dựa tường, chỗ khuất lối đi. */
export function chest(k: Kit, r: Room, slots: Slot[]): void {
  // tránh ngay sau cửa
  const s = k.pick(slots.filter((a) => k.objs.every((o) => ((o.kind !== 'door' && o.kind !== 'crack') || Math.hypot(o.x - a.x, o.z - a.z) > 5.5) && (o.kind !== 'statue' || Math.hypot(o.x - a.x, o.z - a.z) > 3.2))));
  s.used = true;
  k.obj('chest', s.x + s.nx * 1.1, s.z + s.nz * 1.1, (Math.atan2(s.nx, s.nz) * 180) / Math.PI, r.id);
}
export function stairsRoom(k: Kit, r: Room): void {
  const cx = r.cx + 1, cz = r.cz + 1;
  k.hole(cx, cz);
  k.obj('stairs', (cx + 0.5) * CELL, (cz + 0.5) * CELL, 0, r.id);
}
export function corridorLights(k: Kit, list: [number, number][]): void {
  for (const [cx, cz] of list) k.light((cx + 0.5) * CELL, 3, (cz + 0.5) * CELL, CANDLE, 3, 8);
}

/** Phòng giam 4x3 ô thông cửa sang mê lộ 3x3 ô ở phía +x, tách hẳn đường chính. */
export function cellPocket(k: Kit, cx: number, cz: number): void {
  const cell = k.room('cell', 'Phòng Giam Lạ', cx, cz, 4, 3), maze = k.room('maze', 'Ngã Ba Tiếng Vọng', cx + 4, cz, 3, 3);
  cell.realm = maze.realm = cell.id;
  const door = k.open([cx + 3, cz + 1], [cx + 4, cz + 1], true), m = mid(maze);
  // ba cổng ở ba tường không có cửa, mặt quay vào giữa
  const gates = [[m.x, maze.z0 + 0.6, 0], [maze.x1 - 0.6, m.z, -90], [m.x, maze.z1 - 0.6, 180]].map(([x, z, r], i) => k.obj('gate', x, z, r, maze.id, 0, i));
  k.pockets.cell = { realm: cell.id, room: cell.id, maze: maze.id, at: mid(cell), door, mazeAt: m, gates };
}
/** Hầm nến: ba nến tim ở ba góc, người bị kéo xuống hiện ở góc còn lại. */
export function cryptPocket(k: Kit, cx: number, cz: number): void {
  const r = k.room('crypt', 'Hầm Nến', cx, cz, 4, 4);
  r.realm = r.id;
  const [at, ...corners] = [{ x: r.x0 + 2, z: r.z1 - 2 }, { x: r.x1 - 2, z: r.z0 + 2 }, { x: r.x0 + 2, z: r.z0 + 2 }, { x: r.x1 - 2, z: r.z1 - 2 }];
  const candles = corners.map((p) => {
    k.light(p.x, 1.6, p.z, CANDLE, 3, 7);
    return k.obj('candle', p.x, p.z, 0, r.id, 1);
  });
  k.pockets.crypt = { realm: r.id, room: r.id, at, candles };
}
