/// <reference types="@cloudflare/vitest-plugin/types" />
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Env } from '../env.ts';
import { resetKeys } from './google.ts';
import { recordMatch } from './history.ts';
import { api, cleanup } from './index.ts';
import { userOf } from './session.ts';

// client id thử đặt tại đây, không cần sửa cấu hình chung
const bound = env as unknown as Env & { MIGRATIONS: Parameters<typeof applyD1Migrations>[1] };
const e = { ...bound, GOOGLE_CLIENT_ID: 'test-client' };
const ctx = {} as ExecutionContext, HOST = 'https://hub.test';
beforeAll(() => applyD1Migrations(e.DB, e.MIGRATIONS));
afterEach(() => { vi.restoreAllMocks(); resetKeys(); });

let n = 0;
/** một trình duyệt: giữ cookie và IP riêng để không đụng giới hạn nhịp */
function browser() {
  const ip = `10.0.0.${++n}`;
  let cookie = '';
  const send = async (method: string, path: string, body?: unknown, origin: string | null = HOST) => {
    const headers: Record<string, string> = { 'cf-connecting-ip': ip, ...(cookie ? { cookie } : {}), ...(origin ? { origin } : {}) };
    const res = await api(new Request(HOST + path, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), e, ctx);
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, set, data: (await res.json()) as any };
  };
  return Object.assign(send, { request: () => new Request(HOST, { headers: cookie ? { cookie } : {} }) });
}
type Browser = ReturnType<typeof browser>;
const guest = async (name = 'An') => { const b = browser(); const r = await b('POST', '/api/me', { name, skin: 1 }); return { b, id: r.data.user.id as string, set: r.set! }; };
const fish = (coins: number, species: string[] = ['ro']) => ({ coins, hour: 1, log: Object.fromEntries(species.map((s) => [s, { n: 1, bestCm: 10 }])) });
const put = (b: Browser, data: object, base = 0, key = 'fishing') => b('PUT', `/api/save/${key}`, { data, base });

