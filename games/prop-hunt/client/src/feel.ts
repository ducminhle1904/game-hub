// Bảng khoảnh khắc của Prop Hunt, thang chung ở packages/core/CLAUDE.md.
// Không khoảnh khắc nào được gắn với chuyện luật đang giấu (đồ thật hay giả, tàng hình, ám đồ).
import type { Moment } from '@hub/core/juice.ts';

export const MOMENTS = {
  /** súng của mình, k theo súng; dir là `RECOIL` */
  shot: { kick: 0.006, shake: [0.002, 0.12], flash: { color: 0xffd890, power: 16, r: 5, sec: 0.07 } },
  /** súng người khác: chỉ chớp đầu nòng, đúng chỗ đang có tia lửa */
  shotFar: { flash: { color: 0xffd890, power: 12, r: 5, sec: 0.07 } },
  hurt: { shake: [0.007, 0.25], kick: 0.011, duck: [0.7, 0.2] },
  dead: { shake: [0.014, 0.5], punch: -0.02, duck: [0.3, 0.9] },
  knock: { shake: [0.01, 0.4], kick: 0.01 },
  /** lựu đạn, thùng nổ; r là bán kính của luật. Chớp nhạt màu và ngắn để viền vòng nổ còn rõ trên sàn gỗ cam */
  boom: { flash: { color: 0xffd9a8, power: 32, r: 12, sec: 0.25, up: 0.6 }, shake: [0.015, 0.4], kick: 0.011, punch: 0.016, wave: [4, 0.35, 0.011], duck: [0.45, 0.35], range: 24 },
  orb: { flash: { color: 0xb78bff, power: 36, r: 9, sec: 0.3, up: 0.4 }, shake: [0.006, 0.25], kick: 0.005, wave: [3, 0.3, 0.006], range: 22 },
  /** bom choáng */
  stun: { flash: { color: 0xffffff, power: 70, r: 18, sec: 0.4, up: 1 }, shake: [0.008, 0.35], wave: [5, 0.4, 0.012], duck: [0.3, 0.6], range: 30 },
} satisfies Record<string, Moment>;
export type MomentName = keyof typeof MOMENTS;
