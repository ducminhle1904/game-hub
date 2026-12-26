// Ba tầng hầm, mỗi tầng một chuỗi phòng đi về -z trong toạ độ cục bộ; seed quyết định lật kiểu nào và đồ bày ra sao.
// Chỉ lật theo trục nên lưới câu đố nhìn hộ vẫn nằm dọc z.
import { CELL } from '../config.ts';
import type { FloorData, V2 } from '../types.ts';
import { World } from '../world.ts';
import { dress, gloom } from './decor.ts';
import { CANDLE, FIRE, Kit } from './kit.ts';
import type { Room, Slot } from './kit.ts';

type Theme = Parameters<typeof dress>[3];
interface Plan { name: string; spawn: V2[]; themes: (Theme | null)[] }

const mid = (r: Room): V2 => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
const spawnAt = (r: Room): V2[] => { const c = mid(r); return [[-1.2, 0.8], [1.2, 0.8], [-1.2, 2.6], [1.2, 2.6]].map(([x, z]) => ({ x: c.x + x, z: c.z + z })); };
/** Chỗ quái hiện ra: hai vành trong phòng, sau khi bày đồ xong chỉ giữ chỗ còn trống. */
const spots = (r: Room): V2[] => {
  const c = mid(r), hx = (r.x1 - r.x0) / 2 - 3.5, hz = (r.z1 - r.z0) / 2 - 3.5;
  return [1, 0.6].flatMap((s) => [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([x, z]) => ({ x: c.x + x * hx * s, z: c.z + z * hz * s })));
};
function trimSpots(k: Kit): void {
  const w = new World({ solids: k.solids, objs: [], bounds: { x0: -1e4, z0: -1e4, x1: 1e4, z1: 1e4 } } as unknown as FloorData);
  for (const r of k.rooms) if (r.spots) r.spots = r.spots.filter((p) => w.free(p.x, p.z, 0.9)).slice(0, 8);
}

/** Phòng giao tranh: cột làm chỗ nấp, thùng nổ theo cụm, bình dầu, thùng gỗ, một rương góc. */
function arena(k: Kit, r: Room): void {
  const c = mid(r), hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2;
  const px = hx * 0.42, pz = hz * 0.38;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.pillar(c.x + x * px, c.z + z * pz, z < 0);
  const put = (kind: 'barrel' | 'oil' | 'crate', x: number, z: number) => k.obj(kind, c.x + x, c.z + z, k.pick([0, 30, 60, 90]), r.id);
  const s = k.rand() < 0.5 ? 1 : -1;
  // đèn lồng cạnh cột: giữa phòng rộng vẫn có quầng ấm
  for (const d of [-1, 1]) { const x = c.x + d * s * px * 0.5, z = c.z + d * (hz - 2.6); k.prop('hall/lantern_standing', x, z, 0, { s: 1.4 }); k.light(x, 1.6, z, 0xffa04a, 5, 10); }
  put('barrel', s * (hx - 3), -hz * 0.15); put('barrel', s * (hx - 3), -hz * 0.15 + 1.3); put('barrel', -s * px, pz + 2);
  put('oil', -s * (hx - 3), hz * 0.2); put('oil', s * px, -pz - 2);
  put('crate', -px - 1.8, -pz); put('crate', px + 1.8, pz); put('crate', -s * (hx - 3), hz * 0.2 - 1.4);
}
/** Rương dựa tường, chỗ khuất lối đi. */
function chest(k: Kit, r: Room, slots: Slot[]): void {
  // tránh ngay sau cửa
  const s = k.pick(slots.filter((a) => k.objs.every((o) => (o.kind !== 'door' && o.kind !== 'crack') || Math.hypot(o.x - a.x, o.z - a.z) > 5.5)));
  s.used = true;
  k.obj('chest', s.x + s.nx * 1.1, s.z + s.nz * 1.1, (Math.atan2(s.nx, s.nz) * 180) / Math.PI, r.id);
}
function stairsRoom(k: Kit, r: Room): void {
  const cx = r.cx + 1, cz = r.cz + 1;
  k.hole(cx, cz);
  k.obj('stairs', (cx + 0.5) * CELL, (cz + 0.5) * CELL, 0, r.id);
}
function corridorLights(k: Kit, list: [number, number][]): void {
  for (const [cx, cz] of list) k.light((cx + 0.5) * CELL, 3, (cz + 0.5) * CELL, CANDLE, 3, 8);
}

