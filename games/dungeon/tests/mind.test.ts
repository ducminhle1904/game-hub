// Các trò làm nghi ngờ: kẻ giả dạng, ảo giác riêng, mù câm điếc, lời thì thầm.
import { describe, expect, it } from 'vitest';
import { CLASSES, DT, SOULS } from '../shared/config.ts';
import { ILLUSION, MIMIC, SENSES, WHISPER } from '../shared/tricks.ts';
import { BTN, ENEMY_KINDS, PF } from '../shared/types.ts';
import type { ClassId, GameEvent, ServerMsg, TrickId } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import { pool } from '../server/draft.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import type { Trick } from '../server/sim.ts';
import type { Mimic } from '../server/tricks/mimic.ts';
import { setupRun } from '../tools/run.ts';
import { fakeFloor } from './fixture.ts';

/** Phòng thử dùng đủ các bộ phận thật; người đứng cách nhau cho khỏi chạm. */
function setup(classes: ClassId[], force = '') {
  const clock = { now: 0 };
  const room = new Room('TEST', (n, seed, size) => fakeFloor(n, seed, size), clock, { level: 1 }, { seed: () => 7, force });
  const got = new Map<number, ServerMsg[]>();
  const players = classes.map((c, i) => {
    const msgs: ServerMsg[] = [];
    got.set(i + 1, msgs);
    const p = new Player(i + 1, `P${i + 1}`, 0, false, (s) => msgs.push(JSON.parse(s)));
    room.join(p);
    room.handle(p, { t: 'cls', c });
    return p;
  });
  room.handle(players[0], { t: 'start' });
  const g = room.game;
  const run = (sec: number) => { for (let i = 0; i < Math.ceil(sec / DT); i++) { clock.now += DT; room.tick(); } };
  const place = (p: Player, x: number, z: number, yaw = 0) => { p.m = newMove({ x, z }, yaw); };
  const spread = () => players.forEach((p, i) => place(p, i * 4, 0));
  const trick = <T extends Trick = Trick>(id: TrickId) => g.parts.list.find((q) => (q as Trick).id === id) as unknown as T;
  const last = <K extends ServerMsg['t']>(p: Player, t: K) => got.get(p.id)!.filter((m): m is Extract<ServerMsg, { t: K }> => m.t === t).at(-1)!;
  const events = <K extends GameEvent['k']>(p: Player, k: K) => got.get(p.id)!.flatMap((m) => (m.t === 's' ? m.ev ?? [] : [])).filter((e): e is Extract<GameEvent, { k: K }> => e.k === k);
  const begin = (id: TrickId) => { spread(); run(0.1); trick(id).start(g.active!); run(0.1); };
  let q = 0;
  const hold = (p: Player, b: number, sec: number) => { for (let t = 0; t < sec; t += DT) { room.handle(p, { t: 'in', i: [{ q: ++q, mx: 0, mz: 0, yaw: p.m.yaw, b, ax: p.m.x, az: p.m.z + 3 }] }); run(DT); } };
  return { room, g, players, run, place, spread, trick, last, events, begin, hold };
}

