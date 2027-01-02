import { rng } from '@hub/core/math.ts';
import { describe, expect, it } from 'vitest';
import { BAY, Foes, GAI, ME, TROM } from '../server/foes.ts';
import { Foes as FoeView } from '../client/src/render/foes.ts';
import type { FoeHost } from '../server/parts.ts';
import { Player } from '../server/player.ts';
import { BOSS, DT, FLY, FOE, LAMP, SHIELD, THIEF } from '../shared/config.ts';
import { buildMap, CAMP_R } from '../shared/map.ts';
import type { Circle, MapData, Nest } from '../shared/map.ts';
import type { GameEvent, V2 } from '../shared/types.ts';
import { World } from '../shared/world.ts';

interface Opts { nests?: Nest[]; solids?: Circle[]; map?: MapData; players?: number }
function world(o: Opts = {}) {
  const map = o.map ?? { ...buildMap(1), height: () => 0, solids: o.solids ?? [], nests: o.nests ?? [], store: { x: 4, z: 9 }, pad: { x: 12, z: -9 }, caches: [{ x: 60, z: 60 }] };
  const rand = rng(7), players = Array.from({ length: o.players ?? 1 }, (_, i) => new Player(i + 1, 'p', 0, false));
  const events: (GameEvent & { at: number })[] = [], hurts: { id: number; dmg: number; at: number }[] = [], pools: V2[] = [], spills: number[] = [];
  const host: { -readonly [K in keyof FoeHost]: FoeHost[K] } & { bitten: number; lit: V2[] } = {
    world: new World(map), now: 1, day: 1, night: 0, storming: false, caches: 0, shield: 0, bitten: 0, lit: [] as V2[],
    rand, players: () => players, ev: (e: GameEvent) => events.push({ ...e, at: host.now } as GameEvent & { at: number }), carrying: () => false,
    hurt: (p: Player, dmg: number) => hurts.push({ id: p.id, dmg, at: host.now }),
    lamps: () => host.lit, biteShield: (n: number) => { host.bitten += n; host.shield = Math.max(0, host.shield - n); },
    pool: (a: V2) => pools.push(a), steal: (n: number) => ({ k: 1, n }), spill: (_a: V2, _k: number, n: number) => spills.push(n),
  };
  const foes = new Foes(host);
  const move = (p: Player, x: number, z: number) => { p.m.x = x; p.m.z = z; };
  players.forEach((p, i) => move(p, -120 - i, -120));
  const run = (sec: number, each?: () => void) => { for (let n = Math.round(sec * 60); n > 0; n--) { host.now += DT; each?.(); foes.tick(); } };
  return { host, foes, players, events, hurts, pools, spills, move, run };
}
const one = (k: 'gai' | 'bay', x = 40, z = 0, o: Opts = {}) => {
  const t = world({ ...o, nests: [{ k, n: 1, x, z }] }), [f] = t.foes.list;
  Object.assign(f, { x, z, wx: x, wz: z, wait: 99 });
  return { ...t, f, p: t.players[0] };
};
/** mỗi đòn trúng phải có báo trước cách đó ít nhất 0,5 giây */
const warned = (t: ReturnType<typeof world>, kinds = ['foeTele', 'slam']) => {
  for (const h of t.hurts) expect(t.events.some((e) => kinds.includes(e.e) && h.at - e.at >= 0.5 && h.at - e.at < 2.5)).toBe(true);
};

describe('Gai', () => {
  it('ổ lấy loại và số con từ bản đồ', () => {
    const t = world({ nests: [{ k: 'gai', n: 3, x: 40, z: 0 }, { k: 'bay', n: 2, x: -40, z: 0 }] });
    expect(t.foes.list.map((f) => f.k)).toEqual([GAI, GAI, GAI, BAY, BAY]);
  });
  it('báo trước rồi lao', () => {
    const t = one('gai');
    t.move(t.p, 46, 0);
    t.run(4);
    expect(t.hurts[0].dmg).toBe(FOE.dmg);
    warned(t);
  });
  it('ban đêm thấy xa hơn 1,4 lần', () => {
    for (const [night, moved] of [[0, false], [1, true]] as const) {
      const t = one('gai');
      t.host.night = night;
      t.move(t.p, 40 + FOE.sight * 1.3, 0);
      t.run(1);
      expect(t.f.x > 41).toBe(moved);
    }
  });
  it('không bước vào vùng củ đèn', () => {
    const t = one('gai');
    t.host.lit = [{ x: 50, z: 0 }];
    t.move(t.p, 50, 0);
    t.run(4, () => expect(Math.hypot(t.f.x - 50, t.f.z)).toBeGreaterThanOrEqual(LAMP.r - 1e-6));
    expect(t.hurts).toHaveLength(0);
  });
  it('bão thì nằm im trong ổ', () => {
    const t = one('gai');
    t.host.storming = true;
    t.move(t.p, 46, 0);
    t.run(3);
    expect(t.hurts).toHaveLength(0);
    expect(t.f.st).toBe(0);
  });
});

