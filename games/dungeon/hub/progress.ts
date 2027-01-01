// Thành tích Hầm Ngục trên máy này: main.ts ghi khi hết lượt, hub đọc để hiện.
import { type CloudSave, createSync } from '@hub/core/cloud.ts';
import type { Progress } from '../../../apps/hub/contracts.ts';
import { CHAPTERS, openChapters, type ChapterId } from '../shared/chapters.ts';
import type { EnemyKind, Fate, RunStats } from '../shared/types.ts';

const KEY = 'dungeon.stats';
/** Trường của bản cũ giữ nguyên nghĩa: `wins` là số lần hạ Vua Xương và Kẻ Dắt Hồn, `wins2` riêng Kẻ Dắt Hồn. Bản cũ đọc `wins - wins2` ra huy hiệu Vua Xương nên trùm mới không cộng vào `wins`. */
const OLD = ['runs', 'wins', 'wins2', /** tầng sâu nhất của chương 1 */ 'deepest', /** của chương 2 */ 'deepest2', 'combos', 'kills', 'revives'] as const;
/** Trường thêm sau, bản cũ không biết: máy giữ hộ khi bản cũ ghi lên cloud, và chỉ vào chữ ký khi khác 0. */
const ADDED = [/** số lần hạ Mộc Tinh, tầng sâu nhất trên đường tới nó */ 'treant', 'treantDeep', /** số lần thắng sau khi cứu, sau khi giết cọp */ 'tigerSaved', 'tigerSlain', /** lần gần nhất gặp cọp ở chương 3, thắng hay thua: 0 chưa chọn, 1 đã cứu, 2 đã giết */ 'tigerLast',
  /** số lần hạ Hồ Tinh, tầng sâu nhất trên đường tới nó; số lần hạ khi cọp đã được cứu, khi cọp đã bị giết */ 'fox', 'foxDeep', 'foxSaved', 'foxSlain'] as const;
const COUNTS = [...OLD, ...ADDED] as const;
type Count = (typeof COUNTS)[number];
/** trùm cuối chương → trường ghi tầng sâu nhất trên đường tới nó, các trường cộng khi hạ nó, và trường cộng thêm theo số phận con cọp */
const BOSSES: Partial<Record<EnemyKind, { deep: Count; won: Count[]; fate?: Record<Fate, Count> }>> = {
  king: { deep: 'deepest', won: ['wins'] }, keeper: { deep: 'deepest2', won: ['wins', 'wins2'] }, treant: { deep: 'treantDeep', won: ['treant'], fate: { saved: 'tigerSaved', slain: 'tigerSlain' } },
  fox: { deep: 'foxDeep', won: ['fox'], fate: { saved: 'foxSaved', slain: 'foxSlain' } },
};
const bossOf = (ch: ChapterId) => { const b = CHAPTERS[ch]?.boss; return b && BOSSES[b]; };
type Stats = Record<Count, number> & { /** lượt đã cộng gần nhất */ last: string };

function load(raw?: string): Stats {
  const s: Stats = { runs: 0, wins: 0, wins2: 0, deepest: 0, deepest2: 0, combos: 0, kills: 0, revives: 0, treant: 0, treantDeep: 0, tigerSaved: 0, tigerSlain: 0, tigerLast: 0, fox: 0, foxDeep: 0, foxSaved: 0, foxSlain: 0, last: '' };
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
    const next = load(JSON.stringify(data)), mine = load();
    // bản cũ của game ghi lên cloud thì không mang các trường thêm sau: giữ số đang có ở máy
    for (const k of ['deepest2', ...ADDED] as const) if (!(k in (data as object))) next[k] = mine[k];
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return false; }
    return true;
  },
  // trường thêm sau còn bằng 0 thì chữ ký y như bản cũ, không thì nâng cấp xong tưởng máy này đã đổi tiến độ
  sig(raw) {
    const s = load(raw), out: Partial<Stats> = {};
    for (const k of OLD) if (k !== 'deepest2') out[k] = s[k];
    for (const k of ['deepest2', ...ADDED] as const) if (s[k]) out[k] = s[k];
    return JSON.stringify(out);
  },
  worth: (raw) => load(raw).runs > 0,
  summary(raw) { const s = load(raw); return `${s.runs} lượt, thắng ${won(s)}`; },
};
// trang game: lấy bản mới lúc mở (hub tự lo phần của hub)
if (typeof location !== 'undefined' && location.pathname.startsWith('/dungeon')) void createSync(cloudSave).open();

const won = (s: Stats): number => s.wins + s.treant + s.fox;

