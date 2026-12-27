import { describe, expect, it } from 'vitest';
import type { Fight, FishAction, RodId, SpeciesId } from '../src/contracts.ts';
import { RODS, SPECIES } from '../src/sim/data.ts';
import { kgOf } from '../src/sim/economy.ts';
import { createFight } from '../src/sim/fight.ts';
import { fightHands, steady, type Hands } from '../src/ui/cue.ts';
import { mulberry32 } from './bots.ts';

const at = (o: Partial<Fight> & { action: FishAction }) => ({ warn: null, tension: 0.4, slack: 0, pull: 0, ...o }) as Fight;

describe('hai tay', () => {
  it('mỗi hành động một việc', () => {
    const want: [FishAction, Partial<Hands>][] = [['jump', { hand: 'free', lower: true }], ['puff', { hand: 'free' }], ['dive', { hand: 'free' }],
      ['anchor', { hand: 'pulse' }], ['thrash', { hand: 'pulse' }], ['rest', { hand: 'hold' }], ['tired', { hand: 'hold' }], ['pull', { hand: 'hold' }]];
    for (const [action, h] of want) {
      expect(fightHands(at({ action }), 'hold')).toEqual({ hand: 'hold', side: 0, lower: false, soon: false, ...h });
      expect(fightHands(at({ action: 'rest', warn: { action, k: 0.5 } }), 'hold')).toEqual({ hand: 'hold', side: 0, lower: false, ...h, soon: true });
    }
  });
  it('ghìm ngược hướng cá chạy, chỉ lúc pull', () => {
    expect(fightHands(at({ action: 'pull', pull: 1 }), 'hold').side).toBe(-1);
    expect(fightHands(at({ action: 'rest', pull: -0.35, warn: { action: 'pull', k: 0 } }), 'hold').side).toBe(1);
    expect(fightHands(at({ action: 'rest', pull: 0.35 }), 'hold').side).toBe(0);
  });
  it('vào đỏ thì thả, xuống dưới nửa mới giữ lại', () => {
    expect(steady('hold', 0.7)).toBe('hold');
    expect(steady('hold', 0.73)).toBe('free');
    expect(steady('free', 0.5)).toBe('free');
    expect(steady('free', 0.49)).toBe('hold');
    expect(steady('pulse', 0.6)).toBe('hold');
  });
  it('dây sắp sổng thì giữ, dù đang phải thả', () => {
    expect(fightHands(at({ action: 'dive', tension: 0.1, slack: 0.5 }), 'free').hand).toBe('hold');
    expect(fightHands(at({ action: 'dive', tension: 0.1, slack: 0.4 }), 'free').hand).toBe('free');
  });
});

/** Người chơi chỉ làm đúng theo lời nhắc, chậm 0,35 s. */
function follow(species: SpeciesId, rod: RodId, seed: number) {
  const rng = mulberry32(seed), sp = SPECIES[species], cm = sp.cm[0] + (sp.cm[1] - sp.cm[0]) * rng() ** 1.6, dt = 1 / 60;
  const f = createFight({ id: 1, species, cm, kg: kgOf(species, cm), x: 0, z: -40, y: -1, heading: 0, speed: 0, state: 'hooked', by: 1 }, { x: 0, z: -28 }, RODS[rod], rng);
  const q: (Hands & { t: number; action: FishAction; tension: number })[] = [];
  let t = 0, seen: (typeof q)[number] | null = null, prev: Hands['hand'] = 'hold', beat = 0;
  while (!f.result && t < 240) {
    const h = fightHands(f, prev); prev = h.hand;
    q.push({ ...h, t, action: f.warn?.action ?? f.action, tension: f.tension });
    while (q.length && q[0].t <= t - 0.35) seen = q.shift()!;
    let reel = true;
    if (seen?.hand === 'free') reel = false;
    else if (seen?.hand === 'pulse' && seen.action === 'thrash') reel = seen.tension < 0.45;
    else if (seen?.hand === 'pulse') reel = beat % 0.7 < 0.4;
    beat = seen?.hand === 'pulse' ? beat + dt : 0;
    f.step(dt, { reel, steer: seen?.side ?? 0, lower: !!seen?.lower });
    t += dt;
  }
  return f.result === 'landed';
}

describe('làm theo lời nhắc là thắng', () => {
  const cases: [SpeciesId, RodId][] = [...(['clownfish', 'butterfly', 'tang', 'snapper', 'puffer', 'crab', 'mackerel', 'squid'] as const).map((s): [SpeciesId, RodId] => [s, 'bamboo']), ['swordfish', 'captain']];
  it.each(cases)('%s cần %s', (species, rod) => {
    let win = 0;
    for (let i = 0; i < 60; i++) if (follow(species, rod, 1000 + i * 31)) win++;
    expect(win).toBeGreaterThanOrEqual(54);
  });
});
