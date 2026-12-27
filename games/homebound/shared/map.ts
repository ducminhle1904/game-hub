// Dựng bản đồ góc trại hành tinh Rêu, tất định từ hạt giống. Không three.js, không DOM: server cũng gọi.
import { clamp, rng, smooth } from '@hub/core/math.ts';
import type { V2 } from './types.ts';

/** m: tên node trong camp.glb hoặc flora.glb; r: độ; y luôn lấy từ height() */
export interface Placed extends V2 { m: string; r: number; s: number }
export interface Circle extends V2 { r: number; /** cao hơn mặt đất chừng này, thấp hơn thì nhảy qua được */ h: number }
export interface MapData {
  seed: number;
  height(x: number, z: number): number;
  /** cách lối mòn bao xa */ pathDist(x: number, z: number): number;
  spawns: V2[]; /** ổ cắm lõi ở trại */ dock: V2; /** chỗ lõi nằm lúc đầu */ core: V2; nests: V2[];
  /** nhà trại, xác khoang */ camp: Placed[];
  /** cây, cỏ, đá */ flora: Placed[];
  solids: Circle[];
}
/** bán kính trại: trong này có oxy */ export const CAMP_R = 13;
/** không đi quá đây; vách đá bắt đầu dựng từ RIM */ export const WORLD_R = 78, RIM = 68;

/** lối mòn từ trại tới chỗ khoang rơi, dài khoảng 77 m */
export const PATH: readonly V2[] = [{ x: 0, z: -3 }, { x: 10, z: -14 }, { x: 8, z: -30 }, { x: 22, z: -40 }, { x: 36, z: -34 }, { x: 42, z: -46 }];
/** sống đồi chắn ngang lối: buông lõi ở đây là nó lăn về phía cũ */
const RIDGE: V2 = { x: 14, z: -35 };

function pathDist(x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 1 < PATH.length; i++) {
    const a = PATH[i], b = PATH[i + 1], dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return best;
}

export function buildMap(seed: number): MapData {
  const rand = rng(seed), ph = Array.from({ length: 8 }, () => rand() * Math.PI * 2);
  const end = PATH[PATH.length - 1];
  const height = (x: number, z: number): number => {
    const r = Math.hypot(x, z), p = pathDist(x, z);
    const hills = Math.sin(x * 0.09 + ph[0]) * Math.cos(z * 0.08 + ph[1]) * 1.9 + Math.sin(x * 0.19 + z * 0.13 + ph[2]) * 0.8 + Math.sin(z * 0.31 - x * 0.22 + ph[3]) * 0.3 + 1.1;
    const open = smooth(CAMP_R - 2, CAMP_R + 12, r) * smooth(6, 14, Math.hypot(x - end.x, z - end.z)); // trại và chỗ khoang rơi bằng phẳng
    const lane = 0.35 + 0.65 * smooth(2, 9, p);
    const ridge = 3 * Math.exp(-((x - RIDGE.x) ** 2 + (z - RIDGE.z) ** 2) / 70);
    return hills * open * lane + ridge + 11 * smooth(RIM, WORLD_R + 3, r) + Math.sin(x * 1.3 + ph[4]) * Math.sin(z * 1.1 + ph[5]) * 0.04;
  };
  const camp: Placed[] = [
    { m: 'dome', x: -7.5, z: 3.5, r: 118, s: 1 }, { m: 'pod', x: 1.5, z: 9.2, r: 190, s: 1 }, { m: 'garden', x: 8.4, z: 5.2, r: 0, s: 1 },
    { m: 'solar', x: -10.2, z: -4.6, r: 40, s: 1 }, { m: 'solar', x: -7.6, z: -7, r: 40, s: 1 }, { m: 'radar', x: -2.6, z: 11.6, r: 20, s: 1 },
    { m: 'rover', x: 7.6, z: -3.6, r: 215, s: 1 }, { m: 'crate', x: -3.2, z: -5.4, r: 20, s: 1 }, { m: 'crate', x: -4.3, z: -5.1, r: 64, s: 1 },
    { m: 'dock', x: 0, z: 0, r: 0, s: 1 },
    { m: 'wreck', x: end.x + 3.4, z: end.z - 2.6, r: 300, s: 1 }, { m: 'crate', x: end.x - 3, z: end.z - 2.4, r: 30, s: 1 }, { m: 'jar', x: end.x + 0.4, z: end.z + 3, r: 0, s: 1 },
  ];
  const RADIUS: Record<string, [number, number]> = { dome: [4, 4.5], pod: [1.85, 3.2], garden: [2.5, 3], solar: [1.4, 1.7], radar: [1.15, 3.6], rover: [1.3, 2], crate: [0.6, 0.9], dock: [0.9, 0.35], wreck: [1.85, 3.2], jar: [0.25, 0.6] };
  const solids: Circle[] = camp.filter((p) => p.m !== 'dock').map((p) => ({ x: p.x, z: p.z, r: RADIUS[p.m][0], h: RADIUS[p.m][1] }));

  const flora: Placed[] = [];
  /** n món thuộc `ms`, cách lối mòn ít nhất `clear`; rad > 0 thì cản đường (nhân với cỡ) */
  const scatter = (ms: string[], n: number, clear: number, s0: number, s1: number, rad: number, tall: number, far = WORLD_R - 1.5) => {
    for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
      const a = rand() * Math.PI * 2, d = CAMP_R + 1.5 + Math.sqrt(rand()) * (far - CAMP_R - 1.5), x = Math.cos(a) * d, z = Math.sin(a) * d, s = s0 + rand() * (s1 - s0), m = ms[Math.floor(rand() * ms.length)], r = Math.floor(rand() * 360);
      if (d > RIM - 1 && d < WORLD_R - 3.5) continue; // sườn vách để trống, đồ chỉ mọc dưới chân và trên đỉnh
      if (pathDist(x, z) < clear + rad * s || Math.hypot(x - end.x, z - end.z) < 7 || solids.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + rad * s + (rad ? 1.1 : 0.2))) continue;
      flora.push({ m, x, z, r, s }); i++;
      if (rad) solids.push({ x, z, r: rad * s, h: tall * s });
    }
  };
  scatter(['swirl1', 'swirl2', 'lightTree1', 'lightTree2'], 95, 2.4, 0.75, 1.5, 0.34, 4);
  scatter(['rock1', 'rock2', 'rock3', 'rock4'], 42, 2.2, 0.6, 2.4, 0.75, 1);
  // cây nhỏ không mọc trên vách
  scatter(['fern'], 110, 1.6, 0.7, 1.4, 0, 0, RIM - 1);
  scatter(['reed'], 130, 1.3, 0.7, 1.3, 0, 0, RIM - 1);
  scatter(['bulb'], 60, 1.5, 0.7, 1.3, 0, 0, RIM - 1);

  return {
    seed, height, pathDist, camp, flora, solids, dock: { x: 0, z: 0 }, core: { x: end.x, z: end.z },
    spawns: [{ x: -1.8, z: -3 }, { x: 1.8, z: -3 }, { x: -3.4, z: -1.6 }, { x: 3.4, z: -1.6 }],
    nests: [{ x: 13, z: -24 }, { x: 30, z: -43 }],
  };
}
