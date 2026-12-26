// Worker: nối WebSocket vào đúng phòng, danh sách phòng, còn lại giao cho API và file tĩnh.
import { isCode, randomCode } from '@hub/core/server/lane.ts';
import { api, cleanup } from './api/index.ts';
import { userOf } from './api/session.ts';
import type { Env } from './env.ts';
import { GAMES } from './games.ts';
export { RoomDO } from './room.ts';

/** ms: dòng phòng quá hạn này không còn được liệt kê / bị cron xoá */
const STALE = 75_000, DEAD = 3600_000, TRIES = 5;
const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Nhận kết nối chỉ để nói lý do rồi đóng: trình duyệt không đọc được lỗi HTTP của WebSocket. */
function refuse(msg: string): Response {
  const [client, ws] = Object.values(new WebSocketPair());
  ws.accept();
  ws.send(JSON.stringify({ t: 'error', msg }));
  ws.close(1000);
  return new Response(null, { status: 101, webSocket: client });
}

async function join(request: Request, env: Env, url: URL, game: string): Promise<Response> {
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return fail(426, 'Cần kết nối WebSocket');
  const origin = request.headers.get('origin');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== url.host) return fail(403, 'Nguồn không hợp lệ');
  if (!GAMES[game]) return fail(404, 'Không có game này');
  const create = url.searchParams.has('new'), room = (url.searchParams.get('room') ?? '').toUpperCase();
  if (!create && !isCode(room)) return fail(400, 'Mã phòng không hợp lệ');
  try {
    if (create && !(await env.LIMIT_ROOMS.limit({ key: request.headers.get('cf-connecting-ip') ?? '' })).success) return refuse('Bạn tạo phòng nhanh quá, chờ một phút nhé');
    const headers = new Headers(request.headers);
    headers.delete('x-uid');
    const uid = await userOf(request, env).catch(() => null);
    if (uid) headers.set('x-uid', uid);
    for (let i = 0; i < (create ? TRIES : 1); i++) {
      const code = create ? randomCode() : room;
      const res = await env.ROOMS.getByName(`${game}:${code}`).fetch(`https://room/${game}/${code}${create ? '?new=1' : ''}`, { headers });
      if (res.status !== 409) return res;
    }
    return refuse('Server đã đầy phòng');
  } catch (e) {
    console.error('Không nối được phòng', e);
    return fail(503, 'Máy chủ đang bận, thử lại sau');
  }
}

async function rooms(env: Env): Promise<Response> {
  let list: object[] = [];
  try {
    const { results } = await env.DB.prepare('SELECT game, code, host, players, max, info FROM rooms WHERE updated_at > ?').bind(Date.now() - STALE).all<{ info: string }>();
    list = results.map((r) => ({ ...r, info: JSON.parse(r.info) as object }));
  } catch (e) { console.error('Không đọc được danh sách phòng', e); }
  return Response.json({ lan: [], rooms: list }, { headers: { 'cache-control': 'no-store' } });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const ws = /^\/ws\/([\w-]+)$/.exec(url.pathname);
    if (ws) return join(request, env, url, ws[1]);
    if (url.pathname.startsWith('/ws')) return fail(404, 'Không có đường này');
    if (url.pathname === '/api/rooms') return request.method === 'GET' ? rooms(env) : new Response(null, { status: 405, headers: { allow: 'GET' } });
    if (url.pathname.startsWith('/api/')) return api(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(Promise.allSettled([cleanup(env), env.DB.prepare('DELETE FROM rooms WHERE updated_at < ?').bind(Date.now() - DEAD).run()]));
  },
} satisfies ExportedHandler<Env>;
