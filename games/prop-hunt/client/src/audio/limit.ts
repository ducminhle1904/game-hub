// Chặn đỉnh đầu ra: trên 0,8 bo mềm, không bao giờ quá 1.
import { softLimit } from '@hub/core/audio/limit.ts';
export const limit = (x: number): number => softLimit(x, 0.8, 0.19);