describe('kẻ giả dạng', () => {
  const start = () => {
    const t = setup(['warrior', 'mage', 'archer']);
    t.begin('mimic');
    const real = t.players.find((p) => p.mind.hold === 'glass')!;
    const others = t.players.filter((p) => p !== real), fake = t.g.fakes.get(real.id)!;
    const glass = t.g.obj(real.mind.obj);
    const freed = () => {
      expect(t.g.fakes.size).toBe(0);
      expect(real.mind.hold).toBe('');
      expect(glass.st).toBe(2);
      expect(t.trick('mimic').on).toBe(false);
    };
    return { ...t, real, others, fake, glass, freed };
  };

  it('người khác thấy con giả thay người thật, người thật thấy nó là quái', () => {
    const t = start();
    t.run(0.1);
    const seen = t.last(t.others[0], 's'), mine = t.last(t.real, 's');
    const masked = seen.p.find((p) => p.id === t.real.id)!;
    expect(masked.st & PF.FAKE).toBeTruthy();
    expect(masked.st & PF.STUCK).toBeFalsy();
    expect(masked.x).toBeCloseTo(t.fake.x, 0);
    expect(seen.e.some((e) => e[0] === t.fake.id)).toBe(false);
    expect(mine.e.some((e) => e[0] === t.fake.id && ENEMY_KINDS[e[1]] === 'mimic')).toBe(true);
    expect(mine.p.find((p) => p.id === t.real.id)!.ho).toBe('glass');
    expect(t.events(t.others[0], 'back')).toHaveLength(1);
    expect(t.events(t.real, 'back')).toHaveLength(0);
  });
  it('nối lại được gửi mind', () => {
    const t = start();
    t.room.resume(t.real);
    expect(t.last(t.real, 'mind').m).toMatchObject({ hold: 'glass', obj: t.glass.id });
  });
  it('trúng đòn thì lộ', () => {
    const t = start();
    t.g.hurtFoe(t.fake, { by: t.others[0], dmg: 5 });
    t.run(0.1);
    t.freed();
    expect(t.events(t.real, 'unmask')[0]).toMatchObject({ id: t.fake.id, pid: t.real.id, by: t.others[0].id });
    expect(t.events(t.real, 'back')[0].how).toBe('saved');
    expect(t.g.foes.has(t.fake.id)).toBe(true);
  });
  it('giữ E ở gương đủ lâu thì cứu được', () => {
    const t = start(), [a] = t.others;
    t.place(a, t.glass.x + 0.5, t.glass.z);
    t.hold(a, BTN.USE, MIMIC.hold / 2);
    expect(t.real.mind.hold).toBe('glass');
    t.hold(a, BTN.USE, MIMIC.hold);
    t.freed();
  });
  it('hết kiên nhẫn thì đánh lén có báo trước, không hạ được người đầy máu', () => {
    const t = start();
    for (let i = 0; i < 300 && t.g.fakes.size; i++) t.run(0.1);
    t.freed();
    const tele = t.events(t.real, 'tele').find((e) => e.shape.k === 'cone' && e.shape.r === 2.1)!;
    expect(tele.t1 - tele.t0).toBeGreaterThanOrEqual(0.5);
    for (const p of t.others) expect(p.life).toBe('up');
  });
  it('gục cả nhóm thì dọn sạch', () => {
    const t = start();
    for (const p of t.others) t.g.hurtPlayer(p, 999, { pure: true });
    t.run(2);
    expect(t.g.souls).toBe(SOULS.start - 1);
    t.freed();
    expect(t.g.foes.has(t.fake.id)).toBe(false);
    expect(t.last(t.real, 'mind').m.hold).toBe('');
  });
  it('người thật rời phòng thì con giả biến mất', () => {
    const t = start();
    t.room.remove(t.real.id);
    expect(t.g.fakes.size).toBe(0);
    expect(t.g.foes.has(t.fake.id)).toBe(false);
    expect(t.glass.st).toBe(2);
  });
  it('swap: một mình hay đã ra rồi thì thôi', () => {
    const solo = setup(['warrior'], 'mimic');
    solo.run(0.1);
    expect(solo.trick<Mimic>('mimic').swap(solo.players[0])).toBe(false);
    const t = setup(['warrior', 'mage'], 'mimic');
    t.spread(); t.run(0.1);
    expect(t.trick<Mimic>('mimic').swap(t.players[0])).toBe(true);
    t.g.hurtFoe(t.g.fakes.get(1)!, { by: t.players[1], dmg: 1 });
    expect(t.trick<Mimic>('mimic').swap(t.players[0])).toBe(false);
  });
});

