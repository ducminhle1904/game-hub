// Camera của trận Mộc Tinh: tâm nhìn lệch về phía thân, lùi vừa đủ để HUD không che mặt và tim nó, và không xoay được ra sau lưng nó. Thuần.
import { wrap } from '@hub/core/math.ts';
import { TREANT } from '../../shared/config.ts';
import { frontYaw, laneStart } from '../../shared/treant.ts';
import type { Yard } from '../../shared/treant.ts';
import type { V2 } from '../../shared/types.ts';

/** pull: phần quãng từ người tới trùm mà tâm nhìn dời đi; dist: m; far: xa hết cỡ (m); tv: màn chung lùi ít nhất chừng này cho khung đứng yên; swing: góc xoay tối đa so với hướng nhìn thẳng mặt (rad) */
export const TREANT_CAM = { pull: 0.35, dist: 36, far: 48, tv: 41, swing: Math.PI / 4 } as const;
/** góc camera gần nhất với `yaw` mà vẫn thấy mặt trước của thân */
export const facing = (y: Yard, yaw: number): number => {
  const front = frontYaw(y), d = wrap(yaw - front);
  return Math.abs(d) <= TREANT_CAM.swing ? yaw : yaw - d + Math.sign(d) * TREANT_CAM.swing;
};
export function lean(y: Yard, at: V2): void { at.x += (y.x - at.x) * TREANT_CAM.pull; at.z += (y.z - at.z) * TREANT_CAM.pull; }

