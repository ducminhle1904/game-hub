// Việc làm được bằng phím E (nút `act` trên tay cầm) quanh một người. Dùng chung cho bàn phím và điện thoại.
import { SLEEP, USE_RANGE } from '../../shared/config.ts';
import { useRank } from '../../shared/lantern.ts';
import { LAMP } from './render/stage-lantern.ts';
import { ROW_NAME } from '../../shared/bamboo.ts';
import { PF } from '../../shared/types.ts';
import type { ObjDef, SnapPlayer, V2 } from '../../shared/types.ts';

const USE_TEXT: Partial<Record<ObjDef['kind'], string>> = { crate: 'Khiêng thùng', oil: 'Khiêng bình dầu', barrel: 'Khiêng thùng nổ', mirror: 'Xoay gương', turn: 'Xoay mâm đá', lever: 'Gạt cần', censer: 'Đánh lư hương', burrow: 'Lỗ nhỏ, chỉ gà mới chui lọt', brazier: 'Thắp chậu than', candle: 'Dập nến', lantern: 'Khiêng đèn', cloth: 'Đeo Khăn Bịt Mắt', glass: 'Chạm vào gương', chest: 'Mở rương', camp: 'Nghỉ bên lửa', stairs: 'Xuống tầng dưới', pylon: 'Kích Trụ Sấm', valve: 'Xoay van', key: 'Giữ để trộm chìa khoá', bone: 'Giữ để rút xương cứu cọp: nó sẽ mở hang có rương tim', blade: 'Giữ để kết liễu cọp: cả nhóm có Nanh Cọp, đánh đau hơn', stalk: 'Gõ tre', drum: 'Đánh trống hội', idol: 'Khiêng tượng đá' };
const usable = (o: ObjDef) => !!USE_TEXT[o.kind] && (o.kind === 'stairs' ? o.st === 1 : o.kind === 'mirror' ? true : o.kind === 'candle' ? o.st === 1 : o.kind === 'glass' ? o.st !== 2 : o.kind === 'pylon' || o.kind === 'drum' ? o.st === 1 : o.kind === 'censer' ? o.st === 0 : o.kind === 'stalk' ? o.st !== 0 : o.kind === 'valve' ? true : o.kind === 'lantern' ? o.st !== 1 : o.st === 0);

/** gốc tre đang hồi: phòng → giây còn lại và tổng giây; lớp vẽ tre giữ, main nối vào */
export const REST: { of: (room: number) => { left: number; total: number } | null } = { of: () => null };
/** cổng xuống tầng đang chờ cảnh món nợ: giây còn lại và tổng giây; main nối vào */
export const GATE: { wait: () => { left: number; total: number } | null } = { wait: () => null };
/** phòng câu đố mâm đá của tầng; `turn` ở phòng khác là cọc chỉ đường */
export const TURNS = { puzzle: -1 };
export interface Use { text: string; /** đang chờ hồi, giây */ wait?: { left: number; total: number }; /** 0..1 tiến độ giữ */ hold: number; /** món đang ở gần, để viền sáng */ obj: ObjDef | null }
export function findUse(s: SnapPlayer, p: V2, mates: Iterable<SnapPlayer>, objs: Iterable<ObjDef>, nameOf: (id: number) => string): Use | null {
  if (s.st & (PF.DOWN | PF.GHOST | PF.STUCK | PF.HEN)) return null;
  let out: Use | null = null;
  for (const q of mates) if (q.id !== s.id && q.st & PF.DOWN && Math.hypot(q.x - p.x, q.z - p.z) < USE_RANGE) out = { text: `Giữ để cứu ${nameOf(q.id)}`, hold: q.up ?? 0, obj: null };
  if (out) return out;
  if (s.carry === 'lantern') for (const o of objs) if (o.kind === 'hook' && Math.hypot(o.x - p.x, o.z - p.z) < USE_RANGE) return { text: o.v ? 'Đặt đèn lên bàn thờ' : 'Treo đèn lên cột', hold: 0, obj: o };
  if (s.carry) return { text: 'Đặt xuống · chuột trái để ném', hold: 0, obj: null };
  let near: ObjDef | null = null, bd = Infinity;
  for (const o of objs) { const d = Math.hypot(o.x - p.x, o.z - p.z), k = useRank(o.kind, d, LAMP.on); if (d < USE_RANGE && k < bd && usable(o) && (o.kind !== 'key' || d <= SLEEP.steal.range)) { bd = k; near = o; } }
  if (near?.kind === 'stalk') { const wait = near.st === 3 ? REST.of(near.room) ?? { left: 0, total: 1 } : undefined; return { text: `Gõ tre ${ROW_NAME[near.v]}`, hold: 0, obj: near, ...(wait && { wait }) }; }
  if (near?.kind === 'stairs') { const wait = GATE.wait(); return { text: USE_TEXT.stairs!, hold: 0, obj: near, ...(wait && { wait }) }; }
  if (near?.kind === 'turn' && near.room !== TURNS.puzzle) return { text: near.v ? 'Đổi sang đường tắt' : 'Đổi sang đường vòng', hold: 0, obj: near };
  if (near) return { text: near.kind === 'glass' && near.st === 1 ? `Giữ để kéo ${nameOf(near.v)} ra khỏi gương` : near.kind === 'lantern' && LAMP.r <= 0 ? 'Châm đèn' : USE_TEXT[near.kind]!, hold: near.kind === 'key' || near.kind === 'bone' || near.kind === 'blade' ? near.v / 100 : 0, obj: near };
  return s.st & PF.VEIL ? { text: 'Cởi khăn', hold: 0, obj: null } : null;
}
