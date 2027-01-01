// Bảng khoảnh khắc: muốn chỉnh một cú (rung, chớp, sóng ép, nhạc lùi) thì sửa một dòng ở đây.
import type { Moment } from '@hub/core/juice.ts';

export const MOMENTS = {
  /** đòn nặng, chí mạng trúng quái; của người khác thì k 0,5 */
  heavy: { shake: [0.003, 0.18], kick: 0.004, range: 16 },
  crit: { shake: [0.005, 0.2], kick: 0.006, flash: { color: 0xffc040, power: 18, r: 5, sec: 0.14, up: 1.4 }, range: 16 },
  /** chỉ khi chính mình trúng; k theo sát thương, dir là từ kẻ đánh tới mình */
  hurt: { shake: [0.007, 0.25], kick: 0.011, duck: [0.7, 0.2] },
  /** hồi máu, bùa lợi: chỉ sáng, không rung */
  glow: { flash: { color: 0xffffff, power: 32, r: 9, sec: 0.3, up: 1.6 } },
  /** chiêu và phép, ba cỡ */
  castS: { flash: { color: 0xffffff, power: 32, r: 9, sec: 0.25, up: 1.6 }, shake: [0.002, 0.18], range: 16 },
  castM: { flash: { color: 0xffffff, power: 56, r: 12, sec: 0.4, up: 1.6 }, shake: [0.006, 0.28], range: 20 },
  castL: { flash: { color: 0xffffff, power: 85, r: 16, sec: 0.55, up: 1.6 }, shake: [0.011, 0.4], kick: 0.007, wave: [6, 0.45, 0.009], duck: [0.55, 0.3], range: 24 },
  /** xe rồng Helios xuất phát: không chớp đèn, xe vàng và dải nắng đã đủ sáng, chớp thêm là vượt ngưỡng nháy */
  ride: { shake: [0.012, 0.4], kick: 0.007, punch: 0.015, wave: [5, 0.4, 0.01], duck: [0.5, 0.35], range: 24 },
  /** sét của Zeus: một chớp */
  zeus: { flash: { color: 0xb89bff, power: 60, r: 13, sec: 0.25, up: 2 }, shake: [0.012, 0.3], kick: 0.006, wave: [5, 0.35, 0.009], duck: [0.5, 0.3], range: 24 },
  /** thùng nổ */
  boom: { flash: { color: 0xff7a18, power: 60, r: 13, sec: 0.35, up: 1.2 }, shake: [0.014, 0.4], kick: 0.01, punch: 0.015, wave: [5, 0.35, 0.01], duck: [0.45, 0.35], range: 24 },
  /** đòn vùng của quái chạm đất, r từ 3 trở lên */
  slam: { shake: [0.009, 0.32], kick: 0.006, wave: [4, 0.35, 0.007], range: 20 },
  /** ba cú của trùm: rung mạnh mà ngắn. Rung lâu trên vùng báo kẻ sọc hay tia sáng xoay thì mép sáng tối đảo liên tục, thành nháy */
  bossIn: { flash: { color: 0xa040ff, power: 85, r: 20, sec: 0.9, up: 2 }, shake: [0.012, 0.45], punch: -0.02, wave: [12, 0.8, 0.01], duck: [0.3, 1.2] },
  bossPhase: { flash: { color: 0xa040ff, power: 85, r: 20, sec: 0.7, up: 2 }, shake: [0.015, 0.35], punch: 0.02, wave: [12, 0.7, 0.012], duck: [0.35, 0.9] },
  bossDead: { flash: { color: 0xffe090, power: 75, r: 26, sec: 1, up: 2 }, shake: [0.022, 0.45], punch: 0.035, wave: [14, 0.8, 0.014], duck: [0.2, 1.4] },
} satisfies Record<string, Moment>;
export type MomentName = keyof typeof MOMENTS;

/** Ở trại camera đứng gần: chỉ còn ánh chớp, dịu đi, không rung không méo. */
export const CAMP_MOMENTS = Object.fromEntries(Object.entries(MOMENTS as Record<string, Moment>).map(([k, { flash }]) => [k, { flash: flash && { ...flash, power: flash.power * 0.35 } }])) as Record<MomentName, Moment>;
