import { describe, expect, it } from 'vitest';
import { CIRCE, CLASSES, DT, MOVE, ODYSSEUS, PERSEUS } from '../shared/config.ts';
import { BTN, EF, PF } from '../shared/types.ts';
import type { ClassId, EnemyKind, FloorData, Input, Slot } from '../shared/types.ts';
import { stepOpts } from '../shared/pace.ts';
import { World, dropSpot, newMove, soar, step } from '../shared/world.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { arena } from './arena.ts';
import { fakeFloor, setup } from './fixture.ts';
import { setupRun } from '../tools/run.ts';

const def = (c: ClassId, s: Slot) => CLASSES[c].skills[s];
const AT = (x: number, z: number) => ({ x, z });
/** phòng có quái thật: đặt người và gửi một cú bấm */
function field(classes: ClassId[]) {
  const a = arena(classes);
  let q = 0;
  const press = (i: number, b: number, at = AT(0, 3)) => {
    for (const held of [b, 0]) { a.room.handle(a.players[i], { t: 'in', i: [{ q: ++q, mx: 0, mz: 0, yaw: a.players[i].m.yaw, b: held, ax: at.x, az: at.z }] }); a.tick(); }
  };
  const foe = (kind: EnemyKind, x: number, z: number) => { const f = a.g.spawn(kind, x, z, 0); f.spawn = 0; f.ai.next = 1e9; return f; };
  a.players.forEach((p, i) => a.place(p, i * 2, 0));
  return { ...a, press, foe };
}
/** vào phòng câu đố của một tầng thật */
function room<K extends 'seer' | 'mirrors'>(cls: ClassId, kind: K) {
  let seed = 3, n = 0;
  const find = () => { for (n = 1; n <= 3; n++) { const r = buildFloor(n, seed, 1).rooms.find((q) => q.puzzle?.kind === kind); if (r) return r; } return null; };
  while (!find()) seed++;
  const t = setupRun([cls], seed), { g } = t, p = g.players()[0];
  if (n > 1) g.enterFloor(n);
  const r = g.floor.rooms.find((q) => q.puzzle?.kind === kind)!, z = r.puzzle as Extract<NonNullable<typeof r.puzzle>, { kind: K }>;
  g.foes.clear();
  p.m = newMove({ x: (r.x0 + r.x1) / 2, z: r.z0 + 1.5 });
  for (let k = 0; k < 5; k++) { t.clock.now += DT; t.room.tick(); }
  return { t, g, p, r, z };
}
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('Perseus', () => {
  it('đánh sau lưng đau gấp rưỡi, đánh trước mặt thì không', () => {
    const t = setup(['perseus']), [p] = t.players, f = t.foe('brute', 0, 2);
    t.press(p, BTN.A);
    expect(f.mhp - f.hp).toBeCloseTo(def('perseus', 'a').dmg);
    f.hp = f.mhp; f.yaw = 0; t.run(0.5);
    t.press(p, BTN.A);
    expect(f.mhp - f.hp).toBeCloseTo(def('perseus', 'a').dmg * 1.5);
  });
  it('ra khỏi Mũ Hades: đòn nặng, gấp đôi, và hiện hình', () => {
    const t = setup(['perseus']), [p] = t.players, f = t.foe('brute', 0, 2);
    t.press(p, BTN.B);
    expect(p.hiddenUntil).toBeGreaterThan(t.g.now);
    t.press(p, BTN.A);
    expect(f.mhp - f.hp).toBeCloseTo(def('perseus', 'a').dmg * PERSEUS.ambush);
    expect(p.hiddenUntil).toBe(0);
    expect(t.events().some((e) => e.k === 'hit' && e.heavy)).toBe(true);
  });
  it('quái thường bỏ người tàng hình; một mình thì đứng ngó, trùm vẫn thấy', () => {
    const t = field(['perseus', 'warrior']), [p, w] = t.players, f = t.foe('minion', 0, 5);
    t.place(w, 10, 10); t.run(0.2);
    expect(f.ai.target).toBe(p.id);
    t.press(0, BTN.B); t.run(0.2);
    expect(f.ai.target).toBe(w.id);
    const s = field(['perseus']), [q] = s.players, m = s.foe('minion', 0, 5);
    s.press(0, BTN.B); s.run(0.2);
    expect(m.ai.target).toBe(0);
    const k = s.foe('brute', 0, 8); s.run(0.1);
    expect(k.ai.target).toBe(0);
    const u = field(['perseus']), [r] = u.players;
    const boar = u.foe('boar', 0, 8);
    u.press(0, BTN.B); u.run(0.2);
    // quái do tầng lái: còn mỗi mình thì vẫn thấy
    expect(boar.ai.target).toBe(r.id);
    expect(q.hiddenUntil).toBeGreaterThan(s.g.now);
  });
  it('gương bật đạn về kẻ bắn, đau gấp đôi, tính cho Perseus; Khiên Athena gấp ba', () => {
    for (const look of ['bolt', 'bone'] as const) for (const boon of [false, true]) {
      const t = field(['perseus']), [p] = t.players, f = t.foe('brute', 0, 9);
      if (boon) p.boons.push('aegis');
      p.m.yaw = 0;
      t.press(0, BTN.Q);
      t.g.shoot(f, { yaw: Math.PI, speed: 18, range: 15, dmg: 10, look });
      t.run(1.1);
      expect(p.hp).toBe(p.mhp);
      expect(f.mhp - f.hp).toBeCloseTo(10 * (boon ? PERSEUS.aegis : PERSEUS.reflect));
      expect(p.stats.dmg).toBeGreaterThan(0);
    }
  });
  it('gương đỡ đòn gần phía trước: nửa sát thương, kẻ đánh choáng; đòn sau lưng thì không', () => {
    const t = field(['perseus']), [p] = t.players, f = t.foe('minion', 0, 1.5);
    t.press(0, BTN.Q);
    t.g.hurtPlayer(p, 20, { from: f, foe: f });
    expect(p.mhp - p.hp).toBeCloseTo(10);
    expect(f.stun).toBeGreaterThan(t.g.now);
    f.stun = 0; p.hp = p.mhp; f.z = -1.5;
    t.g.hurtPlayer(p, 20, { from: f, foe: f });
    expect(p.mhp - p.hp).toBeCloseTo(20);
  });
  it('bổ từ trời: không trúng đòn khi đang bay, đáp đúng chỗ, đòn nặng', () => {
    const t = setup(['perseus']), [p] = t.players, f = t.foe('brute', 0, 8);
    t.press(p, BTN.R, AT(0, 8));
    expect(p.skyUntil).toBeGreaterThan(t.g.now);
    t.g.hurtPlayer(p, 50);
    expect(p.hp).toBe(p.mhp);
    t.run(1);
    expect(p.m.z).toBeCloseTo(8, 0);
    expect(f.mhp - f.hp).toBeCloseTo(def('perseus', 'r').dmg);
  });
  it('đang khiêng đồ thì không bổ', () => {
    const t = setup(['perseus'], { objs: [{ kind: 'crate', x: 0, z: 1 }] }), [p] = t.players;
    p.carry = 0;
    t.press(p, BTN.R, AT(0, 8));
    expect(p.skyUntil).toBe(0);
  });
  it('chỗ đáp dừng trước tường, vực, rãnh nước, lưới chông, lưới khăn', () => {
    const spot = (extra: Partial<FloorData>) => { const f = { ...fakeFloor(1, 1, 1), ...extra }; return dropSpot(new World(f), AT(0, 0), AT(0, 10), 11).z; };
    expect(spot({})).toBeCloseTo(10);
    for (const low of [false, true]) expect(spot({ solids: [{ x: 0, z: 6, hx: 10, hz: 1, r: 0, low }] })).toBeLessThan(5);
    expect(spot({ tide: { grooves: [{ x0: -5, z0: 4, x1: 5, z1: 6, room: 0 }] } })).toBeLessThan(4.01);
    for (const kind of ['seer', 'veil'] as const) {
      const grid = { kind, x0: -5, z0: 4, nx: 5, nz: 2, size: 2, dir: 1, altar: 0, cloth: 0, lever: 0 } as never;
      expect(spot({ rooms: [{ ...fakeFloor(1, 1, 1).rooms[0], puzzle: grid }] })).toBeLessThan(4.01);
    }
  });
  it('vách tre đang mọc chắn đường bay', () => {
    const f = [1, 2, 3].map((n) => buildFloor(n, 3, 1, 3)).find((x) => x.bamboo)!, w = new World(f), wall = f.bamboo!.walls[0], o = f.objs[wall.obj];
    const across = wall.r ? AT(1, 0) : AT(0, 1), from = AT(wall.x - across.x * 2, wall.z - across.z * 2), to = AT(wall.x + across.x * 2, wall.z + across.z * 2);
    w.setObj([o.id, 1, 0, o.x, o.z]);
    const up = dropSpot(w, from, to, 11);
    expect((up.x - wall.x) * across.x + (up.z - wall.z) * across.z).toBeLessThan(0);
  });
  it('mạng trễ 150 ms: máy người chơi đoán đúng đường bay, không giật', () => {
    const t = setup(['perseus'], { walls: [{ x: 0, z: 7, hx: 10, hz: 0.5, r: 0 }] }), [p] = t.players, world = new World({ ...fakeFloor(1, 1, 1), solids: [{ x: 0, z: 7, hx: 10, hz: 0.5, r: 0 }] });
    const client = { ...p.m }, lag = 9, sent: Input[] = [], seen: { x: number; z: number }[] = [];
    let jump = 0;
    for (let n = 1; n <= 90; n++) {
      // người chơi vẫn giữ phím đi trong lúc bay
      const i: Input = { q: n, mx: 1, mz: 0, yaw: 0, b: n === 2 ? BTN.R : 0, ax: client.x, az: client.z + 10 };
      const before = AT(client.x, client.z);
      step(world, client, i, stepOpts({ cls: 'perseus', st: 0, carry: false, boons: [], b: i.b, guard: 0 }));
      if (n === 2) soar(client, dropSpot(world, client, AT(i.ax, i.az), def('perseus', 'r').range!), def('perseus', 'r').dur!);
      jump = Math.max(jump, dist(client, before));
      sent.push(i); seen.push(AT(client.x, client.z));
      if (n > lag) { t.room.handle(p, { t: 'in', i: [sent[n - lag - 1]] }); t.tick(); expect(dist(p.m, seen[p.ack - 1] ?? p.m)).toBeLessThan(0.05); }
    }
    expect(client.z).toBeGreaterThan(5);
    expect(client.z).toBeLessThan(6.5);
  });
  it('đang lướt thì ô chông không đâm, hết lướt đứng trên ô sai thì đâm', () => {
    const hurt = (cls: ClassId) => {
      const { g, p, z } = room(cls, 'seer');
      const x = z.x0 + z.size / 2, at = z.z0 + z.size / 2, before = p.hp;
      let dashed = 0;
      for (let k = 0; k < z.nx; k++) { p.m = newMove({ x: z.x0 + (k + 0.5) * z.size, z: at }); p.m.dash = 0.1; g.tick(); dashed += before - p.hp; }
      let stood = 0;
      for (let k = 0; k < z.nx && !stood; k++) { p.m = newMove({ x: x + k * z.size, z: at }); g.tick(); stood = before - p.hp; }
      return [dashed, stood > 0];
    };
    expect(hurt('perseus')).toEqual([0, true]);
    expect((hurt('warrior')[0] as number) > 0).toBe(true);
  });
});

