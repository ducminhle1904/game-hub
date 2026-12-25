// Server: http tĩnh (dist/) + WebSocket /ws + vòng lặp 60Hz.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { DT, PORT } from '../shared/config.ts';
import type { ClientMsg, ServerMsg } from '../shared/types.ts';
import type { MapProvider } from './game.ts';
import { Player } from './player.ts';
import { Room, newPlayerId } from './room.ts';
import { parseRaw } from './protocol.ts';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
};
const COMPRESS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.wasm', '.glb', '.gltf']);
const br = promisify(zlib.brotliCompress), gz = promisify(zlib.gzip);
const cache = new Map<string, { mtime: number; body: Buffer }>();

export async function serveStatic(req: http.IncomingMessage, res: http.ServerResponse, root = DIST): Promise<void> {
  const end = (code: number, text: string) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); res.end(text); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, 'Method not allowed');
  let url: string;
  try { url = decodeURIComponent((req.url ?? '/').split('?')[0]); } catch { return end(400, 'Bad request'); }
  if (url.includes('\0') || url.split(/[\\/]/).includes('..')) return end(403, 'Forbidden');
  let file = path.join(root, url);
  if (file !== root && !file.startsWith(root + path.sep)) return end(403, 'Forbidden');
  let st = await stat(file).catch(() => null);
  if (st?.isDirectory() || (!st && !path.extname(url))) { file = path.join(root, 'index.html'); st = await stat(file).catch(() => null); }
  if (!st?.isFile()) return end(404, 'Not found');
  const ext = path.extname(file).toLowerCase();
  const headers: Record<string, string> = {
    'content-type': MIME[ext] ?? 'application/octet-stream',
    'cache-control': url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  };
  const accept = String(req.headers['accept-encoding'] ?? '');
  const enc = !COMPRESS.has(ext) ? '' : /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : '';
  let body: Buffer;
  const key = enc + ':' + file, hit = cache.get(key);
  if (hit && hit.mtime === st.mtimeMs) body = hit.body;
  else {
    body = await readFile(file);
    if (enc === 'br') body = await br(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });
    else if (enc === 'gzip') body = await gz(body);
    if (enc) cache.set(key, { mtime: st.mtimeMs, body });
  }
  if (enc) { headers['content-encoding'] = enc; headers.vary = 'accept-encoding'; }
  headers['content-length'] = String(body.length);
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

/** Đọc MAPS lười: map lỗi/chưa có thì server vẫn chạy. */
export async function loadMaps(): Promise<MapProvider> {
  try {
    const m = await import('../shared/maps/index.ts');
    return { ids: m.MAPS.map((x) => x.id), build: m.buildMap };
  } catch (e) {
    console.error('Không tải được map:', (e as Error).message);
    return { ids: [], build: () => { throw new Error('chưa có map'); } };
  }
}
const lanUrls = (port: number): string[] =>
  Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => `http://${i!.address}:${port}`);

const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export async function startServer(opts: { port: number; maps?: MapProvider }): Promise<{ close: () => void; rooms: Map<string, Room> }> {
  const maps = opts.maps ?? (await loadMaps());
  const rooms = new Map<string, Room>();
  const clock = { now: 0 };
  const lan = lanUrls(opts.port);
  const server = http.createServer((req, res) => {
    serveStatic(req, res).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
  });
  await new Promise<void>((ok, fail) => { server.once('error', fail); server.listen(opts.port, '0.0.0.0', ok); });
  const wss = new WebSocketServer({ server, path: '/ws', perMessageDeflate: false, maxPayload: 64 * 1024 });

  const newCode = (): string => {
    let c = '';
    do c = Array.from({ length: 4 }, () => CODE[Math.floor(Math.random() * CODE.length)]).join(''); while (rooms.has(c));
    return c;
  };
  /** token của client → kết nối đang giữ Player của token đó (giữ cả sau khi rớt mạng) */
  type Conn = { ws: WebSocket; p: Player; room: Room | null; token: string; replaced: boolean };
  const sessions = new Map<string, Conn>();
  wss.on('connection', (ws: WebSocket) => {
    const out = (s: string) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 1 << 20) ws.send(s); };
    const send = (m: ServerMsg) => out(JSON.stringify(m));
    const c: Conn = { ws, p: new Player(newPlayerId(), 'Người chơi', 0, false, out), room: null, token: '', replaced: false };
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
      Object.assign(c.p, { out, awaySince: 0, queue: [], lastQ: 0, ack: 0 });
    };
    const handle = (m: ClientMsg) => {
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
          if (resumed) {
            send({ t: 'room', room: room!.info() }); room!.changed();
            if (room!.game.running) room!.game.sendRound(p);
          }
          break;
        }
        case 'ping': send({ t: 'pong', c: m.c, now: clock.now }); break;
        case 'rooms': send({ t: 'rooms', list: [...rooms.values()].map((r) => r.listing()) }); break;
        case 'create': {
          leave();
          if (rooms.size >= 100) return send({ t: 'error', msg: 'Server đã đầy phòng' });
          const r = new Room(newCode(), maps, clock, m.settings);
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
        default: room?.handle(p, m);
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
      const m = parseRaw(String(data));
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
  });

  let prev = performance.now(), acc = 0;
  const loop = setInterval(() => {
    const t = performance.now();
    acc += (t - prev) / 1000; prev = t;
    if (acc > 10 * DT) acc = 10 * DT; // không dồn tick khi máy đơ
    while (acc >= DT) {
      acc -= DT; clock.now += DT;
      for (const r of rooms.values()) {
        try { r.tick(); } catch (e) { console.error('Lỗi phòng', r.code, e); r.game.stop(); }
        if (r.empty) rooms.delete(r.code); // người vắng cuối cùng đã quá hạn
      }
      // Bỏ phiên đã hết hạn giữ chỗ
      for (const [t, s] of sessions) if (s.ws.readyState === s.ws.CLOSED && !s.room?.players.has(s.p.id)) sessions.delete(t);
    }
  }, 8);
  return { rooms, close: () => { clearInterval(loop); for (const c of wss.clients) c.terminate(); wss.close(); server.close(); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || PORT;
  startServer({ port }).then(() => {
    console.log(`Prop Hunt server:\n  http://localhost:${port}`);
    for (const u of lanUrls(port)) console.log(`  ${u}`);
  }).catch((e: NodeJS.ErrnoException) => {
    console.error(e.code === 'EADDRINUSE' ? `Cổng ${port} đang được dùng. Đặt PORT=<cổng khác> rồi chạy lại.` : e);
    process.exit(1);
  });
}
