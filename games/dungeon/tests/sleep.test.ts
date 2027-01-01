import { describe, expect, it } from 'vitest';
import { CLASSES, DT, ENEMIES, LEVEL, MAX_FOES, PUZZLE, SCALE, SLEEP } from '../shared/config.ts';
import { CHAPTERS } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { coneSees } from '../shared/sleep.ts';
import { BTN, EF } from '../shared/types.ts';
import type { ClassId, EnemyKind, FloorRoom, GameEvent, V2 } from '../shared/types.ts';
import { World, newMove } from '../shared/world.ts';
import { waveList } from '../server/encounters.ts';
import { setupRun } from '../tools/run.ts';
import type { Foe } from '../server/sim.ts';

/** số của tầng này trong chương 2 */
const SLEEPY = CHAPTERS[2].floors.findIndex((f) => f.build === 'sleep') + 1;
const CLASSES_ALL: ClassId[] = ['warrior', 'mage', 'healer', 'archer'];

/** Tầng Điện Ngủ thật, người do test bấm. */
function floor(classes: ClassId[] = ['warrior'], level: 0 | 1 | 2 = 1, seed = 5) {
  const t = setupRun(classes, seed, level, `c2:${SLEEPY}`, false, 2), g = t.g;
  const players = t.bots.map((b) => b.p), events: GameEvent[] = t.events;
  let q = 0;
  const room = (name: string) => g.floor.rooms.find((r) => r.name === name)!;
  const run = (sec: number, b = 0, aim?: V2, who = players) => {
    for (let i = 0; i < Math.ceil(sec / DT - 1e-6); i++) {
      for (const p of who) { const a = aim ?? { x: p.m.x, z: p.m.z + 3 }; t.room.handle(p, { t: 'in', i: [{ q: ++q, mx: 0, mz: 0, yaw: Math.atan2(a.x - p.m.x, a.z - p.m.z), b, ax: a.x, az: a.z }] }); }
      t.clock.now += DT; t.room.tick();
    }
  };
  const place = (p: (typeof players)[number], x: number, z: number) => { p.m = newMove({ x, z }); };
  const foes = (r: FloorRoom, kind?: EnemyKind) => [...g.foes.values()].filter((f) => f.room === r.id && !f.dead && (!kind || f.kind === kind));
  /** đưa cả nhóm vào phòng rồi dọn hết quái, để test tự đặt con cần thử */
  const enter = (name: string, keep: (f: Foe) => boolean = () => false, at?: V2) => {
    for (const s of g.floor.rooms) if (s.id < room(name).id && s.sleep && !g.done.has(s.id)) g.clear(s, 'clear');
    const r = room(name), c = at ?? { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    players.forEach((p, i) => place(p, c.x + i * 0.9, c.z));
    run(DT * 2);
    for (const f of foes(r)) if (!keep(f)) g.foes.delete(f.id);
    events.length = 0;
    return { r, c };
  };
  const spawn = (kind: EnemyKind, x: number, z: number, r: FloorRoom, asleep = true) => {
    const f = g.spawn(kind, x, z, r.id);
    f.spawn = 0;
    if (asleep) { f.ai.sleep = true; f.ai.hold = true; f.ai.efx = EF.SLEEP; }
    return f;
  };
  const noises = () => events.flatMap((e) => (e.k === 'noise' ? [e] : []));
  const sleep = () => g.parts.list.find((p) => p.constructor.name === 'Sleep') as unknown as { noise(x: number, z: number, r: number, key: string): void };
  let n = 0;
  const bang = (at: V2, r = 4) => sleep().noise(at.x, at.z, r, `t${++n}`);
  /** chỗ trống không vật cản quanh tâm phòng */
  const open = (r: FloorRoom): V2 => ({ x: (r.x0 + r.x1) / 2, z: r.z1 - 3 });
  return { ...t, players, events, room, run, place, foes, enter, spawn, noises, bang, open };
}
const gap = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

describe('tiếng ồn', () => {
  /** bấm một nút rồi gom mọi tiếng trong 2,5 giây */
  const press = (cls: ClassId, b: number) => {
    const t = floor([cls]), { r } = t.enter('Điện Nghìn Giường'), p = t.players[0], at = t.open(r);
    t.place(p, at.x, at.z);
    const aim = { x: at.x, z: at.z - 5 };
    t.run(DT * 2, b, aim); t.run(2.5, 0, aim);
    return { list: t.noises(), me: at, aim, ends: t.events.flatMap((e) => (e.k === 'projEnd' ? [e] : [])) };
  };
  it('chiêu cận chiến và quanh mình kêu tại chỗ người làm: đánh 4, Q 7, R 14', () => {
    for (const [cls, b, r] of [['warrior', BTN.A, 4], ['warrior', BTN.Q, 7], ['warrior', BTN.R, 14], ['healer', BTN.R, 14]] as const) {
      const { list, me } = press(cls, b);
      expect(list.map((e) => e.r), `${cls} ${b}`).toEqual([r]);
      expect(gap(list[0], me), `${cls} ${b}`).toBeLessThan(0.2);
    }
  });
  it('đạn kêu ở chỗ nó dừng, không ở chỗ bắn', () => {
    for (const cls of ['mage', 'healer', 'archer'] as const) {
      const { list, me, ends } = press(cls, BTN.A);
      expect(list.map((e) => e.r), cls).toEqual([4]);
      expect(Math.min(...ends.map((e) => gap(e, list[0]))), cls).toBeLessThan(0.05);
      expect(gap(list[0], me), cls).toBeGreaterThan(5);
    }
  });
  it('chiêu đặt vùng kêu tại điểm đặt: Q 7, R 14, bình dầu 4', () => {
    for (const [cls, b, r] of [['mage', BTN.Q, 7], ['mage', BTN.R, 14], ['archer', BTN.Q, 7], ['archer', BTN.R, 14], ['archer', BTN.B, 4]] as const) {
      const { list, aim } = press(cls, b);
      expect(list.map((e) => e.r), `${cls} ${b}`).toEqual([r]);
      expect(gap(list[0], aim), `${cls} ${b}`).toBeLessThan(0.3);
    }
  });
  it('giơ khiên, lướt, dây sáng, đổi phép và Suối lành thì êm', () => {
    for (const [cls, b] of [['warrior', BTN.B], ['warrior', BTN.DASH], ['healer', BTN.B], ['healer', BTN.Q], ['mage', BTN.B]] as const) expect(press(cls, b).list, `${cls} ${b}`).toEqual([]);
  });
  it('thùng nổ kêu 12 m', () => {
    const t = floor(), { r } = t.enter('Điện Nghìn Giường');
    t.g.ev({ k: 'boom', x: r.x0 + 3, z: r.z0 + 3, r: 3 });
    t.run(DT * 4);
    expect(t.noises().map((e) => e.r)).toEqual([12]);
  });
});

describe('kẻ đang ngủ', () => {
  const one = () => {
    const t = floor(), { r } = t.enter('Điện Nghìn Giường'), at = { x: r.x0 + 4, z: r.z1 - 4 };
    return { t, r, f: t.spawn('minion', at.x, at.z, r) };
  };
  it('một tiếng thì cựa mình, tiếng nữa trong 4 giây thì dậy', () => {
    const { t, f } = one();
    t.bang(f); t.run(0.1);
    expect([!!f.ai.sleep, !!(f.ai.efx & EF.STIR), !!f.ai.wake]).toEqual([true, true, false]);
    t.run(3); t.bang(f);
    expect(!!f.ai.wake).toBe(true);
    t.run(SLEEP.rise + 0.1);
    expect([!!f.ai.sleep, !!f.ai.hold]).toEqual([false, false]);
  });
  it('hai tiếng cách nhau 5 giây thì vẫn ngủ; ngoài tầm thì không nghe', () => {
    const { t, f } = one();
    t.bang(f); t.run(5); t.bang(f); t.run(0.2);
    expect(!!f.ai.wake).toBe(false);
    t.bang({ x: f.x + 4.3, z: f.z }); t.bang({ x: f.x + 4.3, z: f.z });
    expect(!!f.ai.wake).toBe(false);
  });
  it('đang bị lạnh thì không nghe gì', () => {
    const { t, f } = one();
    f.chill = t.g.now + 3;
    t.bang(f); t.bang(f);
    expect([!!f.ai.wake, f.ai.stir ?? 0]).toEqual([false, 0]);
  });
  it('đòn lên kẻ ngủ đau gấp đôi, còn sống thì dậy ngay', () => {
    const { t, f } = one();
    t.g.hurtFoe(f, { by: t.players[0], dmg: 10 });
    expect(f.mhp - f.hp).toBe(20);
    expect(!!f.ai.wake).toBe(true);
  });
  it('dũng sĩ chém hai nhát liền là xong một lính trước khi nó kịp đứng dậy', () => {
    const { t, f } = one(), p = t.players[0];
    t.place(p, f.x, f.z + 1.3);
    t.run(0.6, BTN.A, f);
    expect(f.dead).toBe(true);
  });
  it('gần Bà Ru thì ngủ say không nghe; bà chết thì cả đám quanh bà dậy', () => {
    const { t, r, f } = one();
    const lull = t.spawn('lull', f.x + 3, f.z, r, false), far = t.spawn('minion', f.x + 12, f.z, r);
    lull.ai.hold = true;
    t.bang(f); t.bang(f);
    expect([!!f.ai.wake, f.ai.stir ?? 0]).toEqual([false, 0]);
    t.g.hurtFoe(lull, { by: t.players[0], dmg: 999 });
    expect([!!f.ai.wake, !!far.ai.wake]).toEqual([true, false]);
  });
  it('Bà Ru đánh người lại gần bằng vòng ru làm chậm, có báo trước', () => {
    const t = floor(), { r } = t.enter('Điện Nghìn Giường'), at = t.open(r), p = t.players[0];
    const lull = t.spawn('lull', at.x, at.z - 2, r, false);
    Object.assign(lull.ai, { hold: true, next: 0 });
    t.place(p, at.x, at.z);
    t.run(0.3);
    expect(t.g.teles.map((q) => q.o.shape)).toEqual([{ k: 'circle', r: SLEEP.lull.ring }]);
    expect(p.m.slow).toBe(0);
    t.run(ENEMIES.lull.windup);
    expect(p.m.slow).toBeGreaterThan(1.5);
  });
});

describe('Mõ Canh', () => {
  /** lính canh đứng nhìn về +z, người đứng trước mặt `d` mét */
  const setup = (d = 4) => {
    const t = floor(), { r } = t.enter('Điện Nghìn Giường'), p = t.players[0];
    const x = (r.x0 + r.x1) / 2 - 1, z = r.z1 - 8;
    const w = t.spawn('watch', x, z, r, false);
    Object.assign(w.ai, { hold: true, route: [{ x, z }], i: 0, see: 0, efx: EF.CONE });
    t.run(SLEEP.grace);
    w.yaw = 0; t.place(p, x, z + d); p.invulnUntil = 1e9;
    return { t, r, w, p, x, z };
  };
  it('cột cao chặn vùng nhìn', () => {
    const f = buildFloor(SLEEPY, 3, 1, 2), r = f.rooms.find((x) => x.name === 'Điện Nghìn Giường')!, w = new World(f);
    const pillar = f.solids.find((s) => s.hx === 0.75 && s.x > r.x0 && s.x < r.x1 && s.z > r.z0 && s.z < r.z1)!;
    const eye = { x: pillar.x, z: pillar.z - 2.5 };
    expect(coneSees(w, eye, 0, { x: pillar.x, z: pillar.z + 2.5 })).toBe(false);
    expect(coneSees(w, eye, 0, { x: eye.x, z: pillar.z - 1 })).toBe(true);
  });
  it('thấy đủ 0,35 giây mới gõ mõ; người ngoài góc 60 độ thì không thấy', () => {
    const { t, w, p, x, z } = setup();
    t.run(0.3);
    expect(w.ai.drum ?? 0).toBe(0);
    t.run(0.1);
    expect(w.ai.drum).toBeGreaterThan(t.g.now);
    const b = setup();
    b.t.place(b.p, x + 4, z + 1);
    b.t.run(1);
    expect([b.w.ai.drum ?? 0, p.id]).toEqual([0, 1]);
  });
  it('gõ xong thì mọi con trong 12 m dậy, xa hơn vẫn ngủ', () => {
    const { t, r, w, x, z } = setup();
    const near = t.spawn('minion', x - 10, z - 3, r), far = t.spawn('minion', x + 13, z, r);
    t.run(0.4 + SLEEP.alarm.wind + 0.1);
    expect([!!near.ai.sleep && !near.ai.wake, !!far.ai.sleep && !far.ai.wake, !!w.ai.hold]).toEqual([false, true, false]);
  });
  it('choáng hay đòn nặng giữa lúc gõ thì hỏng', () => {
    for (const h of [{ dmg: 1, stun: 1 }, { dmg: 1, heavy: true }]) {
      const { t, r, w, x, z } = setup();
      const near = t.spawn('minion', x - 8, z - 3, r);
      t.run(0.5);
      expect(w.ai.drum).toBeGreaterThan(0);
      t.g.hurtFoe(w, { by: t.players[0], ...h });
      t.players[0].m.x += 20;
      t.run(3);
      expect([w.ai.drum, !!near.ai.wake, !!near.ai.sleep]).toEqual([0, false, true]);
    }
  });
  it('nghe tiếng thì đi tới chỗ đó ngó rồi quay về', () => {
    const { t, w, p, x, z } = setup();
    t.place(p, x - 10, z - 6);
    t.bang({ x: x + 3, z });
    t.run(2);
    expect(gap(w, { x: x + 3, z })).toBeLessThan(0.5);
    t.run(SLEEP.look + 3);
    expect(gap(w, { x, z })).toBeLessThan(0.5);
  });
});

describe('Tướng Ngủ và chìa khoá', () => {
  const at = (cls: ClassId, level: 0 | 1 | 2 = 1) => {
    const t = floor([cls], level), { r } = t.enter('Điện Nghìn Giường', (f) => f.kind === 'general' || f.kind === 'minion');
    const general = t.foes(r, 'general')[0], p = t.players[0];
    const key = [...t.g.objs.values()].find((o) => o.kind === 'key' && o.room === r.id)!;
    for (const f of t.foes(r, 'minion')) { f.x = r.x0 + 2; f.z = r.z1 - 2; }
    t.place(p, general.x + 1.3, general.z);
    return { t, r, p, general, key };
  };
  it('class nào cũng giữ E đủ lâu là trộm được; phòng xong dù chưa giết con nào, quái còn lại tan', () => {
    for (const cls of CLASSES_ALL) {
      const { t, r, p, key } = at(cls);
      t.run(1.9, BTN.USE);
      expect([key.st, t.g.done.has(r.id)], cls).toEqual([0, false]);
      expect(key.v).toBeGreaterThanOrEqual(85);
      t.run(0.2, BTN.USE);
      expect([key.st, t.g.done.has(r.id), t.foes(r).length, p.stats.kills], cls).toEqual([2, true, 0, 0]);
      for (const id of r.doors) expect(t.g.obj(id).st).toBe(0);
    }
  });
  it('mức Dễ trộm mất 1,5 giây, Vừa 2, Khó 2,5', () => {
    for (const level of [0, 1, 2] as const) {
      const { t, key } = at('warrior', level), need = [1.5, 2, 2.5][level];
      t.run(need - 0.1, BTN.USE);
      expect(key.st, `mức ${level}`).toBe(0);
      t.run(0.2, BTN.USE);
      expect(key.st, `mức ${level}`).toBe(2);
    }
  });
  it('bị đánh giữa chừng thì phải trộm lại từ đầu', () => {
    const { t, p, key } = at('mage');
    t.run(1.2, BTN.USE);
    t.g.hurtPlayer(p, 3);
    t.run(0.5, BTN.USE);
    expect(key.st).toBe(0);
    expect(key.v).toBeLessThan(40);
  });
  it('người đang trộm rời phòng thì tiến độ về 0', () => {
    const t = floor(['mage', 'warrior']), { r } = t.enter('Điện Nghìn Giường', (f) => f.kind === 'general');
    const general = t.foes(r, 'general')[0], [a, b] = t.players, key = [...t.g.objs.values()].find((o) => o.kind === 'key' && o.room === r.id)!;
    t.place(a, general.x + 1.3, general.z);
    t.run(1.5, BTN.USE, undefined, [a]);
    (t.g.host as unknown as { remove(id: number): void }).remove(a.id);
    t.place(b, general.x + 1.3, general.z);
    t.run(1.2, BTN.USE, undefined, [b]);
    expect(key.st).toBe(0);
    t.run(1, BTN.USE, undefined, [b]);
    expect(key.st).toBe(2);
  });
  it('bị đánh thức thì gầm; hạ gục thì chìa rơi, chạm vào là lấy', () => {
    const { t, r, p, general, key } = at('warrior');
    t.g.hurtFoe(general, { by: p, dmg: 5 });
    t.place(p, general.x + 8, general.z);
    t.run(SLEEP.rise + 0.1);
    expect(key.st).toBe(3);
    expect(t.g.teles.some((q) => q.o.foe === general && q.o.push === SLEEP.roar.push)).toBe(true);
    const x = general.x, z = general.z;
    t.g.hurtFoe(general, { by: p, dmg: 9999 });
    t.run(0.1);
    expect([key.st, t.g.done.has(r.id)]).toEqual([1, false]);
    t.place(p, x, z);
    t.run(0.1);
    expect([key.st, t.g.done.has(r.id)]).toEqual([2, true]);
  });
  it('phòng đầu: chạm chìa trên giá là qua', () => {
    const t = floor(), { r } = t.enter('Hành Lang Màn'), key = [...t.g.objs.values()].find((o) => o.kind === 'key' && o.room === r.id)!;
    t.place(t.players[0], key.x, key.z);
    t.run(0.1);
    expect(t.g.done.has(r.id)).toBe(true);
    // phòng kế được bày sẵn
    expect(t.foes(t.room('Điện Nghìn Giường')).length).toBeGreaterThan(5);
  });
});

describe('câu đố mượn chân lính canh', () => {
  const lure = (t: ReturnType<typeof floor>) => {
    const r = t.room('Phòng Mượn Chân'), z = r.puzzle;
    if (z?.kind !== 'lure') throw new Error('không phải lure');
    return { r, z, plates: z.plates.map((id) => t.g.obj(id)) };
  };
  it('một người class nào cũng giải được: gây tiếng ở song cho lính canh giẫm đủ ba phiến', () => {
    for (const cls of CLASSES_ALL) {
      const t = floor([cls]), { r, plates } = lure(t);
      for (const s of t.g.floor.rooms) if (s.sleep && s.id < r.id) t.g.clear(s, 'clear');
      t.players[0].invulnUntil = 1e9;
      for (let i = 0; i < 90 * 60 && !t.g.done.has(r.id); i++) t.tick();
      expect([cls, t.g.done.has(r.id), plates.map((o) => o.st)]).toEqual([cls, true, [2, 2, 2]]);
    }
  });
  it('lính canh không đánh được, đứng đủ 1,5 giây mới tính; gõ mõ thì phiến đang đếm làm lại', () => {
    const t = floor(), { plates } = lure(t), { r } = t.enter('Phòng Mượn Chân', () => true);
    const guard = t.foes(r)[0], p = t.players[0];
    t.g.hurtFoe(guard, { by: p, dmg: 999 });
    expect(guard.hp).toBe(guard.mhp);
    t.place(p, r.x0 + 1.5, r.z0 + (r.z1 - r.z0) / 2);
    guard.x = plates[0].x; guard.z = plates[0].z; guard.ai.goal = { x: guard.x, z: guard.z }; guard.ai.from = { x: guard.x, z: guard.z };
    t.run(1.2);
    expect([plates[0].st, plates[0].v > 60]).toEqual([1, true]);
    guard.ai.drum = t.g.now + 0.05;
    t.run(0.1);
    expect([plates[0].st, plates[0].v]).toEqual([1, 0]);
  });
  it('kẹt lâu: gợi ý một chỉ mũi tên, gợi ý hai coi như xong hai phiến', () => {
    const t = floor(), { plates } = lure(t);
    t.enter('Phòng Mượn Chân', () => true);
    t.players[0].invulnUntil = 1e9;
    t.run(PUZZLE.hint[0] + 0.2);
    expect(plates[0].st).toBe(3);
    t.run(PUZZLE.hint[1] - PUZZLE.hint[0] + 0.2);
    expect(plates.map((o) => o.st)).toEqual([2, 2, 3]);
  });
});

describe('Tướng Ngủ gọi lính', () => {
  /** đánh thức tướng rồi để người chơi đứng yên, bất tử, ở một góc */
  const woken = (level: 0 | 1 | 2 = 1, classes: ClassId[] = ['warrior']) => {
    const t = floor(classes, level), { r } = t.enter('Điện Nghìn Giường', (f) => f.kind === 'general');
    const general = t.foes(r, 'general')[0];
    // quái của phòng khác cũng ăn vào trần MAX_FOES
    for (const f of [...t.g.foes.values()]) if (f.room !== r.id) t.g.foes.delete(f.id);
    for (const p of t.players) p.invulnUntil = 1e12;
    t.g.hurtFoe(general, { by: t.players[0], dmg: 1 });
    t.events.length = 0;
    const called = () => t.foes(r).filter((f) => f !== general);
    return { t, r, general, called };
  };
  const wave = (n: number, size = 1, level: 0 | 1 | 2 = 1) => waveList(SLEEP.rage.waves[n], size, level).sort();

  it('gầm thì gọi một đợt, còn dưới nửa máu gọi thêm đúng một đợt nữa; lính ra nhỏ giọt, cách người ít nhất 5 m', () => {
    const { t, general, called } = woken();
    const seen = new Map<number, string>();
    let most = 0;
    /** hạ dần từng con để con đang chờ được ra */
    const drain = (sec: number) => {
      for (let i = 0; i < sec * 5; i++) {
        t.run(0.2);
        const now = called();
        for (const f of now) seen.set(f.id, f.kind);
        most = Math.max(most, now.length);
        if (i % 8 === 7 && now[0]) t.g.foes.delete(now[0].id);
      }
    };
    t.run(SLEEP.rise);
    drain(10);
    expect([...seen.values()].sort()).toEqual(wave(0));
    general.hp = general.mhp * 0.4;
    drain(16);
    expect([...seen.values()].sort()).toEqual([...wave(0), ...wave(1)].sort());
    expect(most).toBe(SLEEP.rage.alive[0]);
    const spawned = t.events.flatMap((e) => (e.k === 'spawn' ? [e] : []));
    expect(spawned.every((e) => gap(e, t.players[0].m) >= SLEEP.rage.far && t.g.world.free(e.x, e.z, 0.5))).toBe(true);
    expect(t.events.filter((e) => e.k === 'rage').length).toBe(2);
  });
  it.each([[1, 2], [2, 3], [3, 4], [4, 5]])('%i người, phòng vắng: mỗi lượt ra nhiều nhất %i lính, lượt sau cách ít nhất 1,2 giây', (size, batch) => {
    const { t } = woken(1, CLASSES_ALL.slice(0, size)), turns: { at: number; n: number }[] = [];
    for (let i = 0; i < 6 / DT; i++) {
      t.events.length = 0; t.run(DT);
      const n = t.events.filter((e) => e.k === 'spawn').length;
      if (n) turns.push({ at: t.clock.now, n });
    }
    expect(turns[0].n).toBe(batch);
    expect(Math.max(...turns.map((q) => q.n))).toBe(batch);
    expect(turns.length).toBeGreaterThan(1);
    for (let i = 1; i < turns.length; i++) expect(turns[i].at - turns[i - 1].at).toBeGreaterThanOrEqual(1.2 - 1e-6);
  });
  it('quái đang đánh đã chạm trần của mức khó thì lính gọi phải chờ', () => {
    const { t, r, general, called } = woken(0);
    const dummies = Array.from({ length: 4 }, (_, i) => t.spawn('minion', r.x0 + 2 + i, r.z1 - 2, r, false));
    t.run(SLEEP.rise + 0.1);
    general.hp = general.mhp * 0.4;
    t.run(2);
    expect(called().length).toBe(5);
    for (const f of dummies) t.g.foes.delete(f.id);
    t.run(3);
    expect(called().length).toBe(5);
    expect(called().length).toBeLessThan(wave(0, 1, 0).length + wave(1, 1, 0).length + 4);
  });
  it('hạ Tướng Ngủ thì hàng chờ bỏ, nhặt chìa là quái còn lại tan', () => {
    const { t, r, general } = woken(0);
    for (let i = 0; i < 5; i++) t.spawn('minion', r.x0 + 2 + i, r.z1 - 2, r, false);
    t.run(SLEEP.rise + 0.4);
    t.g.hurtFoe(general, { by: t.players[0], dmg: 9999 });
    for (const f of t.foes(r)) t.g.foes.delete(f.id);
    t.run(3);
    expect(t.foes(r).length).toBe(0);
    const key = [...t.g.objs.values()].find((o) => o.kind === 'key' && o.room === r.id)!;
    t.place(t.players[0], key.x, key.z);
    t.run(0.2);
    expect([t.g.done.has(r.id), t.foes(r).length]).toEqual([true, 0]);
  });
  it('cả nhóm gục: lính đã gọi biến mất, vào lại thì tướng ngủ, không ai được gọi', () => {
    const { t, r } = woken();
    const before = 1;
    t.run(SLEEP.rise + 0.4);
    expect(t.foes(r).length).toBeGreaterThan(before);
    t.players[0].invulnUntil = 0;
    t.g.hurtPlayer(t.players[0], 9999, { pure: true });
    t.run(3);
    t.events.length = 0;
    expect(t.foes(r, 'general')[0].ai.sleep).toBe(true);
    t.run(3);
    expect(t.events.filter((e) => e.k === 'spawn' || e.k === 'rage')).toEqual([]);
  });
});

describe('cả tầng', () => {
  it('không đòn nào của quái mới quá 70% máu pháp sư ở Vừa, 50% ở Dễ, ở mọi cỡ nhóm', () => {
    const hits = [ENEMIES.watch.dmg, ENEMIES.lull.dmg, ENEMIES.general.dmg, ENEMIES.general.dmg * SLEEP.slam.mul, SLEEP.roar.dmg];
    const worst = (level: 0 | 1) => Math.max(...hits) * LEVEL.dmg[level] * Math.max(...SCALE.dmg);
    expect(worst(1)).toBeLessThanOrEqual(CLASSES.mage.hp * 0.7);
    expect(worst(0)).toBeLessThanOrEqual(CLASSES.mage.hp * 0.5);
  });
  it('quái đặc biệt (few) trong đợt: đông người thêm ít, Dễ bớt 30%', () => {
    const count = (size: number, level: 0 | 1 | 2) => waveList({ lull: 2 }, size, level).length;
    expect([count(1, 1), count(4, 1), count(4, 0), count(1, 0)]).toEqual([2, 4, 3, 1]);
  });
  it('cả nhóm gục: quái ngủ lại, lính canh và chìa về chỗ cũ', () => {
    const t = floor(), { r } = t.enter('Điện Nghìn Giường', () => true), p = t.players[0];
    const before = t.foes(r).length, key = [...t.g.objs.values()].find((o) => o.kind === 'key' && o.room === r.id)!;
    for (const f of t.foes(r)) t.g.hurtFoe(f, { by: p, dmg: 1 });
    t.run(1);
    t.g.foes.delete(t.foes(r, 'minion')[0].id);
    t.g.setObj(key, 3);
    p.invulnUntil = 0;
    t.g.hurtPlayer(p, 9999, { pure: true });
    t.run(3);
    const after = t.foes(r);
    expect([t.g.active, after.length, key.st]).toEqual([null, before, 0]);
    expect(after.every((f) => f.hp === f.mhp && f.ai.ward && (f.kind === 'watch' || f.kind === 'lull' || f.ai.sleep))).toBe(true);
  });
  it('đông người thì thêm kẻ ngủ nhưng không thêm lính canh đi tuần', () => {
    const count = (classes: ClassId[]) => {
      const t = floor(classes), { r } = t.enter('Long Sàng', () => true), all = t.foes(r), watch = all.filter((f) => f.kind === 'watch').length;
      return { watch, rest: all.length - watch };
    };
    const one = count(['warrior']), four = count(['warrior', 'mage', 'healer', 'archer']);
    expect(four.watch).toBe(one.watch);
    expect(four.rest).toBeGreaterThan(one.rest);
  });
  it('nối lại giữa phòng ngủ: tin tầng cho biết phòng đang diễn và trạng thái chìa', () => {
    const t = floor(), { r } = t.enter('Điện Nghìn Giường', () => true), p = t.players[0], sent: string[] = [];
    p.out = (m) => sent.push(m);
    t.g.resend(p);
    const m = sent.map((x) => JSON.parse(x)).find((x) => x.t === 'floor');
    const key = [...t.g.objs.values()].find((o) => o.kind === 'key' && o.room === r.id)!;
    expect([m.active, m.objs.find((o: number[]) => o[0] === key.id)?.[1]]).toEqual([r.id, 0]);
  });
  it('chưa vào phòng thì không đụng được quái trong đó', () => {
    const t = floor(), r = t.room('Hành Lang Màn'), f = t.foes(r, 'minion')[0];
    t.g.hurtFoe(f, { by: t.players[0], dmg: 999 });
    expect([f.hp, !!f.ai.wake]).toEqual([f.mhp, false]);
  });
  it('đánh thức cả điện thì bot vẫn thắng được', () => {
    for (const size of [1, 4]) {
      const t = floor(CLASSES_ALL.slice(0, size), 1, 11), r = t.room('Điện Nghìn Giường');
      t.enter('Điện Nghìn Giường', () => true);
      const sleep = t.g.parts.list.find((p) => p.constructor.name === 'Sleep') as unknown as { wake(f: Foe): void };
      for (const f of t.foes(r)) { sleep.wake(f); if (f.kind === 'watch') f.ai.hold = false; }
      for (let i = 0; i < 240 * 60 && !t.g.done.has(r.id); i++) t.tick();
      expect([size, t.g.done.has(r.id), t.g.souls]).toEqual([size, true, 3]);
    }
  });
  it('cụm ngủ cách nhau ít nhất 4,5 m, mỗi phòng không quá 20 con, mỗi phòng đúng một chìa; 200 hạt', () => {
    for (let seed = 1; seed <= 200; seed++) for (const r of buildFloor(SLEEPY, seed, 4, 2).rooms) {
      if (!r.sleep) continue;
      const g = r.sleep.groups;
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) expect(gap(g[i], g[j])).toBeGreaterThanOrEqual(4.5);
      expect(g.filter((x) => x.kinds.includes('general')).length).toBeLessThanOrEqual(1);
    }
    for (const level of [0, 1, 2] as const) for (let size = 1; size <= 4; size++) {
      const t = floor(CLASSES_ALL.slice(0, size), level);
      for (const r of t.g.floor.rooms.filter((x) => x.sleep)) {
        const list = t.foes(r);
        expect(list.length, r.name).toBeGreaterThan(0);
        expect(list.length).toBeLessThanOrEqual(SLEEP.max);
        expect(t.g.foes.size).toBeLessThanOrEqual(MAX_FOES);
        expect([...t.g.objs.values()].filter((o) => o.kind === 'key' && o.room === r.id).length).toBe(1);
        t.g.clear(r, 'clear');
        for (const f of list) t.g.foes.delete(f.id);
        (t.g.parts.list.find((p) => p.constructor.name === 'Sleep') as unknown as { cleared(r: FloorRoom): void }).cleared(r);
      }
    }
  });
});
