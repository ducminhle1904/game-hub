import { describe, expect, it } from 'vitest';
import { createFight } from '../src/sim/fight.ts';
import { RODS } from '../src/sim/data.ts';
import type { FishAgent } from '../src/contracts.ts';
import { boatStick, fightStick, stillFighting, walkStick } from '../src/stick.ts';
import { mulberry32 } from './bots.ts';

const r = Math.SQRT1_2;
describe('cần ảo', () => {
  it('trong trận: đẩy hết cỡ bằng giữ phím, ghìm và hạ cần cùng lúc được', () => {
    expect(fightStick({ x: -1, y: 0 })).toEqual({ steer: -1, lower: false });
    expect(fightStick({ x: 0, y: -1 })).toEqual({ steer: 0, lower: true });
    expect(fightStick({ x: r, y: -r })).toEqual({ steer: 1, lower: true });
    // ngón lệch xuống một chút khi ghìm thì chưa phải hạ cần
    expect(fightStick({ x: 0.95, y: -0.3 })).toEqual({ steer: 1, lower: false });
  });
  it('cùng một trận, ghìm bằng cần ảo và bằng phím ra kết quả y hệt', () => {
    const run = (touch: boolean) => {
      const fish: FishAgent = { id: 1, species: 'tang', cm: 24, kg: 0.4, by: 1, x: 0, z: -36, y: -0.5, heading: 0, speed: 0, state: 'hooked' };
      const f = createFight(fish, { x: 0, z: -26 }, RODS.bamboo, mulberry32(7), false), log: number[] = [];
      for (let i = 0; i < 3000 && !f.result; i++) {
        const side = f.pull > 0.15 ? -1 : f.pull < -0.15 ? 1 : 0, down = f.action === 'jump', d = Math.hypot(side, down ? 1 : 0) || 1;
        const hand = touch ? fightStick({ x: side / d, y: down ? -1 / d : 0 }) : { steer: side, lower: down };
        f.step(1 / 60, { reel: f.tension < 0.6, steer: hand.steer, lower: hand.lower }); log.push(f.tension, f.dist);
      }
      return { result: f.result, log };
    };
    expect(run(true)).toEqual(run(false));
  });
  it('đi bộ: đẩy vừa thì đi đúng hướng, hết cỡ thì chạy', () => {
    const out = { x: 0, y: 0 };
    expect(walkStick({ x: 0, y: 0.5 }, out)).toBe(false); expect(out.y).toBeCloseTo(0.588, 2);
    expect(walkStick({ x: 0, y: 1 }, out)).toBe(true); expect(out).toEqual({ x: 0, y: 1 });
    expect(walkStick({ x: 0, y: 0 }, out)).toBe(false); expect(out).toEqual({ x: 0, y: 0 });
  });
  it('trận hết lúc còn đẩy cần: giữ tới khi cần về giữa mới tính là đi', () => {
    const push = { x: 1, y: 0 }, rest = { x: 0, y: 0 };
    let held = stillFighting(false, true, push); expect(held).toBe(true);
    held = stillFighting(held, false, push); expect(held).toBe(true);
    held = stillFighting(held, false, rest); expect(held).toBe(false);
    expect(stillFighting(held, false, push)).toBe(false);
    // trong trận không đụng cần thì hết trận đi được ngay
    expect(stillFighting(stillFighting(false, true, rest), false, push)).toBe(false);
  });
  it('thuyền: chỉ bẻ lái thì không nhích ga', () => {
    const out = { x: 0, y: 0 };
    boatStick({ x: 0.9, y: 0.1 }, out); expect(out).toEqual({ x: 1, y: 0 });
    boatStick({ x: r, y: r }, out); expect(out).toEqual({ x: 1, y: 1 });
  });
});
