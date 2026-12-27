import { describe, expect, it } from 'vitest';
import { createNudge } from '../src/sim/nudge.ts';
import type { Hand, Hands } from '../src/ui/cue.ts';

const h = (hand: Hand, side: Hands['side'] = 0, soon = false): Hands => ({ hand, side, lower: false, soon });

describe('nhắc rê chuột', () => {
  it('rê đủ 150 px trong một giây thì nhắc, rồi nghỉ 6 s', () => {
    const n = createNudge();
    expect(n.move(-80, h('hold'), false, 0)).toBe(null);
    n.tick(0.5);
    expect(n.move(80, h('hold'), false, 0)).toBe('mouse');
    n.tick(5.9);
    expect(n.move(400, h('pulse'), false, 0)).toBe(null);
    n.tick(0.2);
    expect(n.move(400, h('tap'), false, 0)).toBe('mouse');
  });
  it('rê chậm, đang giữ chuột hay được bảo thả thì thôi', () => {
    const n = createNudge();
    n.move(100, h('hold'), false, 0); n.tick(1.1);
    expect(n.move(100, h('hold'), false, 0)).toBe(null);
    expect(n.move(400, h('hold'), true, 0)).toBe(null);
    expect(n.move(400, h('free'), false, 0)).toBe(null);
  });
  it('bấm chuột thì đếm lại', () => {
    const n = createNudge();
    n.move(100, h('hold'), false, 0); n.reset();
    expect(n.move(100, h('hold'), false, 0)).toBe(null);
  });
  it('đang cần ghìm mà rê chuột thì nhắc phím, kể cả lúc giữ chuột hay được bảo thả', () => {
    expect(createNudge().move(200, h('hold', -1), true, 0)).toBe('side');
    expect(createNudge().move(200, h('free', 1), false, 0)).toBe('side');
  });
  it('đang giữ đúng phím thì thôi, giữ nhầm bên thì vẫn nhắc', () => {
    expect(createNudge().move(200, h('hold', -1), true, -1)).toBe(null);
    expect(createNudge().move(200, h('hold', -1), true, 1)).toBe('side');
    expect(createNudge().move(200, h('free', 1), false, 0.4)).toBe(null);
  });
  it('cả hai cùng đúng thì nhắc nút chuột trước', () => {
    expect(createNudge().move(200, h('hold', 1), false, 0)).toBe('mouse');
  });
  it('mới báo trước thì chưa nhắc ghìm', () => {
    expect(createNudge().move(200, h('free', 1, true), false, 0)).toBe(null);
  });
  it('hai lời nhắc chung một lượt nghỉ', () => {
    const n = createNudge();
    expect(n.move(200, h('hold'), false, 0)).toBe('mouse');
    n.tick(5);
    expect(n.move(200, h('hold', 1), true, 0)).toBe(null);
    n.tick(1.1);
    expect(n.move(200, h('hold', 1), true, 0)).toBe('side');
  });
});
