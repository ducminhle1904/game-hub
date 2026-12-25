import { describe, expect, it } from 'vitest';
import type { BaitId, Lure, School, SchoolEvent } from '../src/contracts.ts';
import { createClock } from '../src/sim/clock.ts';
import { SPECIES } from '../src/sim/data.ts';
import { createSchool } from '../src/sim/school.ts';
import { depthAt, onDeck } from '../src/sim/island.ts';
import { mulberry32 } from './bots.ts';

const DT = 1 / 30;
const ENV = createClock(() => 0.5, { hour: 12, weather: 'clear' }).env;
const HOME = { x: 0, z: -27 };
const at = (lure: Lure | null, p: { x: number; z: number } = HOME) => [{ id: 1, x: p.x, z: p.z, lure, luck: 0 }];
const born = (seed: number) => { const s = createSchool(mulberry32(seed)); s.update(0, at(null), ENV, null, false); return s; };
/** Chạy tới khi có sự kiện `type`; trả thời gian, hoặc Infinity. */
function until(s: School, lure: Lure, type: SchoolEvent['type'], max = 30, dt = DT): [number, SchoolEvent | null] {
  for (let t = 0; t < max; t += dt) {
    const e = s.update(dt, at(lure), ENV, null, false).find((x) => x.type === type);
    if (e) return [t, e];
  }
  return [Infinity, null];
}
const lure = (x: number, z: number, bait: BaitId = 'worm'): Lure => ({ x, z, bait });

describe('đàn cá', () => {
  it('10 phút: cá không lên bờ, không chui gầm cầu', () => {
    const s = createSchool(mulberry32(1));
    for (let i = 0; i < 600 * 30; i++) {
      s.update(DT, at(null), ENV, null, false);
      for (const f of s.agents) {
        if (!(depthAt(f.x, f.z) > 0.3 && !onDeck(f.x, f.z) && f.y < 0 && f.y >= -depthAt(f.x, f.z))) throw new Error(`${f.species} ${f.x},${f.z},${f.y} t=${i * DT}`);
      }
    }
    expect(s.agents.length).toBeGreaterThan(8);
    expect(s.agents.length).toBeLessThanOrEqual(26);
  });
  it('đổi giờ, đổi chỗ: cá đi và đến đều ngoài tầm mắt', () => {
    const s = createSchool(mulberry32(8)), env = { ...ENV }, focus = { ...HOME };
    s.update(DT, at(null, focus), env, null, false);
    let seen = new Map(s.agents.map((f) => [f.id, f]));
    for (let i = 0; i < 200 * 30; i++) {
      if (i === 30 * 20) env.hour = 23;
      if (i === 30 * 100) { env.hour = 12; focus.x = 40; focus.z = 0; }
      s.update(DT, at(null, focus), env, null, false);
      const now = new Map(s.agents.map((f) => [f.id, f]));
      for (const [id, f] of now) if (!seen.has(id)) expect(Math.hypot(f.x - focus.x, f.z - focus.z)).toBeGreaterThan(14);
      // Biến mất chỉ khi đã xa hoặc đã lặn sâu
      for (const [id, f] of seen) if (!now.has(id)) expect(f.y < -2.4 || Math.hypot(f.x - focus.x, f.z - focus.z) > 14 || depthAt(f.x, f.z) < 3).toBe(true);
      seen = now;
      if (i === 30 * 80) expect(s.agents.some((f) => SPECIES[f.species].when === 'day')).toBe(false);
    }
    for (const f of s.agents) expect(Math.hypot(f.x - focus.x, f.z - focus.z)).toBeLessThan(47);
  });
  it('tất định theo rng', () => {
    const run = () => { const s = born(9); for (let i = 0; i < 900; i++) s.update(DT, at(lure(-9, -20)), ENV, null, false); return JSON.stringify(s.agents); };
    expect(run()).toBe(run());
  });
  it('giật đúng lúc bắt được; sớm quá doạ cá; chậm thì mất', () => {
    const s = born(2), l = lure(-9, -20);
    expect(until(s, l, 'bite')[0]).toBeLessThan(17);
    const f = s.strike(1)!;
    expect(f.state).toBe('hooked');
    const { x, z } = f;
    s.update(1, at(l), ENV, null, false);
    expect([f.x, f.z]).toEqual([x, z]);

    const early = born(3);
    const [, e] = until(early, l, 'interest');
    expect(early.strike(1)).toBeNull();
    expect(e!.fish.state).toBe('flee');
    expect(early.update(DT, at(l), ENV, null, false).map((x) => x.type)).toContain('spook');

    const late = born(4);
    until(late, l, 'bite');
    expect(until(late, l, 'missed', 3)[0]).toBeGreaterThan(0.5);
  });
  it('giật dồn dập và quăng trúng đầu làm cá sợ', () => {
    const l = lure(-9, -20), s = born(5);
    const [, e] = until(s, l, 'interest');
    const out = [0, 1, 2, 3].flatMap(() => [...s.twitch(1)]);
    expect(out.map((x) => x.type)).toEqual(['spook']);
    expect(e!.fish.state).toBe('flee');
    const t = born(6), a = t.agents[0];
    t.splash(a.x, a.z);
    expect(t.update(DT, at(null), ENV, null, false).some((x) => x.type === 'spook' && x.fish === a)).toBe(true);
  });
  it('release: loài đó sinh lại sau ít giây', () => {
    const s = born(7), n = s.agents.length;
    s.release(s.agents[0].id, false);
    expect(s.agents.length).toBe(n - 1);
    s.release(s.agents[0].id, true);
    for (let i = 0; i < 600; i++) s.update(DT, at(null), ENV, null, false);
    expect(s.agents.length).toBe(n);
  });
});
