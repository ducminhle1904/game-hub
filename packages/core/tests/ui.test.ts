import { describe, expect, it } from 'vitest';
import { clock, cooldown, text } from '../src/ui/dom.ts';

describe('ui/dom', () => {
  it('clock làm tròn lên, không âm', () => {
    expect([clock(0), clock(-3), clock(0.2), clock(61), clock(600)]).toEqual(['0:00', '0:00', '0:01', '1:01', '10:00']);
  });
  it('cooldown làm tròn lên, dưới một giây hiện số lẻ, hết thì trống', () => {
    expect([6.2, 2, 1.01, 1, 0.95, 0.9, 0.31, 0.04, 0, -1].map(cooldown)).toEqual(['7', '2', '2', '1', '1', '0,9', '0,4', '0,1', '', '']);
  });
  it('text chỉ ghi khi đổi', () => {
    let writes = 0, v = 'a';
    const e = { get textContent() { return v; }, set textContent(x: string) { writes++; v = x; } } as unknown as Element;
    text(e, 'a'); text(e, 'b');
    expect([v, writes]).toEqual(['b', 1]);
  });
});
