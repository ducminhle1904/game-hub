// Luật nhiệm vụ chung, chạy thẳng trên sim không cần server.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { CHEST, CRATE, DT, ISLE_PAY, JOB_GAP, JOBS, ORDER, POT } from '../shared/coop.ts';
import type { CoopEvent, Job, Pose } from '../shared/coop.ts';
import type { Catch, SpeciesId } from '../src/contracts.ts';
import { Player as Walker, walkY } from '../src/rig/player.ts';
import { validWater } from '../src/sim/cast.ts';
import { SPECIES } from '../src/sim/data.ts';
import { ISLE_IDS, POI, setIsle } from '../src/sim/island.ts';
import { createMissions, type Member } from '../src/sim/missions.ts';
import { mulberry32 } from './bots.ts';

afterAll(() => setIsle('bay'));
beforeEach(() => setIsle('bay'));

const pose = (p: Partial<Pose> = {}): Pose => ({ x: 0, y: 1, z: -26, yaw: 0, pitch: 0, v: 0, k: 'walk', rod: 'bamboo', reel: false, steer: 0, lower: false, lure: null, boat: null, aboard: 0, help: 0, f: null, crew: 0, taps: 0, ...p });
function setup(n = 2, seed = 1) {
  const clock = { now: 0 }, events: CoopEvent[] = [];
  const who: Member[] = Array.from({ length: n }, (_, i) => ({ id: i + 1, pose: pose(), lure: null, fight: null }));
  const m = createMissions(mulberry32(seed), clock, (e) => events.push(e), () => who);
  const run = (sec: number, busy = false) => { for (let t = 0; t < sec; t += DT) { clock.now += DT; m.step(DT, busy); } };
  const got = <E extends CoopEvent['e']>(e: E) => events.filter((x): x is Extract<CoopEvent, { e: E }> => x.e === e);
  const job = <K extends Job['k']>() => m.job as Extract<Job, { k: K }>;
  const last = () => got('job').at(-1)!;
  run(DT);
  return { m, clock, events, who, run, got, job, last };
}
const fish = (species: SpeciesId = 'clownfish', kg = 0.1): Catch => ({ species, cm: 10, kg, value: 10 });

