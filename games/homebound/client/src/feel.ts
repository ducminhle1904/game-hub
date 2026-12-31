// Khoảnh khắc lớn: camera, ánh chớp, sóng ép, nhạc lùi của mỗi cú. Thang độ mạnh chung ghi ở `packages/core/CLAUDE.md`.
import type { Moment } from '@hub/core/juice.ts';
import { bendPoint } from './render/bend.ts';

export const MOMENTS = {
  /** súng của mình, dir là `RECOIL`. Không lệch đường đạn vì camera thật không đổi */
  shot: { kick: 0.004, punch: 0.004, flash: { color: 0x5ff0e0, power: 10, r: 3, sec: 0.07 } },
  /** súng đồng đội */
  shotFar: { flash: { color: 0x5ff0e0, power: 8, r: 3, sec: 0.07 } },
  hurt: { shake: [0.007, 0.28], kick: 0.012, duck: [0.7, 0.2] },
  strain: { shake: [0.004, 0.25] },
  /** ban ngày cỏ sáng bắt chớp rất mạnh: lớn hơn mức này là quái đổi màu, mũi tên báo đòn nhạt đi */
  boom: { flash: { color: 0xff8a30, power: 30, r: 12, sec: 0.25, up: 0.6 }, shake: [0.015, 0.4], kick: 0.01, punch: 0.018, wave: [5, 0.35, 0.012], duck: [0.45, 0.4], range: 24 },
  /** Mẹ Gai giậm, bắn lúc chạm đất */
  slam: { shake: [0.016, 0.5], kick: 0.012, punch: 0.015, wave: [6, 0.45, 0.012], duck: [0.4, 0.5], range: 16 },
  /** Mẹ Gai vỡ xác */
  wreck: { flash: { color: 0xfff0b0, power: 42, r: 15, sec: 0.35, up: 1.4 }, shake: [0.014, 0.6], punch: 0.03, wave: [6, 0.5, 0.012], duck: [0.25, 1.2], range: 34 },
  /** lắp phần tàu, lõi về trại */
  dock: { flash: { color: 0x6ff5dc, power: 45, r: 16, sec: 0.6, up: 1 }, wave: [9, 0.7, 0.006], duck: [0.5, 0.8] },
} satisfies Record<string, Moment>;
export type MomentName = keyof typeof MOMENTS;

/** Chỗ điểm đó hiện trên hình (thế giới uốn cong lúc vẽ): chớp và sóng phải đặt ở đây. Trả bản sao. */
export const bent = (p: { x: number; y: number; z: number }, cam: { x: number; z: number }) => bendPoint({ x: p.x, y: p.y, z: p.z }, cam);
