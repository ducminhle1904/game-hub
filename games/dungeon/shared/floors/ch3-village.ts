// Chương 3, tầng 3 (tre, Mộc Tinh). Bản TẠM: vỏ rừng và quái mượn để cả chương chạy được từ đầu tới cuối.
import { spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit } from './kit.ts';

export function village(k: Kit): Plan {
  const start = k.room('start', 'Cổng Làng', -2, 0, 3, 3);
  const a = k.room('fight', 'Sân Đình', -4, -8, 7, 5);
  k.room('camp', 'Miếu Bỏ', -2, -14, 4, 3);
  k.room('boss', 'Gốc Chiên Đàn', -5, -24, 7, 7, 2, { boss: 'treant' });
  k.room('exit', 'Đường Về', -4, -29, 3, 3);
  a.rough = 4;
  k.trail([[-1, 0], [-1, -1], [-1, -2], [0, -2], [0, -3], [0, -4]], [false, true]);
  k.trail([[-1, -8], [-1, -9], [-1, -10], [0, -10], [0, -11], [0, -12]], [true, false]);
  k.trail([[-1, -14], [-1, -15], [-2, -15], [-2, -16], [-2, -17], [-2, -18]], [false, true]);
  k.trail([[-2, -24], [-2, -25], [-2, -26], [-3, -26], [-3, -27]], [true, false]);
  a.waves = [{ minion: 5 }, { guard: 2, shooter: 1 }, { guard: 1, minion: 2 }, { caster: 1, guard: 1 }, { guard: 1, minion: 3, shooter: 1 }];
  return { name: 'Làng Trong Luỹ Tre', spawn: spawnAt(start), themes: [], shell: 'forest' };
}
