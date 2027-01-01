import { create } from '../core/gen.ts';
import type { World } from '../core/types.ts';
import type { Era } from '../era/era.ts';
import { MODERN } from '../era/modern.ts';
import { MEDIEVAL } from '../era/medieval.ts';
export const ERAS: Record<string, Era> = { modern: MODERN, medieval: MEDIEVAL };
export const town = (seed: number, people = 300, era = 'modern'): World => create({ seed, people, era: ERAS[era] });
export const num = (x: number, d = 0): string => x.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
export const mid = (a: number[], f = 0.5): number => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN; };
