import { afterAll, describe, expect, it } from 'vitest';
import type { BaitId, Weather } from '../src/contracts.ts';
import { validWater } from '../src/sim/cast.ts';
import { createClock } from '../src/sim/clock.ts';
import { SPECIES } from '../src/sim/data.ts';
import { ISLE_IDS, setIsle } from '../src/sim/island.ts';
import { isActive } from '../src/sim/active.ts';
import { createSchool } from '../src/sim/school.ts';
import { mulberry32 } from './bots.ts';

const DT = 1 / 20;
const WEATHERS: Weather[] = ['clear', 'cloudy', 'rain', 'storm', 'fog'];
// [người câu, điểm mồi]: trên cầu và trên thuyền quanh đảo
const SPOTS = [[0, -27, -9, -22], [0, -27, 9, -20], [0, -27, 0, -37], [40, 0, 40, -10], [0, 40, 10, 40], [-40, 0, -44, 8]];
const env = (hour: number, weather: Weather) => createClock(() => 0.5, { hour, weather }).env;
afterAll(() => setIsle('bay'));

describe('đảo nào, giờ nào, trời nào', () => {
  it('luôn có ≥4 loài, trong đó có loài dễ', () => {
    for (const isle of ISLE_IDS) for (let h = 0; h < 24; h += 0.5) for (const w of WEATHERS) {
      const on = Object.values(SPECIES).filter((s) => !s.legend && isActive(s, env(h, w), isle));
      expect(on.length, `${isle} ${h} ${w}`).toBeGreaterThanOrEqual(4);
      expect(on.some((s) => s.rarity <= 2)).toBe(true);
    }
  });
  it('phân bố loài', () => {
    const all = Object.values(SPECIES).filter((s) => !s.legend);
    expect(all.length).toBe(28);
    for (const isle of ISLE_IDS) {
      const here = all.filter((s) => s.isles.includes(isle));
      expect(here.length).toBeGreaterThanOrEqual(9);
      expect(here.length).toBeLessThanOrEqual(11);
      expect(here.filter((s) => s.isles.length === 1).length).toBeGreaterThanOrEqual(4);
      expect(here.some((s) => s.rarity === 5)).toBe(true);
    }
    expect(all.filter((s) => s.when === 'night' || s.when === 'twilight').length).toBeGreaterThanOrEqual(5);
    expect(all.filter((s) => s.sky === 'rain' || s.sky === 'fog').length).toBeGreaterThanOrEqual(3);
    expect(new Set(all.map((s) => s.style)).size).toBe(9);
  });
  it('cắn trung vị 7–12 s, tối đa 16 s', () => {
    const times: number[] = [], baits: BaitId[] = ['worm', 'shrimp', 'lure', 'spinner', 'glow'];
    let n = 0;
    for (const isle of ISLE_IDS) {
      setIsle(isle);
      for (const hour of [12, 23]) for (const weather of WEATHERS) for (const [px, pz, x, z] of SPOTS) {
        expect(validWater(x, z)).toBe(true);
        const s = createSchool(mulberry32(++n)), e = env(hour, weather), lure = { x, z, bait: baits[n % 5] }, focus = { x: px, z: pz };
        s.splash(x, z);
        let t = 0, bit = false;
        for (; t < 20 && !bit; t += DT) {
          bit = s.update(DT, [{ id: 1, ...focus, lure, luck: 0 }], e, null, false).some((v) => v.type === 'bite');
          let busy = 0;
          for (const f of s.agents) if (f.state === 'approach' || f.state === 'nibble' || f.state === 'bite') busy++;
          if (busy > 1 || s.agents.length > 26) throw new Error(`${busy} con cam kết, ${s.agents.length} con`);
        }
        times.push(bit ? t : Infinity);
      }
    }
    times.sort((a, b) => a - b);
    const med = times[times.length >> 1];
    console.log(`cắn câu (${times.length} lần): trung vị ${med.toFixed(1)}s, p95 ${times[Math.floor(times.length * 0.95)].toFixed(1)}s, max ${times.at(-1)!.toFixed(1)}s`);
    expect(med).toBeGreaterThanOrEqual(7);
    expect(med).toBeLessThanOrEqual(12);
    expect(times.at(-1)!).toBeLessThanOrEqual(16.05);
  });
});
