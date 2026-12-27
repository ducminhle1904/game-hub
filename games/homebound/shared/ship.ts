// Bên trong tàu Hải Âu, màn mở đầu. Sàn phẳng y = 0, tường là hộp song song trục. Mũi tàu về -Z, khoang cứu sinh ở đuôi (+Z).
import { rng } from '@hub/core/math.ts';
import { CRATES } from './data.ts';
import type { Box, MapData } from './map.ts';
import type { V2 } from './types.ts';

/** [x0, x1, z0, z1] */
export type Rect = readonly [number, number, number, number];
export const ROOMS = {
  bridge: [-5, 5, -20, -12], hall: [-1.7, 1.7, -12, 10], lab: [-9.4, -1.7, -9, -1], cargo: [1.7, 10, -9, 1], engine: [-9.4, -1.7, 1, 9], bay: [-5.5, 5.5, 10, 19],
} as const satisfies Record<string, Rect>;
/** chỗ hở trên tường: tâm và nửa bề rộng; along: tường chạy theo trục nào */
export const DOORS: readonly { x: number; z: number; w: number; along: 'x' | 'z' }[] = [
  { x: 0, z: -12, w: 1.4, along: 'x' }, { x: -1.7, z: -5, w: 1.3, along: 'z' }, { x: 1.7, z: -4, w: 1.3, along: 'z' }, { x: -1.7, z: 5, w: 1.3, along: 'z' }, { x: 0, z: 10, w: 1.4, along: 'x' },
];
/** trần; tường dày WALL */ export const CEIL = 3.4, WALL = 0.3;
/** cửa khoang cứu sinh: mang thùng vào vòng này là cất xong */ export const POD: V2 & { r: number } = { x: 0, z: 15.6, r: 2.6 };

export interface ShipMap extends MapData {
  /** chỗ có thể cháy */ fires: V2[];
  /** chỗ có thể thủng, sát tường; r: độ, hướng vào phòng */ leaks: (V2 & { r: number })[];
  crates: (V2 & { /** chỉ số CRATES */ k: number })[];
  /** cần gạt phóng khoang */ lever: V2;
}

function walls(): Box[] {
  const out: Box[] = [], T = WALL / 2;
  /** đoạn tường trên đường c từ a tới b, chừa cửa */
  const run = (along: 'x' | 'z', c: number, a: number, b: number) => {
    const holes = DOORS.filter((d) => d.along === along && Math.abs((along === 'x' ? d.z : d.x) - c) < 0.01).map((d) => (along === 'x' ? [d.x - d.w, d.x + d.w] : [d.z - d.w, d.z + d.w])).filter(([p, q]) => q > a && p < b).sort((p, q) => p[0] - q[0]);
    let s = a;
    for (const [p, q] of [...holes, [b, b]]) {
      if (p - s > 0.05) out.push(along === 'x' ? { x: (s + p) / 2, z: c, hx: (p - s) / 2 + T, hz: T, h: CEIL } : { x: c, z: (s + p) / 2, hx: T, hz: (p - s) / 2 + T, h: CEIL });
      s = q;
    }
  };
  for (const [x0, x1, z0, z1] of Object.values(ROOMS)) { run('x', z0, x0, x1); run('x', z1, x0, x1); run('z', x0, z0, z1); run('z', x1, z0, z1); }
  return out;
}

export function buildShip(seed: number): ShipMap {
  const rand = rng(seed ^ 0x51ab), none = {} as never;
  const spread: [number, number][] = [[4, -7.4], [8.6, -7.6], [8.8, -3], [8.6, -0.4], [4.2, -0.5], [-8.2, -7.8], [-8.4, -2.4], [-4, -7.8], [-8.2, 7.8], [-8.4, 2.4]];
  const kinds = CRATES.map((_, i) => i);
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  return {
    place: 'ship', seed, height: () => 0, pathDist: () => 99, radius: 40, rim: 40, paths: [], props: [], flora: [], water: null,
    // khoang cứu sinh và bàn lái; máy móc trong phòng do cảnh tự bày sát tường, không cản
    solids: [{ x: 0, z: 17.4, r: 1.7, h: 3 }, { x: 0, z: -18.4, r: 1.1, h: 1.1 }, { x: -5.6, z: 5, r: 1.3, h: 2.6 }],
    walls: walls(), spawns: [{ x: -1.6, z: -14.6 }, { x: 1.6, z: -14.6 }, { x: -3, z: -16 }, { x: 3, z: -16 }],
    dock: none, pad: none, store: none, bed: none, loads: none, sites: none, spots: none, nests: [], nodes: [], plots: [], rocks: [], caches: [],
    fires: ([[0, -9.5], [-0.6, -2], [0.6, 2.5], [0, 7], [-3, -15], [3, -17.5], [-4.5, -4.5], [-6.6, -7], [4.6, -4], [6.8, -1.6], [6.4, -6.6], [-4, 3.4], [-6.8, 7.4], [-3.4, 7.6], [2.8, 12.4], [-3, 12]] as const).map(([x, z]) => ({ x, z })),
    leaks: ([[-4.7, -16.5, 90], [9.7, -5.5, -90], [-9.1, -5, 90], [-9.1, 5.8, 90], [1.4, 6.5, -90], [5.2, 13.5, -90]] as const).map(([x, z, r]) => ({ x, z, r })),
    crates: spread.map(([x, z], i) => ({ x, z, k: kinds[i % kinds.length] })), lever: { x: 2.4, z: 15.2 },
  };
}
