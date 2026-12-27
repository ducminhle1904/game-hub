// Đọc CampState: giờ trong ngày, bão, vật cản động. Hai phía cùng dùng để đoán đường đi khớp nhau.
import { clamp, smooth } from '@hub/core/math.ts';
import { DAY, HOURS } from './config.ts';
import { siteIndex, SITES } from './data.ts';
import type { SiteId } from './data.ts';
import type { Circle, MapData } from './map.ts';
import type { CampState } from './types.ts';

/** ngày và giờ trong ngày ở giờ server `now`; server chốt ngày mới nên client chỉ cho tới sát 1 */
export const clockAt = (s: Pick<CampState, 'clock' | 'at'>, now: number): number => clamp(s.clock + (now - s.at) / DAY, 0, 0.9999);
/** 0 ban ngày .. 1 đêm; sáng dần lại ngay trước bình minh */
export const nightOf = (clock: number): number => smooth(HOURS.dusk, HOURS.night, clock) * (1 - smooth(0.95, 1, clock));
/** 0..1 bão mạnh cỡ nào lúc này: dâng 4 giây, tan 6 giây */
export const stormOf = (s: Pick<CampState, 'storm'>, now: number): number => (s.storm ? smooth(s.storm.at - 1, s.storm.at + 4, now) * (1 - smooth(s.storm.until - 2, s.storm.until + 6, now)) : 0);
export const built = (s: Pick<CampState, 'sites'>, id: SiteId): boolean => !!s.sites[siteIndex(id)]?.done;
/** khung mờ đang hiện để góp đồ */
export const open = (s: Pick<CampState, 'sites'>, i: number): boolean => !s.sites[i].done && SITES[i].after.every((a) => built(s, a));
/** Vật cản đổi theo trạng thái: công trình đã dựng và đá chắn chưa vỡ. */
export function dynamicSolids(m: MapData, s: Pick<CampState, 'sites' | 'rocks'>): Circle[] {
  if (m.place !== 'reu') return [];
  const out = m.rocks.filter((_, i) => !(s.rocks & (1 << i)));
  SITES.forEach((d, i) => { if (s.sites[i].done && d.id !== 'fuel') { const { x, z, rad, h } = m.sites[d.id]; out.push({ x, z, r: rad, h }); } });
  return out;
}