describe('ảo giác riêng', () => {
  const start = (classes: ClassId[] = ['archer', 'mage']) => {
    const t = setup(classes);
    t.begin('illusion');
    const victim = t.players.find((p) => p.fx & PF.DREAM)!;
    const list = () => t.g.dreams.get(victim.id)!;
    const gone = () => { expect(t.g.dreams.size).toBe(0); expect(victim.fx & PF.DREAM).toBe(0); expect(t.trick('illusion').on).toBe(false); };
    return { ...t, victim, list, gone };
  };
  it('chỉ người bị chọn thấy, id âm, không mất máu', () => {
    const t = start(), mate = t.players.find((p) => p !== t.victim)!;
    t.place(mate, 18, 18);
    t.run(6);
    expect(t.list()).toHaveLength(ILLUSION.count);
    expect(t.last(t.victim, 's').e.filter((e) => e[0] < 0)).toHaveLength(ILLUSION.count);
    expect(t.last(mate, 's').e).toHaveLength(0);
    expect(t.events(t.victim, 'eatk').length).toBeGreaterThan(0);
    expect(t.events(mate, 'eatk')).toHaveLength(0);
    expect(t.events(t.victim, 'tele')).toHaveLength(0);
    expect(t.victim.hp).toBe(t.victim.mhp);
  });
  it('đánh trúng hoặc đồng đội tới gần thì tan, 4 giây mọc lại, hết giờ thì thôi', () => {
    const t = start(['archer']), p = t.victim, f = t.list()[0];
    p.m.yaw = Math.atan2(f.x - p.m.x, f.z - p.m.z);
    t.hold(p, BTN.A, 2 * DT);
    expect(t.list()).toHaveLength(ILLUSION.count - 1);
    t.run(0.1);
    expect(t.events(p, 'puff')).toHaveLength(1);
    t.run(4);
    expect(t.list()).toHaveLength(ILLUSION.count);
    t.run(ILLUSION.dur);
    t.gone();
    const two = start(), mate = two.players.find((q) => q !== two.victim)!, d = two.list()[0];
    two.place(mate, d.x, d.z);
    two.run(DT);
    expect(two.list().length).toBeLessThan(ILLUSION.count);
  });
  it('gục cả nhóm, xong phòng, rời phòng thì dọn', () => {
    const a = start();
    for (const p of a.players) a.g.hurtPlayer(p, 999, { pure: true });
    a.run(2); a.gone();
    const b = start();
    b.g.clear(b.g.active!, 'clear'); b.gone();
    const c = start();
    c.room.remove(c.victim.id);
    expect(c.g.dreams.size).toBe(0);
    expect(c.trick('illusion').on).toBe(false);
  });
});

describe('mù, câm, điếc', () => {
  const bits = (p: Player) => p.fx & (PF.BLIND | PF.MUTE | PF.DEAF);
  const start = (classes: ClassId[] = ['warrior', 'mage', 'archer', 'healer']) => { const t = setup(classes); t.begin('senses'); return t; };
  it('bốn người: ba người mỗi người một thứ, người thứ tư lành; người câm không chat được', () => {
    const t = start();
    expect(t.players.map(bits).sort((a, b) => a - b)).toEqual([0, PF.BLIND, PF.MUTE, PF.DEAF]);
    const blind = t.players.find((p) => bits(p) === PF.BLIND)!, mute = t.players.find((p) => bits(p) === PF.MUTE)!;
    expect(blind.mind.sight).toBe(SENSES.sight);
    t.room.handle(mute, { t: 'chat', text: 'a' });
    expect(t.last(blind, 'chat')).toBeUndefined();
    t.room.handle(blind, { t: 'chat', text: 'b' });
    expect(t.last(mute, 'chat').text).toBe('b');
    t.room.resume(blind);
    expect(t.last(blind, 'mind').m.sight).toBe(SENSES.sight);
  });
  it('chạm nhau thì đổi, phải tách ra mới đổi lại', () => {
    const t = start(['warrior', 'mage']), [a, b] = t.players, x = bits(a), y = bits(b);
    expect(x).not.toBe(y);
    t.place(b, 1, 0); t.run(0.1);
    expect([bits(a), bits(b)]).toEqual([y, x]);
    expect(t.events(a, 'swap')).toHaveLength(1);
    t.run(SENSES.cd + 1);
    expect(bits(a)).toBe(y);
    t.place(b, 8, 0); t.run(0.1); t.place(b, 1, 0); t.run(0.1);
    expect(bits(a)).toBe(x);
  });
  it('một mình thì tự đổi, không câm', () => {
    const t = start(['warrior']), [p] = t.players, x = bits(p);
    t.run(SENSES.solo);
    expect(bits(p)).not.toBe(x);
    expect((x | bits(p)) & PF.MUTE).toBe(0);
  });
  it('xong phòng, gục cả nhóm thì hết', () => {
    for (const end of ['clear', 'wipe']) {
      const t = start(['warrior', 'mage']);
      if (end === 'clear') t.g.clear(t.g.active!, 'clear');
      else { for (const p of t.players) t.g.hurtPlayer(p, 999, { pure: true }); t.run(2); }
      expect(t.players.map(bits)).toEqual([0, 0]);
      expect(t.players.map((p) => p.mind.sight)).toEqual([0, 0]);
      expect(t.trick('senses').on).toBe(false);
    }
  });
});

