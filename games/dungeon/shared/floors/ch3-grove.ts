// Chương 3, tầng 1 "Rừng Cọp": luật cây đổ. Phòng đầu dạy đốn cây, hai trận có 9 cây mỗi sân, câu đố Dựng Lối bắc cầu bằng thân cây, cuối tầng là hang cọp.
import { FELL, HEART_CHEST } from '../config.ts';
import type { ObjKind } from '../types.ts';
import { clump, coffer, lantern, put } from './forest.ts';
import type { Yard } from './forest.ts';
import type { Kit, Room, Slot } from './kit.ts';
import { mid, spawnAt, spots } from './rooms.ts';
import type { Plan } from './rooms.ts';

export function grove(k: Kit): Plan {
  k.fell = { rooms: [], soft: [], hide: [], brook: [] };
  const start = k.room('start', 'Cửa Rừng', -3, 0, 4, 3);
  const a = k.room('fight', 'Bãi Đốn', -3, -8, 6, 5);
  const ford = k.room('puzzle', 'Dựng Lối', -3, -17, 4, 6, 0, { puzzle: 'ford' });
  const b = k.room('fight', 'Nương Bỏ Hoang', -6, -26, 7, 5, 2);
  const hut = k.room('secret', 'Lán Thợ Săn', 1, -25, 3, 3);
  const camp = k.room('camp', 'Bếp Tiều Phu', -6, -32, 4, 3);
  const den = k.room('boss', 'Hang Cọp', -6, -42, 7, 7, 2, { boss: 'tiger' });
  k.room('exit', 'Lối Ra', -2, -47, 3, 3);
  for (const r of [start, a, ford, b, den]) { r.own = true; k.fell.rooms.push(r.id); }
  hut.own = camp.own = true;
  a.rough = 5;
  k.trail([[0, 0], [0, -1], [0, -2], [1, -2], [1, -3], [1, -4]], [true, true]);
  k.trail([[-1, -8], [-1, -9], [-1, -10], [0, -10], [0, -11], [0, -12]], [true, true]);
  k.trail([[-2, -17], [-2, -18], [-2, -19], [-3, -19], [-3, -20], [-3, -21], [-3, -22]], [true, true]);
  k.trail([[-3, -26], [-3, -27], [-4, -27], [-4, -28], [-4, -29], [-4, -30]], [true, false]);
  k.trail([[-4, -32], [-4, -33], [-3, -33], [-3, -34], [-3, -35], [-3, -36]], [false, true]);
  k.trail([[-3, -42], [-3, -43], [-2, -43], [-1, -43], [-1, -44], [-1, -45]], [true, false]);
  k.thicket([0, -24], [1, -24], b.id);
  a.waves = [{ minion: 4 }, { minion: 2, shooter: 2 }, { minion: 3, boar: 1 }, { guard: 1, shooter: 2, minion: 1 }];
  b.waves = [{ minion: 4, shooter: 1 }, { guard: 1, boar: 1, minion: 1 }, { minion: 3, caster: 1 }, { brute: 1, shooter: 2 }];
  const c = mid(start);
  // đứng ở chỗ vào mà đánh cây thì cây đổ sang trái, đúng chỗ con lính
  k.fell.dummy = { x: c.x - 4.6, z: c.z + 0.6 };
  return {
    name: 'Rừng Cọp', spawn: spawnAt(start).map((p) => ({ x: p.x + 4, z: p.z })), themes: [], extra: ['tranh', 'minion'], shell: 'forest',
    furnish: (kit, r, slots, y) => { if (r === start) lesson(kit, r, y); else if (r === ford) brook(kit, r); else if (r === den) lair(kit, r, y); else if (r === hut) set(kit, r, y, 'hut', 2.1, 1.6); else if (r === camp) hearth(kit, r, y); else felling(kit, r, slots, y); },
  };
}