/** Phòng giam 4x3 ô thông cửa sang mê lộ 3x3 ô ở phía +x, tách hẳn đường chính. */
function cellPocket(k: Kit, cx: number, cz: number): void {
  const cell = k.room('cell', 'Phòng giam lạ', cx, cz, 4, 3), maze = k.room('maze', 'Ngã ba tiếng vọng', cx + 4, cz, 3, 3);
  cell.realm = maze.realm = cell.id;
  const door = k.open([cx + 3, cz + 1], [cx + 4, cz + 1], true), m = mid(maze);
  // ba cổng ở ba tường không có cửa, mặt quay vào giữa
  const gates = [[m.x, maze.z0 + 0.6, 0], [maze.x1 - 0.6, m.z, -90], [m.x, maze.z1 - 0.6, 180]].map(([x, z, r], i) => k.obj('gate', x, z, r, maze.id, 0, i));
  k.pockets.cell = { realm: cell.id, room: cell.id, maze: maze.id, at: mid(cell), door, mazeAt: m, gates };
}
/** Hầm nến: ba nến tim ở ba góc, người bị kéo xuống hiện ở góc còn lại. */
function cryptPocket(k: Kit, cx: number, cz: number): void {
  const r = k.room('crypt', 'Hầm nến', cx, cz, 4, 4);
  r.realm = r.id;
  const [at, ...corners] = [{ x: r.x0 + 2, z: r.z1 - 2 }, { x: r.x1 - 2, z: r.z0 + 2 }, { x: r.x0 + 2, z: r.z0 + 2 }, { x: r.x1 - 2, z: r.z1 - 2 }];
  const candles = corners.map((p) => {
    k.light(p.x, 1.6, p.z, CANDLE, 3, 7);
    return k.obj('candle', p.x, p.z, 0, r.id, 1);
  });
  k.pockets.crypt = { realm: r.id, room: r.id, at, candles };
}

