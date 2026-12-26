import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type CloudSave, createSync } from '../src/cloud.ts';

// save thử: n là tiến độ, t là giờ trôi (không tính)
const store = new Map<string, string>(), events = new Map<string, () => void>();
const spec: CloudSave = {
  key: 'fishing', title: 'Câu cá',
  read: () => store.get('save') ?? null,
  write: (d) => { store.set('save', JSON.stringify(d)); return true; },
  sig: (raw) => String(JSON.parse(raw).n),
  worth: (raw) => JSON.parse(raw).n > 0,
  summary: (raw) => `${JSON.parse(raw).n}`,
};
const local = (n: number, t = 0) => store.set('save', JSON.stringify({ n, t }));

let user: boolean, cloud: { data: { n: number }; rev: number; at: number } | null, down: boolean, noApi: boolean, puts: number, posts: number;
const json = (v: unknown, status = 200) => Response.json(v, { status });
async function server(path: string, init: RequestInit): Promise<Response> {
  if (down) throw new TypeError('offline');
  if (noApi) return json({ error: 'x' }, 404);
  const body = init.body ? JSON.parse(init.body as string) : null;
  if (path === '/api/me') {
    if (init.method === 'POST') { posts++; user = true; }
    return json({ user: user ? { id: 'u' } : null, google: null });
  }
  if (init.method !== 'PUT') return user && cloud ? json(cloud) : json({ error: 'x' }, 404);
  puts++;
  if (!user) return json({ error: 'x' }, 401);
  if (body.base !== (cloud?.rev ?? 0)) return json({ error: 'x', ...(cloud ?? { data: null, rev: 0, at: 0 }) }, 409);
  cloud = { data: body.data, rev: body.base + 1, at: 1 };
  return json({ rev: cloud.rev });
}

const ui = { choose: vi.fn(async () => 0), notice: vi.fn() };
const make = () => createSync(spec, ui);
const later = (ms = 60_000) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  store.clear(); events.clear(); ui.choose.mockClear(); ui.notice.mockClear();
  user = false; cloud = null; down = false; noApi = false; puts = 0; posts = 0;
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
  vi.stubGlobal('fetch', vi.fn(server));
  vi.stubGlobal('addEventListener', (n: string, f: () => void) => events.set(n, f));
  vi.stubGlobal('document', { hidden: false });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('đồng bộ save', () => {
  it('chưa có tiến độ thì không tạo khách; có rồi mới tạo và đẩy', async () => {
    local(0);
    await make().open();
    await later();
    expect([posts, puts]).toEqual([0, 0]);
    local(1);
    await later();
    expect(posts).toBe(1);
    expect(cloud).toMatchObject({ rev: 1, data: { n: 1 } });
  });
  it('chỉ giờ trôi thì không đẩy', async () => {
    local(1);
    await make().open();
    await later();
    const before = puts;
    local(1, 99);
    await later(300_000);
    events.get('pagehide')!();
    expect(puts).toBe(before);
  });
  it('đóng trang: đẩy bằng keepalive', async () => {
    user = true; local(1);
    await make().open();
    await later(0);
    local(2);
    events.get('pagehide')!();
    await later(0);
    expect(cloud!.data.n).toBe(2);
    expect(vi.mocked(fetch).mock.calls.at(-1)![1]).toMatchObject({ method: 'PUT', keepalive: true });
  });
  it('máy trống hoặc chưa sửa gì mà cloud mới hơn: lấy cloud, không hỏi', async () => {
    user = true; cloud = { data: { n: 5 }, rev: 1, at: 1 };
    await make().open();
    expect(JSON.parse(spec.read()!).n).toBe(5);
    cloud = { data: { n: 8 }, rev: 2, at: 2 };
    await make().open();
    expect(JSON.parse(spec.read()!).n).toBe(8);
    expect(ui.choose).not.toHaveBeenCalled();
  });
  it.each([[0, 3, 3], [1, 9, 9]])('cả hai cùng đổi: hỏi, chọn %i', async (pick, n, onCloud) => {
    user = true; cloud = { data: { n: 9 }, rev: 1, at: 1 }; local(3);
    ui.choose.mockResolvedValueOnce(pick);
    await make().open();
    await later(0);
    expect(ui.choose).toHaveBeenCalledOnce();
    expect(JSON.parse(spec.read()!).n).toBe(n);
    expect(cloud!.data.n).toBe(onCloud);
  });
  it('409 giữa chừng: báo một dòng rồi ngừng đẩy', async () => {
    user = true; local(1);
    await make().open();
    await later(0);
    cloud = { data: { n: 7 }, rev: 5, at: 1 };
    local(2);
    await later(); local(3); await later();
    expect(ui.notice).toHaveBeenCalledOnce();
    expect(cloud.data.n).toBe(7);
    expect(puts).toBe(2);
  });
  it('mất mạng: im lặng, thử lại thưa dần', async () => {
    user = true; local(1);
    const s = make();
    await s.open(); await later(0);
    down = true; local(2);
    vi.mocked(fetch).mockClear();
    await later(16 * 60_000);
    expect(vi.mocked(fetch).mock.calls.length).toBeLessThanOrEqual(5);
    expect(ui.notice).not.toHaveBeenCalled();
    down = false;
    await later(16 * 60_000);
    expect(cloud!.data.n).toBe(2);
  });
  it('server không có API (bản Node): thôi hẳn', async () => {
    noApi = true; local(1);
    await make().open();
    local(2);
    await later(600_000);
    expect(fetch).toHaveBeenCalledOnce();
  });
  it('bản Node trả trang index cho /api/me: cũng thôi hẳn', async () => {
    vi.mocked(fetch).mockImplementation(async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }));
    local(1);
    await make().open();
    local(2);
    await later(600_000);
    expect(fetch).toHaveBeenCalledOnce();
  });
  it('quên (đăng xuất, xoá): chỉ gửi lại khi chơi thêm', async () => {
    user = true; local(1);
    const s = make();
    await s.open(); await later(0);
    s.forget(); user = false; cloud = null;
    await later(300_000);
    expect(posts).toBe(0);
    local(2);
    await later();
    expect(cloud).toMatchObject({ data: { n: 2 } });
  });
});
