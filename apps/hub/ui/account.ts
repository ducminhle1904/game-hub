// Lưu tiến độ, đăng nhập Google, trận chơi chung gần đây. Server không có API (bản Node) thì không hiện gì.
import { button, el } from '@hub/core/ui/dom.ts';
import { loadProfile, saveProfile } from '@hub/core/profile.ts';
import { type Me, call, choose, createSync, fetchMe, forgetUser, hadUser, when } from '@hub/core/cloud.ts';
import { cloudSaves, games, placeName } from './games.ts';

interface Entry { game: string; kind: string; at: number; info: Record<string, unknown>; result: Record<string, unknown> }
type Summary = Record<string, { coins?: number; species?: number; matches?: number; wins?: number; at: number }>;
declare const google: { accounts: { id: {
  initialize(o: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(parent: HTMLElement, o: Record<string, unknown>): void;
} } };

const STATUS = { saved: 'Đã lưu trên cloud', local: 'Chỉ lưu trên máy này', waiting: 'Đang chờ mạng' };

/** trùm của từng đảo khi câu chung; chép từ games/fishing vì hub không import từ games */
const BOSSES: Record<string, string> = { bay: 'Mực Khổng Lồ', frost: 'Kỳ Lân Biển', ember: 'Cua Dung Nham', ruins: 'Rùa Cổ Thành' };

const describe = (e: Entry): string => {
  const place = placeName(e.game, e.info.map ?? e.info.isle), r = e.result;
  const what = e.kind === 'match' ? `hạng ${Number(r.rank)}, ${Number(r.score)} điểm` : e.kind === 'order' ? `xong đơn hàng chung, ${Number(r.coins)} xu` : e.kind === 'giant' ? `hạ ${BOSSES[String(e.info.isle)] ?? BOSSES.bay}` : '';
  return [place, what].filter(Boolean).join(', ');
};
const summaryText = (s: Summary): string => Object.entries(s).map(([key, v]) =>
  `${key === 'fishing' ? `Câu cá: ${v.coins} xu, ${v.species} loài` : `Trốn tìm: ${v.matches} trận, thắng ${v.wins}`}, lưu lúc ${when(v.at)}`).join('. ');

let script: Promise<void> | null = null;
const loadGoogle = () => (script ??= new Promise<void>((ok, fail) => {
  const s = el('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => ok();
  s.onerror = () => { script = null; s.remove(); fail(new Error('gsi')); };
  document.head.append(s);
}));

export function setupAccount(changed: () => void): void {
  const syncs = cloudSaves.map((s) => createSync(s));
  const card = el('article', 'card account');
  card.hidden = true;
  document.querySelector('.feats')!.append(card);

  const msg = el('p', 'account-msg');
  msg.setAttribute('role', 'alert');
  const dialog = el('dialog'), slot = el('div', 'gsi'), dialogMsg = el('p', 'account-msg');
  dialogMsg.setAttribute('role', 'alert');
  dialog.setAttribute('aria-label', 'Đăng nhập bằng Google');
  dialog.append(el('h2', '', 'Đăng nhập'), el('p', '', 'Để mang tiến độ sang máy khác. Trang chỉ giữ mã tài khoản, không lưu email.'), slot, dialogMsg, button('btn small', () => dialog.close(), 'Để sau'));
  document.body.append(dialog);

  let me: Me | null = null, list: Entry[] = [];

  async function paint(): Promise<void> {
    me = await fetchMe(AbortSignal.timeout(5000));
    if (me?.off || (!me && !hadUser())) { card.hidden = true; return; }
    const user = me?.user ?? null;
    if (user) {
      try { const res = await call('/api/history'); if (res.ok) list = ((await res.json()) as { list: Entry[] }).list; } catch { /* mất mạng: giữ danh sách cũ */ }
    } else list = [];
    const state = !me || (user && syncs.some((s) => s.pending())) ? 'waiting' : user ? 'saved' : 'local';
    const status = el('p', `sync ${state}`, STATUS[state]);
    status.setAttribute('role', 'status');
    const actions: HTMLElement[] = [];
    if (me?.google && !user?.google) actions.push(button('btn primary small', () => void login((me as { google: string }).google), 'Đăng nhập Google'));
    if (user?.google) actions.push(button('btn small', () => void logout(), 'Đăng xuất'));
    if (user) actions.push(button('btn small', () => void remove(), 'Xoá dữ liệu'));
    const focused = card.contains(document.activeElement) ? document.activeElement!.textContent : null;
    card.replaceChildren(
      el('div', 'account-head', el('h3', '', 'Lưu tiến độ'), status),
      el('p', 'hint', user ? 'Trên cloud có tiến độ câu cá, số liệu trốn tìm, tên, nhân vật và các trận chơi chung. “Xoá dữ liệu” xoá hết phần đó, bản trên máy này vẫn còn.'
        : 'Câu được con cá đầu tiên hay xong một trận trốn tìm là tiến độ, tên và nhân vật được lưu thêm trên cloud.'),
      el('p', 'hint', 'Khách không đăng nhập mà vắng 180 ngày thì bị xoá. Lịch sử trận giữ 1 năm.'),
      ...(actions.length ? [el('div', 'row', ...actions)] : []), msg,
      ...(list.length ? [el('div', 'recent', el('h3', '', 'Trận chơi chung gần đây'), el('ul', '', ...list.map((e) =>
        el('li', '', el('strong', '', games.find((g) => g.id === e.game)?.title ?? e.game), el('span', '', describe(e)), el('small', '', when(e.at))))))] : []),
    );
    card.hidden = false;
    if (focused) [...card.querySelectorAll('button')].find((b) => b.textContent === focused)?.focus();
  }

  async function sync(): Promise<void> {
    for (const s of syncs) { await s.open(); await s.push(); }
    changed();
    await paint();
  }

  async function login(clientId: string): Promise<void> {
    msg.textContent = dialogMsg.textContent = '';
    slot.replaceChildren();
    dialog.showModal();
    try {
      await loadGoogle();
      google.accounts.id.initialize({ client_id: clientId, callback: (r) => void finish(r.credential) });
      google.accounts.id.renderButton(slot, { theme: 'outline', size: 'large', text: 'signin_with', locale: 'vi', width: 260 });
    } catch { dialogMsg.textContent = 'Không tải được Google. Kiểm tra mạng rồi thử lại.'; }
  }

  async function finish(credential: string): Promise<void> {
    const say = (s: string) => { dialogMsg.textContent = s; };
    say('Đang đăng nhập…');
    // đưa hết tiến độ trên máy lên trước, để server so đúng hai bên
    for (const s of syncs) if (!(await s.push(false, true))) return say('Chưa gửi được tiến độ trên máy này. Tải lại trang rồi thử lại.');
    try {
      let res = await call('/api/auth/google', 'POST', { credential });
      if (res.status === 409) {
        const d = (await res.json()) as { account: Summary; device: Summary };
        dialog.close();
        const pick = await choose('Tài khoản này đã có tiến độ. Giữ bên nào?', [
          { label: 'Giữ bản của tài khoản', detail: summaryText(d.account) },
          { label: 'Giữ bản trên máy này', detail: summaryText(d.device) },
          { label: 'Thôi, chưa đăng nhập', detail: 'Không đổi gì cả.' },
        ]);
        if (pick === 2) return;
        res = await call('/api/auth/google', 'POST', { credential, keep: pick === 0 ? 'account' : 'device' });
      }
      const d = (await res.json()) as { error?: string; user?: { name: string; skin: number } };
      if (!res.ok || !d.user) throw new Error(d.error);
      dialog.close();
      for (const s of syncs) { s.forget(); await s.pull(); await s.push(); }
      await fetchMe();
      // tài khoản đã có tên thì lấy về, chưa có thì gửi tên đang dùng lên
      saveProfile(d.user.name ? d.user : loadProfile());
      dispatchEvent(new Event('pageshow')); // nút hồ sơ vẽ lại
      changed();
      await paint();
    } catch (e) {
      const text = (e instanceof Error && e.message) || 'Chưa đăng nhập được, thử lại sau.';
      if (dialog.open) say(text); else msg.textContent = text;
    }
  }

  /** đăng xuất hoặc xoá: server xong mới quên ở máy */
  async function leave(path: string, method: string): Promise<void> {
    msg.textContent = '';
    try {
      if (!(await call(path, method)).ok) throw new Error();
    } catch { msg.textContent = 'Chưa làm được, kiểm tra mạng rồi thử lại.'; return; }
    for (const s of syncs) s.forget();
    forgetUser();
    list = [];
    await paint();
  }
  async function logout(): Promise<void> {
    for (const s of syncs) await s.push();
    await leave('/api/auth/logout', 'POST');
  }
  async function remove(): Promise<void> {
    const pick = await choose('Xoá dữ liệu trên cloud?', [
      { label: 'Giữ lại', detail: 'Không xoá gì.' },
      { label: 'Xoá hẳn', detail: 'Mất bản lưu, hồ sơ và lịch sử trên cloud, không lấy lại được. Bản trên máy này vẫn còn.' },
    ]);
    if (pick === 1) await leave('/api/me', 'DELETE');
  }

  void sync();
  addEventListener('pageshow', (e) => { if (e.persisted) void sync(); });
  addEventListener('online', () => void sync());
}
