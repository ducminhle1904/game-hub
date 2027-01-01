// Còn bao nhiêu quái phải hạ: snapshot gửi mọi quái của tầng mà không nói con nào của phòng nào.
import type { FloorRoom, SnapEnemy } from '../../shared/types.ts';

/** Quái của phòng đang đánh: bỏ con đứng trong phòng khác (lính mẫu, quái ngủ ở phòng kế, quái của trò tách người). Con đang nhảy từ bờ lên bè không ở phòng nào nên vẫn tính. */
export const foesLeft = (r: FloorRoom, rooms: readonly FloorRoom[], foes: Iterable<SnapEnemy>): number => {
  let n = 0;
  for (const [, , x, z] of foes) if (!rooms.some((q) => q.id !== r.id && x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1)) n++;
  return n;
};
