// Chữ và bảng tra dùng chung cho các màn.
import type { ClassId, Elem, Slot } from '../../../shared/types.ts';
import type { IconName } from './icons.ts';

export const SKILL_ICON: Record<ClassId, Record<Slot, IconName>> = {
  warrior: { a: 'slash', b: 'shield', q: 'bash', r: 'roar' },
  mage: { a: 'orb', b: 'swap', q: 'ring', r: 'meteor' },
  healer: { a: 'ray', b: 'tether', q: 'spring', r: 'dawn' },
  archer: { a: 'arrow', b: 'oil', q: 'mark', r: 'rain' },
};
export const SLOTS: Slot[] = ['a', 'b', 'q', 'r'];
export const SLOT_KEY: Record<Slot, string> = { a: 'Chuột trái', b: 'Chuột phải', q: 'Q', r: 'R' };
export const ELEM_NAME: Record<Elem, string> = { fire: 'Lửa', ice: 'Băng', shock: 'Sét' };
export const LEVEL_NAME = ['Dễ', 'Vừa', 'Khó'] as const;
export const KEYS: [string, string][] = [
  ['WASD', 'Di chuyển'], ['Chuột trái', 'Đánh thường'], ['Chuột phải', 'Chiêu phụ'], ['Q', 'Chiêu'], ['R', 'Tuyệt chiêu'],
  ['Space, Shift', 'Lướt'], ['E', 'Tương tác, cứu đồng đội'], ['G', 'Đánh dấu cho đồng đội'], ['T', 'Biểu cảm (giữ)'],
  ['Kéo chuột giữa, Z, C', 'Xoay camera'], ['Enter', 'Nhắn tin'], ['Esc', 'Tạm dừng'],
];
/** combo giữa hai class; chỉ hiện khi trong đội đủ cả hai */
export const COMBOS: { need: ClassId[]; name: string; how: string }[] = [
  { need: ['healer', 'mage'], name: 'Đóng băng, giật dây', how: 'Trị liệu làm ướt, Pháp sư gọi băng hoặc sét.' },
  { need: ['warrior', 'mage'], name: 'Vỡ vụn', how: 'Pháp sư đóng băng, Dũng sĩ đập vỡ.' },
  { need: ['archer', 'mage'], name: 'Bùng cháy', how: 'Cung thủ đổ dầu, Pháp sư châm lửa.' },
  { need: ['archer', 'warrior'], name: 'Chí mạng', how: 'Cung thủ đánh dấu, Dũng sĩ húc khiên.' },
  { need: ['healer', 'warrior'], name: 'Lá chắn suối', how: 'Dũng sĩ giữ quái trong suối lành, cả nhóm đứng sau.' },
  { need: ['healer', 'archer'], name: 'Trụ vững', how: 'Trị liệu giữ dây sáng, Cung thủ trút tên.' },
];
