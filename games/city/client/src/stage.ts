// Bày lại cảnh va chạm của ảnh mẫu `modern-near` (theo art/tools/shots.py) để so engine với ảnh mẫu cho công bằng. Chỉ dùng khi chụp, không thuộc game.
import type { Crowd } from './render/crowd.ts';
import { ACTS, INSIDE, PLACED, WALKING, type Car, type Person, type Sim } from './sim.ts';

export function crash(sim: Sim, crowd: Crowd, at: [number, number], eye: [number, number]): () => void {
  const p = [at[0], -at[1]], az = Math.atan2(-eye[1] - p[1], eye[0] - p[0]), u = [Math.cos(az), Math.sin(az)], g = (a: number, b: number): [number, number] => [p[0] + u[0] * a - u[1] * b, -(p[1] + u[1] * a + u[0] * b)], PI = Math.PI;
  const cars: [kind: number, x: number, z: number, yaw: number][] = [[0, ...g(0.6, -1.2), az + 2], [6, ...g(-2.6, 1.6), az + 0.55], [8, ...g(2.4, 8.4), az + PI + 1.15], [7, ...g(-5, -5.4), az + 0.3], [4, ...g(-6.4, 5.6), az + 1]];
  const kinds = sim.real ? { 0: 0, 6: 1, 8: 3, 7: 2, 4: 0 } as Record<number, number> : null; if (kinds) for (const c of cars) c[0] = kinds[c[0]];
  const paint = [0, 0, 0, 0, 0.25], cast = cars.map(([kind, x, z, yaw], i): Car => ({ ...sim.fleet[0], id: i, kind, paint: paint[i], turn: -1, v: 0, pv: 0, x, z, px: x, pz: z, yaw, pyaw: yaw, brake: false, siren: sim.real ? kind === 2 || kind === 3 : kind > 6 })), rest = sim.fleet.splice(0, sim.fleet.length).filter((c) => c.id > 4);
  const use = new Set<number>(), man = (x: number, z: number, yaw: number, act: (typeof ACTS)[number], hat = -1) => { const i = sim.folk.findIndex((q, k) => !use.has(k) && crowd.hatOf[k] === hat && q.age > 15); if (i < 0) return; use.add(i); const q: Person = sim.folk[i]; Object.assign(q, { state: PLACED, inside: -2, act: ACTS.indexOf(act), x, z, yaw, until: 1e9, bit: -1 }); };
  for (const [[a, b], hat, act, yy] of [[[3, 3.1], 2, 'work', 0.2], [[4.9, 2.6], 2, 'talk', 1.9], [[1.9, -3.5], 0, 'argue', 0.8], [[-0.4, -4], -1, 'argue', 1.6], [[-3.3, -3.6], 0, 'idle', 2.2], [[-3.9, 4.6], 3, 'work', 1.4], [[3.4, 1.7], -1, 'hurt', 0.9]] as [[number, number], number, (typeof ACTS)[number], number][]) man(...g(a, b), az + yy, act, hat);
  for (let i = 0; i < 11; i++) { const a = -0.9 + i * 0.19; man(p[0] + 9.6 * Math.cos(az + PI + a), -(p[1] + 9.6 * Math.sin(az + PI + a)), az + PI + a - PI / 2, i % 3 ? 'idle' : 'talk'); }
  return () => { sim.fleet.length = 0; sim.fleet.push(...cast.map((c) => ({ ...c })), ...rest.filter((c) => Math.hypot(c.x - at[0], c.z - at[1]) > 17)); };
}
