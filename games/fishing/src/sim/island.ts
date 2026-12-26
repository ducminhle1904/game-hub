import { smooth, wrap } from '@hub/core/math.ts';
// Bố cục đảo + sóng: hàm thuần, dùng chung cho mô phỏng, dựng hình và va chạm.
const gauss = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));
const angDiff = (a: number, b: number) => wrap(a - b);

/** Bán kính sa bàn khi nhìn từ trên. Cá không ra ngoài vòng này. */
export const DIORAMA_R = 52;
const BAY = -Math.PI / 2;
/** khoét vịnh phía bắc sao cho bờ ở đúng 8 m, khớp đầu cầu cảng của mọi đảo */
const notch = (shape: (a: number) => number, w: number) => { const cut = shape(BAY) - 8; return (a: number) => shape(a) - cut * gauss(angDiff(a, BAY), w); };

export type IsleId = 'bay' | 'frost' | 'ember' | 'ruins';
/** ry: hướng mặt trước (0 = nhìn về +Z). r: bán kính va chạm, 0 = không cản. */
export interface Poi { x: number; z: number; ry: number; r: number }
/** Mặt sàn đi được phía trên địa hình (cầu cảng). Hộp thẳng trục. */
export interface Deck { x0: number; x1: number; z0: number; z1: number; y: number }
interface Isle {
  name: string; /** bán kính bờ theo góc (0 = +X, -π/2 = bắc) */ coast(a: number): number;
  /** độ cao cộng thêm trên nền đảo */ hill(x: number, z: number): number; decks: readonly Deck[];
  poi: { spawn: Poi; shop: Poi; cat: Poi; /** chỗ buộc thuyền, ngay cạnh cầu */ boat: Poi } & Record<string, Poi>;
}
const WALK: Deck = { x0: -1.3, x1: 1.3, z0: -25, z1: -8.2, y: 1 };
const COMMON = {
  spawn: { x: 0, z: -26.4, ry: 0, r: 0 }, shop: { x: 6.2, z: -4.6, ry: Math.PI + 0.35, r: 1.9 },
  cat: { x: -2.6, z: -7.0, ry: Math.PI - 0.4, r: 0.35 }, boat: { x: 3.9, z: -20, ry: 1.79, r: 0 }, // mũi hướng ra khoảng nước trống phía đông
};

export const ISLES = {
  bay: {
    name: 'Vịnh Hoàng Hôn',
    coast: (a: number) => 24 + 2.6 * Math.sin(2 * a + 1) + 1.6 * Math.sin(3 * a + 2.1) - 13 * gauss(angDiff(a, BAY), 0.5) + 3.5 * gauss(angDiff(a, -2.45), 0.22) + 4 * gauss(angDiff(a, -0.62), 0.2),
    hill: (x: number, z: number) => 6.2 * gauss(Math.hypot(x + 11, z - 9), 5.2) + 2.2 * gauss(Math.hypot(x - 12, z - 11), 4.5),
    decks: [WALK, { x0: -4.2, x1: 4.2, z0: -28.4, z1: -25, y: 1 }],
    poi: {
      ...COMMON, fire: { x: -7.5, z: -1.8, ry: 0, r: 0.8 }, hut: { x: 8.5, z: 3.5, ry: Math.PI + 0.2, r: 3 },
      tavern: { x: -3, z: 11, ry: Math.PI, r: 4.2 }, light: { x: -11, z: 9, ry: Math.PI, r: 2.4 },
    },
  },
  // sông băng dựng đứng phía đông nam, mỏm thấp phía tây
  frost: {
    name: 'Đảo Băng Tâm',
    coast: notch((a) => 25 + 3.4 * Math.sin(2 * a + 0.4) + 1.3 * Math.sin(5 * a), 0.5),
    hill: (x: number, z: number) => 10 * gauss(Math.hypot(x - 9, z - 11), 5.4) + 4.5 * gauss(Math.hypot(x + 2, z - 15), 4) + 1.6 * gauss(Math.hypot(x + 14, z - 2), 4),
    decks: [WALK, { x0: -1.3, x1: 6.4, z0: -28, z1: -25, y: 1 }],
    poi: { ...COMMON, igloo: { x: -8.5, z: 1.5, ry: Math.PI - 0.5, r: 2.6 }, fire: { x: -5.2, z: -2.2, ry: 0, r: 0.8 }, spire: { x: 9, z: 11, ry: 0, r: 2.2 } },
  },
  // núi lửa hình nón, miệng chứa dung nham
  ember: {
    name: 'Đảo Hỏa Sơn',
    coast: notch((a) => 24 + 2.2 * Math.sin(3 * a + 0.6) + 1.2 * Math.sin(7 * a + 1), 0.46),
    hill: (x: number, z: number) => { const d = Math.hypot(x - 1, z - 8), cone = 13 * Math.max(0, 1 - d / 13) ** 1.25; return d < 3.4 ? Math.min(cone, 8 - 1.2 * smooth(3.4, 2.2, d)) : cone; },
    decks: [WALK, { x0: -5.6, x1: 1.3, z0: -28, z1: -25, y: 1 }],
    poi: { ...COMMON, crater: { x: 1, z: 8, ry: 0, r: 3 }, totem: { x: -8, z: -2.5, ry: Math.PI, r: 1.2 }, bones: { x: -14, z: 5, ry: 0.6, r: 1.6 } },
  },
  // thềm đá bậc thang của đền cổ
  ruins: {
    name: 'Đảo Cổ Thành',
    coast: notch((a) => 25 + 3.2 * Math.sin(2 * a + 2.4) + 1.6 * Math.sin(4 * a + 0.8), 0.42),
    hill: (x: number, z: number) => { const d = Math.max(Math.abs(x), Math.abs(z - 8)); return 1.3 * smooth(10, 9, d) + 1.3 * smooth(7, 6, d) + 2.4 * gauss(Math.hypot(x - 17, z - 6), 3.5); },
    decks: [WALK, { x0: -3.2, x1: 3.2, z0: -29.4, z1: -25, y: 1 }],
    poi: { ...COMMON, temple: { x: 0, z: 9, ry: Math.PI, r: 3.4 }, statue: { x: -7.5, z: -1.8, ry: Math.PI - 0.6, r: 0.9 }, crystal: { x: 13, z: 1, ry: 0, r: 1.3 } },
  },
} satisfies Record<IsleId, Isle>;
export const ISLE_IDS = Object.keys(ISLES) as IsleId[];

