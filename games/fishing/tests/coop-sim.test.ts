import { afterAll, describe, expect, it } from 'vitest';
import type { Angler, FightInput, FishAgent, School, SchoolEvent } from '../src/contracts.ts';
import { createClock, createFollower, DAY_SEC } from '../src/sim/clock.ts';
import { RODS, SPECIES } from '../src/sim/data.ts';
import { createFight } from '../src/sim/fight.ts';
import { createGiant, type GiantInput } from '../src/sim/giant.ts';
import { ISLE, OBSTACLES, setIsle, withIsle } from '../src/sim/island.ts';
import { createSchool } from '../src/sim/school.ts';
import type { GiantAction } from '../shared/coop.ts';
import { makeBot, mulberry32, type BotKind } from './bots.ts';

const DT = 1 / 20;
const ENV = createClock(() => 0.5, { hour: 12, weather: 'clear' }).env;
afterAll(() => setIsle('bay'));

const angler = (id: number, x: number, z: number, lx: number, lz: number): Angler => ({ id, x, z, lure: { x: lx, z: lz, bait: 'worm' }, luck: 0 });
const two = () => [angler(1, 0, -27, -9, -22), angler(2, 0, -27, 9, -21)];
function run(s: School, a: Angler[], sec: number, on?: (e: SchoolEvent) => boolean | void): number {
  for (let t = 0; t < sec; t += DT) for (const e of s.update(DT, a, ENV, null, false)) if (on?.(e)) return t;
  return Infinity;
}
/** Chạy tới khi mỗi người có một con cắn. */
function bites(s: School, a: Angler[]): Map<number, FishAgent> {
  const got = new Map<number, FishAgent>();
  run(s, a, 40, (e) => {
    if (e.type === 'bite' && !got.has(e.by)) { got.set(e.by, e.fish); s.strike(e.by); }
    return got.size === a.length;
  });
  return got;
}

describe('đàn cá nhiều người', () => {
  it('hai mồi hai cá khác nhau, mỗi con một chủ; đông người thì nhiều cá hơn', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = createSchool(mulberry32(seed)), a = two(), got = bites(s, a);
      expect(got.size, `seed ${seed}`).toBe(2);
      expect(got.get(1)!.id).not.toBe(got.get(2)!.id);
      expect([got.get(1)!.by, got.get(2)!.by]).toEqual([1, 2]);
      expect(s.agents.length).toBeLessThanOrEqual(32);
    }
  });
  it('người rời giữa chừng: cá mắc câu sổng, cá đang để ý được thả', () => {
    const s = createSchool(mulberry32(2)), a = two(), got = bites(s, a), mine = got.get(2)!;
    expect(mine.state).toBe('hooked');
    s.update(DT, [a[0]], ENV, null, false);
    expect(mine).toMatchObject({ state: 'flee', by: 0 });
    expect(got.get(1)!.state).toBe('hooked');
    const t = createSchool(mulberry32(3)), b = two();
    let seen: FishAgent | null = null;
    run(t, b, 30, (e) => { if (e.type === 'interest' && e.by === 2) { seen = e.fish; return true; } });
    t.update(DT, [b[0]], ENV, null, false);
    expect(seen).toMatchObject({ state: 'wander', by: 0 });
  });
  it('strike trễ trong khoảng bù vẫn trúng, chỉ cho đúng người', () => {
    const s = createSchool(mulberry32(4)), a = two();
    let who = 0;
    run(s, a, 40, (e) => { if (e.type === 'missed') { who = e.by; return true; } });
    expect(s.strike(3 - who, 0.25)?.by ?? 0).not.toBe(who);
    expect(s.strike(who, 0.25)).toMatchObject({ state: 'hooked', by: who });
  });
  it('vùng mồi chung: cá cắn nhanh hơn', () => {
    let plain = 0, chummed = 0;
    for (let seed = 1; seed <= 40; seed++) for (const chum of [false, true]) {
      const s = createSchool(mulberry32(seed)), a = [angler(1, 0, -27, -9, -22)];
      if (chum) s.setChum({ x: -9, z: -22, r: 6 });
      let nibbles = 0;
      const t = Math.min(30, run(s, a, 30, (e) => { if (e.type === 'nibble') nibbles++; return e.type === 'bite'; }));
      // Cắn nhanh mấy cũng phải rỉa trước ít nhất một lần
      if (t < 30) expect(nibbles).toBeGreaterThanOrEqual(1);
      if (chum) chummed += t; else plain += t;
    }
    console.log(`CHUM plain ${(plain / 40).toFixed(2)}s chum ${(chummed / 40).toFixed(2)}s`);
    expect(chummed).toBeLessThan(plain * 0.6);
  });
});

