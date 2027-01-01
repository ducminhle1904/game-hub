// Chương 3, tầng 1 (cây đổ, cọp). Bản TẠM bằng phòng đá để cả chương chạy được từ đầu tới cuối.
import { corridorLights, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit } from './kit.ts';

export function grove(k: Kit): Plan {
  const start = k.room('start', 'Cửa Rừng', -2, 0, 3, 3);
  const a = k.room('fight', 'Bãi Đốn', -4, -7, 6, 5);
  const b = k.room('fight', 'Nương Bỏ Hoang', -4, -14, 6, 5);
  k.room('boss', 'Hang Cọp', -4, -22, 6, 6, 0, { boss: 'tiger' });
  k.room('exit', 'Lối xuống bến', -2, -27, 3, 3);
  for (const z of [-2, -9, -16, -24]) k.corridor(-1, z, 1, 2);
  k.open([-1, 0], [-1, -1]); k.open([-1, -2], [-1, -3], true);
  k.open([-1, -7], [-1, -8], true); k.open([-1, -9], [-1, -10], true);
  k.open([-1, -14], [-1, -15], true); k.open([-1, -16], [-1, -17], true);
  k.open([-1, -22], [-1, -23], true); k.open([-1, -24], [-1, -25]);
  corridorLights(k, [[-1, -1], [-1, -8], [-1, -15], [-1, -23]]);
  a.waves = [{ minion: 4 }, { minion: 2, shooter: 2 }, { minion: 4 }, { guard: 1, shooter: 2, minion: 1 }];
  b.waves = [{ minion: 4, shooter: 1 }, { guard: 2, minion: 1 }, { minion: 3, caster: 1 }, { guard: 1, shooter: 2 }];
  return { name: 'Rừng Cọp', spawn: spawnAt(start), themes: ['tomb', 'fight', 'fight', null, 'shrine'] };
}
