import { afterAll, describe, expect, it } from 'vitest';
import type { Boat, Weather } from '../src/contracts.ts';
import { atEdge, canLand, mooring, stepBoat } from '../src/sim/boat.ts';
import { createClock, DAY_SEC } from '../src/sim/clock.ts';
import { claimQuest, onCatchQuests, questText, refillQuests } from '../src/sim/quests.ts';
import { newSave } from '../src/sim/economy.ts';
import { SPECIES } from '../src/sim/data.ts';
import { depthAt, DIORAMA_R, ISLE_IDS, onDeck, setIsle } from '../src/sim/island.ts';
import { mulberry32 } from './bots.ts';

afterAll(() => setIsle('bay'));

describe('đồng hồ', () => {
  it('ngày đêm, thời tiết mượt, bão sau mưa, sấm sau chớp', () => {
    const c = createClock(mulberry32(2)), dt = 0.05;
    let prev: Weather = c.env.weather, cloud = c.env.cloud, flashAt = -1, thunders = 0, t = 0, dawn = 0, storms = 0;
    const env = c.env;
    for (; t < DAY_SEC * 12; t += dt) {
      for (const e of c.update(dt)) {
        if (e === 'weather') { if (env.weather === 'storm') { expect(prev).toBe('rain'); storms++; } prev = env.weather; }
        if (e === 'dawn') dawn++;
        if (e === 'thunder') { thunders++; expect(t - flashAt).toBeGreaterThan(0.4); expect(t - flashAt).toBeLessThan(2.2); }
      }
      expect(Math.abs(env.cloud - cloud)).toBeLessThan(0.01);
      cloud = env.cloud;
      if (env.flash === 1) flashAt = t;
      else if (t - flashAt > 0.35) expect(env.flash).toBe(0);
    }
    expect(c.env).toBe(env);
    expect([dawn, storms > 0, thunders > 0]).toEqual([12, true, true]);
  });
  it('đọc env.hour gán từ ngoài', () => {
    const c = createClock(mulberry32(1));
    c.env.hour = 0;
    c.update(1);
    expect(c.env.hour).toBeCloseTo(24 / DAY_SEC);
    expect(c.env.night).toBe(1);
  });
});

describe('thuyền', () => {
  const run = (b: Boat, sec: number, th: number, st: number) => { for (let t = 0; t < sec; t += 1 / 60) stepBoat(b, 1 / 60, th, st, 0.2); };
  it('tốc độ, quán tính, rẽ phải', () => {
    const b = { x: -20, z: -40, heading: Math.PI / 2, speed: 0 };
    run(b, 0.5, 1, 0);
    expect(b.speed).toBeLessThan(3);
    run(b, 4, 1, 0);
    expect(b.speed).toBeGreaterThan(6);
    expect(b.speed).toBeLessThanOrEqual(7);
    const h = b.heading;
    run(b, 0.3, 1, 1);
    expect(b.heading).toBeGreaterThan(h);
    run(b, 8, -1, 0);
    expect(b.speed).toBeGreaterThanOrEqual(-2.01);
  });
  it('lái bừa 4 đảo: không lên cạn, không ra ngoài, không kẹt', () => {
    for (const isle of ISLE_IDS) {
      setIsle(isle);
      const b = mooring(), rng = mulberry32(3);
      expect(depthAt(b.x, b.z)).toBeGreaterThan(0.6);
      let th = 1, st = 0, moved = 0, edge = false;
      for (let i = 0; i < 60 * 400; i++) {
        if (i % 90 === 0) { th = rng() < 0.8 ? 1 : -1; st = Math.floor(rng() * 3) - 1; }
        const x = b.x, z = b.z;
        stepBoat(b, 1 / 60, th, st, 1);
        moved += Math.hypot(b.x - x, b.z - z);
        edge ||= atEdge(b);
        if (depthAt(b.x, b.z) < 0.6 || onDeck(b.x, b.z) || Math.hypot(b.x, b.z) > DIORAMA_R + 4) throw new Error(`${isle} ${b.x},${b.z}`);
      }
      expect(moved).toBeGreaterThan(600);
      expect(edge).toBe(true);
      const land = canLand(mooring());
      expect(land && onDeck(land.x, land.z)).toBe(true);
      expect(canLand({ x: 30, z: -30, heading: 0, speed: 0 })).toBeNull();
    }
  });
});

describe('việc thuyền trưởng', () => {
  it('3 việc làm được, đếm, trả thưởng', () => {
    const rng = mulberry32(4), s = newSave();
    for (let n = 0; n < 300; n++) {
      s.quests.length = 0;
      refillQuests(s, rng);
      expect(s.quests.length).toBe(3);
      for (const q of s.quests) {
        expect(q.goal).toBeLessThanOrEqual(4);
        expect(q.isle === null || q.isle === 'bay').toBe(true);
        if (q.species) { expect(SPECIES[q.species].isles).toContain('bay'); expect(SPECIES[q.species].rarity).toBeLessThanOrEqual(2); }
        expect(questText(q).length).toBeLessThan(60);
      }
    }
    s.quests[0] = { kind: 'catch', species: 'clownfish', isle: null, min: 0, goal: 2, have: 0, reward: 30 };
    s.quests[1] = { kind: 'size', species: null, isle: 'frost', min: 40, goal: 1, have: 0, reward: 30 };
    const env = createClock(rng).env, c = { species: 'clownfish' as const, cm: 10, kg: 0.05, value: 12 };
    expect(questText(s.quests[0])).toBe('Bắt 2 cá hề');
    expect(questText(s.quests[1])).toBe('Bắt 1 cá trên 40 cm ở Đảo Băng Tâm');
    expect(claimQuest(s, 0, rng)).toBe(0);
    expect(onCatchQuests(s, c, env, 'bay')).not.toContain(0);
    expect(onCatchQuests(s, c, env, 'bay')).toContain(0);
    expect(onCatchQuests(s, c, env, 'bay')).not.toContain(0);
    expect(claimQuest(s, 0, rng)).toBe(30);
    expect([s.coins, s.questsDone, s.quests.length]).toEqual([30, 1, 3]);
  });
});
