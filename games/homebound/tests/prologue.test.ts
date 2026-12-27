import { rng } from '@hub/core/math.ts';
import { describe, expect, it } from 'vitest';
import type { Host } from '../server/parts.ts';
import { Player } from '../server/player.ts';
import { Prologue } from '../server/prologue.ts';
import { DT, SHIP } from '../shared/config.ts';
import { CRATES } from '../shared/data.ts';
import { buildShip, POD, ROOMS } from '../shared/ship.ts';
import type { GameEvent } from '../shared/types.ts';
import { World } from '../shared/world.ts';

function ship(size = 1) {
  const map = buildShip(1), rand = rng(3), players = Array.from({ length: size }, (_, i) => new Player(i + 1, 'p', 0, false));
  const events: GameEvent[] = [], hurts: number[] = [];
  const host = {
    world: new World(map), now: 1, rand, players: () => players, ev: (e: GameEvent) => events.push(e),
    carrying: () => false, hurt: (_p: Player, dmg: number) => hurts.push(dmg),
  } satisfies Host;
  const s = new Prologue(host, map);
  const move = (p: Player, x: number, z: number) => { p.m.x = x; p.m.z = z; };
  players.forEach((p, i) => move(p, i, -16));
  const run = (sec: number, each?: () => void) => { for (let n = Math.round(sec * 60); n > 0; n--) { host.now += DT; each?.(); s.tick(); } };
  const light = (i: number, hp = 1) => s.state.fires.push({ i, hp });
  return { host, s, map, players, p: players[0], events, hurts, move, run, light };
}
const count = (t: ReturnType<typeof ship>) => t.events.filter((e) => e.e === 'flare').length;

describe('màn mở đầu', () => {
  it('đầu màn chưa cháy, sau đó sự cố dày theo số người', () => {
    const a = ship(1), b = ship(4);
    a.run(SHIP.calm - 0.1); b.run(SHIP.calm - 0.1);
    expect(count(a) + count(b)).toBe(0);
    a.run(30); b.run(30);
    expect(count(a)).toBe(4);
    expect(count(b)).toBeGreaterThan(count(a) * 2);
  });
  it('lửa không mọc đè lên người, không quá mức tối đa', () => {
    const t = ship(4);
    t.players.forEach((p, i) => t.move(p, t.map.fires[i + 4].x, t.map.fires[i + 4].z));
    t.run(100, () => {
      t.players.forEach((p, i) => t.move(p, t.map.fires[i + 4].x, t.map.fires[i + 4].z));
      expect(t.s.state.fires.length).toBeLessThanOrEqual(SHIP.maxFires);
      expect(t.s.state.fires.some((f) => f.i >= 4 && f.i < 8)).toBe(false);
    });
  });
  it('lửa hành lang tự lụi, không khoá quá 8 giây', () => {
    const t = ship();
    t.light(1);
    t.run(7.9);
    expect(t.s.state.fires.some((f) => f.i === 1)).toBe(true);
    t.run(0.2);
    expect(t.s.state.fires.some((f) => f.i === 1)).toBe(false);
  });
  it('đứng sát lửa thì bỏng mỗi giây', () => {
    const t = ship();
    t.light(8);
    t.move(t.p, t.map.fires[8].x + 1, t.map.fires[8].z);
    t.run(2.5);
    expect(t.hurts).toEqual([SHIP.hurt, SHIP.hurt, SHIP.hurt]);
  });
  it('giữ E dập lửa, bỏ tay thì lửa bùng lại', () => {
    const t = ship();
    t.light(8);
    t.run(SHIP.douse / 2, () => t.s.work('fire', 8, t.p));
    expect(t.s.state.fires[0].hp).toBeCloseTo(0.5);
    t.run(1);
    expect(t.s.state.fires[0].hp).toBeGreaterThan(0.6);
    t.run(SHIP.douse, () => t.s.work('fire', 8, t.p));
    expect(t.events).toContainEqual({ e: 'fireOut', i: 8 });
  });
  it('lửa cạnh thùng thì thùng cháy', () => {
    const t = ship();
    const c = t.s.state.crates[0];
    t.map.fires.push({ x: c.x + 1.5, z: c.z });
    const i = t.map.fires.length - 1;
    t.run(SHIP.crate + 0.1, () => { if (!t.s.state.fires.some((f) => f.i === i)) t.light(i); });
    expect(c.by).toBe(-2);
    expect(t.events).toContainEqual({ e: 'burnt', i: 0 });
  });
  it('lỗ thủng hút người, vá được', () => {
    const t = ship(), l = t.map.leaks[0];
    t.s.state.leaks.push(0);
    t.move(t.p, l.x + 2, l.z);
    // lực hút nằm trong step() để client đoán được
    t.host.world.setPulls([l]);
    t.run(0.5, () => t.host.world.pull(t.p.m));
    expect(t.p.m.x).toBeLessThan(l.x + 1.8);
    expect(t.s.work('leak', 0, t.p)).toBeGreaterThan(0);
    t.run(SHIP.patch, () => t.s.work('leak', 0, t.p));
    expect(t.s.state.leaks).not.toContain(0);
    expect(t.events).toContainEqual({ e: 'patched', i: 0 });
  });
  it('lỗ thủng làm lửa gần đó nhỏ lại', () => {
    const t = ship();
    t.s.state.leaks.push(1);
    t.light(10);
    t.run(3);
    expect(t.s.state.fires[0].hp).toBeLessThan(0.8);
  });
  it('nhặt, đặt, cất thùng trong khoang; đồ cất được tính đủ', () => {
    const t = ship(), c = t.s.state.crates[0];
    t.move(t.p, c.x, c.z + 1);
    t.s.crate(0, t.p);
    expect(c.by).toBe(t.p.id);
    t.move(t.p, 0, 0); t.run(DT);
    expect([c.x, c.z]).toEqual([0, 0]);
    t.s.crate(0, t.p);
    expect(c.by).toBe(0);
    t.s.crate(0, t.p);
    t.move(t.p, POD.x, POD.z - 2); t.run(DT);
    expect(c.by).toBe(-1);
    expect(t.s.loot().reduce((a, b) => a + b)).toBe(Object.values(CRATES[c.k].items).reduce((a, b) => a + b));
  });
  it('rớt mạng thì buông thùng', () => {
    const t = ship(), c = t.s.state.crates[0];
    t.move(t.p, c.x, c.z + 1);
    t.s.crate(0, t.p);
    t.p.awaySince = 2; t.run(DT);
    expect(c.by).toBe(0);
  });
  it('cần gạt chỉ có tác dụng khi mọi người đang nối ở trong khoang', () => {
    const t = ship(2), [a, b] = t.players, z = ROOMS.bay[2] + 2;
    t.move(a, 0, z);
    t.s.launch();
    expect(t.s.over).toBe(false);
    b.awaySince = 1;
    t.s.launch();
    expect(t.s.over).toBe(true);
  });
  it('hết giờ thì xong, ai ở đâu cũng vậy', () => {
    const t = ship();
    t.run(SHIP.sec - 0.1);
    expect(t.s.over).toBe(false);
    t.run(0.2);
    expect(t.s.over).toBe(true);
  });
});
