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
    face: 'king', intro: 'Kẻ trị vì trên ngai xương ngàn năm',
    phases: { 2: { say: ['Bóng tối phủ xuống', 'Thắp sáng các chậu than để phá khiên'], dark: true }, 3: { say: ['Vua Xương nổi giận', 'Tản ra, đừng đứng gần hắn'] } },
    split: ['Vua Xương rã thành đống', 'Đập nát mọi Đống Xương gần như cùng lúc'], dead: ['Vua Xương gục ngã', 'Ngai xương từ nay bỏ trống'],
    immune: 'Khiên bóng tối: thắp chậu than để phá', marks: BOSS.phases,
  },
  keeper: {
    face: 'keeper', intro: 'Kẻ đã rung chuông bắt người suốt đường xuống',
    phases: { 2: { say: ['Kẻ Dắt Hồn phân thân', 'Chỉ kẻ thật mới đổ bóng dưới ánh đèn'] }, 3: { say: ['Hắn đòi lại đèn', 'Ai cầm đèn, kẻ đó bị săn'] } },
    dead: ['Kẻ Dắt Hồn tan theo sương', 'Chuông im, đường về đã sáng'], immune: 'Mang đèn lại gần: hắn chỉ mất máu trong ánh đèn', marks: LANTERN.keeper.phases,
  },
  turtle: {
    face: 'turtle', intro: 'Lớp mai đá vững như thành, chỉ hở phía sau lưng',
    phases: { 2: { say: ['Bệ giữa chìm xuống', 'Sóng quét tới thì nấp sau cột hoặc leo lên bệ góc'] } },
    dead: ['Cụ Rùa chìm xuống đáy', 'Nước rút, giếng lại lặng yên'], immune: '', marks: [TIDE.turtle.phase],
  },
  tiger: {
    face: 'tiger', intro: 'Chúa rừng hoá dữ vì khúc xương mắc trong họng',
    phases: { 2: { say: ['Ma Trành dẫn lối', 'Chặn kẻ đang chỉ tay trước khi cọp vồ tới'] }, 3: { say: ['Cọp cùng đường', 'Né hai cú vồ liên tiếp, đánh lúc nó thở dốc'] } },
    dead: ['Ông Ba Mươi quỵ xuống', 'Rừng nín thở'], immune: '', marks: TIGER.phases,
  },
  treant: {
    face: 'treant', intro: 'Mỗi năm một người. Năm nay các ngươi tới sớm.',
    phases: { 2: { say: ['Khắc nhập', 'Gõ tre cho quả gỗ dội ngược vào thân cây'] }, 3: { say: ['Nước lên', 'Lái mũi cọc đâm thẳng vào tim nó'] } },
    dead: ['Mộc Tinh đổ xuống', 'Mưa tạnh trên làng tre'], immune: '', marks: TREANT.phases,
  },
  fox: {
    face: 'fox', intro: 'Người áo trắng hát hay nhất đêm hội',
    phases: { 2: { say: ['Rước dâu', 'Đưa kiệu hoa tới bệ, cáo tham ắt phải nhảy xuống'] }, 3: { say: ['Hồ Tinh hiện nguyên hình', 'Dụ cáo sa vào khói lư hương'] } },
    dead: ['Hồ Tinh bỏ chạy', 'Nước đầm ùa vào hang'], immune: '', marks: FOX.phases,
  },
};
