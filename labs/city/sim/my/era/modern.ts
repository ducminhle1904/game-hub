import { COMMON, kinAt, local, MORTAL, namesAt } from '../content/nap.ts';
import type { Era, VenueDef } from './era.ts';
const day3 = [6, 14, 22];
export const MODERN: Era = {
  id: 'modern', name: 'Hiện đại', year: 2025, // năm cho người xem; số liệu đối chiếu vẫn là Mỹ 1995 (check/rates.ts, check/2-balance.ts)
  ride: { name: 'xe hơi', verb: 'lái xe', v: 6, own: 0.5, price: 420, risk: 1, age: 18 },
  bus: { v: 5.5, stay: 5, every: 45 },
  walk: 2.5, call: 'phone',
  home: { name: 'nhà', cap: 5, names: ['nhà số'] },
  venues: [
    { kind: 'hospital', site: 'hospital', tag: 'heal', name: 'bệnh viện', per: 1500, min: 1, zone: 0.35, cap: 26, income: 'public', offers: [], posts: [{ role: 'bác sĩ', n: 4, per100: 0.3, wage: 7, shifts: [7, 15, 23], hours: 8, edu: 0.62 }, { role: 'cứu thương', n: 3, per100: 0.45, wage: 4.4, shifts: day3, hours: 8 }, { role: 'y tá', n: 3, per100: 0.3, wage: 4, shifts: day3, hours: 8, edu: 0.4 }] },
    { kind: 'police', site: 'police', tag: 'law', name: 'đồn cảnh sát', per: 1500, min: 1, zone: 0.4, cap: 40, income: 'public', offers: [], posts: [{ role: 'cảnh sát', n: 3, per100: 0.5, wage: 4.6, shifts: day3, hours: 8 }] },
    { kind: 'firehouse', site: 'fire', tag: 'fire', name: 'trạm cứu hoả', per: 1500, min: 1, zone: 0.5, cap: 30, income: 'public', offers: [], posts: [{ role: 'lính cứu hoả', n: 6, per100: 0.4, wage: 4.5, shifts: day3, hours: 8, risk: 0.6 }] },
    { kind: 'garage', site: 'depot', tag: 'tow', name: 'xưởng sửa xe', per: 1500, min: 1, zone: 0.8, cap: 16, income: 'public', offers: [], posts: [{ role: 'thợ kéo xe', n: 3, per100: 0.15, wage: 3.8, shifts: [6, 13, 21], hours: 8, risk: 1 }] },
    { kind: 'school', site: 'school', tag: 'teach', name: 'trường học', names: ['trường Hoa Phượng', 'trường Bến Sông', 'trường Cây Đa'], per: 700, min: 1, zone: 0.55, cap: 240, rest: true, income: 'public', offers: [], posts: [{ role: 'giáo viên', n: 2, per100: 1, wage: 4.6, shifts: [7.5], hours: 8.5, edu: 0.58 }] },
    { kind: 'townhall', site: 'hall', tag: 'hall', name: 'toà thị chính', per: 9000, min: 1, zone: 0, cap: 120, income: 'public', offers: [{ act: 'eat', give: { food: 130 }, cost: 0, dur: [25, 45], hours: [0, 24] }, { act: 'home', give: { fun: 2, company: 3 }, cost: 0, dur: [50, 150], hours: [0, 24] }], posts: [{ role: 'viên chức', n: 3, per100: 0.35, wage: 4.6, shifts: [8], hours: 8, edu: 0.5 }] },
    { kind: 'factory', site: 'factory', tag: 'make', name: 'nhà máy', names: ['nhà máy Đông Hải', 'xưởng dệt Mây Trắng', 'nhà máy gạch Lò Lửa', 'xưởng mộc Cầu Gỗ', 'nhà máy Sao Mai'], per: 500, min: 1, zone: 1, cap: 200, rest: true, income: 'export', yield: 6.1, offers: [], posts: [{ role: 'công nhân', n: 38, wage: 3.7, shifts: [6.5, 6.5, 14.5], hours: 8, risk: 1.4 }, { role: 'đốc công', n: 2, wage: 5.4, shifts: [6.5], hours: 8.5, edu: 0.45 }] },
    { kind: 'workshop', site: 'workshop', tag: 'make', name: 'xưởng nhỏ', names: ['xưởng cơ khí Ba Tâm', 'xưởng in Chữ Nổi', 'xưởng gốm Men Xanh', 'xưởng may Chỉ Đỏ', 'xưởng gỗ Vân Sam'], per: 60, min: 1, zone: 1, cap: 30, rest: true, income: 'export', yield: 6.3, offers: [], posts: [{ role: 'thợ', n: 7, wage: 3.9, shifts: [7], hours: 8, risk: 1.2 }] },
    { kind: 'office', site: 'office', tag: 'make', name: 'công ty', names: ['công ty Hừng Đông', 'công ty Biển Xanh', 'toà soạn Tin Sáng', 'công ty Vạn Lý', 'ngân hàng Phố Cũ'], per: 85, min: 1, zone: 0.2, cap: 160, rest: true, income: 'export', yield: 6.9, offers: [], posts: [{ role: 'nhân viên', n: 25, wage: 4.5, shifts: [8, 8, 9], hours: 8, edu: 0.5 }] },
    { kind: 'shop', site: 'shop', tag: 'shop', name: 'cửa hàng', names: ['tạp hoá Ngã Tư', 'siêu thị Hạt Gạo', 'tiệm Bà Sáu', 'cửa hàng Lá Sen', 'chợ Mái Ngói'], per: 80, min: 1, zone: 0.4, cap: 40, income: 'retail', costK: 0.48, offers: [{ act: 'shop', give: { fun: 6 }, cost: 21, dur: [15, 35], hours: [7, 21] }], posts: [{ role: 'bán hàng', n: 2, wage: 3.3, shifts: [7, 13], hours: 8 }] },
    { kind: 'diner', site: 'eatery', tag: 'food', name: 'quán ăn', names: ['quán cơm Đầu Hẻm', 'phở Gió Sớm', 'nhà hàng Hoa Sứ', 'quán Bếp Lửa', 'bún Cô Tư'], per: 110, min: 1, zone: 0.25, cap: 46, income: 'retail', costK: 0.42, offers: [{ act: 'eat', give: { food: 120, fun: 10, company: 8 }, cost: 7, dur: [30, 60], hours: [6, 22] }], posts: [{ role: 'đầu bếp', n: 1, wage: 3.9, shifts: [10], hours: 8, risk: 0.5 }, { role: 'phục vụ', n: 2, wage: 3.1, shifts: [6, 14], hours: 8 }] },
    { kind: 'bar', site: 'tavern', tag: 'booze', name: 'quán rượu', names: ['quán rượu Trăng Khuyết', 'bia hơi Bờ Kè', 'quán Đèn Lồng', 'quầy rượu Con Mèo', 'bia Góc Phố'], per: 330, min: 1, zone: 0.3, cap: 60, income: 'retail', costK: 0.35, offers: [{ act: 'drink', give: { fun: 26, company: 16 }, cost: 6.5, booze: 0.36, dur: [60, 190], hours: [15.5, 24] }], posts: [{ role: 'pha rượu', n: 1, wage: 3.4, shifts: [15], hours: 9 }, { role: 'phục vụ', n: 1, wage: 3.1, shifts: [16], hours: 8 }] },
    { kind: 'square', site: 'plaza', tag: 'green', name: 'quảng trường', per: 1, min: 1, zone: 0.3, cap: 400, income: 'none', offers: [{ act: 'stroll', give: { fun: 22, company: 10 }, cost: 0, dur: [30, 90], hours: [5, 21] }], posts: [] },
    { kind: 'park', site: 'park', tag: 'green', name: 'công viên', names: ['công viên Hồ Sen', 'vườn hoa Quảng Trường', 'công viên Bờ Sông'], per: 1, min: 1, zone: 0.3, cap: 400, income: 'none', offers: [{ act: 'stroll', give: { fun: 22, company: 10 }, cost: 0, dur: [30, 90], hours: [5, 21] }], posts: [] },
    { kind: 'temple', site: 'worship', tag: 'pray', name: 'nhà thờ', names: ['nhà thờ Đá', 'chùa Tĩnh Lặng'], per: 1600, min: 1, zone: 0.45, cap: 220, income: 'public', offers: [{ act: 'pray', give: { fun: 12, company: 16 }, cost: 1, dur: [40, 80], hours: [6, 20] }], posts: [{ role: 'người coi lễ', n: 1, wage: 3.6, shifts: [8], hours: 8 }] },
    { kind: 'cemetery', site: 'graveyard', tag: 'grave', name: 'nghĩa trang', per: 9000, min: 1, zone: 1.1, cap: 300, income: 'none', offers: [], posts: [] },
    { kind: 'stop', site: 'stop', tag: 'stop', name: 'trạm buýt', per: 1, min: 1, zone: 1, cap: 60, income: 'none', offers: [], posts: [] },
    { kind: 'station', site: 'station', tag: 'gate', name: 'ga', per: 9000, min: 1, zone: 1.2, cap: 200, income: 'none', offers: [], posts: [] },
  ].map((v) => local(v as VenueDef, 'modern')),
  rescue: {
    med: { tag: 'heal', role: 'cứu thương', unit: 'xe cứu thương', v: 14, per: 480, ready: 75, crew: 1, seats: 2 },
    law: { tag: 'law', role: 'cảnh sát', unit: 'xe cảnh sát', v: 14, per: 600, ready: 60, crew: 1, seats: 2 },
    fire: { tag: 'fire', role: 'lính cứu hoả', unit: 'xe cứu hoả', v: 12, per: 600, ready: 110, crew: 2, seats: 0 },
    tow: { tag: 'tow', role: 'thợ kéo xe', unit: 'xe kéo', v: 6.5, per: 1500, ready: 240, crew: 1, seats: 0 },
  },
  // viêm phổi và cúm ở Mỹ năm 1995 giết trẻ 5-14 tuổi bằng chừng một phần mười người 25-54 tuổi (NCHS, bảng 6)
  ills: [
    { id: 'flu', name: 'cúm mùa', spread: 0.034, hatch: [0.6, 1.4], days: [1.5, 3], kill: 0.003, kid: 0.15, season: 3, perYear: 1.6, immune: false },
    { id: 'pox', name: 'sốt ban', spread: 0.05, hatch: [0.8, 1.6], days: [2, 4], kill: 0.03, kid: 0.15, season: -1, perYear: 0.12, immune: true },
  ],
  law: { adult: 18, drink: 21, wed: 19, match: 1, retire: 63, school: 6, divorce: true, jail: 26, heal: 28, dole: 6.5, pension: 17, tax: 0.13 },
  medicine: 0.72, living: 3.4, blaze: 0.00006,
  mortality: MORTAL.map(([a, , p]) => [a, p]), fertility: 0.39,
  has: ['light-bulb', 'supermarket', 'air-con', 'car'], feast: { name: 'hội đèn đầu thu', day: 13 },
  names: { ...namesAt(3), kin: kinAt(3), common: COMMON },
  words: { drinkdrive: 'say rượu mà vẫn lái xe', crash: 'tai nạn xe hơi', call: 'gọi cấp cứu', jail: 'trại giam', money: 'đồng', carry: 'xe cứu thương' },
};
