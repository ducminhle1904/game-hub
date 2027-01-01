// Bảng số theo thời kỳ: bề rộng đường, cỡ nhà, công trình công cộng phải có, chỗ hợp với từng loại.
import type { Era, Kind, RoadClass, Zone } from './types.ts';
export const ROAD: Record<Era, Record<RoadClass, [road: number, walk: number, speed: number]>> = {
  medieval: { main: [6.4, 1.5, 2.2], street: [4.6, 1.2, 1.8], alley: [3.2, 1, 1.4] },
  modern: { main: [8.4, 2.8, 11], street: [6.4, 2.3, 8], alley: [5, 1.8, 5] },
  future: { main: [8, 3.4, 12], street: [6, 2.8, 9], alley: [4.6, 2.2, 6] },
};
export interface Site { kind: Kind; n: number; w: number; d: number; floors: number; back: number; /** điểm cộng theo vùng */ zone: Partial<Record<Zone, number>>; /** muốn nằm trên đường chính (+) hay tránh (-) */ main: number; /** khoảng cách tới tâm muốn có, phần của bán kính */ r: number; /** xa khu nhà máy (+) hay sát (-) */ clean: number; plaza?: boolean }
/** Đặt theo thứ tự này, trước nhà thường: món đứng trước được chọn chỗ trước. */
export const CIVIC: Record<Era, Site[]> = {
  medieval: [
    { kind: 'hall', n: 1, w: 15, d: 10, floors: 2, back: 0, zone: { core: 1 }, main: 1, r: 0, clean: 0, plaza: true },
    { kind: 'worship', n: 1, w: 11, d: 18, floors: 3, back: 1, zone: { core: 1 }, main: 0, r: 0.1, clean: 0.5, plaza: true },
    { kind: 'hospital', n: 1, w: 17, d: 13, floors: 1, back: 1, zone: { mixed: 1, homes: 0.8 }, main: 0.5, r: 0.5, clean: 1 },
    { kind: 'school', n: 1, w: 13, d: 10, floors: 1, back: 1, zone: { homes: 1, mixed: 0.6 }, main: -0.6, r: 0.45, clean: 0.8 },
    { kind: 'police', n: 1, w: 11, d: 10, floors: 2, back: 0, zone: { core: 0.6, mixed: 1 }, main: 1, r: 0.55, clean: 0 },
    { kind: 'fire', n: 1, w: 8, d: 8, floors: 2, back: 0, zone: { core: 1, mixed: 1 }, main: 0.8, r: 0.3, clean: 0 },
    { kind: 'factory', n: 2, w: 15, d: 12, floors: 1, back: 1, zone: { industry: 1 }, main: 0, r: 0.85, clean: -1 },
    { kind: 'depot', n: 1, w: 14, d: 10, floors: 1, back: 0, zone: { industry: 1, mixed: 0.7 }, main: 0.8, r: 0.85, clean: -0.3 },
    { kind: 'inn', n: 1, w: 12, d: 10, floors: 2, back: 0, zone: { mixed: 1, core: 0.8 }, main: 1, r: 0.6, clean: 0 },
    { kind: 'tavern', n: 3, w: 9.5, d: 9, floors: 2, back: 0, zone: { core: 1, mixed: 0.8, industry: 0.3 }, main: 0.5, r: 0.3, clean: 0 },
  ],
  modern: [
    { kind: 'hall', n: 1, w: 22, d: 15, floors: 2, back: 4, zone: { core: 1 }, main: 1, r: 0, clean: 0, plaza: true },
    { kind: 'hospital', n: 1, w: 27, d: 17, floors: 4, back: 5, zone: { mixed: 1, core: 0.8, homes: 0.5 }, main: 1, r: 0.45, clean: 1 },
    { kind: 'school', n: 1, w: 27, d: 14, floors: 3, back: 6, zone: { homes: 1, mixed: 0.5 }, main: -0.8, r: 0.55, clean: 1 },
    { kind: 'police', n: 1, w: 17, d: 13, floors: 2, back: 2.5, zone: { mixed: 1, core: 1 }, main: 1, r: 0.3, clean: 0 },
    { kind: 'fire', n: 1, w: 16, d: 14, floors: 2, back: 4, zone: { mixed: 1, core: 0.6, homes: 0.3 }, main: 1, r: 0.35, clean: 0 },
    { kind: 'worship', n: 1, w: 13, d: 20, floors: 2, back: 4, zone: { homes: 1, mixed: 0.8 }, main: 0, r: 0.4, clean: 0.6 },
    { kind: 'market', n: 1, w: 25, d: 17, floors: 1, back: 2, zone: { mixed: 1, core: 1 }, main: 0.8, r: 0.35, clean: 0 },
    { kind: 'factory', n: 2, w: 29, d: 18, floors: 2, back: 4, zone: { industry: 1 }, main: 0.2, r: 0.9, clean: -1 },
    { kind: 'depot', n: 1, w: 18, d: 13, floors: 1, back: 4, zone: { industry: 1, mixed: 0.4 }, main: 0.4, r: 0.8, clean: -0.6 },
    { kind: 'inn', n: 1, w: 15, d: 13, floors: 5, back: 1, zone: { core: 1, mixed: 0.7 }, main: 1, r: 0.3, clean: 0 },
    { kind: 'tavern', n: 3, w: 11, d: 11, floors: 2, back: 0, zone: { core: 1, mixed: 0.9 }, main: 0.3, r: 0.3, clean: 0 },
  ],
  future: [
    { kind: 'hall', n: 1, w: 21, d: 17, floors: 6, back: 2, zone: { core: 1 }, main: 1, r: 0, clean: 0, plaza: true },
    { kind: 'worship', n: 1, w: 16, d: 16, floors: 2, back: 3, zone: { core: 1, mixed: 0.4 }, main: 0, r: 0.2, clean: 0.5, plaza: true },
    { kind: 'hospital', n: 1, w: 24, d: 18, floors: 4, back: 3, zone: { mixed: 1, core: 0.8, homes: 0.5 }, main: 1, r: 0.45, clean: 1 },
    { kind: 'school', n: 1, w: 24, d: 15, floors: 2, back: 4, zone: { homes: 1, mixed: 0.5 }, main: -0.7, r: 0.6, clean: 1 },
    { kind: 'police', n: 1, w: 14, d: 13, floors: 3, back: 2, zone: { mixed: 1, core: 1 }, main: 1, r: 0.45, clean: 0 },
    { kind: 'fire', n: 1, w: 15, d: 14, floors: 2, back: 2, zone: { mixed: 1, core: 0.8, homes: 0.4 }, main: 1, r: 0.5, clean: 0 },
    { kind: 'market', n: 1, w: 21, d: 16, floors: 1, back: 2, zone: { mixed: 1, core: 1 }, main: 0.7, r: 0.4, clean: 0 },
    { kind: 'factory', n: 2, w: 25, d: 18, floors: 2, back: 3, zone: { industry: 1 }, main: 0, r: 0.9, clean: -1 },
    { kind: 'depot', n: 1, w: 18, d: 14, floors: 2, back: 3, zone: { industry: 1, mixed: 0.4 }, main: 0.4, r: 0.8, clean: -0.6 },
    { kind: 'inn', n: 1, w: 14, d: 14, floors: 6, back: 2, zone: { core: 1, mixed: 0.8 }, main: 0.8, r: 0.35, clean: 0 },
    { kind: 'tavern', n: 3, w: 11, d: 11, floors: 2, back: 1, zone: { core: 1, mixed: 0.9 }, main: 0.2, r: 0.4, clean: 0 },
  ],
};
/** Nhà thường theo vùng: [việc, tỉ lệ, rộng từ, rộng tới, sâu, tầng từ, tầng tới, lùi vào, khe bên]. Rộng là bội của mô-đun mặt tiền. */
export type Fill = [kind: Kind, share: number, w0: number, w1: number, d: number, f0: number, f1: number, back: number, side: number];
export const FILL: Record<Era, Partial<Record<Zone, Fill[]>>> = {
  medieval: {
    core: [['shop', 5, 6, 8, 8, 2, 3, 0, 0.25], ['eatery', 1.4, 7, 8, 8, 2, 2, 0, 0.25], ['workshop', 1.4, 7, 9, 8, 1, 2, 0, 0.4], ['home', 4, 5, 7, 8, 2, 3, 0, 0.25]],
    mixed: [['home', 6, 5, 7, 8, 1, 2, 0.2, 0.5], ['shop', 2, 6, 8, 8, 2, 2, 0, 0.4], ['workshop', 1.6, 7, 9, 8, 1, 2, 0, 0.6]],
    homes: [['home', 10, 6, 8, 7.5, 1, 2, 0.6, 1.4], ['workshop', 0.7, 7, 9, 8, 1, 1, 0.4, 1]],
    industry: [['workshop', 4, 8, 10, 9, 1, 2, 0.6, 1.4], ['home', 3, 6, 7, 7.5, 1, 1, 0.6, 1.4]],
  },
  modern: {
    core: [['shop', 1.6, 8, 11, 11, 3, 4, 0, 0.3], ['office', 1.6, 12, 16, 13, 5, 8, 1, 1], ['eatery', 1, 8, 10, 11, 2, 3, 0, 0.3], ['flats', 5, 12, 15, 12, 5, 7, 1, 1]],
    mixed: [['shop', 1, 8, 11, 10, 2, 3, 0, 0.4], ['flats', 4.4, 12, 15, 12, 4, 6, 1.5, 1.6], ['eatery', 0.6, 8, 10, 10, 2, 3, 0, 0.6], ['office', 0.8, 12, 15, 12, 3, 5, 1.5, 1.6], ['home', 2, 9, 11, 9, 1, 2, 3.5, 2.6]],
    homes: [['home', 9, 9, 12, 9, 1, 2, 4, 3], ['flats', 2, 12, 14, 12, 3, 4, 3, 3], ['shop', 0.7, 8, 9, 9, 1, 2, 0.5, 2]],
    industry: [['workshop', 5, 12, 16, 12, 1, 2, 3, 3], ['shop', 0.6, 8, 10, 10, 1, 2, 1, 2]],
  },
  future: {
    core: [['shop', 2, 9, 12, 11, 2, 3, 0.8, 1.2], ['office', 3, 12, 15, 14, 7, 13, 2, 2], ['flats', 4, 12, 14, 13, 6, 10, 2, 2], ['eatery', 1, 9, 11, 11, 1, 2, 0.8, 1.2]],
    mixed: [['flats', 5, 12, 14, 13, 4, 7, 2, 2.6], ['office', 1.2, 12, 14, 13, 4, 7, 2, 2.6], ['shop', 1.4, 9, 12, 11, 2, 2, 1, 1.6], ['eatery', 1.2, 9, 11, 11, 1, 2, 1, 1.6], ['home', 2, 9, 11, 10, 2, 2, 2.4, 2.6]],
    homes: [['home', 9, 9, 11, 10, 1, 2, 3, 3.4], ['flats', 2.6, 12, 14, 12, 3, 5, 3, 3]],
    industry: [['workshop', 5, 12, 15, 13, 1, 2, 2.6, 3], ['office', 0.6, 12, 13, 13, 3, 4, 2, 3]],
  },
};
/** `sim` cần N / 2,55 x 1,14 căn (2,55 người một hộ, dư 14% cho người mới tới): 447 căn cho 1.000 người. */
export const HOMES_PER = 1.14 / 2.55;
/** trần tầng: nhà cũ xây cao thêm tới đây là hết */
export const CAP: Record<Era, Partial<Record<Kind, number>>> = {
  medieval: { home: 3, shop: 3, workshop: 2, eatery: 3 },
  modern: { home: 3, flats: 8, shop: 4, eatery: 3, office: 10, school: 4, workshop: 2 },
  future: { home: 3, flats: 12, shop: 4, eatery: 3, office: 14, school: 4, workshop: 2 },
};
/** m² đất (tính tới tim đường) cho một căn, để đoán cần mở mấy khu */
export const AREA_PER_HOME: Record<Era, number> = { medieval: 122, modern: 178, future: 236 };
export const FLOOR: Record<Era, number> = { medieval: 2.8, modern: 3.1, future: 3.2 };
