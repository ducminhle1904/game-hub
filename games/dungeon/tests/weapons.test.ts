import { describe, expect, it } from 'vitest';
import { CLASS_IDS } from '../shared/config.ts';
import type { ClassId, Elem, GameEvent, Slot } from '../shared/types.ts';
import { skill } from '../client/src/audio/events.ts';
import { SOURCES } from '../client/src/audio/sounds.ts';
import { WeaponHits, WEAPONS } from '../client/src/weapons.ts';

const ELEMS: Elem[] = ['fire', 'ice', 'shock'];
/** mọi khoá tiếng một tướng dùng cho một chiêu */
const keys = (cls: ClassId, s: Slot) => new Set([0, 1, 2].flatMap((n) => ELEMS.map((el) => skill(cls, s, n, el))));

describe('vũ khí', () => {
  it('không hai tướng nào chung tiếng ở bất kỳ chiêu nào, hay chung tiếng trúng', () => {
    const owner = new Map<string, ClassId>();
    const claim = (k: string, cls: ClassId) => { expect(owner.get(k) ?? cls, k).toBe(cls); owner.set(k, cls); };
    for (const cls of CLASS_IDS) {
      for (const s of ['a', 'b', 'q', 'r'] as const) for (const k of keys(cls, s)) claim(k, cls);
      const w = WEAPONS[cls];
      for (const k of w.elem ? Object.values(w.elem).map((e) => e.hit) : [w.hit]) claim(k, cls);
    }
  });
  it('hai khoá khác nhau không trỏ cùng một nguồn', () => {
    const used = [...new Set(CLASS_IDS.flatMap((c) => [...(['a', 'b', 'q', 'r'] as const).flatMap((s) => [...keys(c, s)]), ...(WEAPONS[c].elem ? Object.values(WEAPONS[c].elem!).map((e) => e.hit) : [WEAPONS[c].hit])]))];
    const src = used.map((k) => JSON.stringify(SOURCES[k]));
    expect(new Set(src).size).toBe(used.length);
  });
  it('suy đòn trúng: cận chiến trong khoảng ra tay, bắn xa dọc đường đạn, chiêu khác thì thôi', () => {
    const h = new WeaponHits();
    const cast = (id: number, s: Slot, t: number) => h.event({ k: 'skill', id, s, n: 0, q: 0, x: 0, z: 0, ax: 0, az: 5 } as GameEvent, t);
    cast(1, 'a', 10);
    expect([h.hit(1, 'warrior', 0, 1, 10.05), h.hit(1, 'warrior', 1, 1, 10.05)]).toEqual([0, 1]);
    expect(h.hit(1, 'warrior', 0, 1, 10.8)).toBe(-1);
    cast(1, 'a', 11); cast(1, 'q', 11.1);
    expect(h.hit(1, 'warrior', 0, 1, 11.15)).toBe(-1);
    cast(2, 'a', 20);
    h.event({ k: 'proj', pid: 7, by: 2, q: 0, look: 'arrow', x: 0, z: 0, yaw: 0, speed: 20, range: 16 } as GameEvent, 20);
    expect(h.hit(2, 'archer', 5, 5, 20.2)).toBe(-1);
    expect(h.hit(2, 'archer', 0.3, 4, 20.2)).toBe(0);
    h.event({ k: 'projEnd', pid: 7, x: 0, z: 4, hit: true } as GameEvent, 20.2);
    expect(h.hit(2, 'archer', 0, 4, 21)).toBe(-1);
  });
});
