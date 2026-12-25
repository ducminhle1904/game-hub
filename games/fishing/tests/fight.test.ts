import { describe, expect, it } from 'vitest';
import type { FightStyle, RodId, SpeciesId } from '../src/contracts.ts';
import { RODS, SPECIES } from '../src/sim/data.ts';
import { createFight } from '../src/sim/fight.ts';
import { validWater } from '../src/sim/cast.ts';
import { makeBot, mulberry32, stats, type BotKind } from './bots.ts';

const IDS: SpeciesId[] = ['clownfish', 'butterfly', 'tang', 'snapper', 'puffer', 'swordfish'];
const ALL = (Object.keys(SPECIES) as SpeciesId[]).filter((s) => !SPECIES[s].legend);
const COLS: [RodId, BotKind][] = [['bamboo', 'naive'], ['bamboo', 'casual'], ['carbon', 'casual'], ['captain', 'casual'], ['captain', 'skilled']];
const table = Object.fromEntries(IDS.map((s) => [s, Object.fromEntries(COLS.map(([r, k]) => [`${r}/${k}`, stats(s, r, k)]))]));
const win = (s: SpeciesId, c: string) => table[s][c].win;
const between = (v: number, lo: number, hi: number) => { expect(v).toBeGreaterThanOrEqual(lo); expect(v).toBeLessThanOrEqual(hi); };

describe('cân bằng (200 trận mỗi ô)', () => {
  it('in bảng', () => {
    console.log(['species    | ' + COLS.map(([r, k]) => `${r}/${k} (thắng, trung vị)`).join(' | '),
      ...IDS.map((s) => s.padEnd(10) + ' | ' + COLS.map(([r, k]) => { const x = table[s][`${r}/${k}`]; return `${Math.round(x.win * 100)}% ${x.median.toFixed(1)}s`; }).join(' | '))].join('\n'));
  });
  it('tỉ lệ thắng', () => {
    between(win('clownfish', 'bamboo/casual'), 0.95, 1);
    for (const s of ['butterfly', 'tang'] as const) between(win(s, 'bamboo/casual'), 0.75, 0.95);
    for (const s of ['snapper', 'puffer'] as const) between(win(s, 'bamboo/casual'), 0.45, 0.75);
    between(win('swordfish', 'bamboo/casual'), 0, 0.15);
    between(win('swordfish', 'captain/casual'), 0.4, 0.7);
    between(win('swordfish', 'captain/skilled'), 0.8, 1);
    for (const s of ['snapper', 'puffer', 'swordfish'] as const) between(win(s, 'bamboo/naive'), 0, 0.15);
  });
  it('thời lượng trung vị', () => {
    const med = (s: SpeciesId, c = 'bamboo/casual') => table[s][c].median;
    between(med('clownfish'), 6, 12);
    for (const s of ['butterfly', 'tang'] as const) between(med(s), 9, 18);
    for (const s of ['snapper', 'puffer'] as const) between(med(s), 14, 28);
    between(med('swordfish', 'captain/casual'), 25, 55);
  });
  it('dt 1/60 và 1/144 gần như nhau', () => {
    for (const [s, r] of [['tang', 'bamboo'], ['puffer', 'bamboo'], ['swordfish', 'captain']] as const) {
      const a = stats(s, r, 'casual'), b = stats(s, r, 'casual', 200, 1 / 144);
      expect(Math.abs(a.win - b.win)).toBeLessThan(0.12);
      expect(Math.abs(a.median - b.median) / a.median).toBeLessThan(0.15);
    }
  });
});

