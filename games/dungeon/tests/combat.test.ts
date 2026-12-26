import { describe, expect, it } from 'vitest';
import { CRIT, DOWN, DUO, REACTS, SOULS, STAGGER, STATUS } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import { setup } from './fixture.ts';

/** một mình: người 0 làm cả hai bước; hai người: người 0 tạo, người 1 kích */
function duel(duo: boolean) {
  const t = setup(['warrior', 'mage']), [a, b] = t.players;
  const reacts = () => { t.tick(3); return t.events().flatMap((e) => (e.k === 'react' ? [e] : [])); };
  return { ...t, a, b: duo ? b : a, reacts, mul: duo ? DUO : 1 };
}

describe.each([false, true])('phản ứng, hai người = %s', (duo) => {
  it('giật dây chuyền', () => {
    const t = duel(duo), f = t.foe('brute', 0, 5), g = t.foe('brute', 3, 5);
    for (const x of [f, g]) { x.wet = t.g.now + 5; x.wetBy = t.a.id; }
    t.g.hurtFoe(f, { by: t.b, dmg: 10, elem: 'shock' });
    expect(g.mhp - g.hp).toBeCloseTo(REACTS.conduct.dmg * t.mul);
    expect(f.stun).toBeGreaterThan(t.g.now);
    expect(t.reacts()[0]).toMatchObject({ kind: 'conduct', duo });
  });
  it('đóng băng rồi vỡ vụn', () => {
    const t = duel(duo), f = t.foe('brute', 0, 5), g = t.foe('brute', 2, 5);
    f.wet = t.g.now + 5; f.wetBy = t.a.id;
    t.g.hurtFoe(f, { by: t.b, dmg: 5, elem: 'ice' });
    expect(f.frozen).toBeCloseTo(t.g.now + STATUS.frozen);
    t.g.hurtFoe(f, { by: duo ? t.a : t.b, dmg: 10, heavy: true });
    expect(f.frozen).toBe(0);
    expect(g.mhp - g.hp).toBeCloseTo(REACTS.shatter.dmg * t.mul);
    expect(t.reacts().map((e) => [e.kind, e.duo])).toEqual([['freeze', duo], ['shatter', duo]]);
  });
  it('bùng cháy', () => {
    const t = duel(duo), f = t.foe('brute', 0, 5), g = t.foe('brute', 2, 5);
    f.oiled = t.g.now + 5; f.oiledBy = t.a.id;
    t.g.hurtFoe(f, { by: t.b, dmg: 10, elem: 'fire' });
    expect(g.mhp - g.hp).toBeCloseTo(REACTS.blaze.dmg * t.mul);
    expect(g.burn).toBeGreaterThan(t.g.now);
    expect(t.reacts()[0]).toMatchObject({ kind: 'blaze', duo });
  });
  it('chí mạng', () => {
    const t = duel(duo), f = t.foe('brute', 0, 5);
    f.mark = t.g.now + 5; f.markBy = t.a.id; t.b.hp = 20;
    t.g.hurtFoe(f, { by: t.b, dmg: 20, heavy: true });
    expect(f.mhp - f.hp).toBeCloseTo(20 * CRIT.mul * t.mul);
    expect(t.b.hp).toBe(20 + CRIT.heal);
    expect(t.reacts()[0]).toMatchObject({ kind: 'crit', duo });
  });
});

