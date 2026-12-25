import { describe, expect, it } from 'vitest';
import { CATALOG, sizeOf } from '../shared/catalog.ts';
import { HUMAN, MOVE } from '../shared/config.ts';
import { World, moverAt } from '../shared/world.ts';
import type { MapData, V3 } from '../shared/types.ts';
import * as apartment from '../shared/maps/apartment.ts';
import * as restaurant from '../shared/maps/restaurant.ts';
import * as graveyard from '../shared/maps/graveyard.ts';
import * as dungeon from '../shared/maps/dungeon.ts';
import { MAPS } from '../shared/maps/index.ts';

const SOUNDS = 'door gate lever switch warp heal bell radio piano phone tap stove horn alarm engine ghost organ computer anvil flush blender knock magic'.split(' ');
const G = 0.5;

/** BFS 0,5m từ điểm thợ săn: cửa mở, leo được bậc ≤ MOVE.step. */
function flood(m: MapData, open = true) {
  const w = new World(m);
  for (const i of m.interact) if (i.kind === 'door') w.setOn('i', i.id, !open && (i.sound === 'gate' || !!i.locked)); // open=false: các cổng đóng, cửa thường vẫn tự mở được
  const b = m.bounds, nx = Math.floor((b.x1 - b.x0) / G), nz = Math.floor((b.z1 - b.z0) / G);
  const X = (i: number) => b.x0 + (i + 0.5) * G, Z = (j: number) => b.z0 + (j + 0.5) * G;
  const h = new Map<number, number>();
  const s = m.hunterSpawns[0], si = Math.floor((s.x - b.x0) / G), sj = Math.floor((s.z - b.z0) / G);
  const q: [number, number, number][] = [[si, sj, 0]];
  h.set(sj * nx + si, 0);
  while (q.length) {
    const [i, j, y] = q.pop()!;
    for (const [a, c] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (a < 0 || c < 0 || a >= nx || c >= nz || h.has(c * nx + a)) continue;
      const g = w.groundAt(X(a), Z(c), HUMAN.radius * 0.7, y + MOVE.step);
      if (!w.isFree(X(a), g, Z(c), HUMAN)) continue;
      h.set(c * nx + a, g); q.push([a, c, g]);
    }
  }
  const reached = (p: V3, r = 0.8) => {
    for (const [k, y] of h) if (Math.abs(y - p.y) < 0.7 && Math.hypot(X(k % nx) - p.x, Z(Math.floor(k / nx)) - p.z) <= r) return true;
    return false;
  };
  let free = 0, got = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (w.isFree(X(i), 0, Z(j), HUMAN)) { free++; if (h.has(j * nx + i)) got++; }
  return { reached, ratio: got / free };
}

