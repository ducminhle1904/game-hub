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
  // cửa ra nằm cạnh ngai: ngai ở giữa vách sau nên cửa giữa sẽ bị nó chắn
  k.room('exit', 'Bờ Đầm', 0, -43, 3, 3);
  for (const z of [-2, -9, -16, -25, -30]) k.corridor(-1, z, 1, 2);
  k.corridor(1, -40, 1, 2);
  const gate = k.open([-1, 0], [-1, -1], true);
  k.open([-1, -2], [-1, -3], true);
  k.open([-1, -7], [-1, -8], true); k.open([-1, -9], [-1, -10], true);
  k.open([-1, -14], [-1, -15], true); k.open([-1, -16], [-1, -17], true);
  k.open([-1, -23], [-1, -24], true); k.open([-1, -25], [-1, -26]);
  k.open([-1, -28], [-1, -29]); k.open([-1, -30], [-1, -31], true);
  k.open([1, -38], [1, -39], true); k.open([1, -40], [1, -41]);
  // cửa đầu khoá tới khi ba lính quanh lư hoá gà hay chết
  k.objs[gate].st = 1;
  for (const r of [a, b]) { r.own = true; r.gift = false; r.spots = spots(r); }
  k.smoke = { rooms: [start.id, a.id, hole.id, b.id, hall.id], row: [], gate, decor: [], hall: { room: hall.id, ball: mid(hall), route: [], perches: [] } };
  lesson(k, start); shore(k, k.rooms[k.rooms.length - 1] as Room); feast(k, a); burrow(k, hole); aisle(k, b); stock(k, store); nine(k, hall);
  for (const [x, z] of [[-2, -1], [-2, -8], [-2, -15], [-2, -24], [-2, -29], [6, -39]]) k.light(x, 3, (z + 0.5) * 4, JADE, 2.4, 8);
  a.waves = [{ minion: 4, guard: 1 }, { guard: 2, minion: 3 }, { vixen: 1, shooter: 2, guard: 1 }, { guard: 2, vixen: 1, shooter: 1, minion: 1 }];
  a.early = [0.7, 0.7];
  b.waves = [{ singer: 1, guard: 1, minion: 2 }, { vixen: 1, guard: 1, shooter: 1 }, { singer: 1, vixen: 1, guard: 1 }];
  return { name: 'Hang Cáo', spawn: spawnAt(start).map((p) => ({ x: p.x, z: p.z + 3.4 })), themes: [], extra: ['minion'] };
}
const at = (r: Room, x: number, z: number): V2 => { const c = mid(r); return { x: c.x + x, z: c.z + z }; };
/** nửa bề ngang, nửa bề dày, thấp hơn tầm đạn bay */
const BOX: Partial<Record<DenProp, [number, number, boolean]>> = { feast: [1.75, 0.75, true], candle: [0.38, 0.38, true], stalac_a: [0.8, 0.8, false], stalac_b: [0.9, 0.75, false], crystal_a: [0.85, 0.65, true], crystal_b: [0.55, 0.4, true], plinth: [2.2, 2.2, true], throne: [2.4, 1.6, true], toro: [0.42, 0.42, true], fox_statue: [0.45, 0.55, true] };
/** vách giấy sáng đèn ép sát tường: chỉ để nhìn, người đi không tới. z: dọc tường trước sau, không thì tường hai bên */
const PAPER = 0.62;
function paper(k: Kit, r: Room, xs: readonly number[], zs: readonly number[]): void {
  const hx = (r.x1 - r.x0) / 2 - PAPER, hz = (r.z1 - r.z0) / 2 - PAPER;
  for (const s of [-1, 1]) { for (const x of xs) deco(k, r, 'shoji', x, s * hz); for (const z of zs) deco(k, r, 'shoji', s * hx, z, 90); }
}
/** bàn tiệc trên chiếu */
function table(k: Kit, r: Room, x: number, z: number): void {
  deco(k, r, 'feast', x, z);
  for (const a of [-0.96, 0.96]) for (const b of [-0.96, 0, 0.96]) deco(k, r, 'tatami', x + a, z + b, 0, { y: 0.012 });
}
function deco(k: Kit, r: Room, m: DenProp, x: number, z: number, turn = 0, o: { y?: number; s?: number } = {}): void {
  const p = at(r, x, z), box = BOX[m], s = o.s ?? 1;
  k.smoke!.decor.push({ m, ...p, r: turn, ...o });
  if (box) k.solids.push({ ...p, hx: box[0] * s, hz: box[1] * s, r: turn, ...(box[2] && { low: true }) });
  if (m === 'candle') k.light(p.x, 2, p.z, WARM, 4.5, 8);
  if (m === 'crystal_a') k.light(p.x, 1.6, p.z, JADE, 4, 9);
  if (m === 'toro') k.light(p.x, 1.7, p.z, WARM, 3.5, 7);
  if (m === 'lamp_hy') k.light(p.x, (o.y ?? 4) - 1, p.z, ROSE, 4, 9);
}
function censer(k: Kit, r: Room, x: number, z: number): number { const p = at(r, x, z); return k.obj('censer', p.x, p.z, 0, r.id); }

