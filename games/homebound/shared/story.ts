// Một câu việc tiếp theo và chỗ cần tới, suy ra từ trạng thái: không lưu bước riêng nên vào giữa chừng vẫn đúng.
import { CORE, HOURS } from './config.ts';
import { hasUp, itemIndex, LOADS, NODES, siteIndex, SITES, UPGRADES } from './data.ts';
import type { ItemId, SiteId } from './data.ts';
import type { MapData } from './map.ts';
import { POD } from './ship.ts';
import type { ShipMap } from './ship.ts';
import { built } from './state.ts';
import { F } from './types.ts';
import type { CampState, SnapLoad, V2 } from './types.ts';
import { itemName, needOf } from './use.ts';
import type { UseMe, UsePlayer } from './use.ts';

export interface Goal { text: string; to: V2 | null }

export function goal(s: CampState, map: MapData, me: UseMe, loads: readonly SnapLoad[], players: readonly UsePlayer[], names: (id: number) => string): Goal {
  const m = me.m, at = (text: string, to: V2 | null = null): Goal => ({ text, to: to && { x: to.x, z: to.z } });
  const dist = (p: V2) => Math.hypot(p.x - m.x, p.z - m.z);
  const nearest = <T extends V2>(l: readonly T[]): T | null => l.reduce<T | null>((a, b) => (!a || dist(b) < dist(a) ? b : a), null);
  const down = nearest(players.filter((p) => p.id !== me.id && p.f & F.DOWN));
  if (down) return at(`Cứu ${names(down.id)}`, down);

  if (map.place === 'ship') {
    const sm = map as ShipMap, ship = s.ship;
    if (!ship) return at('Tàu gặp nạn');
    if (me.crate >= 0) return at('Ôm thùng vào khoang cứu sinh', POD);
    const left = nearest(ship.crates.filter((c) => !c.by));
    if (!left || ship.until - s.at < 30) return at('Vào khoang cứu sinh rồi gạt cần', sm.lever);
    return at(`Cất thùng vào khoang, đã cất ${ship.crates.filter((c) => c.by === -1).length}`, left);
  }

  if (s.launch === 3) return at('Đã bay khỏi Rêu');
  if (s.launch === 2) return at('Lên Tàu Nhảy', map.pad);
  if (s.launch === 1) return at('Giữ bệ tàu', map.pad);
  const air = [{ x: 0, z: 0 }, ...(['pump1', 'pump2', 'pump3'] as const).filter((id) => built(s, id)).map((id) => map.sites[id])];
  const o2 = players.find((p) => p.id === me.id)?.o2 ?? 100;
  if (o2 < 25) return at('Sắp hết oxy, tới chỗ có oxy', nearest(air));
  if (s.storm) return at('Bão tới: về trại hoặc đứng sát bạn', { x: 0, z: 0 });
  if (s.raid) return at(`Quái tới trại, còn ${s.raid} con`, { x: 0, z: 0 });
  if (s.clock >= HOURS.sleep) return at('Tối rồi, về khoang ngủ', map.bed);

  const count = (id: ItemId) => me.pack[itemIndex(id)] + s.stock[itemIndex(id)];
  /** nơi lấy một món: mạch gần nhất còn đào được; nhựa gai thì từ quái */
  const source = (k: number) => nearest(map.nodes.filter((n, i) => s.nodes[i] !== '0' && itemIndex(NODES.find((q) => q.id === n.k)!.item) === k));
  const gather = (need: readonly number[], then: string): Goal | null => {
    const k = need.findIndex((n, i) => n > me.pack[i] + s.stock[i]);
    if (k < 0) return null;
    const have = me.pack[k] + s.stock[k];
    if (k === itemIndex('gel')) return at(`Bắn quái lấy nhựa gai (${have}/${need[k]})`);
    return at(`Tìm ${itemName(k)} (${have}/${need[k]}) để ${then}`, source(k));
  };
  const build = (id: SiteId, then: string): Goal => {
    const i = siteIndex(id);
    return gather(needOf(s, i), then) ?? at(`Góp đồ: ${SITES[i].name}`, map.sites[id]);
  };
  /** đồ dùng không có trong ba lô mà kho còn */
  const stored = (id: ItemId) => !me.pack[itemIndex(id)] && s.stock[itemIndex(id)] > 0;
  const held = loads.find((l) => l.a === me.id || l.b === me.id);
  if (held) return at(`Đưa ${LOADS[held.k].name} ${held.k ? 'về bệ tàu' : 'về trại'}`, held.k ? map.pad : map.dock);

  if (!built(s, 'bench')) return build('bench', 'dựng bàn');
  if (loads[0] && !loads[0].docked) return at('Đưa lõi lò về trại', loads[0]);
  if (!built(s, 'garden')) return build('garden', 'dựng vườn');
  if (!hasUp(s.ups, 'drill')) {
    const cost = UPGRADES[0].cost, need = me.pack.map((_, k) => Object.entries(cost).find(([id]) => itemIndex(id as ItemId) === k)?.[1] ?? 0);
    return gather(need, 'làm mũi khoan') ?? at('Làm mũi khoan ở bàn chế tạo', map.sites.bench);
  }
  const part = loads.find((l) => l.k > 0 && !l.docked && Math.hypot(l.x - map.pad.x, l.z - map.pad.z) > CORE.pad);
  if (part) {
    const id = LOADS[part.k].id;
    if (id === 'nose' && !s.rocks) {
      if (stored('boom')) return at('Lấy hạt nổ ở kho', map.store);
      if (!count('boom')) return at('Tìm hạt nổ để phá đá Trại cũ', source(itemIndex('boom')));
      return at('Ném hạt nổ phá đá Trại cũ', map.rocks[1]);
    }
    if (id === 'cell' && part.y > map.height(part.x, part.z) + 1 && m.y < part.y - 1.8) {
      const laid = s.laid.some((l) => l.k === 'hop' && Math.hypot(l.x - part.x, l.z - part.z) < 14);
      if (!laid && stored('hop')) return at('Lấy nấm nhún ở kho', map.store);
      if (!me.pack[itemIndex('hop')] && !laid) return at('Hái nấm nhún để trèo lên Rùa Núi', source(itemIndex('hop')));
      return at('Đặt nấm nhún, bật lên lưng rùa', part);
    }
    return at(`Đem ${LOADS[part.k].name} về bệ tàu`, part);
  }
  if (!built(s, 'frame')) return build('frame', 'dựng khung tàu');
  if (!built(s, 'fuel')) return build('fuel', 'nạp nhiên liệu');
  return at('Gạt cần hâm máy Tàu Nhảy', map.pad);
}
