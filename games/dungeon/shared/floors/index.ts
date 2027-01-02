// Dựng một tầng của một chương: bộ dựng nằm ở ch1.ts tới ch4.ts, phần chung ở rooms.ts; seed quyết định lật kiểu nào và đồ bày ra sao.
// Chỉ lật theo trục nên lưới câu đố nhìn hộ vẫn nằm dọc z.
import { CHAPTERS, lastFloor } from '../chapters.ts';
import type { ChapterId } from '../chapters.ts';
import { inRect } from '../tide.ts';
import type { FloorData } from '../types.ts';
import { CH1 } from './ch1.ts';
import { CH2 } from './ch2.ts';
import { CH3 } from './ch3.ts';
import { CH4 } from './ch4.ts';
import { dress, gloom } from './decor.ts';
import { furnishWild } from './forest.ts';
import { CANDLE, FIRE, Kit } from './kit.ts';
import type { Room, Slot } from './kit.ts';
import { arena, chest, mid, spots, stairsRoom, trimSpots } from './rooms.ts';
import type { Builder } from './rooms.ts';

function furnish(k: Kit, r: Room, slots: Slot[], size: number): void {
  const c = mid(r);
  // đồ sát tường không lấn vào rãnh nước
  for (const s of slots) if (k.grooves.some((g) => inRect(g, s.x + s.nx * 1.2, s.z + s.nz * 1.2, -0.8))) s.used = true;
  // phòng ngủ tự bày lấy (ch2-sleep.ts): không thùng nổ, không quái hiện ra
  if (r.sleep) return;
  switch (r.kind) {
    case 'fight': if (!r.own) { arena(k, r); r.spots = spots(r); } if (r.gift !== false && !k.objs.some((o) => o.kind === 'chest' && o.room === r.id)) chest(k, r, slots.filter((s) => !s.used)); break;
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
      // chỗ đầu tiên là chỗ trùm đứng
      r.spots ??= [{ x: c.x, z: c.z - 4 }, ...spots(r).slice(8)];
      if (r.boss === 'king') kingHall(k, r, slots);
      break;
    }
  }
  if (r.make === 'plates') platesPuzzle(k, r, size);
  if (r.make === 'mirrors') mirrorPuzzle(k, r, size);
  if (r.make === 'seer' || r.make === 'veil') seerPuzzle(k, r, slots);
  if (r.make === 'realms') realmsPuzzle(k, r);
}
/** Riêng phòng của Vua Xương: bốn chậu than và ngai. */
function kingHall(k: Kit, r: Room, slots: Slot[]): void {
  const c = mid(r);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.brazier(c.x + x * 8, c.z + z * 8, r.id, false);
  throne(k, c.x, r.z0);
  for (const s of slots) if (Math.abs(s.x - c.x) < 5 && s.z < r.z0 + 1) s.used = true;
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
  const veil = r.make === 'veil';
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

const PLANS: Record<string, Builder> = { ...CH1, ...CH2, ...CH3, ...CH4 };

export function buildFloor(n: number, seed: number, size: number, ch: ChapterId = 1): FloorData {
  const def = CHAPTERS[ch].floors[Math.min(lastFloor(ch), Math.max(1, n)) - 1];
  // mỗi chương một dãy hạt riêng cho cùng số tầng
  const k = new Kit((seed ^ Math.imul(n + (ch - 1) * 16, 0x9e3779b1)) >>> 0);
  const variant = Math.floor(k.rand() * 4);
  k.sx = variant & 1 ? -1 : 1; k.sz = variant & 2 ? -1 : 1;
  // hạt quyết định câu đố thay thế, không phụ thuộc số người
  const alt = k.rand() < 0.5;
  const plan = PLANS[def.build](k, alt);
  // cầu thang phải khoét sàn trước khi lát
  for (const r of k.rooms) if (r.kind === 'exit') k.hole(r.cx + 1, r.cz + 1);
  const slots = k.shell(plan.shell);
  /** đồ tĩnh của phòng hai cõi, để chép sang bản sao */
  let copy: [number, number, number, number, number, number] | null = null;
  k.rooms.forEach((r, i) => {
    const from = [k.props.length, k.solids.length, k.lights.length] as const;
    if (k.wild) { furnishWild(k, r, slots[i], plan.furnish); return; }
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
  const floor = k.finish(n, seed, size, plan.name, k.sx, k.sz, plan.spawn);
  return { ...floor, ch, look: def.look, ...(plan.extra && { extra: plan.extra }), ...(plan.raft && { raft: { ...plan.raft, dir: k.sz === 1 ? -1 as const : 1 as const } }) };
}
