import { describe, expect, it } from 'vitest';
import { BOSS, CLASSES, CLASS_IDS, LEVEL, MAX_FOES, SCALE, SOULS } from '../shared/config.ts';
import type { ClassId } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import { CRYPT } from '../shared/tricks.ts';
import { Crypt } from '../server/tricks/crypt.ts';
import { setupRun } from '../tools/run.ts';
import { arena } from './arena.ts';

function atBoss(classes: ClassId[], seed = 1) {
  const t = setupRun(classes, seed), { g } = t;
  g.enterFloor(3);
  const r = g.floor.rooms.find((x) => x.kind === 'boss')!;
  for (const x of g.floor.rooms) if (x.id < r.id) g.done.add(x.id);
  t.bots.forEach((b, i) => { b.p.m = newMove({ x: (r.x0 + r.x1) / 2 - 1.5 + i, z: (r.z0 + r.z1) / 2 + 6 }); });
  /** chỉ chạy luật, người đứng yên bất tử */
  const idle = (sec: number) => { for (let i = 0; i < sec * 60; i++) { for (const b of t.bots) b.p.invulnUntil = 1e9; t.clock.now += 1 / 60; t.room.tick(); } };
  const king = () => [...g.foes.values()].find((f) => f.kind === 'king')!;
  const piles = () => [...g.foes.values()].filter((f) => f.kind === 'pile' && !f.dead);
  const hit = (f: ReturnType<typeof king>, dmg: number) => g.hurtFoe(f, { by: t.bots[0].p, dmg });
  return { ...t, r, idle, king, piles, hit };
}