describe('quái bay', () => {
  it('giữ quãng, né ngang, phun có báo trước, rơi đúng chỗ đã khoá và để lại vũng', () => {
    const t = one('bay');
    t.move(t.p, 49, 0);
    t.run(6);
    expect(Math.hypot(t.f.x - 49, t.f.z)).toBeGreaterThan(FLY.keep - 3);
    expect(Math.abs(t.f.z)).toBeGreaterThan(0.5);
    expect(t.f.y).toBeCloseTo(FLY.up);
    const spit = t.events.find((e) => e.e === 'spit')!, tele = t.events.find((e) => e.e === 'foeTele')!;
    expect(spit.at - tele.at).toBeGreaterThanOrEqual(0.5);
    expect(t.hurts[0].at - spit.at).toBeCloseTo(FLY.fly, 1);
    expect(t.pools[0]).toEqual({ x: 49, z: 0 });
  });
  it('chạy khỏi điểm rơi thì không trúng', () => {
    const t = one('bay');
    t.move(t.p, 49, 0);
    t.run(3, () => { if (t.events.some((e) => e.e === 'spit')) t.move(t.p, 49, FLY.splash + 1); });
    expect(t.pools.length).toBeGreaterThan(0);
    expect(t.hurts).toHaveLength(0);
  });
});

describe('Nấm Con', () => {
  const thief = () => {
    const t = world();
    t.host.day = THIEF.from;
    t.run(THIEF.every + 0.1);
    return { ...t, f: t.foes.list.find((f) => f.k === TROM)! };
  };
  it('mọc xa ban ngày, lấy kho sau 1 giây, chạy về kho giấu rồi biến mất, không đánh ai', () => {
    const t = thief();
    expect(Math.hypot(t.f.x, t.f.z)).toBeGreaterThan(50);
    t.run(40);
    expect(t.events.filter((e) => e.e === 'steal')).toEqual([expect.objectContaining({ k: 1, n: THIEF.take })]);
    t.run(40);
    expect(t.foes.list).toHaveLength(0);
    expect(t.hurts).toHaveLength(0);
  });
  it('trúng một phát là rơi hết đồ và bỏ chạy', () => {
    const t = thief();
    for (let n = 0; n < 60 * 40 && !t.f.loot; n++) t.run(DT);
    t.foes.hit(t.f, 20, 1);
    expect(t.spills).toEqual([THIEF.take]);
    expect(t.f.loot).toBeNull();
    expect(t.f.job).toBe('run');
  });
  it('không mọc ban đêm, lúc bão hay ngày 1', () => {
    for (const set of [{ night: 1 }, { storming: true }, { day: 1 }]) {
      const t = world();
      Object.assign(t.host, { day: THIEF.from }, set);
      t.run(THIEF.every + 1);
      expect(t.foes.list).toHaveLength(0);
    }
  });
});

