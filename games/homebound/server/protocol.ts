// Kiểm tra và kẹp gói tin riêng của Đường Về (tin chung do core đọc). Không bao giờ ném lỗi.
import { clamp, wrap } from '@hub/core/math.ts';
import { isObj, num } from '@hub/core/server/validate.ts';
import type { Obj } from '@hub/core/server/validate.ts';
import type { ClientMsg, Input } from '../shared/types.ts';

function input(v: unknown): Input | null {
  if (!isObj(v) || !num(v.q) || !num(v.mx) || !num(v.mz) || !num(v.yaw)) return null;
  return {
    q: clamp(Math.floor(v.q), 0, Number.MAX_SAFE_INTEGER), b: num(v.b) ? v.b & 31 : 0,
    mx: clamp(v.mx, -1, 1), mz: clamp(v.mz, -1, 1), yaw: Math.abs(v.yaw) > 1e4 ? 0 : wrapKeep(v.yaw),
    pit: num(v.pit) ? clamp(v.pit, -1.5, 1.5) : 0, v: num(v.v) ? v.v : 0,
  };
}
/** góc đã gọn thì giữ nguyên từng bit, để client đoán khớp */
const wrapKeep = (a: number) => (Math.abs(a) <= Math.PI ? a : wrap(a));

export function parseGame(m: Obj): ClientMsg | null {
  switch (m.t) {
    case 'in': return Array.isArray(m.i) ? { t: 'in', i: m.i.slice(0, 32).map(input).filter((x): x is Input => !!x) } : null;
    case 'again': return { t: 'again' };
    default: return null;
  }
}
