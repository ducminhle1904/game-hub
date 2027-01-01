// Chương 3, tầng 2 (bè). Bản TẠM: vỏ rừng và quái mượn để cả chương chạy được từ đầu tới cuối.
import { spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit } from './kit.ts';

export function river(k: Kit): Plan {
  const start = k.room('start', 'Bến Bè', -2, 0, 3, 3);
  const a = k.room('fight', 'Khúc Lặng', -5, -8, 7, 5, 2);
  const b = k.room('fight', 'Khúc Xiết', -3, -16, 6, 5);
  k.room('exit', 'Bến Làng', -4, -21, 3, 3);
  a.rough = 2; b.rough = 5;
  k.trail([[-1, 0], [-1, -1], [-1, -2], [-2, -2], [-2, -3], [-2, -4]], [false, true]);
  k.trail([[-2, -8], [-2, -9], [-1, -9], [-1, -10], [0, -10], [0, -11], [0, -12]], [true, true]);
  k.trail([[0, -16], [0, -17], [0, -18], [-1, -18], [-1, -19], [-1, -20], [-2, -20]], [true, false]);
  a.waves = [{ minion: 5 }, { guard: 1, shooter: 2 }, { caster: 1, minion: 3 }, { guard: 2, minion: 2 }];
  b.waves = [{ minion: 4, shooter: 1 }, { guard: 3 }, { guard: 1, caster: 1 }, { shooter: 3, minion: 2 }, { guard: 2, minion: 2 }];
  return { name: 'Sông Bạch Hạc', spawn: spawnAt(start), themes: [], shell: 'forest' };
}
