import { describe, expect, it } from 'vitest';
import { lane } from '@hub/core/server/lane.ts';
import { AWAY_GRACE, BATCH, DT, MOVE, SNAP_EVERY } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import { homebound } from '../server/def.ts';
import { parseGame } from '../server/protocol.ts';
import { Room } from '../server/room.ts';
import { setup } from '../tools/bots.ts';
import { arena, input } from './helpers.ts';

describe('mạng và phòng', () => {
  it('rớt mạng khi đang khiêng: thả lõi, đứng yên, quá hạn thì rời phòng', () => {
    const t = arena(2), [a, b] = t.players, g = t.game;
    g.teleport(a, 29, 0); g.teleport(b, 31, 0);
    t.run(DT, (p) => ({ b: p === a ? BTN.USE : 0 }));
    t.run(DT, (p) => ({ b: p === b ? BTN.USE : 0 }));
    a.awaySince = t.clock.now;
    const x = a.m.x, o2 = a.o2;
    t.run(2, () => ({ mz: 1 }));
    expect([g.core.a, g.core.b]).toEqual([b.id, 0]);
    expect(a.m.x).toBe(x);
    expect(a.o2).toBe(o2);
    t.run(AWAY_GRACE);
    expect(t.room.players.has(a.id)).toBe(false);
  });
  it('gói 6 tick tới một lần vẫn đi đều, dồn nhiều cũng không nhanh hơn thật', () => {
    const t = arena(1), [p] = t.players;
    t.game.teleport(p, 30, 0);
    let q = 0, last = 0, worst = 0;
    for (let k = 0; k < 600; k++) {
      if (k % BATCH === 0) t.game.input(p, Array.from({ length: BATCH }, () => input(++q, { mz: 1 })));
      t.tick();
      if (k > 60) worst = Math.max(worst, Math.abs(p.m.z - last - MOVE.walk * DT));
      last = p.m.z;
    }
    expect(worst).toBeLessThan(0.001);
    for (let k = 0; k < 600; k++) { t.game.input(p, Array.from({ length: 4 }, () => input(++q, { mz: 1 }))); t.tick(); }
    expect(p.m.z - last).toBeLessThan(MOVE.walk * (10 + 12 * DT) + 0.1);
  });
  it('save rồi restore giữ hạt giống, lõi, chỗ và chỉ số từng người', () => {
    const t = setup(2, 42), [a] = t.players, g = t.game;
    g.teleport(a, 12, -20); a.hp = 37; a.o2 = 55; g.core.place(20, -39);
    const saved = JSON.parse(JSON.stringify(t.room.save()));
    const r = new Room('TEST', t.clock, 1);
    for (const p of t.players) { p.hp = 100; p.o2 = 100; r.players.set(p.id, p); }
    r.restore(saved);
    expect(r.game.seed).toBe(42);
    expect([r.game.core.x, r.game.core.z, r.game.core.docked]).toEqual([20, -39, 0]);
    expect([a.m.x, a.m.z, a.hp, a.o2]).toEqual([12, -20, 37, 55]);
    expect(() => r.restore(null)).not.toThrow();
    expect(() => r.restore({ players: [null, { id: a.id, x: 'a' }], core: 3 })).not.toThrow();
  });
  it('gói tin hỏng không ném lỗi', () => {
    for (const m of [{}, { t: 'in' }, { t: 'in', i: 'x' }, { t: 'in', i: [null, 1, {}, { q: NaN, mx: 0, mz: 0, yaw: 0 }] }, { t: 'zzz' }]) expect(() => parseGame(m)).not.toThrow();
    const got = parseGame({ t: 'in', i: [{ q: 1, mx: 99, mz: -99, yaw: 1e9, pit: 9, b: 999, v: 'x' }] });
    expect(got).toEqual({ t: 'in', i: [{ q: 1, b: 999 & 31, mx: 1, mz: -1, yaw: 0, pit: 1.5, v: 0 }] });
  });
  it('vào phòng nhận map rồi khoảng 20 snapshot mỗi giây', () => {
    const l = lane(homebound), got: { t: string; seed?: number }[] = [];
    const c = l.connect({ send: (s) => got.push(JSON.parse(s)), close: () => {}, open: true, backlog: () => 0 });
    c.message(JSON.stringify({ t: 'hello', name: 'A', skin: 0 }));
    c.message(JSON.stringify({ t: 'create' }));
    for (let k = 0; k < 60; k++) l.advance(DT);
    expect(got.findIndex((m) => m.t === 'map')).toBeGreaterThan(0);
    expect(got.findIndex((m) => m.t === 'map')).toBeLessThan(got.findIndex((m) => m.t === 's'));
    expect(Math.abs(got.filter((m) => m.t === 's').length - 60 / SNAP_EVERY)).toBeLessThanOrEqual(1);
  });
});
