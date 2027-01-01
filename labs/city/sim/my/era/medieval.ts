// Thị trấn cảng thuộc địa, khoảng 1700. `id` vẫn là 'medieval' vì bản đồ và dữ liệu của `world` gọi thời đầu bằng khoá đó. Tên nơi, nghề, người, bệnh lấy từ content/nap.ts.
import { AGUE, JOB, kinAt, local, MORTAL, namesAt, SMALLPOX, UNIT0 } from '../content/nap.ts';
import type { Era, VenueDef } from './era.ts';
const day3 = [5, 13, 21];
export const MEDIEVAL: Era = {
  id: 'medieval', name: 'Thuộc địa', year: 1700,
  ride: { name: 'ngựa', verb: 'cưỡi ngựa', v: 6, own: 0.16, price: 420, risk: 0.7, age: 15 },
  walk: 2.5, call: 'run',
  home: { name: 'nhà', cap: 7, names: ['nhà số'] },
  venues: [
    { kind: 'abbey', site: 'hospital', tag: 'heal', name: 'nhà thương tu viện', per: 1500, min: 1, zone: 0.5, cap: 16, income: 'public', offers: [], posts: [{ role: 'thầy thuốc', n: 3, per100: 0.15, wage: 5, shifts: [6, 14, 22], hours: 8, edu: 0.55 }, { role: 'phu cáng', n: 6, per100: 0.4, wage: 3.2, shifts: day3, hours: 8 }] },
    { kind: 'watch', site: 'police', tag: 'law', name: 'chòi lính canh', per: 1500, min: 1, zone: 0.3, cap: 40, income: 'public', offers: [], posts: [{ role: 'lính canh', n: 6, per100: 0.5, wage: 3.8, shifts: day3, hours: 8 }] },
    { kind: 'wellhouse', site: 'fire', tag: 'fire', name: 'nhà giếng', per: 1500, min: 1, zone: 0.35, cap: 30, income: 'public', offers: [], posts: [{ role: 'phu gánh nước', n: 6, per100: 0.5, wage: 3.2, shifts: day3, hours: 8, risk: 0.6 }] },
    { kind: 'stable', site: 'depot', tag: 'tow', name: 'chuồng ngựa', per: 1500, min: 1, zone: 0.8, cap: 20, income: 'public', offers: [], posts: [{ role: 'mã phu', n: 3, wage: 3.2, shifts: [6, 13, 20], hours: 8, risk: 1 }] },
    { kind: 'scriptorium', site: 'school', tag: 'teach', name: 'lớp học tu viện', per: 900, min: 1, zone: 0.45, cap: 240, rest: true, income: 'public', offers: [], posts: [{ role: 'thầy đồ', n: 2, per100: 0.5, wage: 3.8, shifts: [7.5], hours: 8.5, edu: 0.5 }] },
    { kind: 'keep', site: 'hall', tag: 'hall', name: 'lâu đài lãnh chúa', per: 9000, min: 1, zone: 0, cap: 120, income: 'public', offers: [{ act: 'eat', give: { food: 130 }, cost: 0, dur: [25, 45], hours: [0, 24] }, { act: 'home', give: { fun: 2, company: 3 }, cost: 0, dur: [50, 150], hours: [0, 24] }], posts: [{ role: 'gia nhân', n: 6, per100: 0.6, wage: 3.4, shifts: [7], hours: 9 }] },
    { kind: 'field', site: 'gate', tag: 'make', name: 'ruộng', names: ['ruộng Bờ Đông', 'ruộng Đồi Cừu', 'ruộng Suối Cạn'], per: 420, min: 1, zone: 1.2, cap: 260, rest: true, income: 'export', yield: 5.2, offers: [], posts: [{ role: 'nông phu', n: 8, per100: 22, wage: 3, shifts: [5.5], hours: 9, risk: 0.9 }] },
    { kind: 'workshop', site: 'workshop', tag: 'make', name: 'xưởng', names: ['lò rèn Búa Đôi', 'xưởng dệt Len Xám', 'lò gốm Đất Đỏ', 'xưởng thuộc da'], per: 60, min: 1, zone: 0.7, cap: 120, rest: true, income: 'export', yield: 6.2, offers: [], posts: [{ role: 'thợ', n: 4, wage: 3.8, shifts: [6], hours: 9, risk: 1.6 }] },
    { kind: 'market', site: 'shop', tag: 'shop', name: 'sạp chợ', names: ['sạp Bánh Mì Đen', 'sạp Muối', 'sạp Vải', 'sạp Củ Quả'], per: 90, min: 1, zone: 0.15, cap: 50, income: 'retail', costK: 0.55, offers: [{ act: 'shop', give: { fun: 9, company: 6 }, cost: 14, dur: [20, 50], hours: [6, 18] }], posts: [{ role: 'chủ sạp', n: 1, wage: 3, shifts: [7], hours: 10 }] },
    { kind: 'inn', site: 'eatery', tag: 'food', name: 'quán trọ', names: ['quán trọ Ngựa Trắng', 'quán trọ Cối Xay'], per: 150, min: 1, zone: 0.4, cap: 40, income: 'retail', costK: 0.42, offers: [{ act: 'eat', give: { food: 120, fun: 12, company: 10 }, cost: 6, dur: [30, 60], hours: [6, 22] }], posts: [{ role: 'đầu bếp', n: 1, wage: 3.3, shifts: [8], hours: 8, risk: 0.5 }, { role: 'hầu bàn', n: 1, wage: 2.8, shifts: [12], hours: 8 }] },
    { kind: 'tavern', site: 'tavern', tag: 'booze', name: 'tửu quán', names: ['tửu quán Heo Rừng', 'tửu quán Cái Vại', 'tửu quán Gã Khờ'], per: 180, min: 1, zone: 0.3, cap: 60, income: 'retail', costK: 0.35, offers: [{ act: 'drink', give: { fun: 26, company: 18 }, cost: 5, booze: 0.36, dur: [60, 200], hours: [14, 24] }], posts: [{ role: 'chủ quán', n: 1, wage: 3.4, shifts: [14], hours: 10 }, { role: 'hầu rượu', n: 1, wage: 2.8, shifts: [16], hours: 8 }] },
    { kind: 'square', site: 'plaza', tag: 'green', name: 'quảng trường', names: ['quảng trường Giếng Đá'], per: 1500, min: 1, zone: 0.05, cap: 500, income: 'none', offers: [{ act: 'stroll', give: { fun: 20, company: 14 }, cost: 0, dur: [30, 90], hours: [5, 21] }], posts: [] },
    { kind: 'park', site: 'park', tag: 'green', name: 'bãi cỏ', names: ['bãi cỏ Đồi Phong'], per: 1, min: 1, zone: 0.5, cap: 500, income: 'none', offers: [{ act: 'stroll', give: { fun: 20, company: 14 }, cost: 0, dur: [30, 90], hours: [5, 21] }], posts: [] },
    { kind: 'church', site: 'worship', tag: 'pray', name: 'thánh đường', per: 1600, min: 1, zone: 0.2, cap: 260, income: 'public', offers: [{ act: 'pray', give: { fun: 12, company: 18 }, cost: 1, dur: [40, 90], hours: [5, 20] }], posts: [{ role: 'tu sĩ', n: 2, wage: 3, shifts: [6, 12], hours: 8 }] },
    { kind: 'graveyard', site: 'graveyard', tag: 'grave', name: 'nghĩa địa', per: 9000, min: 1, zone: 0.9, cap: 300, income: 'none', offers: [], posts: [] },
    { kind: 'towngate', site: 'pier', tag: 'gate', name: 'bến tàu', per: 9000, min: 1, zone: 1.3, cap: 200, income: 'none', offers: [], posts: [] },
  ].map((v) => local(v as VenueDef, 'medieval', true)),
  rescue: {
    med: { tag: 'heal', role: JOB['phu cáng'], unit: 'cáng thương', v: 4.5, per: 400, ready: 60, crew: 2, seats: 1, foot: true },
    law: { tag: 'law', role: JOB['lính canh'], unit: UNIT0['tốp lính canh'], v: 4.5, per: 500, ready: 60, crew: 2, seats: 2, foot: true },
    fire: { tag: 'fire', role: JOB['phu gánh nước'], unit: 'đội gánh nước', v: 4.2, per: 400, ready: 90, crew: 3, seats: 0, foot: true },
    tow: { tag: 'tow', role: JOB['mã phu'], unit: UNIT0['mã phu'], v: 3.5, per: 1500, ready: 180, crew: 1, seats: 0 },
  },
  ills: [
    { ...AGUE, spread: 0.03, days: [1.5, 3.5], kill: 0.01 },
    SMALLPOX,
    // chết bệnh tại nhà. Ho lao chừng 18% số người chết ở Salem 1768-1773 (117 trên 642); kiết lỵ và thương hàn là hai bệnh thường còn lại
    { id: 'consumption', name: 'ho lao', spread: 0, hatch: [0.1, 0.4], days: [2, 5], kill: 0.9, season: -1, perYear: 0, immune: false, own: 0.5 },
    { id: 'flux', name: 'kiết lỵ', spread: 0, hatch: [0.1, 0.3], days: [0.6, 1.5], kill: 0.9, season: -1, perYear: 0, immune: false, own: 0.25 },
    { id: 'typhoid', name: 'thương hàn', spread: 0, hatch: [0.1, 0.3], days: [1, 2], kill: 0.9, season: -1, perYear: 0, immune: false, own: 0.25 },
  ],
  law: { adult: 15, drink: 15, wed: 18, match: 5, retire: 60, school: 7, divorce: false, jail: 20, heal: 10, dole: 5, pension: 13, tax: 0.15 },
  medicine: 0.32, living: 7.2, blaze: 0.00009,
  mortality: MORTAL.map(([a, p]) => [a, p]), fertility: 0.83,
  has: [], feast: { name: 'hội mùa gặt', day: 14 },
  names: { ...namesAt(0), kin: kinAt(0) },
  him: { 'bà lang': 'thầy lang', 'bà giáo': 'thầy giáo' },
  words: { drinkdrive: 'say rượu mà vẫn cưỡi ngựa', crash: 'ngựa húc người', call: 'chạy đi gọi người cứu', jail: 'nhà giam', money: 'xu', carry: 'cáng thương' },
};