describe('đợt tấn công', () => {
  it('mọc ở rìa 40 tới 55 m, từ ngày 3 một phần ba biết bay', () => {
    const t = world();
    t.host.day = 3;
    t.foes.raid(9, false);
    for (const f of t.foes.list) { const r = Math.hypot(f.x, f.z); expect(r).toBeGreaterThanOrEqual(40); expect(r).toBeLessThanOrEqual(55); }
    expect(t.foes.list.filter((f) => f.k === BAY)).toHaveLength(3);
    expect(t.foes.raiders).toBe(9);
  });
  it('còn khiên thì đứng ở mép trại cắn, hết khiên thì vào đánh người', () => {
    const t = world(), [p] = t.players;
    t.host.shield = 100;
    t.move(p, 0, 6);
    t.foes.raid(3, false);
    t.run(16, () => { if (t.host.shield > 0) for (const f of t.foes.list) expect(Math.hypot(f.x, f.z)).toBeGreaterThanOrEqual(CAMP_R - 1e-6); });
    expect(t.host.bitten).toBeGreaterThanOrEqual(SHIELD.bite);
    expect(t.hurts).toHaveLength(0);
    t.run(40);
    expect(t.host.shield).toBe(0);
    expect(t.hurts.length).toBeGreaterThan(0);
    warned(t, ['foeTele']);
  });
  it('kẹt quá 15 giây thì dời ra chỗ thoáng', () => {
    // vòng đá kín quanh con quái
    const solids = Array.from({ length: 16 }, (_, i) => ({ x: 45 + Math.sin((i * Math.PI) / 8) * 2, z: Math.cos((i * Math.PI) / 8) * 2, r: 0.6, h: 3 }));
    const t = world({ solids });
    t.foes.raid(1, false);
    const [f] = t.foes.list;
    f.x = 45; f.z = 0;
    t.run(14);
    expect(Math.hypot(f.x - 45, f.z)).toBeLessThan(2);
    t.run(4);
    expect(Math.hypot(f.x - 45, f.z)).toBeGreaterThan(2);
  });
  it('trên bản đồ thật, mọi con đều tới được trại', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const t = world({ map: { ...buildMap(seed), nests: [] } });
      t.host.day = 3;
      t.foes.raid(14, false);
      t.run(60);
      for (const f of t.foes.list) expect(Math.hypot(f.x, f.z)).toBeLessThan(CAMP_R + 4);
    }
  });
});

describe('Mẹ Gai và trúng đòn', () => {
  const boss = (players = 1) => {
    const t = world({ players });
    t.foes.raid(0, true);
    return { ...t, f: t.foes.list[0] };
  };
  it('máu theo số người, không khựng, hạt nổ làm choáng 1 giây', () => {
    expect(boss(1).f.hp).toBe(BOSS.hp);
    const t = boss(3);
    expect(t.f.hp).toBe(BOSS.hp + BOSS.perMate * 2);
    t.foes.hit(t.f, 20, 1);
    expect(t.f.st).not.toBe(4);
    t.foes.blast({ x: t.f.x, y: 1, z: t.f.z }, 3.6, 70, 1);
    t.run(0.9);
    expect(t.f.st).toBe(4);
    t.run(0.2);
    expect(t.f.st).not.toBe(4);
    expect(t.events.filter((e) => e.e === 'foeHit')).toHaveLength(1);
  });
  it('đi tới bệ tàu', () => {
    const t = boss();
    t.run(28);
    expect(Math.hypot(t.f.x - 12, t.f.z + 9)).toBeLessThan(4);
  });
  it('giậm có báo trước, đang nhảy thì né được', () => {
    for (const air of [0, 1] as const) {
      const t = boss(), [p] = t.players;
      t.f.x = 60; t.f.z = 0; t.f.slam = DT;
      t.move(p, 60 + BOSS.slam - 0.5, 0);
      p.m.air = air;
      t.run(BOSS.slamTele + 0.1);
      expect(t.hurts.map((h) => h.dmg)).toEqual(air ? [] : [BOSS.slamDmg]);
      expect(t.events.find((e) => e.e === 'slam')).toMatchObject({ for: BOSS.slamTele });
    }
  });
  it('lao có báo trước', () => {
    const t = boss(), [p] = t.players;
    t.f.x = 60; t.f.z = 0; t.f.slam = 99;
    t.move(p, 63.5, 0);
    t.run(3);
    expect(t.hurts[0].dmg).toBe(BOSS.dmg);
    warned(t, ['foeTele']);
    expect(t.f.k).toBe(ME);
  });
  it('hạt nổ trúng mọi con trong tầm, đẩy lùi, phát foeHit và foeDie', () => {
    const t = world({ nests: [{ k: 'gai', n: 3, x: 40, z: 0 }] });
    t.foes.blast({ x: 40, y: 0.5, z: 0 }, 5, FOE.hp, 1);
    expect(t.events.filter((e) => e.e === 'foeDie')).toHaveLength(3);
    const u = one('gai');
    u.foes.blast({ x: 38, y: 0.5, z: 0 }, 3, 1, 1);
    u.run(0.3);
    expect(u.f.x).toBeGreaterThan(40.5);
  });
  it('lùi về đúng chỗ cũ để bù trễ', () => {
    const t = one('gai');
    t.run(0.1);
    const at = t.host.now;
    t.f.x = 44;
    t.run(0.2);
    expect(t.foes.past(t.f, at).x).toBeCloseTo(40);
    expect(t.foes.size(t.f)).toMatchObject({ r: FOE.r, h: FOE.h });
  });
  it('24 con dưới 0,3 ms một tick', () => {
    const t = world({ map: buildMap(1), players: 4 });
    t.players.forEach((p, i) => t.move(p, i, 8));
    t.host.shield = 100;
    t.foes.reset();
    t.foes.list.length = 10;
    t.foes.raid(14, false);
    expect(t.foes.list).toHaveLength(24);
    t.run(2);
    // lấy đoạn nhanh nhất: máy bận việc khác thì có đoạn bị chen ngang, code chậm thật thì đoạn nào cũng chậm
    const ms = Array.from({ length: 10 }, () => { const start = performance.now(); t.run(2); return (performance.now() - start) / 120; });
    // máy CI dùng chung, chậm và thất thường hơn máy mình nên chỉ chặn chỗ chậm hẳn
    expect(Math.min(...ms)).toBeLessThan(process.env.CI ? 1 : 0.3);
  });
});