describe('Vua Xương', () => {
  it.each([1, 2, 4])('%i người: ba đoạn, rã xương, khiên bóng tối, chết thì mở cửa và cầu thang', (size) => {
    const t = atBoss(CLASS_IDS.slice(0, size));
    t.idle(5);
    const k = t.king();
    t.hit(k, k.mhp * 0.4); t.idle(0.1);
    expect([t.piles().length, k.immune]).toEqual([Math.min(4, size + 1), true]);
    for (const p of t.piles()) t.hit(p, 9999);
    t.idle(0.1);
    const braziers = [...t.g.objs.values()].filter((o) => o.kind === 'brazier');
    expect([k.immune, braziers.filter((o) => o.st === 1).length]).toEqual([true, 0]);
    for (const o of braziers.slice(0, BOSS.dark.need[size - 1])) t.g.parts.list[3].struck!(o, t.bots[0].p, 'fire');
    t.idle(0.1);
    expect(k.immune).toBe(false);
    t.idle(BOSS.dark.open);
    expect([k.immune, braziers.filter((o) => o.st === 1).length]).toEqual([true, 0]);
    k.immune = false;
    t.hit(k, k.mhp * 0.4); t.idle(0.1);
    expect(t.events.filter((e) => e.k === 'boss' && e.what === 'phase').map((e: any) => e.n)).toEqual([2, 3]);
    t.hit(k, 9999); t.idle(0.2);
    expect(t.g.done.has(t.r.id)).toBe(true);
    expect(t.r.doors.map((id) => t.g.obj(id).st)).toEqual(t.r.doors.map(() => 0));
    expect([...t.g.objs.values()].find((o) => o.kind === 'stairs')!.st).toBe(1);
  });
  it('không phá kịp thì xương liền lại, quá lâu thì vua hồi máu', () => {
    const t = atBoss(['warrior', 'mage']);
    t.idle(5);
    const k = t.king();
    t.hit(k, k.mhp * 0.4); t.idle(0.1);
    t.hit(t.piles()[0], 9999);
    t.idle(BOSS.split.window + 0.2);
    expect(t.piles()).toHaveLength(3);
    const before = k.hp;
    t.idle(BOSS.split.limit);
    expect(k.hp - before).toBeCloseTo(k.mhp * BOSS.split.heal);
    expect(t.piles()).toHaveLength(0);
  });
  it('mọi đòn của vua đều né được', () => {
    const t = arena(), [p] = t.players, boss = (t.g.parts.list[3] as any);
    boss.start(t.g.floor.rooms[0]);
    t.g.floor.rooms[0].spots = [{ x: 0, z: 8 }, { x: 8, z: 8 }];
    t.g.active = t.g.floor.rooms[0];
    for (const phase of [1, 3]) {
      boss.phase = phase; boss.i = 0;
      t.run(45, () => { const k = boss.king; k.hp = k.mhp * (phase === 1 ? 1 : 0.2); for (const f of t.g.foes.values()) if (f !== k) t.g.foes.delete(f.id); t.dodge(p); });
    }
    expect(t.events.filter((e) => e.k === 'tele').length).toBeGreaterThan(15);
    expect(t.events.filter((e) => e.k === 'hurt')).toEqual([]);
  });
  it.each([[1, 0.75], [2, 1]] as const)('mức %i: không đòn đơn nào quá %f máu tối đa của class mỏng nhất, mọi cỡ nhóm', (level, share) => {
    const limit = share * Math.min(...CLASS_IDS.map((c) => CLASSES[c].hp));
    for (let size = 1; size <= 4; size++) {
      const t = arena(CLASS_IDS.slice(0, size)), { g } = t, boss = g.parts.list[3] as any, hits = new Map<string, number>();
      const note = (from: string, dmg: number) => hits.set(from, Math.max(hits.get(from) ?? 0, dmg * LEVEL.dmg[level] * SCALE.dmg[size - 1]));
      /** vòng chụm chỉ tính khi có người chia; một mình trong vòng được phép vượt */
      const watch = () => {
        for (const p of t.players) { p.hp = p.mhp; p.life = 'up'; }
        for (const x of g.teles) if (x.o.kind !== 'stack') note(x.o.foe?.kind ?? x.o.kind, x.o.dmg);
        for (const j of g.projs) if (j.foe) note(j.foe.kind, j.dmg);
      };
      for (const kind of ['minion', 'shooter', 'guard', 'caster', 'skull', 'brute'] as const) {
        g.foes.clear(); g.teles.length = 0;
        for (let i = 0; i < 2; i++) g.spawn(kind, i * 3, 6, 0);
        t.run(12, watch);
      }
      g.foes.clear(); g.teles.length = 0;
      g.floor.rooms[0].spots = [{ x: 0, z: 8 }, { x: 8, z: 8 }];
      boss.start(g.floor.rooms[0]); g.active = g.floor.rooms[0];
      for (const phase of [1, 2, 3]) {
        boss.phase = phase; boss.i = 0;
        t.run(60, () => { const k = boss.king; k.hp = k.mhp * [1, 0.5, 0.2][phase - 1]; for (const f of g.foes.values()) if (f !== k) g.foes.delete(f.id); watch(); });
      }
      expect([...hits.keys()].sort()).toEqual(expect.arrayContaining(['brute', 'caster', 'guard', 'king', 'minion', 'shooter', 'skull', 'spread']));
      for (const [from, dmg] of hits) expect(dmg, `${from}, ${size} người`).toBeLessThanOrEqual(limit);
    }
  });
  it('wipe rồi đánh lại được', () => {
    const t = atBoss(['warrior', 'mage'], 4);
    t.idle(4);
    for (const b of t.bots) { b.p.invulnUntil = 0; t.g.hurtPlayer(b.p, 9999, { pure: true }); }
    for (let i = 0; i < 120; i++) { t.clock.now += 1 / 60; t.room.tick(); }
    expect([t.g.souls, t.g.foes.size, t.g.active]).toEqual([SOULS.start - 1, 0, null]);
    t.g.souls = 99;
    for (let i = 0; i < 240 * 60 && !t.g.done.has(t.r.id); i++) { for (const b of t.bots) b.p.hp = b.p.mhp; t.tick(); }
    expect(t.g.done.has(t.r.id)).toBe(true);
  });
});

