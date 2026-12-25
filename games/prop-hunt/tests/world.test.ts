import { describe, expect, it } from 'vitest';
import { World, newMove, step } from '../shared/world.ts';
import { HUMAN } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import type { Input } from '../shared/types.ts';
import { fixture } from './server-fixture.ts';

const w = new World(fixture(1));
const o = { body: HUMAN, hunter: false };
const go = (m: ReturnType<typeof newMove>, n: number, i: Partial<Input>) => { for (let k = 0; k < n; k++) step(w, m, { q: k, b: 0, mx: 0, mz: 0, yaw: 0, ...i }, o); };

describe('world', () => {
  it('step tất định', () => {
    const a = newMove({ x: -3, y: 0, z: 3 }), b = newMove({ x: -3, y: 0, z: 3 });
    for (let k = 0; k < 600; k++) {
      const i = { q: k, b: (k % 90 === 0 ? BTN.JUMP : 0) | (k % 200 === 0 ? BTN.DASH : 0), mx: Math.sin(k / 40), mz: Math.cos(k / 55), yaw: k / 100 };
      step(w, a, i, o); step(w, b, i, o);
    }
    expect(a).toEqual(b);
  });
  it('tường chặn', () => {
    const m = newMove({ x: 0, y: 0, z: -7 });
    go(m, 120, { mz: -1, b: BTN.SPRINT });
    expect(m.z).toBeGreaterThan(-9.75 + HUMAN.radius - 0.01);
  });
  it('bước lên bậc và leo dốc', () => {
    const s = newMove({ x: 9, y: 0, z: -3 });
    go(s, 30, { mx: 1 });
    expect(s.y).toBeCloseTo(0.4, 2);
    const r = newMove({ x: 12, y: 0, z: 3 });
    go(r, 45, { mz: 1 });
    expect(r.y).toBeGreaterThan(1);
  });
  it('nhảy rồi rơi lại', () => {
    const m = newMove({ x: -12, y: 0, z: 5 });
    step(w, m, { q: 1, b: BTN.JUMP, mx: 0, mz: 0, yaw: 0 }, o);
    let top = 0;
    for (let k = 0; k < 90; k++) { step(w, m, { q: k, b: 0, mx: 0, mz: 0, yaw: 0 }, o); top = Math.max(top, m.y); }
    expect(top).toBeGreaterThan(1.2);
    expect(m).toMatchObject({ y: 0, ground: true });
  });
  it('raycast trúng tường, đất, hoặc không gì', () => {
    const h = w.raycast({ x: 0, y: 1, z: 0 - 3 }, { x: 0, y: 0, z: -1 }, 50);
    expect(h.t).toBeCloseTo(6.75, 2);
    expect(h.solid?.kind).toBe('w');
    expect(w.raycast({ x: 3, y: 2, z: 3 }, { x: 0, y: -1, z: 0 }, 50).t).toBeCloseTo(2, 3);
    expect(w.raycast({ x: 3, y: 2, z: 3 }, { x: 0, y: 1, z: 0 }, 50).t).toBe(50);
  });
});
