import { expect, test } from 'vitest';
import { MAPS } from '../shared/maps/index.ts';
import { World } from '../shared/world.ts';
import { HUMAN } from '../shared/config.ts';
import { Nav } from '../server/nav.ts';
for (const e of MAPS) test(`${e.id}: đóng hết cổng cần gạt vẫn đi được khắp map`, () => {
  for (const seed of [1, 2, 3]) {
    const map = e.build(seed), nav = new Nav(new World(map)), c = nav.compAt(map.hunterSpawns[0].x, map.hunterSpawns[0].z);
    const at = (p: { x: number; z: number }) => nav.compAt(p.x, p.z);
    expect(map.hunterSpawns.filter((p) => at(p) !== c), 'thợ săn').toEqual([]);
    expect(map.propSpawns.filter((p) => at(p) !== c), 'đồ vật').toEqual([]);
    expect(map.pickups.filter((p) => p.y < 0.5 && at(p) !== c), 'vật phẩm').toEqual([]);
    for (const l of map.interact.filter((i) => i.kind === 'lever')) expect(at(l), l.label).toBe(c);
  }
});

for (const e of MAPS) test(`${e.id}: không có đồ chắn trước hay sau cửa`, () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const map = e.build(seed), w = new World(map);
    for (const d of map.interact.filter((i) => i.kind === 'door')) for (const s of [-1.1, 1.1]) {
      const a = (d.r * Math.PI) / 180;
      expect(w.isFree(d.x + Math.sin(a) * s, 0.1, d.z + Math.cos(a) * s, HUMAN), `${d.label} (${d.x}, ${d.z}) seed ${seed}`).toBe(true);
    }
  }
});
