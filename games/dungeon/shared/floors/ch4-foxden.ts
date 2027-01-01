// Chương 4, tầng 3, Hang Cáo (khói hoá gà, Hồ Tinh). Bản TẠM bằng phòng đá để cả chương chạy được từ đầu tới cuối.
import { corridorLights, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit } from './kit.ts';

export function foxden(k: Kit): Plan {
  const start = k.room('start', 'Miệng Hang', -2, 0, 3, 3);
  const a = k.room('fight', 'Phòng Cưới', -4, -7, 6, 5);
  k.room('camp', 'Hốc Nến', -3, -12, 4, 3);
  k.room('boss', 'Điện Chín Đuôi', -4, -21, 7, 7, 0, { boss: 'fox' });
  k.room('exit', 'Đường Ra Hồ', -2, -26, 3, 3);
  for (const z of [-2, -9, -14, -23]) k.corridor(-1, z, 1, 2);
  k.open([-1, 0], [-1, -1]); k.open([-1, -2], [-1, -3], true);
  k.open([-1, -7], [-1, -8], true); k.open([-1, -9], [-1, -10]);
  k.open([-1, -12], [-1, -13]); k.open([-1, -14], [-1, -15], true);
  k.open([-1, -21], [-1, -22], true); k.open([-1, -23], [-1, -24]);
  corridorLights(k, [[-1, -1], [-1, -8], [-1, -13], [-1, -22]]);
  a.waves = [{ minion: 5 }, { guard: 2, shooter: 1 }, { guard: 1, minion: 4 }, { caster: 1, guard: 1, minion: 2 }, { guard: 1, minion: 3, shooter: 2 }];
  return { name: 'Hang Cáo', spawn: spawnAt(start), themes: ['tomb', 'fight', 'camp', null, 'shrine'] };
}
