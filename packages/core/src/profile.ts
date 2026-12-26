// Hồ sơ chung của mọi game và lần chơi gần nhất. localStorage hỏng hay bị chặn thì dùng mặc định, không ném lỗi.

/** Nhân vật, số thứ tự là `skin`; hai game cùng thứ tự. */
export const SKINS = ['Hiệp sĩ', 'Chiến binh', 'Pháp sư', 'Đạo tặc', 'Áo choàng'] as const;
export interface Profile { name: string; skin: number }

const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, v: unknown): void => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* chế độ riêng tư, hết chỗ */ } };
const parse = (key: string): Record<string, unknown> | null => {
  try { const v: unknown = JSON.parse(read(key) ?? 'null'); return v && typeof v === 'object' ? (v as Record<string, unknown>) : null; } catch { return null; }
};
const clean = (name: unknown, skin: unknown): Profile => ({
  name: typeof name === 'string' ? name.trim().slice(0, 16) : '',
  skin: Number.isInteger(Number(skin)) && Number(skin) >= 0 && Number(skin) < SKINS.length ? Number(skin) : 0,
});

export function loadProfile(): Profile {
  const p = parse('hub.profile');
  if (p) return clean(p.name, p.skin);
  // Lần đầu: lấy lại tên và nhân vật người chơi đã đặt ở từng game
  const ph = parse('ph.prefs');
  return clean(ph?.name || read('fishing.name') || '', ph?.skin ?? read('fishing.skin') ?? 0);
}
let sending = 0;
export function saveProfile(p: Profile): void {
  write('hub.profile', clean(p.name, p.skin));
  // đã có hồ sơ trên cloud thì gửi lên, gộp các phím gõ liền nhau
  if (!read('hub.cloud.user')) return;
  clearTimeout(sending);
  sending = setTimeout(() => {
    fetch('/api/me', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(clean(p.name, p.skin)), keepalive: true }).catch(() => { /* mất mạng: lần đổi sau gửi lại */ });
  }, 800) as unknown as number;
}

export function visit(gameId: string): void { write('hub.last', { id: gameId, at: Date.now() }); }
export function lastVisit(): { id: string; at: number } | null {
  const v = parse('hub.last');
  return v && typeof v.id === 'string' && typeof v.at === 'number' ? { id: v.id, at: v.at } : null;
}
