// Chơi chung trên server thật qua WebSocket.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClientMsg, CoopEvent, FishState, Pose, ServerMsg } from '../shared/coop.ts';
import { startServer } from '../server/index.ts';
import { parseGame } from '../server/protocol.ts';

const PORT = 5395;
let server: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => { server = await startServer({ port: PORT }); });
afterAll(() => server.close());

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(f: () => T, ms = 3000): Promise<NonNullable<T>> {
  for (const end = Date.now() + ms; Date.now() < end; await wait(10)) { const v = f(); if (v) return v; }
  throw new Error('hết giờ chờ: ' + f);
}
let n = 0;
async function client(token = `token-${Date.now()}-${n++}-xxxxxxxx`) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws/fishing`);
  const log: ServerMsg[] = [], events: CoopEvent[] = [];
  const c = {
    ws, log, events, token, id: 0,
    send: (m: ClientMsg) => ws.send(JSON.stringify(m)),
    last: <K extends ServerMsg['t']>(t: K) => log.findLast((m): m is Extract<ServerMsg, { t: K }> => m.t === t),
    ev: <K extends CoopEvent['e']>(e: K, ms?: number) => until(() => events.find((x): x is Extract<CoopEvent, { e: K }> => x.e === e), ms),
    me: (p: Partial<Pose> = {}) => c.send({
      t: 'me', legends: [], luck: false,
      p: { x: 0, y: 1, z: -27, yaw: 0, pitch: 0, v: 0, k: 'walk', rod: 'bamboo', reel: false, steer: 0, lower: false, lure: null, boat: null, aboard: 0, help: 0, f: null, ...p },
    }),
  };
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)) as ServerMsg; log.push(m); if (m.t === 'ev') events.push(...m.l); };
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  c.send({ t: 'hello', name: 'P' + n, skin: 0, token });
  c.id = (await until(() => c.last('welcome'))).id;
  return c;
}
/** Sự kiện 'landed' của đúng người câu (của lượt trước có thể còn đang trên đường). */
const landed = (c: Client, by: number) => until(() => c.events.find((e): e is Extract<CoopEvent, { e: 'landed' }> => e.e === 'landed' && e.by === by));
type Client = Awaited<ReturnType<typeof client>>;
async function pair() {
  const a = await client();
  a.send({ t: 'create', settings: { isle: 'bay', hour: 12, weather: 'clear' } as never });
  const code = (await until(() => a.last('room')?.room)).code;
  const b = await client();
  b.send({ t: 'join', code });
  await until(() => b.last('room')?.room);
  const room = server.rooms.get(code)!;
  a.me(); b.me({ x: 1 });
  await until(() => a.last('s')?.p.length === 2 && room.school.agents.length > 5);
  return { a, b, room };
}
type Room = Awaited<ReturnType<typeof pair>>['room'];
/** Quăng rồi ép một con cắn ngay, khỏi chờ đàn cá. */
async function hook(c: Client, room: Room) {
  c.events.length = 0;
  c.send({ t: 'cast', x: -9, z: -22, bait: 'worm' });
  await c.ev('splash');
  await wait(120);
  const f = room.school.agents.find((x) => x.state === 'wander' || x.by === c.id)!;
  Object.assign(f, { state: 'bite', by: c.id, timer: 30 });
  c.send({ t: 'strike' });
  await until(() => c.events.find((e) => e.e === 'hooked' && e.by === c.id));
  return f.id;
}

describe('server chơi chung', () => {
  it('cá cắn, giật, chia cá cho người giúp, chuỗi cá', { timeout: 40000 }, async () => {
    const { a, b } = await pair();
    a.send({ t: 'cast', x: -9, z: -22, bait: 'worm' });
    await until(() => a.events.find((e) => e.e === 'bite' && e.by === a.id), 30000);
    a.send({ t: 'strike' });
    const h = (await a.ev('hooked')) as unknown as { fish: FishState };
    expect(h.fish.by).toBe(a.id);
    b.me({ x: 1, help: a.id, k: 'help' });
    await wait(150);
    a.send({ t: 'end', fish: h.fish.id, res: 'landed', net: 0 });
    const got = await b.ev('landed');
    expect(got).toMatchObject({ by: a.id, share: [b.id], net: 0, streak: 1 });
    expect(got.bonus).toBe(Math.round(got.c.value * 0.1));
    expect(got.c.species).toBe(h.fish.species);
  });
  it('người khác câu nối tiếp thì tăng bậc; vợt được chia; tự xưng người vợt thì không', async () => {
    const { a, b, room } = await pair();
    let fish = await hook(a, room);
    a.send({ t: 'end', fish, res: 'landed', net: b.id });
    expect(await landed(a, a.id)).toMatchObject({ share: [], net: 0, streak: 0 });
    fish = await hook(b, room);
    b.send({ t: 'end', fish, res: 'landed', net: 0 });
    expect(await landed(b, b.id)).toMatchObject({ streak: 1 });
    fish = await hook(a, room);
    const f = room.school.agents.find((x) => x.id === fish)!;
    b.me({ x: f.x, z: f.z });
    await wait(100);
    b.send({ t: 'scoop', to: a.id });
    expect(await a.ev('scoop')).toMatchObject({ from: b.id, to: a.id });
    a.send({ t: 'end', fish, res: 'landed', net: b.id });
    expect(await landed(a, a.id)).toMatchObject({ share: [b.id], net: b.id, streak: 2 });
    expect(room.meter).toBeGreaterThan(0.2);
  });
  it('rớt mạng: cá sổng, nối lại nhận đủ snapshot', async () => {
    const { a, b, room } = await pair();
    await hook(b, room);
    a.events.length = 0;
    b.ws.close();
    expect(await a.ev('lost')).toMatchObject({ by: b.id, res: 'escaped' });
    const again = await client(b.token);
    expect(again.id).toBe(b.id);
    expect(again.last('welcome')!.resumed).toBe(true);
    const s = await until(() => again.log.find((m): m is Extract<ServerMsg, { t: 's' }> => m.t === 's' && !!m.f));
    expect(s.f!.length).toBeGreaterThan(5);
    expect(s.w.isle).toBe('bay');
  });
  it('bỏ phiếu đi đảo: từ chối thì huỷ, đủ người đồng ý thì đi', async () => {
    const { a, b } = await pair();
    a.send({ t: 'sail', isle: 'frost' });
    expect(await b.ev('voyage')).toMatchObject({ k: 'ask', isle: 'frost', by: a.id });
    b.send({ t: 'vote', on: false });
    await until(() => a.events.find((e) => e.e === 'voyage' && e.k === 'cancel'));
    a.events.length = 0;
    a.send({ t: 'sail', isle: 'frost' });
    await a.ev('voyage');
    b.send({ t: 'vote', on: true });
    await until(() => a.events.find((e) => e.e === 'voyage' && e.k === 'go'));
    await until(() => a.last('s')?.w.isle === 'frost' && a.last('room')?.room?.isle === 'frost');
  });
  it('thanh mực đầy thì mực nổi, quăng trúng thì mắc dây', async () => {
    const { a, room } = await pair();
    room.meter = 1;
    await until(() => a.events.find((e) => e.e === 'giant' && e.k === 'near'));
    a.send({ t: 'cast', x: room.giant!.state.x, z: room.giant!.state.z, bait: 'worm' });
    await until(() => a.events.find((e) => e.e === 'giant' && e.k === 'hook' && e.id === a.id), 3000);
    await until(() => a.last('s')?.w.giant?.lines.some((l) => l.id === a.id));
  });
  it('gói rác không làm chết server', async () => {
    for (const m of [{ t: 'me', p: null }, { t: 'me', p: { x: 'a' } }, { t: 'cast', x: NaN }, { t: 'end' }, { t: 'sail', isle: 'mars' }, { t: 'emote', n: {} }])
      expect(parseGame(m as never)).toBeNull();
    const { a } = await pair();
    for (const s of ['{', '[]', 'null', '{"t":"me","p":{"x":1e999,"y":0,"z":0}}', '{"t":"me","p":{"x":0,"y":0,"z":0,"f":5,"boat":[],"rod":"__proto__"},"legends":7}', '{"t":"cast","x":0,"z":0,"bait":"toString"}', '{"t":"scoop","to":999}', '{"t":"create","settings":{"isle":1}}', '{"t":"strike"}'])
      a.ws.send(s);
    a.send({ t: 'ping', c: 1 });
    await until(() => a.last('pong'));
  });
});
