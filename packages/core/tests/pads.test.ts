// Phòng tay cầm chạy trên lane, không cần mạng; và địa chỉ trong mã QR.
import { afterEach, expect, it, vi } from 'vitest';
import { padUrl } from '../src/pad/screen.ts';
import { lane } from '../src/server/lane.ts';
import type { Sock } from '../src/server/lane.ts';
import { padDef } from '../src/server/pads.ts';

afterEach(() => vi.useRealTimers());

let n = 0;
function client(l: ReturnType<typeof lane>, token = `token-${++n}-aaaaaaaaaaaaaaaa`) {
  const log: any[] = [];
  const sock: Sock = { open: true, backlog: () => 0, send: (s) => log.push(JSON.parse(s)), close: () => {} };
  const link = l.connect(sock);
  const c = { token, link, log, send: (m: object) => link.message(JSON.stringify(m)), last: (t: string) => log.findLast((m) => m.t === t), get id(): number { return c.last('welcome').id; } };
  c.send({ t: 'hello', name: 'A', skin: 0, token });
  return c;
}
/** chạy `sec` giây, ping cho các máy còn sống */
function pass(l: ReturnType<typeof lane>, sec: number, alive: ReturnType<typeof client>[]) {
  for (let i = 0; i < sec; i++) { vi.advanceTimersByTime(1000); for (const c of alive) c.send({ t: 'ping', c: 0 }); l.advance(1); }
}
function setup(pads = 2) {
  const l = lane(padDef), screen = client(l);
  screen.send({ t: 'create' });
  const code: string = screen.last('room').room.code;
  const join = () => { const c = client(l); c.send({ t: 'join', code }); return c; };
  return { l, code, screen, join, pads: Array.from({ length: pads }, join) };
}

it('người vào đầu là màn hình; sig chỉ đi giữa màn hình và tay cầm', () => {
  const { screen, pads: [a, b] } = setup();
  expect(b.last('room').room.screen).toBe(screen.id);
  a.send({ t: 'sig', to: screen.id, d: { x: 1 } });
  expect(screen.last('sig')).toEqual({ t: 'sig', from: a.id, d: { x: 1 } });
  screen.send({ t: 'sig', to: b.id, d: 2 });
  expect(b.last('sig')).toEqual({ t: 'sig', from: screen.id, d: 2 });
  a.send({ t: 'sig', to: b.id, d: 3 });
  a.send({ t: 'chat', text: 'chào' });
  expect(b.log.filter((m) => m.t === 'sig')).toHaveLength(1);
  expect(b.last('chat')).toBeUndefined();
});

it('parse kiểm kiểu và giới hạn 16 KB', () => {
  expect(padDef.parse({ t: 'sig', to: 1, d: 'x'.repeat(16 * 1024 - 2) })).not.toBeNull();
  for (const m of [{ t: 'sig', to: '1', d: 1 }, { t: 'sig', to: 1 }, { t: 'khác' }, { t: 'sig', to: 1, d: 'x'.repeat(16 * 1024) }, { t: 'sig', to: 1, d: 'ữ'.repeat(6000) }]) expect(padDef.parse(m)).toBeNull();
});

it('tối đa 9 người, phòng không hiện ở sảnh, không tự bắt đầu', () => {
  const { l, join, pads } = setup(8);
  expect(join().last('error').msg).toBe('Phòng đã đầy');
  for (const p of pads) p.send({ t: 'ready', on: true });
  expect([...l.rooms.values()][0].running).toBe(false);
  expect(l.open()).toEqual([]);
});

it('màn hình rớt quá 10 giây rồi về vẫn giữ vai; quá 60 giây thì tay cầm bị đưa ra', () => {
  vi.useFakeTimers();
  const { l, code, screen, pads: [a] } = setup(1);
  const id = screen.id;
  screen.link.closed();
  pass(l, 20, [a]);
  const back = client(l, screen.token);
  expect(back.last('welcome')).toMatchObject({ id, resumed: true });
  expect(back.last('room').room.screen).toBe(id);
  back.link.closed();
  pass(l, 62, [a]);
  expect(a.last('room')).toEqual({ t: 'room', room: null });
  expect(l.rooms.has(code)).toBe(false);
});

it('save rồi restore vẫn nhớ màn hình', () => {
  const { l, code, screen, pads: [a] } = setup(1);
  const room = l.rooms.get(code)!;
  room.hostId = a.id; // chủ phòng đã chuyển sang tay cầm
  const l2 = lane(padDef);
  l2.load(JSON.parse(JSON.stringify(l.dump())));
  expect(l2.rooms.get(code)!.info()).toMatchObject({ screen: screen.id, host: a.id });
});

it('padUrl: localhost đổi sang IP LAN, giữ cổng của trang', () => {
  const at = (u: string) => new URL(u);
  const lan = ['http://192.168.1.5:5181'];
  expect(padUrl('ABCD', lan, at('http://localhost:5180/x'))).toBe('http://192.168.1.5:5180/pad/?room=ABCD');
  expect(padUrl('ABCD', lan, at('http://127.0.0.1/x'))).toBe('http://192.168.1.5/pad/?room=ABCD');
  expect(padUrl('ABCD', [], at('http://localhost:5180/'))).toBe('http://localhost:5180/pad/?room=ABCD');
  expect(padUrl('ABCD', lan, at('https://hub.dev/x'))).toBe('https://hub.dev/pad/?room=ABCD');
});
