import { expect, test } from 'vitest';
import { softLimit } from '../src/audio/limit.ts';
import { clamp, damp, rng, smooth, wrap } from '../src/math.ts';

test('toán dùng chung giữ đúng công thức cũ của các game', () => {
  expect([clamp(-2, -1, 1), clamp(0.5, 0, 1), clamp(3, 0, 1)]).toEqual([-1, 0.5, 1]);
  expect(damp(6, 0.02)).toBe(1 - Math.exp(-6 * 0.02));
  expect(wrap(3 * Math.PI / 2)).toBeCloseTo(-Math.PI / 2);
  expect([smooth(0, 2, -1), smooth(0, 2, 1), smooth(0, 2, 5)]).toEqual([0, 0.5, 1]);
  const a = rng(7), b = rng(7), x = a();
  expect(x).toBe(b()); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1);
});
test('chặn đỉnh: dưới ngưỡng giữ nguyên, trên ngưỡng không vượt knee + room', () => {
  expect(softLimit(-0.5, 0.7, 0.25)).toBe(-0.5);
  expect(softLimit(5, 0.7, 0.25)).toBeLessThanOrEqual(0.95);
});
