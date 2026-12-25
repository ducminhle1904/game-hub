import { afterAll, describe, expect, it } from 'vitest';
import type { BaitId, Env, LegendId, Lure, School, Weather } from '../src/contracts.ts';
import { validWater } from '../src/sim/cast.ts';
import { createClock } from '../src/sim/clock.ts';
import { BAITS, SPECIES } from '../src/sim/data.ts';
import { loadSave, newSave } from '../src/sim/economy.ts';
import { createFight } from '../src/sim/fight.ts';
import { depthAt, ISLE_IDS, ISLES, OBSTACLES, onDeck, setIsle } from '../src/sim/island.ts';
import { activeLegend, allLegends, LEGEND_IDS } from '../src/sim/legends.ts';
import { claimQuest, onCatchQuests, refillQuests } from '../src/sim/quests.ts';
import { createSchool } from '../src/sim/school.ts';
import { makeBot, mulberry32, stats } from './bots.ts';

const DT = 1 / 20;
afterAll(() => setIsle('bay'));
const env = (hour: number, weather: Weather): Env => createClock(() => 0.5, { hour, weather }).env;
/** Giờ và trời hợp với từng con. */
const GOOD: Record<LegendId, Env> = { kingSword: env(12, 'clear'), ghostShark: env(23, 'fog'), fireAngler: env(18, 'rain'), starManta: env(23, 'clear') };
const full = () => {
  const s = newSave();
  for (const sp of Object.values(SPECIES)) if (!sp.legend) s.log[sp.id] = { n: 1, bestCm: sp.cm[0] };
  return s;
};
/** Đảo của huyền thoại, thuyền đậu cách xoáy 10 m, đợi xoáy hiện đủ. */
function arrive(id: LegendId, seed = 1) {
  const sp = SPECIES[id], { spot } = sp.legend!;
  setIsle(sp.isles[0]);
  const focus = { x: spot.x, z: spot.z + 10 }, s = createSchool(mulberry32(seed));
  for (let i = 0; i < 100; i++) s.update(DT, [{ id: 1, ...focus, lure: null, luck: 0 }], GOOD[id], id, false);
  return { s, focus, spot, boss: s.agents.find((f) => f.species === id)! };
}
function wait(s: School, id: LegendId, focus: { x: number; z: number }, lure: Lure, max = 20) {
  for (let t = 0; t < max; t += DT) for (const e of s.update(DT, [{ id: 1, ...focus, lure: lure, luck: 0 }], GOOD[id], id, false)) {
    if (e.type === 'bite' || (e.type === 'spook' && e.fish.species === id)) return { t, type: e.type, fish: e.fish };
  }
  return null;
}

