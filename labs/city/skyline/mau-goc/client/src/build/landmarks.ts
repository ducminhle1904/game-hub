// Công trình biểu tượng dựng bằng Blender (tools/heroes/*.py) đưa về cùng định dạng với nhà: chung một vật liệu, chung một lệnh vẽ.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { BRIDGE, NORTH, SOUTH } from './town.ts';
import { LIGHT } from './harbor.ts';
import { K, Mesh } from './mesh.ts';

export type Named = Map<string, Mesh>;
/** đèn hắt ban đêm theo độ cao của từng món, 0..1 */
const FLOOD: Record<string, (y: number) => number> = { bridge: (y) => (y > 6 ? 0.62 - y * 0.012 : 0.12), capitol: (y) => (y < 17 ? 0.34 - y * 0.014 : 0.62 - (y - 17) * 0.01), needle: (y) => (y > 78 ? 0.9 : 0.75 - y * 0.007), wheel: () => 0.4, wheelRing: () => 0.55, wheelCabin: () => 0.5, light: (y) => (y > 1 ? 0.5 - y * 0.012 : 0.1) };
export async function loadLandmarks(url: string): Promise<Named> {
  const out: Named = new Map(), g = await loadGltf(url), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(); g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return; const name = o.name, glow = name.endsWith('Glow'), pane = name.endsWith('Pane'), base = name.replace(/(Glow|Pane)$/, ''), m = out.get(base) ?? new Mesh(), P = o.geometry.attributes.position, N = o.geometry.attributes.normal, C = o.geometry.attributes.color, at = m.p.length / 3, light = FLOOD[base] ?? (() => 0); out.set(base, m);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(N, i).normalize(); c.fromBufferAttribute(C, i); m.vert([v.x, v.y, v.z], [n.x, n.y, n.z], [c.r, c.g, c.b], v.x + v.z, v.y, glow ? K.glow : pane ? K.glass : K.plain, glow || pane ? 0 : light(v.y)); }
    for (let i = 0; i < o.geometry.index!.count; i++) m.i.push(at + o.geometry.index!.getX(i));
  });
  return out;
}
/** chỗ đứng: x, z, hướng xoay, cao */
export const PLACE: Record<string, [number, number, number, number]> = { bridge: [BRIDGE, (NORTH + SOUTH) / 2, 0, 0], capitol: [0, 4, 0, 0.14], needle: [138, 69, 0.4, 0.14], wheel: [44, NORTH - 1, 0, 0], light: [LIGHT[0], LIGHT[1], 0.5, LIGHT[2] - 0.1] };
/** trục bánh xe trong thế giới, mét: cầu tàu chạy ra sông */ export const HUB: [number, number, number] = [PLACE.wheel[0], 24.4, PLACE.wheel[1] + 30];
