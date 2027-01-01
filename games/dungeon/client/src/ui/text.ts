// Chữ và bảng tra dùng chung cho các màn.
import type { ClassId, Elem, Slot } from '../../../shared/types.ts';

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
  { need: ['healer', 'mage'], name: 'Đóng băng, giật dây', how: 'Asclepius làm ướt, Medea gọi băng hoặc sét.' },
  { need: ['warrior', 'mage'], name: 'Vỡ vụn', how: 'Medea đóng băng, Achilles đập vỡ.' },
  { need: ['archer', 'mage'], name: 'Bùng cháy', how: 'Atalanta đổ dầu, Medea châm lửa.' },
  { need: ['archer', 'warrior'], name: 'Chí mạng', how: 'Atalanta đánh Máu đầu, Achilles húc khiên.' },
  { need: ['healer', 'warrior'], name: 'Lá chắn suối', how: 'Achilles giữ quái trong Suối Epidaurus, cả nhóm đứng sau.' },
  { need: ['healer', 'archer'], name: 'Trụ vững', how: 'Asclepius giữ Dây rắn, Atalanta trút tên.' },
  { need: ['orpheus', 'warrior'], name: 'Đánh thức', how: 'Orpheus ru ngủ, Achilles húc khiên đánh thức: chí mạng.' },
  { need: ['orpheus', 'heracles'], name: 'Đánh thức', how: 'Orpheus ru ngủ, Heracles bổ chùy đánh thức: chí mạng.' },
  { need: ['medusa', 'warrior'], name: 'Đập tượng', how: 'Medusa hoá đá, Achilles đập vỡ.' },
  { need: ['medusa', 'heracles'], name: 'Đập tượng', how: 'Medusa hoá đá, Heracles đập vỡ.' },
];
