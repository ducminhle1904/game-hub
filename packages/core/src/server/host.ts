// Một tiến trình cho mọi game: http tĩnh + WebSocket /ws/<id game> + vòng lặp. Mỗi game có phòng, phiên và đồng hồ riêng.
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { lane } from './lane.ts';
import type { GameDef, Lane } from './lane.ts';
import type { Room } from './room.ts';
import { serveStatic } from './static.ts';

export type { GameDef } from './lane.ts';

export const lanUrls = (port: number): string[] =>
  Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => `http://${i!.address}:${port}`);

function attach(l: Lane, ws: WebSocket): void {
  const link = l.connect({
    send: (s) => ws.send(s),
    close: (code) => (code ? ws.close(code) : ws.terminate()),
    get open() { return ws.readyState === ws.OPEN; },
    backlog: () => ws.bufferedAmount,
  });
  ws.on('message', (data) => link.message(String(data)));
  ws.on('error', () => {});
  ws.on('close', link.closed);
}

export async function startHost(opts: { port: number; root: string; games: GameDef<any, any>[] }): Promise<{ close: () => void; rooms: Record<string, Map<string, Room>> }> {
  const lan = lanUrls(opts.port);
  const lanes = new Map(opts.games.map((g) => [g.id, lane(g, { lan })]));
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
    wss.handleUpgrade(req, socket, head, (ws) => attach(l, ws));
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
