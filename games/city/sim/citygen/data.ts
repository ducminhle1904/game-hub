// Bảng số theo thời kỳ: bề rộng đường, cỡ nhà, công trình công cộng phải có, chỗ hợp với từng loại.
import type { Era, Kind, MarkId, Phase, RoadClass, Sub, Zone } from './types.ts';
/** Lộ giới, mép lô tới mép lô. Chừa đủ cho đường hiện đại ngay từ ngày lập phố, nên về sau mở lòng đường không đụng nhà nào. */
export const ROW: Record<RoadClass, number> = { main: 18.4, street: 11, alley: 8.6 };
/** `road` kể cả hai dải đậu xe `park`. Phố chính hiện đại: 2,2 + 4,2 + 4,2 + 2,2, theo `render/xe/yeu-cau-ban-do.md`. `walk` là bề rộng lối đi, nằm sát mép lô. */
export const ROAD: Record<Era, Record<RoadClass, [road: number, walk: number, speed: number, park: number]>> = {
  medieval: { main: [6.4, 1.5, 2.2, 0], street: [4.6, 1.2, 1.8, 0], alley: [3.2, 1, 1.4, 0] },
  modern: { main: [12.8, 2.8, 11, 2.2], street: [6.4, 2.3, 8, 0], alley: [5, 1.8, 5, 0] },
  future: { main: [12.8, 2.8, 12, 2.2], street: [6, 2.5, 9, 0], alley: [4.6, 2, 6, 0] },
};
/** Dải đậu: mỗi ô dài 6,4 m, cách vạch sang đường 6 m. Trạm buýt dài 24 m sau chỗ ấy: 9 m vào, 10,7 m thân, 4,3 m ra. */
export const SLOT = 6.4, CLEAR = 6, STOP = [9, 10.7, 4.3] as const;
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
/** Nhà thường theo vùng: [việc, tỉ lệ, rộng từ, rộng tới, sâu, tầng từ, tầng tới, lùi vào, khe bên, kiểu]. Rộng là bội của mô-đun mặt tiền. `row` luôn xây thành dãy 5 tới 9 căn liền tường. */
export type Fill = [kind: Kind, share: number, w0: number, w1: number, d: number, f0: number, f1: number, back: number, side: number, sub?: Sub];
export const FILL: Record<Era, Partial<Record<Zone, Fill[]>>> = {
  medieval: {
    core: [['shop', 5, 6, 8, 8, 2, 3, 0, 0.25], ['eatery', 1.4, 7, 8, 8, 2, 2, 0, 0.25], ['workshop', 1.4, 7, 9, 8, 1, 2, 0, 0.4], ['home', 4, 5, 7, 8, 2, 3, 0, 0.25]],
    mixed: [['home', 6, 5, 7, 8, 1, 2, 0.2, 0.5], ['shop', 2, 6, 8, 8, 2, 2, 0, 0.4], ['workshop', 1.6, 7, 9, 8, 1, 2, 0, 0.6]],
    homes: [['home', 10, 6, 8, 7.5, 1, 2, 0.6, 1.4], ['workshop', 0.7, 7, 9, 8, 1, 1, 0.4, 1]],
    industry: [['workshop', 4, 8, 10, 9, 1, 2, 0.6, 1.4], ['home', 3, 6, 7, 7.5, 1, 1, 0.6, 1.4]],
  },
  modern: {
    core: [['shop', 1.6, 8, 11, 11, 3, 4, 0, 0.3], ['office', 1.6, 12, 16, 13, 5, 8, 1, 1], ['eatery', 1, 8, 10, 11, 2, 3, 0, 0.3], ['flats', 5, 12, 15, 12, 5, 7, 1, 1], ['flats', 0.8, 6, 6, 14, 4, 5, 1.5, 0, 'row']],
    mixed: [['shop', 1, 8, 11, 10, 2, 3, 0, 0.4], ['flats', 3.4, 12, 15, 12, 4, 6, 1.5, 1.6], ['flats', 1.6, 6, 6, 14, 3, 5, 1.5, 0, 'row'], ['eatery', 0.6, 8, 10, 10, 2, 3, 0, 0.6], ['office', 0.8, 12, 15, 12, 3, 5, 1.5, 1.6]],
    homes: [['home', 9, 9, 12, 9, 1, 2, 6, 3, 'frame'], ['flats', 0.5, 6, 6, 14, 3, 4, 1.5, 0, 'row'], ['flats', 1, 12, 14, 12, 3, 4, 3, 3], ['shop', 0.7, 8, 9, 9, 1, 2, 0.5, 2]],
    industry: [['workshop', 5, 12, 16, 12, 1, 2, 3, 3], ['shop', 0.6, 8, 10, 10, 1, 2, 1, 2]],
  },
  future: {
    core: [['shop', 2, 9, 12, 11, 2, 3, 0.8, 1.2], ['office', 3, 12, 15, 14, 7, 13, 2, 2], ['flats', 4, 12, 14, 13, 6, 10, 2, 2], ['eatery', 1, 9, 11, 11, 1, 2, 0.8, 1.2]],
    mixed: [['flats', 5, 12, 14, 13, 4, 7, 2, 2.6], ['office', 1.2, 12, 14, 13, 4, 7, 2, 2.6], ['shop', 1.4, 9, 12, 11, 2, 2, 1, 1.6], ['eatery', 1.2, 9, 11, 11, 1, 2, 1, 1.6], ['home', 2, 9, 11, 10, 2, 2, 2.4, 2.6]],
    homes: [['home', 9, 9, 11, 10, 1, 2, 5, 3.4, 'frame'], ['flats', 2.6, 12, 14, 12, 3, 5, 3, 3]],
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

/** Khu tháp: trần tầng theo chặng (hơi nước, điện, hiện đại, tương lai) và theo số khu cách đỉnh. Hơi nước mới có thang máy nên chỉ 12 tầng. */
export const SKY: Record<Phase, number> = { 0: 0, 1: 12, 2: 38, 3: 48, 4: 60 }, STEP = [1, 0.7, 0.35] as const;
export const skyCap = (phase: Phase, rank: number) => (rank < 0 ? 0 : Math.round(SKY[phase] * STEP[rank]));
/** số nhà cao nên có theo dân số */
export const towersFor = (people: number) => { const T = [[600, 0], [1000, 4], [1500, 8], [2500, 14], [3000, 16]]; if (people <= 600) return 0; for (let i = 1; i < T.length; i++) if (people <= T[i][0]) return Math.floor(T[i - 1][1] + ((people - T[i - 1][0]) / (T[i][0] - T[i - 1][0])) * (T[i][1] - T[i - 1][1]) + 1e-9); return 16; };
/** 15 công trình biểu tượng: chặng, cỡ nền, cao, giữ đất kiểu nào, lùi vào, chừa quanh, rồi các số của `Building`. Cỡ theo cột Cỡ của `skyline/bieu-tuong.md`; cầu treo ghi bề ngang mặt cầu, bề dài tính theo sông. */
export interface MarkSpec { phase: Phase; kind: Kind; w: number; d: number; h: number; hold: 'hard' | 'soft'; back: number; pad: number; floors: number; real: number; deck: number; rise: number }
const M = (phase: Phase, kind: Kind, w: number, d: number, h: number, hold: 'hard' | 'soft', back: number, pad = 0, floors = 1, real = 1, deck = -1, rise = 3.8): MarkSpec => ({ phase, kind, w, d, h, hold, back, pad, floors, real, deck, rise });
export const MARK: Record<MarkId, MarkSpec> = {
  steeple: M(0, 'worship', 11, 18, 31, 'hard', 1), light: M(0, 'landmark', 9, 12, 24, 'hard', 0), mill: M(0, 'landmark', 9, 9, 16, 'hard', 4, 4),
  bridge: M(1, 'landmark', 14, 0, 46, 'hard', 0), lady: M(1, 'landmark', 22, 22, 58, 'hard', 0), tank: M(1, 'landmark', 8, 8, 38, 'soft', 2),
  capitol: M(2, 'landmark', 46, 26, 44, 'soft', 5, 0, 3, 3, -1, 4.4), station: M(2, 'station', 52, 30, 24, 'soft', 3), gilded: M(2, 'office', 24, 24, 168, 'soft', 2, 1, 40, 4, 36),
  arches: M(3, 'landmark', 60, 60, 78, 'hard', 0, 0, 20, 1, 19), needle: M(3, 'landmark', 27, 26, 124, 'hard', 3, 1, 29, 1, 28), stadium: M(3, 'stadium', 78, 64, 22, 'hard', 0),
  wheel: M(4, 'landmark', 44, 12, 48, 'hard', 0), garden: M(4, 'landmark', 24, 24, 96, 'hard', 3, 1, 24, 4, -1, 4), ladder: M(4, 'landmark', 30, 30, 230, 'hard', 3, 1),
};
export const MARKS = Object.keys(MARK) as MarkId[];
