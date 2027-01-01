// Chương 4, tầng 1, Hội Cầu Đêm (quả cầu). Bản TẠM bằng phòng đá để cả chương chạy được từ đầu tới cuối.
import { corridorLights, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit } from './kit.ts';

export function fair(k: Kit): Plan {
  const start = k.room('start', 'Cổng Hội', -2, 0, 3, 3);
  const a = k.room('fight', 'Sân Cầu', -4, -7, 6, 5);
  const b = k.room('fight', 'Bãi Vật', -4, -14, 6, 5);
  k.room('exit', 'Lối Lên Đèo', -2, -19, 3, 3);
  for (const z of [-2, -9, -16]) k.corridor(-1, z, 1, 2);
  k.open([-1, 0], [-1, -1]); k.open([-1, -2], [-1, -3], true);
  k.open([-1, -7], [-1, -8], true); k.open([-1, -9], [-1, -10], true);
  k.open([-1, -14], [-1, -15], true); k.open([-1, -16], [-1, -17]);
  corridorLights(k, [[-1, -1], [-1, -8], [-1, -15]]);
  a.waves = [{ minion: 4 }, { minion: 2, shooter: 2 }, { guard: 1, minion: 3 }];
  b.waves = [{ minion: 4, shooter: 1 }, { guard: 1, shooter: 2 }, { minion: 3, caster: 1 }];
  return { name: 'Hội Cầu Đêm', spawn: spawnAt(start), themes: ['tomb', 'fight', 'fight', 'shrine'] };
}