describe('quái', () => {
  it('boss không đóng băng, chỉ chậm và tăng thanh choáng', () => {
    const t = setup(), f = t.foe('king', 0, 5);
    f.wet = t.g.now + 5;
    t.g.hurtFoe(f, { by: t.players[0], dmg: 5, elem: 'ice' });
    expect(f.frozen).toBe(0);
    expect(f.chill).toBeGreaterThan(t.g.now);
    expect(f.stagger).toBeCloseTo(REACTS.freeze.stagger);
  });
  it('thanh choáng đầy thì gục và ăn thêm sát thương', () => {
    const t = setup(), f = t.foe('king', 0, 5);
    for (let i = 0; i < 9; i++) t.g.hurtFoe(f, { by: null, dmg: 1, heavy: true });
    expect(f.groggy).toBeGreaterThan(t.g.now);
    const hp = f.hp;
    t.g.hurtFoe(f, { by: null, dmg: 10 });
    expect(hp - f.hp).toBeCloseTo(10 * STAGGER.more);
  });
  it('miễn nhiễm và khiên trước của quái', () => {
    const t = setup(), f = t.foe('guard', 0, 5);
    f.immune = true;
    expect(t.g.hurtFoe(f, { by: null, dmg: 10 })).toBe(0);
    f.immune = false; f.block = true; // quái quay mặt về -Z
    expect(t.g.hurtFoe(f, { by: null, dmg: 10, from: { x: 0, z: 0 } })).toBe(0);
    expect(t.g.hurtFoe(f, { by: null, dmg: 10, from: { x: 0, z: 9 } })).toBe(10);
    t.tick(3);
    expect(t.events().filter((e) => e.k === 'hit' && e.blocked)).toHaveLength(2);
  });
  it('cháy gây sát thương theo giây, quái chết bị bỏ khỏi danh sách', () => {
    const t = setup(), f = t.foe('minion', 0, 5);
    f.burn = t.g.now + STATUS.burn;
    t.run(1);
    expect(f.mhp - f.hp).toBeCloseTo(STATUS.burnDps);
    t.g.hurtFoe(f, { by: null, dmg: 999 });
    t.tick();
    expect(t.g.foes.size).toBe(0);
  });
  it('vòng chụm chia sát thương, lướt thì miễn thương', () => {
    const t = setup(['warrior', 'mage']), [w, m] = t.players;
    t.g.tele({ kind: 'stack', shape: { k: 'circle', r: 3 }, x: 0, z: 0, delay: 0.1, dmg: 40 });
    t.run(0.2);
    expect(w.mhp - w.hp).toBeCloseTo(m.mhp - m.hp);
    const hp = w.hp;
    t.press(w, BTN.DASH);
    t.g.hurtPlayer(w, 10);
    expect(w.hp).toBe(hp);
  });
});

describe('gục, cứu, hồn ma, wipe', () => {
  it('giữ E cạnh người gục để cứu', () => {
    const t = setup(['warrior', 'mage']), [w, m] = t.players;
    t.g.hurtPlayer(m, 999);
    expect(m.life).toBe('down');
    t.hold(w, BTN.USE, DOWN.revive + 0.1);
    expect(m.life).toBe('up');
    expect(m.hp).toBe(Math.round(m.mhp * DOWN.reviveHp));
    expect(w.stats.revives).toBe(1);
  });
  it('hết giờ thành hồn ma, A thổi chậm quái, phòng xong thì sống lại', () => {
    const t = setup(['warrior', 'mage']), [, m] = t.players;
    t.g.hurtPlayer(m, 999);
    t.run(DOWN.bleed + 0.1);
    expect(m.life).toBe('ghost');
    const f = t.foe('brute', m.m.x + 1, m.m.z);
    t.press(m, BTN.A);
    expect(f.chill).toBeGreaterThan(t.g.now);
    expect(f.hp).toBe(f.mhp);
    t.g.clear(t.g.room(0), 'clear');
    expect(m.life).toBe('up');
    expect(m.hp).toBe(Math.round(m.mhp * DOWN.clearHp));
  });
  it('cả nhóm gục thì mất lửa hồn, hết lửa hồn thì thua', () => {
    const t = setup(['warrior', 'mage']);
    t.g.active = t.g.room(0);
    for (let i = 1; i <= SOULS.start; i++) {
      t.run(DOWN.afterRevive + 0.1);
      for (const p of t.players) t.g.hurtPlayer(p, 999);
      t.run(1.6);
      expect(t.g.souls).toBe(SOULS.start - i);
      if (i < SOULS.start) {
        expect(t.players.every((p) => p.life === 'up' && p.hp === Math.round(p.mhp * SOULS.hp))).toBe(true);
        expect(t.part.resets).toBe(i);
        t.g.active = t.g.room(0);
      }
    }
    expect(t.g.phase).toBe('over');
    expect(t.msgs.get(1)!.find((m) => m.t === 'over')).toMatchObject({ win: false });
  });
  it('một mình gục thì wipe sau 1,5 giây', () => {
    const t = setup(), [w] = t.players;
    t.g.hurtPlayer(w, 999);
    t.run(1.4);
    expect(w.life).toBe('down');
    t.run(0.2);
    expect(w.life).toBe('up');
    expect(t.g.souls).toBe(SOULS.start - 1);
  });
});