/** trồng một cây đốn được, cách cửa và cây khác đủ xa để thân còn chỗ nằm; trước miệng hang chừa lối cho cọp tới cào */
function tree(k: Kit, r: Room, y: Yard, x: number, z: number, near = 3.4): boolean {
  return put(y, x, z, 0.5, (px, pz) => {
    if (k.objs.some((o) => o.room === r.id && (o.kind === 'tree' ? Math.hypot(o.x - px, o.z - pz) < near : o.kind === 'chest' && Math.hypot(o.x - px, o.z - pz) < (o.v === HEART_CHEST ? 5 : 2.6))) || r.doors.some((d) => Math.hypot(k.objs[d].x - px, k.objs[d].z - pz) < 4)) return false;
    const turn = Math.floor(k.rand() * 24) * 15;
    if (!y.add({ x: px, z: pz, hx: 0.45, hz: 0.45, r: turn })) return false;
    k.obj('tree', px, pz, turn, r.id);
    return true;
  });
}
/** Cửa Rừng: một cây, một con lính đứng đúng tầm thân đổ. */
function lesson(k: Kit, r: Room, y: Yard): void {
  const c = mid(r);
  y.add({ x: c.x, z: c.z + 0.6, hx: 0.45, hz: 0.45, r: 0 });
  k.obj('tree', c.x, c.z + 0.6, 0, r.id);
  lantern(k, y, c.x + 5.5, c.z + 3.6);
}
/** Sân đốn: chín cây rải ba hàng, hai tảng đá, ít thùng, một rương ở mép. */
function felling(k: Kit, r: Room, slots: Slot[], y: Yard): void {
  const c = mid(r), hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2, s = k.rand() < 0.5 ? 1 : -1;
  coffer(k, r, slots, y);
  const grid = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => ({ i, j, o: k.rand() }))).sort((p, q) => p.o - q.o);
  let n = 0;
  for (const { i, j } of grid) if (tree(k, r, y, c.x + (i * 0.6 + k.range(-0.1, 0.1)) * hx, c.z + (j * 0.58 + k.range(-0.1, 0.1)) * hz)) n++;
  for (let t = 0; n < FELL.trees && t < 40; t++) if (tree(k, r, y, k.range(r.x0 + 3, r.x1 - 3), k.range(r.z0 + 3, r.z1 - 3), 3)) n++;
  for (const d of [-1, 1]) { const e = 0.9, turn = k.pick([0, 20, 45, 70]); put(y, c.x + d * s * hx * 0.32, c.z + d * hz * 0.3, e * 1.42, (x, z) => clump(k, y, 'boulder', x, z, e, e, turn)); }
  const thing = (kind: ObjKind, x: number, z: number) => put(y, c.x + x, c.z + z, 0.5, (px, pz) => {
    const e = kind === 'crate' ? 0.45 : 0.5, turn = k.pick([0, 30, 60, 90]);
    if (!y.add({ x: px, z: pz, hx: e, hz: e, r: turn })) return false;
    k.obj(kind, px, pz, turn, r.id);
    return true;
  });
  thing('barrel', s * (hx - 3), -hz * 0.15); thing('barrel', -s * (hx - 3.5), hz * 0.5); thing('oil', -s * (hx - 3), hz * 0.1); thing('crate', s * hx * 0.5, hz * 0.45);
  for (const d of [-1, 1]) lantern(k, y, c.x + d * s * hx * 0.5, c.z + d * (hz - 2.4));
  r.spots = spots(r);
}
/** Dựng lán hay hang dựa vào mép phòng, mặt trước quay vào giữa. Chọn một trong hai cạnh xa camera (sau khi lật là x nhỏ, z nhỏ), vì vật ở cạnh gần camera bị hạ thành gốc; cạnh nào xa cửa hơn thì lấy. */
function set(k: Kit, r: Room, y: Yard, kind: 'hut' | 'den', hx: number, hz: number): void {
  const c = mid(r), far = (p: { x: number; z: number }) => Math.min(...k.objs.filter((o) => r.doors.includes(o.id) || (o.room !== r.id && o.kind !== 'door') || k.fell!.hide.includes(o.id)).map((o) => Math.hypot(o.x - p.x, o.z - p.z)), 99);
  const back = (p: { x: number; z: number }) => ((p.x - c.x) * k.sx < -1 || (p.z - c.z) * k.sz < -1 ? 1 : 0);
  const at = [{ x: c.x, z: r.z0 + hz + 0.3, r: 0 }, { x: r.x0 + hz + 0.3, z: c.z, r: 90 }, { x: r.x1 - hz - 0.3, z: c.z, r: -90 }, { x: c.x, z: r.z1 - hz - 0.3, r: 180 }].sort((a, b) => back(b) - back(a) || far(b) - far(a));
  for (const p of at) {
    const box = { x: p.x, z: p.z, hx, hz, r: p.r };
    if (!y.add(box)) continue;
    k.solids.push(box); k.wild!.sets.push({ kind, ...p });
    return;
  }
}
/** Bếp Tiều Phu: thớt củi một bên, đống củi một bên bếp; lửa trại chung đặt ở giữa (furnishWild). */
function hearth(k: Kit, r: Room, y: Yard): void {
  const c = mid(r);
  for (const x of [-1.75, 1.85]) { const box = { x: c.x + x, z: c.z - 0.6, hx: 0.7, hz: 0.75, r: 0, low: true }; if (y.add(box)) k.solids.push(box); }
}
/** Hang Cọp: cửa hang ở mép, sân trùm trống giữa, sáu cây quanh vành. Rương tim trong miệng hang và hai món để chọn số phận có sẵn, lúc cần mới hiện. */
function lair(k: Kit, r: Room, y: Yard): void {
  const c = mid(r);
  set(k, r, y, 'den', 3.4, 2.1);
  const d = k.wild!.sets.find((q) => q.kind === 'den')!, a = (d.r * Math.PI) / 180;
  k.obj('chest', d.x + Math.sin(a) * 2.5, d.z + Math.cos(a) * 2.5, d.r, r.id, 2, HEART_CHEST);
  for (const kind of ['bone', 'blade'] as const) k.obj(kind, c.x, c.z, 0, r.id, 2);
  // cây vướng miệng hang thì trồng bù vào giữa hai cây khác
  for (let i = 0, n = 0; i < 12 && n < 6; i++) { const t = ((i % 6) + (i < 6 ? 0.5 : 1)) * (Math.PI / 3); if (tree(k, r, y, c.x + Math.sin(t) * 8.4, c.z + Math.cos(t) * 8.4)) n++; }
}

