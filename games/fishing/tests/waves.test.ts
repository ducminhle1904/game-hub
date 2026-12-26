import { describe, expect, it } from 'vitest';
import { SEA_STATE, setSea, waveY } from '../src/sim/island.ts';
import { WAVE_EXPR } from '../src/world/water.ts';

describe('sóng', () => {
  // chạy chính biểu thức của shader bằng JS: phao, thuyền, cá (waveY) phải khớp mặt nước vẽ ra
  const glsl = new Function('p', 'uT', 'uAmp', 'crest', `return ${WAVE_EXPR};`) as (p: { x: number; y: number }, t: number, amp: number, crest: (q: number) => number) => number;
  const crest = (q: number) => Math.sin(q) - 0.2 * Math.cos(2 * q);
  it('waveY khớp công thức shader ở 200 điểm, mọi mức gió', () => {
    for (let i = 0; i < 200; i++) {
      setSea((i % 11) / 10);
      const x = ((i * 37) % 101) - 50, z = ((i * 53) % 97) - 48, t = i * 17.31;
      expect(waveY(x, z, t)).toBeCloseTo(glsl({ x, y: z }, t % 3600, SEA_STATE.amp, crest), 3);
    }
    setSea(0.2);
  });
  it('bão cũng không tràn sàn cầu y = 1', () => {
    setSea(1);
    for (let i = 0; i < 4000; i++) expect(waveY(i * 0.13, i * 0.07, i * 0.21)).toBeLessThan(0.6);
    setSea(0.2);
  });
});
