// Lane không cần mạng: mã cố định, tài khoản, độ im lặng và bản lưu.
import { afterEach, expect, it, vi } from 'vitest';
import { lane } from '../src/server/lane.ts';
import type { GameDef, Sock } from '../src/server/lane.ts';
import { Player } from '../src/server/player.ts';
import { Room } from '../src/server/room.ts';
import type { MatchRecord } from '../src/server/room.ts';

class Fake extends Room {
  running = false;
  start() {}
  stop() {}
  abort() {}
  protected step() {}
  protected applySettings() {}
  end() { this.record('match', {}, [...this.players.values()].map((p) => ({ p, result: {} }))); }
}
const def: GameDef = {
  id: 'a', dt: 1 / 60, parse: () => null,
  player: (id, name, skin, out) => new Player(id, name, skin, false, out),
  room: (code, clock) => new Fake(code, clock, { maxPlayers: 4, awayGrace: 30, awayGraceLobby: 30, resync: 120 }),
};
const TOKEN = 'token-aaaaaaaaaaaaaaaa';

function client(l: ReturnType<typeof lane>, who?: { uid?: string; create?: boolean }, token = TOKEN) {
  const log: any[] = [];
  const sock: Sock & { open: boolean; code?: number } = {
    open: true, backlog: () => 0,
    send: (s) => log.push(JSON.parse(s)),
    close: (code) => { sock.open = false; sock.code = code; },
  };
  const link = l.connect(sock, who);
  const c = { sock, link, log, send: (m: object) => link.message(JSON.stringify(m)), last: (t: string) => log.findLast((m) => m.t === t) };
  c.send({ t: 'hello', name: 'A', skin: 0, token });
  return c;
}
afterEach(() => vi.useRealTimers());

it('mã cố định: chỉ một phòng, sai mã thì báo rồi đóng, không tạo nếu không xin tạo', () => {
  const l = lane(def, { code: 'ABCD' });
  const x = client(l, {}, 'token-xxxxxxxxxxxxxxxx');
  x.send({ t: 'create' });
  expect(l.rooms.size).toBe(0);
  expect(x.sock.open).toBe(false);
  const a = client(l, { create: true });
  a.send({ t: 'create' });
  expect([...l.rooms.keys()]).toEqual(['ABCD']);
  const b = client(l, {}, 'token-bbbbbbbbbbbbbbbb');
  b.send({ t: 'join', code: 'ZZZZ' });
  expect(b.last('error').msg).toBe('Không tìm thấy phòng');
  expect(b.sock.code).toBe(1000);
});

it('uid đi vào lịch sử nhưng không xuống client; dump rồi load giữ chỗ, id và đồng hồ', () => {
  const records: MatchRecord[] = [];
  const l = lane(def, { code: 'ABCD', onRecord: (_, r) => records.push(r) });
  const a = client(l, { create: true, uid: 'u-bí-mật' });
  a.send({ t: 'create' });
  l.advance(0.1);
  (l.rooms.get('ABCD') as Fake).end();
  expect(records).toEqual([{ kind: 'match', info: {}, players: [{ uid: 'u-bí-mật', name: 'A', result: {} }] }]);
  expect(JSON.stringify(a.log)).not.toContain('u-bí-mật');

  const saved = JSON.parse(JSON.stringify(l.dump()));
  const l2 = lane(def, { code: 'ABCD' });
  l2.load(saved);
  const id = a.last('welcome').id;
  expect(l2.rooms.get('ABCD')!.players.get(id)).toMatchObject({ uid: 'u-bí-mật', out: null });
  expect(l2.dump().clock).toBeGreaterThanOrEqual(saved.clock);
  const other = client(l2, {}, 'token-bbbbbbbbbbbbbbbb');
  expect(other.last('welcome').id).toBeGreaterThan(id);
  const back = client(l2, { uid: 'u-bí-mật' });
  expect(back.last('welcome')).toMatchObject({ id, resumed: true });
  expect(back.last('room').room.host).toBe(id);
});

it('bản lưu hỏng hoặc bản cũ thì bỏ, không ném lỗi', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  for (const v of [null, 5, {}, { v: 0 }, { v: 1, at: 1, clock: 1, rooms: [null, { code: 'ABCD' }, { code: 'ABCD', players: [null, { id: 'x' }] }] }]) {
    const l = lane(def);
    l.load(v);
    expect(l.rooms.size).toBe(0);
  }
});

it('im 8 giây thì coi là mất mạng, tab ẩn được 90 giây; r làm ping', () => {
  vi.useFakeTimers();
  const l = lane(def);
  const a = client(l);
  a.send({ t: 'create' });
  const code = a.last('room').room.code, p = l.rooms.get(code)!.players.get(a.last('welcome').id)!;
  a.send({ t: 'ping', c: 1, r: 42.4, bg: true });
  expect(p.ping).toBe(42);
  vi.advanceTimersByTime(60_000); l.advance(0.1);
  expect(a.sock.open).toBe(true);
  a.send({ t: 'ping', c: 2 });
  vi.advanceTimersByTime(8500); l.advance(0.1);
  expect(a.sock.open).toBe(false);
  expect(p.awaySince).toBeGreaterThan(0);
});
