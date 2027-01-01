import { describe, expect, it } from 'vitest';
import { CLASSES as STATS, DT, ENEMIES, LANTERN, PUZZLE } from '../shared/config.ts';
import { CHAPTERS } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { covers, longReach, shadowSolution } from '../shared/lantern.ts';
import { BTN, EF } from '../shared/types.ts';
import type { ClassId, EnemyKind, GameEvent, ObjDef, ServerMsg, SnapPlayer, V2 } from '../shared/types.ts';
import { newMove, World } from '../shared/world.ts';
import { LAMP } from '../client/src/render/stage-lantern.ts';
import { findUse } from '../client/src/use.ts';
import { waveList } from '../server/encounters.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';

/** số của tầng này trong chương 2 */
const LIT = CHAPTERS[2].floors.findIndex((f) => f.build === 'lantern') + 1;
const CLASSES: ClassId[] = ['warrior', 'mage', 'healer', 'archer'];

/** phòng thật, vào thẳng tầng đèn (`?thu=c2:<tầng>`); quái chỉ đứng yên nếu test không cần chúng đánh */
function lamp(classes: ClassId[] = ['warrior'], o: { level?: 0 | 1 | 2 } = {}) {
  const clock = { now: 0 };
  const room = new Room('TEST', buildFloor, clock, { level: o.level ?? 1, chapter: 2 }, { seed: () => 3, force: `c2:${LIT}`, test: true } as never);
  const got: ServerMsg[] = [], events: GameEvent[] = [];
  const add = (cls: ClassId) => {
    const id = room.players.size + 1;
    const p = new Player(id, `P${id}`, 0, false, (s) => { const m = JSON.parse(s) as ServerMsg; if (id === 1) { got.push(m); if (m.t === 's') events.push(...(m.ev ?? [])); } });
    room.join(p);
    room.handle(p, { t: 'cls', c: cls });
    return p;
  };
  const players = classes.map(add);
  room.handle(players[0], { t: 'start' });
  const g = room.game;
  const tick = (n = 1) => { for (let i = 0; i < n; i++) { clock.now += DT; room.tick(); } };
  const run = (sec: number) => tick(Math.ceil(sec / DT));
  const seq = new Map<number, number>();
  const press = (p: Player, b: number, aim = { x: p.m.x, z: p.m.z + 3 }) => {
    for (const bits of [b, 0]) {
      const q = (seq.get(p.id) ?? 0) + 1;
      seq.set(p.id, q);
      room.handle(p, { t: 'in', i: [{ q, mx: 0, mz: 0, yaw: p.m.yaw, b: bits, ax: aim.x, az: aim.z }] });
      tick();
    }
  };
  const place = (p: Player, x: number, z: number, yaw = 0) => { p.m = newMove({ x, z }, yaw); };
  const obj = () => [...g.objs.values()].find((q) => q.kind === 'lantern')!;
  const hooks = () => [...g.objs.values()].filter((q) => q.kind === 'hook' && !q.v);
  const fight = () => g.floor.rooms.filter((r) => r.kind === 'fight');
  const mid = (r: { x0: number; x1: number; z0: number; z1: number }) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
  /** nhấc đèn rồi đứng ở `at` */
  const carry = (p: Player, at?: V2) => { const l = obj(); place(p, l.x + 1.2, l.z); press(p, BTN.USE); if (at) { place(p, at.x, at.z); tick(); } };
  const spawn = (kind: EnemyKind, x: number, z: number, roomId = fight()[1].id) => { const f = g.spawn(kind, x, z, roomId); f.spawn = 0; return f; };
  /** sân rước làm bãi thử: coi mọi phòng đã xong (không đợt quái nào), đèn nằm giữa sân, cả nhóm đứng cạnh đó */
  const past = () => {
    for (const r of g.floor.rooms) g.done.add(r.id);
    g.setObj(g.obj(g.floor.rooms[0].doors[0]), 0);
    g.foes.clear(); tick(2);
    const m = mid(fight()[1]), l = obj();
    l.x = m.x; l.z = m.z; g.setObj(l, 0, 0);
    players.forEach((p, i) => place(p, m.x - 3, m.z + 2 + i));
    tick(2);
  };
  return { room, g, clock, players, add, got, events, tick, run, press, place, obj, hooks, fight, mid, carry, spawn, past };
}
const snap = (got: ServerMsg[]) => got.filter((m) => m.t === 's').at(-1) as Extract<ServerMsg, { t: 's' }>;

