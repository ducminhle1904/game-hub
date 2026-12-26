// API người chơi: hồ sơ, đăng nhập Google, bản lưu, lịch sử. Lỗi luôn là { error } tiếng Việt.
import type { Env } from '../env.ts';
import { verifyGoogle } from './google.ts';
import { history } from './history.ts';
import { DAY, clearCookie, endSession, sessionUser, startSession, touch, type User } from './session.ts';

const BODY_MAX = 64 * 1024, SAVE_MAX = 32 * 1024, SKINS = 5;
const KEYS = ['fishing', 'prop-hunt', 'dungeon'];

class Fail extends Error { constructor(readonly status: number, message: string) { super(message); } }
const reply = (data: unknown, status = 200, cookie?: string | null) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store', ...(cookie ? { 'set-cookie': cookie } : {}) } });

async function body(request: Request): Promise<Record<string, unknown>> {
  const big = () => new Fail(413, 'Dữ liệu quá lớn');
  if (Number(request.headers.get('content-length')) > BODY_MAX) throw big();
  const raw = await request.arrayBuffer();
  if (raw.byteLength > BODY_MAX) throw big();
  try {
    const v: unknown = JSON.parse(new TextDecoder().decode(raw));
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch { /* rơi xuống lỗi chung */ }
  throw new Fail(400, 'Dữ liệu không đọc được');
}
async function limit(env: Env, key: string): Promise<void> {
  if (!(await env.LIMIT_API.limit({ key })).success) throw new Fail(429, 'Thao tác nhanh quá, đợi một phút rồi thử lại');
}
const ip = (request: Request) => `ip:${request.headers.get('cf-connecting-ip') ?? 'local'}`;
const profile = (b: Record<string, unknown>) => ({
  name: typeof b.name === 'string' ? b.name.trim().slice(0, 16) : '',
  skin: Number.isInteger(b.skin) && (b.skin as number) >= 0 && (b.skin as number) < SKINS ? (b.skin as number) : 0,
});
const view = (u: Pick<User, 'id' | 'name' | 'skin' | 'google_sub'>) => ({ id: u.id, name: u.name, skin: u.skin, google: !!u.google_sub });

async function createUser(env: Env, name: string, skin: number, sub: string | null): Promise<User> {
  const id = crypto.randomUUID(), now = Date.now();
  await env.DB.prepare('INSERT INTO users (id, google_sub, name, skin, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, sub, name, skin, now, now).run();
  return { id, google_sub: sub, name, skin, seen_at: now };
}

// ───── bản lưu ─────
interface Row { key: string; data: string; updated_at: number }
const savesOf = async (env: Env, id: string) =>
  (await env.DB.prepare('SELECT key, data, updated_at FROM saves WHERE user_id = ?').bind(id).all<Row>()).results;

const stable = (v: unknown): string => Array.isArray(v) ? `[${v.map(stable).join()}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join()}}`
  : JSON.stringify(v);
/** Phần tính là tiến độ: giờ trong game, thời tiết, cài đặt máy và mã trận gần nhất không tính. */
function progressOf(data: string): string {
  const o = JSON.parse(data) as Record<string, unknown>;
  const { hour: _h, day: _d, weather: _w, settings: _s, last: _l, ...rest } = o;
  return stable(rest);
}
function summary(rows: Row[]): Record<string, object> {
  return Object.fromEntries(rows.map((r) => {
    const o = JSON.parse(r.data) as { coins?: number; log?: object; matches?: number; wins?: number };
    const at = r.updated_at;
    return [r.key, r.key === 'fishing' ? { coins: o.coins ?? 0, species: Object.keys(o.log ?? {}).length, at } : { matches: o.matches ?? 0, wins: o.wins ?? 0, at }];
  }));
}

async function google(request: Request, env: Env): Promise<Response> {
  if (!env.GOOGLE_CLIENT_ID) throw new Fail(404, 'Chưa bật đăng nhập Google');
  await limit(env, ip(request));
  const b = await body(request);
  let sub: string | null;
  try { sub = typeof b.credential === 'string' ? await verifyGoogle(b.credential, env.GOOGLE_CLIENT_ID) : null; }
  catch { throw new Fail(503, 'Chưa hỏi được Google, thử lại sau'); }
  if (!sub) throw new Fail(401, 'Đăng nhập Google không hợp lệ, thử lại');

  const cur = await sessionUser(request, env);
  const found = await env.DB.prepare('SELECT id, google_sub, name, skin, seen_at FROM users WHERE google_sub = ?').bind(sub).first<User>();
  const guest = cur && !cur.google_sub ? cur : null;
  let account: User;
  if (!found) {
    if (guest) {
      await env.DB.prepare('UPDATE users SET google_sub = ? WHERE id = ?').bind(sub, guest.id).run();
      account = { ...guest, google_sub: sub };
    } else account = await createUser(env, '', 0, sub);
  } else {
    account = found;
    if (guest) {
      const mine = await savesOf(env, guest.id), theirs = await savesOf(env, account.id);
      const clash = mine.filter((m) => theirs.some((t) => t.key === m.key && progressOf(t.data) !== progressOf(m.data)));
      const keep = b.keep === 'account' || b.keep === 'device' ? b.keep : null;
      if (clash.length && !keep) {
        return reply({
          error: 'Tài khoản này đã có tiến độ khác với máy này',
          account: summary(theirs.filter((t) => clash.some((c) => c.key === t.key))), device: summary(clash),
        }, 409);
      }
      const move = mine.filter((m) => !theirs.some((t) => t.key === m.key) || (keep === 'device' && clash.includes(m)));
      await env.DB.batch([
        // rev tăng tiếp từ bản của tài khoản, để máy đang giữ rev cũ biết là đã đổi
        ...move.map((m) => env.DB.prepare('INSERT INTO saves (user_id, key, data, rev, updated_at) VALUES (?, ?, ?, 1, ?) ON CONFLICT (user_id, key) DO UPDATE SET data = excluded.data, rev = saves.rev + 1, updated_at = excluded.updated_at')
          .bind(account.id, m.key, m.data, m.updated_at)),
        env.DB.prepare('UPDATE OR IGNORE match_players SET user_id = ? WHERE user_id = ?').bind(account.id, guest.id),
        env.DB.prepare('DELETE FROM users WHERE id = ?').bind(guest.id),
      ]);
    }
  }
  return reply({ user: view(account) }, 200, await startSession(request, env, account.id));
}

async function save(request: Request, env: Env, user: User | null, key: string, cookie: string | null): Promise<Response> {
  if (!KEYS.includes(key)) throw new Fail(404, 'Không có loại bản lưu này');
  const read = () => env.DB.prepare('SELECT data, rev, updated_at AS at FROM saves WHERE user_id = ? AND key = ?').bind(user!.id, key).first<{ data: string; rev: number; at: number }>();
  if (request.method === 'GET') {
    const row = user && (await read());
    if (!row) throw new Fail(404, 'Chưa có bản lưu');
    return reply({ ...row, data: JSON.parse(row.data) }, 200, cookie);
  }
  if (request.method !== 'PUT') throw new Fail(405, 'Không hỗ trợ lệnh này');
  if (!user) throw new Fail(401, 'Chưa có hồ sơ');
  await limit(env, `save:${user.id}`);
  const b = await body(request), base = b.base;
  if (!b.data || typeof b.data !== 'object' || Array.isArray(b.data) || !Number.isInteger(base) || (base as number) < 0) throw new Fail(400, 'Bản lưu không đúng dạng');
  const data = JSON.stringify(b.data);
  if (new TextEncoder().encode(data).length > SAVE_MAX) throw new Fail(413, 'Bản lưu quá lớn');
  const now = Date.now();
  // một câu lệnh để hai máy gửi cùng lúc chỉ một máy thắng
  const done = await (base === 0
    ? env.DB.prepare('INSERT INTO saves (user_id, key, data, rev, updated_at) VALUES (?, ?, ?, 1, ?) ON CONFLICT DO NOTHING RETURNING rev').bind(user.id, key, data, now)
    : env.DB.prepare('UPDATE saves SET data = ?, rev = rev + 1, updated_at = ? WHERE user_id = ? AND key = ? AND rev = ? RETURNING rev').bind(data, now, user.id, key, base)
  ).first<{ rev: number }>();
  if (done) return reply({ rev: done.rev }, 200, cookie);
  const row = await read();
  return reply({ error: 'Bản lưu đã đổi ở máy khác', data: row ? JSON.parse(row.data) : null, rev: row?.rev ?? 0, at: row?.at ?? 0 }, 409);
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url), path = url.pathname, method = request.method;
  if (method !== 'GET') {
    let host = '';
    try { host = new URL(request.headers.get('origin') ?? '').host; } catch { /* thiếu hoặc "null" */ }
    if (host !== url.host) throw new Fail(403, 'Yêu cầu không đến từ trang này');
  }
  if (path === '/api/auth/google' && method === 'POST') return google(request, env);
  if (path === '/api/auth/logout' && method === 'POST') return reply({}, 200, await endSession(request, env));

  const user = await sessionUser(request, env);
  const cookie = user ? await touch(request, env, user) : null;
  if (path.startsWith('/api/save/')) return save(request, env, user, path.slice('/api/save/'.length), cookie);
  if (path === '/api/history' && method === 'GET') return reply({ list: user ? await history(env, user.id) : [] }, 200, cookie);
  if (path === '/api/me') {
    const googleId = env.GOOGLE_CLIENT_ID || null;
    if (method === 'GET') return reply({ user: user ? view(user) : null, google: googleId }, 200, cookie);
    if (method === 'POST') {
      const { name, skin } = profile(await body(request));
      if (!user) {
        await limit(env, ip(request));
        const made = await createUser(env, name, skin, null);
        return reply({ user: view(made), google: googleId }, 200, await startSession(request, env, made.id));
      }
      await limit(env, `save:${user.id}`);
      if (name !== user.name || skin !== user.skin) await env.DB.prepare('UPDATE users SET name = ?, skin = ? WHERE id = ?').bind(name, skin, user.id).run();
      return reply({ user: view({ ...user, name, skin }), google: googleId }, 200, cookie);
    }
    if (method === 'DELETE') {
      // khoá ngoại xoá theo phiên, bản lưu và dòng lịch sử của người này
      if (user) await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
      return reply({}, 200, clearCookie(request));
    }
  }
  throw new Fail(404, 'Không có địa chỉ này');
}

export async function api(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
  try { return await route(request, env); }
  catch (e) {
    if (e instanceof Fail) return reply({ error: e.message }, e.status);
    console.error('api', e);
    return reply({ error: 'Máy chủ đang trục trặc, thử lại sau' }, 500);
  }
}

export async function cleanup(env: Env): Promise<void> {
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM users WHERE google_sub IS NULL AND seen_at < ?').bind(now - 180 * DAY),
    env.DB.prepare('DELETE FROM matches WHERE at < ?').bind(now - 365 * DAY),
  ]);
}
