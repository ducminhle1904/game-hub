// Lối sống từng loài: nơi ở, đàn, đáy, nhịp ngày đêm, phản ứng với người.
import { describe, expect, it } from 'vitest';
import type { Angler, FishAgent, School, SpeciesId } from '../src/contracts.ts';
import { createClock } from '../src/sim/clock.ts';
import { SPECIES } from '../src/sim/data.ts';
import { habitat } from '../src/sim/habitat.ts';
import { HABITS, rhythm } from '../src/sim/habits.ts';
import { depthAt, setIsle, type IsleId } from '../src/sim/island.ts';
import { createSchool } from '../src/sim/school.ts';
import { mulberry32 } from './bots.ts';

const DT = 1 / 20;
const DOCK: Angler = { id: 1, x: 0, z: -27, lure: null, luck: 0 };
const env = (hour: number) => createClock(() => 0.5, { hour, weather: 'clear' }).env;
/** Chạy `warm` giây cho ổn định rồi gọi `see` mỗi giây trong `sec` giây, trên nhiều hạt giống. */
function watch(isle: IsleId, hour: number, see: (s: School) => void, sec = 60, warm = 40): void {
  setIsle(isle);
  const e = env(hour);
  for (let seed = 1; seed <= 8; seed++) {
    const s = createSchool(mulberry32(seed));
    for (let i = 0; i < warm / DT; i++) s.update(DT, [DOCK], e, null, false);
    for (let i = 0; i < sec / DT; i++) { s.update(DT, [DOCK], e, null, false); if (i % 20 === 0) see(s); }
  }
  setIsle('bay');
}
const of = (s: School, ...ids: SpeciesId[]) => s.agents.filter((f) => ids.includes(f.species) && f.state === 'wander');
const share = (list: boolean[]) => list.filter(Boolean).length / list.length;
const above = (f: FishAgent) => f.y + depthAt(f.x, f.z);

describe('lối sống', () => {
  it('cá hề quẩn cách hải quỳ dưới 1 m', () => {
    const got: boolean[] = [];
    watch('bay', 12, (s) => { for (const f of of(s, 'clownfish')) got.push(habitat().some((h) => h.kind === 'anemone' && Math.hypot(f.x - h.x, f.z - h.z) < 1)); });
    expect(share(got)).toBeGreaterThan(0.9);
  });
  it('cá mú, cá mao tiên phục cạnh đá, gần như đứng yên', () => {
    const near: boolean[] = [], still: boolean[] = [];
    watch('ember', 18, (s) => { for (const f of of(s, 'lionfish')) { near.push(habitat().some((h) => h.kind === 'rock' && Math.hypot(f.x - h.x, f.z - h.z) < h.r + 1.5)); still.push(f.speed < 0.15); } });
    expect(share(near)).toBeGreaterThan(0.7);
    expect(share(still)).toBeGreaterThan(0.5);
  });
  it('đàn khơi bơi cùng hướng và sát nhau', () => {
    let align = 0, n = 0, gap = 0;
    watch('bay', 12, (s) => {
      const g = of(s, 'mackerel');
      for (let i = 1; i < g.length; i++) { align += Math.cos(g[i].heading - g[0].heading); gap += Math.hypot(g[i].x - g[0].x, g[i].z - g[0].z); n++; }
    });
    expect(align / n).toBeGreaterThan(0.75);
    expect(gap / n).toBeLessThan(5);
  });
  it('cá bơn và cua sát đáy', () => {
    const got: boolean[] = [];
    watch('bay', 12, (s) => { for (const f of of(s, 'flatfish', 'crab')) got.push(above(f) < 0.3 || f.y < -0.01 && depthAt(f.x, f.z) < 0.8); });
    // bình thường 0,94 đến 0,97 tuỳ hạt giống: cá bơn nhấc khỏi cát khi phóng. Chip khác làm tròn khác nên cần chừa dư
    expect(share(got)).toBeGreaterThan(0.92);
  });
  it('chạng vạng: cá ngày tụ cao, rồi xuống đáy, yên ắng, cá đêm mới lên', () => {
    const r = { gather: 0, asleep: 0, risen: 0, hunt: 0 };
    expect(rhythm(19.15, r).gather).toBeGreaterThan(0.9);
    expect(rhythm(19.7, r)).toMatchObject({ asleep: 1, risen: 0 });
    expect(r.hunt).toBeGreaterThan(0.9);
    expect(rhythm(21.4, r).risen).toBe(1);
    expect(rhythm(5.15, r).risen).toBeLessThan(0.5); // sáng: cá đêm đã xuống
    expect(rhythm(12, r)).toMatchObject({ gather: 0, asleep: 0, risen: 0, hunt: 0 });
    // độ cao trung bình so với đáy của cá ngày và độ sâu của mực theo giờ
    const mean = (hour: number, ids: SpeciesId[], v: (f: FishAgent) => number) => {
      let sum = 0, n = 0;
      watch('bay', hour, (s) => { for (const f of of(s, ...ids)) { sum += v(f); n++; } }, 20, 15);
      return sum / n;
    };
    const day = (h: number) => mean(h, ['tang', 'butterfly', 'fishA', 'snapper'], above), depth = (f: FishAgent) => -f.y;
    const noon = day(12), dusk = day(19), dark = day(19.9);
    expect(dusk).toBeGreaterThan(noon + 0.3);
    expect(dark).toBeLessThan(noon - 0.2);
    expect(mean(23, ['squid'], depth)).toBeLessThan(mean(20, ['squid'], depth) - 1);
  });
  it('cá nhỏ dạt khỏi người đi lại ở vùng nông, đứng yên thì thôi', () => {
    setIsle('bay');
    const e = env(12), run = (walk: boolean) => {
      let sum = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const s = createSchool(mulberry32(seed));
        for (let i = 0; i < 400; i++) s.update(DT, [DOCK], e, null, false);
        const f = s.agents.find((a) => a.state === 'wander' && depthAt(a.x, a.z) < 2.8 && SPECIES[a.species].rarity < 5 && HABITS[a.species]?.way !== 'hug');
        if (!f) continue;
        const p = { ...DOCK, x: f.x + 2.5, z: f.z };
        for (let i = 0; i < 40; i++) { if (walk) p.x = f.x + 2.5 + Math.sin(i * 0.5) * 0.4; s.update(DT, [p], e, null, false); }
        sum += Math.hypot(f.x - p.x, f.z - p.z);
      }
      return sum;
    };
    expect(run(true)).toBeGreaterThan(run(false) * 1.15);
  });
});
