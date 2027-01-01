// Chương 3, tầng 3, Làng Trong Luỹ Tre: cổng làng (dạy gõ tre), Dắt Hồn Về, Sân Đình, miếu nghỉ, sân của Mộc Tinh. Luật tre ở server/bamboo.ts.
import { BAMBOO, TREANT } from '../config.ts';
import type { V2 } from '../types.ts';
import { corridorLights, mid, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit, Room } from './kit.ts';

export const NGA = 0, LAM = 1;
const PALE = 0xbfd0e0, WARM = 0xffc27a;

export function village(k: Kit): Plan {
  const start = k.room('start', 'Cổng Làng', -3, 0, 4, 3);
  const guide = k.room('puzzle', 'Dắt Hồn Về', -4, -7, 7, 5);
  const yard = k.room('fight', 'Sân Đình', -4, -15, 7, 6);
  const camp = k.room('camp', 'Miếu Bỏ', -3, -20, 4, 3);
  const root = k.room('boss', 'Gốc Chiên Đàn', -4, -29, 7, 7, 0, { boss: 'treant' });
  // lối về mở ở bên hông: sau lưng trùm là bìa rừng, không đi qua được
  k.room('exit', 'Đường Về', 5, -28, 3, 3);
  // cửa ra của câu đố lệch trái: giữa tường là một vách tre
  for (const [x, z] of [[-1, -2], [-2, -9], [-1, -17], [-1, -22]]) k.corridor(x, z, 1, 2);
  k.corridor(3, -27, 2, 1);
  k.open([-1, 0], [-1, -1]); k.open([-1, -2], [-1, -3], true);
  k.open([-2, -7], [-2, -8], true); k.open([-2, -9], [-2, -10], true);
  k.open([-1, -15], [-1, -16], true); k.open([-1, -17], [-1, -18]);
  k.open([-1, -20], [-1, -21]); k.open([-1, -22], [-1, -23], true);
  k.open([2, -27], [3, -27], true); k.open([4, -27], [5, -27]);
  corridorLights(k, [[-1, -1], [-2, -8], [-1, -16], [-1, -21], [3, -27]]);

  k.bamboo = {
    rooms: [
      { room: start.id, first: NGA, cd: BAMBOO.cd }, { room: guide.id, first: NGA, cd: BAMBOO.guide.cd },
      { room: yard.id, first: LAM, cd: BAMBOO.cd }, { room: root.id, first: NGA, cd: BAMBOO.cd, asleep: true },
    ],
    walls: [],
  };
  /** đặt theo tâm phòng */
  const at = (r: Room, x: number, z: number): V2 => { const c = mid(r); return { x: c.x + x, z: c.z + z }; };
  const posts = (r: Room, st: number, list: [number, number][]) => { for (const [x, z] of list) { const p = at(r, x, z); k.obj('stalk', p.x, p.z, 0, r.id, st, 1 - k.bamboo!.rooms.find((q) => q.room === r.id)!.first); } };
  const row = (r: Room, kind: 0 | 1, x: number, z: number, len: number) => { const p = at(r, x, z), b = k.bamboo!.rooms.find((q) => q.room === r.id)!; k.bambooWall(r.id, kind, p.x, p.z, 0, len, !b.asleep && b.first === kind); };

  // ── Cổng Làng: lam đang rút, một lính đứng ngay trên luống; gõ là thấy kẹp ──
  row(start, NGA, -4.25, -2.2, 6.5); row(start, LAM, 4.25, -2.2, 6.5);
  posts(start, 1, [[4.6, 1.4], [-4.6, 1.4]]);
  k.bamboo.dummy = { ...at(start, 3.4, -2.2), room: start.id };
  for (const x of [-5, 5]) { const p = at(start, x, 3.8); k.light(p.x, 2.6, p.z, WARM, 5, 11); }

  // ── Dắt Hồn Về: sân do máy tìm, 6x4 điểm cách nhau 4 m (BC5 mục 4) ──
  const n = (x: number, z: number) => z * 6 + x, g0 = at(guide, -10, -6);
  const grid = { x0: g0.x, z0: g0.z, sx: 1 as const, sz: 1 as const, nx: 6, nz: 4, size: 4, home: n(5, 0), starts: [[n(0, 3), 3], [n(0, 0), 0]] as [number, number][],
    walls: [[n(2, 0), n(3, 0), NGA], [n(4, 0), n(5, 0), LAM], [n(3, 0), n(3, 1), LAM], [n(4, 1), n(5, 1), NGA], [n(3, 2), n(3, 3), NGA]] as [number, number, 0 | 1][] };
  for (const [a, b, kind] of grid.walls) {
    const side = a % 6 !== b % 6, x = g0.x + ((a % 6) + (side ? 0.5 : 0)) * 4, z = g0.z + (Math.floor(a / 6) + (side ? 0 : 0.5)) * 4;
    // vách dọc ở hàng trên cùng kéo sát tường, không để khe nửa vời
    const top = side && a < 6 ? 1.5 : 0;
    k.bambooWall(guide.id, kind, x, z - top / 2, side ? 90 : 0, 4 + top, kind === NGA, BAMBOO.guide.w);
  }
  const home = at(guide, 10, -8.1), souls = grid.starts.map(([s]) => k.obj('soul', g0.x + (s % 6) * 4, g0.z + Math.floor(s / 6) * 4, 0, guide.id));
  const shrine = k.obj('shrine', home.x, home.z, 0, guide.id);
  guide.puzzle = { kind: 'guide', souls, shrine, ...grid };
  posts(guide, 1, [[-12.3, -8.3], [-12.3, 8.3], [12.3, 8.3], [12.3, 0]]);
  k.light(home.x, 2.2, home.z + 1.6, WARM, 7, 12);
  for (const [x, z] of [[-8, 0], [0, 0], [6, 6]]) { const p = at(guide, x, z); k.light(p.x, 3.5, p.z, PALE, 3, 12); }

  // ── Sân Đình: hai vách lệch đầu, mỗi vách chừa khe 8 m ──
  yard.own = true;
  row(yard, LAM, -4, -2.9, 19); row(yard, NGA, 4, 2.9, 19);
  posts(yard, 1, [[-8, -6.7], [8, -6.7], [0, 0], [-8, 6.7], [8, 6.7]]);
  for (const [x, z] of [[-10.6, -8.6], [10.6, 8.6]]) { const p = at(yard, x, z); k.pillar(p.x, p.z, z < 0); }
  { const p = at(yard, 12.6, -10.8); k.obj('chest', p.x, p.z, 0, yard.id); }
  for (const [x, z] of [[-11, 0], [11, 0], [0, -9], [0, 9]]) { const p = at(yard, x, z); k.light(p.x, 3, p.z, x ? PALE : WARM, 5, 13); }
  // hai dải đầu sân; server thả phần lớn quái ở dải xa nhóm
  yard.spots = [-1, 1].flatMap((s) => [-5, -1.5, 1.5, 5].map((x) => at(yard, x + s, s * 8.4)));
  // TẠM: con khiên ở đợt bốn giữ chỗ cho Lợn Lòi, chờ bộ não của nó ở tầng 1
  yard.waves = [{ minion: 5 }, { guard: 2, shooter: 1 }, { brute: 1, minion: 2 }, { drummer: 1, guard: 1, caster: 1 }, { guard: 1, minion: 3, shooter: 1 }];

  // ── Miếu Bỏ: mâm cúng ba mươi tháng Chạp còn ấm ──
  { const p = at(camp, 0, -4.75); k.obj('shrine', p.x, p.z, 0, camp.id, 0, 1); k.light(p.x, 2, p.z + 1.6, WARM, 6, 10); }

  // ── Gốc Chiên Đàn: bìa rừng chắn sau lưng trùm, tre nằm yên tới đoạn 2 (PR Mộc Tinh gọi `arm`) ──
  const c = mid(root), edge = -7.7;
  for (const s of [-1, 1]) k.solids.push({ x: c.x + s * 8, z: c.z + (edge - 13.5) / 2, hx: 5.5, hz: (13.5 + edge) / 2, r: 0 });
  k.solids.push({ x: c.x, z: c.z - 11.5, hx: 2.5, hz: 2, r: 0 });
  row(root, NGA, -7.5, 4.8, 12); row(root, LAM, 7.5, 4.8, 12);
  posts(root, 0, [[-10, 1], [10, 1], [-10, 8.7], [10, 8.7]]);
  k.bamboo.treant = {
    drum: k.obj('drum', c.x, c.z + 1, 0, root.id),
    trees: [[-7, -4.8], [7, -4.8], [-5, -1], [5, -1]].map(([x, z]) => at(root, x, z)), edge: [at(root, -13.5, edge), at(root, 13.5, edge)],
  };
  root.spots = [at(root, 0, -TREANT.back), ...[[-8, 8], [8, 8], [-11, -3], [11, -3], [0, 10]].map(([x, z]) => at(root, x, z))];
  for (const [x, z] of [[-11, -5], [11, -5], [0, 11]]) { const p = at(root, x, z); k.light(p.x, 3, p.z, PALE, 5, 14); }

  return { name: 'Làng Trong Luỹ Tre', spawn: spawnAt(start), themes: [], shell: 'forest' };
}
