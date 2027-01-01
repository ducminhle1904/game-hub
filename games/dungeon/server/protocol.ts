// Kiểm tra và kẹp gói tin riêng của Hầm Ngục (tin chung do core đọc). Không bao giờ ném lỗi.
import { clamp } from '@hub/core/math.ts';
import { openChapters } from '../shared/chapters.ts';
import { int, isObj, num, parseCommon } from '@hub/core/server/validate.ts';
import type { Obj } from '@hub/core/server/validate.ts';
import { CLASS_IDS, DEFAULTS, EMOTES } from '../shared/config.ts';
import { isFate } from '../shared/types.ts';
import type { ClientMsg, Input, RoomSettings } from '../shared/types.ts';

const coord = (v: unknown): number => (num(v) ? clamp(v, -1000, 1000) : 0);

function input(v: unknown): Input | null {
  if (!isObj(v) || !num(v.q) || !num(v.mx) || !num(v.mz) || !num(v.yaw)) return null;
  return {
    q: clamp(Math.floor(v.q), 0, Number.MAX_SAFE_INTEGER), b: num(v.b) ? v.b & 255 : 0,
    mx: clamp(v.mx, -1, 1), mz: clamp(v.mz, -1, 1), yaw: Math.abs(v.yaw) > 1e4 ? 0 : v.yaw,
    ax: coord(v.ax), az: coord(v.az),
  };
}
/** Tin cài đặt có thể chỉ mang mức khó hoặc chỉ mang chương. Chương còn ẩn thì coi như không gửi. */
export function sanitizeSettings(s: unknown, base: RoomSettings = DEFAULTS): RoomSettings {
  const l = isObj(s) ? int(s.level, 0, 2) : null;
  const c = isObj(s) ? openChapters().find((x) => x === s.chapter) : undefined;
  return { level: l === null ? base.level : (l as RoomSettings['level']), chapter: c ?? base.chapter };
}
export function parseGame(m: Obj): ClientMsg | null {
  switch (m.t) {
    case 'in': return Array.isArray(m.i) ? { t: 'in', i: m.i.slice(0, 32).map(input).filter((x): x is Input => !!x) } : null;
    case 'cls': { const c = CLASS_IDS.find((x) => x === m.c); return c ? { t: 'cls', c, ...(isFate(m.fate) && { fate: m.fate }) } : null; }
    case 'pick': { const i = int(m.i, 0, 3); return i === null ? null : { t: 'pick', i }; }
    case 'mark': return num(m.x) && num(m.z) ? { t: 'mark', x: coord(m.x), z: coord(m.z), e: int(m.e, 0, 1e9) ?? 0 } : null;
    case 'emote': { const n = int(m.n, 0, EMOTES.length - 1); return n === null ? null : { t: 'emote', n }; }
    case 'again': return { t: 'again' };
    case 'next': return { t: 'next' };
    default: return null;
  }
}
/** Cả tin chung lẫn tin riêng, đúng thứ tự server đọc. */
export function parseRaw(raw: string): ClientMsg | null {
  try {
    const m: unknown = JSON.parse(raw);
    if (!isObj(m)) return null;
    const common = parseCommon(m);
    return common !== undefined ? (common as ClientMsg | null) : parseGame(m);
  } catch { return null; }
}