describe('bán kính đèn', () => {
  it('nằm đất 7 m, khiêng 6 m, treo cột 9 m, và gửi xuống trong snapshot', () => {
    const t = lamp(), p = t.players[0];
    t.past();
    expect(t.g.lamp!.r).toBe(LANTERN.radius.ground);
    t.carry(p); t.tick(3);
    expect(t.g.lamp!.r).toBe(LANTERN.radius.carry);
    expect(snap(t.got).lamp![2]).toBe(LANTERN.radius.carry);
    const h = t.hooks()[0];
    t.place(p, h.x + 1, h.z);
    t.press(p, BTN.USE);
    expect([t.obj().st, t.g.lamp!.r, p.carry]).toEqual([3, LANTERN.radius.hung, -1]);
    t.press(p, BTN.USE);
    expect([t.obj().st, p.carry]).toEqual([1, t.obj().id]);
  });
  it('mỗi thiêu thân bám lấy một mét, không dưới mức tối thiểu; giết thì trả lại', () => {
    const t = lamp();
    t.past();
    const l = t.obj(), moths = [0, 1, 2, 3, 4].map((i) => t.spawn('moth', l.x + 3 + i * 0.1, l.z));
    t.run(3);
    expect(t.g.lamp!.r).toBe(LANTERN.min);
    for (const f of moths.slice(1)) t.g.hurtFoe(f, { by: null, dmg: 999 });
    t.tick(2);
    expect(t.g.lamp!.r).toBe(LANTERN.radius.ground - LANTERN.moth);
  });
});

describe('luật ánh đèn', () => {
  it('quái ngoài ánh đèn không mất máu và chậm; vào trong thì như thường; thiêu thân lúc nào cũng đánh được', () => {
    const t = lamp();
    t.past();
    const l = t.obj(), far = t.spawn('minion', l.x, l.z - 12), near = t.spawn('minion', l.x + 2, l.z), moth = t.spawn('moth', l.x, l.z - 20);
    t.tick();
    expect([far.immune, far.pace, near.immune, near.pace, moth.immune]).toEqual([true, LANTERN.darkPace, false, 1, false]);
    expect(t.g.hurtFoe(far, { by: null, dmg: 10 })).toBe(0);
    expect(t.g.hurtFoe(near, { by: null, dmg: 10 })).toBeGreaterThan(0);
    t.tick(3);
    const row = snap(t.got).e.find((e) => e[0] === far.id)!;
    expect(row[6] & EF.IMMUNE).toBeTruthy();
  });
  it('chương 1 không có đèn: chỗ nào cũng sáng, snapshot không mang đèn', () => {
    const clock = { now: 0 }, got: ServerMsg[] = [];
    const room = new Room('TEST', buildFloor, clock, { level: 1 }), p = new Player(1, 'An', 0, false, (s) => got.push(JSON.parse(s)));
    room.join(p);
    room.handle(p, { t: 'start' });
    for (let i = 0; i < 6; i++) { clock.now += DT; room.tick(); }
    expect([room.game.lamp, room.game.lit(999, 999), snap(got).lamp]).toEqual([null, true, undefined]);
  });
  it('phòng cổng: bóng đứng ngoài ánh đèn, mang đèn lại và đánh tan thì cửa mở', () => {
    const t = lamp(), p = t.players[0];
    t.tick(2);
    const shade = [...t.g.foes.values()].find((f) => f.kind === 'shade')!, gate = t.g.floor.rooms[0].doors[0];
    expect([shade.immune, t.g.obj(gate).st]).toEqual([true, 1]);
    t.carry(p, { x: shade.x + 2, z: shade.z });
    expect(shade.immune).toBe(false);
    t.run(3);
    expect(p.hp).toBe(p.mhp);
    t.g.hurtFoe(shade, { by: p, dmg: 999 });
    t.tick(3);
    expect(t.g.obj(gate).st).toBe(0);
  });
});