describe('withIsle', () => {
  it('hai phòng khác đảo không lẫn nhau, lỗi vẫn trả đảo cũ', () => {
    setIsle('bay');
    OBSTACLES.push({ x: 1, z: 2, r: 3 });
    const before = [...OBSTACLES], A = createSchool(mulberry32(1)), B = createSchool(mulberry32(2)), a = [angler(1, 0, -27, -9, -22)];
    for (let i = 0; i < 200; i++) {
      A.update(DT, a, ENV, null, false);
      withIsle('frost', () => B.update(DT, a, ENV, null, false));
    }
    expect(A.agents.every((f) => SPECIES[f.species].isles.includes('bay'))).toBe(true);
    expect(B.agents.length).toBeGreaterThan(5);
    expect(B.agents.every((f) => SPECIES[f.species].isles.includes('frost'))).toBe(true);
    expect(() => withIsle('ember', () => { throw new Error('x'); })).toThrow('x');
    expect(ISLE).toBe('bay');
    expect(OBSTACLES).toEqual(before);
    setIsle('bay');
  });
});

describe('kéo cùng và vợt', () => {
  const fish = (): FishAgent => ({ id: 1, species: 'snapper', cm: 45, kg: 2, x: 0, z: -40, y: -1, heading: 0, speed: 0, state: 'hooked', by: 1 });
  function play(kind: BotKind, seed: number, crew?: { n: number; reel: number }, rod = RODS.carbon) {
    const f = createFight(fish(), { x: 0, z: -28 }, rod, mulberry32(seed)), bot = makeBot(kind, mulberry32(seed + 7));
    let t = 0;
    while (!f.result && t < 240) {
      const i: FightInput = bot(f, DT);
      // Bạn biết điều: chỉ cuốn khi cá nghỉ; bạn bừa (naive) cuốn suốt
      f.step(DT, i, crew && { n: crew.n, reel: kind === 'naive' || f.action === 'rest' || f.action === 'tired' ? crew.reel : 0 });
      t += DT;
    }
    return { t, result: f.result };
  }
  it('có người kéo cùng thì nhanh hơn; cuốn bừa thì đứt dễ hơn', () => {
    let alone = 0, helped = 0, snap = 0, snapCrew = 0;
    for (let seed = 1; seed <= 100; seed++) {
      alone += play('skilled', seed).t; helped += play('skilled', seed, { n: 2, reel: 2 }).t;
      if (play('naive', seed, undefined, RODS.captain).result === 'snapped') snap++;
      if (play('naive', seed, { n: 2, reel: 2 }, RODS.captain).result === 'snapped') snapCrew++;
    }
    expect(helped).toBeLessThan(alone * 0.9);
    expect(snapCrew).toBeGreaterThanOrEqual(snap);
    const tension = (crew?: { n: number; reel: number }) => {
      const f = createFight(fish(), { x: 0, z: -28 }, RODS.carbon, mulberry32(1));
      const bot = makeBot('skilled', mulberry32(1));
      for (let i = 0; i < 2000 && !f.result && (f.action === 'rest' || f.action === 'tired'); i++) f.step(DT, bot(f, DT));
      for (let i = 0; i < 8; i++) f.step(DT, { reel: true, steer: 0, lower: false }, crew);
      return f.tension;
    };
    expect(tension({ n: 2, reel: 2 })).toBeGreaterThan(tension());
  });
  it('vợt: hụt thì cá hồi sức, đúng lúc thì bắt luôn', () => {
    const f = createFight(fish(), { x: 0, z: -28 }, RODS.carbon, mulberry32(5)), bot = makeBot('skilled', mulberry32(5));
    expect(f.scoop()).toBe(false);
    expect(f.result).toBeNull();
    let ok = false;
    for (let i = 0; i < 4000 && !f.result && !ok; i++) {
      f.step(DT, bot(f, DT));
      if (!f.result && f.dist <= 6.5 && f.stamina < 0.5 && (f.action === 'rest' || f.action === 'tired')) ok = f.scoop();
    }
    expect(ok).toBe(true);
    expect(f.result).toBe('landed');
  });
});

