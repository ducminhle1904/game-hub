// Thuộc địa tương lai: chỉ là dữ liệu, mượn khung của thời hiện đại rồi đổi tên nơi, xe, đội cứu hộ, bệnh, luật.
import type { Era } from './era.ts';
import { MODERN } from './modern.ts';
const NAME: Record<string, [string, string[]?]> = { hospital: ['khoang y tế'], police: ['trạm an ninh'], firehouse: ['trạm dập lửa'], garage: ['xưởng rô-bốt'], school: ['vườn học', ['vườn học Sao Mai', 'vườn học Tinh Vân']], townhall: ['đài điều phối'], factory: ['mỏ băng', ['mỏ băng Bắc', 'mỏ băng Nam', 'lò tái chế số 2']], office: ['phòng tính', ['phòng tính Quỹ Đạo', 'phòng tính Tần Số']], shop: ['kho phát đồ', ['kho phát đồ A', 'kho phát đồ B']], diner: ['bếp chung', ['bếp chung Rêu', 'bếp chung Tảo']], bar: ['quán không trọng lực', ['quán Lơ Lửng', 'quán Lỗ Đen']], park: ['nhà kính', ['nhà kính Dương Xỉ', 'nhà kính Rừng Nhỏ']], temple: ['phòng tĩnh tâm', ['phòng tĩnh tâm Vòm Kính']], cemetery: ['vườn tro'], station: ['cảng tàu'] };
export const FUTURE: Era = {
  ...MODERN, id: 'future', name: 'Thuộc địa quỹ đạo', year: 2240, ride: { name: 'xe bay', verb: 'lái xe bay', v: 16, own: 0.3, price: 700, risk: 0.6, age: 16 },
  venues: MODERN.venues.map((v) => ({ ...v, name: NAME[v.kind]?.[0] ?? v.name, names: NAME[v.kind]?.[1] ?? v.names })),
  rescue: { ...MODERN.rescue, med: { ...MODERN.rescue.med, unit: 'máy cứu thương', v: 22, ready: 20 }, fire: { ...MODERN.rescue.fire, unit: 'rô-bốt dập lửa', v: 18, ready: 30 } },
  ills: [{ id: 'dust', name: 'phổi bụi sao', spread: 0.04, hatch: [0.5, 1], days: [2, 4], kill: 0.04, season: -1, perYear: 1, immune: false }], medicine: 0.9, blaze: 0.00003,
  law: { ...MODERN.law, retire: 80, divorce: true }, mortality: MODERN.mortality.map(([a, p]) => [a * 1.3, p]), feast: { name: 'đêm mưa sao', day: 20 },
};
