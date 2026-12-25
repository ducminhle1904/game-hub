// Kiểm chứng map nhóm b: city, village, space, warehouse.
import { describe, expect, it } from 'vitest';
import { MAPS } from '../shared/maps/index.ts';
import { World } from '../shared/world.ts';
import { CATALOG, sizeOf } from '../shared/catalog.ts';
import { HUMAN } from '../shared/config.ts';
import type { MapData } from '../shared/types.ts';

const STEP = 0.5;
const SOUNDS = 'door gate lever switch warp heal bell radio piano phone tap stove horn alarm engine ghost organ computer anvil flush blender knock magic'.split(' ');

function flood(w: World, m: MapData) {
  const b = m.bounds, nx = Math.round((b.x1 - b.x0) / STEP), nz = Math.round((b.z1 - b.z0) / STEP);
  const X = (i: number) => b.x0 + (i + 0.5) * STEP, Z = (j: number) => b.z0 + (j + 0.5) * STEP;
  const free: boolean[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) free.push(w.isFree(X(i), 0, Z(j), HUMAN));
  const near = (x: number, z: number) => Math.round((z - b.z0) / STEP - 0.5) * nx + Math.round((x - b.x0) / STEP - 0.5);
  const h = m.hunterSpawns[0], start = near(h.x, h.z);
  const seen = new Set([start]), q = [start];
  for (let n = 0; n < q.length; n++) {
    const c = q[n], i = c % nx, j = Math.floor(c / nx);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, d = j + dj, k = d * nx + a;
      if (a >= 0 && a < nx && d >= 0 && d < nz && free[k] && !seen.has(k)) { seen.add(k); q.push(k); }
    }
  }
  const cells = [...seen].map((c) => [X(c % nx), Z(Math.floor(c / nx))] as const);
  const reaches = (x: number, z: number, r = 0.8) => cells.some(([cx, cz]) => Math.hypot(cx - x, cz - z) <= r);
  return { ratio: seen.size / free.filter(Boolean).length, reaches };
}

describe.each(['city', 'village', 'space', 'warehouse'])('map %s', (id) => {
  const entry = MAPS.find((e) => e.id === id)!;
  it('thông tin', () => { expect(entry.desc.length).toBeGreaterThan(0); expect(entry.desc.length).toBeLessThanOrEqual(70); });
  it.each([1, 2, 3, 4, 5])('seed %i', (seed) => {
    const m = entry.build(seed), w = new World(m), b = m.bounds;
    expect(entry.build(seed)).toEqual(m);
    for (const x of [...m.placed.map((p) => p.m), ...m.movers.map((v) => v.m), ...m.interact.flatMap((i) => (i.m ? [i.m] : []))]) expect(CATALOG[x], x).toBeDefined();
    const props = m.placed.filter((p) => p.prop);
    const between = (v: number, lo: number, hi: number, what: string) => { expect(v, what).toBeGreaterThanOrEqual(lo); expect(v, what).toBeLessThanOrEqual(hi); };
    between(b.x1 - b.x0, 40, 56, 'rộng'); between(b.z1 - b.z0, 32, 48, 'sâu');
    between(m.placed.length, 170, 420, 'placed'); between(props.length, 110, 420, 'props'); between(new Set(props.map((p) => p.m)).size, 45, 999, 'loại prop');
    between(m.interact.length, 8, 16, 'tương tác'); between(new Set(m.interact.map((i) => i.kind)).size, 5, 7, 'kiểu');
    between(m.movers.length, 1, 3, 'mover'); between(m.zones.length, 1, 3, 'vùng'); between(m.pickups.length, 6, 99, 'pickup');
    between(m.hunterSpawns.length, 6, 99, 'hunter'); between(m.propSpawns.length, 10, 99, 'prop spawn');
    between(m.placed.filter((p) => p.explosive).length, 2, 6, 'nổ');
    for (const i of m.interact) expect(SOUNDS, i.label).toContain(i.sound);
    for (const i of m.interact) if (i.kind === 'door') w.setInteract(i.id, 1);
    for (const p of [...m.hunterSpawns, ...m.propSpawns, ...m.pickups, ...m.interact.flatMap((i) => (i.to ? [i.to] : []))])
      expect(w.isFree(p.x, p.y, p.z, HUMAN), `kẹt tại ${p.x},${p.y},${p.z}`).toBe(true);
    for (const h of m.hunterSpawns) for (const p of m.propSpawns) expect(Math.hypot(h.x - p.x, h.z - p.z), `spawn gần ${p.x},${p.z}`).toBeGreaterThanOrEqual(9);
    const f = flood(w, m);
    for (const p of [...m.propSpawns, ...m.pickups]) expect(f.reaches(p.x, p.z), `không tới được ${p.x},${p.z}`).toBe(true);
    for (const i of m.interact) expect(f.reaches(i.x, i.z, i.reach), `không với được ${i.label}`).toBe(true);
    expect(f.ratio).toBeGreaterThanOrEqual(0.85);
    // Mover không xuyên vật tĩnh (cửa vẫn tính là mở)
    for (const v of m.movers) {
      const [sw, sh, sd] = sizeOf(v.m), body = { radius: (Math.min(sw, sd) * v.s) / 2, height: sh * v.s };
      const pts = v.loop ? [...v.path, v.path[0]] : v.path;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [cx, cz] = pts[i], n = Math.ceil(Math.hypot(cx - ax, cz - az) / 0.25);
        for (let s = 0; s <= n; s++) {
          const x = ax + ((cx - ax) * s) / n, z = az + ((cz - az) * s) / n;
          expect(w.isFree(x, v.y + 0.06, z, body), `${v.m} đụng tại ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
        }
      }
    }
  });
  it('tỉ lệ prop đổi theo seed', () => {
    const key = (s: number) => entry.build(s).placed.filter((p) => p.prop).map((p) => `${p.m}|${p.x.toFixed(2)}|${p.z.toFixed(2)}`);
    const a = key(1), c = new Set(key(2)), share = a.filter((k) => !c.has(k)).length / a.length;
    console.log(id, 'prop', a.length, 'đổi theo seed', share.toFixed(2));
    expect(share).toBeGreaterThanOrEqual(0.22); expect(share).toBeLessThanOrEqual(0.4);
  });
});
