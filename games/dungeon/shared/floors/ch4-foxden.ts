// Chương 4, tầng 3, Hang Cáo: khói hoá gà. Cửa Hang dạy đánh lư hương, hai trận giữa tiệc cưới và hành lang nến, câu đố Chui Lỗ, kho nghỉ, rồi Điện Chín Đuôi. Luật ở server/smoke.ts.
import { SMOKE } from '../config.ts';
import type { DenProp, V2 } from '../types.ts';
import { mid, spawnAt, spots } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit, Room } from './kit.ts';

const WARM = 0xffa050, JADE = 0x58d8e0, ROSE = 0xff6a70;

export function foxden(k: Kit): Plan {
  const start = k.room('start', 'Cửa Hang', -3, 0, 5, 4);
  const a = k.room('fight', 'Tiệc Cưới Cáo', -4, -7, 7, 5);
  const hole = k.room('puzzle', 'Chui Lỗ', -3, -14, 5, 5, 0, { puzzle: 'burrow' });
  const b = k.room('fight', 'Hành Lang Nến', -3, -23, 5, 7);
  const store = k.room('camp', 'Buồng Kho', -3, -28, 5, 3);
  const hall = k.room('boss', 'Điện Chín Đuôi', -4, -38, 7, 8, 0, { boss: 'fox' });
  k.room('exit', 'Bờ Đầm', -2, -43, 3, 3);
  for (const z of [-2, -9, -16, -25, -30, -40]) k.corridor(-1, z, 1, 2);
  const gate = k.open([-1, 0], [-1, -1], true);
  k.open([-1, -2], [-1, -3], true);
  k.open([-1, -7], [-1, -8], true); k.open([-1, -9], [-1, -10], true);
  k.open([-1, -14], [-1, -15], true); k.open([-1, -16], [-1, -17], true);
  k.open([-1, -23], [-1, -24], true); k.open([-1, -25], [-1, -26]);
  k.open([-1, -28], [-1, -29]); k.open([-1, -30], [-1, -31], true);
  k.open([-1, -38], [-1, -39], true); k.open([-1, -40], [-1, -41]);
  // cửa đầu khoá tới khi ba lính quanh lư hoá gà hay chết
  k.objs[gate].st = 1;
  for (const r of [a, b]) { r.own = true; r.gift = false; r.spots = spots(r); }
  k.smoke = { rooms: [start.id, a.id, hole.id, b.id, hall.id], row: [], gate, decor: [], hall: { room: hall.id, ball: mid(hall), route: [], perches: [] } };
  lesson(k, start); feast(k, a); burrow(k, hole); aisle(k, b); stock(k, store); nine(k, hall);
  for (const z of [-1, -8, -15, -24, -29, -39]) k.light(-2, 3, (z + 0.5) * 4, JADE, 2.4, 8);
  a.waves = [{ minion: 5 }, { guard: 2, minion: 3 }, { vixen: 1, shooter: 2, minion: 1 }, { guard: 2, vixen: 1, minion: 2 }];
  a.early = [0.5, 0.7];
  b.waves = [{ singer: 1, minion: 3 }, { vixen: 1, guard: 1, shooter: 1 }, { singer: 1, vixen: 1, minion: 2 }];
  return { name: 'Hang Cáo', spawn: spawnAt(start).map((p) => ({ x: p.x, z: p.z + 3.4 })), themes: [], extra: ['minion'] };
}
const at = (r: Room, x: number, z: number): V2 => { const c = mid(r); return { x: c.x + x, z: c.z + z }; };
/** nửa bề ngang, nửa bề dày, thấp hơn tầm đạn bay */
const BOX: Partial<Record<DenProp, [number, number, boolean]>> = { feast: [1.75, 0.75, true], candle: [0.38, 0.38, true], stalac_a: [0.8, 0.8, false], stalac_b: [0.9, 0.75, false], crystal_a: [0.85, 0.65, true], crystal_b: [0.55, 0.4, true], plinth: [2.2, 2.2, true], throne: [2.4, 1.6, true] };
function deco(k: Kit, r: Room, m: DenProp, x: number, z: number, turn = 0, o: { y?: number; s?: number } = {}): void {
  const p = at(r, x, z), box = BOX[m], s = o.s ?? 1;
  k.smoke!.decor.push({ m, ...p, r: turn, ...o });
  if (box) k.solids.push({ ...p, hx: box[0] * s, hz: box[1] * s, r: turn, ...(box[2] && { low: true }) });
  if (m === 'candle') k.light(p.x, 2, p.z, WARM, 4.5, 8);
  if (m === 'crystal_a') k.light(p.x, 1.6, p.z, JADE, 4, 9);
  if (m === 'lamp_hy') k.light(p.x, (o.y ?? 4) - 1, p.z, ROSE, 4, 9);
}
function censer(k: Kit, r: Room, x: number, z: number): number { const p = at(r, x, z); return k.obj('censer', p.x, p.z, 0, r.id); }