describe('việc chung', () => {
  it('tự mở sau JOB_GAP, không lặp việc vừa rồi, không mở khi có mực', () => {
    const s = setup();
    s.run(JOB_GAP[1] + 1, true);
    expect(s.m.job).toBeNull();
    let prev = '';
    for (let i = 0; i < 12; i++) {
      while (!s.m.job) s.run(1);
      const k = s.m.job!.k;
      expect(k).not.toBe(prev);
      prev = k;
      s.run(k === 'relay' ? JOBS[k].sec + 1 : JOBS[k].sec + DT);
      expect(s.last().k).toBe('lose');
    }
  });
  it('còn một mình thì huỷ việc', () => {
    const s = setup();
    s.m.start('crate');
    s.who.pop();
    s.run(1);
    expect(s.m.job).toBeNull();
    expect(s.m.order).toBeNull();
  });
  it('rush: đủ số con thì thắng, hết giờ thì thua', () => {
    const s = setup(3);
    s.m.start('rush');
    const j = s.job<'rush'>();
    expect(j.goal).toBe(5);
    expect(validWater(j.x, j.z)).toBe(true);
    for (let i = 0; i < 5; i++) s.m.landed(1 + (i % 3), [], fish(), false);
    expect(s.last()).toMatchObject({ k: 'win', share: [1, 2, 3], coins: JOBS.rush.coins });
    s.m.start('rush');
    s.run(JOBS.rush.sec + 1);
    expect(s.last().k).toBe('lose');
  });
  it('relay: chỉ tính người tới lượt, bỏ qua người rời, quá lượt thì thua', () => {
    const s = setup(3);
    s.m.start('relay');
    s.m.landed(2, [], fish(), false);
    expect(s.job<'relay'>().i).toBe(0);
    s.m.landed(1, [2], fish(), false);
    expect(s.job<'relay'>().i).toBe(1);
    s.who.splice(1, 1);
    s.run(DT);
    expect(s.job<'relay'>().i).toBe(2);
    s.m.landed(3, [], fish(), false);
    expect(s.last()).toMatchObject({ k: 'win', share: [1, 3] });
    s.m.start('relay');
    expect(s.job<'relay'>().ids).toEqual([1, 3, 1, 3]);
    s.run(JOBS.relay.sec + 1);
    expect(s.last().k).toBe('lose');
  });
  it('hết giờ mà người liên quan đang kéo cá thì đợi trận đó xong', () => {
    for (const k of ['rush', 'relay', 'ring'] as const) {
      const s = setup();
      s.m.start(k);
      let p = s.who[0];
      if (k === 'ring') {
        const j = s.job<'ring'>();
        p = s.who.find((q) => q.id !== j.spotter)!;
        p.lure = { x: j.x, z: j.z, bait: 'worm' };
        s.m.cast(p.id, j.x, j.z);
      }
      p.lure = null; p.fight = {};
      s.run(JOBS[k].sec + 5);
      expect(s.m.job?.k, k).toBe(k);
      // trận mới mở sau giờ thì không kéo dài thêm
      p.fight = {};
      s.run(DT);
      expect(s.last().k, k).toBe('lose');
    }
    const s = setup();
    s.m.start('relay');
    s.who[1].fight = {}; // không phải người tới lượt
    s.run(JOBS.relay.sec + 1);
    expect(s.last().k).toBe('lose');
    s.m.start('relay');
    s.who[0].fight = {};
    s.run(JOBS.relay.sec + 1);
    s.who[0].fight = null;
    s.m.landed(1, [], fish(), false);
    expect(s.job<'relay'>().i).toBe(1);
    s.run(1);
    expect(s.m.job?.k).toBe('relay');
  });
  it('crate: một người không kéo về được, hai người phối hợp mất 25 tới 40 giây', () => {
    const s = setup();
    const haul = (reelers: number, sec: number) => {
      const times: number[] = [];
      for (let i = 0; i < reelers; i++) s.m.hook(i + 1);
      const t0 = s.clock.now;
      while (s.m.job && s.clock.now - t0 < sec) {
        const j = s.job<'crate'>();
        // người chơi giỏi: thấy giật thì buông
        for (const [i, p] of s.who.entries()) p.pose = pose({ k: 'giant', reel: i < reelers && !j.surge });
        s.run(DT);
      }
      times.push(s.clock.now - t0);
      return times[0];
    };
    s.m.start('crate');
    const j = s.job<'crate'>();
    expect(validWater(j.x, j.z)).toBe(true);
    expect(Math.hypot(j.x - POI.spawn.x, j.z - POI.spawn.z)).toBeLessThan(15 + CRATE.castR);
    expect(s.m.cast(1, j.x, j.z)).toBe(true);
    haul(1, JOBS.crate.sec + 1);
    expect(s.last().k).toBe('lose');
    for (let seed = 1; seed <= 20; seed++) {
      const g = setup(2, seed);
      g.m.start('crate');
      g.m.hook(1); g.m.hook(2);
      const t0 = g.clock.now;
      while (g.m.job) {
        for (const p of g.who) p.pose = pose({ k: 'giant', reel: !g.job<'crate'>().surge });
        g.run(DT);
      }
      expect(g.last().k).toBe('win');
      expect(g.clock.now - t0).toBeGreaterThan(22);
      expect(g.clock.now - t0).toBeLessThan(42);
    }
  });
  it('crate: ghì lúc sóng giật thì đứt dây, quăng lại được', () => {
    const s = setup();
    s.m.start('crate');
    s.m.hook(1);
    for (const p of s.who) p.pose = pose({ k: 'giant', reel: true });
    for (let t = 0; t < 30 && s.job<'crate'>().lines.length; t += DT) s.run(DT);
    expect(s.last()).toMatchObject({ k: 'snap', id: 1 });
    s.m.hook(1);
    expect(s.job<'crate'>().lines).toHaveLength(1);
  });
  it('ring: người thấy nhẫn không câu được; người khác nhử đúng chỗ rồi bắt được thì thắng', () => {
    const s = setup();
    s.m.start('ring');
    const j = s.job<'ring'>(), other = 3 - j.spotter;
    s.m.cast(j.spotter, j.x, j.z);
    expect(j.by).toBe(0);
    s.m.landed(j.spotter, [], fish(), false);
    expect(s.m.job).not.toBeNull();
    const me = s.who.find((p) => p.id === other)!;
    me.lure = { x: j.x, z: j.z, bait: 'worm' };
    s.m.cast(other, j.x, j.z);
    s.run(1);
    expect(j.by).toBe(other);
    me.lure = null; // thu dây hoặc sổng
    s.run(DT);
    expect(j.by).toBe(0);
    s.m.landed(other, [], fish(), false);
    expect(s.m.job).not.toBeNull();
    me.lure = { x: j.x, z: j.z, bait: 'worm' };
    s.m.cast(other, j.x, j.z);
    me.lure = null; me.fight = {};
    s.run(5);
    s.m.landed(other, [], fish(), false);
    expect(s.last().k).toBe('win');
    s.m.start('ring');
    s.run(JOBS.ring.sec + 1);
    expect(s.last().k).toBe('lose');
  });
  it('chest: một người đào không xong, hai người cùng giữ E thì được', () => {
    const s = setup();
    s.m.start('chest');
    const j = s.job<'chest'>();
    s.who[0].pose = pose({ x: j.x, z: j.z, k: 'dig' });
    s.run(CHEST.sec * 2);
    expect(s.job<'chest'>().dig).toBe(0);
    s.who[1].pose = pose({ x: j.x + 1, z: j.z, k: 'dig' });
    s.run(CHEST.sec + DT * 2);
    expect(s.last()).toMatchObject({ k: 'win', bait: JOBS.chest.bait });
    s.m.start('chest');
    s.run(JOBS.chest.sec + 1);
    expect(s.last().k).toBe('lose');
  });
  it('chest: 4 đảo × 50 hạt giống đều đi bộ tới được', () => {
    for (const isle of ISLE_IDS) {
      setIsle(isle);
      // loang lại bằng đúng Player của game, lưới mịn hơn
      const w = new Walker({} as never), G = 0.25, seen = new Set(['0,0']), queue: [number, number][] = [[0, 0]], reach: { x: number; z: number }[] = [];
      for (let h = 0; h < queue.length; h++) {
        const [i, j] = queue[h], x = POI.spawn.x + i * G, z = POI.spawn.z + j * G;
        reach.push({ x, z });
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          const nx = POI.spawn.x + a * G, nz = POI.spawn.z + b * G, key = `${a},${b}`;
          w.pos.set(x, walkY(x, z), z);
          if (seen.has(key) || Math.hypot(nx, nz) > 45 || !w.canStand(nx, nz) || walkY(nx, nz) - walkY(x, z) > 0.6) continue;
          seen.add(key); queue.push([a, b]);
        }
      }
      for (let seed = 1; seed <= 50; seed++) {
        const s = setup(2, seed);
        s.m.start('chest');
        const j = s.job<'chest'>();
        expect(Math.hypot(j.x - POI.spawn.x, j.z - POI.spawn.z), isle).toBeGreaterThanOrEqual(14);
        expect(walkY(j.x, j.z), isle).toBeGreaterThan(0);
        expect(reach.some((p) => Math.hypot(p.x - j.x, p.z - j.z) < 0.5), `${isle} ${seed}`).toBe(true);
      }
    }
  });
});

