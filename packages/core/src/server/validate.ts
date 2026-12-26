// Kiểm tra và kẹp giá trị gói tin từ client. Không bao giờ ném lỗi.
import { clamp } from '../math.ts';
import type { CommonClientMsg } from '../net/protocol.ts';

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
export const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const int = (v: unknown, a: number, b: number): number | null => (num(v) ? clamp(Math.round(v), a, b) : null);

export const cleanText = (v: unknown, max: number): string =>
  typeof v === 'string' ? [...v.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()].slice(0, max).join('') : '';

/** Tin chung. undefined = không phải tin chung (để game đọc), null = tin chung nhưng hỏng. Cài đặt để nguyên, game tự kẹp. */
export function parseCommon(m: Obj): CommonClientMsg | null | undefined {
  switch (m.t) {
    case 'hello': case 'profile': {
      const who = { name: cleanText(m.name, 16), skin: int(m.skin, 0, 15) ?? 0 };
      const token = typeof m.token === 'string' && /^[\w-]{16,64}$/.test(m.token) ? m.token : undefined;
      return m.t === 'hello' && token ? { t: m.t, ...who, token } : { t: m.t, ...who };
    }
    case 'rooms': case 'leave': case 'start': case 'stop': return { t: m.t };
    case 'create': return { t: 'create', settings: isObj(m.settings) ? m.settings : {} };
    case 'join': return typeof m.code === 'string' ? { t: 'join', code: m.code.slice(0, 8).toUpperCase() } : null;
    case 'settings': return isObj(m.settings) ? { t: 'settings', settings: m.settings } : null;
    case 'ready': return { t: 'ready', on: m.on === true };
    case 'kick': { const id = int(m.id, 0, 1e9); return id === null ? null : { t: 'kick', id }; }
    case 'chat': { const text = cleanText(m.text, 200); return text ? { t: 'chat', text } : null; }
    case 'ping': {
      if (!num(m.c)) return null;
      const r = int(m.r, 0, 9999);
      return { t: 'ping', c: m.c, ...(r !== null && { r }), ...(m.bg === true && { bg: true }) };
    }
    default: return undefined;
  }
}