function floor1(k: Kit, alt: boolean): Plan {
  const start = k.room('start', 'Tiền sảnh', -2, 0, 3, 3);
  const a = k.room('fight', 'Sảnh quan tài', -4, -6, 6, 5);
  k.room('puzzle', alt ? 'Hai cõi' : 'Phòng phiến đá', 0, -12, 5, 4);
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
  k.room('puzzle', alt ? 'Vực tối' : 'Hành lang chông', -2, -14, 3, 5);
  const b = k.room('fight', 'Đàn tế', -4, -22, 7, 6);
  k.room('puzzle', 'Phòng gương', -2, -29, 6, 5);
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
  k.room('boss', 'Ngai xương', -3, -16, 7, 7, 2);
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

function furnish(k: Kit, r: Room, slots: Slot[], size: number): void {
  const c = mid(r);
  switch (r.kind) {
    case 'fight': arena(k, r); r.spots = spots(r); chest(k, r, slots); break;
    case 'secret': {
      chest(k, r, slots);
      k.prop('dun/coin_stack_large', c.x - 1.6, c.z + 1.4, 30); k.prop('dun/coin_stack_medium', c.x + 1.5, c.z + 1.7, 0); k.prop('dun/coin_stack_small', c.x + 0.4, c.z - 0.3, 80);
      k.light(c.x, 2.5, c.z, 0xffd36a, 4, 8);
      break;
    }
    case 'exit': stairsRoom(k, r); break;
    case 'cell': {
      for (const x of [-3.5, 3.5]) k.pillar(c.x + x, c.z - 1.5);
      r.spots = spots(r);
      gloom(k, r, slots);
      break;
    }
    case 'crypt': {
      for (const x of [-2.5, 2.5]) k.pillar(c.x + x, c.z);
      r.spots = spots(r);
      for (const s of slots) if (k.objs.some((o) => o.room === r.id && Math.hypot(o.x - s.x, o.z - s.z) < 3.5)) s.used = true;
      gloom(k, r, slots);
      break;
    }
    case 'maze': k.light(c.x, 3, c.z, 0x8a78ff, 3, 11); break;
    case 'camp': {
      k.obj('camp', c.x, c.z - 0.5, 0, r.id); k.light(c.x, 1.4, c.z - 0.5, FIRE, 9, 14);
      k.prop('dun/bed_floor', c.x - 4, c.z - 0.5, 90); k.prop('dun/bed_floor', c.x + 4, c.z - 1, -80);
      k.prop('dun/stool', c.x - 1.8, c.z - 2, 0); k.prop('dun/trunk_medium_B', c.x + 2, c.z - 2.2, 20); k.prop('dun/plate_food_A', c.x + 1.6, c.z + 0.8, 0); k.prop('gear/mug_full', c.x - 1.5, c.z + 0.9, 40);
      break;
    }
    case 'boss': {
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.brazier(c.x + x * 8, c.z + z * 8, r.id, false);
      throne(k, c.x, r.z0);
      r.spots = [{ x: c.x, z: c.z - 4 }, ...spots(r).slice(8)];
      for (const s of slots) if (Math.abs(s.x - c.x) < 5 && s.z < r.z0 + 1) s.used = true;
      break;
    }
  }
  if (r.name === 'Phòng phiến đá') platesPuzzle(k, r, size);
  if (r.name === 'Phòng gương') mirrorPuzzle(k, r, size);
  if (r.name === 'Hành lang chông' || r.name === 'Vực tối') seerPuzzle(k, r, slots);
  if (r.name === 'Hai cõi' && r.kind === 'puzzle') realmsPuzzle(k, r);
}
/** Ngai trên bệ đá ở cuối đấu trường. */
function throne(k: Kit, x: number, wallZ: number): void {
  const z = wallZ + 2.2;
  for (const dx of [-2, 0, 2]) k.prop('dun/floor_foundation_allsides', x + dx, z - 0.4, 0, { y: -1.55, solid: false });
  k.prop('hall/grave_A', x, z - 1.2, 0, { y: 0.4, s: 2.1 });
  k.prop('dun/floor_foundation_allsides', x, z - 0.4, 0, { y: -0.2, s: 0.7 });
  for (const s of [-1, 1]) k.prop('dun/column', x + s * 0.95, z - 0.3, 0, { y: 0.4, s: 1.1 });
  for (const s of [-1, 1]) {
    k.prop('hall/post_skull', x + s * 3.9, z + 0.4, 0, { s: 1.2 }); k.prop('dun/banner_triple_red', x + s * 5, wallZ + 0.17, 0, { y: 0.6, wall: true });
    k.prop('dun/sword_shield_gold', x + s * 1.7, z - 0.6, s * 20, { y: 1.2 }); k.prop('hall/skull_candle', x + s * 2.3, z + 0.9, s * 25);
    k.prop('hall/skull', x + s * 1.1, z + 1.2, s * 40, { s: 0.6 }); k.prop('dun/coin_stack_medium', x + s * 3, z + 1.4, s * 60);
    k.light(x + s * 2.4, 2.4, z + 1.2, CANDLE, 5, 10);
  }
  k.solids.push({ x, z: z - 0.4, hx: 3.1, hz: 1.2, r: 0, low: true });
}
function platesPuzzle(k: Kit, r: Room, size: number): void {
  const c = mid(r), count = Math.max(2, size);
  const plates = [[-6, -3], [6, -3], [-6, 3], [6, 3]].slice(0, count).map(([x, z]) => k.obj('plate', c.x + x, c.z + z, 0, r.id));
  for (const [x, z] of [[-2, 0], [2, 0], [0, 2.6], [0, -2.6]].slice(0, count)) k.obj('crate', c.x + x, c.z + z, 0, r.id);
  for (const id of plates) { const o = k.objs[id]; k.light(o.x, 2.2, o.z, 0x58c8ff, 1.6, 5); }
  r.puzzle = { kind: 'plates', plates };
}
const DIR8 = (x: number, z: number) => (Math.round(Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8;
/** Tia đi theo đường gãy có sẵn; gương đặt ban đầu lệch nghiệm 1..3 nấc (mặt gương đối xứng nên lệch 4 mới trùng). */
function mirrorPuzzle(k: Kit, r: Room, size: number): void {
  const c = mid(r), count = Math.min(4, Math.max(2, size));
  const turns = [[-3, 4], [-3, -4], [5, -4], [5, 4]].slice(0, count);
  const end = [[9, -4], [5, 4], [10, 4]][count - 2];
  const path = [[-10, 4], ...turns, end];
  const unit = (a: number[], b: number[]) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [x / l, z / l]; };
  const put = (kind: 'mirror' | 'beam' | 'crystal' | 'plate', [x, z]: number[], v = 0, st = 0) => k.obj(kind, c.x + x, c.z + z, 0, r.id, st, v);
  const plate = size >= 2;
  const src = put('beam', path[0], DIR8(...(unit(path[0], path[1]) as [number, number])), plate ? 0 : 1);
  const mirrors = turns.map((p, i) => {
    const d = unit(path[i], p), e = unit(p, path[i + 2]);
    return put('mirror', p, (DIR8(d[0] - e[0], d[1] - e[1]) + 1 + Math.floor(k.rand() * 3)) % 8);
  });
  const crystal = put('crystal', end);
  r.puzzle = { kind: 'mirrors', src, mirrors, crystal, plate: plate ? put('plate', [-8, -2]) : null };
}
function seerPuzzle(k: Kit, r: Room, slots: Slot[]): void {
  const c = mid(r);
  // vực tối cùng lưới, chỗ bàn thờ để khăn
  const veil = r.name === 'Vực tối';
  const head = k.obj(veil ? 'cloth' : 'altar', c.x + 3, c.z + 8.4, 180, r.id);
  const lever = k.obj('lever', c.x + 3, c.z - 8.4, 0, r.id);
  const grid = { lever, x0: c.x - 5, z0: c.z - 7, nx: 5, nz: 7, size: 2, dir: -1 as const };
  r.puzzle = veil ? { kind: 'veil', cloth: head, ...grid } : { kind: 'seer', altar: head, ...grid };
  k.light(c.x, 3.5, c.z, 0x8a78ff, 4, 14);
  // ô đá vụn làm lấp hoa văn của lưới
  for (const t of k.floor) if (t.m === 'dun/floor_tile_large_rocks' && Math.abs(t.x - c.x) < 6 && Math.abs(t.z - c.z) < 8) t.m = 'dun/floor_tile_large';
  // lưới sát hai tường bên nên chỉ treo đuốc, không bày đồ
  slots.forEach((s, i) => {
    if (i % 2) return;
    const yaw = (Math.atan2(s.nx, s.nz) * 180) / Math.PI;
    k.prop('dun/torch_mounted', s.x + s.nx * 0.3, s.z + s.nz * 0.3, yaw, { y: 1.7, s: 1.2, wall: true });
    k.light(s.x + s.nx * 0.9, 2.9, s.z + s.nz * 0.9, 0xff8a36, 6, 11);
  });
}

/** Hai bản cùng hình: hai vách ngang chia ba khoang, mỗi vách một song sắt. Lối vào ở phía +z. */
function realmsPuzzle(k: Kit, r: Room): void {
  const c = mid(r), t = k.rooms.find((x) => x.kind === 'twin')!, m = mid(t);
  const dx = m.x - c.x, dz = m.z - c.z, gaps = [[4, 2.6], [-4, -2.6]];
  for (const [gx, gz] of gaps) for (const x of [-8, -4, 0, 4, 8]) if (x !== gx) {
    k.prop('dun/wall', c.x + x, c.z + gz, 0, { wall: true });
    k.solids.push({ x: c.x + x, z: c.z + gz, hx: 2, hz: 0.5, r: 0 });
  }
  /** đặt ở bản chung (side 0) hoặc bản cõi âm (side 1) */
  const put = (kind: 'grate' | 'plate' | 'lever' | 'glass', side: 0 | 1, x: number, z: number, st = 0) => k.obj(kind, c.x + x + side * dx, c.z + z + side * dz, 0, side ? t.id : r.id, st);
  const [a, b] = ([0, 1] as const).map((s) => gaps.map(([x, z]) => put('grate', s, x, z, 1)));
  const steps = [
    { plate: put('plate', 0, -6, 5.2), grate: b[0] }, { plate: put('plate', 1, 6, 0), grate: a[0] },
    { plate: put('plate', 0, -6, 0), grate: b[1] }, { plate: put('plate', 1, 6, -5.2), grate: a[1] },
  ];
  const ends: [number, number] = [put('lever', 0, -7, -6), put('lever', 1, -7, -6)];
  const glass: [number, number] = [put('glass', 0, 7, 5.5, 2), put('glass', 1, 7, 5.5, 2)];
  r.puzzle = { kind: 'realms', twin: t.id, dx, dz, steps, ends, glass };
  for (const s of [0, 1]) k.light(c.x + s * dx, 3.5, c.z + s * dz, 0x8a78ff, 4, 14);
}

export function buildFloor(n: number, seed: number, size: number): FloorData {
  const floor = n <= 1 ? 1 : n >= 3 ? 3 : 2;
  const k = new Kit((seed ^ Math.imul(floor, 0x9e3779b1)) >>> 0);
  const variant = Math.floor(k.rand() * 4);
  // hạt quyết định câu đố thay thế, không phụ thuộc số người
  const alt = k.rand() < 0.5;
  const plan = [floor1, floor2, floor3][floor - 1](k, alt);
  // cầu thang phải khoét sàn trước khi lát
  for (const r of k.rooms) if (r.kind === 'exit') k.hole(r.cx + 1, r.cz + 1);
  const slots = k.shell();
  /** đồ tĩnh của phòng hai cõi, để chép sang bản sao */
  let copy: [number, number, number, number, number, number] | null = null;
  k.rooms.forEach((r, i) => {
    const from = [k.props.length, k.solids.length, k.lights.length] as const;
    furnish(k, r, slots[i], size);
    const theme = plan.themes[i];
    if (!theme) return;
    for (const s of slots[i]) if (k.objs.some((o) => o.room === r.id && Math.hypot(o.x - s.x, o.z - s.z) < 3.2)) s.used = true;
    dress(k, r, slots[i], theme);
    if (r.puzzle?.kind === 'realms') copy = [...from, k.props.length, k.solids.length, k.lights.length];
  });
  const z = k.rooms.find((r) => r.puzzle?.kind === 'realms')?.puzzle;
  if (copy && z?.kind === 'realms') {
    const [p0, s0, l0, p1, s1, l1] = copy as number[];
    const move = <T extends { x: number; z: number }>(o: T): T => ({ ...o, x: o.x + z.dx, z: o.z + z.dz });
    k.props.push(...k.props.slice(p0, p1).map(move));
    k.solids.push(...k.solids.slice(s0, s1).filter((s) => s.obj === undefined).map(move));
    k.lights.push(...k.lights.slice(l0, l1).map(move));
  }
  trimSpots(k);
  return k.finish(floor, seed, size, plan.name, variant & 1 ? -1 : 1, variant & 2 ? -1 : 1, plan.spawn);
}