/** đèn đang trên sàn hay treo cột, chỗ đứng được, và nhấc lên được */
function usable(t: ReturnType<typeof lamp>, p: Player): void {
  const l = t.obj();
  expect([0, 3]).toContain(l.st);
  expect(new World(t.g.floor).free(l.x, l.z, 0.2) || l.st === 3 || l.v === 1).toBe(true);
  t.place(p, l.x + 1.2, l.z);
  t.press(p, BTN.USE);
  expect(p.carry).toBe(l.id);
}

describe('không bao giờ mất đèn', () => {
  it('class nào cũng khiêng được, và đang khiêng thì không đánh được', () => {
    for (const cls of CLASSES) {
      const t = lamp([cls]), p = t.players[0];
      t.past();
      t.carry(p);
      expect(t.obj().v, cls).toBe(p.id);
      t.events.length = 0;
      t.press(p, BTN.Q); t.tick(3);
      expect(t.events.some((e) => e.k === 'skill'), cls).toBe(false);
    }
  });
  it('thùng đứng gần hơn đèn: E vẫn nhấc đèn, nhãn cũng ghi vậy; đèn ngoài tầm với thì bốc thùng', () => {
    const t = lamp(), p = t.players[0];
    t.past();
    const l = t.obj(), crate = t.g.addObj({ kind: 'crate', x: l.x + 1.6, z: l.z, r: 0, st: 0, v: 0, room: l.room });
    const label = () => { LAMP.on = true; LAMP.r = 7; const u = findUse({ id: p.id, st: 0 } as SnapPlayer, p.m, [], t.g.objs.values(), () => ''); LAMP.on = false; return u?.obj?.id; };
    t.place(p, l.x + 2, l.z);
    expect(label()).toBe(l.id);
    t.press(p, BTN.USE);
    expect(p.carry).toBe(l.id);
    t.press(p, BTN.USE);
    l.x = crate.x - 2.5;
    t.place(p, crate.x + 0.4, crate.z);
    expect(label()).toBe(crate.id);
    t.press(p, BTN.USE);
    expect(p.carry).toBe(crate.id);
  });
  it('người khiêng gục thì đèn nằm lại tại chỗ, người khác nhấc được', () => {
    const t = lamp(['warrior', 'mage']), [a, b] = t.players;
    t.past(); t.carry(a);
    t.g.hurtPlayer(a, 9999, { pure: true });
    t.tick();
    // E cạnh người gục là cứu, nên dời họ ra xa đèn
    t.place(a, a.m.x + 6, a.m.z);
    usable(t, b);
  });
  it('người khiêng mất mạng hay rời phòng thì đèn ở lại', () => {
    for (const how of ['away', 'leave'] as const) {
      const t = lamp(['warrior', 'mage']), [a, b] = t.players;
      t.past(); t.carry(a);
      if (how === 'away') a.awaySince = t.clock.now; else t.room.remove(a.id);
      t.tick(2);
      usable(t, b);
    }
  });
  it('cả nhóm gục khi đang đánh thì đèn về ngay trong cửa phòng đó', () => {
    const t = lamp(), p = t.players[0], r = t.fight()[0];
    t.past();
    t.g.done.delete(r.id);
    t.carry(p, t.mid(r));
    t.run(0.3);
    expect(t.g.active?.id).toBe(r.id);
    t.g.hurtPlayer(p, 9999, { pure: true });
    t.run(2);
    const l = t.obj();
    expect([t.g.active, l.st, l.x > r.x0 && l.x < r.x1 && l.z > r.z0 && l.z < r.z1]).toEqual([null, 0, true]);
    usable(t, p);
  });
  it('bỏ quên 10 giây thì đèn tự về cột gần nhóm', () => {
    const t = lamp(), p = t.players[0];
    t.past();
    const h = t.hooks()[0], l = { x: t.obj().x, z: t.obj().z };
    t.place(p, h.x + 1, h.z);
    expect(Math.hypot(l.x - h.x, l.z - h.z)).toBeGreaterThan(LANTERN.near);
    t.run(LANTERN.lost - 1);
    expect([t.obj().x, t.obj().z]).toEqual([l.x, l.z]);
    t.run(1.5);
    expect([t.obj().st, t.obj().v]).toEqual([3, h.id]);
  });
  it('phòng bắt đầu đánh mà đèn ở ngoài thì đèn hiện trong phòng', () => {
    const t = lamp(), p = t.players[0], r = t.fight()[0];
    t.past();
    t.g.done.delete(r.id);
    const m = t.mid(r);
    t.place(p, m.x, m.z);
    t.run(0.3);
    const l = t.obj();
    expect([t.g.active?.id, l.x > r.x0 && l.x < r.x1 && l.z > r.z0 && l.z < r.z1]).toEqual([r.id, true]);
  });
  it('ném đèn rơi cạnh cột thì tự treo; ném chỗ trống thì nằm đất, không vỡ', () => {
    for (const near of [true, false]) {
      const t = lamp(), p = t.players[0];
      t.past();
      const h = t.hooks().filter((q) => q.room === t.fight()[1].id).at(-1)!, m = t.mid(t.fight()[1]);
      t.carry(p, m);
      const to = near ? { x: h.x + 0.6, z: h.z } : { x: m.x + 0.5, z: m.z - 2 };
      p.m.yaw = Math.atan2(to.x - p.m.x, to.z - p.m.z);
      t.press(p, BTN.A, to);
      t.run(1.2);
      expect(t.obj().st).toBe(near ? 3 : 0);
    }
  });
  it('vào lại giữa trận thấy đúng đèn: chỗ, bán kính, đang tắt', () => {
    const t = lamp(['warrior']), p = t.players[0];
    t.past(); t.carry(p);
    const late = t.add('mage'), got: ServerMsg[] = [];
    late.out = (s) => got.push(JSON.parse(s));
    t.room.resume(late);
    t.tick(3);
    const floor = got.find((m) => m.t === 'floor') as Extract<ServerMsg, { t: 'floor' }>;
    expect(floor.objs.find((o) => o[0] === t.obj().id)![1]).toBe(1);
    expect(snap(got).lamp![2]).toBe(LANTERN.radius.carry);
  });
});

