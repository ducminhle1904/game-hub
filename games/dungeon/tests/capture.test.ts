import { describe, expect, it } from 'vitest';
import { DT, MAX_FOES } from '../shared/config.ts';
import { BLIND, COFFIN } from '../shared/tricks.ts';
import { BTN, PF } from '../shared/types.ts';
import type { ClassId, FloorData, GameEvent } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import { Capture } from '../server/tricks/capture.ts';
import { Coffin } from '../server/tricks/coffin.ts';
import { Director } from '../server/tricks/director.ts';
import { fakeFloor } from './fixture.ts';

function floor(n: number, seed: number, size: number): FloorData {
  const f = fakeFloor(n, seed, size, [
    { kind: 'door', x: 60, z: 10, st: 1, room: 1 },
    { kind: 'gate', x: 55, z: 25, room: 2 }, { kind: 'gate', x: 60, z: 27, room: 2 }, { kind: 'gate', x: 65, z: 25, room: 2 },
  ]);
  f.rooms.push({ id: 1, kind: 'cell', name: 'Giam', x0: 50, z0: -10, x1: 70, z1: 10, doors: [0], realm: 1 },
    { id: 2, kind: 'maze', name: 'Mê lộ', x0: 50, z0: 12, x1: 70, z1: 30, doors: [], realm: 1 });
  f.pockets.cell = { realm: 1, room: 1, maze: 2, at: { x: 60, z: 0 }, door: 0, mazeAt: { x: 60, z: 18 }, gates: [1, 2, 3] };
  f.bounds = { x0: -30, z0: -30, x1: 80, z1: 40 };
  return f;
}

function make(classes: ClassId[] = ['warrior', 'mage'], build = floor) {
  const clock = { now: 0 }, events: GameEvent[] = [];
  const room = new Room('TEST', build, clock, { level: 1 }, { seed: () => 3 });
  const players = classes.map((c, i) => {
    const p = new Player(i + 1, `P${i + 1}`, 0, false, (s) => { const m = JSON.parse(s); if (m.t === 's' && !i) events.push(...(m.ev ?? [])); });
    room.join(p); room.handle(p, { t: 'cls', c });
    return p;
  });
  room.handle(players[0], { t: 'start' });
  const g = room.game;
  g.memo.seen.push('mimic'); // không để kẻ giả dạng chen vào
  g.parts.list = g.parts.list.filter((x) => !(x instanceof Director));
  const capture = g.parts.list.find((x) => x instanceof Capture) as Capture, coffin = g.parts.list.find((x) => x instanceof Coffin) as Coffin;
  const tick = () => { clock.now += DT; room.tick(); };
  const run = (sec: number) => { for (let i = 0; i < Math.ceil(sec / DT); i++) tick(); };
  /** chạy tới khi đúng, quá `max` giây thì hỏng */
  const until = (ok: () => boolean, max = 80) => { for (let i = 0; i < max / DT && !ok(); i++) tick(); expect(ok()).toBe(true); };
  run(0.2);
  const r = g.floor.rooms[0];
  expect(g.active).toBe(r);
  const to = (p: Player, x: number, z: number) => { p.m = newMove({ x, z }); };
  const has = (k: GameEvent['k']) => events.filter((e) => e.k === k) as any[];
  const start = () => { capture.start(r); return capture.victim!; };
  const arrive = () => { const p = start(); until(() => capture.phase === 'cell'); run(0.1); return p; };
  const killPack = () => { for (const f of g.foes.values()) if (f.room === 1) g.hurtFoe(f, { by: players[0], dmg: 9999 }); run(0.1); };
  const toMaze = () => { const p = arrive(); killPack(); killPack(); expect(g.obj(0).st).toBe(0); to(p, 60, 18); run(0.1); expect(capture.phase).toBe('maze'); return p; };
  const step = (p: Player, id: number) => { const o = g.obj(id); to(p, o.x, o.z); tick(); };
  const clean = (p: Player) => {
    expect([p.realm, p.mind.hold, p.mind.sight, capture.on]).toEqual([0, '', 0, false]);
    expect([...g.foes.values()].filter((f) => f.room === 1 && !f.dead)).toEqual([]);
    expect([1, 2, 3].map((i) => g.obj(i).st)).toEqual([0, 0, 0]);
  };
  const press = (p: Player, b: number) => {
    for (const v of [b, 0]) { room.handle(p, { t: 'in', i: [{ q: p.lastQ + 1, mx: 0, mz: 0, yaw: 0, b: v, ax: p.m.x, az: p.m.z + 1 }] }); tick(); }
  };
  return { room, g, clock, players, capture, coffin, events, tick, run, until, to, has, start, arrive, toMaze, killPack, step, clean, press, r };
}
const mateOf = (t: ReturnType<typeof make>, p: Player) => t.players.find((q) => q !== p)!;