describe('lời thì thầm', () => {
  const offered = (t: ReturnType<typeof setup>) => t.players.filter((p) => t.last(p, 'draft').whisper);
  it('một người được mời, nhận thì mất lửa hồn và lộ khi xuống thêm một tầng', () => {
    const t = setup(['warrior', 'mage']);
    t.g.nextFloor();
    if (!offered(t).length) { for (const p of t.players) t.room.handle(p, { t: 'pick', i: 0 }); t.run(0.1); t.g.nextFloor(); }
    const took = t.g.n, [p, ...more] = offered(t);
    expect(more).toHaveLength(0);
    expect(t.last(p, 'draft').whisper).toEqual({ boon: WHISPER.boon, cost: WHISPER.cost });
    t.room.handle(p, { t: 'pick', i: 3 });
    t.room.handle(p, { t: 'pick', i: 0 });
    expect(p.boons.filter((b) => b === WHISPER.boon)).toHaveLength(1);
    expect(p.boons).toHaveLength(took === 1 ? 1 : 2);
    expect(t.g.souls).toBe(SOULS.start - WHISPER.cost);
    const f = t.g.foes;
    expect(f.size).toBe(0);
    for (const q of t.players) if (q !== p) t.room.handle(q, { t: 'pick', i: 0 });
    t.run(0.2);
    if (took === 1) {
      expect(t.events(p, 'whisper')).toHaveLength(0);
      t.g.nextFloor();
      for (const q of t.players) { expect(t.last(q, 'draft').whisper).toBeUndefined(); t.room.handle(q, { t: 'pick', i: 0 }); }
      t.run(0.2);
    } else t.trick('senses').cleared!({ ...t.g.floor.rooms[0], kind: 'boss' });
    t.run(0.1);
    for (const q of t.players) expect(t.events(q, 'whisper')).toEqual([{ k: 'whisper', id: p.id, boon: WHISPER.boon }]);
    expect(t.g.memo.pact).toBeNull();
  });
  it('ép thì một mình cũng có, lửa hồn không về 0; pact không nằm trong phép thường', () => {
    const t = setup(['warrior'], 'whisper'), [p] = t.players;
    t.g.souls = 1;
    expect(pool(t.g, p)).not.toContain(WHISPER.boon);
    t.g.nextFloor();
    t.room.handle(p, { t: 'pick', i: 3 });
    expect(t.g.souls).toBe(1);
    const q = setup(['warrior']).g;
    const f = t.g.parts.spawn('brute', 0, 9, 0), before = f.hp;
    t.g.hurtFoe(f, { by: p, dmg: 10 });
    expect(before - f.hp).toBeCloseTo(10 * WHISPER.dmg);
    expect(q.souls).toBe(SOULS.start);
    expect(CLASSES[p.cls].hp).toBe(p.mhp);
  });
});

/** bot chơi trọn lượt; số lượt mỗi trò: RUNS=20 */
describe('bot không kẹt', () => {
  const seeds = Array.from({ length: Number(process.env.RUNS ?? 1) }, (_, i) => i + 1);
  for (const force of ['mimic', 'illusion', 'senses', 'whisper']) it(force, () => {
    const stuck: string[] = [];
    for (const seed of seeds) {
      const t = setupRun(['warrior', 'mage', 'healer'], seed, 1, force);
      let mark = '', at = 0;
      while (t.g.running && t.clock.now < 1800) {
        const d = t.g.draft;
        if (t.g.phase === 'draft' && d?.whisper) t.room.handle(t.bots.find((b) => b.p.id === d.whisper)!.p, { t: 'pick', i: 3 });
        t.tick();
        t.events.length = 0;
        let hp = 0;
        for (const f of t.g.foes.values()) hp += Math.ceil(f.hp / 20);
        const now = `${t.g.n}/${t.g.done.size}/${t.g.active?.id}/${hp}/${t.g.souls}`;
        if (now !== mark) { mark = now; at = t.clock.now; } else if (t.clock.now - at > 90) break;
      }
      if (t.g.running) stuck.push(`${seed}: tầng ${t.g.n} ${t.g.active?.name} ${Math.round(t.clock.now)}s`);
    }
    expect(stuck).toEqual([]);
  }, 600_000);
});