/** kẻ thổi đèn đứng cách đèn nằm đất 5 m, đang gồng */
function blow(classes: ClassId[] = ['warrior']) {
  const t = lamp(classes);
  t.past();
  const l = t.obj(), f = t.spawn('blower', l.x + 5, l.z);
  f.ai.next = 0;
  t.place(t.players[0], l.x - 8, l.z);
  t.run(0.2);
  return { ...t, f, l };
}

describe('Kẻ Thổi Đèn', () => {
  it('lộ ra lúc gồng dù đứng ngoài sáng, không ai chắn thì đèn tắt rồi 4 giây tự cháy', () => {
    const t = blow();
    expect([t.f.ai.state, t.f.immune]).toEqual(['revive', false]);
    t.run(ENEMIES.blower.windup);
    expect(t.g.lamp!.r).toBe(0);
    t.tick();
    const other = t.spawn('minion', t.l.x + 1, t.l.z);
    t.tick();
    expect(other.immune).toBe(true);
    t.g.foes.delete(other.id); t.g.foes.delete(t.f.id);
    t.run(LANTERN.out - 0.5);
    expect(t.g.lamp!.r).toBe(0);
    t.run(0.6);
    expect(t.g.lamp!.r).toBe(LANTERN.radius.ground);
  });
  it('đứng chắn giữa thì đèn còn, người chắn mất ít máu', () => {
    const t = blow(), p = t.players[0];
    t.place(p, t.l.x + 2.5, t.l.z);
    t.run(ENEMIES.blower.windup);
    expect([t.g.lamp!.r, p.mhp - p.hp]).toEqual([LANTERN.radius.ground, ENEMIES.blower.dmg]);
  });
  it('dũng sĩ giơ khiên chắn thì không mất máu', () => {
    const t = blow(), p = t.players[0];
    t.place(p, t.l.x + 2.5, t.l.z, Math.PI / 2);
    for (let i = 0; i < 90; i++) { p.blocking = true; p.m.yaw = Math.PI / 2; t.tick(); p.blocking = true; }
    expect([t.g.lamp!.r, p.hp]).toEqual([LANTERN.radius.ground, p.mhp]);
  });
  it('đòn nặng ngắt được cú thổi', () => {
    const t = blow();
    t.g.hurtFoe(t.f, { by: t.players[0], dmg: 5, heavy: true });
    t.run(ENEMIES.blower.windup);
    expect(t.g.lamp!.r).toBe(LANTERN.radius.ground);
  });
  it('bấm E cạnh đèn thì châm sớm; khiêng thì 2 giây tự cháy', () => {
    const t = blow(), p = t.players[0];
    t.run(ENEMIES.blower.windup);
    t.g.foes.delete(t.f.id);
    t.place(p, t.l.x + 1.2, t.l.z);
    t.press(p, BTN.USE);
    expect([t.g.lamp!.r, p.carry]).toEqual([LANTERN.radius.ground, -1]);
    const u = blow(), q = u.players[0];
    u.run(ENEMIES.blower.windup);
    u.g.foes.delete(u.f.id);
    u.place(q, u.l.x + 1.2, u.l.z);
    u.press(q, BTN.USE); // châm
    u.press(q, BTN.USE); // nhấc
    expect(q.carry).toBe(u.obj().id);
    const v = blow(), r = v.players[0];
    v.carry(r);
    const lit = v.g.lamp!.r;
    v.run(ENEMIES.blower.windup);
    const out = v.g.lamp!.r;
    v.g.foes.delete(v.f.id);
    v.run(LANTERN.outCarried + 0.1);
    expect([lit, out, v.g.lamp!.r]).toEqual([LANTERN.radius.carry, 0, LANTERN.radius.carry]);
  });
  it('lửa của pháp sư trúng đèn thì cháy lại, băng thì không', () => {
    const t = blow(['mage']), p = t.players[0];
    t.run(ENEMIES.blower.windup);
    t.g.foes.delete(t.f.id);
    t.place(p, t.l.x - 6, t.l.z, Math.PI / 2);
    p.el = 'ice';
    t.press(p, BTN.A, { x: t.l.x, z: t.l.z });
    t.run(0.5);
    expect(t.g.lamp!.r).toBe(0);
    p.el = 'fire';
    t.press(p, BTN.A, { x: t.l.x, z: t.l.z });
    t.run(0.5);
    expect(t.g.lamp!.r).toBeGreaterThan(0);
  });
});