describe('mực khổng lồ', () => {
  function play(kind: 'skilled' | 'naive', n: number, seed: number, lines = n) {
    const g = createGiant({ x: 0, z: -38 }, mulberry32(seed), n), rng = mulberry32(seed + 99);
    const inputs = new Map<number, GiantInput>(), seen: { action: GiantAction; target: number; t: number }[] = [];
    let t = 0, snaps = 0, warned = 0, view = { action: 'roll' as GiantAction, target: 0 };
    for (let id = 1; id <= lines; id++) g.join(id);
    for (; t < 160; t += DT) {
      const s = g.state;
      // Bot giỏi: nhìn trễ 0.3 s, thỉnh thoảng lỡ nhịp
      seen.push({ action: s.warn && s.warn.k > 0.7 ? s.warn.action : s.action, target: s.target, t });
      while (seen.length && seen[0].t <= t - 0.3) view = seen.shift()!;
      for (const l of s.lines) {
        const hold = view.action === 'dive' || (view.action === 'lunge' && view.target === l.id) || l.tension > 0.85;
        inputs.set(l.id, { reel: kind === 'naive' || (!hold && rng() > 0.03), lower: false });
      }
      if (s.action !== 'roll' && s.action !== 'tired') expect(warned).toBeGreaterThan(0.9);
      warned = s.warn ? warned + DT : s.action === 'roll' || s.action === 'tired' ? 0 : warned;
      for (const e of g.step(DT, inputs)) {
        if (e.k === 'snap') { snaps++; g.join(e.id); }
        if (e.k === 'win' || e.k === 'gone') return { k: e.k, t, snaps, phase: s.phase };
      }
    }
    return { k: 'stuck', t, snaps, phase: g.state.phase };
  }
  it('bot khá, 2–4 người: thắng trong 45–90 s; cuốn bừa đứt dây liên tục', () => {
    for (const n of [2, 3, 4]) {
      const times: number[] = [];
      let dropped = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const good = play('skilled', n, seed), bad = play('naive', n, seed);
        expect(good, `${n} người, seed ${seed}`).toMatchObject({ k: 'win', phase: 2 });
        times.push(good.t);
        expect(bad.snaps).toBeGreaterThanOrEqual(2);
        expect(bad.snaps).toBeGreaterThan(good.snaps * 3);
        dropped += bad.snaps;
      }
      // Trung bình mỗi người đứt ít nhất 3 lần một trận
      expect(dropped / 20 / n).toBeGreaterThanOrEqual(3);
      times.sort((a, b) => a - b);
      console.log(`mực ${n} người: ${times[0].toFixed(0)}–${times.at(-1)!.toFixed(0)}s`);
      expect(times[0]).toBeGreaterThanOrEqual(45);
      expect(times.at(-1)!).toBeLessThanOrEqual(90);
    }
  });
  it('một dây vẫn đánh được nhưng rất lâu; không còn dây 12 s hoặc quá 150 s thì bỏ đi', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const solo = play('skilled', 2, seed, 1);
      expect(solo.k).toBe('win');
      expect(solo.t).toBeGreaterThan(90);
    }
    const g = createGiant({ x: 0, z: -38 }, mulberry32(1), 2), none = new Map<number, GiantInput>();
    g.join(1);
    g.step(DT, none);
    g.leave(1);
    let t = 0;
    while (!g.step(DT, none).some((e) => e.k === 'gone')) t += DT;
    expect(t).toBeGreaterThan(11);
    expect(t).toBeLessThan(13);
    const h = createGiant({ x: 0, z: -38 }, mulberry32(1), 2);
    for (t = DT; !h.step(DT, none).some((e) => e.k === 'gone'); ) t += DT;
    expect(t).toBeGreaterThan(149);
  });
});

describe('đồng hồ bám server', () => {
  it('trôi theo giờ, bám qua nửa đêm, trời chỉ đổi theo server, sấm sau chớp', () => {
    const c = createFollower({ hour: 23.9, weather: 'clear' });
    for (let i = 0; i < 20 * 600; i++) c.update(DT);
    expect(c.env.weather).toBe('clear');
    expect(c.env.hour).toBeCloseTo((23.9 + (600 * 24) / DAY_SEC) % 24, 1);
    c.follow(23.9, 'clear');
    for (let i = 0; i < 20; i++) c.update(DT);
    c.follow(0.1, 'rain');
    expect(c.update(DT)).toContain('weather');
    let back = 0;
    for (let i = 0; i < 200; i++) { const was = c.env.hour; c.update(DT); if (c.env.hour < was - 1e-9 && was - c.env.hour < 12) back++; }
    expect(c.env.hour).toBeCloseTo(0.1 + (201 * DT * 24) / DAY_SEC, 1);
    expect(back).toBe(0);
    expect(c.env.rain).toBeGreaterThan(0.5);
    c.thunder();
    expect(c.env.flash).toBe(1);
    let heard = false;
    for (let i = 0; i < 60; i++) heard ||= c.update(DT).includes('thunder');
    expect(heard).toBe(true);
  });
});
