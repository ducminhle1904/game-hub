// Bản sao save trên cloud. localStorage vẫn là bản chính để chơi; mọi lỗi mạng đều im lặng.
import { loadProfile } from './profile.ts';
import { button, el } from './ui/dom.ts';

/** Cách đọc ghi save của một game, do games/<id>/hub/progress.ts khai. */
export interface CloudSave {
  key: 'fishing' | 'prop-hunt' | 'dungeon';
  title: string;
  read(): string | null;
  /** nhận dữ liệu lạ từ server: tự lọc rồi mới ghi, false = bỏ */
  write(data: unknown): boolean;
  /** phần tính là tiến độ; khác nhau mới coi là đã đổi */
  sig(raw: string): string;
  /** có gì đáng lưu để tạo tài khoản khách */
  worth(raw: string): boolean;
  summary(raw: string): string;
}
export interface CloudUser { id: string; name: string; skin: number; google: boolean }
/** off = server không có API (bản Node) */
export type Me = { off: true } | { off: false; user: CloudUser | null; google: string | null };

/** rev = bản trên cloud đã khớp lần cuối, 0 = chưa có; sig = tiến độ lúc đó; at = lần chơi cuối thấy được */
interface Meta { rev: number; sig: string; at: number }
interface Remote { data: unknown; rev: number; at: number }

const USER = 'hub.cloud.user', EVERY = 60_000, MAX_WAIT = 15 * 60_000, OPEN_MS = 1500;
const get = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null): void => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* chế độ riêng tư */ } };

export function call(path: string, method = 'GET', body?: unknown, init: RequestInit = {}): Promise<Response> {
  return fetch(path, { method, cache: 'no-store', ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), ...init });
}

/** null = chưa hỏi được (mất mạng, 5xx). */
export async function fetchMe(signal?: AbortSignal): Promise<Me | null> {
  try {
    const res = await call('/api/me', 'GET', undefined, { signal });
    if (res.status === 404) return { off: true };
    if (!res.ok) return null;
    // bản Node trả trang index cho đường dẫn lạ, không phải 404
    if (!res.headers.get('content-type')?.includes('json')) return { off: true };
    const d = (await res.json()) as { user: CloudUser | null; google: string | null };
    if (d.user === undefined) return { off: true };
    set(USER, d.user ? '1' : null); // profile.ts xem cờ này để biết có nên gửi hồ sơ
    return { off: false, user: d.user, google: d.google };
  } catch { return null; }
}
/** Đã từng có hồ sơ trên cloud ở máy này. */
export const hadUser = (): boolean => !!get(USER);

export const when = (at: number): string => (at ? new Date(at).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '');

/** Hộp hỏi giữ bên nào. Không đóng được bằng Esc: phải chọn. */
export function choose(title: string, options: { label: string; detail: string }[]): Promise<number> {
  return new Promise((done) => {
    const box = el('dialog');
    box.style.cssText = 'width:min(28rem,calc(100vw - 2rem));box-sizing:border-box;padding:1.25rem;background:var(--cream,#FFF3DC);color:#2A1F3D;border:3px solid #2A1F3D;border-radius:1.1rem;font:500 1rem/1.45 "Be Vietnam Pro",system-ui,sans-serif';
    const head = el('h2', '', title);
    head.style.cssText = 'margin:0 0 .8rem;font:800 1.35rem/1.25 "Baloo 2",system-ui,sans-serif';
    box.append(head, ...options.map((o, i) => {
      const b = button('', () => { box.close(); box.remove(); done(i); }, el('strong', '', o.label), el('span', '', o.detail));
      b.style.cssText = 'display:grid;justify-content:stretch;justify-items:start;white-space:normal;box-sizing:border-box;width:100%;gap:.15rem;margin-top:.6rem;padding:.7rem .9rem;text-align:left;cursor:pointer;font:inherit;color:inherit;background:#FFFBF1;border:3px solid #2A1F3D;border-radius:.9rem';
      return b;
    }));
    box.addEventListener('cancel', (e) => e.preventDefault());
    // phím bấm trong hộp không được lọt xuống game
    box.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.append(box);
    box.showModal();
  });
}
function notice(text: string): void {
  const n = el('p', '', text);
  n.setAttribute('role', 'status');
  n.style.cssText = 'position:fixed;left:50%;bottom:1rem;transform:translateX(-50%);z-index:999;margin:0;width:max-content;max-width:calc(100vw - 2rem);padding:.6rem 1rem;background:#FFF3DC;color:#2A1F3D;border:3px solid #2A1F3D;border-radius:.9rem;font:600 .95rem/1.4 "Be Vietnam Pro",system-ui,sans-serif';
  document.body.append(n);
  setTimeout(() => n.remove(), 9000);
}

