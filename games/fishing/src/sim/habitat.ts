// Chỗ ở dưới đáy: hải quỳ, san hô, đá ngầm, cỏ biển. Hàm thuần, cùng đảo thì mọi máy và server ra giống nhau.
// world/reef.ts dựng hình đúng ở đây, sim/school.ts cho cá về đây.
import { rng } from '@hub/core/math.ts';
import { depthAt, heightAt, ISLE, ISLE_IDS, type IsleId } from './island.ts';

export type Home = 'anemone' | 'coral' | 'rock' | 'grass';
export interface Spot { kind: Home; x: number; z: number; /** cao độ đáy, âm */ y: number; /** bán kính cụm m */ r: number }
/** [số cụm, nông nhất, sâu nhất, bán kính nhỏ, lớn] theo đảo; đảo băng và đảo lửa ít san hô */
type Row = [number, number, number, number, number];
const PLAN: Record<IsleId, Record<Home, Row>> = {
  bay: { anemone: [7, 0.8, 2.4, 0.4, 0.7], coral: [16, 1, 6, 0.8, 1.7], rock: [12, 1.5, 9, 0.8, 1.8], grass: [12, 0.7, 3.5, 1.2, 2.4] },
  frost: { anemone: [3, 1, 3, 0.3, 0.6], coral: [3, 3, 8, 0.6, 1.1], rock: [18, 1.2, 9, 0.9, 2], grass: [14, 1.5, 6, 1, 2] },
  ember: { anemone: [4, 0.8, 2.5, 0.3, 0.6], coral: [7, 1.2, 5, 0.6, 1.3], rock: [20, 1.2, 9, 0.9, 2.1], grass: [4, 1, 3, 0.8, 1.5] },
  ruins: { anemone: [5, 0.8, 2.4, 0.4, 0.7], coral: [14, 1, 6, 0.8, 1.6], rock: [14, 1.2, 9, 0.8, 1.8], grass: [12, 0.7, 4, 1.2, 2.4] },
};
const cache = new Map<IsleId, readonly Spot[]>();
/** Các chỗ ở của đảo đang chơi (phải gọi sau setIsle, trong withIsle nếu ở server). */
export function habitat(): readonly Spot[] {
  const hit = cache.get(ISLE);
  if (hit) return hit;
  const rand = rng(911 + ISLE_IDS.indexOf(ISLE) * 77), out: Spot[] = [];
  for (const kind of ['rock', 'coral', 'anemone', 'grass'] as const) {
    const [n, lo, hi, r0, r1] = PLAN[ISLE][kind];
    for (let k = 0, tries = 0; k < n && tries < 4000; tries++) {
      // sáu phần mười nằm phía bắc, quanh cầu cảng, nơi người chơi nhìn xuống nhiều nhất
      const a = rand() < 0.6 ? -Math.PI / 2 + (rand() - 0.5) * 1.9 : rand() * Math.PI * 2, d = 8 + rand() * 36, x = Math.cos(a) * d, z = Math.sin(a) * d, r = r0 + (r1 - r0) * rand();
      const h = depthAt(x, z);
      if (h < lo || h > hi || h < r * 0.7) continue;
      // chừa lối thuyền ra vào và chân cầu
      if ((Math.abs(x) < 1.7 + r && z > -29) || Math.hypot(x - 3.9, z + 20) < 2.4 + r) continue;
      if (out.some((s) => Math.hypot(s.x - x, s.z - z) < (s.r + r) * (kind === 'anemone' && s.kind === 'coral' ? 0.8 : 1.05))) continue;
      out.push({ kind, x, z, y: heightAt(x, z), r }); k++;
    }
  }
  cache.set(ISLE, out);
  return out;
}
