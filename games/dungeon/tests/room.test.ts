import { describe, expect, it } from 'vitest';
import { lane } from '@hub/core/server/lane.ts';
import { lastFloor } from '../shared/chapters.ts';
import { BOONS, DRAFT_TIME, DT } from '../shared/config.ts';
import { WHISPER } from '../shared/tricks.ts';
import { BTN } from '../shared/types.ts';
import { Player } from '../server/player.ts';
import { parseGame, parseRaw } from '../server/protocol.ts';
import { Room } from '../server/room.ts';
import { fakeFloor, setup } from './fixture.ts';

const stairs = [{ kind: 'stairs' as const, x: 0, z: 1, st: 1 }];
const last = <T extends { t: string }>(list: T[] | undefined, t: string) => [...(list ?? [])].reverse().find((m) => m.t === t) as any;

describe('vòng chơi', () => {
  it('một người: chơi hết các tầng rồi thắng, again về sảnh', () => {
    const t = setup(['mage'], { objs: stairs }), [p] = t.players;
    for (let n = 1; n < lastFloor(1); n++) {
      expect(t.g.n).toBe(n);
      t.press(p, BTN.USE);
      expect(t.g.phase).toBe('draft');
      expect(last(t.msgs.get(p.id), 'draft').list).toHaveLength(3);
      t.room.handle(p, { t: 'pick', i: 0 });
      t.tick();
      expect(p.boons).toHaveLength(n);
    }
    t.press(p, BTN.USE);
    expect(t.g.phase).toBe('over');
    expect(last(t.msgs.get(p.id), 'over')).toMatchObject({ win: true, floor: lastFloor(1) });
    t.room.handle(p, { t: 'again' });
    expect(t.g.phase).toBe('lobby');
  });
  it('draft hết giờ thì tự chọn', () => {
    const t = setup(['warrior', 'mage'], { objs: stairs });
    t.press(t.players[0], BTN.USE);
    t.run(DRAFT_TIME - 1);
    expect(t.g.phase).toBe('draft');
    t.run(1.1);
    expect(t.g.n).toBe(2);
    expect(t.players.map((p) => p.boons.length)).toEqual([1, 1]);
  });
  it('nối lại giữa tầng nhận trạng thái hiện tại; vào muộn đứng cạnh đồng đội', () => {
    const t = setup(['warrior'], { objs: [{ kind: 'crate', x: 0, z: 1 }] }), [p] = t.players;
    t.press(p, BTN.USE);
    t.g.addObj({ kind: 'heart', x: 9, z: 9, r: 0, st: 0, v: 0, room: 0 });
    t.g.zone('oil', 1, 1, 2, 9, p);
    t.msgs.get(p.id)!.length = 0;
    p.resumed();
    t.room.resume(p);
    const m = last(t.msgs.get(p.id), 'floor');
    expect(m.objs[0].slice(0, 3)).toEqual([0, 1, p.id]);
    expect([m.extra.length, m.zones.length]).toEqual([1, 1]);
    t.place(p, 7, 7);
    const q = t.add();
    expect(q.cls).not.toBe(p.cls);
    expect(Math.hypot(q.m.x - 7, q.m.z - 7)).toBeLessThan(0.1);
    expect(last(t.msgs.get(q.id), 'floor').size).toBe(1);
  });
  it('save rồi restore: vào lại đầu tầng, giữ class, phép, lửa hồn', () => {
    const t = setup(['archer'], { objs: stairs }), [p] = t.players;
    t.press(p, BTN.USE); t.room.handle(p, { t: 'pick', i: 1 }); t.tick();
    t.g.souls = 2;
    const saved = JSON.parse(JSON.stringify(t.room.save()));
    const r = new Room('TEST', (n, s, z) => fakeFloor(n, s, z, stairs), { now: 100 });
    const q = new Player(p.id, 'P', 0, false);
    q.awaySince = 100;
    r.players.set(q.id, q);
    r.restore(saved);
    expect([r.game.n, r.game.seed, r.game.souls, q.cls, q.boons]).toEqual([2, 42, 2, 'archer', p.boons]);
    expect(r.game.phase).toBe('floor');
  });
  it('dựng lại sau khi server khởi động lại: đồng hồ lượt chạy tiếp, rương đã mở vẫn mở và không phát phép nữa', () => {
    const objs = [{ kind: 'chest' as const, x: 0, z: 1 }];
    const t = setup(['archer'], { objs }), [p] = t.players;
    t.press(p, BTN.USE);
    t.run(30);
    const saved = JSON.parse(JSON.stringify(t.room.save()));
    const clock = { now: 100 };
    const r = new Room('TEST', (n, s, z) => fakeFloor(n, s, z, objs), clock);
    const q = new Player(p.id, 'P', 0, false);
    r.players.set(q.id, q);
    r.restore(saved);
    const boons = [...q.boons];
    expect(boons).toHaveLength(1);
    q.m.x = 0; q.m.z = 0;
    for (const b of [BTN.USE, 0]) { r.handle(q, { t: 'in', i: [{ q: q.lastQ + 1, mx: 0, mz: 0, yaw: 0, b, ax: 0, az: 1 }] }); clock.now += DT; r.tick(); }
    expect([r.game.obj(0).st, q.boons]).toEqual([1, boons]);
    expect(r.game.elapsed).toBeGreaterThan(30);
  });
  it('vào muộn được bù phép bằng đồng đội ít phép nhất, không tính lời thì thầm', () => {
    const t = setup(['warrior', 'mage']), [a, b] = t.players;
    a.boons.push('vigor', 'ember', WHISPER.boon);
    b.boons.push('ember', WHISPER.boon);
    const q = t.add();
    expect(q.boons).toHaveLength(1);
    expect(q.boons).not.toContain(WHISPER.boon);
    expect(!BOONS[q.boons[0]].cls || BOONS[q.boons[0]].cls === q.cls).toBe(true);
  });
  it('snapshot làm tròn 2 số lẻ và mang ack', () => {
    const t = setup(), [p] = t.players;
    t.foe('minion', 1 / 3, 5);
    for (let i = 0; i < 6; i++) { t.send(p, 0, undefined, { mx: 0.337, mz: 0.911 }); t.tick(); }
    const s = last(t.msgs.get(p.id), 's');
    expect(s.ack).toBe(6);
    expect(s.e[0][2]).toBe(0.33);
    expect(String(s.p[0].x).split('.')[1]?.length ?? 0).toBeLessThanOrEqual(2);
  });
});

