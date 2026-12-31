// Điện Ngủ: điện đầy xương đang ngủ. Toạ độ trong phòng tính từ tâm, lối vào ở phía +z.
import { CANDLE } from './kit.ts';
import type { Kit, Room } from './kit.ts';
import { corridorLights, mid, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { EnemyKind, V2 } from '../types.ts';

type At = [number, number];
function place(r: Room) {
  const c = mid(r);
  return (x: number, z: number): V2 => ({ x: c.x + x, z: c.z + z });
}
/** bình phong: một đoạn tường thấp đứng giữa phòng, che được vùng nhìn */
function screen(k: Kit, p: V2, turned = false): void {
  k.prop('dun/wall', p.x, p.z, turned ? 90 : 0, { wall: true });
  k.solids.push({ x: p.x, z: p.z, hx: 2, hz: 0.5, r: turned ? 90 : 0 });
}
function lamp(k: Kit, p: V2): void {
  k.prop('hall/candle_triple', p.x, p.z, 0, { s: 1.2 });
  k.light(p.x, 1.5, p.z, CANDLE, 4, 9);
}
interface Layout { groups: [...At, EnemyKind[]][]; patrols: { points: At[]; one?: true }[]; pillars?: At[]; screens?: [...At, boolean?][]; lamps: At[]; chests?: At[] }
function bedroom(k: Kit, r: Room, l: Layout): void {
  const at = place(r);
  r.sleep = {
    groups: l.groups.map(([x, z, kinds]) => ({ ...at(x, z), kinds })),
    patrols: l.patrols.map((q) => ({ points: q.points.map(([x, z]) => at(x, z)), ...(q.one && { one: q.one }) })),
  };
  for (const [x, z] of l.pillars ?? []) k.pillar(at(x, z).x, at(x, z).z, z < 0);
  for (const [x, z, turned] of l.screens ?? []) screen(k, at(x, z), turned);
  for (const [x, z] of l.lamps) lamp(k, at(x, z));
  // chiếu nằm dưới mỗi cụm
  for (const g of r.sleep.groups) for (const dx of [-1, 1]) k.prop('dun/bed_floor', g.x + dx, g.z, 90 + dx * 8);
  for (const [x, z] of l.chests ?? []) k.obj('chest', at(x, z).x, at(x, z).z, 0, r.id);
  // chìa: ở thắt lưng Tướng Ngủ
  const general = r.sleep.groups.find((g) => g.kinds.includes('general'));
  if (general) k.obj('key', general.x, general.z, 0, r.id);
}

export function sleep(k: Kit): Plan {
  const start = k.room('start', 'Tiền Điện', -2, 0, 3, 3);
  const hall = k.room('fight', 'Hành Lang Màn', -3, -6, 4, 5);
  const beds = k.room('fight', 'Điện Nghìn Giường', -4, -13, 7, 6);
  const lure = k.room('puzzle', 'Phòng Mượn Chân', -4, -19, 6, 5, 0, { puzzle: 'lure' });
  const long = k.room('fight', 'Long Sàng', -4, -26, 7, 6);
  k.room('exit', 'Cầu thang xuống', -2, -30, 3, 3);
  for (const z of [-1, -7, -14, -20, -27]) k.corridor(-1, z, 1, 1);
  k.open([-1, 0], [-1, -1]); k.open([-1, -1], [-1, -2], true);
  for (const z of [-6, -13, -19]) { k.open([-1, z], [-1, z - 1], true); k.open([-1, z - 1], [-1, z - 2], true); }
  k.open([-1, -26], [-1, -27], true); k.open([-1, -27], [-1, -28]);
  corridorLights(k, [[-1, -1], [-1, -7], [-1, -14], [-1, -20], [-1, -27]]);

  // phòng đầu dạy vùng nhìn và tiếng ồn: một lính canh đi ngang giữa phòng, chìa trên giá ở cuối
  bedroom(k, hall, {
    groups: [[-3.5, -5, ['minion', 'minion']]],
    patrols: [{ points: [[-5, 0], [5, 0]], one: true }],
    screens: [[3.5, 3.5]], pillars: [[-3.5, 3.5]], lamps: [[-6, 7], [6, -8]],
  });
  const stand = place(hall)(3.5, -6.5);
  k.obj('stand', stand.x, stand.z, 0, hall.id);
  k.obj('key', stand.x, stand.z, 0, hall.id, 1);
  k.light(stand.x, 2.4, stand.z, 0xffd36a, 5, 8);

  bedroom(k, beds, {
    groups: [[-8.5, 2, ['minion', 'minion', 'minion']], [8.5, 1, ['lull', 'minion', 'minion']], [-7.5, -7, ['shooter', 'shooter']], [1.5, -8, ['general']]],
    patrols: [{ points: [[-3.5, 4], [-3.5, -2.5], [3.5, -2.5], [3.5, 4]] }],
    pillars: [[-6, -2.5], [6, -4.5], [-5.5, 7], [5.5, 7]], screens: [[0, 0.5]], lamps: [[-12, 9.5], [12, 9.5], [-12, -2], [12, -2], [7, -9.5]], chests: [[-11.8, -9.8], [11.8, -9.8]],
  });
  bedroom(k, long, {
    groups: [[-9, 1.5, ['lull', 'minion', 'minion']], [9, 1.5, ['lull', 'minion', 'minion']], [-6.5, -7.5, ['guard', 'minion', 'minion']], [0.5, -4, ['general']]],
    patrols: [{ points: [[-4.5, 6], [4.5, -1]] }, { points: [[4.5, 6], [-4.5, -1]] }],
    pillars: [[-4.5, -6], [5, -6], [-5.5, 7.5], [5.5, 7.5]], screens: [[0, 5.5], [-5, -2.5, true], [5.5, -2.5, true]], lamps: [[-12, 9.5], [12, 9.5], [-12, -5], [12, -5], [3, -9.5]], chests: [[9, -9.8], [-11.8, -9.8]],
  });

  // câu đố: song chắn ngang, ba phiến và lính canh ở phía trong
  const at = place(lure);
  const grates = [-10, -6, -2, 2, 6, 10].map((x) => k.obj('grate', at(x, -5.1).x, at(x, -5.1).z, 0, lure.id, 1));
  const xs = [-6, 0, 6];
  for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(k.rand() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; }
  const plates = xs.map((x) => k.obj('lureplate', at(x, -6.2).x, at(x, -6.2).z, 0, lure.id));
  lure.puzzle = { kind: 'lure', plates, grates, walk: [at(-9, -7.8), at(9, -7.8)] };
  for (const x of [-3.2, 3.2]) screen(k, at(x, -1.5));
  for (const [x, z] of [[-10, 7], [10, 7], [-10, -2], [10, -2]] as At[]) lamp(k, at(x, z));
  k.light(at(0, -8).x, 3, at(0, -8).z, 0xb050ff, 4, 13);

  return { name: 'Điện Ngủ', spawn: spawnAt(start), themes: ['shrine', 'camp', 'shrine', null, 'shrine', 'shrine'], extra: ['minion', 'shooter', 'guard', 'watch', 'lull', 'general'] };
}
