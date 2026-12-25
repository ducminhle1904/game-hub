// Bot: né xe và vùng nguy hiểm, nấp không quá đều, nghe hồn ma.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bodyOf, sizeOf } from '../shared/catalog.ts';
import { DT, FX } from '../shared/config.ts';
import { MAPS, buildMap } from '../shared/maps/index.ts';
import { World, newMove } from '../shared/world.ts';
import { rng } from '../shared/mapkit.ts';
import { Room } from '../server/room.ts';
import { Nav, laneDist, moverReach } from '../server/nav.ts';

const maps = { ids: MAPS.map((m) => m.id), build: buildMap };
afterEach(() => vi.restoreAllMocks());
/** Ngẫu nhiên tất định để test không chập chờn. */
const seed = (n: number) => vi.spyOn(Math, 'random').mockImplementation(rng(n));
function match(map: string, fill = 6, botLevel = 1) {
  const clock = { now: 0 }, room = new Room('T', maps, clock, { map, fill, botLevel, rounds: 1, hideTime: 25, huntTime: 180 });
  room.start();
  return { room, g: room.game, tick: () => { clock.now += DT; room.tick(); } };
}

it('điểm sinh thợ săn nằm ngoài tầm tông của mọi tuyến xe', () => {
  for (const e of MAPS) {
    const m = e.build(1);
    for (const v of m.movers) for (const p of m.hunterSpawns) expect(laneDist(v, p.x, p.z), `${e.id} ${v.m} ${p.x},${p.z}`).toBeGreaterThan(moverReach(v) + 0.42);
  }
});

it('đường đi của bot vòng qua vùng gây sát thương', () => {
  const map = buildMap('dungeon', 1), nav = new Nav(new World(map));
  // Hai bờ kênh dung nham: phải qua cầu
  for (const [a, b] of [[{ x: 10, y: 0, z: 5 }, { x: 17, y: 0, z: 3 }], [{ x: 17, y: 0, z: 17 }, { x: 9, y: 0, z: 17 }]]) {
    let at = a, bad = 0;
    const path = nav.path(a, b);
    expect(path.length).toBeGreaterThan(0);
    for (const w of path) {
      for (let k = 0; k <= 1; k += 0.05) {
        const x = at.x + (w.x - at.x) * k, z = at.z + (w.z - at.z) * k;
        if (map.zones.some((o) => o.kind === 'hurt' && Math.abs(x - o.x) <= o.hx && Math.abs(z - o.z) <= o.hz)) bad++;
      }
      at = w;
    }
    expect(bad).toBe(0);
  }
});

describe.each(MAPS.map((m) => m.id))('%s: thợ săn bot ít khi tự chết', (id) => {
  it('dưới 0,5 lần/vòng', () => {
    seed(7);
    let dead = 0;
    for (let n = 0; n < 6; n++) {
      const { room, g, tick } = match(id, 6 + (n % 3), n % 3);
      const emit = g.emit.bind(g);
      g.emit = (e) => { if (e.e === 'kill' && room.players.get(e.id)!.team === 'hunter') dead++; emit(e); };
      while (g.phase === 'hide' || g.phase === 'hunt') tick();
    }
    expect(dead / 6).toBeLessThan(0.5);
  }, 60_000);
});

it('bot đồ vật: phần lớn nấp cạnh đồ giống mình, một phần kiểu khác, không nơi nào cấm', () => {
  seed(3);
  let all = 0, neat = 0;
  for (let n = 0; n < 6; n++) for (const id of maps.ids) {
    const { g, tick } = match(id, 8);
    while (g.phase === 'hide') tick();
    for (const p of g.players) {
      if (!p.bot || p.team !== 'prop' || !p.d || !p.lock) continue;
      const [w, , d] = sizeOf(p.d);
      // Chừa 3 cm: đứng chạm mép vật không tính là kẹt
      const body = bodyOf(p.d);
      expect(g.world.isFree(p.m.x, p.m.y + 0.06, p.m.z, { radius: body.radius - 0.03, height: body.height - 0.05 }), `${id} ${p.d} kẹt`).toBe(true);
      all++;
      // Xếp đều: đúng kế bên món cùng loại (cách một khe 0,25), cùng hướng
      if (g.map.placed.some((q) => { const l = Math.hypot(q.x - p.m.x, q.z - p.m.z); return q.m === p.d && (Math.abs(l - w - 0.25) < 0.2 || Math.abs(l - d - 0.25) < 0.2) && Math.abs(Math.sin(2 * (p.m.yaw - (q.r * Math.PI) / 180))) < 0.08; })) neat++;
    }
  }
  expect(all).toBeGreaterThan(100);
  const other = 1 - neat / all;
  console.log('bot đồ vật', all, 'kiểu khác', other.toFixed(2));
  expect(other).toBeGreaterThan(0.18);
  expect(other).toBeLessThan(0.45);
}, 120_000);

it('thợ săn bot nghe hồn ma trong 20 m', () => {
  const { g, tick } = match('warehouse');
  while (g.phase === 'hide') tick();
  const h = g.players.find((p) => p.team === 'hunter')!;
  const bots = (g as unknown as { bots: { brains: Map<number, { poi: unknown }> } }).bots;
  const brain = bots.brains.get(h.id)!;
  h.m = newMove({ x: 0, y: 0, z: 0 });
  vi.spyOn(Math, 'random').mockReturnValue(0);
  brain.poi = null;
  g.emit({ e: 'haunt', id: 999, i: 0, x: 25, y: 0, z: 0 });
  expect(brain.poi).toBeNull();
  g.emit({ e: 'haunt', id: 999, i: 0, x: 15, y: 0, z: 0 });
  expect(brain.poi).toMatchObject({ x: 15, z: 0 });
});

it('thợ săn bot không bắn đồ nổ đứng sát mình', () => {
  const { g, tick } = match('dungeon');
  while (g.phase === 'hide') tick();
  const h = g.players.find((p) => p.team === 'hunter')!, q = g.map.placed.find((p) => p.explosive)!;
  const blast = (g as unknown as { bots: { blast(p: unknown, a: unknown): boolean } }).bots;
  h.m = newMove({ x: q.x - FX.barrel.r + 1, y: 0, z: q.z });
  expect(blast.blast(h, q)).toBe(true);
  h.m = newMove({ x: q.x - 12, y: 0, z: q.z });
  expect(blast.blast(h, q)).toBe(false);
});
