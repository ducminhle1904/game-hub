// Chương 1, Mộ Vua Xương: ba tầng, mỗi tầng một chuỗi phòng đi về -z.
import { CELL } from '../config.ts';
import { cellPocket, corridorLights, cryptPocket, spawnAt } from './rooms.ts';
import type { Builder, Plan } from './rooms.ts';
import type { Kit } from './kit.ts';

function floor1(k: Kit, alt: boolean): Plan {
  const start = k.room('start', 'Tiền sảnh', -2, 0, 3, 3);
  const a = k.room('fight', 'Sảnh quan tài', -4, -6, 6, 5);
  k.room('puzzle', alt ? 'Hai cõi' : 'Phòng phiến đá', 0, -12, 5, 4, 0, { puzzle: alt ? 'realms' : 'plates' });
  const b = k.room('fight', 'Nhà mồ lớn', -1, -19, 7, 6);
  k.room('exit', 'Cầu thang xuống', 1, -23, 3, 3);
  k.corridor(-1, -1, 1, 1); k.corridor(1, -8, 1, 2); k.corridor(2, -13, 1, 1); k.corridor(2, -20, 1, 1);
  k.open([-1, 0], [-1, -1]); k.open([-1, -1], [-1, -2], true);
  k.open([1, -6], [1, -7], true); k.open([1, -7], [1, -8]); k.open([1, -8], [1, -9], true);
  k.open([2, -12], [2, -13], true); k.open([2, -13], [2, -14], true);
  k.open([2, -19], [2, -20], true); k.open([2, -20], [2, -21]);
  corridorLights(k, [[1, -8], [2, -20]]);
  a.waves = [{ minion: 4 }, { minion: 3, shooter: 2 }, { minion: 3, skull: 2 }, { guard: 1, shooter: 2, minion: 2 }];
  b.waves = [{ minion: 5 }, { shooter: 3, guard: 1 }, { guard: 1, skull: 3, minion: 3 }, { guard: 2, shooter: 2, minion: 3 }];
  cellPocket(k, -4, 6);
  if (alt) { const t = k.room('twin', 'Hai cõi', 0, -30, 5, 4); t.realm = t.id; }
  return { name: 'Cửa mộ', spawn: spawnAt(start), themes: ['tomb', 'fight', 'shrine', 'fight', 'shrine'] };
}
function floor2(k: Kit, alt: boolean): Plan {
  const start = k.room('start', 'Chân cầu thang', -2, 0, 3, 3);
  const a = k.room('fight', 'Điện thắp hương', -4, -7, 6, 5);
  k.room('secret', 'Kho giấu', 2, -6, 2, 2);
  k.room('puzzle', alt ? 'Vực tối' : 'Hành lang chông', -2, -14, 3, 5, 0, { puzzle: alt ? 'veil' : 'seer' });
  const b = k.room('fight', 'Đàn tế', -4, -22, 7, 6);
  k.room('puzzle', 'Phòng gương', -2, -29, 6, 5, 0, { puzzle: 'mirrors' });
  k.room('exit', 'Cầu thang xuống', 0, -34, 3, 3);
  k.corridor(-1, -2, 1, 2); k.corridor(-1, -9, 1, 2); k.corridor(-1, -16, 1, 2); k.corridor(-1, -24, 1, 2); k.corridor(1, -31, 1, 2);
  k.open([-1, 0], [-1, -1]); k.open([-1, -2], [-1, -3], true);
  k.open([-1, -7], [-1, -8], true); k.open([-1, -9], [-1, -10], true);
  k.open([-1, -14], [-1, -15], true); k.open([-1, -16], [-1, -17], true);
  k.open([-1, -22], [-1, -23], true); k.open([-1, -24], [-1, -25], true);
  k.open([1, -29], [1, -30], true); k.open([1, -31], [1, -32]);
  corridorLights(k, [[-1, -1], [-1, -9], [-1, -16], [-1, -23], [1, -30]]);
  a.waves = [{ caster: 1, minion: 4 }, { minion: 3, shooter: 2 }, { caster: 2, skull: 3 }, { guard: 1, caster: 1, minion: 3 }];
  b.waves = [{ minion: 5, shooter: 2 }, { guard: 2, caster: 1 }, { skull: 4, caster: 2, guard: 1 }, { brute: 1, minion: 3, shooter: 2 }];
  // tường nứt và thùng nổ đặt sẵn bên cạnh
  k.crack([1, -5], [2, -5], a.id);
  k.obj('barrel', 2 * CELL - 1.8, -5 * CELL + 3.4, 0, a.id);
  cellPocket(k, -4, 6);
  return { name: 'Hành lang tế lễ', spawn: spawnAt(start), themes: ['tomb', 'fight', null, null, 'fight', 'shrine', 'shrine'] };
}
function floor3(k: Kit): Plan {
  const camp = k.room('camp', 'Trại nghỉ', -2, 0, 4, 3);
  const a = k.room('fight', 'Lò đồ tể', -3, -7, 6, 5);
  k.room('boss', 'Ngai xương', -3, -16, 7, 7, 2, { boss: 'king' });
  k.room('exit', 'Lối ra', -8, -14, 3, 3);
  k.corridor(0, -2, 1, 2); k.corridor(0, -9, 1, 2); k.corridor(-5, -13, 2, 1);
  k.open([0, 0], [0, -1]); k.open([0, -2], [0, -3], true);
  k.open([0, -7], [0, -8], true); k.open([0, -9], [0, -10], true);
  k.open([-3, -13], [-4, -13], true); k.open([-4, -13], [-5, -13]); k.open([-5, -13], [-6, -13]);
  corridorLights(k, [[0, -1], [0, -8], [-5, -13]]);
  a.waves = [{ brute: 1, minion: 4 }, { guard: 2, shooter: 2, skull: 3 }, { brute: 1, shooter: 2, caster: 1 }, { brute: 1, guard: 1, caster: 1, minion: 3 }];
  cellPocket(k, -1, 6);
  cryptPocket(k, -8, 6);
  return { name: 'Ngai xương', spawn: spawnAt(camp).map((p) => ({ x: p.x, z: p.z + 0.2 })), themes: ['camp', 'fight', 'throne', 'shrine'] };
}

export const CH1: Record<string, Builder> = { gate: floor1, rites: floor2, throne: floor3 };
