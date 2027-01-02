import { describe, expect, it } from 'vitest';
import { lastFloor } from '../shared/chapters.ts';
import { Yard } from '../shared/floors/forest.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { World } from '../shared/world.ts';
import type { FloorData } from '../shared/types.ts';
import { plantRim, Rim } from '../client/src/render/stage-forest.ts';
import { TREES } from '../client/src/render/forest-shapes.ts';
import { LOOKS } from '../client/src/render/looks.ts';

const STEP = 0.25;
/** Những ô thân cỡ `r` đi tới được từ chỗ xuất hiện khi mọi cửa mở, đồ khiêng được đã dọn, cầu của Dựng Lối đã gác, cây câu đố đã đổ. */
function reach(f: FloorData, r: number): (x: number, z: number) => boolean {
  const w = new World(f), key = (i: number, j: number) => (i + 2000) * 5000 + j + 2000, seen = new Set<number>(), todo = [[Math.round(f.spawn[0].x / STEP), Math.round(f.spawn[0].z / STEP)]];
  for (const o of f.objs) { if (o.kind === 'door') w.setObj([o.id, 0, 0, o.x, o.z]); if (o.kind === 'notch') w.setObj([o.id, 1, 0, o.x, o.z]); if (o.kind === 'thorn' || f.fell?.soft.includes(o.id) || o.kind === 'crate' || o.kind === 'oil' || o.kind === 'barrel') w.setObj([o.id, 2, 0, o.x, o.z]); }
  seen.add(key(todo[0][0], todo[0][1]));
  for (const [i, j] of todo) for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (!seen.has(key(a, b)) && w.free(a * STEP, b * STEP, r)) { seen.add(key(a, b)); todo.push([a, b]); }
  return (x, z) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (seen.has(key(Math.round(x / STEP) + a, Math.round(z / STEP) + b))) return true; return false; };
}

describe('vỏ rừng', () => {
  for (let n = 1; n <= lastFloor(3); n++) it(`tầng ${n}: quái to tới được mọi chỗ hiện, không khe 0,9 đến 1,9 m, tán lùi khỏi mép phòng; 12 hạt`, () => {
    for (let seed = 1; seed <= 12; seed++) {
      const f = buildFloor(n, seed, 1 + (seed % 4), 3), big = reach(f, 0.9), slim = reach(f, 0.6), walls = f.solids.filter((b) => b.obj === undefined || f.objs[b.obj].kind !== 'door');
      for (const r of f.rooms) {
        for (const p of r.spots ?? []) expect(big(p.x, p.z), `hạt ${seed} ${r.name} ${p.x},${p.z}`).toBe(true);
        // khung soi nới 4 m lấn sang phòng bên và bị cắt ở mép, nên mỗi phòng chỉ xét điểm của mình; Dựng Lối không có quái nên khe hẹp quanh suối, gốc cây không kẹt ai
        if (r.puzzle?.kind !== 'ford') expect(new Yard(walls, r.x0 - 4, r.z0 - 4, r.x1 + 4, r.z1 + 4).pinches().filter((p) => p.x > r.x0 - 1 && p.x < r.x1 + 1 && p.z > r.z0 - 1 && p.z < r.z1 + 1 && slim(p.x, p.z)), `hạt ${seed} ${r.name}`).toEqual([]);
      }
      const rim = new Rim(f.wild!, f.bounds), trees = plantRim(f.wild!, rim, seed);
      expect(trees.length).toBeGreaterThan(60);
      for (const t of trees) {
        const T = TREES[t.kind], c = Math.cos(t.yaw), s = Math.sin(t.yaw), x = t.x + (T.x * c + T.z * s) * t.s, z = t.z + (T.z * c - T.x * s) * t.s;
        // phòng cắt góc nên đo tới từng ô đất đi được, không đo tới khung phòng
        const edge = Math.min(...f.wild!.cells.map((c) => Math.hypot(Math.max(0, Math.abs(x - c.x) - c.h), Math.max(0, Math.abs(z - c.z) - c.h))));
        expect(edge - T.r * t.s, `hạt ${seed} cây ${t.x},${t.z}`).toBeGreaterThanOrEqual(1.5);
      }
    }
  });
  it('Hội Cầu Đêm: anh đào đứng sát sân nhưng tán vẫn lùi khỏi chỗ đi được; 12 hạt', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const f = buildFloor(1, seed, 2, 4), T = TREES[6], trees = plantRim(f.wild!, new Rim(f.wild!, f.bounds), seed, 0, LOOKS.fair.sakura).filter((t) => t.kind === 6);
      expect(trees.length, `hạt ${seed}`).toBeGreaterThan(15);
      for (const t of trees) expect(Math.min(...f.wild!.cells.map((c) => Math.hypot(Math.max(0, Math.abs(t.x - c.x) - c.h), Math.max(0, Math.abs(t.z - c.z) - c.h)))) - T.r * t.s, `hạt ${seed} cây ${t.x},${t.z}`).toBeGreaterThanOrEqual(1.5);
    }
  });
});