describe('Odysseus', () => {
  it('tên xuyên ba quái; Mười hai rìu mạnh dần', () => {
    for (const boon of [false, true]) {
      const t = setup(['odysseus']), [o] = t.players, list = [2, 4, 6, 8].map((z) => t.foe('brute', 0, z)), d = def('odysseus', 'a').dmg;
      if (boon) o.boons.push('axes');
      t.press(o, BTN.A); t.run(0.6);
      expect(list.map((f) => Math.round(f.mhp - f.hp))).toEqual(boon ? [d, d * 1.25, d * 1.5, 0].map(Math.round) : [d, d, d, 0]);
    }
  });
  it('bẫy: chưa đủ 0,4 giây chưa sập; sập thì trói cả đám, quái bay không sập; tối đa hai cái', () => {
    const t = setup(['odysseus']), [o] = t.players;
    for (const x of [-6, 0, 6]) { o.cd.q = 0; t.press(o, BTN.Q, AT(x, 6)); }
    expect(t.g.zones.filter((z) => z.kind === 'snare').map((z) => Math.round(z.x))).toEqual([0, 6]);
    const moth = t.foe('moth', 0, 6); t.run(0.6);
    expect(moth.snare).toBeUndefined();
    const f = t.foe('minion', 0, 6), by = t.foe('brute', 1.4, 6);
    t.run(0.2);
    expect(f.snare! - t.g.now).toBeGreaterThan(1.5);
    expect(by.snare! - t.g.now).toBeLessThanOrEqual(ODYSSEUS.elite);
    expect(f.mhp - f.hp).toBeCloseTo(def('odysseus', 'q').dmg);
  });
  it('quái bị trói không đi, không nhảy, vẫn đánh kẻ trong tầm', () => {
    const t = field(['warrior']), [w] = t.players, f = t.foe('minion', 0, 5);
    f.snare = t.g.now + 2;
    t.run(1);
    expect(f.z).toBeCloseTo(5, 1);
    w.m.z = 4; f.ai.next = 0; t.run(0.1);
    expect(f.ai.state).toBe('wind');
  });
  it('lợn lòi đang lao thì bị trói đứng lại', () => {
    const t = field(['odysseus']), f = t.foe('boar', 0, 10);
    f.ai.next = 0;
    t.run(3, () => { if (f.leap && t.g.now >= f.leap.t0 && !f.snare) { t.g.zone('snare', f.x, f.z, 1.6, 10, t.players[0]); t.g.zones.at(-1)!.next = 0; } });
    expect(f.snare).toBeGreaterThan(0);
  });
  it('ngựa gỗ dụ quái rồi nổ, đốt vũng dầu; không chặn đường', () => {
    const t = field(['odysseus']), [o] = t.players, f = t.foe('minion', 0, 10);
    t.g.zone('oil', 0, 8, 1.8, 10, o);
    t.press(0, BTN.R, AT(0, 8)); t.run(1);
    expect(f.lure).toBeDefined();
    expect(t.g.world.free(0, 8, MOVE.radius)).toBe(true);
    t.run(def('odysseus', 'r').dur!);
    expect(f.dead || f.hp < f.mhp).toBe(true);
    expect(t.g.zones.some((z) => z.kind === 'fire')).toBe(true);
    expect(t.events.some((e) => e.k === 'boom')).toBe(true);
  });
  it('rời phòng chơi thì bẫy và ngựa biến mất; sang phòng khác thì còn', () => {
    const t = setup(['odysseus', 'mage']), [o] = t.players;
    t.press(o, BTN.Q, AT(0, 6)); t.run(5);
    expect(t.g.zones.length).toBe(1);
    t.room.remove(o.id); t.run(0.1);
    expect(t.g.zones.length).toBe(0);
  });
  it('tên trúng gương thì gương xoay một nấc', () => {
    for (const cls of ['odysseus', 'archer'] as const) {
      const { g, p, z, t } = room(cls, 'mirrors');
      const m = g.obj(z.mirrors[0]), v = m.v;
      p.m = newMove({ x: m.x, z: m.z - 1.2 }, 0);
      g.handle(p, { t: 'in', i: [{ q: p.ack + 1, mx: 0, mz: 0, yaw: 0, b: BTN.A, ax: m.x, az: m.z }] });
      for (let k = 0; k < 20; k++) { t.clock.now += DT; t.room.tick(); }
      expect(m.v).toBe(cls === 'odysseus' ? (v + 1) % 8 : v);
    }
  });
});

