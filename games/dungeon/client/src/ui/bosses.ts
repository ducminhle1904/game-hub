// Lời và hình của từng trùm: thông báo giữa màn, ghi chú khiên, vạch chuyển đoạn trên thanh máu.
import { BOSS, FOX, LANTERN, TIDE, TIGER, TREANT } from '../../../shared/config.ts';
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
  keeper: {
    face: 'keeper', intro: 'Kẻ đã rung chuông bắt người suốt đường xuống',
    phases: { 2: { say: ['Hắn chia bóng', 'Chỉ kẻ thật mới đổ bóng dưới ánh đèn'] }, 3: { say: ['Đòi đèn', 'Hắn săn người cầm đèn'] } },
    dead: ['Kẻ Dắt Hồn tan theo sương', 'Chuông im, đường về đã sáng'], immune: 'Mang đèn lại gần: ngoài ánh đèn hắn không mất máu', marks: LANTERN.keeper.phases,
  },
  turtle: {
    face: 'turtle', intro: 'Mai đá chắn trước, lưng hở',
    phases: { 2: { say: ['Bệ giữa chìm xuống', 'Nấp sau cột hay lên bệ góc khi sóng quét'] } },
    dead: ['Cụ Rùa chìm xuống đáy', 'Nước rút hết'], immune: '', marks: [TIDE.turtle.phase],
  },
  tiger: {
    face: 'tiger', intro: 'Chúa rừng bị khúc xương hành hạ',
    phases: { 2: { say: ['Ma Trành dẫn lối', 'Ngắt kẻ đang chỉ tay trước khi cọp vồ'] }, 3: { say: ['Cùng đường', 'Né hai cú vồ liền rồi đánh lúc nó thở dốc'] } },
    dead: ['Ông Ba Mươi quỵ xuống', 'Rừng nín thở'], immune: '', marks: TIGER.phases,
  },
  treant: {
    face: 'treant', intro: 'Mỗi năm một người. Năm nay các ngươi tới sớm.',
    phases: { 2: { say: ['Khắc nhập', 'Gõ tre cho quả gỗ dội ngược vào thân'] }, 3: { say: ['Nước lên', 'Lái mũi cọc thẳng vào tim'] } },
    dead: ['Mộc Tinh đổ xuống', 'Cây đổ, mưa tạnh'], immune: '', marks: TREANT.phases,
  },
  // TẠM: mặt, chờ ô icon của Hồ Tinh
  fox: {
    face: 'tiger', intro: 'Người áo trắng hát hay nhất đêm hội',
    phases: { 2: { say: ['Rước dâu', 'Đẩy kiệu tới bệ, nó tham thì sẽ nhảy xuống'] }, 3: { say: ['Hiện nguyên hình', 'Dụ nó vào khói lư hương'] } },
    dead: ['Hồ Tinh bỏ chạy', 'Nước tràn vào hang'], immune: '', marks: FOX.phases,
  },
};
