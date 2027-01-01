import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../shared/chapters.ts';
import { TREANT } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { frontYaw, laneStart, spot, yardOf } from '../shared/treant.ts';
import type { V2 } from '../shared/types.ts';
import { frame, TREANT_CAM, treantScout, watch } from '../client/src/boss-cam.ts';

const N = CHAPTERS[3].floors.findIndex((f) => f.build === 'village') + 1, TAN = Math.tan((14 * Math.PI) / 180), ASPECT = 16 / 9;
/** chỗ trên màn hình -1..1, chiếu phối cảnh thật như IsoRig */
const see = (p: V2, h: number, v: V2 & { dist: number }, yaw: number) => {
  const s = Math.sin(yaw), c = Math.cos(yaw), dx = p.x - v.x, dz = p.z - v.z, r = dx * c - dz * s, f = -dx * s - dz * c, up = h - 0.8, d = v.dist + f * Math.cos(0.9) - up * Math.sin(0.9);
  return { x: r / d / TAN / ASPECT, y: (f * Math.sin(0.9) + up * Math.cos(0.9)) / d / TAN };
};

describe('camera trận Mộc Tinh', () => {
  const tv = { aspect: ASPECT, top: 0.93, low: -0.72 };
  const teams: [number, number][][] = [[[0, 2]], [[-9, 5], [-8, 6]], [[9, 5], [8, 6], [9, 7]], [[0, 11.5], [1, 11.5]], [[-11, -3], [11, 11], [11, -3], [-11, 11]]];
  it('màn chung, mọi chiều lật, mọi chỗ đứng: thấy đỉnh mặt trùm, cả nhóm nằm trên dải thẻ, đủ bốn gốc cây và trọn hai lối lăn', () => {
    for (const seed of [7, 8, 9, 17]) for (const phase of [1, 2]) for (const team of teams) {
      const fl = buildFloor(N, seed, 4, 3), y = yardOf(fl)!, trees = fl.bamboo!.treant!.trees.map((id) => fl.objs[id]), people = team.map(([x, z]) => spot(y, x, z)), q = treantScout(y, phase, trees, people, tv), v = { ...q, dist: q.far };
      expect(v.dist).toBeLessThan(TREANT_CAM.far);
      expect(see(y, 4.5, v, q.yaw).y).toBeLessThanOrEqual(tv.top + 1e-3);
      for (const p of people) { const a = see(p, 0, v, q.yaw); expect(a.y).toBeGreaterThanOrEqual(tv.low - 1e-3); expect(Math.abs(a.x)).toBeLessThan(0.95); }
      const work = phase === 1 ? trees.map((t) => see(t, 0, v, q.yaw)) : [-1, 1].flatMap((s) => { const a = laneStart(y, s); return [see(a, 5.5, v, q.yaw), see({ x: a.x, z: a.z + y.f * TREANT.roll.len }, 0, v, q.yaw)]; });
      for (const a of work) { expect(Math.abs(a.x)).toBeLessThan(1); expect(Math.abs(a.y)).toBeLessThan(1); }
    }
  });
  it('đã đủ thấy thì đứng yên chỗ cũ, chưa đủ mới lùi; hết cỡ vẫn không đủ thì giữ người, bỏ trùm', () => {
    const y = yardOf(buildFloor(N, 17, 1, 3))!, yaw = frontYaw(y), lens = { aspect: ASPECT, top: 0.6, low: -0.86 }, near = spot(y, 0, 0), deep = spot(y, 0, 12), at = spot(y, 0, -2);
    expect(frame(at, 44, yaw, ASPECT, watch(y, [near], lens))).toMatchObject({ dist: 44 });
    expect(frame(at, 30, yaw, ASPECT, watch(y, [deep], lens)).dist).toBeGreaterThan(40);
    const v = frame(at, 30, yaw, ASPECT, watch(y, [deep], lens), 32);
    expect(v.dist).toBe(32);
    expect(see(deep, 0, v, yaw).y).toBeGreaterThanOrEqual(lens.low - 1e-3);
  });
});