describe('Táo vàng của Atalanta', () => {
  it('dụ quái nhỏ quanh chỗ rơi trong 2 giây rồi thả; xa 5 m thì không', () => {
    const t = field(['archer']), near = t.foe('minion', 2, 8), far = t.foe('minion', 9, 8);
    t.press(0, BTN.B, AT(0, 8)); t.run(0.2);
    expect(t.g.zones.map((z) => z.kind)).toEqual(['apple']);
    expect(near.lure).toMatchObject({ x: 0, z: 8 });
    expect(far.lure).toBeUndefined();
    t.run(def('archer', 'b').dur!);
    expect(near.lure!.until).toBeLessThanOrEqual(t.g.now);
    expect(t.g.zones).toEqual([]);
  });
  it('tinh nhuệ và trùm không bị dụ', () => {
    const t = field(['archer']), brute = t.foe('brute', 1, 8), king = t.foe('king', -2, 8);
    t.press(0, BTN.B, AT(0, 8)); t.run(0.6);
    expect(t.g.foeElite(brute)).toBe(true);
    expect([brute.lure, king.lure]).toEqual([undefined, undefined]);
  });
});

describe('Circe', () => {
  it('rượu thuốc làm ướt và chậm', () => {
    const t = setup(['circe']), [c] = t.players, f = t.foe('brute', 0, 8);
    t.press(c, BTN.B, AT(0, 8)); t.run(0.6);
    expect(f.wet).toBeGreaterThan(t.g.now);
    expect(f.chill).toBeGreaterThan(t.g.now);
  });
  it('hoá lợn: không đánh, đòn nặng chí mạng và trở lại; mất 30% máu cũng trở lại', () => {
    const t = setup(['circe', 'warrior']), [c, w] = t.players, f = t.foe('minion', 0, 8);
    f.hp = f.mhp = 500;
    t.press(c, BTN.Q, AT(0, 8));
    expect(f.pig! - t.g.now).toBeGreaterThan(3.5);
    t.g.hurtFoe(f, { by: w, dmg: 20, heavy: true });
    expect(f.pig).toBe(0);
    expect(500 - f.hp).toBeCloseTo(20 * 2 * 1.5);
    c.cd.q = 0; f.hp = 500;
    t.press(c, BTN.Q, AT(0, 8));
    t.g.hurtFoe(f, { by: w, dmg: 500 * CIRCE.heal });
    expect(f.pig).toBe(0);
  });
  it('tinh nhuệ lợn 1,5 giây; quái bị nhấc, hoá đá, tre kẹp thì không hoá; đang ngủ thì tỉnh thành lợn', () => {
    const t = setup(['circe']), [c] = t.players, elite = t.foe('brute', 0, 8), held = t.foe('minion', 1, 8), stone = t.foe('minion', -1, 8), pinned = t.foe('minion', 0, 9), lull = t.foe('minion', 0, 7);
    held.held = 99; stone.frozen = stone.stone = 99; pinned.ai.hold = true; lull.lull = 99;
    t.press(c, BTN.Q, AT(0, 8));
    expect(elite.pig! - t.g.now).toBeLessThanOrEqual(CIRCE.elite);
    expect([held.pig, stone.pig, pinned.pig]).toEqual([undefined, undefined, undefined]);
    expect([lull.lull, lull.pig! > 0]).toEqual([0, true]);
  });
  it('lợn chạy loạn không xuống vực, không ra khỏi phòng', () => {
    const t = field(['circe']), f = t.foe('minion', 0, 8);
    for (const [x, z, hx, hz] of [[0, 5, 5, 0.5], [0, 11, 5, 0.5], [-3, 8, 0.5, 3], [3, 8, 0.5, 3]]) t.g.floor.solids.push({ x, z, hx, hz, r: 0, low: true });
    const world = new World(t.g.floor);
    (t.g as unknown as { world: World }).world = world;
    f.pig = t.g.now + 4;
    t.run(3.9, () => { expect(world.free(f.x, f.z, f.r - 0.05)).toBe(true); });
    expect(Math.abs(f.x)).toBeLessThan(2.6);
  });
  it('bầy thú tự cắn, tính cho Circe, không đụng quái đang ngủ; Circe gục thì biến mất', () => {
    const t = setup(['circe', 'warrior']), [c] = t.players, sleeper = t.foe('minion', 0, 3), f = t.foe('brute', 0, 8);
    sleeper.lull = 1e9;
    t.press(c, BTN.R); t.run(3);
    expect(t.g.pets.map((q) => q.kind)).toEqual([0, 0, 1]);
    expect(f.hp).toBeLessThan(f.mhp);
    expect(sleeper.hp).toBe(sleeper.mhp);
    expect(c.stats.dmg).toBeGreaterThan(0);
    expect(t.msgs.get(c.id)!.some((m) => m.t === 's' && m.pets?.length === 3)).toBe(true);
    t.g.hurtPlayer(c, 9999, { pure: true }); t.run(0.1);
    expect(t.g.pets).toHaveLength(0);
    const last = t.msgs.get(c.id)!.filter((m) => m.t === 's').at(-1)!;
    expect('pets' in last).toBe(false);
  });
  it('Bầy đông thêm một sói, ở lâu hơn', () => {
    const t = setup(['circe']), [c] = t.players;
    c.boons.push('herd');
    t.press(c, BTN.R);
    expect(t.g.pets).toHaveLength(4);
    expect(t.g.pets[0].until - t.g.now).toBeGreaterThan(def('circe', 'r').dur! + CIRCE.herd - 0.2);
  });
  it('thùng hoá lợn tự đi tới phiến đá trống; cả nhóm gục thì thành thùng thường', () => {
    const t = setup(['circe'], { objs: [{ kind: 'crate', x: 0, z: 6 }, { kind: 'plate', x: 4, z: 6 }] }), [c] = t.players;
    t.press(c, BTN.Q, AT(0, 6)); t.run(3);
    expect(t.g.obj(0).x).toBeCloseTo(4, 1);
    expect(t.g.pigCrates).toHaveLength(0);
    const u = setup(['circe'], { objs: [{ kind: 'crate', x: 0, z: 6 }, { kind: 'plate', x: 9, z: 6 }] }), [d] = u.players;
    u.press(d, BTN.Q, AT(0, 6));
    expect(u.g.pigCrates).toHaveLength(1);
    u.g.hurtPlayer(d, 9999, { pure: true }); u.run(3);
    expect(u.g.pigCrates).toHaveLength(0);
    expect(u.g.obj(0).st).toBe(0);
  });
});