// ───── Google giả: tự ký bằng khoá thử, JWKS tiêm qua fetch ─────
const alg = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
let real: CryptoKeyPair, fake: CryptoKeyPair;
beforeAll(async () => {
  real = (await crypto.subtle.generateKey(alg, true, ['sign', 'verify'])) as CryptoKeyPair;
  fake = (await crypto.subtle.generateKey(alg, true, ['sign', 'verify'])) as CryptoKeyPair;
});
const b64 = (v: ArrayBuffer | string) => btoa(typeof v === 'string' ? v : String.fromCharCode(...new Uint8Array(v))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function token(sub: string, over: object = {}, key = real) {
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64(JSON.stringify({ alg: 'RS256', kid: 'k1' }))}.${b64(JSON.stringify({ iss: 'https://accounts.google.com', aud: 'test-client', sub, iat: now, exp: now + 600, email: 'x@y.z', ...over }))}`;
  return `${head}.${b64(await crypto.subtle.sign(alg.name, key.privateKey, new TextEncoder().encode(head)))}`;
}
async function jwks() {
  const jwk = await crypto.subtle.exportKey('jwk', real.publicKey);
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ keys: [{ ...(jwk as object), kid: 'k1' }] }, { headers: { 'cache-control': 'public, max-age=3600' } }));
}
const login = async (b: Browser, sub: string, keep?: string) => b('POST', '/api/auth/google', { credential: await token(sub), keep });

describe('phiên và Origin', () => {
  it('cookie đúng cờ, D1 chỉ giữ băm, userOf không ghi', async () => {
    const { b, id, set } = await guest();
    expect(set).toMatch(/^hub_s=[\w-]{43}; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=15552000$/);
    const row = await e.DB.prepare('SELECT hash FROM sessions WHERE user_id = ?').bind(id).first<{ hash: string }>();
    expect(row!.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(set).not.toContain(row!.hash);
    expect(await userOf(b.request(), e)).toBe(id);
    expect(await userOf(new Request(HOST), e)).toBeNull();
  });
  it('localhost http thì cookie không Secure', async () => {
    const res = await api(new Request('http://localhost:8787/api/me', { method: 'POST', headers: { origin: 'http://localhost:8787', 'cf-connecting-ip': 'l' }, body: '{}' }), e, ctx);
    expect(res.headers.get('set-cookie')).not.toContain('Secure');
  });
  it('Origin lạ hoặc thiếu bị chặn ở mọi lệnh ghi', async () => {
    const { b } = await guest();
    for (const origin of ['https://evil.test', null, 'null']) {
      for (const [m, p] of [['POST', '/api/me'], ['DELETE', '/api/me'], ['PUT', '/api/save/fishing'], ['POST', '/api/auth/google'], ['POST', '/api/auth/logout']]) {
        expect((await b(m, p, m === 'DELETE' ? undefined : {}, origin)).status).toBe(403);
      }
    }
    expect((await b('GET', '/api/me')).data.user).toBeTruthy();
  });
  it('ghé xem không tạo người dùng', async () => {
    const before = await e.DB.prepare('SELECT COUNT(*) n FROM users').first('n');
    const b = browser();
    expect((await b('GET', '/api/me')).data).toEqual({ user: null, google: 'test-client' });
    expect((await b('GET', '/api/save/fishing')).status).toBe(404);
    expect((await b('GET', '/api/history')).data).toEqual({ list: [] });
    expect((await put(b, fish(1))).status).toBe(401);
    expect(await e.DB.prepare('SELECT COUNT(*) n FROM users').first('n')).toBe(before);
  });
});

describe('bản lưu', () => {
  it('người này không đọc hay ghi được của người kia', async () => {
    const a = await guest(), c = await guest('Bình');
    expect((await put(a.b, fish(5))).data).toEqual({ rev: 1 });
    expect((await c.b('GET', '/api/save/fishing')).status).toBe(404);
    expect((await put(c.b, fish(9), 1)).status).toBe(409);
    await put(c.b, fish(9));
    expect((await a.b('GET', '/api/save/fishing')).data.data.coins).toBe(5);
  });
  it('409 đúng lúc', async () => {
    const { b } = await guest();
    expect((await put(b, fish(1), 3)).data).toMatchObject({ rev: 0, data: null });
    expect((await put(b, fish(1))).data.rev).toBe(1);
    expect((await put(b, fish(2), 1)).data.rev).toBe(2);
    for (const base of [0, 1, 3]) {
      const r = await put(b, fish(7), base);
      expect(r.status).toBe(409);
      expect(r.data).toMatchObject({ rev: 2, data: { coins: 2 }, error: expect.any(String) });
    }
  });
  it('chặn khoá lạ, sai dạng, quá cỡ', async () => {
    const { b } = await guest();
    expect((await put(b, {}, 0, 'khac')).status).toBe(404);
    expect((await b('PUT', '/api/save/fishing', { data: 'x', base: 0 })).status).toBe(400);
    expect((await b('PUT', '/api/save/fishing', '{')).status).toBe(400);
    expect((await put(b, { s: 'ă'.repeat(17_000) })).status).toBe(413);
    expect((await b('PUT', '/api/save/fishing', 'x'.repeat(70_000))).status).toBe(413);
  });
});

describe('token Google', () => {
  it('từ chối chữ ký giả, sai aud, sai iss, hết hạn, alg none, rác', async () => {
    await jwks();
    const now = Math.floor(Date.now() / 1000);
    const bad = [await token('s', {}, fake), await token('s', { aud: 'other' }), await token('s', { iss: 'https://evil.test' }), await token('s', { exp: now - 1 }), await token('s', { iat: now + 3600 }),
      `${b64('{"alg":"none","kid":"k1"}')}.${(await token('s')).split('.')[1]}.AA`, 'a.b.c', ''];
    const b = browser();
    for (const credential of bad) expect((await b('POST', '/api/auth/google', { credential })).status).toBe(401);
    expect((await b('GET', '/api/me')).data.user).toBeNull();
  });
  it('nhớ JWKS theo cache-control', async () => {
    const spy = await jwks();
    await login(browser(), 'cache-1'); await login(browser(), 'cache-2');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('gộp khách vào tài khoản', () => {
  it('lần đầu: gắn vào chính khách đó, đổi token, không lưu email', async () => {
    await jwks();
    const { b, id } = await guest();
    const before = b.request().headers.get('cookie');
    await put(b, fish(3));
    const r = await login(b, 'first');
    expect(r.data.user).toMatchObject({ id, google: true });
    expect(b.request().headers.get('cookie')).not.toBe(before);
    expect((await b('GET', '/api/save/fishing')).data.data.coins).toBe(3);
    expect(JSON.stringify(await e.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first())).not.toContain('x@y.z');
  });
  async function two(sub: string, mine: object | null, theirs: object | null) {
    await jwks();
    const acc = await guest('Cũ');
    if (theirs) await put(acc.b, theirs);
    await login(acc.b, sub);
    const g = await guest('Mới');
    if (mine) await put(g.b, mine);
    return { acc, g };
  }
  const gone = async (id: string) => !(await e.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first());
  it('khác nhau: 409 kèm tóm tắt, chưa đổi gì', async () => {
    const { acc, g } = await two('clash', fish(1), fish(50, ['a', 'b']));
    const r = await login(g.b, 'clash');
    expect(r.status).toBe(409);
    expect(r.data).toMatchObject({ account: { fishing: { coins: 50, species: 2 } }, device: { fishing: { coins: 1, species: 1 } } });
    expect((await g.b('GET', '/api/me')).data.user).toMatchObject({ id: g.id, google: false });
    expect((await acc.b('GET', '/api/save/fishing')).data.rev).toBe(1);
  });
  it.each([['account', 50, 1], ['device', 1, 2]])('keep=%s', async (keep, coins, rev) => {
    const { acc, g } = await two(`k-${keep}`, fish(1), fish(50));
    await put(g.b, { matches: 2 }, 0, 'prop-hunt'); // không đụng nhau thì giữ cả
    await recordMatch(e, 'prop-hunt', 'ABCD', { kind: 'match', info: {}, players: [{ uid: g.id, name: 'Mới', result: { score: 1 } }] });
    const r = await login(g.b, `k-${keep}`, keep);
    expect(r.data.user.id).toBe(acc.id);
    expect((await g.b('GET', '/api/save/fishing')).data).toMatchObject({ rev, data: { coins } });
    expect((await g.b('GET', '/api/save/prop-hunt')).data.data.matches).toBe(2);
    expect((await g.b('GET', '/api/history')).data.list).toHaveLength(1);
    expect(await gone(g.id)).toBe(true);
  });
  it('chỉ khác giờ trong game: không hỏi', async () => {
    const { acc, g } = await two('time', { ...fish(4), hour: 22 }, fish(4));
    expect((await login(g.b, 'time')).data.user.id).toBe(acc.id);
  });
  it('một bên trống: không hỏi, không mất', async () => {
    const only = await two('only-guest', fish(8), null);
    await login(only.g.b, 'only-guest');
    expect((await only.g.b('GET', '/api/save/fishing')).data.data.coins).toBe(8);
    const theirs = await two('only-acc', null, fish(9));
    await login(theirs.g.b, 'only-acc');
    expect((await theirs.g.b('GET', '/api/save/fishing')).data.data.coins).toBe(9);
  });
  it('đang ở tài khoản khác: chuyển sang, không gộp', async () => {
    await jwks();
    const a = await guest(); await put(a.b, fish(2)); await login(a.b, 'sw-1');
    const r = await login(a.b, 'sw-2');
    expect(r.data.user.id).not.toBe(a.id);
    expect((await a.b('GET', '/api/save/fishing')).status).toBe(404);
    expect(await gone(a.id)).toBe(false);
  });
});

describe('xoá, đăng xuất, dọn dẹp', () => {
  const count = (table: string, column: string, id: string) => e.DB.prepare(`SELECT COUNT(*) n FROM ${table} WHERE ${column} = ?`).bind(id).first<number>('n');
  it('xoá tài khoản sạch, trận còn lại của người khác', async () => {
    const a = await guest(), c = await guest();
    await put(a.b, fish(1));
    await recordMatch(e, 'fishing', 'AAAA', { kind: 'giant', info: { isle: 'bay' }, players: [{ uid: a.id, name: 'An', result: {} }, { uid: c.id, name: 'B', result: {} }, { uid: '', name: 'lạ', result: {} }] });
    const cookie = a.b.request();
    expect((await a.b('DELETE', '/api/me')).set).toContain('Max-Age=0');
    expect(await userOf(cookie, e)).toBeNull();
    for (const [t, col] of [['users', 'id'], ['sessions', 'user_id'], ['saves', 'user_id'], ['match_players', 'user_id']]) expect(await count(t, col, a.id)).toBe(0);
    expect((await c.b('GET', '/api/history')).data.list).toEqual([{ game: 'fishing', kind: 'giant', at: expect.any(Number), info: { isle: 'bay' }, result: {} }]);
  });
  it('đăng xuất huỷ phiên ở server', async () => {
    const a = await guest(), old = a.b.request();
    await a.b('POST', '/api/auth/logout');
    expect(await userOf(old, e)).toBeNull();
  });
  it('lịch sử tối đa 20, mới nhất trước', async () => {
    const a = await guest();
    for (let i = 0; i < 22; i++) await recordMatch(e, 'prop-hunt', 'AAAA', { kind: 'match', info: { i }, players: [{ uid: a.id, name: 'An', result: {} }] });
    expect((await a.b('GET', '/api/history')).data.list).toHaveLength(20);
  });
  it('cleanup: phiên hết hạn, khách vắng 180 ngày, trận quá 1 năm', async () => {
    await jwks();
    const old = await guest(), keep = await guest(), fresh = await guest();
    await login(keep.b, 'kept');
    await recordMatch(e, 'fishing', 'OLDD', { kind: 'giant', info: {}, players: [{ uid: fresh.id, name: 'x', result: {} }] });
    await e.DB.batch([
      e.DB.prepare('UPDATE users SET seen_at = 0 WHERE id IN (?, ?)').bind(old.id, keep.id),
      e.DB.prepare('UPDATE sessions SET expires_at = 0 WHERE user_id = ?').bind(fresh.id),
      e.DB.prepare("UPDATE matches SET at = 0 WHERE room = 'OLDD'"),
    ]);
    await cleanup(e);
    expect(await count('users', 'id', old.id)).toBe(0);
    expect(await count('users', 'id', keep.id)).toBe(1);
    expect(await count('users', 'id', fresh.id)).toBe(1);
    expect(await count('sessions', 'user_id', fresh.id)).toBe(0);
    expect(await count('match_players', 'user_id', fresh.id)).toBe(0);
  });
});