/** dải nước của khe: nấc 15 độ của cầu, tính theo hệ toạ độ trước khi lật tầng */
const NORTH = 12, NORTH_EAST = 9, SLICE = 0.25;
/**
 * Dựng Lối. u = mét tính từ bờ vào, x = mét từ giữa phòng. Bờ vào 0..5,5 · khe 5,5..8,5 · cồn 8,5..13,5 · khe 13,5..20 có mỏm đất ở bên phải từ 16,3 · bờ ra.
 * Cây 1 đổ thẳng thành cầu lên cồn. Cây 2 phải đổ chéo mới tới mỏm đất, mà chỗ đứng để đốn hướng đó là bụi gai; cây 3 đổ sang phải thì đè nát bụi gai.
 */
function brook(k: Kit, r: Room): void {
  const cx = mid(r).x, at = (x: number, u: number) => ({ x: cx + x, z: r.z1 - u }), fell = k.fell!;
  const put1 = (kind: ObjKind, x: number, u: number, turn = 0) => { const p = at(x, u); return k.obj(kind, p.x, p.z, turn, r.id); };
  const wall = (x0: number, u0: number, x1: number, u1: number, obj?: number) => {
    if (x1 - x0 < 0.01) return;
    const p = at((x0 + x1) / 2, (u0 + u1) / 2);
    k.solids.push({ x: p.x, z: p.z, hx: (x1 - x0) / 2, hz: (u1 - u0) / 2, r: 0, low: true, ...(obj !== undefined && { obj }) });
  };
  const trees = [put1('tree', 3.2, 4.3), put1('tree', 0.5, 11.8), put1('tree', -4.6, 10)];
  const notches = [put1('notch', 3.2, 9.1), put1('notch', 5.35, 16.65, 45)];
  fell.soft.push(...trees);
  const thorn = put1('thorn', -1.45, 10.05);
  wall(-3.5, 8.5, 0.6, 11.6, thorn);
  const E = 7.5;
  // hai bên cồn
  wall(-E, 8.5, -6.5, 13.5); wall(4.8, 8.5, E, 13.5);
  // khe thứ nhất, chừa dải dưới cầu 1
  wall(-E, 5.5, 2.1, 8.5); wall(2.1, 5.5, 4.3, 8.5, notches[0]); wall(4.3, 5.5, E, 8.5);
  // khe thứ hai: dải dưới cầu 2 chạy chéo nên cắt thành lát mỏng
  for (let u = 13.5; u < 19.99; u += SLICE) {
    const on = u >= 16.3 - 1e-6, mid = 0.5 + (u + SLICE / 2 - 11.8), w = 1.75;
    if (on) { wall(-E, u, 3.6, u + SLICE); wall(7, u, E, u + SLICE); continue; }
    wall(-E, u, mid - w, u + SLICE); wall(mid - w, u, Math.min(E, mid + w), u + SLICE, notches[1]); wall(Math.min(E, mid + w), u, E, u + SLICE);
  }
  const rect = (x0: number, u0: number, x1: number, u1: number) => { const p = at(x0, u1), q = at(x1, u0); fell.brook.push({ x0: p.x, z0: p.z, x1: q.x, z1: q.z }); };
  rect(-E, 5.5, E, 8.5); rect(-E, 8.5, -6.5, 13.5); rect(4.8, 8.5, E, 13.5); rect(-E, 13.5, E, 16.3); rect(-E, 16.3, 3.6, 20); rect(7, 16.3, E, 20);
  r.puzzle = { kind: 'ford', trees, links: [{ tree: trees[0], notch: notches[0], v: NORTH }, { tree: trees[1], notch: notches[1], v: NORTH_EAST }], thorn };
}