/** khớp IsoRig và Gfx: nửa fov dọc, góc ngửa, độ cao tâm nhìn */
const TAN = Math.tan((14 * Math.PI) / 180), SIN = Math.sin(0.9), COS = Math.cos(0.9), EYE = 0.8;
/** đỉnh lông mày của thân (m) và cành treo quả gỗ */
const BROW = 4.5, BOUGH = 5.5;
/** Một điểm phải nằm trong khung, cao `h` m. top, low, side: giới hạn của nó trên màn hình, -1..1, y hướng lên. */
export interface Keep extends V2 { h: number; top: number; low: number; side: number }
/** phần màn hình còn trống: dưới cụm thanh máu, trên dải thẻ người chơi */
export interface Lens { aspect: number; top: number; low: number }
/** Khung gần `to` nhất, lùi ít nhất (từ `dist` trở lên), mà mọi điểm đều nằm trong giới hạn của nó. Hết cỡ vẫn không đủ thì giữ mép dưới: người đứng trước, trùm sau. */
export function frame(to: V2, dist: number, yaw: number, aspect: number, keep: readonly Keep[], far: number = TREANT_CAM.far): { x: number; z: number; dist: number } {
  const s = Math.sin(yaw), c = Math.cos(yaw), pts = keep.map((p) => ({ ...p, r: p.x * c - p.z * s, f: -p.x * s - p.z * c, up: p.h - EYE }));
  /** đoạn cho phép của tâm nhìn theo chiều sâu, rồi theo chiều ngang */
  const deep = (d: number): [number, number] => {
    let lo = -Infinity, hi = Infinity;
    for (const p of pts) {
      const at = (y: number) => p.f - (y * TAN * (d - p.up * SIN) - p.up * COS) / (SIN - y * TAN * COS);
      lo = Math.max(lo, at(p.top)); hi = Math.min(hi, at(p.low));
    }
    return [lo, hi];
  };
  const wide = (d: number, f: number): [number, number] => {
    let lo = -Infinity, hi = Infinity;
    for (const p of pts) { const w = p.side * TAN * aspect * (d + (p.f - f) * COS - p.up * SIN); lo = Math.max(lo, p.r - w); hi = Math.min(hi, p.r + w); }
    return [lo, hi];
  };
  const clip = (v: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, v)), r0 = to.x * c - to.z * s, f0 = -to.x * s - to.z * c;
  const fits = (d: number) => { const q = deep(d); if (q[0] > q[1]) return false; const w = wide(d, clip(f0, q)); return w[0] <= w[1]; };
  let d = dist;
  if (!fits(d)) {
    let lo = dist, hi = Math.max(dist, far);
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
    d = hi;
  }
  const f = clip(f0, deep(d)), r = clip(r0, wide(d, f));
  return { x: r * c - f * s + 0, z: -r * s - f * c + 0, dist: d };
}
/** Những điểm luôn phải thấy: mặt và tim trùm (thân đang đứng ở `trunk`), từng người trong nhóm. */
export const watch = (trunk: V2, people: readonly V2[], l: Lens): Keep[] => [
  { x: trunk.x, z: trunk.z, h: BROW, top: l.top, low: -1, side: 0.9 },
  ...people.flatMap((p) => [{ x: p.x, z: p.z, h: 0, top: 0.95, low: l.low, side: 0.94 }, { x: p.x, z: p.z, h: 2.2, top: 0.95, low: -1, side: 0.94 }]),
];
/** Trận Hồ Tinh: nó chạy khắp điện nên khung đi theo nhóm, chỉ lùi và lệch vừa đủ để nó, việc của đoạn và cả nhóm cùng nằm trong khung. dist: gần nhất; far: xa hết cỡ */
export const HALL_CAM = { dist: 27, far: 47 } as const;
/** đỉnh đầu Hồ Tinh, kiệu hay cọp (m) */ const FOX_TOP = 3.9, WORK_TOP = 2.6;
/** kings: chỗ nó đứng, hay hai đầu cú nhảy của nó; up: cảnh con cọp diễn trên không, chừa thêm ngần này mét trên đầu nó cho thanh máu khỏi che cú chặn */
export const hallWatch = (kings: readonly V2[], people: readonly V2[], work: readonly V2[], l: Lens, up = 0): Keep[] => [
  // chân nó cao hơn mép dưới một khúc: nằm choáng sát đó là khuất sau dãy nút chiêu
  ...kings.flatMap((king) => [{ x: king.x, z: king.z, h: FOX_TOP + up, top: l.top, low: -1, side: 0.86 }, { x: king.x, z: king.z, h: 0, top: 1, low: l.low + 0.24, side: 0.86 }]),
  ...work.flatMap((p) => [{ x: p.x, z: p.z, h: WORK_TOP, top: l.top + 0.08, low: -1, side: 0.92 }, { x: p.x, z: p.z, h: 0, top: 1, low: -0.95, side: 0.92 }]),
  ...people.flatMap((p) => [{ x: p.x, z: p.z, h: 0, top: 0.95, low: l.low, side: 0.94 }, { x: p.x, z: p.z, h: 2.2, top: 0.95, low: -1, side: 0.94 }]),
];
/** Màn chung ở hai đoạn đầu: nhìn thẳng mặt trùm, thấy luôn cả việc của đoạn: bốn gốc cây, hoặc hai lối lăn từ cành tới hết đường. */
export function treantScout(y: Yard, phase: number, trees: readonly V2[], people: readonly V2[], l: Lens): V2 & { yaw: number; far: number } {
  const yaw = frontYaw(y), work: Keep[] = phase === 1 ? trees.map((t) => ({ x: t.x, z: t.z, h: 2, top: 0.95, low: -0.95, side: 0.94 }))
    : [-1, 1].flatMap((q) => { const a = laneStart(y, q); return [{ ...a, h: BOUGH, top: 0.97, low: -1, side: 0.94 }, { x: a.x, z: a.z + y.f * TREANT.roll.len, h: 0, top: 1, low: -0.96, side: 0.94 }]; });
  const v = frame({ x: y.cx, z: y.cz + y.f * 2 }, TREANT_CAM.tv, yaw, l.aspect, [...watch(y, people, l), ...work]);
  return { x: v.x, z: v.z, yaw, far: v.dist };
}
