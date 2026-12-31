// Chương 2, Giếng Ngập: rãnh nước dâng rút theo nhịp. Phòng tự bày (không dùng arena) để cột, thùng, rương không rơi vào rãnh.
import type { Groove } from '../types.ts';
import { corridorLights, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit, Room } from './kit.ts';

const WATER = 0x3fc8c0;
/** rãnh của phòng theo toạ độ tính từ tâm phòng */
function groove(k: Kit, r: Room, x0: number, x1: number, z0: number, z1: number, sunk = false): void {
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  const g: Groove = { x0: cx + x0, x1: cx + x1, z0: cz + z0, z1: cz + z1, room: r.id };
  if (sunk) g.sunk = true;
  k.grooves.push(g);
}
/** đặt theo tâm phòng */
const at = (r: Room, x: number, z: number): [number, number] => [(r.x0 + r.x1) / 2 + x, (r.z0 + r.z1) / 2 + z];

function fightRoom(k: Kit, r: Room, pillars: [number, number][], stuff: ['barrel' | 'oil' | 'crate', number, number][], pylon: [number, number], free: [number, number][]): void {
  r.own = true;
  for (const [x, z] of pillars) k.pillar(...at(r, x, z), z < 0);
  for (const [kind, x, z] of stuff) k.obj(kind, ...at(r, x, z), k.pick([0, 30, 60, 90]), r.id);
  k.obj('pylon', ...at(r, ...pylon), 0, r.id);
  for (const x of [-6, 6]) k.light(...[at(r, x, 0)[0], 0.9, at(r, x, 0)[1]] as const, WATER, 3, 11);
  // chỗ quái hiện ra: trên bệ khô (Cá Xương hiện trong rãnh, server tự chọn)
  r.spots = free.map(([x, z]) => { const p = at(r, x, z); return { x: p[0], z: p[1] }; });
}

