// Phần tính toán của điều khiển chạm: nút nhấn theo bước mô phỏng và chọn món đồ quanh ngón tay.
import { describe, it, expect } from 'vitest';
import { newMove, step, World } from '../shared/world.ts';
import { buildMap } from '../shared/maps/index.ts';
import { bodyOf } from '../shared/catalog.ts';
import { BTN } from '../shared/types.ts';
import { Pulse, rankTaps, TAP_REACH, type TapItem } from '../client/src/touch-logic.ts';

describe('nút nhấn chạm', () => {
  it('nhấn và nhả gọn trong một khung vẫn ra một lần nhấn', () => {
    const p = new Pulse(); p.down(); p.up();
    expect([p.next(), p.next(), p.next()]).toEqual([true, false, false]);
  });
  it('hai cú chạm dồn vào một khung vẫn là nhảy đôi theo đúng luật di chuyển', () => {
    const w = new World(buildMap('village', 1)), s = w.map.propSpawns[0], m = newMove(s), p = new Pulse(), o = { body: bodyOf(null), hunter: false };
    p.down(); p.up(); p.down(); p.up();
    let jumps = 0; for (let q = 1; q <= 10; q++) if (step(w, m, { q, b: p.next() ? BTN.JUMP : 0, mx: 0, mz: 0, yaw: 0 }, o).jumped) jumps++;
    expect(jumps).toBe(2);
  });
  it('bị ngắt thì cú nhấn chưa đọc cũng bỏ', () => { const p = new Pulse(); p.down(); p.clear(); expect(p.next()).toBe(false); });
});

describe('chọn món quanh điểm chạm', () => {
  const q = (i: number, o: Partial<TapItem> = {}): TapItem => ({ i, gap: 0, mid: 0, near: true, exact: false, ...o });
  it('món với tới được thắng món ở xa dù ngón trúng thẳng món xa', () => expect(rankTaps([q(1, { near: false, exact: true }), q(2, { gap: 20 })])[0].i).toBe(2));
  it('cùng với tới được thì món trúng thẳng thắng, rồi tới món gần ngón', () => expect(rankTaps([q(1, { gap: 12 }), q(2, { gap: 5 }), q(3, { exact: true, gap: 3 })]).map((e) => e.i)).toEqual([3, 2, 1]));
  it('quá tầm ngón thì không chọn', () => expect(rankTaps([q(1, { gap: TAP_REACH + 1 })])).toEqual([]));
});
