// Việc tới trong lúc nạp cảnh: cái nào còn áp, câu nào còn hiện.
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../shared/types.ts';
import { catchUp } from '../client/src/late.ts';

const say = (k: Extract<GameEvent, { e: 'announce' }>['k'], at: number) => ({ e: { e: 'announce', k } as const, at });

describe('câu báo tới lúc đang nạp cảnh', () => {
  it('câu đầu trận hiện muộn bao lâu cũng được, miễn còn giờ trốn', () => { expect(catchUp([say('hide', 0)], 'hide', 20).say?.k).toBe('hide'); });
  it('hết giờ trốn thì thôi câu đầu trận', () => { expect(catchUp([say('hide', 0)], 'hunt', 1).say).toBeNull(); });
  it('vừa sang giờ săn thì báo đi săn, qua lâu rồi thì không', () => {
    expect(catchUp([say('hide', 0), say('hunt', 10)], 'hunt', 11).say?.k).toBe('hunt');
    expect(catchUp([say('hide', 0), say('hunt', 10)], 'hunt', 20).say).toBeNull();
  });
  it('câu khác đã nguội không che mất câu đầu trận', () => { expect(catchUp([say('hide', 0), say('infected', 1)], 'hide', 9).say?.k).toBe('hide'); });
  it('không nhận được câu nào (vào giữa trận, nối lại) thì không tự đặt ra', () => { expect(catchUp([], 'hide', 5)).toEqual({ apply: [], say: null }); });
});

it('việc để lại dấu được giữ đúng thứ tự, tiếng và hiệu ứng đã qua thì bỏ', () => {
  const l: GameEvent[] = [{ e: 'break', i: 3, by: 0 }, { e: 'jump', id: 1, pad: false }, { e: 'use', id: 2, st: 1, by: 1 }, { e: 'kill', by: 0, id: 1, how: 'zone' }, { e: 'swing', id: 1, x: 0, y: 0, z: 0 }, { e: 'use', id: 2, st: 0, by: 1 }];
  expect(catchUp(l.map((e) => ({ e, at: 0 })), 'hunt', 60).apply.map((q) => q.e.e)).toEqual(['break', 'use', 'kill', 'use']);
});