/** Cửa Hang: lư hương giữa lối, ba lính đứng quanh trong tầm khói. */
function lesson(k: Kit, r: Room): void {
  censer(k, r, 0, -1.5);
  k.smoke!.row = [[-2.1, -2], [0, -3.8], [2.1, -2]].map(([x, z]) => at(r, x, z));
  deco(k, r, 'stalac_b', -7.6, -5.4, 20); deco(k, r, 'stalac_a', 7.6, -5.6);
  deco(k, r, 'crystal_a', -8, 4.6, 40); deco(k, r, 'crystal_b', 8.3, 2.5, -70); deco(k, r, 'crystal_a', 8, -1.8, -60);
  for (const s of [-1, 1]) deco(k, r, 'candle', s * 3.4, -6.7);
}
/** Tiệc Cưới Cáo: ba lư hương thành tam giác, bàn tiệc nằm giữa, hai cột đá che tên. */
function feast(k: Kit, r: Room): void {
  const s = k.rand() < 0.5 ? 1 : -1;
  for (const [x, z] of [[0, -4.4], [-7, 2.6], [7, 2.6]]) censer(k, r, x, z * s);
  deco(k, r, 'feast', -7.2, -4.2 * s, 0); deco(k, r, 'feast', 7.2, -4.2 * s, 0); deco(k, r, 'feast', 0, 2.8 * s, 0);
  deco(k, r, 'stalac_a', -11.4, -0.6 * s, 30); deco(k, r, 'stalac_b', 11.4, -0.6 * s, -20);
  for (const x of [-1, 1]) { deco(k, r, 'candle', x * 4.5, -8.9); deco(k, r, 'candle', x * 4.5, 8.9); deco(k, r, 'candle', x * 12.9, 7.2); deco(k, r, 'candle', x * 12.9, -7.2); }
}
/** Chui Lỗ: vách đá chia phòng làm hai. Lư hương và lỗ ở nửa ngoài, phiến đá ở nửa trong, song sắt ở giữa vách. */
function burrow(k: Kit, r: Room): void {
  const s = k.rand() < 0.5 ? 1 : -1, wall = [-8, -4, 0, 4, 8], gap = -4 * s, door = 4 * s;
  for (const x of wall) {
    const p = at(r, x, 0);
    if (x === door) continue;
    k.prop('dun/wall', p.x, p.z, 0, { wall: true });
    if (x !== gap) k.solids.push({ ...p, hx: 2, hz: 0.5, r: 0 });
  }
  const c = at(r, gap, 0), H = SMOKE.hole, id = k.obj('burrow', c.x, c.z, 0, r.id);
  // cả gò chắn người; gà thì chỉ vướng hai bên miệng lỗ. Gò ngang rộng hơn dày nên ai hết làm gà giữa lỗ thì bị đẩy ra một trong hai đầu
  k.solids.push({ ...c, hx: H.hx, hz: H.hz, r: 0, obj: id });
  const side = (H.hx - H.mouth) / 2;
  for (const t of [-1, 1]) k.solids.push({ x: c.x + t * (H.mouth + side), z: c.z, hx: side, hz: H.hz - 0.1, r: 0 });
  const g = at(r, door, 0), grate = k.obj('grate', g.x, g.z, 0, r.id, 1);
  const pot = censer(k, r, 3.6 * s, 5), q = at(r, 2.5 * s, -5.2), plate = k.obj('plate', q.x, q.z, 0, r.id);
  r.puzzle = { kind: 'burrow', censer: pot, burrow: id, plate, grate };
  k.light(q.x, 2.4, q.z, 0x58c8ff, 2.4, 6);
  deco(k, r, 'crystal_a', -8 * s, -7.6, 30); deco(k, r, 'crystal_b', 8.2 * s, -8, 0); deco(k, r, 'stalac_a', -8 * s, 7.6, 0);
  for (const x of [-1, 1]) deco(k, r, 'candle', x * 8.9, 1.6);
}
/** Hành Lang Nến: phòng dài, ba lư hương so le, ba cột đá để nấp khỏi tiếng hát, nến dọc hai vách. */
function aisle(k: Kit, r: Room): void {
  const s = k.rand() < 0.5 ? 1 : -1;
  for (const [x, z] of [[-4.2, 6.5], [4.2, 0], [-4.2, -6.5]]) censer(k, r, x * s, z);
  deco(k, r, 'stalac_a', 4.2 * s, 6.8, 0); deco(k, r, 'stalac_b', -4.2 * s, 0, 0); deco(k, r, 'stalac_a', 4.2 * s, -6.8, 90);
  for (const x of [-1, 1]) for (const z of [-11, -3.6, 3.6, 11]) deco(k, r, 'candle', x * 8.9, z);
}
function stock(k: Kit, r: Room): void {
  const p = at(r, 6.6, -4.2);
  k.obj('chest', p.x, p.z, 0, r.id);
  deco(k, r, 'feast', -6.6, -4, 0); deco(k, r, 'crystal_a', 8.2, 2.6, -40); deco(k, r, 'crystal_b', -8.6, 3.6, 20);
  for (const x of [-1, 1]) deco(k, r, 'candle', x * 3.2, -4.8);
}
/** Điện Chín Đuôi: giữa sân trống cho quả cầu, bệ kiệu trước ngai, bốn lư hương ở bốn phía, bốn cụm ngọc ở rìa cho Hồ Tinh đậu. */
function nine(k: Kit, r: Room): void {
  const S = k.smoke!.hall;
  deco(k, r, 'throne', 0, -13.6); deco(k, r, 'plinth', 0, -7.6);
  for (const x of [-1, 1]) {
    censer(k, r, x * 7.6, 7); censer(k, r, x * 7.6, -4);
    deco(k, r, 'candle', x * 4.4, -13.8); deco(k, r, 'candle', x * 3.6, -9.6); deco(k, r, 'candle', x * 12.8, 1.5);
    deco(k, r, 'stalac_a', x * 11.6, -12.8, 0);
    for (const z of [-7, 11.8]) { deco(k, r, 'crystal_a', x * 12.2, z, x * -60); S.perches.push({ ...at(r, x * 12.2, z), y: 1.6 }); }
  }
  S.ball = at(r, 0, 2.2);
  S.route = [[0, 14.4], [-4, 9], [-4, 1], [0, -4.8]].map(([x, z]) => at(r, x, z));
}
