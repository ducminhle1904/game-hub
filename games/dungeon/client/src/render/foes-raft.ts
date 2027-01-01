// Hình và chuyển động của quái Sông Bạch Hạc: Ếch Ương (không xương cốt) và đồ đeo của Kẻ Chống Sào. Hình lấy từ river.glb.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import type { Leap } from '../../../shared/leap.ts';
import { river } from './river.ts';

const cache = new Map<string, THREE.BufferGeometry>();
/** màu đỉnh bốn kênh như model nhân vật: kênh thứ tư = độ tự phát sáng */
function skin(name: string): THREE.BufferGeometry {
  let g = cache.get(name);
  if (g) return g;
  g = river(name).clone();
  const c = g.attributes.color, a = new Float32Array(c.count * 4);
  for (let i = 0; i < c.count; i++) a.set([c.getX(i), c.getY(i), c.getZ(i), 0], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(a, 4)); g.computeBoundingSphere();
  cache.set(name, g);
  return g;
}
type Bone = (name: string) => THREE.Object3D | undefined;
function part(parent: THREE.Object3D, name: string, geo: string, x = 0, y = 0, z = 0, side = 1): void {
  const m = new THREE.Mesh(skin(geo));
  m.name = name; m.position.set(x, y, z); m.scale.x = side; m.userData.skin = true;
  parent.add(m);
}
export const frogBody = (): THREE.BufferGeometry => skin('frog_body');
export function frogDress(bone: Bone): void {
  const root = bone('root')!;
  part(root, 'throat', 'frog_throat', 0, 0.4, 0.42);
  for (const s of [1, -1]) { part(root, s > 0 ? 'armR' : 'armL', 'frog_arm', s * 0.42, 0.42, 0.34, s); part(root, s > 0 ? 'legR' : 'legL', 'frog_leg', s * 0.5, 0.42, -0.4, s); }
}
export function polerDress(bone: Bone): void {
  for (const [b, geo] of [['handslot.r', 'poler_pole'], ['head', 'poler_scarf'], ['chest', 'poler_cape']] as const) { const o = bone(b); if (o) part(o, geo, geo); }
}

interface Frog { body: THREE.Group; id: number; leap: Leap | null; lift: number; /** quãng đã nhảy, m */ roll: number; /** giây từ lúc đáp */ wind: number; /** 1 = đang trên không */ mem: number }
const find = (a: Frog, name: string) => a.body.getObjectByName(name)!;
/** Ếch Ương: khuỵu lấy đà, duỗi dài lúc bay, đáp thì bẹp rồi nảy, sau đó ngồi thở phồng họng (lúc đó là lúc đánh). `now` cùng đồng hồ với cú nhảy. */
export function animateFrog(a: Frog, dt: number, t: number, now: number, speed: number): void {
  const root = find(a, 'root'), l = a.leap, air = !!l && now >= l.t0 && now < l.t1, crouch = l && now < l.t0 ? Math.min(1, 1 - (l.t0 - now) / 0.5) : 0;
  if (air) a.mem = 1; else if (a.mem) { a.mem = 0; a.wind = 0; } else a.wind += dt;
  const u = air ? (now - l!.t0) / (l!.t1 - l!.t0) : 0, land = a.wind < 1 ? Math.exp(-6.5 * a.wind) * Math.cos(a.wind * 17) : 0, pant = a.wind < 1.6 ? Math.min(1, a.wind * 4) : 0;
  // đi thì nhảy cóc từng nhịp ngắn
  a.roll += speed * dt;
  const hop = !l && speed > 0.25 ? Math.abs(Math.sin(a.roll * 1.9)) : 0, breath = Math.sin(t * (pant ? 9 : 2.6) + a.id);
  const tall = 1 - crouch * 0.3 - land * 0.32 + (air ? 0.16 * Math.sin(Math.PI * Math.min(1, u * 1.6)) : 0) + breath * 0.02 + hop * 0.06;
  root.scale.set(1 / Math.sqrt(tall), tall, (1 / Math.sqrt(tall)) * (air ? 1.08 : 1));
  root.position.y = hop * 0.28;
  // ngẩng lúc bật, chúi lúc rơi
  root.rotation.x = air ? -0.5 + u * 0.95 : -hop * 0.12 - crouch * 0.08;
  const kick = air ? Math.min(1, u * 6) * (1 - 0.45 * u) : hop * 0.5, k = damp(28, dt);
  for (const s of ['L', 'R']) {
    const leg = find(a, `leg${s}`), arm = find(a, `arm${s}`);
    leg.rotation.x += (kick * 1.5 - leg.rotation.x) * k; arm.rotation.x += ((air ? -0.9 + u * 0.7 : -hop * 0.4) - arm.rotation.x) * k;
  }
  find(a, 'throat').scale.setScalar(1 + (air ? 0 : pant ? 0.55 * (0.5 + 0.5 * breath) : 0.12 * (0.5 + 0.5 * breath)) + crouch * 0.7);
}
