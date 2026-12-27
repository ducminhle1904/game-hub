import { describe, expect, it } from 'vitest';
import { btnBits, moveDir } from '../client/src/ui/keys.ts';
import { BTN } from '../shared/types.ts';

const keys = (...k: string[]) => new Set(k);
describe('điều khiển', () => {
  it('phím ra đúng bit nút', () => {
    expect(btnBits(keys())).toBe(0);
    expect(btnBits(keys('ShiftRight', 'Space', 'MouseR', 'MouseL', 'KeyE'))).toBe(BTN.RUN | BTN.JUMP | BTN.AIM | BTN.FIRE | BTN.USE);
  });
  it('đi theo hướng camera, đi chéo không nhanh hơn', () => {
    expect(moveDir(keys('KeyW'), 0)).toEqual({ mx: 0, mz: 1 });
    expect(moveDir(keys('KeyD'), 0).mx).toBeCloseTo(-1);
    expect(moveDir(keys('KeyW'), Math.PI / 2).mx).toBeCloseTo(1);
    const d = moveDir(keys('KeyW', 'KeyA'), 1);
    expect(Math.hypot(d.mx, d.mz)).toBeCloseTo(1);
    expect(moveDir(keys('KeyW', 'KeyS'), 1)).toEqual({ mx: 0, mz: 0 });
  });
});
