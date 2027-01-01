// Chương 3, tầng 2 (bè). Bản TẠM bằng phòng đá để cả chương chạy được từ đầu tới cuối.
import { corridorLights, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit } from './kit.ts';

export function river(k: Kit): Plan {
  const start = k.room('start', 'Bến Bè', -2, 0, 3, 3);
  const a = k.room('fight', 'Khúc Lặng', -4, -7, 6, 5);
  const b = k.room('fight', 'Khúc Xiết', -4, -14, 6, 5);
  k.room('exit', 'Bến Làng', -2, -19, 3, 3);
  for (const z of [-2, -9, -16]) k.corridor(-1, z, 1, 2);
  k.open([-1, 0], [-1, -1]); k.open([-1, -2], [-1, -3], true);
  k.open([-1, -7], [-1, -8], true); k.open([-1, -9], [-1, -10], true);
  k.open([-1, -14], [-1, -15], true); k.open([-1, -16], [-1, -17]);
  corridorLights(k, [[-1, -1], [-1, -8], [-1, -15]]);
  a.waves = [{ minion: 5 }, { guard: 1, shooter: 2 }, { caster: 1, minion: 3 }, { guard: 2, minion: 2 }];
  b.waves = [{ minion: 4, shooter: 1 }, { guard: 3 }, { guard: 1, caster: 1 }, { shooter: 3, minion: 2 }, { guard: 2, minion: 2 }];
  return { name: 'Sông Bạch Hạc', spawn: spawnAt(start), themes: ['tomb', 'fight', 'fight', 'shrine'] };
}
