// Chương 2, Đường Rước Đèn: cổng, hành lang tượng, bóng in cửa, sân rước, nhà nghỉ, Bến Hồn (trùm). Cả tầng chung một cây đèn (server/lantern.ts).
import { corridorLights, mid, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit, Room } from './kit.ts';

const VIOLET = 0x8a78ff, PAPER = 0xffa04a;

export function lantern(k: Kit): Plan {
  const start = k.room('start', 'Cổng', -2, 0, 3, 3);
  const hall = k.room('fight', 'Hành lang tượng', -2, -8, 4, 6);
  const court = k.room('puzzle', 'Bóng in cửa', -4, -15, 6, 5);
  const yard = k.room('fight', 'Sân rước', -4, -23, 7, 6);
  const camp = k.room('camp', 'Nhà nghỉ', -2, -28, 4, 3);
  const shore = k.room('boss', 'Bến Hồn', -4, -37, 7, 7, 0, { boss: 'keeper' });
  k.room('exit', 'Cầu thang xuống', -2, -42, 3, 3);
  for (const z of [-2, -10, -17, -25, -30, -39]) k.corridor(-1, z, 1, 2);
  const gate = k.open([-1, 0], [-1, -1], true);
  k.open([-1, -2], [-1, -3], true);
  k.open([-1, -8], [-1, -9], true); k.open([-1, -10], [-1, -11], true);
  k.open([-1, -15], [-1, -16], true); k.open([-1, -17], [-1, -18], true);
  k.open([-1, -23], [-1, -24], true); k.open([-1, -25], [-1, -26]);
  k.open([-1, -28], [-1, -29]); k.open([-1, -30], [-1, -31], true);
  k.open([-1, -37], [-1, -38], true); k.open([-1, -39], [-1, -40]);
  corridorLights(k, [[-1, -1], [-1, -9], [-1, -16], [-1, -24], [-1, -29], [-1, -38]]);
  // cửa cổng khoá tới khi bóng đứng bị đèn soi và đánh tan
  k.objs[gate].st = 1;

  // ── Cổng: đèn trên bàn thờ ──
  // bàn thờ lệch một góc: bóng đứng ở góc đối diện, ngoài tầm sáng của đèn
  const s = mid(start);
  k.obj('hook', s.x - 3.5, s.z + 2.5, 0, start.id, 0, 1);
  k.obj('lantern', s.x - 3.5, s.z + 2.5, 0, start.id, 0, 1);
  k.light(s.x - 4, 2.6, s.z - 3, VIOLET, 3, 10); k.light(s.x + 4, 2.6, s.z + 2, VIOLET, 3, 10);

  // ── Hành lang tượng: hai cột treo, hai hàng tượng ──
  // đợt đầu dễ; xương nỏ đứng bắn từ trong tối nên phải mang đèn tới
  hall.waves = [{ minion: 3 }, { minion: 3, shooter: 1, moth: 1 }, { guard: 2, shooter: 2, moth: 1 }, { brute: 1, minion: 2, shooter: 2 }, { guard: 2, caster: 1, moth: 2 }];
  // đợt sau vào hơi sớm: chưa dọn sạch quầng sáng đã phải tính chỗ đặt đèn. Cao hơn nữa thì đông quá chương 1
  hall.early = yard.early = [0.4, 0.75];
  const h = mid(hall);
  for (const [x, z] of [[0, 3.5], [0, -3.5]]) k.obj('hook', h.x + x, h.z + z, 0, hall.id);
  for (const x of [-6, 6]) for (const z of [-7, 0, 7]) k.obj('statue', h.x + x, h.z + z, x < 0 ? 90 : -90, hall.id);

  shadowRoom(k, court);

  // ── Sân rước: bốn cột treo (arena lo cột đá và đồ) ──
  yard.waves = [{ minion: 4, moth: 1 }, { blower: 1, guard: 1, shooter: 2 }, { longarm: 1, moth: 2, blower: 1 }, { brute: 1, minion: 2, shooter: 2 }, { guard: 2, caster: 1, moth: 1 }, { brute: 1, shooter: 2 }];
  const y = mid(yard);
  for (const [x, z] of [[0, -8.5], [-9, 1], [9, -3], [0, 8]]) k.obj('hook', y.x + x, y.z + z, 0, yard.id);
  k.light(mid(camp).x, 3, mid(camp).z + 3, PAPER, 4, 10);
  // ── Bến Hồn: bốn cột gần bốn góc, giữa để trống cho Kẻ Dắt Hồn ──
  const b = mid(shore);
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) k.obj('hook', b.x + x, b.z + z, 0, shore.id);
  for (const x of [-12, 12]) k.light(b.x + x, 3, b.z, VIOLET, 3, 11);
  return { name: 'Đường rước đèn', spawn: spawnAt(start), themes: ['tomb', 'fight', null, 'fight', 'camp', 'shrine', 'shrine'], extra: ['shade'] };
}

/** Đèn đặt đúng chỗ (L) thì bóng tượng trái chỉ vào ổ 1, tượng phải vào ổ 2; ổ 3 cần một người đứng hoặc một cái thùng. */
function shadowRoom(k: Kit, r: Room): void {
  const c = mid(r), lx = c.x + k.pick([-1.5, 0, 1.5]), lz = c.z;
  const put = (kind: 'statue' | 'lock', x: number, z: number) => k.obj(kind, lx + x, lz + z, 0, r.id);
  const statues: [number, number] = [put('statue', -4, -3.5), put('statue', 4, -3.5)];
  const locks: [number, number, number] = [put('lock', -8, -7), put('lock', 8, -7), put('lock', 8, 5)];
  k.obj('crate', c.x - 6, c.z + 5, 30, r.id);
  r.puzzle = { kind: 'shadow', statues, locks };
  for (const x of [-10, 10]) k.light(c.x + x, 3, c.z, VIOLET, 3, 11);
  k.light(c.x, 3.5, c.z - 8, VIOLET, 4, 12);
}
