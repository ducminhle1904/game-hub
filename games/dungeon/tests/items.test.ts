import { describe, expect, it } from 'vitest';
import { BOONS, CLASSES, HEART, PROPS, THROW } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import { give, pool } from '../server/draft.ts';
import { setup } from './fixture.ts';

describe('món đồ', () => {
  it('nhặt thùng, đặt xuống, ném trúng quái; không ném xuyên tường', () => {
    const t = setup(['warrior'], { objs: [{ kind: 'crate', x: 0, z: 1 }], walls: [{ x: 0, z: 8, hx: 3, hz: 0.3, r: 0 }] }), [w] = t.players;
    const o = t.g.obj(0);
    t.press(w, BTN.USE);
    expect([w.carry, o.st, o.v]).toEqual([0, 1, w.id]);
    t.press(w, BTN.USE);
    expect([w.carry, o.st]).toEqual([-1, 0]);
    t.press(w, BTN.USE);
    const f = t.foe('brute', 0, 5);
    t.press(w, BTN.A, { x: 0, z: 5 }); t.run(THROW.dur);
    expect(f.mhp - f.hp).toBeCloseTo(PROPS.crateDmg);
    expect([o.st, o.z]).toEqual([0, 5]);
    t.place(w, 0, 4);
    t.press(w, BTN.USE);
    t.press(w, BTN.A, { x: 0, z: 14 }); t.run(THROW.dur);
    expect(o.z).toBeLessThan(7.7);
  });
  it('ném gần rơi nhanh hơn ném xa, không gần nào nhanh hơn lúc nhún', () => {
    const time = (z: number) => {
      const t = setup(['warrior'], { objs: [{ kind: 'crate', x: 0, z: 1 }] }), [w] = t.players, o = t.g.obj(0), from = t.g.now;
      t.press(w, BTN.USE); t.press(w, BTN.A, { x: 0, z });
      const at = t.g.now;
      while (o.st === 1 && t.g.now - from < 3) t.run(1 / 60);
      expect(o.z).toBeCloseTo(z);
      return t.g.now - at;
    };
    const near = time(1), far = time(THROW.range);
    expect(near).toBeGreaterThan(THROW.windup);
    expect(far).toBeGreaterThan(near + 0.1);
    expect(far).toBeLessThanOrEqual(THROW.dur + 0.04);
  });
  it('giữ chuột sau khi ném: ném xong mới đánh, không chém đè lên động tác ném', () => {
    const t = setup(['warrior'], { objs: [{ kind: 'crate', x: 0, z: 1 }] }), [w] = t.players;
    t.press(w, BTN.USE); t.press(w, BTN.A, { x: 0, z: 8 });
    expect(w.cd.a - t.g.now).toBeGreaterThan(THROW.windup);
    expect(w.cd.a - t.g.now).toBeLessThanOrEqual(THROW.rest);
  });
  it('đặt xuống khi quay mặt vào tường: món nằm chỗ trống bên cạnh, không rơi vào chân mình', () => {
    const t = setup(['warrior'], { objs: [{ kind: 'crate', x: 0, z: 1 }], walls: [{ x: 0, z: 1.2, hx: 3, hz: 0.3, r: 0 }] }), [w] = t.players, o = t.g.obj(0);
    t.press(w, BTN.USE);
    w.m.yaw = 0; t.press(w, BTN.USE);
    expect(o.st).toBe(0);
    expect(Math.hypot(o.x - w.m.x, o.z - w.m.z)).toBeCloseTo(1);
    expect(o.z).toBeLessThan(0.9 - 0.4 + 0.01);
  });
  it('bình dầu vỡ thành vũng dầu', () => {
    const t = setup(['warrior'], { objs: [{ kind: 'oil', x: 0, z: 1 }] }), [w] = t.players;
    t.press(w, BTN.USE); t.press(w, BTN.A, { x: 0, z: 6 }); t.run(THROW.dur);
    expect(t.g.zones).toMatchObject([{ kind: 'oil', z: 6 }]);
  });
  it.each([[0, 0.65], [1, 1], [2, 1.22]] as const)('mức %i: thùng nổ làm người mất nửa sát thương nhân %f', (level, k) => {
    const t = setup(['warrior'], { level, objs: [{ kind: 'barrel', x: 0, z: 2 }] }), [w] = t.players;
    t.press(w, BTN.A);
    expect(w.mhp - w.hp).toBeCloseTo((PROPS.barrelDmg / 2) * k);
  });
  it('thùng nổ nổ dây chuyền, người nhận nửa, gọi struck tường nứt', () => {
    const t = setup(['warrior'], { objs: [{ kind: 'barrel', x: 0, z: 2 }, { kind: 'barrel', x: 0, z: 5 }, { kind: 'crack', x: 0, z: 8 }] }), [w] = t.players;
    const f = t.foe('brute', 1, 5);
    t.press(w, BTN.A);
    expect([t.g.obj(0).st, t.g.obj(1).st]).toEqual([2, 2]);
    expect(w.mhp - w.hp).toBeCloseTo(PROPS.barrelDmg / 2);
    expect(f.hp).toBeLessThanOrEqual(f.mhp - PROPS.barrelDmg * 2);
    expect(t.part.struck_).toContain(2);
  });
  it('lửa làm thùng nổ phát nổ', () => {
    const t = setup(['warrior'], { objs: [{ kind: 'barrel', x: 0, z: 9 }] });
    t.g.zone('fire', 0, 9, 2, 3, null);
    t.tick();
    expect(t.g.obj(0).st).toBe(2);
  });
  it('tim tự nhặt, rương cho phép, lửa trại hồi một lần, món còn lại hỏi Part', () => {
    const t = setup(['warrior', 'mage'], { objs: [{ kind: 'chest', x: 0, z: 1 }, { kind: 'camp', x: 5, z: 0 }, { kind: 'mirror', x: -5, z: 0 }] }), [w, m] = t.players;
    w.hp = 50;
    t.g.addObj({ kind: 'heart', x: w.m.x, z: w.m.z, r: 0, st: 0, v: 0, room: 0 });
    t.tick();
    expect(w.hp).toBe(50 + HEART.heal);
    t.press(w, BTN.USE);
    expect([w.boons.length, m.boons.length, t.g.obj(0).st]).toEqual([1, 1, 1]);
    w.hp = 1; t.place(w, 4, 0); t.press(w, BTN.USE);
    expect(w.hp).toBe(w.mhp);
    w.hp = 1; t.press(w, BTN.USE);
    expect(w.hp).toBe(1);
    t.place(w, -4, 0); t.press(w, BTN.USE);
    expect(t.part.used).toEqual([2]);
  });
});

