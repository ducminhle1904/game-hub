// Thử cắm một thời kỳ thứ ba chỉ bằng dữ liệu, không đụng một dòng lõi: thuộc địa tương lai, xe bay, máy cứu thương, không ly hôn được thì vẫn chạy.
import type { Era } from '../era/era.ts';
import { create } from '../core/gen.ts';
import { digest, run } from '../core/sim.ts';
import { Teller } from '../core/tell.ts';
import { Sifter } from '../core/story.ts';
import { HOUR, YEAR } from '../core/types.ts';
import { MODERN } from '../era/modern.ts';
import { audit } from './audit.ts';
import { flag } from './pool.ts';
const NAME: Record<string, [string, string[]?]> = { hospital: ['khoang y tế'], police: ['trạm an ninh'], firehouse: ['trạm dập lửa'], garage: ['xưởng rô-bốt'], school: ['vườn học', ['vườn học Sao Mai', 'vườn học Tinh Vân']], townhall: ['đài điều phối'], factory: ['mỏ băng', ['mỏ băng Bắc', 'mỏ băng Nam', 'lò tái chế số 2']], office: ['phòng tính', ['phòng tính Quỹ Đạo', 'phòng tính Tần Số']], shop: ['kho phát đồ', ['kho phát đồ A', 'kho phát đồ B']], diner: ['bếp chung', ['bếp chung Rêu', 'bếp chung Tảo']], bar: ['quán không trọng lực', ['quán Lơ Lửng', 'quán Lỗ Đen']], park: ['nhà kính', ['nhà kính Dương Xỉ', 'nhà kính Rừng Nhỏ']], temple: ['phòng tĩnh tâm', ['phòng tĩnh tâm Vòm Kính']], cemetery: ['vườn tro'], station: ['cảng tàu'] };
const ORBIT: Era = {
  ...MODERN, id: 'orbit', name: 'Thuộc địa quỹ đạo', year: 2240, ride: { name: 'xe bay', verb: 'lái xe bay', v: 16, own: 0.3, price: 700, risk: 0.6, age: 16 },
  venues: MODERN.venues.map((v) => ({ ...v, name: NAME[v.kind][0], names: NAME[v.kind][1] })),
  rescue: { ...MODERN.rescue, med: { ...MODERN.rescue.med, unit: 'máy cứu thương', v: 22, ready: 20 }, fire: { ...MODERN.rescue.fire, unit: 'rô-bốt dập lửa', v: 18, ready: 30 } },
  ills: [{ id: 'dust', name: 'phổi bụi sao', spread: 0.04, hatch: [0.5, 1], days: [2, 4], kill: 0.04, season: -1, perYear: 1, immune: false }], medicine: 0.9, blaze: 0.00003,
  law: { ...MODERN.law, retire: 80, divorce: true }, mortality: MODERN.mortality.map(([a, p]) => [a * 1.3, p]), feast: { name: 'đêm mưa sao', day: 20 },
};
const years = flag('years', 5), w = create({ seed: 1, people: 300, era: ORBIT }); let bad: string[] = [];
for (let t = 6 * HOUR; t <= years * YEAR && !bad.length; t += 6 * HOUR) { run(w, t); bad = audit(w); }
console.log(bad.length ? bad.join('\n') : `ĐẠT thời kỳ thứ ba chạy ${years} năm không lỗi, băm ${digest(w)}, ${w.log.length} sự kiện, ${Object.keys(w.stat).length} loại`);
for (const x of new Sifter().best(w, YEAR, years * YEAR, 3)) console.log('- ' + new Teller(w).story(x.id));
process.exit(bad.length ? 1 : 0);