/** Cửa Hang: lư hương giữa lối, ba lính đứng quanh trong tầm khói. */
function lesson(k: Kit, r: Room): void {
  censer(k, r, 0, -1.5);
  k.smoke!.row = [[-2.1, -2], [0, -3.8], [2.1, -2]].map(([x, z]) => at(r, x, z));
  deco(k, r, 'stalac_b', -7.6, -5.4, 20); deco(k, r, 'stalac_a', 7.6, -5.6);
  // cổng đền sau lưng người vừa vào; cạnh đó mà quay về camera thì cổng bị hạ, nên dời sang cạnh bên ở phía xa, pha lê nhường chỗ
  const near = k.sz > 0, t = near ? k.sx : 1;
  deco(k, r, 'crystal_a', -8 * t, 4.6, 40); deco(k, r, 'crystal_b', 8.3 * t, 2.5, -70); deco(k, r, 'crystal_a', 8 * t, -1.8, -60);
  if (near) deco(k, r, 'torii', -9.2 * k.sx, 0, 90); else deco(k, r, 'torii', 0, 7.3);
  for (const s of [-1, 1]) { deco(k, r, 'candle', s * 3.4, -7.15); deco(k, r, 'toro', s * 4.4, 6.9); deco(k, r, 'kitsunebi', s * 6.2, -6.6, 0, { y: 2.1 }); }
  deco(k, r, 'higanbana', -6.6, 6.6); deco(k, r, 'higanbana', 6.9, 6.3, 70); deco(k, r, 'higanbana', -9, -3.2, 20);
}
/** Tiệc Cưới Cáo: ba lư hương thành tam giác, bàn tiệc nằm giữa, hai cột đá che tên. */
function feast(k: Kit, r: Room): void {
  const s = k.rand() < 0.5 ? 1 : -1;
  for (const [x, z] of [[0, -4.4], [-7, 2.6], [7, 2.6]]) censer(k, r, x, z * s);
  table(k, r, -7.2, -4.2 * s); table(k, r, 7.2, -4.2 * s); table(k, r, 0, 2.8 * s);
  deco(k, r, 'stalac_a', -11.4, -0.6 * s, 30); deco(k, r, 'stalac_b', 11.4, -0.6 * s, -20);
  for (const x of [-1, 1]) { deco(k, r, 'candle', x * 4.5, -9.15); deco(k, r, 'candle', x * 4.5, 9.15); deco(k, r, 'candle', x * 13.15, 7.2); deco(k, r, 'candle', x * 13.15, -7.2); deco(k, r, 'higanbana', x * 13, 9); deco(k, r, 'kitsunebi', x * 12.6, 0.5 * s + 4 * x, 0, { y: 2.3 }); }
  paper(k, r, [-9.2, -6.5, 6.5, 9.2], [-3.6, 3.6]);
}
/** Chui Lỗ: vách đá chia phòng làm hai. Lư hương và lỗ ở nửa ngoài, phiến đá ở nửa trong, song sắt ở giữa vách. */
function burrow(k: Kit, r: Room): void {
  const s = k.rand() < 0.5 ? 1 : -1, wall = [-8, -4, 0, 4, 8], gap = -4 * s, door = 4 * s;
  for (const x of wall) {
    const p = at(r, x, 0);
    // chỗ lỗ chui không có tường: gò đá to đúng một ô lấp kín khoảng trống
    if (x === door || x === gap) continue;
    k.prop('dun/wall', p.x, p.z, 0, { wall: true });
    k.solids.push({ ...p, hx: 2, hz: 0.5, r: 0 });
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
  for (const x of [-1, 1]) deco(k, r, 'candle', x * 9.15, 1.6);
  paper(k, r, [-4.4, 4.4], [-5, 5]);
  deco(k, r, 'higanbana', -9 * s, -5.6); deco(k, r, 'higanbana', 9.1 * s, 7.8, 50); deco(k, r, 'kitsunebi', -8.6 * s, 4.4, 0, { y: 2.2 }); deco(k, r, 'kitsunebi', 8.6 * s, -5, 0, { y: 2.2 });
}
/** Hành Lang Nến: phòng dài, ba lư hương so le, ba cột đá để nấp khỏi tiếng hát, nến dọc hai vách. */
function aisle(k: Kit, r: Room): void {
  const s = k.rand() < 0.5 ? 1 : -1;
  for (const [x, z] of [[-4.2, 6.5], [4.2, 0], [-4.2, -6.5]]) censer(k, r, x * s, z);
  deco(k, r, 'stalac_a', 4.2 * s, 6.8, 0); deco(k, r, 'stalac_b', -4.2 * s, 0, 0); deco(k, r, 'stalac_a', 4.2 * s, -6.8, 90);
  for (const x of [-1, 1]) for (const z of [-11, -3.6, 3.6, 11]) deco(k, r, 'candle', x * 9.15, z);
  paper(k, r, [-6.4, 6.4], [-7.3, 0, 7.3]);
  for (const x of [-1, 1]) { deco(k, r, 'higanbana', x * 9.1, 12.9); deco(k, r, 'kitsunebi', x * 8.7, -9.2 * x, 0, { y: 2.3 }); }
}
/** Bờ Đầm: ra khỏi hang, cổng đền đứng sát mép nước, luôn ở cạnh xa camera. */
function shore(k: Kit, r: Room): void {
  const side = k.sz < 0;
  if (side) deco(k, r, 'torii', -5.2 * k.sx, 0, 90); else deco(k, r, 'torii', 0, -5.2);
  for (const x of [-1, 1]) { if (side) deco(k, r, 'toro', -4.9 * k.sx, x * 4.6); else deco(k, r, 'toro', x * 4.9, -4.6); deco(k, r, 'higanbana', x * 5, 1.5 * x); }
}
function stock(k: Kit, r: Room): void {
  const p = at(r, 6.6, -4.2);
  k.obj('chest', p.x, p.z, 0, r.id);
  table(k, r, -6.6, -3.6); deco(k, r, 'byobu', 6.6, -5.3); deco(k, r, 'byobu', -9.3, 0.6, 90);
  paper(k, r, [-7.8, -5.1], [-3]); deco(k, r, 'kitsunebi', 8.8, 4.6, 0, { y: 2.1 }); deco(k, r, 'crystal_a', 8.2, 2.6, -40); deco(k, r, 'crystal_b', -8.6, 3.6, 20);
  for (const x of [-1, 1]) deco(k, r, 'candle', x * 3.2, -5.15);
}
/** Điện Chín Đuôi: giữa sân trống cho quả cầu, bệ kiệu trước ngai, bốn lư hương ở bốn phía, bốn cụm ngọc ở rìa cho Hồ Tinh đậu. */
function nine(k: Kit, r: Room): void {
  const S = k.smoke!.hall;
  deco(k, r, 'throne', 0, -13.6); deco(k, r, 'plinth', 0, -7.6);
  for (const x of [-1, 1]) {
    censer(k, r, x * 7.6, 7); censer(k, r, x * 7.6, -4);
    deco(k, r, 'candle', x * 4.4, -15.15); deco(k, r, 'candle', x * 3.6, -9.6); deco(k, r, 'candle', x * 13.15, 1.5);
    deco(k, r, 'stalac_a', x * 11.6, -12.8, 0);
    for (const z of [-7, 11.8]) { deco(k, r, 'crystal_a', x * 12.2, z, x * -60); S.perches.push({ ...at(r, x * 12.2, z), y: 1.6 }); }
  }
  // ngai cáo: dây thừng thiêng ở trên, câu đối và hai tượng cáo hai bên, vách giấy quanh điện
  deco(k, r, 'shimenawa', 0, -14.9, 0, { y: 5.2, s: 1.3 });
  for (const x of [-1, 1]) { deco(k, r, 'couplet', x * 5.4, -15.35, 0, { y: 4.1 }); deco(k, r, 'fox_statue', x * 6.8, -13.6, 0); deco(k, r, 'lamp_hy', x * 5.4, -12.6, 0, { y: 4.8 }); deco(k, r, 'kitsunebi', x * 12.6, -10, 0, { y: 2.4 }); deco(k, r, 'higanbana', x * 13, 14.8); }
  deco(k, r, 'higanbana', -8.9, -15, 40); deco(k, r, 'higanbana', 4.6, -15.1, 10);
  paper(k, r, [-9.4], [-3, 5, 7.7]);
  S.ball = at(r, 0, 2.2); k.ball = { rooms: [r.id], row: [], gate: -1, decor: [], white: [], scene: { room: -1, kieu: { x: 0, z: 0, r: 0 }, path: [] } };
  // quả tú cầu: Hồ Tinh ném ra sân ở đoạn đầu
  k.obj('ball', S.ball.x, S.ball.z, 0, r.id, 1);
  S.route = [[0, 14.4], [-4, 9], [-4, 1], [0, -4.8]].map(([x, z]) => at(r, x, z));
}
