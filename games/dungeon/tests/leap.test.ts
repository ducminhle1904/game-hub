import { describe, expect, it } from 'vitest';
import { DT, INTERP, LEAP } from '../shared/config.ts';
import { leapAt } from '../shared/leap.ts';
import { arena } from './arena.ts';

/** đồ tể ở (0,9) nhảy vào người đứng ở gốc; walls: cột hay tường thêm vào phòng thử */
function leaping(at = { x: 0, z: 0 }, walls: { x: number; z: number; hx: number; hz: number }[] = [], from = { x: 0, z: 9 }, level: 0 | 1 | 2 = 1) {
  const t = arena(undefined, level), [p] = t.players;
  for (const w of walls) (t.g.world as any).add({ r: 0, ...w });
  t.place(p, at.x, at.z);
  const f = t.g.spawn('brute', from.x, from.z, 0);
  for (let i = 0; i < 300 && !f.leap; i++) t.tick();
  return { ...t, p, f, leap: f.leap! };
}
const until = (t: ReturnType<typeof leaping>, at: number) => { while (t.clock.now < at - 1e-9) t.tick(); };

describe('cú nhảy của đồ tể', () => {
  it('cung nhảy: rời đất, đỉnh giữa đường, chạm đất đúng đích', () => {
    const l = { fx: 0, fz: 0, x: 6, z: 2, t0: 1, t1: 2, up: 2 };
    expect(leapAt(l, 0)).toMatchObject({ x: 0, z: 0, y: 0 });
    expect(leapAt(l, 1.5)).toMatchObject({ x: 3, z: 1, y: 2 });
    expect(leapAt(l, 3)).toMatchObject({ x: 6, z: 2, y: 0 });
  });
  it.each([[0, 1.2], [1, 1], [2, 1]] as const)('mức %i: gồng nhân %f, bay dần, không tick nào dời quá 1,5 m; chạm đất cùng tick với sát thương', (level, windup) => {
    const born = LEAP.delay * windup, t = leaping(undefined, undefined, undefined, level);
    expect(t.g.teles[0].o.delay).toBeCloseTo(born);
    expect([t.leap.t1 - t.clock.now, t.leap.t1 - t.leap.t0].map((v) => +v.toFixed(3))).toEqual([born, (LEAP.delay - LEAP.crouch) * windup].map((v) => +v.toFixed(3)));
    let most = 0, hurtAt = -1, landAt = -1;
    while (t.clock.now < t.leap.t1 + 0.1) {
      const x = t.f.x, z = t.f.z;
      t.tick();
      most = Math.max(most, Math.hypot(t.f.x - x, t.f.z - z));
      if (hurtAt < 0 && t.p.stats.taken > 0) hurtAt = t.clock.now;
      if (landAt < 0 && Math.hypot(t.f.x - t.leap.x, t.f.z - t.leap.z) < 0.01) landAt = t.clock.now;
    }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThan(1.5);
    expect(hurtAt).toBeGreaterThan(0);
    expect(Math.abs(hurtAt - landAt)).toBeLessThan(DT / 2);
  });
  it('choáng lúc đang bay qua cột: rơi xuống chỗ trống, vòng báo bị huỷ', () => {
    const t = leaping({ x: 0, z: 0 }, [{ x: 0, z: 4.5, hx: 1.5, hz: 1.5 }]);
    until(t, (t.leap.t0 + t.leap.t1) / 2);
    expect(t.g.world.free(t.f.x, t.f.z, 0.9)).toBe(false);
    t.g.hurtFoe(t.f, { by: t.p, dmg: 1, stun: 5 });
    expect(t.g.world.free(t.f.x, t.f.z, 0.9)).toBe(true);
    t.run(1);
    expect(t.g.world.free(t.f.x, t.f.z, 0.9)).toBe(true);
    expect(t.events.filter((e) => e.k === 'teleEnd').map((e: any) => e.hit)).toEqual([false]);
    expect(t.p.stats.taken).toBe(0);
  });
  it('đích trong cột: dời ra chỗ trống trước khi báo, rồi nhảy tới đúng đó', () => {
    const t = leaping({ x: 0, z: -1.6 }, [{ x: 0, z: 0, hx: 1, hz: 1 }]);
    const tele = t.g.teles[0].o;
    expect([tele.x, tele.z]).toEqual([t.leap.x, t.leap.z]);
    expect(t.g.world.free(t.leap.x, t.leap.z, 0.9)).toBe(true);
    t.place(t.p, -10, -10); // né ra, không thì thân người đẩy quái khỏi điểm đáp
    until(t, t.leap.t1);
    expect(Math.hypot(t.f.x - t.leap.x, t.f.z - t.leap.z)).toBeLessThan(1e-6);
  });
  it('người đứng sát tường: đồ tể đáp trong phòng', () => {
    const t = leaping({ x: 19.8, z: 9 }, [], { x: 12, z: 9 });
    t.place(t.p, -10, -10); // né ra, không thì thân người đẩy quái khỏi điểm đáp
    until(t, t.leap.t1);
    expect(t.leap.x).toBeLessThanOrEqual(20 - 0.9);
    expect(t.f.x).toBeCloseTo(t.leap.x, 5);
  });
  it('đang bay thì đòn đánh trúng chỗ người chơi nhìn thấy, không lùi INTERP', () => {
    const t = leaping();
    until(t, t.leap.t0 + 0.3);
    // máy người chơi (ping 0) vẽ quái thường ở now − INTERP, quái đang nhảy ở now
    const seen = t.g.past(t.f, t.g.now - INTERP);
    expect(Math.hypot(seen.x - t.f.x, seen.z - t.f.z)).toBeLessThan(0.01);
  });
  it('người đứng giữa thân vua: vua bị đẩy ra dần, không văng cả mét trong một tick', () => {
    const t = arena(), [p] = t.players;
    const k = t.g.spawn('king', 0, 0, 0);
    t.place(p, 0.1, 0);
    let most = 0;
    for (let i = 0; i < 30; i++) { const x = k.x, z = k.z; t.tick(); most = Math.max(most, Math.hypot(k.x - x, k.z - z)); }
    expect(most).toBeGreaterThan(0.1);
    expect(most).toBeLessThanOrEqual(0.5 + 1e-9);
    expect(Math.hypot(k.x - p.m.x, k.z - p.m.z)).toBeGreaterThan(k.r);
  });
});
