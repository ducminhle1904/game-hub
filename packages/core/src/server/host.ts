// Một tiến trình cho mọi game: http tĩnh + WebSocket /ws/<id game> + vòng lặp. Mỗi game có phòng, phiên và đồng hồ riêng.
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import type { CommonClientMsg, CommonServerMsg } from '../net/protocol.ts';
import { Player, newPlayerId } from './player.ts';
import type { Room } from './room.ts';
import { serveStatic } from './static.ts';
import { isObj, parseCommon } from './validate.ts';
import type { Obj } from './validate.ts';

export interface GameDef<P extends Player = Player, R extends Room<P> = Room<P>> {
  id: string;
  /** giây một tick mô phỏng */ dt: number;
  /** đọc tin riêng của game, null = bỏ */ parse: (m: Obj) => { t: string } | null;
  player: (id: number, name: string, skin: number, out: (s: string) => void) => P;
  room: (code: string, clock: { now: number }, settings: unknown) => R;
}

export const lanUrls = (port: number): string[] =>
  Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => `http://${i!.address}:${port}`);

const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Phòng, phiên và đồng hồ của một game. */
function lane(def: GameDef<any, any>, lan: string[]) {
  const rooms = new Map<string, Room>();
  const clock = { now: 0 };
  const newCode = (): string => {
    let c = '';
    do c = Array.from({ length: 4 }, () => CODE[Math.floor(Math.random() * CODE.length)]).join(''); while (rooms.has(c));
    return c;
  };
  /** token của client → kết nối đang giữ Player của token đó (giữ cả sau khi rớt mạng) */
  type Conn = { ws: WebSocket; p: Player; room: Room | null; token: string; replaced: boolean };
  const sessions = new Map<string, Conn>();
  const parse = (raw: string): { t: string } | null => {
    try {
      const m: unknown = JSON.parse(raw);
      if (!isObj(m)) return null;
      const common = parseCommon(m);
      return common !== undefined ? common : def.parse(m);
    } catch { return null; }
  };

  const connect = (ws: WebSocket): void => {
    const out = (s: string) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 1 << 20) ws.send(s); };
    const send = (m: CommonServerMsg<unknown, unknown>) => out(JSON.stringify(m));
    const c: Conn = { ws, p: def.player(newPlayerId(), 'Người chơi', 0, out), room: null, token: '', replaced: false };
    let budget = 300, last = Date.now();
    const leave = () => {
      if (!c.room) return;
      c.room.remove(c.p.id);
      if (c.room.empty) rooms.delete(c.room.code);
      c.room = null;
    };
    /** Nhận lại Player của người rớt mạng (hoặc của tab cũ còn mở). */
    const resume = (old: Conn) => {
      old.replaced = true;
      if (old.ws.readyState === old.ws.OPEN) old.ws.close(4001);
      c.p = old.p; c.room = old.room; old.room = null;
      Object.assign(c.p, { out, awaySince: 0 });
      c.p.resumed();
    };
    const handle = (msg: { t: string }) => {
      const m = msg as CommonClientMsg;
      let { p, room } = c;
      // Bị mời ra khỏi phòng
      if (room && !room.players.has(p.id)) room = c.room = null;
      switch (m.t) {
        case 'hello': {
          const old = m.token ? sessions.get(m.token) : undefined;
          const resumed = !room && !!old && old !== c && !!old.room?.players.has(old.p.id);
          if (resumed) { resume(old!); p = c.p; room = c.room; }
          if (m.token) sessions.set((c.token = m.token), c);
          p.name = m.name || p.name; p.skin = m.skin;
          send({ t: 'welcome', id: p.id, lan, resumed });
          if (resumed) { send({ t: 'room', room: room!.info() }); room!.changed(); room!.resume(p); }
          break;
        }
        case 'ping': send({ t: 'pong', c: m.c, now: clock.now }); break;
        case 'rooms': send({ t: 'rooms', list: [...rooms.values()].map((r) => r.listing()) }); break;
        case 'create': {
          leave();
          if (rooms.size >= 100) return send({ t: 'error', msg: 'Server đã đầy phòng' });
          const r: Room = def.room(newCode(), clock, m.settings);
          rooms.set(r.code, r); c.room = r; r.join(p);
          break;
        }
        case 'join': {
          const r = rooms.get(m.code);
          if (!r) return send({ t: 'error', msg: 'Không tìm thấy phòng' });
          if (r === room) return;
          leave();
          if (r.join(p)) c.room = r; else send({ t: 'error', msg: 'Phòng đã đầy' });
          break;
        }
        case 'leave': leave(); send({ t: 'room', room: null }); break;
        case 'profile': if (room) room.handle(p, m); else { p.name = m.name || p.name; p.skin = m.skin; } break;
        default: room?.handle(p, msg);
      }
    };
    let sent = 0, heard = performance.now();
    const pinger = setInterval(() => {
      sent = performance.now();
      if (sent - heard > 8000) return ws.terminate(); // socket chết (mất wifi, máy ngủ)
      if (ws.readyState === ws.OPEN) ws.ping();
    }, 2000);
    ws.on('pong', () => { heard = performance.now(); c.p.ping = Math.round(heard - sent); });
    ws.on('message', (data) => {
      if (c.replaced) return;
      const t = Date.now();
      budget = Math.min(300, budget + (t - last) * 0.2); last = t;
      if (budget < 1) return;
      budget--;
      const m = parse(String(data));
      if (!m) return;
      try { handle(m); } catch (e) { console.error(e); }
    });
    ws.on('error', () => {});
    ws.on('close', () => {
      clearInterval(pinger);
      if (c.replaced) return;
      // Rớt mạng khi đang ở phòng: giữ chỗ chờ nối lại
      if (c.token && c.room?.players.has(c.p.id)) { c.p.awaySince = clock.now; c.p.out = null; c.room.changed(); }
      else { leave(); if (sessions.get(c.token) === c) sessions.delete(c.token); }
    });
  };

  let acc = 0;
  const advance = (sec: number): void => {
    acc += sec;
    if (acc > 10 * def.dt) acc = 10 * def.dt; // không dồn tick khi máy đơ
    while (acc >= def.dt) {
      acc -= def.dt; clock.now += def.dt;
      for (const r of rooms.values()) {
        try { r.tick(); } catch (e) { console.error('Lỗi phòng', r.code, e); r.abort(); }
        if (r.empty) rooms.delete(r.code); // người vắng cuối cùng đã quá hạn
      }
      // Bỏ phiên đã hết hạn giữ chỗ
      for (const [t, s] of sessions) if (s.ws.readyState === s.ws.CLOSED && !s.room?.players.has(s.p.id)) sessions.delete(t);
    }
  };
  /** phòng còn người đang nối, cho trang hub */
  const open = () => [...rooms.values()]
    .filter((r) => [...r.players.values()].some((p) => !p.bot && !p.awaySince))
    .map((r) => {
      const { code, host, players: _, ...info } = r.listing();
      // bot nhường chỗ cho người thật nên không tính là đầy
      return { game: def.id, code, host, players: [...r.players.values()].filter((p) => !p.bot).length, max: r['rules'].maxPlayers, info };
    });
  return { rooms, connect, advance, open };
}

