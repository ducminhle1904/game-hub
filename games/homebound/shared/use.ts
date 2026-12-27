// Phím E đang trỏ vào việc gì. Server quyết định và client hiện lời nhắc cùng gọi hàm này nên lời nhắc luôn đúng luật.
import { CAMP_R } from './map.ts';
import { CORE, DOWN, HOURS, LAUNCH, PACK, PUT, REACH, SHIELD, SHIP } from './config.ts';
import { CRATES, hasUp, ITEMS, LOADS, NODES, SITES, TOOLS, itemIndex } from './data.ts';
import { ROOMS } from './ship.ts';
import type { ShipMap } from './ship.ts';
import { built, open } from './state.ts';
import { F } from './types.ts';
import type { CampState, MoveState, SnapLoad, SnapPlayer, UseKind, V2, V3 } from './types.ts';
import type { World } from './world.ts';

export interface UseTarget { k: UseKind; id: number; at: V3; /** giây, 0 = bấm, -1 = thiếu điều kiện */ hold: number; label: string }
export interface UseMe { id: number; m: MoveState; pack: readonly number[]; crate: number }
export type UsePlayer = Pick<SnapPlayer, 'id' | 'x' | 'y' | 'z' | 'f' | 'o2'>;

export const packSize = (pack: readonly number[]): number => pack.reduce((a, b) => a + b, 0);
export const itemName = (k: number): string => ITEMS[k].name.toLowerCase();
/** số món còn phải góp vào công trình i, theo ITEMS */
export const needOf = (s: Pick<CampState, 'sites'>, i: number): number[] => ITEMS.map((t, k) => Math.max(0, ((SITES[i].cost as Record<string, number>)[t.id] ?? 0) - s.sites[i].got[k]));
const listOf = (need: readonly number[]) => need.flatMap((n, k) => (n ? [`${n} ${itemName(k)}`] : [])).join(', ');
/** món TOOLS đang có nhiều nhất trong ba lô, -1 = không có */
export function seedOf(pack: readonly number[]): number {
  let best = -1;
  for (const t of TOOLS) { const k = itemIndex(t); if (pack[k] > 0 && (best < 0 || pack[k] > pack[best])) best = k; }
  return best;
}
/** ba phần nặng đã cắm đủ vào bệ */
export const partsIn = (loads: readonly Pick<SnapLoad, 'k' | 'docked'>[]): boolean => loads.filter((l) => l.k > 0 && l.docked).length === LOADS.length - 1;

