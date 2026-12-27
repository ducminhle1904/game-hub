import { describe, expect, it, vi } from 'vitest';
import { hpOf } from '../shared/catalog.ts';
import { DT, MATCH_END, ROUND_END, WEAPONS } from '../shared/config.ts';
import { parseRaw, sanitizeSettings } from '../server/protocol.ts';
import type { Player } from '../server/player.ts';
import type { Game } from '../server/game.ts';
import { CHAIR, CRATE, hunt, put, setup } from './server-fixture.ts';

const shoot = (g: Game, h: Player, x: number, y: number, z: number, w = 0) => { h.nextFire = 0; g.act(h, { k: 'fire', w, aim: { x, y, z }, at: g.now }); };

describe('trận đấu', () => {
  it('chạy trọn trận: hide → hunt → roundEnd → vòng sau → matchEnd → lobby, đổi vai', () => {
    const t = setup(3, { rounds: 2 });
    t.room.start();
    const first = t.players.find((p) => p.team === 'hunter')!;
    expect(t.game.phase).toBe('hide');
    t.run(3.1); expect(t.game.phase).toBe('hunt');
    t.run(20.1); expect(t.game.phase).toBe('roundEnd');
    expect(t.game.last?.winner).toBe('prop');
    t.run(ROUND_END + 0.1); expect(t.game).toMatchObject({ phase: 'hide', round: 2 });
    expect(t.players.find((p) => p.team === 'hunter')).not.toBe(first);
    t.run(23.2 + ROUND_END); expect(t.game.phase).toBe('matchEnd');
    t.run(MATCH_END + 0.1); expect(t.game.phase).toBe('lobby');
  });
  it('bot đủ người, chơi hết vòng không lỗi', () => {
    const t = setup(1, { fill: 8, rounds: 1, huntTime: 30, botLevel: 2 });
    t.room.start();
    expect(t.room.players.size).toBe(8);
    const at = [...t.room.players.values()].map((p) => ({ p, x: p.m.x, z: p.m.z }));
    t.run(33.2);
    for (const p of t.room.players.values()) expect([p.m.x, p.m.y, p.m.z, p.hp].every(Number.isFinite)).toBe(true);
    expect(at.filter((a) => a.p.team === 'prop' && a.p.d).length).toBeGreaterThan(0);
    t.run(ROUND_END + MATCH_END + 1);
    expect(t.room.players.size).toBe(1);
  });
  it('hàng đợi input: tối đa 3 bước mỗi tick, không chạy nhanh hơn thời gian thực', () => {
    const t = hunt();
    const p = t.players[1];
    put(p, -12, 5);
    t.game.input(p, Array.from({ length: 24 }, (_, i) => ({ q: i + 1, b: 0, mx: 1, mz: 0, yaw: 0 })));
    t.run(DT);
    expect(p.ack).toBeLessThanOrEqual(3);
    t.run(1);
    expect(p.ack).toBe(24);
    expect(p.m.x + 12).toBeLessThan(6 * 0.6);
  });
  it('thợ săn bị khoá khi prop đang trốn', () => {
    const t = setup(2);
    t.room.start();
    const h = t.players.find((p) => p.team === 'hunter')!, x = h.m.x;
    t.game.input(h, Array.from({ length: 10 }, (_, i) => ({ q: i + 1, b: 0, mx: 1, mz: 0, yaw: 0 })));
    t.run(0.5);
    expect(h.m.x).toBe(x);
    expect(h.ack).toBe(10);
  });
});

describe('biến hình', () => {
  it('giữ tỉ lệ máu, tầm với, hồi chiêu, giới hạn lượt', () => {
    const t = hunt(3, { morphs: 2 });
    const [, p] = t.players;
    put(p, 1.5, 1.5); p.hp = 50;
    t.game.act(p, { k: 'morph', i: 0 });
    expect(p.d).toBe(CHAIR);
    expect(p.hp / p.mhp).toBeCloseTo(0.5);
    expect(p.mhp).toBe(hpOf(CHAIR));
    t.game.act(p, { k: 'morph', i: 1 });
    expect(p.d).toBe(CHAIR); // đang hồi
    t.run(1.3); t.game.act(p, { k: 'morph', i: 1 });
    expect(p.d).toBe(CRATE);
    t.run(1.3); t.game.act(p, { k: 'morph', i: 0 });
    expect(p.d).toBe(CRATE); // hết lượt
    t.game.act(p, { k: 'unmorph' });
    expect(p.d).toBe(CRATE); // chỉ được khi đang trốn
  });
  it('quá xa hoặc đồ đã vỡ thì từ chối', () => {
    const t = hunt();
    const [, p] = t.players;
    put(p, -15, 15);
    t.game.act(p, { k: 'morph', i: 0 });
    expect(p.d).toBeNull();
    put(p, 4, 3); t.game.broken.add(1);
    t.game.act(p, { k: 'morph', i: 1 });
    expect(p.d).toBeNull();
  });
});