export async function startHost(opts: { port: number; root: string; games: GameDef<any, any>[] }): Promise<{ close: () => void; rooms: Record<string, Map<string, Room>> }> {
  const lan = lanUrls(opts.port);
  const lanes = new Map(opts.games.map((g) => [g.id, lane(g, lan)]));
  const server = http.createServer((req, res) => {
    if (req.url!.split('?')[0] === '/api/rooms') {
      if (req.method !== 'GET') return void res.writeHead(405, { allow: 'GET' }).end();
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return void res.end(JSON.stringify({ lan, rooms: [...lanes.values()].flatMap((l) => l.open()) }));
    }
    serveStatic(req, res, opts.root).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
  });
  await new Promise<void>((ok, fail) => { server.once('error', fail); server.listen(opts.port, '0.0.0.0', ok); });
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 64 * 1024 });
  server.on('upgrade', (req, socket, head) => {
    const l = lanes.get(/^\/ws\/([\w-]+)$/.exec(req.url!.split('?')[0])?.[1] ?? '');
    if (!l) { socket.on('error', () => {}); return void socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); }
    wss.handleUpgrade(req, socket, head, l.connect);
  });

  let prev = performance.now();
  const loop = setInterval(() => {
    const t = performance.now(), sec = (t - prev) / 1000; prev = t;
    for (const l of lanes.values()) l.advance(sec);
  }, 8);
  return {
    rooms: Object.fromEntries([...lanes].map(([id, l]) => [id, l.rooms])),
    close: () => { clearInterval(loop); for (const c of wss.clients) c.terminate(); wss.close(); server.close(); },
  };
}
