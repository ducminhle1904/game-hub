// Chữ tiếng Việt dùng chung.
import { ABILITIES, HUNTER_ABILITIES, PROP_ABILITIES, WEAPONS } from '../../../shared/config.ts';
import type { Ability, Mode, Phase, RoomSettings, Team } from '../../../shared/types.ts';

/** khớp với client/src/controls.ts và main.ts; phím kỹ năng lấy từ ABILITIES */
const MOVE_KEYS: [string, string][] = [['W A S D', 'Di chuyển'], ['Shift', 'Bấm: lướt · giữ: chạy nhanh'], ['Space', 'Nhảy (nhảy đôi)'], ['E', 'Dùng cửa, đèn, công tắc…']];
export const KEYS: Record<'prop' | 'hunter', [string, string][]> = {
  prop: [...MOVE_KEYS, ['Z', 'Khoá hướng; lăn chuột để xoay']],
  hunter: [...MOVE_KEYS, ['Chuột trái', 'Bắn'], ['R', 'Nạp đạn'], ['1 – 4', 'Đổi vũ khí']],
};
export const COMMON_KEYS = 'Giữ T bánh xe khiêu khích · Giữ chuột phải kéo để xoay camera · Lăn chuột phóng to/thu nhỏ · Enter trò chuyện · Tab bảng điểm · Esc tạm dừng';
/** Bản chạm: cột đầu là tên icon trên nút, hoặc chữ nếu không có icon. */
const TOUCH_MOVE: [string, string][] = [['Nửa trái', 'Đặt ngón rồi kéo để đi, đẩy hết cỡ để chạy nhanh'], ['dash', 'Lướt'], ['jump', 'Nhảy (nhảy đôi)'], ['hand', 'Dùng cửa, đèn, công tắc… khi ở gần']];
export const TOUCH_KEYS: typeof KEYS = {
  prop: [...TOUCH_MOVE, ['Nửa phải', 'Kéo để xoay camera'], ['lock', 'Khoá hướng, rồi xoay từng nấc bằng hai nút mũi tên']],
  hunter: [...TOUCH_MOVE, ['Nửa phải', 'Kéo để dời tâm ngắm'], ['hunter', 'Bắn; giữ để bắn liên tục, kéo ngay trên nút để ngắm'], ['reload', 'Nạp đạn'], ['bow', 'Chạm ô vũ khí để đổi'], ['Hai ngón', 'Xoay camera']],
};
export const TOUCH_COMMON = 'Chụm hai ngón để phóng to/thu nhỏ. Hàng nút góc trên: tạm dừng, bảng điểm, trò chuyện, biểu cảm.';
const TOUCH_DESC: Partial<Record<Ability, string>> = { morph: 'Chạm vào món đồ gần bạn', flash: 'Làm choáng thợ săn quanh điểm rơi. Giữ và kéo để chọn hướng ném' };
export const touchAbilities = (team: 'prop' | 'hunter'): [string, string][] =>
  (team === 'prop' ? (['morph', ...PROP_ABILITIES] as Ability[]) : HUNTER_ABILITIES).map((id) => [id, `${ABILITIES[id].name}: ${TOUCH_DESC[id] ?? ABILITIES[id].desc}`]);
export const abilityKeys = (team: 'prop' | 'hunter'): [string, string][] => {
  const list: Ability[] = team === 'prop' ? ['morph', ...PROP_ABILITIES] : HUNTER_ABILITIES;
  return list.map((id) => [ABILITIES[id].key, `${ABILITIES[id].name}: ${ABILITIES[id].desc}`]);
};
export const TEAM: Record<Team, string> = { prop: 'Đồ vật', hunter: 'Thợ săn', spec: 'Khán giả' };
export const PHASE: Record<Phase, string> = { lobby: 'Phòng chờ', hide: 'Trốn đi!', hunt: 'Truy lùng', roundEnd: 'Hết vòng', matchEnd: 'Kết thúc trận' };
export const MODE: Record<Mode, [string, string]> = {
  classic: ['Cổ điển', 'Đồ vật trốn, thợ săn tìm; mỗi vòng đổi vai.'],
  infection: ['Lây nhiễm', 'Prop bị hạ sẽ gia nhập phe thợ săn.'],
  chaos: ['Hỗn loạn', 'Đồ vật bị xáo hình bất ngờ giữa trận.'],
};
/** Bị hạ vì gì: mã `how` trong sự kiện `kill` của server → chữ ở dòng hạ gục. tests/labels.test.ts dò mã mới trong server/. */
const HOW: Record<string, string> = {
  ...Object.fromEntries(WEAPONS.map((w) => [w.id, w.name])),
  ...Object.fromEntries((['grenade', 'flash', 'trap', 'hammer'] as const).map((k) => [k, ABILITIES[k].name])),
  barrel: 'Thùng nổ', mover: 'Bị tông', zone: 'Vùng nguy hiểm', penalty: 'Bắn nhầm đồ thật',
};
export const killName = (how: string): string => HOW[how] ?? 'Tai nạn';
export const SKINS = ['Hiệp sĩ', 'Chiến binh', 'Pháp sư', 'Đạo tặc', 'Áo choàng'];
export const TIPS = [
  'Đứng cạnh đồ cùng loại thì khó bị phát hiện hơn.',
  'Khoá tư thế để đứng im và khớp với đồ xung quanh.',
  'Thợ săn bắn nhầm đồ thật sẽ mất máu.',
  'Mồi nhử trông giống hệt bạn, đặt ở lối đi đông người.',
  'Khiêu khích được thưởng điểm, nhưng cũng lộ vị trí.',
  'Nghe tiếng huýt sáo để lần theo đồ vật đang trốn.',
  'Lựu đạn không bị phạt máu, dùng cho đống đồ khả nghi.',
];

type NumKey = Exclude<keyof RoomSettings, 'map' | 'mode'>;
export const SETTINGS: { k: NumKey; label: string; min: number; max: number; step: number; fmt: (v: number) => string }[] = [
  { k: 'rounds', label: 'Số vòng', min: 1, max: 12, step: 1, fmt: (v) => `${v}` },
  { k: 'hideTime', label: 'Thời gian trốn', min: 10, max: 60, step: 5, fmt: (v) => `${v} giây` },
  { k: 'huntTime', label: 'Thời gian săn', min: 60, max: 420, step: 30, fmt: (v) => `${v} giây` },
  { k: 'whistle', label: 'Huýt sáo mỗi', min: 10, max: 60, step: 5, fmt: (v) => `${v} giây` },
  { k: 'morphs', label: 'Lượt biến hình', min: 0, max: 20, step: 1, fmt: (v) => (v ? `${v}` : 'Không hạn') },
  { k: 'penalty', label: 'Phạt bắn nhầm', min: 0, max: 30, step: 2, fmt: (v) => `${v} máu` },
  { k: 'hunters', label: 'Số thợ săn', min: 0, max: 6, step: 1, fmt: (v) => (v ? `${v}` : 'Tự động') },
  { k: 'fill', label: 'Thêm bot cho đủ', min: 0, max: 12, step: 1, fmt: (v) => (v ? `${v} người` : 'Không') },
  { k: 'botLevel', label: 'Trình độ bot', min: 0, max: 2, step: 1, fmt: (v) => ['Dễ', 'Vừa', 'Khó'][v] },
];