/** Cộng một lần cho mỗi lượt: nối lại thì server gửi lại đúng bản tổng kết cũ. */
export function recordRun(over: { chapter?: number; win: boolean; floor: number; time: number; stats: readonly RunStats[]; fate?: Fate; trial?: true }, me: number): void {
  // server cũ chưa gửi chương là chương 1
  const ch = (over.chapter ?? 1) as ChapterId, boss = bossOf(ch);
  // chương 1 giữ nguyên khoá như bản cũ; chương khác ghi thêm ở cuối
  const s = load(), p = over.stats.find((q) => q.id === me), run = JSON.stringify([over.win, over.floor, over.time, over.stats, ...(ch === 1 ? [] : [ch])]);
  if (!p || over.trial || s.last === run) return;
  s.last = run; s.runs++;
  if (boss) {
    s[boss.deep] = Math.max(s[boss.deep], over.floor);
    if (over.win) for (const k of [...boss.won, ...(over.fate && boss.fate ? [boss.fate[over.fate]] : [])]) s[k]++;
  }
  // chương 4 chỉ mang theo lựa chọn cũ, không phải lần gặp mới
  if (over.fate && ch === 3) s.tigerLast = over.fate === 'saved' ? 1 : 2;
  s.combos += p.combos; s.kills += p.kills; s.revives += p.revives;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* chế độ riêng tư */ }
}

/** Lần gần nhất người chơi này gặp cọp thì nó được cứu hay bị giết; chưa chọn lần nào thì undefined. */
export const lastFate = (): Fate | undefined => ([undefined, 'saved', 'slain'] as const)[load().tigerLast];

/** Thẻ nhỏ gửi lên màn hình chung khi máy này làm tay cầm: màn hình hỏi thì trang /pad/ gọi. Chỉ để thứ cho người khác thấy được. */
export const padCard = (): { fate?: Fate } => ({ fate: lastFate() });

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
  const open = openChapters(), deep = (c: ChapterId) => s[bossOf(c)!.deep];
  // chương 1 và mọi chương đã xuống
  const been = open.filter((c) => c === 1 || deep(c));
  return {
    resume: lastRun(s.last),
    stats: [
      { label: 'Lượt xuống hầm', value: String(s.runs) },
      { label: 'Lượt thắng', value: String(won(s)) },
      // chỉ tách theo chương khi đã xuống chương sau
      ...(been.length > 1 ? been.map((c) => ({ label: `Sâu nhất chương ${c}`, value: String(deep(c)) })) : [{ label: 'Tầng sâu nhất', value: String(s.deepest) }]),
      { label: 'Lần phối hợp', value: String(s.combos) },
    ],
    badges: [
      { name: 'Hạ Vua Xương', hint: 'Thắng chương 1', got: s.wins - s.wins2 >= 1, image: 'docs/images/throne.webp' },
      { name: 'Hạ Kẻ Dắt Hồn', hint: 'Thắng chương 2', got: s.wins2 >= 1, image: 'docs/images/keeper.webp' },
      // chương còn ẩn thì chưa hiện
      ...(open.includes(3) ? [
        { name: 'Hạ Mộc Tinh', hint: 'Thắng chương 3', got: s.treant >= 1, image: 'docs/images/treant.webp' },
        { name: 'Con hổ có nghĩa', hint: 'Cứu cọp rồi thắng chương 3', got: s.tigerSaved >= 1, image: 'docs/images/tiger-bow.webp' },
        { name: 'Nợ của rừng', hint: 'Giết cọp rồi thắng chương 3', got: s.tigerSlain >= 1, image: 'docs/images/tiger-fang.webp' },
      ] : []),
      // ảnh TẠM, chờ cảnh của chương 4
      ...(open.includes(4) ? [
        { name: 'Hạ Hồ Tinh', hint: 'Thắng chương 4', got: s.fox >= 1, image: 'docs/images/river.webp' },
        { name: 'Ơn đền nghĩa trả', hint: 'Cứu cọp rồi thắng chương 4', got: s.foxSaved >= 1, image: 'docs/images/tiger-bow.webp' },
        { name: 'Trả nợ cho rừng', hint: 'Giết cọp rồi thắng chương 4', got: s.foxSlain >= 1, image: 'docs/images/tiger-fang.webp' },
      ] : []),
      { name: 'Ăn ý', hint: 'Phối hợp 50 lần', got: s.combos >= 50, image: 'docs/images/crypt.webp' },
      { name: 'Không bỏ bạn', hint: 'Cứu đồng đội 10 lần', got: s.revives >= 10, image: 'docs/images/crypt.webp' },
      { name: 'Thợ dọn xương', hint: 'Hạ 500 quái', got: s.kills >= 500, image: 'docs/images/crypt.webp' },
    ],
  };
}
