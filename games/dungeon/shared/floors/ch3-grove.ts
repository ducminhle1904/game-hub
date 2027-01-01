// Chương 3, tầng 1 (cây đổ, cọp). Bản TẠM: vỏ rừng và quái mượn để cả chương chạy được từ đầu tới cuối.
import { spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit } from './kit.ts';

export function grove(k: Kit): Plan {
  const start = k.room('start', 'Cửa Rừng', -2, 0, 3, 3);
  const a = k.room('fight', 'Bãi Đốn', -3, -8, 6, 5);
  const b = k.room('fight', 'Nương Bỏ Hoang', -5, -16, 7, 5, 2);
  k.room('boss', 'Hang Cọp', -5, -26, 7, 7, 2, { boss: 'tiger' });
  k.room('exit', 'Lối xuống bến', 0, -30, 3, 3);
  a.rough = 5; b.rough = 2;
  k.trail([[-1, 0], [-1, -1], [-1, -2], [0, -2], [0, -3], [0, -4]], [false, true]);
  k.trail([[-1, -8], [-1, -9], [-1, -10], [-2, -10], [-2, -11], [-2, -12]], [true, true]);
  k.trail([[-2, -16], [-2, -17], [-3, -17], [-3, -18], [-2, -18], [-2, -19], [-2, -20]], [true, true]);
  k.trail([[-2, -26], [-2, -27], [-2, -28], [-2, -29], [-1, -29], [0, -29]], [true, false]);
  a.waves = [{ minion: 4 }, { minion: 2, shooter: 2 }, { minion: 4 }, { guard: 1, shooter: 2, minion: 1 }];
  b.waves = [{ minion: 4, shooter: 1 }, { guard: 2, minion: 1 }, { minion: 3, caster: 1 }, { guard: 1, shooter: 2 }];
  return { name: 'Rừng Cọp', spawn: spawnAt(start), themes: [], shell: 'forest' };
}