describe('chiến đấu', () => {
  it('bắn đồ thật: phạt một lần mỗi phát, đồ dễ vỡ thì vỡ', () => {
    const t = hunt(3, { penalty: 7 });
    const [h] = t.players;
    put(h, 0, 4);
    const rnd = vi.spyOn(Math, 'random').mockReturnValue(0.5); // đạn không tản, không thì hoạ hoằn cả chùm trượt
    shoot(t.game, h, 0, 0.4, 0, 1); // hoa cải 8 viên
    rnd.mockRestore();
    expect(h.hp).toBe(93);
    put(h, 4, 3);
    t.run(1); shoot(t.game, h, 4, 0.5, 0);
    expect(h.hp).toBe(86);
    expect(t.game.broken.has(1)).toBe(true);
    t.run(0.1);
    expect(t.events.filter((e) => e.e === 'penalty')).toHaveLength(2);
    expect(t.events.some((e) => e.e === 'break' && e.i === 1)).toBe(true);
  });
  it('thợ săn hết máu thì hồi sinh', () => {
    const t = hunt(3, { penalty: 50 });
    const [h] = t.players;
    h.hp = 10; put(h, 0, 4);
    shoot(t.game, h, 0, 0.4, 0);
    expect(h.alive).toBe(false);
    t.run(6.1);
    expect(h).toMatchObject({ alive: true, hp: 100 });
  });
  it('thùng nổ dây chuyền, không phạt', () => {
    const t = hunt();
    const [h, p] = t.players;
    put(h, -6, 8); put(p, -9, 1);
    shoot(t.game, h, -6, 0.5, 0);
    t.run(0.1);
    expect([t.game.broken.has(2), t.game.broken.has(3)]).toEqual([true, true]);
    expect(t.events.filter((e) => e.e === 'boom')).toHaveLength(2);
    expect(t.events.some((e) => e.e === 'penalty')).toBe(false);
    expect(p.hp).toBeLessThan(100);
  });
  it('bù trễ: trúng chỗ mục tiêu đã đứng, không quá MAX_REWIND', () => {
    const t = hunt();
    const [h, p] = t.players;
    put(h, -12, 8); put(p, -12, 3);
    t.run(0.4);
    const seen = t.game.now;
    p.m.x = -8; t.run(0.15);
    h.nextFire = 0; t.game.act(h, { k: 'fire', w: 0, aim: { x: -12, y: 1, z: 3 }, at: seen });
    expect(p.hp).toBeLessThan(100);
    const hp = p.hp;
    t.run(1); h.nextFire = 0; t.game.act(h, { k: 'fire', w: 0, aim: { x: -12, y: 1, z: 3 }, at: seen });
    expect(p.hp).toBe(hp);
  });
  it('lựu đạn nổ sau ngòi, không phạt; cầu phép nổ lan', () => {
    const t = hunt();
    const [h, p] = t.players;
    put(h, -12, 10); put(p, -12, 3);
    t.game.act(h, { k: 'ability', a: 'grenade', aim: { x: -12, y: 0, z: 4 } });
    t.run(1.3);
    expect(p.hp).toBeLessThan(100);
    const hp = p.hp;
    shoot(t.game, h, -12, 1, 3, 3);
    t.run(1);
    expect(p.hp).toBeLessThan(hp);
    expect(h.hp).toBe(100);
    expect(WEAPONS[3].proj).toBeTruthy();
  });
});

