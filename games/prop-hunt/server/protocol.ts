// Kiểm tra và kẹp giá trị mọi gói tin từ client. Không bao giờ ném lỗi.
import { ABILITIES, DEFAULTS } from '../shared/config.ts';
import type { Ability, Act, ClientMsg, Input, RoomSettings, V3 } from '../shared/types.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const int = (v: unknown, a: number, b: number): number | null => (num(v) ? clamp(Math.round(v), a, b) : null);

export const cleanText = (v: unknown, max: number): string =>
  typeof v === 'string' ? [...v.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()].slice(0, max).join('') : '';

function v3(v: unknown): V3 | null {
  if (!isObj(v) || !num(v.x) || !num(v.y) || !num(v.z)) return null;
  return { x: clamp(v.x, -1000, 1000), y: clamp(v.y, -100, 500), z: clamp(v.z, -1000, 1000) };
}
function input(v: unknown): Input | null {
  if (!isObj(v) || !num(v.q) || !num(v.mx) || !num(v.mz) || !num(v.yaw)) return null;
  return {
    q: clamp(Math.floor(v.q), 0, Number.MAX_SAFE_INTEGER), b: num(v.b) ? v.b & 7 : 0,
    mx: clamp(v.mx, -1, 1), mz: clamp(v.mz, -1, 1), yaw: Math.abs(v.yaw) > 1e4 ? 0 : v.yaw,
  };
}
export function sanitizeSettings(s: unknown, base: RoomSettings = DEFAULTS, mapIds?: string[]): RoomSettings {
  const o = { ...base };
  if (!isObj(s)) return o;
  if (typeof s.map === 'string' && (!mapIds || mapIds.includes(s.map))) o.map = s.map.slice(0, 32);
  if (s.mode === 'classic' || s.mode === 'infection' || s.mode === 'chaos') o.mode = s.mode;
  const set = (k: 'rounds' | 'hideTime' | 'huntTime' | 'whistle' | 'morphs' | 'penalty' | 'hunters' | 'fill', a: number, b: number) => {
    const v = int(s[k], a, b);
    if (v !== null) o[k] = v;
  };
  set('rounds', 1, 12); set('hideTime', 3, 90); set('huntTime', 20, 600); set('whistle', 5, 120);
  set('morphs', 0, 20); set('penalty', 0, 50); set('hunters', 0, 6); set('fill', 0, 12);
  const l = int(s.botLevel, 0, 2);
  if (l !== null) o.botLevel = l as 0 | 1 | 2;
  return o;
}
function act(a: unknown): Act | null {
  if (!isObj(a)) return null;
  switch (a.k) {
    case 'fire': { const aim = v3(a.aim), w = int(a.w, 0, 3); return aim && w !== null ? { k: 'fire', w, aim, at: num(a.at) ? a.at : 0 } : null; }
    case 'reload': case 'unmorph': return { k: a.k };
    case 'weapon': { const w = int(a.w, 0, 3); return w === null ? null : { k: 'weapon', w }; }
    case 'morph': case 'haunt': { const i = int(a.i, -1, 1e6); return i === null ? null : { k: a.k, i }; }
    case 'use': { const id = int(a.id, -1, 1e6); return id === null ? null : { k: 'use', id }; }
    case 'lock': return { k: 'lock', on: a.on === true };
    case 'taunt': case 'emote': { const n = int(a.n, 0, 15); return n === null ? null : { k: a.k, n }; }
    case 'ability': {
      const aim = v3(a.aim);
      return aim && typeof a.a === 'string' && Object.hasOwn(ABILITIES, a.a) ? { k: 'ability', a: a.a as Ability, aim } : null;
    }
    default: return null;
  }
}
export function parseMsg(m: unknown): ClientMsg | null {
  if (!isObj(m)) return null;
  switch (m.t) {
    case 'hello': case 'profile': {
      const who = { name: cleanText(m.name, 16), skin: int(m.skin, 0, 15) ?? 0 };
      const token = typeof m.token === 'string' && /^[\w-]{16,64}$/.test(m.token) ? m.token : undefined;
      return m.t === 'hello' && token ? { t: m.t, ...who, token } : { t: m.t, ...who };
    }
    case 'rooms': case 'leave': case 'start': case 'stop': return { t: m.t };
    case 'create': return { t: 'create', settings: isObj(m.settings) ? (m.settings as Partial<RoomSettings>) : {} };
    case 'join': return typeof m.code === 'string' ? { t: 'join', code: m.code.slice(0, 8).toUpperCase() } : null;
    case 'settings': return isObj(m.settings) ? { t: 'settings', settings: m.settings as Partial<RoomSettings> } : null;
    case 'ready': return { t: 'ready', on: m.on === true };
    case 'kick': { const id = int(m.id, 0, 1e9); return id === null ? null : { t: 'kick', id }; }
    case 'chat': { const text = cleanText(m.text, 200); return text ? { t: 'chat', text } : null; }
    case 'loaded': return { t: 'loaded', round: int(m.round, 0, 1000) ?? 0 };
    case 'in': return Array.isArray(m.i) ? { t: 'in', i: m.i.slice(0, 32).map(input).filter((x): x is Input => !!x) } : null;
    case 'act': { const a = act(m.a); return a ? { t: 'act', a } : null; }
    case 'ping': return num(m.c) ? { t: 'ping', c: m.c } : null;
    default: return null;
  }
}
export function parseRaw(raw: string): ClientMsg | null {
  try { return parseMsg(JSON.parse(raw)); } catch { return null; }
}
