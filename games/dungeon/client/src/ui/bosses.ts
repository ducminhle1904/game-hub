// Lời và hình của từng trùm: thông báo giữa màn, ghi chú khiên, vạch chuyển đoạn trên thanh máu.
import { BOSS, TIDE } from '../../../shared/config.ts';
import type { EnemyKind } from '../../../shared/types.ts';

type Say = [title: string, sub: string];
export interface BossUi {
  /** tên ô icon */ face: string; /** dòng dưới tên lúc ra mắt */ intro: string;
  /** theo đoạn; dark = phòng tối đi */ phases: Record<number, { say: Say; dark?: boolean }>;
  split?: Say; dead: Say; /** ghi chú khi trùm đang bất khả xâm phạm */ immune: string; /** mốc máu chuyển đoạn, 0..1 */ marks: readonly number[];
}
export const BOSS_UI: Partial<Record<EnemyKind, BossUi>> = {
  king: {
    face: 'king', intro: 'Chủ nhân của ngai xương',
    phases: { 2: { say: ['Bóng tối phủ xuống', 'Thắp chậu than để phá khiên'], dark: true }, 3: { say: ['Vua Xương nổi giận', 'Tản ra và giữ khoảng cách'] } },
    split: ['Vua rã xương', 'Phá mọi đống gần như cùng lúc'], dead: ['Vua Xương gục ngã', 'Ngai xương im tiếng'],
    immune: 'Khiên bóng tối: thắp chậu than', marks: BOSS.phases,
  },
  turtle: {
    face: 'king', intro: 'Mai đá chắn trước, lưng hở',
    phases: { 2: { say: ['Bệ giữa chìm xuống', 'Nấp sau cột hay lên bệ góc khi sóng quét'] } },
    dead: ['Cụ Rùa chìm xuống đáy', 'Nước rút hết'], immune: '', marks: [TIDE.turtle.phase],
  },
};
