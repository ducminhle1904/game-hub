// Thành tích Prop Hunt trên máy này: client ghi khi hết trận, hub đọc để hiện.
import { type CloudSave, createSync } from '@hub/core/cloud.ts';
import type { Progress } from '../../../apps/hub/contracts.ts';

const KEY = 'prop-hunt.stats';
interface Stats { matches: number; wins: number; finds: number; survived: number; /** trận đã cộng gần nhất */ last: string }

function load(raw?: string): Stats {
  const s: Stats = { matches: 0, wins: 0, finds: 0, survived: 0, last: '' };
  try {
    const o = JSON.parse(raw ?? localStorage.getItem(KEY) ?? 'null');
    for (const k of ['matches', 'wins', 'finds', 'survived'] as const) if (o?.[k] > 0) s[k] = Math.floor(o[k]);
    if (typeof o?.last === 'string') s.last = o.last;
  } catch { /* hỏng hoặc bị chặn thì đếm lại */ }
  return s;
}

export const cloudSave: CloudSave = {
  key: 'prop-hunt',
  title: 'Trốn tìm',
  read() { try { return localStorage.getItem(KEY); } catch { return null; } },
  write(data) {
    if (typeof (data as { matches?: unknown } | null)?.matches !== 'number') return false;
    try { localStorage.setItem(KEY, JSON.stringify(load(JSON.stringify(data)))); } catch { return false; }
    return true;
  },
  sig(raw) { const { last: _, ...rest } = load(raw); return JSON.stringify(rest); },
  worth: (raw) => load(raw).matches > 0,
  summary(raw) { const s = load(raw); return `${s.matches} trận, thắng ${s.wins}`; },
};
// trang game: lấy bản mới lúc mở, rồi tự đẩy khi có trận mới (hub tự lo phần của hub)
if (typeof location !== 'undefined' && location.pathname.startsWith('/prop-hunt')) void createSync(cloudSave).open();

/** Cộng một lần cho mỗi trận. Thắng = điểm cao nhất phòng, như bục vinh danh cuối trận. */
export function recordMatch(match: string, me: number, players: readonly { id: number; score: number; finds: number; survived: number }[]): void {
  const s = load(), p = players.find((q) => q.id === me);
  if (!p || s.last === match) return;
  s.matches++; s.finds += p.finds; s.survived += p.survived; s.last = match;
  if (p.score > 0 && players.every((q) => q.score <= p.score)) s.wins++;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* chế độ riêng tư */ }
}

export function progress(): Progress | null {
  const s = load();
  if (!s.matches) return null;
  return {
    resume: '', // số liệu bên dưới đã nói đủ
    stats: [
      { label: 'Trận đã chơi', value: String(s.matches) },
      { label: 'Trận thắng', value: String(s.wins) },
      { label: 'Người trốn tìm ra', value: String(s.finds) },
      { label: 'Vòng sống sót', value: String(s.survived) },
    ],
    badges: [
      { name: 'Mắt tinh', hint: 'Tìm ra 10 người trốn', got: s.finds >= 10, image: 'docs/images/warehouse.webp' },
      { name: 'Diễn như thật', hint: 'Sống sót 5 vòng', got: s.survived >= 5, image: 'docs/images/apartment.webp' },
      { name: 'Vô địch phòng', hint: 'Đứng đầu 3 trận', got: s.wins >= 3, image: 'docs/images/city.webp' },
      { name: 'Khách quen', hint: 'Chơi đủ 20 trận', got: s.matches >= 20, image: 'docs/images/graveyard.webp' },
    ],
  };
}