describe('Vua Xương bịt mắt', () => {
  /** vào đoạn 2 với hầm nến giả dựng thêm vào tầng boss, chờ tới lúc có người bị kéo xuống */
  function below(classes: ClassId[] = ['warrior', 'mage'], crowd = 0) {
    const t = atBoss(classes), { g } = t;
    const room = { id: 99, kind: 'crypt' as const, name: 'Hầm', x0: 200, z0: 200, x1: 220, z1: 220, doors: [], realm: 99 };
    g.floor.rooms.push(room);
    g.floor.bounds.x1 = g.floor.bounds.z1 = 230;
    const candles = [204, 210, 216].map((x) => g.addObj({ kind: 'candle', x, z: 214, r: 0, st: 0, v: 0, room: 99 }).id);
    g.floor.pockets.crypt = { realm: 99, room: 99, at: { x: 210, z: 206 }, candles };
    const crypt = g.parts.list.find((x) => x instanceof Crypt) as Crypt;
    t.idle(5);
    const k = t.king();
    t.hit(k, k.mhp * 0.4); t.idle(0.1);
    for (const p of t.piles()) t.hit(p, 9999);
    while (g.foes.size < crowd) g.spawn('minion', (t.r.x0 + t.r.x1) / 2, (t.r.z0 + t.r.z1) / 2, t.r.id);
    t.idle(4 + 2.5);
    const p = crypt.victim!;
    const lit = () => candles.filter((id) => g.obj(id).st === 1).length;
    return { ...t, crypt, candles, k, p, lit };
  }
  it('dập hết nến (đánh trúng hoặc giữ E) thì khiên vỡ và người về', () => {
    const t = below();
    expect([t.p.realm, t.p.mind.sight, t.lit(), t.k.immune]).toEqual([99, CRYPT.sight, 3, true]);
    t.crypt.struck(t.g.obj(t.candles[0])); t.crypt.struck(t.g.obj(t.candles[1]));
    const o = t.g.obj(t.candles[2]);
    t.p.m = newMove({ x: o.x, z: o.z - 1.2 }); t.p.invulnUntil = 1e9;
    for (let i = 0; i < (CRYPT.hold + 0.2) * 60; i++) {
      t.clock.now += 1 / 60;
      t.room.handle(t.p, { t: 'in', i: [{ q: t.p.lastQ + 1, mx: 0, mz: 0, yaw: 0, b: 32, ax: o.x, az: o.z }] });
      t.room.tick();
    }
    expect([t.p.realm, t.lit(), t.k.immune, t.crypt.on]).toEqual([0, 0, false, false]);
  });
  it('lính dưới hầm đủ số, nhưng không vượt giới hạn quái khi phòng vua đang đầy', () => {
    const under = (t: ReturnType<typeof below>) => [...t.g.foes.values()].filter((f) => f.room === 99).length;
    expect(under(below())).toBe(CRYPT.minions);
    const t = below(undefined, MAX_FOES);
    expect([t.p.realm, t.g.foes.size]).toEqual([99, MAX_FOES]);
  });
  it('gục hoặc quá giờ: về với 40% máu, khiên còn', () => {
    for (const how of ['fell', 'late']) {
      const t = below();
      if (how === 'fell') { t.p.invulnUntil = 0; t.g.hurtPlayer(t.p, 9999, { pure: true }); } else t.idle(CRYPT.limit);
      expect([t.p.realm, t.p.life, t.crypt.on, t.k.immune]).toEqual([0, 'up', false, true]);
      if (how === 'fell') expect(t.p.hp).toBe(Math.round(t.p.mhp * 0.4));
    }
  });
  it('vua chết hoặc người dưới hầm rớt mạng: đưa về, dọn lính', () => {
    for (const how of ['dead', 'away']) {
      const t = below();
      if (how === 'dead') { t.k.immune = false; t.hit(t.k, 1e9); } else t.p.awaySince = 1;
      t.idle(0.2);
      expect([t.p.realm, t.p.mind.sight, t.crypt.on, [...t.g.foes.values()].filter((f) => f.room === 99).length]).toEqual([0, 0, false, 0]);
    }
  });
  it('một mình thì vua không kéo ai', () => {
    expect(below(['warrior']).p).toBeNull();
  });
});
