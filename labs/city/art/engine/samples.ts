// Nhà mẫu đóng sẵn trong houses.glb: đủ cỡ, đủ giai đoạn thi công, đủ độ cũ, đủ món phát minh. Muốn cỡ khác thì gọi thẳng house().
import type { Spec } from './house.ts';
const seed = (form: number, shell: number, accent: number, roof: number) => form + 6 * shell + 24 * accent + 144 * roof, F: Spec = { kind: 'flats', style: 'modern', w: 13.5, d: 12, floors: 5, seed: 4 }, H: Spec = { kind: 'hospital', style: 'modern', w: 27, d: 17, floors: 4, seed: 5 };
export const SAMPLES: Record<string, Spec> = {
  hospital: H, 'hospital-gach': { ...H, style: 'brick', floors: 3 },
  flatsA: { ...F, seed: seed(0, 0, 0, 0) }, flatsB: { ...F, w: 12, floors: 3, seed: seed(1, 1, 1, 1) }, flatsC: { ...F, w: 15, floors: 4, seed: seed(2, 2, 2, 2) }, flatsD: { ...F, w: 13, floors: 6, seed: seed(3, 3, 3, 3) }, flatsE: { ...F, w: 14, floors: 7, seed: seed(4, 1, 4, 0) }, flatsF: { ...F, w: 12, floors: 8, seed: seed(5, 0, 5, 1) },
  gachA: { ...F, style: 'brick', w: 12, floors: 3, seed: seed(0, 0, 1, 1) }, gachB: { ...F, style: 'brick', w: 14, floors: 5, seed: seed(1, 2, 0, 3), addons: ['gaslamp', 'wires'] },
  'xay-mong': { ...F, work: { op: 'build', stage: 0, floors: 0 } }, 'xay-khung': { ...F, work: { op: 'build', stage: 1, floors: 0 } }, 'xay-tuong': { ...F, work: { op: 'build', stage: 2, floors: 0 } }, 'nang-khung': { ...F, floors: 6, work: { op: 'raise', stage: 1, floors: 4 } }, 'pha-nua': { ...F, wear: 0.8, work: { op: 'raze', stage: 1, floors: 0 } }, 'pha-vun': { ...F, wear: 0.8, work: { op: 'raze', stage: 2, floors: 0 } },
  cu: { ...F, wear: 0.5 }, nat: { ...F, wear: 1, shut: true }, 'phat-minh': { ...F, addons: ['solar', 'dish', 'charger', 'sign', 'antenna'] },
};
