import { describe, expect, it } from 'vitest';
import type { Catch, SpeciesId } from '../src/contracts.ts';
import { castTarget, flight, flightTime, validWater } from '../src/sim/cast.ts';
import { RODS, SPECIES } from '../src/sim/data.ts';
import * as E from '../src/sim/economy.ts';
import { refillQuests } from '../src/sim/quests.ts';
import { mulberry32 } from './bots.ts';

const rng = mulberry32(9);
const catchOf = (s: SpeciesId): Catch => {
  const [lo, hi] = SPECIES[s].cm, cm = lo + (hi - lo) * rng() ** 1.6;
  return { species: s, cm, kg: E.kgOf(s, cm), value: E.valueOf(s, cm) };
};
describe('kinh tế', () => {
  it('xô, sổ, bán, mua', () => {
    const s = E.newSave(), c = catchOf('tang');
    expect(E.addCatch(s, c)).toEqual({ isNew: true, isRecord: false });
    expect(E.addCatch(s, { ...c, cm: c.cm + 1 })).toEqual({ isNew: false, isRecord: true });
    for (let i = 0; i < 20; i++) E.addCatch(s, c);
    expect(s.bucket.length).toBe(E.BUCKET_MAX);
    expect(E.sell(s, 99)).toBe(0);
    expect(E.sell(s, -1)).toBe(0);
    expect(E.sell(s, 0)).toBe(c.value);
    E.sell(s, 'all');
    expect(s.bucket).toEqual([]);
    s.coins = 3;
    expect(E.buyBait(s, 'shrimp', 1)).toBe(false);
    expect(E.buyRod(s, 'carbon')).toBe(false);
    expect(E.useRod(s, 'captain')).toBe(false);
    expect(E.useBait(s, 'lure')).toBe(false);
    expect(s.coins).toBe(3);
    s.coins = 8;
    expect(E.buyBait(s, 'shrimp', -5)).toBe(false);
    expect(E.buyBait(s, 'shrimp', 2)).toBe(true);
    expect(E.useBait(s, 'shrimp')).toBe(true);
    E.spendBait(s);
    E.spendBait(s);
    expect([s.coins, s.bait, s.baits.shrimp]).toEqual([0, 'worm', 0]);
    expect(E.spendBait(s)).toBe(true);
  });
  it('save hỏng vẫn đọc được', () => {
    for (const raw of [null, '', '{', 'null', '7', '"x"', '[]', '{"coins":-5,"rod":"captain","bucket":[1,null,{"species":"toString"}],"log":{"__proto__":1},"settings":{"quality":"ultra"}}']) {
      expect(E.loadSave(raw)).toEqual(E.newSave());
    }
    const s = E.newSave();
    s.coins = 50;
    E.buyBait(s, 'shrimp', 2);
    E.addCatch(s, catchOf('puffer'));
    s.boat = true;
    s.coins = 999;
    expect(E.buyChart(s, 'frost')).toBe(true);
    s.isle = 'frost';
    refillQuests(s, mulberry32(1));
    s.tutored = true; // đã có cá trong sổ thì coi như xong hướng dẫn
    expect(E.loadSave(JSON.stringify(s))).toEqual(s);
  });
  it('save v1 đang chơi không mất gì', () => {
    const v1 = { v: 1, coins: 777, rod: 'carbon', rods: ['bamboo', 'carbon'], bait: 'shrimp', baits: { worm: 0, shrimp: 6, lure: 2 },
      bucket: [{ species: 'tang', cm: 22, kg: 0.3, value: E.valueOf('tang', 22) }], log: { tang: { n: 4, bestCm: 27 } }, taught: ['cast'], settings: { sound: 0.2, music: 0.3, sens: 2, quality: 'low' } };
    expect(E.loadSave(JSON.stringify(v1))).toEqual({ ...v1, v: 3, tutored: true, ended: false, settings: { ...v1.settings, auto: false, shake: true }, baits: { ...v1.baits, spinner: 0, glow: 0 }, isle: 'bay', boat: false, charts: ['bay'], quests: [], questsDone: 0, giants: 0, crew: 0, hour: 17, day: 0, weather: 'clear' });
  });
  it('số lần hạ mực: save cũ thiếu thì 0, có thì giữ', () => {
    const { giants: _, ...old } = E.newSave();
    expect(E.loadSave(JSON.stringify(old)).giants).toBe(0);
    expect(E.loadSave(JSON.stringify({ ...old, giants: 3 })).giants).toBe(3);
  });
  it('số việc chung: save cũ thiếu hay hỏng thì 0, có thì giữ', () => {
    const { crew: _, ...old } = E.newSave();
    expect(E.loadSave(JSON.stringify(old)).crew).toBe(0);
    expect(E.loadSave(JSON.stringify({ ...old, crew: 7 })).crew).toBe(7);
    expect(E.loadSave(JSON.stringify({ ...old, crew: -3 })).crew).toBe(0);
    expect(E.loadSave(JSON.stringify({ ...old, crew: 'x' })).crew).toBe(0);
  });
  it('chuyển save qua #save=', () => {
    const old = { ...E.newSave(), coins: 340 }, hash = `#save=${encodeURIComponent(JSON.stringify(old))}`;
    const r = E.importSave(hash, null);
    expect(E.loadSave(r.write).coins).toBe(340);
    expect(r.clear).toBe(true);
    expect(E.importSave(hash, '{"coins":1}')).toEqual({ write: null, clear: true });
    for (const bad of ['#save=%E0%A4%A', '#save={', '#save=null', '#save=%7B%7D', '#save=']) expect(E.importSave(bad, null)).toEqual({ write: null, clear: true });
    expect(E.importSave('', null)).toEqual({ write: null, clear: false });
  });
  it('thuyền trước, hải đồ sau', () => {
    const s = E.newSave();
    s.coins = 5000;
    expect(E.buyChart(s, 'frost')).toBe(false);
    expect(E.buyBoat(s)).toBe(true);
    expect(E.buyBoat(s)).toBe(false);
    expect(E.buyChart(s, 'frost')).toBe(true);
    expect(E.buyChart(s, 'frost')).toBe(false);
    expect(s.coins).toBe(5000 - E.BOAT_PRICE - E.CHART_PRICE.frost);
  });
});

describe('quăng', () => {
  it('tầm, hướng, cung bay', () => {
    const o = { x: 0, z: -28 };
    expect(castTarget(o, 0, 0, RODS.bamboo)).toMatchObject({ z: -31, dist: 3 });
    expect(castTarget(o, 0, 1, RODS.captain).z).toBeCloseTo(-56);
    expect(castTarget(o, Math.PI / 2, 1, RODS.bamboo).x).toBeCloseTo(-15);
    const from = { x: 0, y: 2, z: -28 }, to = { x: 4, z: -40 };
    expect(flight(from, to, 0)).toEqual(from);
    expect(flight(from, to, 1)).toEqual({ x: 4, y: 0, z: -40 });
    expect(flight(from, to, 0.5).y).toBeGreaterThan(2);
    expect(flightTime(3)).toBeCloseTo(0.6);
    expect(flightTime(28)).toBeCloseTo(1.3);
    expect([validWater(0, -35), validWater(0, 0), validWater(0, -20), validWater(0, -60)]).toEqual([true, false, false, false]);
  });
});
