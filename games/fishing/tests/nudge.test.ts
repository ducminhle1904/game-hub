import { describe, expect, it } from 'vitest';
import { createNudge } from '../src/sim/nudge.ts';

describe('nhắc rê chuột', () => {
  it('rê đủ 150 px trong một giây thì nhắc, rồi nghỉ 6 s', () => {
    const n = createNudge();
    expect(n.move(-80, 'hold', false)).toBe(false);
    n.tick(0.5);
    expect(n.move(80, 'hold', false)).toBe(true);
    n.tick(5.9);
    expect(n.move(400, 'pulse', false)).toBe(false);
    n.tick(0.2);
    expect(n.move(400, 'tap', false)).toBe(true);
  });
  it('rê chậm, đang giữ chuột hay được bảo thả thì thôi', () => {
    const n = createNudge();
    n.move(100, 'hold', false); n.tick(1.1);
    expect(n.move(100, 'hold', false)).toBe(false);
    expect(n.move(400, 'hold', true)).toBe(false);
    expect(n.move(400, 'free', false)).toBe(false);
  });
  it('bấm chuột thì đếm lại', () => {
    const n = createNudge();
    n.move(100, 'hold', false); n.reset();
    expect(n.move(100, 'hold', false)).toBe(false);
  });
});
