import { generate } from '../citygen/gen.ts';
import { create } from '../core/gen.ts';
import { plan } from '../core/plan.ts';
import type { World } from '../core/types.ts';
import type { EraId } from '../../schema.ts';
import type { Mode } from '../civ/state.ts';
/** nhịp và số dân mặc định; bản đồ lấy từ `citygen/` ngay trong thư mục này, chép bản mới vào là thay được */
export const S0 = Number(process.env.PACE) || 30, N0 = Number(process.env.PEOPLE) || 1000;
export const town = (seed: number, people = N0, era = 'modern', mode: Mode = 'learn', cap?: number, S = S0): World => create({ seed, people, start: era as EraId, plan: plan(generate(era as EraId, seed, people)), S, mode, ...(cap ? { cap } : {}) });
export const num = (x: number, d = 0): string => x.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
export const mid = (a: number[], f = 0.5): number => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN; };
/** thời kỳ ghi ở dòng lệnh */
export const eraArg = (): string => ['medieval', 'future'].find((e) => process.argv.includes(e)) ?? 'modern';
