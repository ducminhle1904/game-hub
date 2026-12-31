// Thành tích Hầm Ngục trên máy này: main.ts ghi khi hết lượt, hub đọc để hiện.
import { type CloudSave, createSync } from '@hub/core/cloud.ts';
import type { Progress } from '../../../apps/hub/contracts.ts';
import { CHAPTERS, CHAPTER_IDS, type ChapterId } from '../shared/chapters.ts';
import type { RunStats } from '../shared/types.ts';

const KEY = 'dungeon.stats';
const COUNTS = ['runs', 'wins', /** trong đó thắng chương 2 */ 'wins2', /** tầng sâu nhất của chương 1 */ 'deepest', /** của chương 2 */ 'deepest2', 'combos', 'kills', 'revives'] as const;
type Stats = Record<(typeof COUNTS)[number], number> & { /** lượt đã cộng gần nhất */ last: string };

function load(raw?: string): Stats {
  const s: Stats = { runs: 0, wins: 0, wins2: 0, deepest: 0, deepest2: 0, combos: 0, kills: 0, revives: 0, last: '' };
  try {
    const o = JSON.parse(raw ?? localStorage.getItem(KEY) ?? 'null');
    for (const k of COUNTS) if (o?.[k] > 0) s[k] = Math.floor(o[k]);
    if (typeof o?.last === 'string') s.last = o.last;
  } catch { /* hỏng hoặc bị chặn thì đếm lại */ }
  return s;
}

export const cloudSave: CloudSave = {
  key: 'dungeon',
  title: 'Hầm Ngục',
  read() { try { return localStorage.getItem(KEY); } catch { return null; } },
  write(data) {
    if (typeof (data as { runs?: unknown } | null)?.runs !== 'number') return false;
    const next = load(JSON.stringify(data));
    // bản cũ của game ghi lên cloud thì không mang tầng sâu nhất chương 2: giữ số đang có ở máy
    if (!('deepest2' in (data as object))) next.deepest2 = load().deepest2;
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return false; }
    return true;
  },
  // chưa chơi chương 2 thì chữ ký y như bản cũ, không thì nâng cấp xong tưởng máy này đã đổi tiến độ
  sig(raw) { const { last: _, deepest2, ...rest } = load(raw); return JSON.stringify(deepest2 ? { ...rest, deepest2 } : rest); },
  worth: (raw) => load(raw).runs > 0,
  summary(raw) { const s = load(raw); return `${s.runs} lượt, thắng ${s.wins}`; },
};
// trang game: lấy bản mới lúc mở (hub tự lo phần của hub)
if (typeof location !== 'undefined' && location.pathname.startsWith('/dungeon')) void createSync(cloudSave).open();

/** Cộng một lần cho mỗi lượt: nối lại thì server gửi lại đúng bản tổng kết cũ. */
export function recordRun(over: { chapter?: number; win: boolean; floor: number; time: number; stats: readonly RunStats[] }, me: number): void {
  const ch: ChapterId = over.chapter === 2 ? 2 : 1;
  // chương 1 giữ nguyên khoá như bản cũ; chương khác ghi thêm ở cuối
  const s = load(), p = over.stats.find((q) => q.id === me), run = JSON.stringify([over.win, over.floor, over.time, over.stats, ...(ch === 1 ? [] : [ch])]);
  if (!p || s.last === run) return;
  s.last = run; s.runs++; s.wins += over.win ? 1 : 0; s.wins2 += over.win && ch === 2 ? 1 : 0;
  const deep = ch === 2 ? 'deepest2' : 'deepest';
  s[deep] = Math.max(s[deep], over.floor);
  s.combos += p.combos; s.kills += p.kills; s.revives += p.revives;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* chế độ riêng tư */ }
}

/** lượt gần nhất thuộc chương nào, tới đâu */
function lastRun(last: string): string {
  try {
    const [win, floor, , , ch] = JSON.parse(last) as [boolean, number, number, unknown, ChapterId?];
    return `Lượt gần nhất: ${CHAPTERS[ch ?? 1].name}, ${win ? 'thắng' : `tầng ${floor}`}`;
  } catch { return ''; }
}

export function progress(): Progress | null {
  const s = load();
  if (!s.runs) return null;
  return {
    resume: lastRun(s.last),
    stats: [
      { label: 'Lượt xuống hầm', value: String(s.runs) },
      { label: 'Lượt thắng', value: String(s.wins) },
      // chỉ tách theo chương khi đã xuống chương 2
      ...(s.deepest2 ? CHAPTER_IDS.map((c) => ({ label: `Sâu nhất chương ${c}`, value: String(c === 2 ? s.deepest2 : s.deepest) })) : [{ label: 'Tầng sâu nhất', value: String(s.deepest) }]),
      { label: 'Lần phối hợp', value: String(s.combos) },
    ],
    badges: [
      { name: 'Hạ Vua Xương', hint: 'Thắng chương 1', got: s.wins - s.wins2 >= 1, image: 'docs/images/throne.webp' },
      { name: 'Hạ Kẻ Dắt Hồn', hint: 'Thắng chương 2', got: s.wins2 >= 1, image: 'docs/images/keeper.webp' },
      { name: 'Ăn ý', hint: 'Phối hợp 50 lần', got: s.combos >= 50, image: 'docs/images/crypt.webp' },
      { name: 'Không bỏ bạn', hint: 'Cứu đồng đội 10 lần', got: s.revives >= 10, image: 'docs/images/crypt.webp' },
      { name: 'Thợ dọn xương', hint: 'Hạ 500 quái', got: s.kills >= 500, image: 'docs/images/crypt.webp' },
    ],
  };
}
