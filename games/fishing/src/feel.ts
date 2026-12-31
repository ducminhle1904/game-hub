// Bảng khoảnh khắc của Câu Cá. Thang độ mạnh chung: packages/core/CLAUDE.md, mục Khoảnh khắc.
// Không khai `duck`: nhạc lùi đi theo tiếng (bảng DUCK ở audio/index.ts).
import type { Moment } from '@hub/core/juice.ts';

export const MOMENTS = {
  bite: { punch: 0.03 },
  /** giật dính cá; dir là từ mình tới cá: camera bị kéo chúi về phía nó */
  hook: { punch: 0.045, shake: [0.006, 0.25], kick: 0.01 },
  /** cá huyền thoại, hoặc trùm, cắn câu: bắn thay cho `hook` chứ không chồng, vì hai `punch` trái dấu triệt tiêu nhau */
  legend: { shake: [0.014, 0.7], punch: -0.03, kick: 0.01 },
  /** đứt dây, sổng cá; dir là từ cá về mình: bật ngửa ra sau */
  snap: { shake: [0.008, 0.3], kick: 0.014 },
  /** cá nổi giận sang hiệp mới */
  phase: { shake: [0.014, 0.5], punch: 0.02, wave: [6, 0.6, 0.01] },
  /** trùm lao trúng; người khác bị trúng thì k 0,4 */
  lunge: { shake: [0.016, 0.5], kick: 0.012, wave: [3.5, 0.4, 0.012] },
  /** cá vọt khỏi nước rồi về tới tay, k = 0.25 + độ đáng ăn mừng * 0.6 */
  land: { shake: [0.01, 0.35], punch: 0.02 },
  /** hạ cá huyền thoại, hạ trùm: at là chỗ cá vọt lên */
  triumph: { flash: { color: 0xffe2a0, power: 85, r: 18, sec: 0.7, up: 1 }, shake: [0.021, 0.8], punch: 0.035, wave: [8, 0.7, 0.012] },
} satisfies Record<string, Moment>;
export type MomentName = keyof typeof MOMENTS;
