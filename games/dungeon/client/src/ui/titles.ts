import { CHAPTERS } from '../../../shared/chapters.ts';
import type { RunStats } from '../../../shared/types.ts';

/** danh hiệu vui: người đứng đầu từng mục, mỗi người nhiều nhất một */
export function titles(stats: RunStats[], win = true, lost = CHAPTERS[1].lost): Map<number, string> {
  const out = new Map<number, string>();
  const give = (name: string, score: (s: RunStats) => number) => {
    let best: RunStats | null = null;
    for (const s of stats) if (!out.has(s.id) && score(s) > 0 && (!best || score(s) > score(best))) best = s;
    if (best) out.set(best.id, name);
  };
  give('Bác sĩ tuyến đầu', (s) => s.revives);
  give('Bậc thầy phối hợp', (s) => s.combos);
  give('Cỗ máy nghiền xương', (s) => s.dmg);
  give('Suối nguồn', (s) => s.heal);
  give('Bao cát biết đi', (s) => s.taken);
  give('Thợ kết liễu', (s) => s.kills);
  give('Nằm vùng', (s) => s.downs);
  for (const s of stats) if (!out.has(s.id)) out.set(s.id, win ? 'Người sống sót' : stats.length > 1 ? 'Ngã xuống cùng đồng đội' : lost);
  return out;
}
