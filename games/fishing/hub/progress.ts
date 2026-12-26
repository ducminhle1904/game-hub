// Đọc save của game câu cá cho trang hub. Chỉ dùng hàm thuần của game.
import type { CloudSave } from '@hub/core/cloud.ts';
import type { Progress } from '../../../apps/hub/contracts.ts';
import { SPECIES } from '../src/sim/data.ts';
import { isTouch } from '@hub/core/input/mode.ts';
import { loadSave, newSave } from '../src/sim/economy.ts';
import { ISLES } from '../src/sim/island.ts';

const WHEN = { any: '', day: 'ban ngày', night: 'ban đêm', twilight: 'lúc chạng vạng' } as const;
const SKY = { any: '', clear: 'trời quang', rain: 'trời mưa', fog: 'có sương mù' } as const;

const KEY = 'vinh-hoang-hon';
const read = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };

export const cloudSave: CloudSave = {
  key: 'fishing',
  title: 'Câu cá',
  read,
  write(data) {
    if (typeof (data as { coins?: unknown } | null)?.coins !== 'number') return false;
    const next = loadSave(JSON.stringify(data)), old = read();
    next.settings = (old ? loadSave(old) : newSave(isTouch())).settings; // âm lượng, chất lượng là của riêng từng máy
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return false; }
    return true;
  },
  // giờ trong game tự trôi nên không tính là đã đổi
  sig(raw) {
    const { hour: _h, day: _d, weather: _w, settings: _s, ...rest } = loadSave(raw);
    return JSON.stringify(rest);
  },
  worth: (raw) => Object.keys(loadSave(raw).log).length > 0,
  summary(raw) { const s = loadSave(raw); return `${s.coins} xu, ${Object.keys(s.log).length} loài`; },
};

export function progress(): Progress | null {
  const raw = read();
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