describe('mũi tên báo lao', () => {
  it('mép hình trùng mép vùng server tính trúng, cả ngang lẫn dài, kể cả lao chéo', async () => {
    const view = new FoeView();
    await view.load(); // không có model ở đây: khối thay thế
    const drapes = view as unknown as Record<'warn' | 'bossWarn', { mesh: { geometry: { index: { array: ArrayLike<number> }; drawRange: { count: number }; attributes: { position: { array: ArrayLike<number> } } } } }>;
    const yaw = 0.7, fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const [k, speed, sec, name] of [[GAI, FOE.lungeSpeed, FOE.lunge, 'warn'], [ME, BOSS.lungeSpeed, BOSS.lunge, 'bossWarn']] as const) {
      view.clear();
      view.update([{ id: 7, k, x: 40, y: 0, z: 0, yaw, st: 2, hp: 1 }], 1 / 60);
      const g = drapes[name].mesh.geometry, idx = g.index.array, pos = g.attributes.position.array;
      const hits = (x: number, z: number) => {
        const t = one('gai', 40, 0), f = k === ME ? (t.foes as unknown as { make(k: number, x: number, z: number): typeof t.f }).make(ME, 40, 0) : t.f;
        if (k === ME) Object.assign(t.f, { x: -60 });
        Object.assign(f, { st: 2, move: 'lunge', t: DT / 2, yaw, slam: 99 });
        t.move(t.p, x, z);
        t.run(sec + 3 * DT);
        return t.hurts.length > 0;
      };
      const mid = (speed * sec) / 2, ox = 40 + fx * mid, oz = fz * mid;
      for (let i = 0; i < 24; i++) {
        const a = yaw + (i / 24) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
        let drawn = 0;
        for (let j = 0; j < g.drawRange.count; j += 3) {
          for (let e = 0; e < 3; e++) {
            const p = idx[j + e] * 3, q = idx[j + ((e + 1) % 3)] * 3;
            const ax = pos[p] - ox, az = pos[p + 2] - oz, ex = pos[q] - pos[p], ez = pos[q + 2] - pos[p + 2], den = dx * ez - dz * ex;
            if (Math.abs(den) < 1e-9) continue;
            const along = (ax * ez - az * ex) / den, u = (ax * dz - az * dx) / den;
            if (u >= 0 && u <= 1) drawn = Math.max(drawn, along);
          }
        }
        let lo = 0, hi = 10;
        for (let n = 0; n < 12; n++) { const m = (lo + hi) / 2; if (hits(ox + dx * m, oz + dz * m)) lo = m; else hi = m; }
        expect(Math.abs(drawn - lo), `loài ${k}, hướng ${i}: hình ${drawn.toFixed(2)}, trúng ${lo.toFixed(2)}`).toBeLessThanOrEqual(0.1);
      }
    }
  }, 180_000); // dựng lại thế giới gần 600 lần: máy GitHub chậm mất tới 82 giây
});