describe('Bóng Dài', () => {
  it('tay dài 3 m khi sát đèn, 9 m khi cách 12 m hay đèn tắt', () => {
    expect([longReach(0), longReach(6), longReach(12), longReach(30), longReach(0, false)]).toEqual([3, 6, 9, 9, 9]);
  });
  it('xa đèn thì chém tới từ 7 m, sát đèn thì phải đi lại gần', () => {
    for (const [off, hits] of [[12.5, true], [1.5, false]] as const) {
      const t = lamp(), p = t.players[0];
      t.past();
      const l = t.obj(), f = t.spawn('longarm', l.x + off, l.z);
      t.place(p, f.x - (hits ? 7 : -7), l.z);
      f.ai.next = 0;
      t.events.length = 0;
      t.tick(4);
      const tele = t.events.find((e): e is Extract<GameEvent, { k: 'tele' }> => e.k === 'tele');
      expect(tele?.shape.k === 'line', `đèn cách ${off}`).toBe(hits);
    }
  });
});

describe('một đòn không hạ được ai', () => {
  const weakest = CLASSES.reduce((a, b) => (STATS[b].hp < STATS[a].hp ? b : a));
  /** phần máu class yếu nhất mất sau đúng một đòn, ở nhóm `size` người */
  function bite(kind: 'slash' | 'sweep' | 'gust', size: number, level: 0 | 1): number {
    const t = lamp([weakest, ...CLASSES.filter((c) => c !== weakest)].slice(0, size), { level }), p = t.players[0];
    t.past();
    const l = t.obj(), f = t.spawn(kind === 'gust' ? 'blower' : 'longarm', l.x + (kind === 'gust' ? 5 : 12.5), l.z);
    f.ai.next = 0;
    for (const q of t.players.slice(1)) t.place(q, l.x - 9, l.z);
    t.place(p, kind === 'gust' ? l.x + 2.5 : f.x - (kind === 'sweep' ? 2 : 7), l.z);
    t.events.length = 0;
    t.run(ENEMIES[f.kind].windup * 1.2 + 0.05);
    // chắc là đo đúng đòn cần đo: chém là đường thẳng, quét và thổi là hình quạt
    const shapes = t.events.flatMap((e) => (e.k === 'tele' ? [e.shape.k] : []));
    expect(shapes[0], kind).toBe(kind === 'slash' ? 'line' : 'cone');
    return (p.mhp - p.hp) / p.mhp;
  }
  it('Bóng Dài chém và quét, Kẻ Thổi Đèn thổi: Vừa tối đa 70% máu, Dễ 50%, cú thổi 30%', () => {
    for (const [level, cap] of [[0, 0.5], [1, 0.7]] as const) for (const size of [1, 2, 3, 4]) for (const kind of ['slash', 'sweep', 'gust'] as const) {
      const got = bite(kind, size, level), max = kind === 'gust' ? 0.3 : cap;
      expect(got, `${kind} cỡ ${size} mức ${level}`).toBeGreaterThan(0);
      expect(got, `${kind} cỡ ${size} mức ${level}`).toBeLessThanOrEqual(max);
    }
  });
});

