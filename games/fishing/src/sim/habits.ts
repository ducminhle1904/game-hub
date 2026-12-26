// Lối sống từng loài: nơi ở, cách bơi, tầng nước theo nhịp ngày đêm. Chỉ đổi dáng bơi và độ sâu; giờ ra ăn, tỉ lệ, sức vẫn ở data.ts.
import type { SpeciesId } from '../contracts.ts';
import type { Home } from './habitat.ts';
import { smooth } from '@hub/core/math.ts';

/**
 * roam lang thang · hug quẩn quanh chỗ ở · graze đi nhóm gặm rạn rồi chuyển chỗ · pair đi đôi · ambush phục một chỗ
 * flat nằm đáy, phóng quãng ngắn · crab bò ngang · school đàn khơi (boids) · squid phụt nước từng nhịp · bask phơi nắng · hunt tuần tra, thỉnh thoảng lao
 */
export type Way = 'roam' | 'hug' | 'graze' | 'pair' | 'ambush' | 'flat' | 'crab' | 'school' | 'squid' | 'bask' | 'hunt';
export interface Habit {
  way: Way; home?: Home; /** nhân vào tốc độ bơi thường */ pace?: number;
  /** sống về đêm: ngày ở sâu, tối mới lên (di cư thẳng đứng) */ nocturnal?: boolean;
}
export const HABITS: Partial<Record<SpeciesId, Habit>> = {
  clownfish: { way: 'hug', home: 'anemone', pace: 0.6 }, fishA: { way: 'hug', home: 'coral', pace: 0.8 },
  butterfly: { way: 'pair', home: 'coral' },
  tang: { way: 'graze', home: 'coral' }, yellowtang: { way: 'graze', home: 'coral' }, parrotfish: { way: 'pair', home: 'coral' }, fishC: { way: 'graze', home: 'coral' },
  grouper: { way: 'ambush', home: 'rock' }, lionfish: { way: 'ambush', home: 'rock' }, anglerfish: { way: 'ambush', home: 'rock', nocturnal: true }, blobfish: { way: 'ambush', home: 'rock', pace: 0.6, nocturnal: true },
  flatfish: { way: 'flat' }, turbot: { way: 'flat' }, crab: { way: 'crab' }, puffer: { way: 'roam', home: 'coral' },
  mackerel: { way: 'school' }, tuna: { way: 'school' }, tuna2: { way: 'school' }, fishB: { way: 'school' }, piranha: { way: 'school', pace: 0.8 },
  squid: { way: 'squid', nocturnal: true }, sunfish: { way: 'bask' }, manta: { way: 'roam', pace: 0.8 },
  swordfish: { way: 'hunt' }, shark: { way: 'hunt' }, shark2: { way: 'hunt' }, goblinshark: { way: 'hunt', nocturnal: true },
};
export const ROAM: Habit = { way: 'roam' };

/**
 * Nhịp chạng vạng theo Hobson 1972 (cá rạn Hawaii), giờ thật kéo giãn cho ngày game 720 s (1 giờ game = 30 s):
 * cá ngày tụ cao rồi hạ xuống nấp, một quãng yên ắng cả hai nhóm sát đáy (kẻ săn hoạt động mạnh), rồi cá đêm mới lên. Sáng thì ngược lại.
 */
export const SUNSET = 19.4, SUNRISE = 5.4;
export interface Rhythm { /** cá ngày tụ cao */ gather: number; /** cá ngày đã xuống nấp */ asleep: number; /** cá đêm đã lên */ risen: number; /** giờ đi săn */ hunt: number }
export function rhythm(hour: number, out: Rhythm): Rhythm {
  // u > 0: phía đêm, tính từ lúc lặn (chiều) hoặc ngược về trước lúc mọc (sáng)
  const u = hour >= 12 ? hour - SUNSET : SUNRISE - hour;
  out.asleep = smooth(-0.1, 0.25, u);
  out.gather = smooth(-0.6, -0.3, u) * (1 - out.asleep);
  out.risen = smooth(0.7, 1.2, u);
  out.hunt = smooth(-0.3, 0, u) * (1 - smooth(0.7, 1.1, u));
  return out;
}
