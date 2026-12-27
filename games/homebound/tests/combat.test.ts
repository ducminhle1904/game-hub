import { describe, expect, it } from 'vitest';
import { BODY, DOWN, DT, FOE, VITALS } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import { arena } from './helpers.ts';
import type { Foe } from '../server/foes.ts';
import type { Circle } from '../shared/map.ts';

const pit = Math.atan2(FOE.h / 2 - BODY.muzzle, 8);
/** người ở (30,0) nhìn +z, một con quái đứng yên cách 8 m */
function range(solids: Circle[] = []) {
  const t = arena(1, solids), [p] = t.players, g = t.game;
  g.teleport(p, 30, 0);
  // dời lõi đi: nó là vật cản
  g.loads[0].place(0, 40);
  g.world.map.nests = [{ x: 30, z: 8, k: 'gai', n: 1 }];
  g.foes.reset();
  const f = g.foes.list[0] as Foe;
  f.x = 30; f.z = 8; f.y = 0; f.hist = []; f.wait = 99; f.wx = 30; f.wz = 8;
  // đóng băng quái bằng thời gian nghỉ dài
  f.rest = 99;
  return { ...t, p, f };
}

describe('bắn và quái', () => {
  it('bắn trúng nhờ bù trễ: quái đã chạy đi nhưng input còn thấy chỗ cũ', () => {
    const t = range();
    t.run(0.3);
    const seen = t.clock.now;
    t.f.x = 33;
    t.run(0.2);
    t.run(DT, () => ({ b: BTN.FIRE, pit, v: seen }));
    expect(t.f.hp).toBeLessThan(FOE.hp);
    const hp = t.f.hp;
    t.run(0.3);
    t.run(DT, () => ({ b: BTN.FIRE, pit, v: t.clock.now }));
    expect(t.f.hp).toBe(hp);
  });
  it('đá chắn thì không trúng', () => {
    const t = range([{ x: 30, z: 4, r: 1, h: 3 }]);
    t.run(0.3);
    t.run(1, () => ({ b: BTN.FIRE, pit, v: t.clock.now }));
    expect(t.f.hp).toBe(FOE.hp);
    expect(t.events.filter((e) => e.e === 'shot').every((e) => e.e === 'shot' && e.hit === 'ground')).toBe(true);
    expect(t.p.en).toBeLessThan(VITALS.max);
  });
  it('đòn của quái luôn báo trước ít nhất 0,5 giây', () => {
    const t = range();
    t.f.rest = 0;
    let tele = 0, bites = 0;
    for (let k = 0; k < 600 && !t.p.down; k++) {
      const n = t.events.length;
      t.run(DT);
      for (const e of t.events.slice(n)) {
        if (e.e === 'foeTele') tele = t.clock.now;
        if (e.e === 'hurt') { bites++; expect(t.clock.now - tele).toBeGreaterThanOrEqual(0.5); }
      }
    }
    expect(bites).toBeGreaterThan(1);
  });
});

describe('gục và đứng dậy', () => {
  it('hết oxy thì gục, bạn giữ E thì dậy', () => {
    const t = arena(2), [a, b] = t.players, g = t.game;
    g.teleport(a, 30, 10); g.teleport(b, 31, 10);
    a.o2 = 0.01;
    t.run(0.1);
    expect(a.down).toBe(true);
    t.run(DOWN.help + 0.1, (p) => ({ b: p === b ? BTN.USE : 0 }));
    expect(a.down).toBe(false);
    expect(a.o2).toBeGreaterThan(DOWN.o2 - 2);
    expect(t.events.at(-1)).toEqual({ e: 'up', id: a.id, by: b.id });
  });
  it('không ai cứu thì tỉnh ở trại, đầy chỉ số', () => {
    const t = arena(1), [p] = t.players;
    t.game.teleport(p, 30, 10);
    p.o2 = 0.01;
    t.run(DOWN.wake + 0.2);
    expect(p.down).toBe(false);
    expect(Math.hypot(p.m.x, p.m.z)).toBeLessThan(8);
    expect([p.hp, p.o2, p.en]).toEqual([VITALS.max, VITALS.max, VITALS.max]);
    expect(t.events.some((e) => e.e === 'wake')).toBe(true);
  });
});