/** Đảo đang chơi. Các hàm địa hình và DECKS, POI, OBSTACLES dưới đây luôn nói về đảo này. */
export let ISLE: IsleId = 'bay';
let cur: Isle = ISLES.bay;
export let DECKS: readonly Deck[] = cur.decks;
export let POI: Isle['poi'] = cur.poi;
/** Vật cản tròn (cây, đá, thùng…). world/ đẩy thêm khi bày đồ; rig/player và sim/boat đọc. */
export const OBSTACLES: { x: number; z: number; r: number }[] = [];
/** Đổi đảo: mọi thứ dựng từ địa hình (world, school) phải dựng lại sau khi gọi. OBSTACLES chỉ còn các điểm chính. */
export function setIsle(id: IsleId): void {
  ISLE = id; cur = ISLES[id]; DECKS = cur.decks; POI = cur.poi; OBSTACLES.length = 0;
  for (const p of Object.values(cur.poi)) if (p.r > 0) OBSTACLES.push({ x: p.x, z: p.z, r: p.r });
}
setIsle('bay');

/** Chạy fn ở đảo `id` rồi trả lại đảo và vật cản cũ: server có nhiều phòng ở nhiều đảo trong một tiến trình. */
export function withIsle<T>(id: IsleId, fn: () => T): T {
  if (id === ISLE) return fn();
  const prev = ISLE, obstacles = OBSTACLES.slice();
  setIsle(id);
  try { return fn(); } finally {
    setIsle(prev);
    OBSTACLES.length = 0;
    OBSTACLES.push(...obstacles);
  }
}

export const coastR = (a: number): number => cur.coast(a);
/** Cao độ mặt đất / đáy biển. */
export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z), d = coastR(Math.atan2(z, x)) - r; // >0 trong đất
  const bump = 0.18 * Math.sin(x * 0.55 + 1.3) * Math.cos(z * 0.48) + 0.08 * Math.sin(x * 1.3 - z * 1.1);
  if (d <= 0) {
    const s = -d; // thềm nông tới 7 m rồi dốc xuống vực
    return Math.max(-11, -0.16 * s - 0.05 * s * smooth(0, 6, s) - 7.5 * smooth(8, 20, s) + bump * smooth(0, 5, s) * 2);
  }
  return 1.0 * smooth(0, 5, d) + 0.9 * smooth(5.5, 8, d) + bump * smooth(2, 7, d) + cur.hill(x, z) * smooth(3, 9, d);
}
/** Độ sâu nước, dương; 0 trên cạn. */
export const depthAt = (x: number, z: number): number => Math.max(0, -heightAt(x, z));
export function groundAt(x: number, z: number): number {
  let y = heightAt(x, z);
  for (const k of DECKS) if (x >= k.x0 && x <= k.x1 && z >= k.z0 && z <= k.z1) y = Math.max(y, k.y);
  return y;
}
export const onDeck = (x: number, z: number): boolean => DECKS.some((k) => x >= k.x0 && x <= k.x1 && z >= k.z0 && z <= k.z1);

/** Sóng: sóng lừng dài, ba sóng gió và một lớp gợn. world/water.ts sinh shader từ đúng danh sách này (sát bờ shader tự giảm thêm). */
// nước sâu: omega = căn(g k) nên sóng dài chạy nhanh hơn; nhân 0,5 cho hiền. Làm tròn theo chu kỳ 3600 s vì giờ của shader quấn vòng ở đó.
const wave = (ax: number, az: number, a: number) => ({ ax, az, a, s: (Math.round((Math.sqrt(9.81 * Math.hypot(ax, az)) * 0.5 * 3600) / (2 * Math.PI)) * 2 * Math.PI) / 3600 });
export const WAVES = [
  wave(0.15, 0.11, 0.05), wave(0.32, 0.21, 0.065), wave(-0.18, 0.43, 0.042), wave(0.71, -0.52, 0.02), wave(-1.5, 1, 0.008),
];
/** Hệ số biên độ theo gió, một chỗ duy nhất cho cả JS lẫn shader: lặng 0,6; thường 1; bão khoảng 2 (người trên sàn y = 1 vẫn khô). */
export const SEA_STATE = { amp: 1 };
export function setSea(wind: number): void { SEA_STATE.amp = wind < 0.2 ? 0.6 + 2 * wind : 1 + (wind - 0.2) * 1.25; }
/** đỉnh nhọn hơn đáy: thêm bậc hai làm ngọn cao 1,2 lần, lòng sóng nông 0,8 lần, trung bình vẫn 0 */
const crest = (q: number) => Math.sin(q) - 0.2 * Math.cos(2 * q);
export const waveY = (x: number, z: number, t: number): number => SEA_STATE.amp * WAVES.reduce((y, w) => y + w.a * crest(x * w.ax + z * w.az + t * w.s), 0);