it('gói tin rác không làm sập', () => {
  const junk = ['', '{', 'null', '[]', '1', '{"t":"in"}', '{"t":"in","i":[null,1,{"q":"a"}]}', '{"t":"cls","c":"__proto__"}', '{"t":"pick","i":"x"}', '{"t":"mark"}', '{"t":"emote","n":{}}', '{"t":"create","settings":5}'];
  for (const raw of junk) expect(() => parseRaw(raw)).not.toThrow();
  expect(parseGame({ t: 'in', i: [{ q: 1, mx: 99, mz: -99, yaw: 1e9, b: 1023, ax: 'x', az: 1e99 }] })).toEqual({ t: 'in', i: [{ q: 1, mx: 1, mz: -1, yaw: 0, b: 255, ax: 0, az: 1000 }] });
  const l = lane({ id: 'dungeon', dt: DT, parse: parseGame, player: (id, n, s, out) => new Player(id, n, s, false, out), room: (c, clock, s) => new Room(c, (n, seed, size) => fakeFloor(n, seed, size), clock, s) });
  const sock = { send() {}, close() {}, open: true, backlog: () => 0 };
  const link = l.connect(sock);
  for (const raw of junk) link.message(raw);
  link.message('{"t":"create"}'); link.message('{"t":"start"}');
  for (const raw of junk.filter((x) => !x.includes('create'))) link.message(raw);
  link.message('{"t":"pick","i":2}'); link.message('{"t":"again"}');
  expect(() => l.advance(0.1)).not.toThrow();
  expect([...l.rooms.values()][0].running).toBe(true);
});

it('hai phòng song song không lẫn', () => {
  const a = setup(['warrior'], { code: 'AAAA' }), b = setup(['warrior'], { code: 'BBBB' });
  a.foe('minion', 0, 2);
  a.press(a.players[0], BTN.A);
  b.tick(2);
  expect([a.g.foes.size, b.g.foes.size]).toEqual([1, 0]);
  expect(b.events().filter((e) => e.k === 'hit')).toHaveLength(0);
});

it('một tick với 4 người và 24 quái dưới 0,5 ms', () => {
  const t = setup(['warrior', 'mage', 'healer', 'archer']);
  for (let i = 0; i < 24; i++) t.foe('king', Math.cos(i) * 8, Math.sin(i) * 8);
  const step = (n: number) => {
    let ms = 0;
    for (let k = 0; k < n; k++) {
      for (const p of t.players) { p.hp = p.mhp; t.send(p, BTN.A | (k % 90 < 45 ? BTN.B : BTN.Q), { x: 0, z: 8 }, { mx: Math.sin(k / 30), mz: Math.cos(k / 30), yaw: k / 40 }); }
      for (const f of t.g.foes.values()) f.hp = f.mhp;
      const at = performance.now();
      t.tick();
      ms += performance.now() - at;
    }
    return ms / n;
  };
  step(300);
  const avg = step(1800);
  console.log(`tick trung bình ${avg.toFixed(4)} ms`);
  expect(avg).toBeLessThan(0.5);
});
