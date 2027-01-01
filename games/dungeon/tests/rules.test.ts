import { describe, expect, it } from 'vitest';
import { CLASSES, GUARD, HELIOS } from '../shared/config.ts';
import { BTN, PF } from '../shared/types.ts';
import { setup } from './fixture.ts';

const cls = (t: ReturnType<typeof setup>) => t.events().flatMap((e) => (e.k === 'hit' ? [e] : []));

describe('giáo của Achilles', () => {
  it('hai nhịp đầu đâm thẳng, không trúng con bên cạnh', () => {
    const t = setup(['warrior']), [w] = t.players, far = t.foe('brute', 0, 4), side = t.foe('brute', 2, 1.5);
    t.press(w, BTN.A);
    expect(far.mhp - far.hp).toBeCloseTo(17);
    expect(side.hp).toBe(side.mhp);
  });
});

describe('khiên Hephaestus', () => {
  const stunOf = (blocked: number) => {
    const t = setup(['warrior']), [w] = t.players;
    t.place(w, 0, 0, 0); t.hold(w, BTN.B, 0.1);
    t.g.hurtPlayer(w, blocked, { from: { x: 0, z: 3 } });
    const flag = !!(t.g.players()[0].charge >= GUARD.charge);
    t.run(0.1);
    const st = t.msgs.get(w.id)!.flatMap((m) => (m.t === 's' ? m.p : [])).at(-1)!.st;
    const f = t.foe('minion', 0, 4), now = t.g.now;
    t.press(w, BTN.Q);
    return { flag, sent: !!(st & PF.CHARGED), stun: f.stun - now, left: w.charge };
  };
  it('chặn đủ 60 thì cú húc kế choáng gấp rưỡi rồi về 0', () => {
    const full = stunOf(60), part = stunOf(59);
    expect([full.flag, full.sent, full.left]).toEqual([true, true, 0]);
    expect([part.flag, part.sent]).toEqual([false, false]);
    expect(full.stun).toBeCloseTo(part.stun * GUARD.stunMul, 1);
  });
  it('gục thì mất phần đã nạp', () => {
    const t = setup(['warrior', 'mage']), [w] = t.players;
    w.charge = 60;
    t.g.hurtPlayer(w, 999);
    expect(w.charge).toBe(0);
  });
});

describe('gót chân', () => {
  it('đòn từ sau lưng đau hơn 25%, từ trước mặt, ngang hông và đòn pure thì không', () => {
    const hit = (from: { x: number; z: number }, pure = false) => {
      const t = setup(['warrior']), [w] = t.players;
      t.place(w, 0, 0, 0);
      return t.g.hurtPlayer(w, 20, { from, pure });
    };
    expect(hit({ x: 0, z: -3 })).toBeCloseTo(25);
    expect(hit({ x: 0, z: 3 })).toBeCloseTo(20);
    expect(hit({ x: 3, z: 0 })).toBeCloseTo(20);
    expect(hit({ x: 0, z: -3 }, true)).toBeCloseTo(20);
  });
});

describe('xe rồng Helios', () => {
  const dmg = CLASSES.mage.skills.r.dmg;
  const ride = (walls: NonNullable<Parameters<typeof setup>[1]>['walls'] = []) => {
    const t = setup(['mage'], { walls }), [m] = t.players, near = t.foe('brute', 0, 4), far = t.foe('brute', 0, 12), side = t.foe('brute', 5, 6);
    t.press(m, BTN.R, { x: 0, z: 8 });
    return { t, near, far, side, direct: (id: number) => cls(t).filter((e) => e.id === id && e.heavy).length };
  };
  it('mỗi quái trên đường trúng đúng một đòn nặng, tới đâu trúng tới đó, để lại vệt lửa', () => {
    const r = ride();
    r.t.run(0.5);
    expect(r.near.hp).toBe(r.near.mhp);
    r.t.run(0.1 + 6 / HELIOS.speed);
    expect([r.direct(r.near.id), r.direct(r.far.id)]).toEqual([1, 0]);
    r.t.run(1);
    expect([r.direct(r.near.id), r.direct(r.far.id), r.direct(r.side.id)]).toEqual([1, 1, 0]);
    expect(r.near.mhp - r.near.hp).toBeGreaterThanOrEqual(dmg);
    expect(r.t.g.zones.filter((z) => z.kind === 'fire')).toHaveLength(4);
  });
  it('dừng ở tường, quái sau tường không bị trúng', () => {
    const r = ride([{ x: 0, z: 8, hx: 6, hz: 0.3, r: 0 }]);
    r.t.run(2);
    expect([r.direct(r.near.id), r.direct(r.far.id)]).toEqual([1, 0]);
    expect(r.far.hp).toBe(r.far.mhp);
  });
});

describe('chọc giận Zeus', () => {
  it('ngắt đòn ngay mà không sát thương; một giây sau sét giáng và giật chuyền quái ướt', () => {
    const t = setup(['healer']), [h] = t.players, a = t.foe('brute', 0, 3), b = t.foe('brute', 0, 7), far = t.foe('brute', 0, 8);
    a.wet = b.wet = t.g.now + 10;
    let landed = false;
    t.g.tele({ kind: 'danger', shape: { k: 'circle', r: 2 }, x: 0, z: 0, delay: 0.5, dmg: 10, foe: far, then: () => { landed = true; } });
    t.press(h, BTN.R);
    t.run(0.6);
    expect([landed, a.hp, far.hp, a.stun]).toEqual([false, a.mhp, far.mhp, 0]);
    t.run(0.6);
    expect(a.mhp - a.hp).toBeGreaterThanOrEqual(30);
    // b đứng ngoài vòng sét 4 m, chỉ dính vì ướt
    expect(b.hp).toBeLessThan(b.mhp);
    expect(far.hp).toBe(far.mhp);
    expect(t.events().some((e) => e.k === 'react' && e.kind === 'conduct')).toBe(true);
  });
});