describe('luật đấu cá', () => {
  const make = (species: SpeciesId, z = -40, seed = 3) => {
    const fish = { id: 1, species, cm: SPECIES[species].cm[0], kg: 1, x: 0, z, y: -1, heading: 0, speed: 0, state: 'hooked' as const, by: 1 };
    return createFight(fish, { x: 0, z: -28 }, RODS.bamboo, mulberry32(seed));
  };
  it('mọi hành động đều báo trước 0.45–0.8 s, gồm đủ kiểu', () => {
    const want: Record<FightStyle, string> = { dash: 'pull', zigzag: 'pull', sprint: 'pull', dive: 'dive', puff: 'puff', runner: 'jump', anchor: 'anchor', thrash: 'thrash', leaper: 'jump' };
    for (const s of ALL) {
      const seen = new Set<string>();
      for (let seed = 1; seed < 12; seed++) {
        const f = make(s, -40, seed), bot = makeBot('skilled', mulberry32(seed));
        let warned = 0;
        for (let i = 0; i < 3000 && !f.result; i++) {
          if (f.warn) warned += 1 / 60;
          else if (f.action === 'tired') warned = 0;
          for (const e of f.step(1 / 60, bot(f, 1 / 60))) {
            if (e !== 'pull' && e !== 'dive' && e !== 'puff' && e !== 'jump' && e !== 'anchor' && e !== 'thrash') continue;
            between(warned, 0.45, 0.82);
            warned = 0;
            seen.add(e);
          }
        }
      }
      expect(seen).toContain(want[SPECIES[s].style]);
    }
  });
  it('anchor: ghì guồng thì không nhích, nhấp từng nhịp thì nhổ được', () => {
    const run = (reel: (t: number) => boolean) => {
      const f = make('crab');
      while (f.action !== 'anchor' && !f.result) f.step(1 / 60, { reel: false, steer: 0, lower: false });
      const d = f.dist;
      let gained = 0;
      for (let t = 0; f.action === 'anchor' && !f.result; t += 1 / 60) {
        const before = f.dist;
        f.step(1 / 60, { reel: reel(t), steer: 0, lower: false });
        gained = d - before;
      }
      return { gained, tension: f.tension, wear: f.wear };
    };
    const hold = run(() => true), pump = run((t) => t % 0.75 < 0.4);
    expect(pump.gained).toBeGreaterThan(hold.gained + 1);
    expect(hold.wear).toBeGreaterThan(pump.wear);
  });
  it('leaper nhảy liền chùm', () => {
    let chain = 0;
    for (let seed = 1; seed < 20; seed++) {
      const f = make('mackerel', -40, seed), bot = makeBot('skilled', mulberry32(seed));
      let last = -99;
      for (let t = 0; t < 40 && !f.result; t += 1 / 60) {
        if (!f.step(1 / 60, bot(f, 1 / 60)).includes('jump')) continue;
        if (t - last < 2) chain++;
        last = t;
      }
    }
    expect(chain).toBeGreaterThan(5);
  });
  it('ngồi thuyền ngoài khơi, quăng mọi hướng đều lên được cá', () => {
    for (const [x, z] of [[0, -47], [47, 0], [0, 47], [-52, 0]]) {
      for (let a = 0; a < 6.2; a += 0.8) {
        const fx = x + Math.cos(a) * 12, fz = z + Math.sin(a) * 12;
        if (!validWater(fx, fz)) continue;
        const f = createFight({ id: 1, species: 'fishA', cm: 8, kg: 0.1, x: fx, z: fz, y: -1, heading: 0, speed: 0, state: 'hooked', by: 1 }, { x, z }, RODS.bamboo, mulberry32(4));
        const bot = makeBot('skilled', mulberry32(5));
        for (let i = 0; i < 3600 && !f.result; i++) {
          f.step(1 / 60, bot(f, 1 / 60));
          expect(Number.isFinite(f.fish.x + f.fish.z)).toBe(true);
          expect(Math.hypot(f.fish.x - x, f.fish.z - z)).toBeLessThan(21);
        }
        expect(f.result).toBe('landed');
      }
    }
  });
  it('buông hẳn thì sổng, cá luôn ở dưới nước và trong giới hạn', () => {
    const f = make('clownfish');
    for (let i = 0; i < 3000 && !f.result; i++) f.step(1 / 60, { reel: false, steer: 0, lower: false });
    expect(f.result).toBe('escaped');
    for (const z of [-40, -31]) {
      const g = make('swordfish', z), start = g.dist;
      for (let i = 0; i < 4000 && !g.result; i++) {
        g.step(1 / 20, { reel: i % 40 < 20, steer: 1, lower: true });
        expect(g.dist).toBeLessThanOrEqual(start + 8);
        expect(Math.abs(g.angle)).toBeLessThanOrEqual(0.9);
        expect(validWater(g.fish.x, g.fish.z)).toBe(true);
      }
    }
  });
});