describe('Bịt Mắt', () => {
  it('đủ vòng: chuông, dắt, đánh, mê lộ ngược tiếng, về có Mắt Đêm', () => {
    const t = make(), p = t.start();
    expect(t.capture.can(t.r)).toBe(false);
    t.run(BLIND.warn - 0.2);
    expect([p.realm, p.mind.hold]).toEqual([0, '']);
    t.until(() => t.capture.phase === 'cell');
    expect([p.realm, p.mind.sight]).toEqual([1, BLIND.sight]);
    const heard = [...t.capture.cues];
    expect(new Set(heard).size).toBe(3);
    t.run(0.1);
    const n = [...t.g.foes.values()].length;
    t.killPack();
    expect(p.mind.sight).toBeCloseTo(BLIND.sight + n * BLIND.perKill);
    expect([...t.g.foes.values()].filter((f) => f.kind === 'shooter')).toHaveLength(1);
    t.killPack();
    t.to(p, 60, 18); t.run(0.1);
    for (let k = 0; k < 3; k++) {
      expect(p.mind.left).toBe(3 - k);
      expect(t.g.obj(t.capture.rightGate()).v).toBe(heard[2 - k]);
      t.step(p, t.capture.rightGate());
    }
    t.run(0.1);
    t.clean(p);
    expect(p.fx & PF.EYE).toBeTruthy();
    expect(t.has('back').at(-1).how).toBe('free');
  });
  it('phòng chính đang đầy quái: chỗ trống tiếp theo dành cho phòng giam', () => {
    const t = make(['warrior', 'mage'], (n, seed, size) => { const f = floor(n, seed, size); f.rooms[0].waves = [{ minion: 80 }]; return f; });
    const safe = () => { for (const q of t.players) q.invulnUntil = 1e9; };
    safe();
    expect(t.g.foes.size).toBe(MAX_FOES);
    t.start();
    t.until(() => (safe(), t.capture.phase === 'cell'));
    let next = t.clock.now, most = 0;
    const since = t.clock.now, inCell = () => [...t.g.foes.values()].some((f) => f.room === 1);
    while (!inCell() && t.clock.now < since + 20) {
      // cả nhóm hạ mỗi 2 giây một con ở phòng chính
      if (t.clock.now >= next) { next += 2; const f = [...t.g.foes.values()].find((x) => x.room === 0)!; t.g.hurtFoe(f, { by: t.players[0], dmg: 9999 }); }
      safe(); t.tick();
      most = Math.max(most, t.g.foes.size);
    }
    expect(t.clock.now - since).toBeLessThan(5);
    expect(most).toBeLessThanOrEqual(MAX_FOES);
  });
  it('sai cổng: mất máu, làm lại đúng lượt; đồng đội bấm G chỉ cổng', () => {
    const t = make(), p = t.toMaze(), hp = p.hp, right = t.capture.rightGate();
    t.step(p, [1, 2, 3].find((i) => i !== right)!);
    expect([p.mind.left, p.hp < hp, t.capture.passed]).toEqual([3, true, 0]);
    t.room.handle(mateOf(t, p), { t: 'mark', x: 0, z: 0, e: 0 });
    t.run(0.1);
    expect(t.g.obj(t.capture.rightGate()).st).toBe(2);
    t.run(BLIND.guide);
    expect(t.g.obj(t.capture.rightGate()).st).toBe(1);
  });
  it('hết giờ: cổng đúng tự sáng rồi được thả, không thưởng', () => {
    const t = make(), p = t.toMaze();
    t.run(BLIND.help);
    expect(t.g.obj(t.capture.rightGate()).st).toBe(2);
    t.until(() => !t.capture.on, BLIND.limit);
    t.run(0.1);
    t.clean(p);
    expect([t.has('back').at(-1).how, p.fx & PF.EYE]).toEqual(['late', 0]);
  });
  it('gục trong phòng giam thì vào quan tài', () => {
    const t = make(), p = t.arrive();
    t.g.hurtPlayer(p, 9999, { pure: true });
    expect([p.life, p.mind.hold, p.realm, t.coffin.on, t.capture.on]).toEqual(['up', 'coffin', 0, true, false]);
  });
  it('gục mà không còn ai đứng: về với 40% máu', () => {
    const t = make(), p = t.arrive(), q = mateOf(t, p);
    t.g.hurtPlayer(q, 9999, { pure: true });
    t.g.hurtPlayer(p, 9999, { pure: true });
    t.run(2);
    expect([p.life, p.hp, p.realm, t.coffin.on, t.g.souls]).toEqual(['up', Math.round(p.mhp * 0.4), 0, false, 3]);
  });
  it.each(['led', 'cell'] as const)('rớt mạng lúc %s: dọn sạch', (phase) => {
    const t = make(), p = t.start();
    t.until(() => t.capture.phase === phase);
    p.awaySince = 1; t.run(0.1);
    t.clean(p);
  });
  it('rời hẳn phòng chơi giữa chừng: dọn phòng giam', () => {
    const t = make(), p = t.arrive();
    t.room.remove(p.id); t.run(0.1);
    expect([t.capture.on, [...t.g.foes.values()].filter((f) => f.room === 1).length]).toEqual([false, 0]);
  });
  it('cả nhóm gục giữa chừng (wipe): mọi người về, không còn gì', () => {
    const t = make(), p = t.arrive();
    for (const part of t.g.parts.list) part.wiped?.();
    p.freshen(); t.run(0.1);
    t.clean(p);
  });
  it('một mình: cõi chung trống vẫn chờ, không wipe, không sinh thêm đợt', () => {
    const t = make(['warrior']);
    t.r.waves = [{ minion: 2 }, { minion: 2 }];
    t.run(0.1);
    const main = () => [...t.g.foes.values()].filter((f) => f.room === 0).length, before = main();
    const p = t.start();
    p.invulnUntil = 1e9;
    t.until(() => t.capture.phase === 'cell');
    t.run(10);
    expect([main(), t.g.souls, t.g.active?.id, p.realm]).toEqual([before, 3, 0, 1]);
  });
  it('nạn nhân gục hoặc phòng xong trước khi bị kéo thì huỷ', () => {
    const t = make(), p = t.start();
    t.g.clear(t.r, 'clear'); t.run(0.1);
    expect([t.capture.on, p.realm]).toEqual([false, 0]);
  });
});

