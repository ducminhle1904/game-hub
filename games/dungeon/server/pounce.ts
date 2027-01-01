// Cú vồ của cọp: khuỵu lấy đà rồi bay theo cung tới vòng đã báo. Cọp thật (tiger.ts) và hồn cọp (treant-tiger.ts) cùng gọi.
import { TIGER } from '../shared/config.ts';
import { yawTo } from '../shared/shapes.ts';
import type { V2 } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import type { Foe, Sim } from './sim.ts';

const P = TIGER.pounce;
/** Báo vòng ở `at` rồi lấy đà. `then` chạy lúc vòng nổ; chưa bật đi, người gọi tự cho bay bằng `springTo`. */
export function pounceAt(foes: Foes, k: Foe, at: V2, o: { windup: number; rest: number; then: () => void }): { tid: number; delay: number } {
  k.yaw = yawTo(k.x, k.z, at.x, at.z);
  return foes.attack(k, 1, { shape: { k: 'circle', r: P.r }, x: at.x, z: at.z, delay: o.windup, dmg: P.dmg, push: P.push, then: o.then }, o.rest);
}
/** Bay tới `to`, chạm đất sau `delay` giây, đúng lúc vòng `tid` nổ. */
export function springTo(s: Sim, k: Foe, to: V2, tid: number, delay: number): void {
  const d = Math.hypot(to.x - k.x, to.z - k.z), air = Math.min(delay * 0.75, P.fly[1], Math.max(P.fly[0], d / P.speed));
  k.kx = k.kz = 0;
  k.leap = { fx: k.x, fz: k.z, x: to.x, z: to.z, t0: s.now + delay - air, t1: s.now + delay, up: P.up + d * P.perM };
  s.ev({ k: 'leap', id: k.id, tid, ...k.leap });
}
