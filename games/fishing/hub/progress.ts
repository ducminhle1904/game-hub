// Đọc save của game câu cá cho trang hub. Chỉ dùng hàm thuần của game.
import type { Progress } from '../../../apps/hub/contracts.ts';
import { SPECIES } from '../src/sim/data.ts';
import { loadSave } from '../src/sim/economy.ts';
import { ISLES } from '../src/sim/island.ts';

const WHEN = { any: '', day: 'ban ngày', night: 'ban đêm', twilight: 'lúc chạng vạng' } as const;
const SKY = { any: '', clear: 'trời quang', rain: 'trời mưa', fog: 'có sương mù' } as const;

export function progress(): Progress | null {
  let raw: string | null = null;
  try { raw = localStorage.getItem('vinh-hoang-hon'); } catch { /* bị chặn */ }
  if (!raw) return null;
  const s = loadSave(raw), all = Object.values(SPECIES);
  const caught = all.filter((sp) => s.log[sp.id]);
  const best = caught.reduce<(typeof all)[number] | null>((a, b) => (!a || s.log[b.id]!.bestCm > s.log[a.id]!.bestCm ? b : a), null);
  return {
    resume: `Đang ở ${ISLES[s.isle].name}`,
    stats: [
      { label: 'Xu', value: String(s.coins) },
      { label: 'Loài đã câu', value: `${caught.length}/${all.length}` },
      { label: 'Con to nhất', value: best ? `${best.name}, ${Math.round(s.log[best.id]!.bestCm)} cm` : 'Chưa có' },
    ],
    badges: all.filter((sp) => sp.legend).map((sp) => {
      const isle = sp.isles[0], got = !!s.log[sp.id];
      return {
        name: sp.name, got,
        hint: got ? `Đã câu được ở ${ISLES[isle].name}` : `Gợi ý: ${[ISLES[isle].name, WHEN[sp.when], SKY[sp.sky]].filter(Boolean).join(', ')}`,
        image: `docs/images/${isle === 'bay' ? 'bay' : isle}.webp`,
      };
    }),
  };
}