describe('số con quái đặc biệt', () => {
  it('theo SCALE.few thay cho hệ số đông, mức Dễ còn 0,7 và ít nhất một, bóng dài một con', () => {
    const count = (kind: EnemyKind, size: number, level: 0 | 1 | 2) => waveList({ [kind]: 2 }, size, level).length;
    expect([count('moth', 4, 1), count('minion', 4, 1), count('moth', 4, 0), waveList({ blower: 1 }, 1, 0).length, count('longarm', 4, 2)]).toEqual([4, 7, 3, 1, 1]);
  });
});

describe('bóng in cửa', () => {
  const puzzle = (seed: number) => {
    const f = buildFloor(LIT, seed, 1, 2), r = f.rooms.find((q) => q.puzzle?.kind === 'shadow')!;
    return { f, r, z: r.puzzle as Extract<NonNullable<typeof r.puzzle>, { kind: 'shadow' }> };
  };
  it('hạt nào, kiểu lật nào cũng có lời giải đứng được; 200 hạt', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { f, r, z } = puzzle(seed), { lamp: l, stand } = shadowSolution(f, z), w = new World(f), tag = `hạt ${seed}`;
      for (const p of [l, stand]) expect(w.free(p.x, p.z, 0.5) && p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1, tag).toBe(true);
      z.statues.forEach((id, i) => expect(covers(l, f.objs[id], f.objs[z.locks[i]], 0.05), tag).toBe(true));
      expect(covers(l, stand, f.objs[z.locks[2]], 0.05), tag).toBe(true);
      expect(Math.max(...z.statues.map((id) => Math.hypot(f.objs[id].x - l.x, f.objs[id].z - l.z))), tag).toBeLessThan(LANTERN.radius.ground);
    }
  });
  /** một mình: đặt đèn đúng chỗ, thùng đứng thay người ở ổ thứ ba */
  const set = (crate: boolean) => {
    const t = lamp(), p = t.players[0];
    t.past();
    const r = t.g.floor.rooms.find((q) => q.puzzle?.kind === 'shadow')!, z = r.puzzle as { kind: 'shadow'; statues: [number, number]; locks: [number, number, number] };
    const { lamp: l, stand } = shadowSolution(t.g.floor, z), m = t.mid(r);
    t.g.done.delete(r.id);
    t.place(p, m.x, m.z);
    t.run(0.3);
    expect(t.g.active?.id).toBe(r.id);
    const o = t.obj();
    o.x = l.x; o.z = l.z; t.g.setObj(o, 0, 0);
    if (crate) { const c = [...t.g.objs.values()].find((q: ObjDef) => q.kind === 'crate' && q.room === r.id)!; c.x = stand.x; c.z = stand.z; t.g.setObj(c, 0, 0); }
    t.place(p, m.x, m.z + 6);
    return { ...t, r, z };
  };
  it('một người đặt đèn và kê thùng thì giải được sau 1 giây', () => {
    const t = set(true);
    t.run(LANTERN.shadow.hold + 0.2);
    expect(t.g.done.has(t.r.id)).toBe(true);
  });
  it('thiếu bóng ở ổ thứ ba thì chỉ hai ổ sáng; gợi ý lần hai mở ổ đó', () => {
    const t = set(false);
    t.run(2);
    expect([t.g.done.has(t.r.id), ...t.z.locks.map((id) => t.g.obj(id).st)]).toEqual([false, 1, 1, 0]);
    t.run(PUZZLE.hint[1]);
    expect(t.g.done.has(t.r.id)).toBe(true);
  });
});

