// Tướng nào phải có model: hàm thuần, thêm tướng mới không phải sửa.
import { CLASS_IDS } from '../../../shared/config.ts';
import type { ClassId } from '../../../shared/types.ts';

/** đồ chiêu đi kèm tướng (file trong /models/dungeon), chỉ tải khi phòng có người đó */
export const PROPS: Partial<Record<ClassId, string>> = { odysseus: 'odysseus_props', circe: 'circe_beasts' };
export const propsFor = (classes: readonly ClassId[]): string[] => [...new Set(classes.flatMap((c) => PROPS[c] ?? []))];
/** bốn chỗ quanh lửa ở menu, theo thứ tự chỗ; chỗ đầu là của "mình" */
export const HOME: readonly ClassId[] = ['warrior', 'mage', 'healer', 'archer'];
/** menu: bốn tướng ngồi quanh lửa; tướng chọn lần trước không có trong bốn thì thế chỗ đầu */
export function menuCast(last: string | null): ClassId[] {
  const c = last as ClassId;
  return CLASS_IDS.includes(c) && !HOME.includes(c) ? [c, ...HOME.slice(1)] : [...HOME];
}
/** trong trận: đúng các tướng đang có trong phòng */
export const roomCast = (players: readonly { cls: ClassId }[]): ClassId[] => [...new Set(players.map((p) => p.cls))];
