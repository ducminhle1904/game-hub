import { describe, expect, it } from 'vitest';
import type { RodId, SpeciesId } from '../src/contracts.ts';
import { SPECIES } from '../src/sim/data.ts';
import { stats } from './bots.ts';

const ROD: RodId[] = ['bamboo', 'bamboo', 'willow', 'carbon', 'captain'];

describe('cân bằng 28 loài, cần hợp cấp, bot casual', () => {
  it('thắng 35–100% giảm theo độ hiếm, trận 5–45 s', () => {
    const by: number[][] = [[], [], [], [], []], lines: string[] = [];
    for (const id of (Object.keys(SPECIES) as SpeciesId[]).filter((s) => !SPECIES[s].legend)) {
      const sp = SPECIES[id], x = stats(id, ROD[sp.rarity - 1], 'casual', 200);
      by[sp.rarity - 1].push(x.win);
      lines.push(`${sp.rarity} ${id.padEnd(12)} ${ROD[sp.rarity - 1].padEnd(8)} ${Math.round(x.win * 100)}% ${x.median.toFixed(1)}s`);
      expect(x.win, id).toBeGreaterThanOrEqual(0.35);
      expect(x.median, id).toBeGreaterThanOrEqual(5);
      expect(x.median, id).toBeLessThanOrEqual(45);
    }
    const avg = by.map((a) => a.reduce((s, v) => s + v, 0) / a.length);
    console.log([...lines.sort(), 'trung bình theo độ hiếm: ' + avg.map((v) => Math.round(v * 100)).join(' > ')].join('\n'));
    for (let i = 1; i < 5; i++) expect(avg[i]).toBeLessThan(avg[i - 1]);
  });
});