describe('với chương 3', () => {
  it('trùm cọp bỏ qua người đội Mũ Hades khi còn người khác, một mình thì vẫn thấy', () => {
    for (const solo of [false, true]) {
      const t = setupRun(solo ? ['perseus'] : ['perseus', 'warrior'], 3, 1, 'c3:1'), { g } = t, [p, mate] = g.players();
      const hall = g.floor.rooms.find((r) => r.boss === 'tiger')!, x = (hall.x0 + hall.x1) / 2, z = (hall.z0 + hall.z1) / 2, hits: number[] = [];
      for (const r of g.floor.rooms) if (r !== hall) g.done.add(r.id);
      for (let k = 0; k < 14 / DT; k++) {
        // Perseus đứng sát cọp, đồng đội đứng xa: thấy được thì chắc chắn bị nhắm
        const c = [...g.foes.values()].find((f) => f.kind === 'tiger');
        p.m = newMove({ x: c ? c.x + 1.5 : x, z: c ? c.z : z }); if (mate) mate.m = newMove({ x, z: z + 4 });
        for (const q of g.players()) { q.hp = q.mhp; q.invulnUntil = Infinity; }
        p.hiddenUntil = Infinity;
        t.clock.now += DT; t.room.tick();
        if (c?.leap && c.leap.t1 > t.clock.now) hits.push(dist(c.leap, p.m) < dist(c.leap, mate?.m ?? { x: 1e9, z: 0 }) ? 0 : 1);
      }
      expect(hits.length).toBeGreaterThan(0);
      if (solo) expect(hits).toContain(0);
      else expect(mate.m && [...new Set(hits)]).toEqual([1]);
    }
  });
  it('Ếch Ương bị bẫy trói thì không nhảy', () => {
    const t = setupRun(['odysseus'], 3, 1, 'c3:2'), { g } = t, p = g.players()[0], r = g.floor.rooms.find((q) => q.name === 'Khúc Lặng')!;
    for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
    const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, tick = () => { p.m = newMove({ x, z: z + 3 }); p.hp = p.mhp; t.clock.now += DT; t.room.tick(); };
    tick();
    const jumps = (snared: boolean) => {
      const f = g.spawn('frog', x, z, r.id); f.spawn = 0; f.ai.next = 0;
      let n = 0;
      for (let k = 0; k < 1.5 / DT; k++) { if (snared) f.snare = t.clock.now + 1; tick(); if (f.leap) n++; }
      f.dead = true;
      return n;
    };
    expect(jumps(true)).toBe(0);
    expect(jumps(false)).toBeGreaterThan(0);
  });
});
it('bit mới không trùng bit cũ', () => {
  for (const flags of [EF, PF]) expect(new Set(Object.values(flags)).size).toBe(Object.keys(flags).length);
  expect([EF.PIG, EF.SNARE, EF.LURED, PF.HIDDEN, PF.MIRROR, PF.SKY]).toEqual([1 << 27, 1 << 28, 1 << 29, 1 << 21, 1 << 22, 1 << 23]);
});