export function useTarget(w: World, s: CampState, me: UseMe, loads: readonly SnapLoad[], players: readonly UsePlayer[]): UseTarget | null {
  const m = me.m, map = w.map;
  const here = { x: m.x, y: m.y, z: m.z };
  const t = (k: UseKind, id: number, at: V3, hold: number, label: string): UseTarget => ({ k, id, at, hold, label });
  if (s.beds.includes(me.id)) return t('bed', 0, here, 0, 'Dậy');
  if (s.seats.includes(me.id)) return t('seat', 0, here, 0, 'Rời ghế');
  const held = loads.find((l) => l.a === me.id || l.b === me.id);
  if (held) return t('letgo', held.k, held, 0, `Thả ${LOADS[held.k].name}`);
  if (me.crate >= 0) return t('letgo', me.crate, here, 0, 'Đặt thùng xuống');

  const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
  let best: UseTarget | null = null, score = Infinity;
  /** nhận đích nếu trong tầm; giữa các đích cùng loại: gần và trước mặt thắng */
  const see = (p: V2, r: number, k: UseKind, id: number, hold: number, label: string, y = map.height(p.x, p.z), reach = REACH) => {
    const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz);
    if (d - r > reach || Math.abs(m.y - y) > 2.2) return;
    const v = d - r - (d > 1e-4 ? (0.6 * (dx * fx + dz * fz)) / d : 0.6);
    if (v < score) { score = v; best = t(k, id, { x: p.x, y, z: p.z }, hold, label); }
  };
  /** xét từng loại theo thứ tự ưu tiên của UseKind */
  const kinds: (() => void)[] = [];
  const full = packSize(me.pack) >= PACK;

  kinds.push(() => { for (const p of players) if (p.id !== me.id && p.f & F.DOWN) see(p, 0, 'mate', p.id, DOWN.help, 'Giữ để kéo bạn dậy', p.y, DOWN.range); });
  const ship = s.ship;
  if (map.place === 'ship') {
    const sm = map as ShipMap;
    if (ship) {
      kinds.push(() => { for (const f of ship.fires) see(sm.fires[f.i], 0.6, 'fire', f.i, SHIP.douse, 'Dập lửa'); });
      kinds.push(() => { for (const i of ship.leaks) see(sm.leaks[i], 0.4, 'leak', i, SHIP.patch, 'Vá chỗ thủng'); });
      kinds.push(() => ship.crates.forEach((c, i) => { if (!c.by) see(c, 0.45, 'crate', i, 0, `Nhấc ${CRATES[c.k].name.toLowerCase()}`); }));
      kinds.push(() => {
        const [x0, x1, z0, z1] = ROOMS.bay, all = players.every((p) => p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1);
        see(sm.lever, 0.3, 'pod', 0, all ? SHIP.pod : -1, all ? 'Gạt cần phóng khoang' : 'Chờ cả đội vào khoang');
      });
    }
  } else {
    kinds.push(() => {
      // phần tàu đã nằm trên bệ chờ khung: không giành phím E với việc góp đồ vào khung
      const waits = (l: SnapLoad) => l.k > 0 && !l.a && !l.b && !built(s, 'frame') && Math.hypot(l.x - map.pad.x, l.z - map.pad.z) <= CORE.pad;
      for (const l of loads) if (!l.docked && !(l.a && l.b) && !waits(l) && Math.abs(m.y - l.y) <= 1.8) see(l, 0, 'load', l.k, 0, l.a ? 'Đỡ đầu kia' : `Cầm ${LOADS[l.k].name}`, l.y, CORE.grab);
    });
    const pad = map.pad, rad = map.sites.frame.rad;
    kinds.push(() => {
      if (s.launch !== 0 || !built(s, 'fuel')) return;
      const ok = partsIn(loads);
      see(pad, rad, 'lever', 0, ok ? LAUNCH.hold : -1, ok ? 'Hâm máy Tàu Nhảy' : 'Tàu Nhảy còn thiếu bộ phận');
    });
    kinds.push(() => { if (s.launch === 2) see(pad, rad, 'seat', 0, 0, 'Lên Tàu Nhảy'); });
    kinds.push(() => { const p = map.sites.bench; if (built(s, 'bench')) see(p, p.rad, 'bench', 0, 0, 'Mở bàn chế tạo'); });
    kinds.push(() => {
      const any = ITEMS.some((it, k) => it.kind === 'res' && me.pack[k] > 0);
      // có nguyên liệu thì cất; không thì lấy đồ dùng ra
      const kept = TOOLS.some((id) => s.stock[itemIndex(id)] > 0);
      see(map.store, 1.1, 'store', 0, any || (kept && !full) ? 0 : -1, any ? 'Cất đồ vào kho' : !kept ? 'Kho chưa có gì để lấy' : full ? 'Ba lô đầy' : 'Lấy đồ dùng từ kho');
    });
    kinds.push(() => {
      const ok = s.launch === 0 && s.clock >= HOURS.sleep && !s.raid;
      see(map.bed, 0.4, 'bed', 0, ok ? 0 : -1, ok ? 'Đi ngủ' : s.raid ? 'Còn quái, chưa ngủ được' : 'Chưa tới giờ ngủ');
    });
    kinds.push(() => {
      if (!built(s, 'garden')) return;
      s.plots.forEach((pl, i) => {
        const seed = seedOf(me.pack);
        if (pl.k < 0) see(map.plots[i], 0.6, 'plot', i, seed < 0 ? -1 : 1, seed < 0 ? 'Chưa có gì để gieo' : `Gieo ${itemName(seed)}`);
        else if (pl.g >= 1) see(map.plots[i], 0.6, 'plot', i, full ? -1 : 0.8, full ? 'Ba lô đầy' : `Hái ${itemName(pl.k)}`);
        else see(map.plots[i], 0.6, 'plot', i, -1, `${ITEMS[pl.k].name} đang lớn`);
      });
    });
    kinds.push(() => SITES.forEach((d, i) => {
      if (!open(s, i)) return;
      const p = map.sites[d.id], need = needOf(s, i), camp = Math.hypot(m.x, m.z) <= CAMP_R;
      const has = need.some((n, k) => n && (me.pack[k] > 0 || (camp && s.stock[k] > 0)));
      see(p, p.rad, 'site', i, has ? PUT : -1, has ? `Góp vào ${d.name} (còn ${listOf(need)})` : `${d.name}: thiếu ${listOf(need)}`);
    }));
    kinds.push(() => {
      if (!built(s, 'shield') || s.shield >= SHIELD.hp) return;
      const p = map.sites.shield, power = !!loads[0]?.docked;
      see(p, p.rad, 'mend', 0, power ? 1 : -1, power ? 'Sửa khiên' : 'Máy khiên chưa có điện');
    });
    kinds.push(() => map.caches.forEach((c, i) => { if (!(s.caches & (1 << i))) see(c, 0.5, 'cache', i, 0, 'Mở kho giấu'); }));
    // đồ rơi tự nhặt khi đi vào; chỉ nhắc khi ba lô đầy
    kinds.push(() => { if (full) for (const d of s.drops) see(d, 0.2, 'drop', d.id, -1, 'Ba lô đầy'); });
    kinds.push(() => map.nodes.forEach((n, i) => {
      if (s.nodes[i] === '0') return;
      const d = NODES.find((q) => q.id === n.k)!, verb = d.item === 'scrap' || d.item === 'ore' || d.item === 'crystal' ? 'Đào' : 'Hái';
      const drill = hasUp(s.ups, 'drill'), no = d.need && !hasUp(s.ups, d.need) ? 'Cần mũi khoan' : full ? 'Ba lô đầy' : '';
      see(n, 0.55 * n.s, 'node', i, no ? -1 : d.sec / (drill ? 1.5 : 1), no || `${verb} ${ITEMS[itemIndex(d.item)].name.toLowerCase()}`);
    }));
  }
  for (const k of kinds) { k(); if (best) return best; }
  return null;
}
