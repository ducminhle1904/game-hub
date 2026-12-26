// Phiên đăng nhập: cookie ngẫu nhiên, D1 chỉ giữ SHA-256 của nó.
import type { Env } from '../env.ts';

export const DAY = 86_400_000, SESSION_MS = 180 * DAY;
const NAME = 'hub_s';

const tokenOf = (request: Request) => new RegExp(`(?:^|;\\s*)${NAME}=([A-Za-z0-9_-]{43})(?:;|$)`).exec(request.headers.get('cookie') ?? '')?.[1] ?? null;
async function hashOf(token: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}
function cookie(request: Request, value: string, maxAge: number): string {
  const u = new URL(request.url);
  // vài trình duyệt không nhận cookie Secure trên http://localhost
  const secure = u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1') ? '' : '; Secure';
  return `${NAME}=${value}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

export interface User { id: string; google_sub: string | null; name: string; skin: number; seen_at: number }
export async function sessionUser(request: Request, env: Env): Promise<User | null> {
  const token = tokenOf(request);
  if (!token) return null;
  return env.DB.prepare('SELECT u.id, u.google_sub, u.name, u.skin, u.seen_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires_at > ?')
    .bind(await hashOf(token), Date.now()).first<User>();
}
/** Người dùng của cookie trong request, null = chưa có. Chỉ đọc. */
export async function userOf(request: Request, env: Env): Promise<string | null> { return (await sessionUser(request, env))?.id ?? null; }

/** Ghi lần ghé nhiều nhất mỗi ngày một lần, đồng thời gia hạn phiên. Trả cookie mới nếu có ghi. */
export async function touch(request: Request, env: Env, user: User): Promise<string | null> {
  const now = Date.now(), token = tokenOf(request);
  if (!token || now - user.seen_at < DAY) return null;
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET seen_at = ? WHERE id = ?').bind(now, user.id),
    env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE hash = ?').bind(now + SESSION_MS, await hashOf(token)),
  ]);
  return cookie(request, token, SESSION_MS / 1000);
}

/** Phiên mới (đổi token mỗi lần đăng nhập), bỏ phiên đang cầm. */
export async function startSession(request: Request, env: Env, userId: string): Promise<string> {
  const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const old = tokenOf(request);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(old ? await hashOf(old) : ''),
    env.DB.prepare('INSERT INTO sessions (hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await hashOf(token), userId, Date.now() + SESSION_MS),
  ]);
  return cookie(request, token, SESSION_MS / 1000);
}
export async function endSession(request: Request, env: Env): Promise<string> {
  const token = tokenOf(request);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(await hashOf(token)).run();
  return cookie(request, '', 0);
}
export const clearCookie = (request: Request): string => cookie(request, '', 0);