export function tide(k: Kit): Plan {
  const start = k.room('start', 'Bến Nước', -2, 0, 4, 3);
  const hall = k.room('fight', 'Sảnh Triều', -3, -7, 6, 5);
  const sluice = k.room('puzzle', 'Phòng Cống', -3, -13, 6, 4);
  const long = k.room('fight', 'Hồ Dài', -4, -20, 7, 5);
  k.room('secret', 'Kho giấu', 3, -19, 2, 2);
  const pond = k.room('boss', 'Đầm Rùa', -3, -28, 7, 6, 0, { boss: 'turtle' });
  k.room('exit', 'Cầu thang xuống', -1, -33, 3, 3);
  for (const z of [-2, -9, -15, -22, -30]) k.corridor(0, z, 1, 2);
  k.open([0, 0], [0, -1]); k.open([0, -2], [0, -3], true);
  k.open([0, -7], [0, -8], true); k.open([0, -9], [0, -10], true);
  k.open([0, -13], [0, -14], true); k.open([0, -15], [0, -16], true);
  k.open([0, -20], [0, -21], true); k.open([0, -22], [0, -23], true);
  k.open([0, -28], [0, -29], true); k.open([0, -30], [0, -31]);
  corridorLights(k, [[0, -1], [0, -8], [0, -14], [0, -21], [0, -30]]);
  k.crack([2, -18], [3, -18], long.id);
  k.obj('barrel', 10.2, -68.8, 0, long.id);

  // bến đầu: một rãnh cắt ngang, chỉ để xem nước lên xuống
  groove(k, start, -7.5, 7.5, -3, -0.8);
  k.light(...[0, 0.9, 4] as const, WATER, 3, 11);

  groove(k, hall, -11.5, 11.5, 2.6, 5.4); groove(k, hall, -11.5, 11.5, -5.4, -2.6); groove(k, hall, -1.6, 1.6, -6, 6);
  fightRoom(k, hall, [[-6.5, -6.6], [6.5, -6.6], [-6.5, 6.6], [6.5, 6.6]], [['oil', -8.5, 0], ['barrel', 8.5, 0.6], ['crate', 8.5, -0.8], ['crate', -4.5, 7.6]], [2.8, 0],
    [[-8.5, -7], [-3.5, -7.5], [3.5, -7.5], [8.5, -7], [-8, 1.2], [-4.5, -1], [6, -1], [8.5, 7], [3.5, 7.5], [-8.5, 7]]);
  hall.waves = [{ minion: 4 }, { guard: 1, minion: 3, eel: 2 }, { guard: 2, shooter: 1, eel: 2 }, { guard: 2, minion: 1, eel: 1, hooker: 1 }];

  // thứ tự rãnh của phòng này: rãnh dưới, kênh giữa, rãnh trên (luật câu đố dựa vào đó)
  groove(k, sluice, -10, 10, 1, 4); groove(k, sluice, -1.5, 1.5, -4, 1.5); groove(k, sluice, -11, 11, -5.6, -3.2);
  const plates = [-9.6, 9.6].map((x) => k.obj('plate', ...at(sluice, x, -4.4), 0, sluice.id)) as [number, number];
  const gates = [-1, 1].flatMap((s) => [k.obj('grate', ...at(sluice, s * 9.5, -2.6), 0, sluice.id, 1), k.obj('grate', ...at(sluice, s * 7.5, -5), 90, sluice.id, 1)]);
  const valve = k.obj('valve', ...at(sluice, 2.8, -0.6), 0, sluice.id);
  for (const x of [-6, -3.5, 5.5]) k.obj('crate', ...at(sluice, x, 5.5), 0, sluice.id);
  sluice.puzzle = { kind: 'sluice', valve, plates, gates };
  for (const [x, z] of [[0, -1], [-9, -4], [9, -4]]) k.light(...[at(sluice, x, z)[0], 1.2, at(sluice, x, z)[1]] as const, WATER, 2.5, 9);

  groove(k, long, -12, 12, -6, -2.5); groove(k, long, -12, 12, 2.5, 6); groove(k, long, -7, -4, -3.2, 3.2); groove(k, long, 4, 7, -3.2, 3.2);
  fightRoom(k, long, [[-7.5, -7], [7.5, -7], [-7.5, 7], [7.5, 7], [-2.4, 0], [2.4, 0]],
    [['oil', -10.5, 0.6], ['barrel', 10, -7.6], ['crate', 9.4, 1], ['crate', -10, 7.8]], [0, 1.4],
    [[-10.5, -7.8], [-3.5, -7.8], [3.5, -7.8], [10.5, -7.8], [-10.5, 7.8], [-3.5, 7.8], [3.5, 7.8], [10.5, 7.8], [-0.8, -1.2], [10.5, 0]]);
  k.obj('lever', ...at(long, -9.4, 0), 0, long.id);
  k.obj('lever', ...at(long, 9.4, -0.6), 0, long.id);
  long.waves = [{ minion: 4, eel: 2 }, { guard: 2, minion: 1, eel: 2 }, { guard: 2, shooter: 1, eel: 2 }, { guard: 2, minion: 1, hooker: 1, eel: 1 }];

  // đầm: nước gần kín, chừa bốn bệ góc và bệ giữa; bệ giữa chìm ở đoạn 2
  groove(k, pond, -7, 7, 2.5, 8); groove(k, pond, -7, 7, -8, -2.5); groove(k, pond, -13, -4, -5, 5); groove(k, pond, 4, 13, -5, 5);
  groove(k, pond, -4, 4, -2.5, 2.5, true);
  for (const [x, z] of [[-9, -7.5], [9, -7.5], [-9, 7.5], [9, 7.5], [-5.5, 0], [5.5, 0]]) k.pillar(...at(pond, x, z), z < 0);
  for (const [x, z] of [[-10.5, -8.5], [10.5, 8.5]]) { k.light(...[at(pond, x, z)[0], 2, at(pond, x, z)[1]] as const, 0xff8a36, 7, 13); }
  for (const x of [-7, 7]) k.light(...[at(pond, x, 0)[0], 0.9, at(pond, x, 0)[1]] as const, WATER, 4, 13);

  return { name: 'Giếng Ngập', spawn: spawnAt(start), themes: ['tomb', 'fight', 'shrine', 'fight', null, 'shrine', 'shrine'] };
}
