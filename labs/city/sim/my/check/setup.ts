import { generate } from '../citygen/gen.ts';
import { create } from '../core/gen.ts';
import { plan } from '../core/plan.ts';
import type { World } from '../core/types.ts';
import type { Era } from '../era/era.ts';
import { MODERN } from '../era/modern.ts';
import { MEDIEVAL } from '../era/medieval.ts';
import { FUTURE } from '../era/future.ts';
export const ERAS: Record<string, Era> = { modern: MODERN, medieval: MEDIEVAL, future: FUTURE };
if (process.env.WALK) for (const e of Object.values(ERAS)) e.walk = Number(process.env.WALK); // thử tốc độ đi khác: WALK=2
if (process.env.BLAZE) for (const e of Object.values(ERAS)) e.blaze *= Number(process.env.BLAZE); // cháy nhiều gấp mấy lần, để soi kỹ cảnh cứu cháy: BLAZE=40
if (process.env.TAX) for (const e of Object.values(ERAS)) e.law = { ...e.law, tax: Number(process.env.TAX) }; // thử mức thuế khác: TAX=0.12
/** nhịp và số dân mặc định; bản đồ lấy từ `citygen/` ngay trong thư mục này, chép bản mới vào là thay được */
export const S0 = Number(process.env.PACE) || 30, N0 = Number(process.env.PEOPLE) || 1000;
export const town = (seed: number, people = N0, era = 'modern', S = S0): World => create({ seed, people, era: ERAS[era], plan: plan(generate(era as 'modern', seed, people)), S });
export const num = (x: number, d = 0): string => x.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
export const mid = (a: number[], f = 0.5): number => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN; };
/** thời kỳ ghi ở dòng lệnh */
export const eraArg = (): string => ['medieval', 'future'].find((e) => process.argv.includes(e)) ?? 'modern';
