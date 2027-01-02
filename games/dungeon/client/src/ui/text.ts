// Chữ và bảng tra dùng chung cho các màn.
import type { ClassId, Elem, Slot } from '../../../shared/types.ts';

export const SLOTS: Slot[] = ['a', 'b', 'q', 'r'];
export const SLOT_KEY: Record<Slot, string> = { a: 'Chuột trái', b: 'Chuột phải', q: 'Q', r: 'R' };
export const ELEM_NAME: Record<Elem, string> = { fire: 'Lửa', ice: 'Băng', shock: 'Sét' };
export const LEVEL_NAME = ['Dễ', 'Vừa', 'Khó'] as const;
/** câu báo ở sảnh khi `MEND_HARD` có hiệu lực, không thì rỗng */
export const mendNote = (level: number, players: readonly { cls: ClassId }[]): string => (level === 2 && players.length > 1 && players.some((p) => p.cls === 'healer') ? 'Mức Khó khi đi nhóm: Asclepius hồi máu yếu hơn' : '');
export const KEYS: [string, string][] = [
  ['WASD', 'Di chuyển'], ['Chuột trái', 'Đánh thường'], ['Chuột phải', 'Chiêu phụ'], ['Q', 'Chiêu'], ['R', 'Tuyệt chiêu'],
  ['Space, Shift', 'Lướt'], ['E', 'Tương tác, cứu đồng đội'], ['G', 'Đánh dấu cho đồng đội'], ['T', 'Biểu cảm (giữ)'],
  ['Kéo chuột giữa, Z, C', 'Xoay camera'], ['Enter', 'Nhắn tin'], ['Esc', 'Tạm dừng'],
];
/** combo giữa hai class; chỉ hiện khi trong đội đủ cả hai. Sảnh lấy ba dòng khớp đầu tiên, nên dòng đáng nhất đứng trước. */
export const COMBOS: { need: ClassId[]; name: string; how: string }[] = [
  { need: ['medusa', 'orpheus'], name: 'Ngân Vỡ', how: 'Medusa hoá đá quái, nốt nhạc Orpheus làm vỡ tung.' },
  { need: ['medusa', 'mage'], name: 'Nổ Nọc', how: 'Medusa cắn để lại nọc, Medea đốt lửa cho nổ.' },
  { need: ['medusa', 'archer'], name: 'Nổ Nọc', how: 'Medusa gieo nọc, Atalanta bắn tên cho nổ.' },
  { need: ['orpheus', 'mage'], name: 'Dẫn Dây', how: 'Sông Lethe trói quái chung dây, Medea giật sét.' },
  { need: ['orpheus', 'archer'], name: 'Dẫn Dây', how: 'Sông Lethe trói quái, Atalanta bắn lan cả dây.' },
  { need: ['odysseus', 'mage'], name: 'Dẫn Dây', how: 'Bẫy Odysseus trói quái, Medea giật sét cả đám.' },
  { need: ['odysseus', 'archer'], name: 'Dẫn Dây', how: 'Quái dính bẫy chung dây, Atalanta bắn một con.' },
  { need: ['heracles', 'archer'], name: 'Đập Rơi', how: 'Heracles hất quái lên, Atalanta bắn rơi xuống.' },
  { need: ['heracles', 'warrior'], name: 'Đập Rơi', how: 'Heracles hất quái lên, Achilles Húc Khiên đập xuống.' },
  { need: ['medusa', 'heracles'], name: 'Ném tượng', how: 'Tháo Khăn để lại tượng, Heracles nhấc lên ném.' },
  { need: ['circe', 'orpheus'], name: 'Thú theo nhịp', how: 'Nhịp đàn thứ tư giục bầy thú cắn thêm.' },
  { need: ['healer', 'mage'], name: 'Đóng băng & Lan sét', how: 'Asclepius làm ướt quái, Medea phóng băng hoặc sét.' },
  { need: ['warrior', 'mage'], name: 'Vỡ tan', how: 'Medea đóng băng quái, Achilles giáng đòn nặng đập vỡ.' },
  { need: ['archer', 'warrior'], name: 'Chí mạng', how: 'Atalanta đánh dấu Máu Đầu, Achilles Húc Khiên kích nổ.' },
  { need: ['healer', 'warrior'], name: 'Lá chắn suối', how: 'Achilles ghìm quái trong Suối Epidaurus, cả nhóm nấp sau khiên.' },
  { need: ['healer', 'archer'], name: 'Trụ vững', how: 'Asclepius nối Dây Rắn hồi máu, Atalanta yên tâm trút tên.' },
  { need: ['orpheus', 'warrior'], name: 'Đánh thức', how: 'Orpheus dẫn sông ru quái ngủ, Achilles Húc Khiên đánh thức để chí mạng.' },
  { need: ['orpheus', 'heracles'], name: 'Đánh thức', how: 'Orpheus dẫn sông ru quái ngủ, Heracles Chẻ Núi đánh thức để chí mạng.' },
  { need: ['medusa', 'warrior'], name: 'Đập tượng', how: 'Medusa hoá đá quái, Achilles đập tan tượng.' },
  { need: ['medusa', 'heracles'], name: 'Đập tượng', how: 'Medusa hoá đá quái, Heracles đập tan tượng.' },
  { need: ['circe', 'warrior'], name: 'Săn lợn', how: 'Circe biến quái thành lợn, Achilles Húc Khiên để chí mạng.' },
  { need: ['circe', 'heracles'], name: 'Săn lợn', how: 'Circe biến quái thành lợn, Heracles Chẻ Núi để chí mạng.' },
  { need: ['circe', 'mage'], name: 'Rượu đóng băng', how: 'Circe đổ rượu làm ướt quái, Medea phóng băng hoặc sét.' },
  { need: ['odysseus', 'mage'], name: 'Bùng cháy', how: 'Odysseus ném dầu, Medea châm lửa.' },
];
