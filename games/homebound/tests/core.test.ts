import { describe, expect, it } from 'vitest';
import { CORE, DT } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import { play, setup } from '../tools/bots.ts';
import { arena } from './helpers.ts';

/** hai người đứng cách nhau 2 m, lõi ở giữa, cả hai đã cầm */
function duo() {
  const t = arena(2), [a, b] = t.players;
  t.game.teleport(a, 29, 0); t.game.teleport(b, 31, 0);
  t.run(DT, (p) => ({ b: p === a ? BTN.USE : 0 }));
  t.run(DT, (p) => ({ b: p === b ? BTN.USE : 0 }));
  expect([t.game.core.a, t.game.core.b]).toEqual([a.id, b.id]);
  t.run(1);
  return { ...t, a, b };
}

describe('lõi lò', () => {
  it('hai người khiêng đi cùng hướng thì không căng và lõi ở giữa', () => {
    const t = duo();
    t.run(3, () => ({ mz: 1 }));
    const c = t.game.core;
    expect(c.strain).toBe(0);
    expect(c.x).toBeCloseTo((t.a.m.x + t.b.m.x) / 2, 2);
    expect(c.z).toBeCloseTo((t.a.m.z + t.b.m.z) / 2, 2);
    expect(c.z).toBeGreaterThan(7);
    expect(c.y).toBeGreaterThan(0.3);
  });
  it('đi ngược nhau thì tuột tay trong 1 đến 3 giây và cả hai loạng choạng', () => {
    const t = duo(), from = t.clock.now;
    let sec = 0;
    while (!sec && t.clock.now - from < 5) {
      t.run(DT, (p) => ({ mx: p === t.a ? -1 : 1 }));
      if (t.events.some((e) => e.e === 'drop' && e.why === 'strain')) sec = t.clock.now - from;
    }
    expect(sec).toBeGreaterThan(1);
    expect(sec).toBeLessThan(3);
    expect(t.a.m.stun).toBeGreaterThan(0.3);
    expect(t.b.m.stun).toBeGreaterThan(0.3);
    expect(t.game.core.a).toBe(0);
  });
  it('buông trên sườn sống đồi thì lõi lăn xuống ít nhất 3 m rồi dừng', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const g = setup(1, seed).game, c = g.core;
      c.place(14 - 3.6, -35 + 3);
      const x = c.x, z = c.z;
      let still = 0;
      for (let k = 0; k < 60 * 40; k++) { c.tick(g.host.players); still = c.vx || c.vz ? 0 : still + 1; }
      expect(Math.hypot(c.x - x, c.z - z), `hạt ${seed}`).toBeGreaterThan(3);
      expect(still, `hạt ${seed}`).toBeGreaterThan(60);
    }
  });
  it('một mình kéo lõi về tới trại được', () => {
    const r = play(1, 1);
    expect(r.done).toBe(true);
  });
  it('cắm rồi thì tin again đặt lại lõi và đèn', () => {
    const t = arena(1), [p] = t.players, g = t.game;
    g.teleport(p, 3.4, 0); g.core.place(2.1, 0);
    t.run(DT);
    expect(g.core.docked).toBe(1);
    expect(t.events.some((e) => e.e === 'dock')).toBe(true);
    t.room.handle(p, { t: 'again' });
    expect(g.core.docked).toBe(0);
    expect(g.core.x).toBe(30);
    expect(t.events.at(-1)).toEqual({ e: 'reset' });
    expect(Math.hypot(g.core.x, g.core.z)).toBeGreaterThan(CORE.dock);
  });
});
