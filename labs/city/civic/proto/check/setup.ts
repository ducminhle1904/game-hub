import { create } from '../core/gen.ts';
import type { World } from '../core/types.ts';
import type { EraId } from '../../schema.ts';
import type { Mode } from '../civ/state.ts';
export const town = (seed: number, people = 300, start = 'modern', mode: Mode = 'learn', cap?: number): World => create({ seed, people, start: start as EraId, mode, ...(cap ? { cap } : {}) });
export const num = (x: number, d = 0): string => x.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
export const mid = (a: number[], f = 0.5): number => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN; };