export function createSync(spec: CloudSave, ui = { choose, notice }) {
  const metaKey = `hub.cloud.${spec.key}`, url = `/api/save/${spec.key}`;
  let off = false, stopped = false, busy: Promise<boolean> | null = null, fails = 0, nextTry = 0, seen: string | null = null, started = false;

  const meta = (): Meta | null => {
    try { const m = JSON.parse(get(metaKey) ?? 'null') as Meta | null; return m && typeof m.rev === 'number' && typeof m.sig === 'string' ? m : null; } catch { return null; }
  };
  const mark = (rev: number, sig: string, at = meta()?.at ?? 0) => set(metaKey, JSON.stringify({ rev, sig, at }));
  const sigNow = () => { const raw = spec.read(); return raw === null ? null : spec.sig(raw); };

  const failed = () => { nextTry = Date.now() + Math.min(MAX_WAIT, EVERY * 2 ** fails++); return false; };

  async function remote(signal?: AbortSignal): Promise<Remote | null | undefined> {
    try {
      const res = await call(url, 'GET', undefined, { signal });
      if (res.status === 404) return null;
      return res.ok ? ((await res.json()) as Remote) : undefined;
    } catch { return undefined; }
  }
  function adopt(r: Remote): boolean {
    if (!spec.write(r.data)) return false;
    mark(r.rev, sigNow()!, r.at);
    seen = sigNow();
    return true;
  }

  /** Ghép bản trên cloud với bản trên máy. Cả hai cùng đổi thì hỏi người chơi. */
  async function reconcile(r: Remote): Promise<void> {
    const raw = spec.read(), m = meta();
    if (raw === null || (!m && !spec.worth(raw))) { adopt(r); return; }
    const probe = JSON.stringify(r.data), mine = spec.sig(raw), theirs = spec.sig(probe);
    if (mine === theirs) return mark(r.rev, mine);
    if (m && r.rev === m.rev) return; // chỉ máy này đổi, đợi đẩy lên
    if (m && m.sig === mine) { adopt(r); return; }
    const pick = await ui.choose(`${spec.title}: giữ tiến độ nào?`, [
      { label: 'Bản trên máy này', detail: [spec.summary(raw), when(m?.at ?? 0)].filter(Boolean).join(', chơi lúc ') },
      { label: 'Bản trên cloud', detail: [spec.summary(probe), when(r.at)].filter(Boolean).join(', chơi lúc ') },
    ]);
    if (pick === 1) adopt(r); else mark(r.rev, theirs);
  }

  async function send(keepalive: boolean, force: boolean, retried = false): Promise<boolean> {
    const raw = spec.read();
    if (raw === null) return true;
    const sig = spec.sig(raw), m = meta(), rev = m?.rev ?? 0;
    const dirty = !m || m.sig !== sig;
    // force: đưa cả bản không đổi nhưng chưa từng nằm trên cloud (trước khi đăng nhập)
    if (!dirty && !(force && !rev)) return true;
    if (!rev && !spec.worth(raw)) return true;
    let res: Response;
    try { res = await call(url, 'PUT', { data: JSON.parse(raw), base: rev }, { keepalive }); } catch { return failed(); }
    if (res.ok) {
      mark(((await res.json()) as { rev: number }).rev, sig, Date.now());
      fails = 0; nextTry = 0;
      return true;
    }
    if (res.status === 401 && !retried && !keepalive) {
      if (!spec.worth(raw)) return true;
      try {
        if (!(await call('/api/me', 'POST', loadProfile())).ok) return failed();
      } catch { return failed(); }
      set(USER, '1');
      mark(0, '');
      return send(keepalive, true, true);
    }
    if (res.status === 409) {
      const r = (await res.json()) as Remote;
      if (!r.rev && !retried) { mark(0, ''); return send(keepalive, force, true); }
      if (r.rev && spec.sig(JSON.stringify(r.data)) === sig) { mark(r.rev, sig); return true; }
      stopped = true;
      ui.notice(`${spec.title} đã đổi tiến độ ở máy khác. Tải lại trang để chọn bản muốn giữ.`);
      return false;
    }
    return failed();
  }
  /** true = tiến độ hiện tại đã an toàn hoặc không có gì để gửi. */
  function push(keepalive = false, force = false): Promise<boolean> {
    if (off) return Promise.resolve(true);
    if (stopped) return Promise.resolve(false);
    // đang gửi dở mà gửi nữa với cùng rev sẽ tự đụng 409
    if (busy) return busy;
    return (busy = send(keepalive, force).finally(() => { busy = null; }));
  }

  function start(): void {
    if (started) return;
    started = true;
    seen = sigNow();
    const note = () => {
      const s = sigNow(), m = meta();
      if (s !== seen) { seen = s; if (m) mark(m.rev, m.sig, Date.now()); }
    };
    setInterval(() => { note(); if (Date.now() >= nextTry) void push(); }, EVERY);
    const leave = () => { note(); void push(true); };
    addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
    addEventListener('pagehide', leave);
  }

  return {
    push,
    /** Lúc mở trang: chờ tối đa 1,5 giây, quá giờ thì chơi bằng bản trên máy. */
    async open(): Promise<void> {
      stopped = false;
      const signal = AbortSignal.timeout(OPEN_MS), me = await fetchMe(signal);
      if (me?.off) { off = true; return; }
      if (me?.user) {
        const r = await remote(signal);
        if (r) await reconcile(r);
        else if (r === null && meta()?.rev) mark(0, '');
      }
      start();
      void push();
    },
    /** Sau đăng nhập: lấy bản của tài khoản, đè lên máy. */
    async pull(): Promise<void> {
      stopped = false;
      const r = await remote();
      if (r) adopt(r); else if (r === null) mark(0, '');
    },
    /** Đăng xuất hoặc xoá: quên rev, và chỉ gửi lại khi chơi thêm. */
    forget(): void { const s = sigNow(); if (s === null) set(metaKey, null); else mark(0, s); },
    /** Máy còn thay đổi chưa lên cloud. */
    pending(): boolean { const raw = spec.read(), m = meta(); return raw !== null && (!m || m.sig !== spec.sig(raw) || !m.rev) && spec.worth(raw); },
  };
}
export const forgetUser = (): void => set(USER, null);