describe('phép', () => {
  it('có đúng 23 phép, lọc theo class và đồng đội', () => {
    expect(Object.keys(BOONS)).toHaveLength(23);
    const t = setup(['warrior', 'mage']), [w] = t.players;
    const l = pool(t.g, w);
    expect(l).toContain('duoHammer');
    expect(l).not.toContain('twin');
    expect(l).not.toContain('duoHunt');
  });
  const one = (boon: string, cls: 'warrior' | 'mage' | 'healer' | 'archer' = 'warrior') => {
    const t = setup([cls]), [p] = t.players;
    give(t.g, p, boon);
    return { ...t, p };
  };
  it('might, breaker', () => {
    for (const [boon, heavy, want] of [['might', false, 11.5], ['breaker', true, 13.5]] as const) {
      const t = one(boon), f = t.foe('brute', 0, 9);
      expect(t.g.hurtFoe(f, { by: t.p, dmg: 10, heavy })).toBeCloseTo(want);
    }
  });
  it('vigor, swift, haste, leech', () => {
    expect(one('vigor').p.hp).toBe(CLASSES.warrior.hp + 30);
    const s = one('swift');
    s.press(s.p, BTN.DASH);
    expect(s.p.m.dashCd).toBeLessThan(0.75);
    const h = one('haste');
    h.press(h.p, BTN.Q);
    expect(h.p.cd.q - h.g.now).toBeCloseTo(7 * 0.8, 1);
    const l = one('leech');
    l.p.hp = 10;
    l.g.hurtFoe(l.foe('minion', 0, 9), { by: l.p, dmg: 999 });
    expect(l.p.hp).toBe(14);
  });
  it('ember, deepfreeze, wall', () => {
    const e = one('ember'), f = e.foe('brute', 0, 9);
    f.burn = e.g.now + 0.6; f.burnBy = e.p.id;
    e.tick();
    expect(f.mhp - f.hp).toBeCloseTo(9 * 0.5 * 1.5);
    const d = one('deepfreeze'), g = d.foe('brute', 0, 9);
    g.wet = 99;
    d.g.hurtFoe(g, { by: d.p, dmg: 1, elem: 'ice' });
    expect(g.frozen - d.g.now).toBeCloseTo(3.4);
    const w = one('wall'), x = w.foe('brute', 0, 2);
    w.hold(w.p, BTN.B, 0.1);
    w.g.hurtPlayer(w.p, 20, { from: { x: 0, z: 3 } });
    expect(x.hp).toBeLessThan(x.mhp);
    expect(100 - w.p.guard).toBeCloseTo(20 * 0.85 * 0.9 * 0.6);
  });
  it('twin, pierce, bloom', () => {
    const t = one('twin', 'mage');
    t.press(t.p, BTN.A);
    expect(t.g.projs).toHaveLength(2);
    const a = one('pierce', 'archer'), f = a.foe('brute', 0, 4), g = a.foe('brute', 0, 8);
    a.press(a.p, BTN.A); a.run(0.6);
    expect([f.hp < f.mhp, g.hp < g.mhp]).toEqual([true, true]);
    const b = one('bloom', 'healer');
    b.press(b.p, BTN.Q);
    expect(b.g.zones[0].r).toBeCloseTo(4);
    expect(b.g.zones[0].heal).toBeCloseTo(9 * 1.3);
  });
  it('phép đôi: mưa giông, búa băng, lửa hoang, săn đôi', () => {
    const s = one('duoStorm', 'healer'), f = s.foe('brute', 0, 3);
    s.press(s.p, BTN.Q, { x: 0, z: 3 }); s.run(2.2);
    expect(f.hp).toBeLessThan(f.mhp);
    const h = one('duoHammer'), a = h.foe('brute', 0, 5), b = h.foe('brute', 5.5, 5);
    a.frozen = 99;
    h.g.hurtFoe(a, { by: h.p, dmg: 1, heavy: true });
    expect(b.hp).toBeLessThan(b.mhp);
    const o = one('duoOil', 'mage');
    o.g.zone('oil', 0, 5, 2, 9, o.p);
    o.g.ignite(0, 5, 1, o.p);
    expect(o.g.zones[0].until - o.g.now).toBeCloseTo(PROPS.oilDur);
    const u = setup(['archer', 'warrior']), [ar, w] = u.players, x = u.foe('brute', 0, 9);
    give(u.g, ar, 'duoHunt');
    w.hp = 10; x.mark = 99; x.markBy = ar.id;
    u.g.hurtFoe(x, { by: w, dmg: 1, heavy: true });
    expect(w.hp).toBe(10 + 15 + 8);
  });
});