describe.each([['apartment', apartment], ['restaurant', restaurant], ['graveyard', graveyard], ['dungeon', dungeon]] as const)('%s', (id, mod) => {
  it.each([1, 2, 3, 4, 5])('seed %i', (seed) => {
    const m = mod.build(seed);
    expect(mod.build(seed)).toEqual(m);
    expect(m.id).toBe(id);
    expect(mod.entry.desc.length).toBeLessThanOrEqual(70);
    const bad = [...m.placed.map((p) => p.m), ...m.interact.flatMap((i) => i.m ?? []), ...m.movers.map((v) => v.m)].filter((x) => !CATALOG[x]);
    expect(bad).toEqual([]);
    const W = m.bounds.x1 - m.bounds.x0, D = m.bounds.z1 - m.bounds.z0;
    expect([W >= 40 && W <= 56, D >= 32 && D <= 48]).toEqual([true, true]);
    const props = m.placed.filter((p) => p.prop);
    const stats = { placed: m.placed.length, props: props.length, kinds: new Set(props.map((p) => p.m)).size };
    if (seed === 1) console.log(id, JSON.stringify(stats), 'interact', m.interact.length);
    expect(stats.placed).toBeGreaterThanOrEqual(170); expect(stats.placed).toBeLessThanOrEqual(420);
    expect(stats.props).toBeGreaterThanOrEqual(110); expect(stats.kinds).toBeGreaterThanOrEqual(45);
    expect(m.interact.length).toBeGreaterThanOrEqual(8); expect(m.interact.length).toBeLessThanOrEqual(16);
    expect(new Set(m.interact.map((i) => i.kind)).size).toBeGreaterThanOrEqual(5);
    expect(m.interact.filter((i) => i.sound && !SOUNDS.includes(i.sound))).toEqual([]);
    expect(m.movers.length).toBeGreaterThanOrEqual(1); expect(m.movers.length).toBeLessThanOrEqual(3);
    expect(m.zones.length).toBeGreaterThanOrEqual(1);
    expect(m.pickups.length).toBeGreaterThanOrEqual(6); expect(m.hunterSpawns.length).toBeGreaterThanOrEqual(6); expect(m.propSpawns.length).toBeGreaterThanOrEqual(10);

    const w = new World(m);
    const notFree = [...m.hunterSpawns, ...m.propSpawns, ...m.pickups, ...m.interact.flatMap((i) => i.to ?? [])].filter((p) => !w.isFree(p.x, p.y, p.z, HUMAN));
    expect(notFree.map((p) => `${p.x},${p.y},${p.z}`)).toEqual([]);
    for (const a of m.hunterSpawns) for (const b of m.propSpawns) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(9);

    const f = flood(m);
    expect([...m.propSpawns, ...m.pickups].filter((p) => !f.reached(p)).map((p) => `${p.x},${p.z}`)).toEqual([]);
    if (seed === 1) console.log(id, 'reach', f.ratio.toFixed(3));
    expect(f.ratio).toBeGreaterThanOrEqual(0.85);

    const noStand = m.interact.filter((it) => {
      for (let dx = -it.reach; dx <= it.reach; dx += 0.25) for (let dz = -it.reach; dz <= it.reach; dz += 0.25) {
        if (Math.hypot(dx, dz) > it.reach) continue;
        const x = it.x + dx, z = it.z + dz, y = w.groundAt(x, z, 0.35, it.y + 0.2);
        if (Math.abs(y - it.y) <= 3 && w.isFree(x, y, z, HUMAN)) return false;
      }
      return true;
    });
    expect(noStand.map((i) => i.label)).toEqual([]);

    const clash: string[] = [];
    for (const mv of m.movers) {
      const [mw, mh, md] = sizeOf(mv.m), r = (Math.min(mw, md) / 2) * mv.s;
      for (let t = 0; t < 60; t += 0.05) {
        const p = moverAt(mv, t);
        if (!w.isFree(p.x, mv.y, p.z, { radius: r, height: mh * mv.s })) { clash.push(`${mv.m} @${p.x.toFixed(1)},${p.z.toFixed(1)}`); break; }
      }
    }
    expect(clash).toEqual([]);
  });
});

// ───── cả 8 map, nhiều seed ─────
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
describe.each(MAPS)('$id: đồ giả được và vật phẩm', (e) => {
  it('mọi món giả được đều tỉ lệ 1', () => {
    for (const seed of SEEDS) expect(e.build(seed).placed.filter((p) => p.prop && p.s !== 1).map((p) => `${p.m} s=${p.s} @${p.x},${p.z}`), `seed ${seed}`).toEqual([]);
  });
  it('mọi vật phẩm tới được khi các cổng đang đóng', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const m = e.build(seed), f = flood(m, false);
      expect(m.pickups.filter((p) => !f.reached(p, 1.1)).map((p) => `${p.x},${p.y},${p.z}`), `seed ${seed}`).toEqual([]);
    }
  });
});

it('dungeon: cổng sau kho có chỗ đứng trong tầm bấm mà không tự chắn cửa', () => {
  const m = dungeon.build(1), gate = m.interact.find((i) => i.label === 'Cổng sau kho')!;
  const w = new World(m); // cổng đang mở
  // Khung cửa dày 0,96 m: thân người phải cách tâm hơn 0,48 + bán kính, và vẫn còn rộng rãi ít nhất 0,8 m trong tầm
  for (const side of [-1, 1]) expect(w.isFree(gate.x, 0.05, gate.z + side * 1.6, HUMAN)).toBe(true);
  expect(gate.reach - (0.48 + HUMAN.radius)).toBeGreaterThanOrEqual(0.8);
});
