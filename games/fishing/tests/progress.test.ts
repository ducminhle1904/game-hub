import { describe, expect, it } from 'vitest';
import type { IsleId, RodId, SpeciesId } from '../src/contracts.ts';
import { isActive } from '../src/sim/active.ts';
import { createClock } from '../src/sim/clock.ts';
import { RODS, SPECIES } from '../src/sim/data.ts';
import * as E from '../src/sim/economy.ts';
import { claimQuest, onCatchQuests, refillQuests } from '../src/sim/quests.ts';
import { mulberry32, stats } from './bots.ts';

const memo = new Map<string, number>();
const odds = (s: SpeciesId, r: RodId) => memo.get(s + r) ?? (memo.set(s + r, stats(s, r, 'casual', 30).win), memo.get(s + r)!);
type Step = ['boat'] | ['rod', RodId] | ['chart', IsleId];
const PLAN: Step[] = [['boat'], ['rod', 'willow'], ['chart', 'frost'], ['rod', 'carbon'], ['chart', 'ember'], ['rod', 'captain'], ['chart', 'ruins']];

/** Người chơi: câu ở đảo mới nhất, bán ngay, trả việc, mua theo thứ tự. Trả số cá đã bắt tại mỗi mốc. */
function play(seed: number): number[] {
  const rng = mulberry32(seed), s = E.newSave(), clock = createClock(rng), at: number[] = [];
  refillQuests(s, rng);
  for (let caught = 0; at.length < PLAN.length && caught < 500; ) {
    clock.update(30);
    const isle = s.charts.at(-1)!, pool = Object.values(SPECIES).filter((x) => isActive(x, clock.env, isle));
    let r = rng() * pool.reduce((n, x) => n + x.count / x.rarity, 0);
    const sp = pool.find((x) => (r -= x.count / x.rarity) <= 0) ?? pool[0];
    if (rng() > odds(sp.id, s.rod)) continue;
    const cm = sp.cm[0] + (sp.cm[1] - sp.cm[0]) * rng() ** 1.6, c = { species: sp.id, cm, kg: E.kgOf(sp.id, cm), value: E.valueOf(sp.id, cm) };
    caught++;
    E.addCatch(s, c);
    E.sell(s, 'all');
    for (const i of onCatchQuests(s, c, clock.env, isle)) claimQuest(s, i, rng);
    for (let next = PLAN[at.length]; next; next = PLAN[at.length]) {
      const ok = next[0] === 'boat' ? E.buyBoat(s) : next[0] === 'rod' ? s.coins >= RODS[next[1]].price && E.buyRod(s, next[1]) : E.buyChart(s, next[1]);
      if (!ok) break;
      at.push(caught);
    }
  }
  return at;
}

describe('tiến trình', () => {
  it('thuyền ~8–10 cá, đảo hai ~20, đảo cuối ~70–90', () => {
    const runs = Array.from({ length: 60 }, (_, i) => play(100 + i));
    const med = PLAN.map((_, i) => runs.map((r) => r[i] ?? 500).sort((a, b) => a - b)[30]);
    console.log('số cá tại mốc: ' + PLAN.map((p, i) => `${p.join(' ')}=${med[i]}`).join(', '));
    expect(med[0]).toBeGreaterThanOrEqual(7);
    expect(med[0]).toBeLessThanOrEqual(11);
    expect(med[2]).toBeGreaterThanOrEqual(17);
    expect(med[2]).toBeLessThanOrEqual(25);
    expect(med[6]).toBeGreaterThanOrEqual(70);
    expect(med[6]).toBeLessThanOrEqual(90);
  });
});
