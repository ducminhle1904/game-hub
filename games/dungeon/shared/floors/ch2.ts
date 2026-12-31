// Chương 2, Đường Xuống Âm. Tầng giữ chỗ nhỏ nhất: phòng đầu, một phòng đánh, lối ra.
import { lantern } from './ch2-lantern.ts';
import { corridorLights, spawnAt } from './rooms.ts';
import type { Builder, Plan } from './rooms.ts';
import type { Kit } from './kit.ts';
import { tide } from './ch2-tide.ts';
import { sleep } from './ch2-sleep.ts';

function descent(k: Kit): Plan {
  const start = k.room('start', 'Cửa xuống', -2, 0, 3, 3);
  const a = k.room('fight', 'Sảnh chờ', -4, -7, 6, 5);
  k.room('exit', 'Cầu thang xuống', -2, -12, 3, 3);
  k.corridor(-1, -2, 1, 2); k.corridor(-1, -9, 1, 2);
  k.open([-1, 0], [-1, -1]); k.open([-1, -2], [-1, -3], true);
  k.open([-1, -7], [-1, -8], true); k.open([-1, -9], [-1, -10]);
  corridorLights(k, [[-1, -1], [-1, -8]]);
  a.waves = [{ minion: 4 }, { minion: 3, shooter: 2 }];
  return { name: 'Đường xuống', spawn: spawnAt(start), themes: ['tomb', 'fight', 'shrine'] };
}

export const CH2: Record<string, Builder> = { descent, tide, sleep, lantern };
