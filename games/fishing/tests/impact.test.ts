import { describe, expect, it } from 'vitest';
import { lungeLands } from '../src/coop/lunge.ts';
import { ATMOS, applyEnv } from '../src/world/atmos.ts';
import { createGiant } from '../src/sim/giant.ts';

describe('đòn lao chạm', () => {
  it('phát đúng một lần, ở snapshot đầu tiên hết báo theo luật', () => {
    const g = createGiant({ x: 0, z: -38 }, () => 0, 2), inputs = new Map();
    g.join(1);
    let warned = '', hits = 0, warns = 0;
    for (let i = 0; i < 20 * 20; i++) {
      g.step(1 / 20, inputs);
      const s = g.state;
      if (s.warn?.action === 'lunge' && warned !== 'lunge') warns++;
      if (lungeLands(warned, s)) { hits++; expect(s.target).toBe(1); }
      warned = s.warn?.action ?? '';
    }
    expect(warns).toBeGreaterThan(0);
    expect(warns - hits).toBe(g.state.warn?.action === 'lunge' ? 1 : 0); // đang báo dở lúc dừng thì chưa chạm
  });
  it('vào phòng giữa đòn hay báo đòn khác thì không phát', () => {
    const g = { warn: null, action: 'lunge' } as never;
    expect(lungeLands('', g)).toBe(false);
    expect(lungeLands('dive', g)).toBe(false);
    expect(lungeLands('lunge', null)).toBe(false);
  });
});

describe('giảm chuyển động', () => {
  it('chớp sét còn 30%, bình thường giữ nguyên', () => {
    const env = { day: 0, hour: 22, weather: 'storm' as const, night: 1, cloud: 1, rain: 1, wind: 1, fog: 0 };
    const lit = (flash: number, motion: number) => { ATMOS.motion = motion; applyEnv({ ...env, flash }); return ATMOS.hemiPower; };
    const base = lit(0, 1), full = lit(1, 1) - base;
    expect(full).toBeCloseTo(2.2);
    expect(lit(1, 0.3) - base).toBeCloseTo(full * 0.3);
    ATMOS.motion = 1;
  });
});
