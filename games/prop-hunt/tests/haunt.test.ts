import { describe, expect, it, vi } from 'vitest';
import { HAUNT_CD } from '../shared/config.ts';
import type { ServerMsg } from '../shared/types.ts';
import { limit } from '../client/src/audio/limit.ts';
import { hunt, put } from './server-fixture.ts';

/** players[1] bị hạ trong giai đoạn săn; còn players[2] sống nên vòng chưa kết thúc. */
function ghost(settings = {}) {
  const t = hunt(3, settings), p = t.players[1];
  t.game.damage(p, 1e9, t.players[0].id, 'test');
  const haunts = () => { t.run(0.1); return t.events.filter((e) => e.e === 'haunt'); };
  return { ...t, p, haunts };
}

describe('hồn ma ám đồ', () => {
  it('rung đúng món, đúng toạ độ, có hồi chiêu', () => {
    const t = ghost();
    t.game.act(t.p, { k: 'haunt', i: 4 });
    expect(t.haunts()).toEqual([{ e: 'haunt', id: t.p.id, i: 4, x: 8, y: 0, z: 8 }]);
    t.game.act(t.p, { k: 'haunt', i: 0 });
    expect(t.haunts()).toHaveLength(1);
    t.run(HAUNT_CD);
    t.game.act(t.p, { k: 'haunt', i: 0 });
    expect(t.haunts()).toHaveLength(2);
  });
  it('từ chối: còn sống, thợ săn, món không phải prop, đã vỡ, sai chỉ số, ngoài giai đoạn săn', () => {
    const t = ghost();
    t.game.act(t.players[2], { k: 'haunt', i: 0 });
    t.game.act(t.players[0], { k: 'haunt', i: 0 });
    t.players[0].alive = false; t.game.act(t.players[0], { k: 'haunt', i: 0 }); t.players[0].alive = true;
    t.game.map.placed[2].prop = false;
    for (const i of [2, -1, 999]) t.game.act(t.p, { k: 'haunt', i });
    t.game.broken.add(0); t.game.act(t.p, { k: 'haunt', i: 0 });
    for (const phase of ['hide', 'roundEnd'] as const) { t.game.phase = phase; t.game.act(t.p, { k: 'haunt', i: 4 }); t.game.phase = 'hunt'; }
    expect(t.haunts()).toHaveLength(0);
  });
  it('lây nhiễm: đang chờ hồi sinh thì không ám được', () => {
    const t = ghost({ mode: 'infection' });
    t.game.act(t.p, { k: 'haunt', i: 4 });
    expect(t.haunts()).toHaveLength(0);
  });
  it('hồi chiêu đặt lại mỗi vòng', () => {
    const t = ghost();
    t.p.hauntAt = 1e9; t.game.spawn(t.p);
    expect(t.p.hauntAt).toBe(0);
  });
});

describe('cửa bị chắn', () => {
  it('báo lý do cho người bấm, bấm liên tục chỉ báo một lần', () => {
    const t = hunt(), [, p, q] = t.players, door = t.game.map.interact[0];
    const got: ServerMsg[] = [];
    p.out = (s) => { const m = JSON.parse(s) as ServerMsg; if (m.t === 'deny') got.push(m); };
    t.game.act(p, { k: 'use', id: door.id }); put(p, door.x, door.z + 1);
    t.game.act(p, { k: 'use', id: door.id }); // mở
    put(q, door.x, door.z); t.run(2);
    t.game.act(p, { k: 'use', id: door.id }); t.game.act(p, { k: 'use', id: door.id });
    expect(got).toEqual([{ t: 'deny', why: 'Có người đang đứng chắn cửa' }]);
  });
});

describe('chọn tiếng khiêu khích', () => {
  it('đủ 8 tiếng, kể cả số 0 (Huýt sáo)', () => {
    const t = hunt(), p = t.players[1];
    const rnd = vi.spyOn(Math, 'random').mockReturnValue(0.9);
    for (let n = 0; n < 8; n++) { p.cd = {}; t.game.act(p, { k: 'taunt', n }); t.run(0.1); }
    rnd.mockRestore();
    expect(t.events.flatMap((e) => (e.e === 'taunt' ? [e.k] : []))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});

describe('limiter đầu ra', () => {
  it('tiếng thường giữ nguyên, tiếng quá to không vượt 1', () => {
    for (const x of [0, 0.3, -0.6, 0.8]) expect(limit(x)).toBeCloseTo(x, 10);
    for (const x of [0.95, 1.13, 2, -2]) expect(Math.abs(limit(x))).toBeLessThanOrEqual(1);
    expect(limit(1.13)).toBeGreaterThan(limit(0.95));
    expect(limit(-1.13)).toBe(-limit(1.13));
  });
});