describe('dữ liệu huyền thoại', () => {
  it('mỗi đảo một con, 3 hiệp khác kiểu, to hơn hẳn', () => {
    expect(LEGEND_IDS.map((id) => SPECIES[id].isles.join())).toEqual(ISLE_IDS);
    for (const id of LEGEND_IDS) {
      const sp = SPECIES[id], l = sp.legend!;
      expect([sp.rarity, sp.count, l.phases.length, new Set(l.phases).size]).toEqual([5, 0, 3, 3]);
      expect(sp.cm[0]).toBeGreaterThan(SPECIES[l.model].cm[1]);
      expect(sp.taste[l.bait]).toBe(1);
      expect(Object.values(sp.taste).filter(Boolean).length).toBe(1);
      expect(l.need).toBeGreaterThanOrEqual(5);
      expect(l.need).toBeLessThanOrEqual(6);
    }
  });
  it('lời đồn khớp giờ, trời, mồi và hướng', () => {
    const when = { day: /ban ngày/i, night: /đêm/i, twilight: /chạng vạng/i, any: /./ }, sky = { clear: /trời quang/i, fog: /sương/i, rain: /mưa/i, any: /./ };
    const bait: Record<BaitId, RegExp> = { worm: /giun/i, shrimp: /tôm/i, lure: /mồi giả/i, spinner: /xoay.*thìa/i, glow: /dạ quang/i };
    for (const id of LEGEND_IDS) {
      const sp = SPECIES[id], { clue, spot, bait: b } = sp.legend!;
      expect(clue).toMatch(when[sp.when]);
      expect(clue).toMatch(sky[sp.sky]);
      expect(clue, BAITS[b].name).toMatch(bait[b]);
      expect(clue).toContain(`${spot.z < 0 ? (spot.x < 0 ? 'tây bắc' : 'đông bắc') : 'nam'}`);
    }
  });
  it('xoáy nước sâu ≥8 m và thuyền đi từ bến tới được', () => {
    for (const id of LEGEND_IDS) {
      const sp = SPECIES[id], { spot } = sp.legend!;
      setIsle(sp.isles[0]);
      expect(depthAt(spot.x, spot.z), id).toBeGreaterThanOrEqual(8);
      expect(validWater(spot.x, spot.z)).toBe(true);
      // Băng trôi (world/isles/frost.ts) gần đông bắc
      const floes = id === 'ghostShark' ? [[-0.55, 46, 2.6], [-0.3, 43, 1.3]].map(([a, r, k]) => ({ x: Math.cos(a) * r, z: Math.sin(a) * r, r: k * 0.9 })) : [];
      const all = [...OBSTACLES, ...floes];
      for (const o of all) expect(Math.hypot(o.x - spot.x, o.z - spot.z)).toBeGreaterThan(o.r + 4);
      const start = ISLES[sp.isles[0]].poi.boat, seen = new Set<string>(), queue = [[Math.round(start.x), Math.round(start.z)]];
      let found = false;
      while (queue.length && !found) {
        const [x, z] = queue.pop()!;
        for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
          if (seen.has(`${nx},${nz}`) || Math.hypot(nx, nz) > 55 || depthAt(nx, nz) < 0.6 || onDeck(nx, nz) || all.some((o) => Math.hypot(o.x - nx, o.z - nz) < o.r + 0.9)) continue;
          seen.add(`${nx},${nz}`);
          queue.push([nx, nz]);
          found ||= Math.hypot(nx - spot.x, nz - spot.z) < 3;
        }
      }
      expect(found, id).toBe(true);
    }
  });
});

describe('điều kiện', () => {
  it('đủ need, đúng giờ, đúng trời, đúng đảo', () => {
    const s = full();
    for (const id of LEGEND_IDS) {
      const isle = SPECIES[id].isles[0];
      expect(activeLegend(s, GOOD[id], isle)).toBe(id);
      expect(activeLegend(newSave(), GOOD[id], isle)).toBeNull();
      expect(activeLegend(s, env(9, 'storm'), isle)).toBeNull();
      for (const other of ISLE_IDS) if (other !== isle) expect(activeLegend(s, GOOD[id], other)).not.toBe(id);
    }
  });
  it('allLegends và không tính vào việc thuyền trưởng', () => {
    const s = full(), rng = mulberry32(2);
    s.rods.push('abyss');
    for (let i = 0; i < 100; i++) {
      s.quests.length = 0;
      refillQuests(s, rng);
      claimQuest(s, 0, rng);
      for (const q of s.quests) expect(q.species && SPECIES[q.species].legend).toBeFalsy();
    }
    s.quests[0] = { kind: 'size', species: null, isle: null, min: 1, goal: 1, have: 0, reward: 9 };
    expect(onCatchQuests(s, { species: 'kingSword', cm: 350, kg: 500, value: 900 }, GOOD.kingSword, 'bay')).not.toContain(0);
    expect(allLegends(s)).toBe(false);
    for (const id of LEGEND_IDS) s.log[id] = { n: 1, bestCm: 300 };
    expect(allLegends(s)).toBe(true);
    expect(allLegends(loadSave(JSON.stringify(s)))).toBe(true);
  });
});

