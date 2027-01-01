// Thành phố ấy, chừng một trăm năm sau: chỉ là dữ liệu, mượn khung của thời hiện đại rồi đổi nơi, xe, đội cứu hộ, bệnh, luật. Nơi nào `world` chưa đặt tên mới thì giữ tên cũ.
import { COMMON, kinAt, local, namesAt } from '../content/nap.ts';
import type { Era } from './era.ts';
import { MODERN } from './modern.ts';
export const FUTURE: Era = {
  ...MODERN, id: 'future', name: 'Tương lai', year: 2100, ride: { name: 'xe bay', verb: 'lái xe bay', v: 16, own: 0.3, price: 700, risk: 0.6, age: 16 },
  venues: MODERN.venues.map((v) => local(v, 'future')),
  rescue: { ...MODERN.rescue, med: { ...MODERN.rescue.med, unit: 'máy cứu thương', v: 22, ready: 20 }, fire: { ...MODERN.rescue.fire, unit: 'rô-bốt dập lửa', v: 18, ready: 30 } },
  ills: [MODERN.ills[0], { id: 'moss-lung', name: 'phổi rêu', spread: 0.03, hatch: [0.6, 1.4], days: [1.5, 3], kill: 0.02, kid: 0.15, season: -1, perYear: 0.4, immune: true }], medicine: 0.9, blaze: 0.00003,
  law: { ...MODERN.law, retire: 80, divorce: true }, mortality: MODERN.mortality.map(([a, p]) => [a * 1.3, p]), has: [...MODERN.has, 'dome', 'mobile'], feast: { name: 'đêm mưa sao', day: 20 },
  names: { ...namesAt(4), kin: kinAt(4), common: COMMON },
};
