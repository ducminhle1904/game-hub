// Rớt mạng / vào lại / sẵn sàng, chạy trên server thật.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { AWAY_GRACE } from '../shared/config.ts';
import type { ClientMsg, RoomInfo, ServerMsg } from '../shared/types.ts';
import { startServer } from '../server/index.ts';
import { sanitizeSettings } from '../server/protocol.ts';
import { SETTINGS } from '../client/src/ui/text.ts';
import { maps } from './server-fixture.ts';

const PORT = 5391;
let server: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => { server = await startServer({ port: PORT, maps }); });
afterAll(() => server.close());

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(f: () => T, ms = 3000): Promise<NonNullable<T>> {
  for (const end = Date.now() + ms; Date.now() < end; await wait(10)) { const v = f(); if (v) return v; }
  throw new Error('hết giờ chờ: ' + f);
}
let n = 0;
const newToken = () => `token-${Date.now()}-${n++}-xxxxxxxx`;
async function client(token = newToken(), pings = true) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws/prop-hunt`);
  const log: ServerMsg[] = [];
  const c = {
    ws, log, token, code: 0,
    send: (m: ClientMsg) => ws.send(JSON.stringify(m)),
    last: <K extends ServerMsg['t']>(t: K) => log.findLast((m): m is Extract<ServerMsg, { t: K }> => m.t === t),
    room: () => c.last('room')?.room as RoomInfo,
    get me() { return c.last('welcome')!.id; },
    /** rớt mạng: cắt ngang, không chào */
    drop: () => ws.terminate(),
  };
  ws.on('message', (d) => log.push(JSON.parse(String(d))));
  // server cắt socket im quá 8 giây: ping như client thật
  const ping = pings ? setInterval(() => ws.readyState === ws.OPEN && c.send({ t: 'ping', c: 0 }), 1000) : undefined;
  ws.on('close', (code) => { c.code = code; clearInterval(ping); });
  await new Promise((ok) => ws.once('open', ok));
  c.send({ t: 'hello', name: 'A', skin: 0, token });
  await until(() => c.last('welcome'));
  return c;
}
type C = Awaited<ReturnType<typeof client>>;
async function host(settings = {}) {
  const c = await client();
  c.send({ t: 'create', settings: { map: 'fix', fill: 0, hideTime: 30, ...settings } });
  await until(() => c.room());
  return c;
}
async function guest(code: string) {
  const c = await client();
  c.send({ t: 'join', code });
  await until(() => c.room());
  return c;
}
const roomOf = (c: C) => server.rooms.get(c.room().code)!;

describe('rớt mạng', () => {
  it('vào lại giữ id, điểm, vai, máu, giả dạng và nhận lại trận', async () => {
    const a = await host(), b = await guest(a.room().code);
    a.send({ t: 'start' });
    await until(() => b.last('round'));
    const room = roomOf(a), p = room.players.get(b.me)!;
    Object.assign(p, { score: 77, hp: 41, d: 'dun/chair' });
    const team = p.team, id = b.me;
    b.drop();
    await until(() => p.awaySince > 0 && p.out === null);
    await until(() => a.room().players.find((q) => q.id === id)?.away);
    const b2 = await client(b.token);
    expect(b2.last('welcome')).toMatchObject({ id, resumed: true });
    await until(() => b2.last('round'));
    expect(room.players.get(id)).toBe(p);
    expect(p).toMatchObject({ score: 77, hp: 41, d: 'dun/chair', team, awaySince: 0, lastQ: 0 });
    b2.send({ t: 'in', i: [{ q: 1, b: 0, mx: 0, mz: 0, yaw: 0 }] });
    await until(() => b2.last('s')?.ack === 1);
    a.send({ t: 'leave' }); b2.send({ t: 'leave' });
  });
  it('một người chơi với bot rớt 3 giây: phòng còn, trận tiếp tục', async () => {
    const a = await host({ fill: 4 });
    a.send({ t: 'start' });
    await until(() => a.last('round'));
    const code = a.room().code, id = a.me;
    a.drop();
    await wait(3000);
    expect(server.rooms.get(code)?.game.running).toBe(true);
    const a2 = await client(a.token);
    expect(a2.last('welcome')).toMatchObject({ id, resumed: true });
    await until(() => a2.last('round'));
    a2.send({ t: 'leave' });
  });
  it('quá hạn thì bị xoá, phòng biến mất', async () => {
    const a = await host();
    a.send({ t: 'start' });
    await until(() => a.last('round'));
    const code = a.room().code, p = roomOf(a).players.get(a.me)!;
    a.drop();
    await until(() => p.awaySince);
    p.awaySince -= AWAY_GRACE + 1;
    await until(() => !server.rooms.has(code));
    expect((await client(a.token)).last('welcome')!.resumed).toBe(false);
  });
  it('token trùng khi socket cũ còn mở: socket mới thắng, cũ bị đóng 4001', async () => {
    const a = await host();
    const a2 = await client(a.token);
    expect(a2.last('welcome')).toMatchObject({ id: a.me, resumed: true });
    await until(() => a.code === 4001);
    await wait(100);
    expect(roomOf(a2).players.get(a.me)).toMatchObject({ awaySince: 0 });
    a2.send({ t: 'chat', text: 'vẫn đây' });
    await until(() => a2.last('chat'));
    a2.send({ t: 'leave' });
  });
  it('rời chủ động hoặc bị mời ra thì không giữ chỗ', async () => {
    const a = await host(), b = await guest(a.room().code), c = await guest(a.room().code);
    const room = roomOf(a);
    b.send({ t: 'leave' });
    a.send({ t: 'kick', id: c.me });
    await until(() => room.players.size === 1);
    b.drop(); c.drop();
    expect((await client(b.token)).last('welcome')!.resumed).toBe(false);
    expect((await client(c.token)).last('welcome')!.resumed).toBe(false);
    a.send({ t: 'leave' });
    await until(() => !server.rooms.has(room.code));
  });
  it('chủ phòng vắng quá 10 giây thì chuyển chủ', async () => {
    const a = await host(), b = await guest(a.room().code);
    const room = roomOf(a), p = room.players.get(a.me)!;
    a.drop();
    await until(() => p.awaySince);
    await wait(50);
    expect(room.hostId).toBe(a.me);
    p.awaySince -= 11;
    await until(() => b.room().host === b.me);
    b.send({ t: 'leave' });
  });
  it('socket im lặng bị cắt sau ~8 giây', async () => {
    const a = await client(newToken(), false);
    a.send({ t: 'create', settings: { map: 'fix' } });
    await until(() => a.room());
    const p = roomOf(a).players.get(a.me)!;
    await until(() => p.awaySince, 13000);
  }, 16000);
});

describe('sẵn sàng và cài đặt', () => {
  it('từ 2 người, tất cả sẵn sàng thì tự bắt đầu; một người thì không', async () => {
    const a = await host();
    a.send({ t: 'ready', on: true });
    await wait(150);
    expect(roomOf(a).game.running).toBe(false);
    const b = await guest(a.room().code);
    await wait(150);
    expect(roomOf(a).game.running).toBe(false);
    b.send({ t: 'ready', on: true });
    await until(() => b.last('round'));
    a.send({ t: 'leave' }); b.send({ t: 'leave' });
  });
  it('min/max mọi ô cài đặt ở giao diện đều được server nhận nguyên', () => {
    for (const s of SETTINGS) for (const v of [s.min, s.max]) expect(sanitizeSettings({ [s.k]: v })[s.k], `${s.k}=${v}`).toBe(v);
  });
});
