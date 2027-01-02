// StepOpts từ trạng thái nhân vật: client dự đoán và server mô phỏng phải lấy cùng một chỗ.
import { CLASSES, PACE, SKY, TIDE } from './config.ts';
import { BTN, PF } from './types.ts';
import type { ClassId } from './types.ts';
import type { StepOpts } from './world.ts';

export interface PaceIn { cls: ClassId; /** cờ PF */ st: number; carry: boolean; boons: readonly string[]; /** nút đang giữ */ b: number; /** sức khiên */ guard: number; /** đang đứng trong rãnh ngập (`inWater`) */ wet?: boolean; /** đang là gà (`isHen`): tay không, không khiên */ hen?: boolean }
export function stepOpts(p: PaceIn, locked = false): StepOpts {
  const stuck = !!(p.st & PF.STUCK), down = !!(p.st & PF.DOWN), ghost = !!(p.st & PF.GHOST), swift = p.boons.includes('swift');
  let pace = down ? PACE.down : ghost ? PACE.ghost : 1;
  if (!down && !ghost) {
    if (p.hen) { /* tốc độ của gà nằm ở MoveState */ }
    else if (p.carry) pace *= CLASSES[p.cls].porter ? 1 : PACE.carry;
    else if (p.b & BTN.B && CLASSES[p.cls].guard && p.guard > 0) pace *= PACE.block;
    else if (p.b & BTN.B && (CLASSES[p.cls].tie || CLASSES[p.cls].beat || CLASSES[p.cls].gaze)) pace *= PACE.tether;
    if (p.st & PF.MIRROR && !p.hen) pace *= PACE.block;
    if (p.st & PF.DOME) pace *= SKY.pace;
    if (swift) pace *= 1.06;
    if (p.wet) pace *= TIDE.slow;
  }
  return { pace, locked: locked || stuck, noDash: down || stuck || !!(p.st & PF.DOME) || (p.carry && !p.hen), dashCd: swift ? 0.65 : 1 };
}