describe('bản đồ tầng đèn', () => {
  it('đi bộ tới được mọi phòng, đèn, cột; cửa không bị đồ chắn; dựng lại giống hệt; 200 hạt', () => {
    const STEP = 0.5, R = 0.6;
    for (let seed = 1; seed <= 200; seed++) {
      const size = 1 + (seed % 4), f = buildFloor(LIT, seed, size, 2), w = new World(f), tag = `hạt ${seed}`;
      expect(JSON.stringify(buildFloor(LIT, seed, size, 2)) === JSON.stringify(f), tag).toBe(true);
      for (const o of f.objs) if (o.kind === 'door') w.setObj([o.id, 0, 0, o.x, o.z]);
      const seen = new Set<string>(), todo = [[Math.round(f.spawn[0].x / STEP), Math.round(f.spawn[0].z / STEP)]], reach: V2[] = [];
      while (todo.length) {
        const [i, j] = todo.pop()!;
        reach.push({ x: i * STEP, z: j * STEP });
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (!seen.has(`${a},${b}`) && w.free(a * STEP, b * STEP, R)) { seen.add(`${a},${b}`); todo.push([a, b]); }
      }
      const near = (p: V2, d: number) => reach.some((q) => Math.hypot(q.x - p.x, q.z - p.z) <= d);
      for (const o of f.objs) if (['lantern', 'hook', 'stairs', 'camp', 'door', 'lock', 'crate'].includes(o.kind)) expect(near(o, 2.2), `${tag} ${o.kind} ${o.id}`).toBe(true);
      for (const r of f.rooms) {
        for (const p of r.spots ?? []) expect(near(p, 1), `${tag} chỗ hiện quái ở ${r.name}`).toBe(true);
        for (const id of r.doors) for (const p of f.props) if (!p.wall) expect(Math.hypot(p.x - f.objs[id].x, p.z - f.objs[id].z), `${tag} ${p.m} chắn cửa`).toBeGreaterThan(1.2);
      }
      expect([f.objs.filter((o) => o.kind === 'lantern').length, f.rooms.filter((r) => r.kind === 'fight').length], tag).toEqual([1, 2]);
    }
  });
});

describe('nhịp đợt quái', () => {
  it('đợt trước còn hơn một phần tư: Vừa đã cho đợt sau vào, Khó vào sớm hơn nữa, Dễ vẫn chờ', () => {
    const next = (level: 0 | 1 | 2, left: number, team: ClassId[] = ['warrior', 'mage']) => {
      const t = lamp(team, { level }), yard = t.fight()[1];
      for (const q of t.players) q.invulnUntil = Infinity;
      for (const q of t.g.floor.rooms) if (q.id < yard.id) t.g.done.add(q.id);
      const m = t.mid(yard); for (const q of t.players) t.place(q, m.x, m.z); t.run(1);
      const keep = [...t.g.foes.values()].filter((f) => f.kind === 'minion' && f.room === yard.id).slice(0, left);
      for (const f of [...t.g.foes.values()]) if (!keep.includes(f)) t.g.foes.delete(f.id);
      expect(t.g.foes.size, `mức ${level}`).toBe(left);
      t.run(2);
      return t.g.foes.size > left;
    };
    // hai người thì đợt đầu 7 con ở Vừa và Khó; Dễ phải bốn người mới đủ đông để thấy khác biệt
    expect([next(0, 3, ['warrior', 'mage', 'healer', 'archer']), next(1, 2), next(1, 4), next(2, 4)]).toEqual([false, true, false, true]);
  });
});
