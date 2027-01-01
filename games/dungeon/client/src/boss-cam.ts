// Camera của trận Mộc Tinh: tâm nhìn lệch về phía thân, lùi xa hơn, và không xoay được ra sau lưng nó. Thuần.
import { wrap } from '@hub/core/math.ts';
import { frontYaw } from '../../shared/treant.ts';
import type { Yard } from '../../shared/treant.ts';
import type { V2 } from '../../shared/types.ts';

/** pull: phần quãng từ người tới trùm mà tâm nhìn dời đi; dist: m; swing: góc xoay tối đa so với hướng nhìn thẳng mặt (rad) */
export const TREANT_CAM = { pull: 0.35, dist: 36, swing: Math.PI / 4 } as const;
/** góc camera gần nhất với `yaw` mà vẫn thấy mặt trước của thân */
export const facing = (y: Yard, yaw: number): number => {
  const front = frontYaw(y), d = wrap(yaw - front);
  return Math.abs(d) <= TREANT_CAM.swing ? yaw : yaw - d + Math.sign(d) * TREANT_CAM.swing;
};
export function lean(y: Yard, at: V2): void { at.x += (y.x - at.x) * TREANT_CAM.pull; at.z += (y.z - at.z) * TREANT_CAM.pull; }