describe('đơn hàng', () => {
  it('4 đảo × 200 hạt giống đều làm được', () => {
    for (const isle of ISLE_IDS) {
      setIsle(isle);
      for (let seed = 1; seed <= 200; seed++) {
        const o = setup(2 + (seed % 3), seed).m.order!;
        expect(o.lines).toHaveLength(3);
        expect(new Set(o.lines.map((l) => l.kind)).size).toBe(3);
        expect(o.reward).toBeGreaterThanOrEqual(80 * ISLE_PAY[isle] - 3);
        expect(o.reward).toBeLessThanOrEqual(160 * ISLE_PAY[isle] + 3);
        const pool = Object.values(SPECIES).filter((s) => !s.legend && s.rarity <= 3 && s.sky === 'any' && s.isles.includes(isle));
        for (const l of o.lines) {
          expect(l.goal).toBeGreaterThan(0);
          if (l.species) expect(pool.map((s) => s.id), isle).toContain(l.species);
          if (l.kind === 'big') expect(pool.some((s) => s.kgMax > l.min)).toBe(true);
          if (l.kind === 'kinds') expect(l.goal).toBeLessThanOrEqual(pool.length);
        }
      }
    }
  });
  /** bắt cá cho tới khi đơn xong, `who` chọn người câu */
  function fill(s: ReturnType<typeof setup>, who: (i: number) => number) {
    const o = s.m.order!;
    const ids = Object.values(SPECIES).filter((x) => !x.legend && x.rarity <= 3 && x.isles.includes('bay')).map((x) => x.id);
    const sp = o.lines.find((l) => l.species)?.species;
    for (let i = 0; i < 60 && s.m.order === o; i++) s.m.landed(who(i), [], fish(i % 2 && sp ? sp : ids[(i >> 1) % ids.length], 99), true);
    return s.got('order').find((e) => e.k === 'done')!;
  }
  it('ai cũng góp thì nhân ORDER.all, thiếu người thì không; hết hạn thì đổi đơn; một mình thì ngừng đếm', () => {
    const a = setup(), reward = a.m.order!.reward;
    expect(fill(a, (i) => 1 + (i % 2))).toMatchObject({ all: true, share: [1, 2], coins: Math.round(reward * ORDER.all) });
    expect(a.m.order).toBeNull();
    a.run(ORDER.gap + 1);
    expect(a.m.order!.n).toBe(2);
    const b = setup(), r = b.m.order!.reward;
    expect(fill(b, () => 1)).toMatchObject({ all: false, share: [1, 2], coins: r });
    const c = setup(), left = c.m.order!.ends - c.clock.now, mate = c.who.pop()!;
    c.run(100);
    expect(c.m.order).toBeNull();
    c.who.push(mate);
    expect(c.m.order!.ends - c.clock.now).toBeCloseTo(left);
    c.run(ORDER.sec);
    expect(c.got('order').some((e) => e.k === 'late')).toBe(true);
  });
});

describe('nồi canh', () => {
  it('đủ người thì được may mắn theo số loài, rồi nguội', () => {
    const s = setup();
    s.m.addPot(1, 'crab');
    s.m.addPot(1, 'clownfish');
    s.m.addPot(2, 'clownfish');
    s.run(DT);
    expect(s.got('pot').at(-1)).toMatchObject({ k: 'served', sec: POT.base + POT.each * 2 });
    s.m.addPot(1, 'crab');
    expect(s.m.pot.by).toEqual([]);
    s.run(POT.cool);
    s.m.addPot(1, 'crab');
    expect(s.m.pot.by).toEqual([1]);
  });
});
