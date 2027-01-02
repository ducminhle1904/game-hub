// Chọn đèn có bóng thật: đổi qua đổi lại giữa hai ngọn sáng ngang nhau thì bóng trên sàn chớp tắt liên tục.
import { expect, it } from 'vitest';
import { assign } from '../src/render/lampmap.ts';

it('đèn đang giữ chỗ không bị ngọn chỉ sáng hơn một chút giành mất', () => {
  expect(assign(['a'], [{ lamp: 'b', k: 1.3 }, { lamp: 'a', k: 1 }])).toEqual({ keep: [true], wait: [] });
});
it('ngọn sáng hơn hẳn thì vào chờ, đèn cũ thôi giữ', () => {
  expect(assign(['a', 'c'], [{ lamp: 'a', k: 1 }, { lamp: 'b', k: 9 }, { lamp: 'c', k: 2 }])).toEqual({ keep: [false, true], wait: ['b'] });
});
it('đèn tắt không được chọn, dù còn chỗ trống', () => {
  expect(assign(['a', null], [{ lamp: 'a', k: 0 }, { lamp: 'b', k: 0 }])).toEqual({ keep: [false, false], wait: [] });
});
