// Hai game giả trên cùng một host: phòng, chat, nối lại, và không game nào dùng được mã hay token của game kia.
import { tmpdir } from 'node:os';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { startHost } from '../src/server/host.ts';
import type { GameDef } from '../src/server/host.ts';
import { Player } from '../src/server/player.ts';
import { Room } from '../src/server/room.ts';

class Fake extends Room {
  running = false;
  start() { this.running = true; }
  stop() { this.running = false; }
  abort() { this.running = false; }
  protected step() {}
  protected applySettings() {}
}
const fake = (id: string): GameDef => ({
  id, dt: 1 / 60, parse: () => null,
  player: (pid, name, skin, out) => new Player(pid, name, skin, false, out),
  room: (code, clock) => new Fake(code, clock, { maxPlayers: 4, awayGrace: 30, awayGraceLobby: 30, resync: 120 }),
});

const PORT = 5392;
let host: Awaited<ReturnType<typeof startHost>>;
beforeAll(async () => { host = await startHost({ port: PORT, root: tmpdir(), games: [fake('a'), fake('b')] }); });
afterAll(() => host.close());

async function until<T>(f: () => T): Promise<NonNullable<T>> {
  for (const end = Date.now() + 3000; Date.now() < end; await new Promise((r) => setTimeout(r, 10))) { const v = f(); if (v) return v; }
  throw new Error('hết giờ chờ: ' + f);
}
async function client(game: string, token: string) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws/${game}`), log: any[] = [];
  ws.on('message', (d) => log.push(JSON.parse(String(d))));
  await new Promise((ok, fail) => ws.once('open', ok).once('error', fail));
  const c = { ws, send: (m: object) => ws.send(JSON.stringify(m)), last: (t: string) => log.findLast((m) => m.t === t) };
  c.send({ t: 'hello', name: token, skin: 0, token });
  await until(() => c.last('welcome'));
  return c;
}

it('vào phòng, chat, nối lại bằng token; hai game không lẫn nhau', async () => {
  const TA = 'token-aaaaaaaaaaaaaaaa', TB = 'token-bbbbbbbbbbbbbbbb';
  const a = await client('a', TA), b = await client('a', TB);
  a.send({ t: 'create' });
  const code: string = (await until(() => a.last('room'))).room.code;
  b.send({ t: 'join', code });
  await until(() => b.last('room')?.room.players.length === 2);
  b.send({ t: 'chat', text: 'chào' });
  expect((await until(() => a.last('chat'))).text).toBe('chào');

  // game kia: không thấy phòng, không vào được, token không nhận lại ai
  const x = await client('b', TB);
  expect(x.last('welcome').resumed).toBe(false);
  x.send({ t: 'rooms' });
  expect((await until(() => x.last('rooms'))).list).toEqual([]);
  x.send({ t: 'join', code });
  expect((await until(() => x.last('error'))).msg).toBe('Không tìm thấy phòng');

  const id = b.last('welcome').id;
  b.ws.terminate();
  await until(() => host.rooms.a.get(code)!.players.get(id)!.awaySince);
  expect(host.rooms.b.size).toBe(0);
  const b2 = await client('a', TB);
  expect(b2.last('welcome')).toMatchObject({ id, resumed: true });
  expect((await until(() => b2.last('room'))).room.code).toBe(code);
});

it('đường dẫn ws lạ bị từ chối', async () => {
  for (const path of ['/ws', '/ws/', '/ws/khong-co', '/ws/a/b', '/khac']) {
    const ws = new WebSocket(`ws://localhost:${PORT}${path}`);
    const ok = await new Promise((r) => ws.once('open', () => r(true)).once('error', () => r(false)));
    expect(ok, path).toBe(false);
  }
});

it('/api/rooms chỉ liệt kê phòng còn người đang nối', async () => {
  const url = `http://localhost:${PORT}/api/rooms`;
  const list = async () => ((await (await fetch(url)).json()) as { rooms: any[] }).rooms;
  const a = await client('b', 'token-cccccccccccccccc');
  a.send({ t: 'create' });
  const code: string = (await until(() => a.last('room'))).room.code;
  const res = await fetch(url);
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect((await list()).find((r) => r.code === code)).toEqual({ game: 'b', code, host: 'token-cccccccccc', players: 1, max: 4, info: {} });
  expect((await fetch(url, { method: 'POST' })).status).toBe(405);
  a.ws.terminate(); // còn giữ chỗ nhưng không ai đang nối
  await until(() => [...host.rooms.b.get(code)!.players.values()][0].awaySince);
  expect((await list()).some((r) => r.code === code)).toBe(false);
});