describe('kỹ năng', () => {
  it('mồi nhử, hoán đổi, mồi bị bắn cộng điểm chủ', () => {
    const t = hunt();
    const [h, p] = t.players;
    put(p, 1.5, 1.5); t.game.act(p, { k: 'morph', i: 0 });
    put(p, -12, 3);
    t.game.act(p, { k: 'ability', a: 'decoy', aim: p.m });
    expect(t.game.decoys).toHaveLength(1);
    put(p, -12, -3);
    t.game.act(p, { k: 'ability', a: 'swap', aim: p.m });
    expect(p.m.z).toBeCloseTo(3);
    expect(t.game.decoys[0].z).toBeCloseTo(-3);
    put(p, 15, 15); put(h, -12, 3);
    const score = p.score;
    const rnd = vi.spyOn(Math, 'random').mockReturnValue(0.5); // đạn không tản, không thì thỉnh thoảng trượt mồi
    shoot(t.game, h, -12, 0.5, -3); rnd.mockRestore();
    expect(t.game.decoys).toHaveLength(0);
    expect(p.score).toBe(score + 20);
    expect(h.hp).toBe(100);
  });
  it('chim mồi: sự kiện mang điểm ngắm, để client vẽ vòng đúng chỗ có hiệu lực', () => {
    const t = hunt(), h = t.players[0];
    put(h, -12, 3); t.game.act(h, { k: 'ability', a: 'drone', aim: { x: 5, y: 0, z: 6 } }); t.run(0.1);
    expect(t.events).toContainEqual(expect.objectContaining({ e: 'ability', k: 'drone', x: -12, z: 3, aim: { x: 5, y: 0, z: 6 } }));
  });
  it('bẫy giữ chân, làm lộ prop', () => {
    const t = hunt();
    const [h, p] = t.players;
    put(h, -12, 3); t.game.act(h, { k: 'ability', a: 'trap', aim: h.m });
    put(h, 0, 15); put(p, -12, 3);
    t.run(0.1);
    expect(t.game.traps).toHaveLength(0);
    expect(p.m.stun).toBeGreaterThan(1.5);
    expect(p.hp).toBeLessThan(100);
    expect(p.revealUntil).toBeGreaterThan(t.game.now);
  });
  it('cửa không đóng đè lên người', () => {
    const t = hunt();
    const [, p] = t.players;
    const door = t.game.map.interact[0];
    put(p, 0, 12);
    t.game.act(p, { k: 'use', id: door.id });
    expect(t.game.states[0]).toBe(1);
    put(p, 0, 10); t.run(1);
    t.game.act(p, { k: 'use', id: door.id });
    expect(t.game.states[0]).toBe(1);
    put(p, 0, 12); t.run(1);
    t.game.act(p, { k: 'use', id: door.id });
    expect(t.game.states[0]).toBe(0);
  });
  it('infection: prop bị bắt thành thợ săn; hết prop thì thợ săn thắng', () => {
    const t = hunt(3, { mode: 'infection' });
    const [, p, q] = t.players;
    t.game.damage(p, 999, t.players[0].id, 'test');
    t.run(6.1);
    expect(p).toMatchObject({ team: 'hunter', alive: true });
    t.game.damage(q, 999, p.id, 'test');
    t.run(0.1);
    expect(t.game.last?.winner).toBe('hunter');
  });
  it('hỗn loạn: cứ 20 giây mọi prop còn sống đổi hình, chế độ thường thì không', () => {
    for (const mode of ['chaos', 'classic'] as const) {
      const t = hunt(3, { mode, huntTime: 60 }), props = t.players.filter((p) => p.team === 'prop');
      for (const p of props) p.d = null;
      t.run(21);
      expect(props.every((p) => p.d !== null), mode).toBe(mode === 'chaos');
    }
  });
  it('vào giữa trận là khán giả, chủ phòng chuyển khi rời', () => {
    const t = hunt();
    const late = setup(1).players[0];
    t.room.join(late);
    expect(late.team).toBe('spec');
    t.room.remove(t.players[0].id);
    expect(t.room.hostId).toBe(t.players[1].id);
    t.run(0.1);
    expect(t.game.last?.winner).toBe('prop');
  });
});

describe('gói tin xấu', () => {
  it('fuzz không ném lỗi, giá trị bị kẹp', () => {
    const t = hunt();
    const bad = [null, true, 0, -1, 1e999, NaN, 'x', '__proto__', [], {}, [null], { x: 1 }];
    const types = ['hello', 'rooms', 'create', 'join', 'leave', 'profile', 'settings', 'ready', 'start', 'stop', 'kick', 'chat', 'loaded', 'in', 'act', 'ping', 'zzz'];
    const kinds = ['fire', 'reload', 'weapon', 'morph', 'unmorph', 'use', 'lock', 'taunt', 'emote', 'ability'];
    const r = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];
    for (let i = 0; i < 20000; i++) {
      const v = () => r<unknown>([...bad, Math.random() * 100 - 50, { x: r(bad), y: 1, z: 1 }, { x: 1, y: 1, z: 1 }, r(['grenade', 'toString', 'decoy'])]);
      const raw = i % 50 === 0 ? '{"t":' : JSON.stringify({ t: r(types), name: v(), skin: v(), code: v(), settings: r([v(), { fill: v(), rounds: v(), map: v() }]), id: v(), text: v(), c: v(), i: r([v(), [{ q: v(), b: v(), mx: v(), mz: v(), yaw: v() }, { q: i, b: 7, mx: 9, mz: 0, yaw: 0 }]]), a: { k: r(kinds), w: v(), aim: v(), at: v(), i: v(), id: v(), n: v(), on: v(), a: v() } });
      const m = parseRaw(raw);
      if (!m || m.t === 'start' || m.t === 'stop' || m.t === 'kick') continue;
      expect(() => t.room.handle(r(t.players), m)).not.toThrow();
      if (i % 40 === 0) t.run(DT);
    }
    for (const p of t.players) expect([p.m.x, p.m.y, p.m.z, p.m.yaw, p.hp].every(Number.isFinite)).toBe(true);
    expect(sanitizeSettings({ rounds: 999, penalty: -3, huntTime: NaN })).toMatchObject({ rounds: 12, penalty: 0, huntTime: 180 });
  });
});