describe('Quan tài sống', () => {
  const locked = (classes?: ClassId[]) => {
    const t = make(classes);
    t.coffin.start(t.r);
    const p = t.coffin.victim!;
    t.until(() => p.mind.hold === 'coffin');
    const full = t.g.obj(p.mind.obj), empty = t.coffin.boxes.find((o) => o !== full)!;
    const smash = (o: typeof full) => { for (let i = 0; i < 3; i++) t.coffin.struck(o); };
    return { ...t, p, full, empty, smash };
  };
  it('phòng đang đầy quái: đập nhầm không làm vượt giới hạn quái', () => {
    const t = locked();
    while (t.g.foes.size < MAX_FOES - 1) t.g.spawn('minion', 0, 0, t.r.id);
    t.smash(t.empty);
    expect([t.g.foes.size, t.empty.st]).toEqual([MAX_FOES, 1]);
  });
  it('bốn quan tài cách nhau, gõ nắp, đập đúng thì ra với nửa máu', () => {
    const t = locked(), boxes = [...t.coffin.boxes];
    expect(boxes).toHaveLength(COFFIN.count);
    for (const a of boxes) for (const b of boxes) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2);
    t.press(t.p, BTN.A); t.run(0.1);
    expect([t.coffin.knocked, t.has('knock').length]).toEqual([t.full.id, 1]);
    t.smash(t.full);
    expect([t.p.mind.hold, t.p.hp, t.coffin.on]).toEqual(['', Math.round(t.p.mhp * COFFIN.backHp), false]);
    expect(boxes.map((o) => o.st).sort()).toEqual([1, 2, 2, 2]);
  });
  it('đập nhầm thì ra lính', () => {
    const t = locked();
    t.smash(t.empty);
    expect([t.g.foes.size, t.empty.st, t.coffin.on]).toEqual([COFFIN.minions, 1, true]);
  });
  it('hết giờ hoặc phòng sạch thì tự bật nắp', () => {
    const a = locked();
    a.until(() => !a.coffin.on, COFFIN.limit + 1);
    a.run(0.1);
    expect([a.p.mind.hold, a.has('back').at(-1).how]).toEqual(['', 'late']);
    const b = locked();
    b.g.clear(b.r, 'clear'); b.run(0.1);
    expect([b.p.mind.hold, b.coffin.on]).toEqual(['', false]);
  });
  it('đồng đội rớt mạng thì bật nắp, không wipe', () => {
    const t = locked();
    mateOf(t, t.p).awaySince = 1; t.run(3);
    expect([t.p.mind.hold, t.g.souls]).toEqual(['', 3]);
  });
  it('cả nhóm gục thì wipe và dọn quan tài', () => {
    const t = locked();
    t.g.hurtPlayer(mateOf(t, t.p), 9999, { pure: true });
    t.run(2);
    expect([t.g.souls, t.p.mind.hold, t.coffin.on, t.full.st, t.empty.st]).toEqual([2, '', false, 2, 2]);
  });
  it('một mình thì không nhốt', () => {
    const t = make(['warrior']);
    expect([t.coffin.can(t.r), t.coffin.lock(t.players[0])]).toEqual([false, false]);
  });
});