describe('tuyệt chiêu thành cảnh', () => {
  it('Perseus: quái trong vòng đáp chạy chậm 2 giây, không thêm sát thương; ngoài vòng và người thì không', () => {
    const t = setup(['perseus']), [p] = t.players, f = t.foe('brute', 0, 8), far = t.foe('brute', 6, 8);
    f.hp = f.mhp = 500;
    t.press(p, BTN.R, AT(0, 8)); t.run(def('perseus', 'r').dur!);
    expect(f.chill - t.g.now).toBeGreaterThan(PERSEUS.slow - 0.1);
    expect(f.chill - t.g.now).toBeLessThanOrEqual(PERSEUS.slow);
    expect(500 - f.hp).toBeCloseTo(def('perseus', 'r').dmg);
    expect(far.chill).toBe(0);
    expect(p.m.slow).toBe(0);
  });
  it('Odysseus: ngựa nổ thành nón theo hướng ngắm; quái bên và sau không trúng, dầu ngoài nón không cháy', () => {
    const t = setup(['odysseus']), [o] = t.players;
    t.press(o, BTN.R, AT(0, 6));
    t.run(def('odysseus', 'r').dur! - 0.2);
    const ahead = t.foe('brute', 0, 11), side = t.foe('brute', 4, 6), back = t.foe('brute', 0, 3);
    for (const f of [ahead, side, back]) { f.hp = f.mhp = 500; f.ai.hold = true; }
    t.g.zone('oil', -5, 6, 1, 10, o);
    t.run(0.4);
    // lửa bám thêm vài máu sau cú nổ, nên đọc đúng số của cú trúng
    expect(t.events().filter((e) => e.k === 'hit' && e.id === ahead.id).map((e) => e.k === 'hit' && e.dmg)[0]).toBe(def('odysseus', 'r').dmg);
    expect([side.hp, back.hp]).toEqual([500, 500]);
    expect(t.g.zones.map((z) => z.kind)).toEqual(['oil']);
    expect(t.events().find((e) => e.k === 'boom')).toMatchObject({ r: ODYSSEUS.cone.r, a: ODYSSEUS.cone.a });
  });
  it('Circe: sư tử báo 0,5 giây rồi cú đầu mới trúng; cú sau như cũ', () => {
    const t = setup(['circe']), [c] = t.players, f = t.foe('brute', 0, 3);
    f.hp = f.mhp = 2000;
    t.press(c, BTN.R);
    t.g.pets = t.g.pets.filter((q) => q.kind === 1);
    const lion = t.g.pets[0];
    while (!lion.leap) t.tick();
    const from = t.g.now;
    t.run(CIRCE.pounce - 0.05);
    expect(t.events().some((e) => e.k === 'pounce')).toBe(true);
    expect(f.hp).toBe(2000);
    t.run(0.1);
    expect(2000 - f.hp).toBeCloseTo(CIRCE.lion.dmg);
    expect(t.g.now - from).toBeLessThan(CIRCE.pounce + 0.1);
    t.run(CIRCE.lion.cd + 0.1);
    expect(2000 - f.hp).toBeCloseTo(CIRCE.lion.dmg * 2);
    expect(t.events().filter((e) => e.k === 'pounce').length).toBeLessThanOrEqual(1);
  });
  it('Circe: lợn trong vũng rượu của chính mình lâu thêm 1,5 giây, ngoài vũng thì không; không thêm thú', () => {
    const t = setup(['circe']), [c] = t.players, wet = t.foe('minion', 0, 8), dry = t.foe('minion', 5, 8), elite = t.foe('brute', 0.5, 8);
    t.g.zone('wine', -0.5, 8, 1.2, 10, c);
    t.press(c, BTN.Q, AT(0, 8));
    expect(wet.pig! - t.g.now).toBeCloseTo(def('circe', 'q').dur! + CIRCE.wine, 1);
    expect(elite.pig! - t.g.now).toBeCloseTo(CIRCE.elite + CIRCE.wine, 1);
    c.cd.q = 0; t.press(c, BTN.Q, AT(5, 8));
    expect(dry.pig! - t.g.now).toBeCloseTo(def('circe', 'q').dur!, 1);
    expect(t.g.pets).toHaveLength(0);
  });
});
