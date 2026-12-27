// Worker + RoomDO chạy trong workerd: phòng, nối lại, object bị khởi động lại, dọn sạch.
import { abortAllDurableObjects, applyD1Migrations, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { afterEach, beforeAll, expect, it } from 'vitest';
import type { Env } from '../src/env.ts';

const E = env as unknown as Env & { MIGRATIONS: Parameters<typeof applyD1Migrations>[1] };
const worker = (exports as unknown as { default: Fetcher }).default;
const HOST = 'http://hub.test';
beforeAll(() => applyD1Migrations(E.DB, E.MIGRATIONS));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(f: () => T | Promise<T>, ms = 5000): Promise<NonNullable<T>> {
  for (const end = Date.now() + ms; Date.now() < end; await wait(20)) { const v = await f(); if (v) return v; }
  throw new Error('hết giờ chờ: ' + f);
}
const open: (() => void)[] = [];
afterEach(() => open.splice(0).forEach((f) => f()));

let ip = 0, n = 0;
const token = () => `token-${++n}-xxxxxxxxxxxxxxxx`;
const upgrade = (path: string, headers: Record<string, string> = {}) =>
  worker.fetch(HOST + path, { headers: { upgrade: 'websocket', origin: HOST, 'cf-connecting-ip': `10.0.0.${++ip}`, ...headers } });
async function client(game: string, query: string, tok = token()) {
  const ws = (await upgrade(`/ws/${game}?${query}`)).webSocket!;
  ws.accept();
  const log: any[] = [];
  let closed = false;
  ws.addEventListener('message', (e) => { log.push(JSON.parse(e.data as string)); });
  ws.addEventListener('close', () => { closed = true; });
  const c = {
    ws, log, token: tok,
    get closed() { return closed; },
    send: (m: object) => { try { ws.send(JSON.stringify(m)); } catch { /* đã đóng */ } },
    last: (t: string) => log.findLast((m) => m.t === t),
  };
  const ping = setInterval(() => c.send({ t: 'ping', c: 0 }), 1000);
  open.push(() => { clearInterval(ping); ws.close(); });
  c.send({ t: 'hello', name: tok.slice(0, 8), skin: 0, token: tok });
  await until(() => c.last('welcome'));
  return c;
}
async function host(game: string) {
  const c = await client(game, 'new=1');
  c.send({ t: 'create' });
  const code: string = (await until(() => c.last('room'))).room.code;
  return { c, code };
}
const stored = (game: string, code: string) =>
  runInDurableObject(E.ROOMS.getByName(`${game}:${code}`), async (_, state) => (await state.storage.list()).size);
const listed = async () => ((await (await worker.fetch(HOST + '/api/rooms')).json()) as { rooms: { game: string; code: string }[] }).rooms;

it('tạo, vào bằng mã, hai phòng không lẫn nhau', async () => {
  const a = await host('fishing'), b = await host('fishing');
  expect(a.code).toMatch(/^[A-Z]{4}$/);
  expect(b.code).not.toBe(a.code);
  const g = await client('fishing', `room=${a.code}`);
  g.send({ t: 'join', code: a.code });
  await until(() => g.last('room')?.room.players.length === 2);
  g.send({ t: 'chat', text: 'chào' });
  expect((await until(() => a.c.last('chat'))).text).toBe('chào');
  expect(b.c.last('chat')).toBeUndefined();
  expect(b.c.last('room').room.players).toHaveLength(1);
  await until(() => a.c.last('s'));
  await until(async () => (await listed()).filter((r) => r.code === a.code || r.code === b.code).length === 2);
  expect(await (await worker.fetch(HOST + '/api/rooms')).json()).toMatchObject({ lan: [] });
});

it('phòng không có: báo lỗi rồi đóng, không ghi gì', async () => {
  const c = await client('prop-hunt', 'room=QQQQ');
  c.send({ t: 'join', code: 'QQQQ' });
  await until(() => c.closed);
  expect(c.last('error').msg).toBe('Không tìm thấy phòng');
  expect(await stored('prop-hunt', 'QQQQ')).toBe(0);
});

it('từ chối nguồn lạ, game lạ, mã sai', async () => {
  expect((await upgrade('/ws/fishing?new=1', { origin: 'http://khac.test' })).status).toBe(403);
  expect((await upgrade('/ws/khong-co?new=1')).status).toBe(404);
  expect((await upgrade('/ws/fishing?room=12')).status).toBe(400);
  expect((await upgrade('/ws/fishing')).status).toBe(400);
});

it('đứt rồi nối lại đúng người; object khởi động lại thì mọi người về đúng chỗ', async () => {
  const a = await host('prop-hunt');
  const b = await client('prop-hunt', `room=${a.code}`);
  b.send({ t: 'join', code: a.code });
  await until(() => b.last('room')?.room.players.length === 2);
  const ids = [a.c.last('welcome').id, b.last('welcome').id];

  b.ws.close();
  await until(() => a.c.last('room').room.players.find((p: any) => p.id === ids[1])?.away);
  const b2 = await client('prop-hunt', `room=${a.code}`, b.token);
  expect(b2.last('welcome')).toMatchObject({ id: ids[1], resumed: true });

  a.c.send({ t: 'start' });
  await until(() => b2.last('round'));
  await until(async () => await stored('prop-hunt', a.code));
  await wait(1200);
  await abortAllDurableObjects();
  const a3 = await client('prop-hunt', `room=${a.code}`, a.c.token);
  const b3 = await client('prop-hunt', `room=${a.code}`, b.token);
  expect([a3.last('welcome'), b3.last('welcome')]).toMatchObject([{ id: ids[0], resumed: true }, { id: ids[1], resumed: true }]);
  const room = (await until(() => b3.last('room')?.room.players.every((p: any) => !p.away) && b3.last('room'))).room;
  expect(room).toMatchObject({ code: a.code, host: ids[0], phase: 'lobby' });
  expect((await until(() => b3.last('error'))).msg).toContain('cập nhật');
});

it('mọi người rời phòng thì lưu trữ và D1 sạch', async () => {
  const a = await host('fishing');
  await until(async () => (await listed()).some((r) => r.code === a.code));
  await until(async () => await stored('fishing', a.code));
  a.c.send({ t: 'leave' });
  await until(async () => (await stored('fishing', a.code)) === 0);
  await until(async () => !(await E.DB.prepare('SELECT 1 FROM rooms WHERE code = ?').bind(a.code).first()));
  expect(await runDurableObjectAlarm(E.ROOMS.getByName(`fishing:${a.code}`))).toBe(false);
});

it('Hầm Ngục: vào tầng, nhận snapshot, object khởi động lại thì chơi tiếp đúng tầng', async () => {
  const a = await host('dungeon');
  a.c.send({ t: 'start' });
  const floor = await until(() => a.c.last('floor'));
  expect(floor.n).toBe(1);
  await until(() => a.c.log.filter((m) => m.t === 's').length > 5);
  await until(async () => await stored('dungeon', a.code));
  await abortAllDurableObjects();
  const again = await client('dungeon', `room=${a.code}`, a.c.token);
  again.send({ t: 'join', code: a.code });
  const back = await until(() => again.last('floor'));
  expect([back.n, back.seed]).toEqual([floor.n, floor.seed]);
});

it('Đường Về: vào tàu, nhận snapshot, object khởi động lại thì chơi tiếp đúng hành tinh và đúng nơi', async () => {
  const a = await host('homebound');
  a.c.send({ t: 'skip' });
  const map = await until(() => a.c.log.findLast((m) => m.t === 'map' && m.place === 'reu'), 20_000);
  await until(() => a.c.log.filter((m) => m.t === 's').length > 5);
  // có người vào thì phòng lưu ngay, khỏi đợi kỳ lưu 15 giây; phải thấy bản lưu của hành tinh rồi mới tắt object
  const b = await client('homebound', `room=${a.code}`);
  b.send({ t: 'join', code: a.code });
  await until(() => runInDurableObject(E.ROOMS.getByName(`homebound:${a.code}`), async (_, state) =>
    ((await state.storage.get('room')) as any)?.data.rooms[0].state.game.save));
  await abortAllDurableObjects();
  const again = await client('homebound', `room=${a.code}`, a.c.token);
  const back = await until(() => again.last('map'));
  expect([back.place, back.seed]).toEqual(['reu', map.seed]);
});