describe('xoáy nước và cá', () => {
  it('omen hiện dần trong ~4 s, hết điều kiện thì tan và cá đi', () => {
    setIsle('bay');
    const s = createSchool(mulberry32(3)), focus = { x: -20, z: -24 }, e = GOOD.kingSword;
    s.update(2, [{ id: 1, ...focus, lure: null, luck: 0 }], e, 'kingSword', false);
    expect(s.omen!.k).toBeCloseTo(0.5);
    const o = s.omen;
    s.update(2.1, [{ id: 1, ...focus, lure: null, luck: 0 }], e, 'kingSword', false);
    expect(s.omen).toBe(o);
    expect(s.omen!.k).toBe(1);
    for (let i = 0; i < 400; i++) s.update(DT, [{ id: 1, ...focus, lure: null, luck: 0 }], e, null, false);
    expect(s.omen).toBeNull();
    expect(s.agents.some((f) => f.species === 'kingSword')).toBe(false);
  });
  it('đúng mồi trong 5 m: chắc chắn cắn sau 6–14 s; đang cắn/dính thì không biến mất', () => {
    for (const id of LEGEND_IDS) for (let seed = 1; seed <= 8; seed++) {
      const { s, focus, spot } = arrive(id, seed), a = seed * 0.8;
      const lure = { x: spot.x + Math.cos(a) * 4.5, z: spot.z + Math.sin(a) * 4.5, bait: SPECIES[id].legend!.bait };
      s.splash(lure.x, lure.z);
      const r = wait(s, id, focus, lure)!;
      expect([r.type, r.fish.species], `${id} ${seed}`).toEqual(['bite', id]);
      expect(r.t).toBeGreaterThanOrEqual(6);
      expect(r.t).toBeLessThanOrEqual(14);
      s.update(DT, [{ id: 1, ...focus, lure: lure, luck: 0 }], env(9, 'storm'), null, false);
      expect(s.strike(1)!.species).toBe(id);
      for (let i = 0; i < 200; i++) s.update(DT, [{ id: 1, ...focus, lure: null, luck: 0 }], env(9, 'storm'), null, false);
      expect(s.agents.some((f) => f.species === id && f.state === 'hooked')).toBe(true);
      expect(s.omen).not.toBeNull();
    }
  });
  it('sai mồi: lại gần rồi bỏ đi', () => {
    for (const id of LEGEND_IDS) {
      const { s, focus, spot } = arrive(id);
      const r = wait(s, id, focus, { x: spot.x + 3, z: spot.z, bait: SPECIES[id].legend!.bait === 'worm' ? 'glow' : 'worm' })!;
      expect([r.type, r.fish.species]).toEqual(['spook', id]);
    }
  });
  it('sổng 60 s hiện lại, bắt được nghỉ 6 phút', () => {
    for (const [escaped, sec] of [[true, 60], [false, 360]] as const) {
      const { s, focus, boss } = arrive('kingSword');
      const run = (t: number) => { for (let i = 0; i < t / 0.05; i++) s.update(DT, [{ id: 1, ...focus, lure: null, luck: 0 }], GOOD.kingSword, 'kingSword', false); };
      s.release(boss.id, escaped);
      run(sec - 5);
      expect(s.agents.some((f) => f.species === 'kingSword')).toBe(false);
      expect(s.omen).toBeNull();
      run(10);
      expect(s.agents.some((f) => f.species === 'kingSword')).toBe(true);
    }
  });
  it('gentle: chỉ cá bậc 1, cắn 4–7 s, chờ giật ~2 s', () => {
    setIsle('bay');
    const times: number[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const s = createSchool(mulberry32(seed)), focus = { x: 0, z: -27 }, e = env(17, 'clear'), lure = { x: seed % 2 ? -9 : 9, z: -21, bait: 'worm' as const };
      s.update(DT, [{ id: 1, ...focus, lure: null, luck: 0 }], e, null, true);
      s.splash(lure.x, lure.z);
      let t = 0, bit = null;
      for (; !bit && t < 12; t += DT) bit = s.update(DT, [{ id: 1, ...focus, lure: lure, luck: 0 }], e, null, true).find((v) => v.type === 'bite');
      expect(SPECIES[bit!.fish.species].rarity).toBe(1);
      times.push(t);
      let open = 0;
      for (; open < 3 && !s.update(DT, [{ id: 1, ...focus, lure: lure, luck: 0 }], e, null, true).some((v) => v.type === 'missed'); open += DT);
      expect(open).toBeGreaterThan(1.8);
    }
    expect(Math.min(...times)).toBeGreaterThanOrEqual(4);
    expect(Math.max(...times)).toBeLessThanOrEqual(7.1);
  });
});

