// Chương 4, tầng 2, Đèo Rước Dâu (kiệu). Bản TẠM bằng phòng đá để cả chương chạy được từ đầu tới cuối.
import { corridorLights, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit } from './kit.ts';

export function pass(k: Kit): Plan {
  const start = k.room('start', 'Chân Đèo', -2, 0, 3, 3);
  const a = k.room('fight', 'Lưng Đèo', -4, -7, 6, 5);
  const b = k.room('fight', 'Đỉnh Đèo', -4, -14, 6, 5);
  k.room('exit', 'Cửa Hang', -2, -19, 3, 3);
  for (const z of [-2, -9, -16]) k.corridor(-1, z, 1, 2);
  k.open([-1, 0], [-1, -1]); k.open([-1, -2], [-1, -3], true);
  k.open([-1, -7], [-1, -8], true); k.open([-1, -9], [-1, -10], true);
  k.open([-1, -14], [-1, -15], true); k.open([-1, -16], [-1, -17]);
  corridorLights(k, [[-1, -1], [-1, -8], [-1, -15]]);
  a.waves = [{ minion: 5 }, { guard: 1, shooter: 2 }, { caster: 1, minion: 3 }];
  b.waves = [{ minion: 4, shooter: 1 }, { guard: 2, minion: 1 }, { brute: 1, shooter: 2 }, { guard: 1, caster: 1, minion: 1 }];
  return { name: 'Đèo Rước Dâu', spawn: spawnAt(start), themes: ['tomb', 'fight', 'fight', 'shrine'] };
}
