// Kiểm tra và kẹp gói tin, cài đặt phòng và bản lưu của Đường Về (tin chung do core đọc). Không bao giờ ném lỗi.
import { clamp, wrap } from '@hub/core/math.ts';
import { cleanText, int, isObj, num } from '@hub/core/server/validate.ts';
import type { Obj } from '@hub/core/server/validate.ts';
import { LAMP, PACK } from '../shared/config.ts';
import { LOADS, N_ITEMS, SITES, TOOLS, UPGRADES, itemIndex } from '../shared/data.ts';
import { buildMap, freshNodes, WORLD_R } from '../shared/map.ts';
import type { ClientMsg, Input, SaveData, Setup, Stats, V2 } from '../shared/types.ts';

function input(v: unknown): Input | null {
  if (!isObj(v) || !num(v.q) || !num(v.mx) || !num(v.mz) || !num(v.yaw)) return null;
  return {
    q: clamp(Math.floor(v.q), 0, Number.MAX_SAFE_INTEGER), b: num(v.b) ? v.b & 31 : 0,
    mx: clamp(v.mx, -1, 1), mz: clamp(v.mz, -1, 1), yaw: angle(v.yaw),
    pit: num(v.pit) ? clamp(v.pit, -1.5, 1.5) : 0, v: num(v.v) ? v.v : 0,
  };
}
/** góc đã gọn thì giữ nguyên từng bit, để client đoán khớp */
const angle = (a: number) => (Math.abs(a) <= Math.PI ? a : Math.abs(a) > 1e4 ? 0 : wrap(a));

export function parseGame(m: Obj): ClientMsg | null {
  switch (m.t) {
    case 'in': return Array.isArray(m.i) ? { t: 'in', i: m.i.slice(0, 32).map(input).filter((x): x is Input => !!x) } : null;
    case 'item': { const i = int(m.i, 0, TOOLS.length - 1); return i === null || !num(m.yaw) || !num(m.pit) ? null : { t: 'item', i, yaw: angle(m.yaw), pit: clamp(m.pit, -1.5, 1.5) }; }
    case 'craft': { const i = int(m.i, 0, UPGRADES.length - 1); return i === null ? null : { t: 'craft', i }; }
    case 'toss': { const k = int(m.k, 0, N_ITEMS - 1), n = int(m.n, 1, PACK); return k === null || n === null ? null : { t: 'toss', k, n }; }
    case 'skip': return { t: 'skip' };
    default: return null;
  }
}

export function parseSetup(v: unknown): Setup {
  if (!isObj(v)) return {};
  const save = parseSave(v.save);
  return { ...(save && { save }), solo: v.solo === true, skip: v.skip === true };
}

const count = (v: unknown, max = 9999) => int(v, 0, max) ?? 0;
const bit = (v: unknown): 0 | 1 => (v ? 1 : 0);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const point = (v: unknown, or: V2): V2 => (isObj(v) && num(v.x) && num(v.z) ? { x: clamp(v.x, -WORLD_R, WORLD_R), z: clamp(v.z, -WORLD_R, WORLD_R) } : { x: or.x, z: or.z });

/** Bản lưu đến từ máy người chơi: thiếu khung xương thì bỏ (null), còn lại kẹp từng trường. */
export function parseSave(v: unknown): SaveData | null {
  if (!isObj(v) || v.v !== 1 || !num(v.seed) || !num(v.day) || !Array.isArray(v.stock) || !Array.isArray(v.sites)) return null;
  const seed = v.seed >>> 0, map = buildMap(seed), fresh = freshNodes(map);
  const nodes = typeof v.nodes === 'string' && v.nodes.length === fresh.length ? [...fresh].map((max, i) => String(count(Number((v.nodes as string)[i]), Number(max)))).join('') : fresh;
  const sites = arr(v.sites), plots = arr(v.plots), loads = arr(v.loads), st: Obj = isObj(v.stats) ? v.stats : {};
  return {
    v: 1, id: cleanText(v.id, 40) || newJourney(), at: num(v.at) ? v.at : 0, seed, names: arr(v.names).slice(0, 8).map((n) => cleanText(n, 16)).filter(Boolean),
    day: int(v.day, 1, 9999) ?? 1, clock: num(v.clock) ? clamp(v.clock, 0, 0.999) : 0, stock: Array.from({ length: N_ITEMS }, (_, k) => count((v.stock as unknown[])[k])), nodes,
    sites: SITES.map((d, i) => {
      const q = sites[i], got = isObj(q) ? arr(q.got) : [], done = bit(isObj(q) && q.done);
      return { got: Array.from({ length: N_ITEMS }, (_, k) => { const need = Object.entries(d.cost).find(([id]) => itemIndex(id as never) === k)?.[1] ?? 0; return done ? need : count(got[k], need); }), done };
    }),
    plots: map.plots.map((_, i) => {
      const q = plots[i], k = isObj(q) ? int(q.k, -1, N_ITEMS - 1) ?? -1 : -1;
      return isObj(q) && TOOLS.some((t) => itemIndex(t) === k) ? { k, g: num(q.g) ? clamp(q.g, 0, 1) : 0 } : { k: -1, g: 0 };
    }),
    ups: count(v.ups) & ((1 << UPGRADES.length) - 1), rocks: count(v.rocks) & ((1 << map.rocks.length) - 1), caches: count(v.caches) & ((1 << map.caches.length) - 1),
    loads: LOADS.map((d, i) => { const q = loads[i]; return { ...point(q, map.loads[d.id]), docked: bit(isObj(q) && q.docked) }; }),
    lamps: arr(v.lamps).slice(0, LAMP.max).filter((q) => isObj(q) && num(q.x) && num(q.z)).map((q) => point(q, { x: 0, z: 0 })),
    won: v.won === true,
    stats: Object.fromEntries((['sec', 'kills', 'mined', 'downs', 'carried'] as const).map((k) => [k, count(st[k], 1e7)])) as unknown as Stats,
  };
}
/** mã hành trình */
export const newJourney = (): string => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