describe('trận 3 hiệp', () => {
  it('giỏi+abyss ≥75%, thường+abyss 25–50%, cần tre ~0%, 45–100 s', () => {
    for (const id of LEGEND_IDS) {
      const k = stats(id, 'abyss', 'skilled', 100), c = stats(id, 'abyss', 'casual', 150), w = stats(id, 'bamboo', 'casual', 40), v = stats(id, 'bamboo', 'skilled', 40);
      console.log(`${id}: giỏi ${k.win * 100}% ${k.median.toFixed(0)}s, thường ${Math.round(c.win * 100)}% ${c.median.toFixed(0)}s, tre ${w.win * 100}/${v.win * 100}%`);
      expect(k.win, id).toBeGreaterThanOrEqual(0.75);
      expect(c.win, id).toBeGreaterThanOrEqual(0.25);
      expect(c.win, id).toBeLessThanOrEqual(0.5);
      expect(w.win, id).toBeLessThanOrEqual(0.03);
      expect(v.win, id).toBeLessThanOrEqual(0.05);
      for (const x of [k, c]) { expect(x.median, id).toBeGreaterThanOrEqual(45); expect(x.median, id).toBeLessThanOrEqual(100); }
    }
  });
  const hooked = (species: LegendId | 'tang') => ({ id: 1, species, cm: SPECIES[species].cm[0], kg: 1, x: 0, z: -48, y: -1, heading: 0, speed: 0, state: 'hooked' as const, by: 1 });
  it('sang hiệp phát phase, nghỉ, không landed trước hiệp cuối', () => {
    const f = createFight(hooked('ghostShark'), { x: 0, z: -40 }, { id: 'abyss', name: '', note: '', price: 0, cast: 34, strength: 30, reel: 9, model: '' }, mulberry32(4));
    const bot = makeBot('skilled', mulberry32(5)), seen: number[] = [];
    expect([f.phase, f.phases]).toEqual([0, 3]);
    for (let t = 0; t < 300 && !f.result; t += 1 / 60) {
      if (f.phase < 2) expect(f.dist).toBeGreaterThan(5);
      if (f.step(1 / 60, bot(f, 1 / 60)).includes('phase')) { seen.push(f.phase); expect([f.stamina > 0.99, f.action]).toEqual([true, 'rest']); }
    }
    expect([seen, f.result]).toEqual([[1, 2], 'landed']);
    expect(createFight(hooked('tang'), { x: 0, z: -40 }, { id: 'bamboo', name: '', note: '', price: 0, cast: 15, strength: 1, reel: 1.6, model: '' }).phases).toBe(1);
  });
  it('gentle: giữ lì guồng cũng không đứt', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const f = createFight({ ...hooked('tang'), cm: 31 }, { x: 0, z: -40 }, { id: 'bamboo', name: '', note: '', price: 0, cast: 15, strength: 1, reel: 1.6, model: '' }, mulberry32(seed), true);
      for (let t = 0; t < 120 && !f.result; t += 1 / 60) f.step(1 / 60, { reel: true, steer: 0, lower: false });
      expect(f.result).toBe('landed');
    }
  });
});
