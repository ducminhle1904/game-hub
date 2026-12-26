// Tự kiểm ID token của Google: chữ ký RS256 theo JWKS, rồi iss, aud, exp, iat.
const CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
type Jwk = JsonWebKey & { kid: string };
let cache: { keys: Jwk[]; until: number; at: number } | null = null;
export const resetKeys = (): void => { cache = null; };

async function keyFor(kid: string): Promise<Jwk | null> {
  const now = Date.now();
  // khoá lạ khi bản nhớ còn hạn: Google vừa đổi khoá, hỏi lại nhưng không quá một lần mỗi phút
  if (!cache || now >= cache.until || (!cache.keys.some((k) => k.kid === kid) && now - cache.at > 60_000)) {
    const res = await fetch(CERTS);
    if (!res.ok) throw new Error('jwks');
    const { keys } = (await res.json()) as { keys: Jwk[] };
    const age = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 0);
    cache = { keys, until: now + age * 1000, at: now };
  }
  return cache.keys.find((k) => k.kid === kid) ?? null;
}

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (s: string) => JSON.parse(new TextDecoder().decode(bytes(s))) as Record<string, unknown>;

/** `sub` nếu token thật và dành cho mình, không thì null. Không lấy được khoá thì ném lỗi. */
export async function verifyGoogle(token: string, clientId: string): Promise<string | null> {
  const [h, p, s, extra] = token.split('.');
  if (!s || extra !== undefined) return null;
  let head: Record<string, unknown>, body: Record<string, unknown>, sig: Uint8Array;
  try { head = json(h); body = json(p); sig = bytes(s); } catch { return null; }
  if (head?.alg !== 'RS256' || typeof head.kid !== 'string') return null;
  const jwk = await keyFor(head.kid);
  if (!jwk) return null;
  const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', jwk, alg, false, ['verify']);
  if (!(await crypto.subtle.verify(alg, key, sig, new TextEncoder().encode(`${h}.${p}`)))) return null;
  const now = Date.now() / 1000;
  const ok = (body.iss === 'accounts.google.com' || body.iss === 'https://accounts.google.com') && body.aud === clientId
    && typeof body.exp === 'number' && body.exp > now && typeof body.iat === 'number' && body.iat <= now + 300;
  return ok && typeof body.sub === 'string' && body.sub ? body.sub : null;
}
