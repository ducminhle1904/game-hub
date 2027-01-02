// Khói hoá gà: phần server, bot và client cùng tính. Luật ở server/smoke.ts, số ở SMOKE.
import { DT, SMOKE } from './config.ts';
import type { MoveState, ObjDef, V2 } from './types.ts';

export const isHen = (m: MoveState): boolean => (m.hen ?? 0) > 0;
/** Một bước 1/60 giây của đồng hồ làm gà. Tốc độ lên xuống dần nên máy trễ không thấy vị trí giật. */
export function tickHen(m: MoveState): void {
  m.hen = Math.max(0, (m.hen ?? 0) - DT);
  // trừ dồn 1/60 để lại số lẻ gần 0: coi như hết
  if (m.hen < DT / 2) m.hen = 0;
  const to = m.hen > 0 ? 1 : 0, step = DT / SMOKE.hero.ramp, f = m.flap ?? 0;
  m.flap = to > f ? Math.min(1, f + step) : Math.max(0, f - step);
  if (!m.hen && !m.flap) m.hen = m.flap = undefined;
}
export const henPace = (m: MoveState): number => 1 + (SMOKE.hero.pace - 1) * (m.flap ?? 0);

/** giây lư hồi sau khi khói tan, theo cỡ nhóm lúc dựng tầng */
export const potRest = (size: number): number => SMOKE.cd[size - 1] - SMOKE.stay;
/** phần đã hồi, 0..1; v = giờ server lúc sẵn sàng lại */
export const potReady = (v: number, now: number, size: number): number => Math.min(1, Math.max(0, 1 - (v - now) / potRest(size)));
/** lư hương đang phun khói */
export const smoking = (o: ObjDef): boolean => o.st === 4;
/** Vùng khói cũng là vòng báo: tâm người hay quái nằm trong vòng là dính. */
export const inSmoke = (o: V2, at: V2): boolean => Math.hypot(at.x - o.x, at.z - o.z) <= SMOKE.r;
