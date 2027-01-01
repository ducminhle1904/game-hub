// Cỏ công viên bằng `buildGrass` của core. Bãi chia mảnh nhỏ để chỉ vẽ mảnh gần camera; thêm đèn đường ban đêm vì vật liệu cỏ của core không biết tới `uLampMap`.
import * as THREE from 'three';
import { buildGrass, type Grass } from '@hub/core/render/grass.ts';
import { rng } from '@hub/core/math.ts';
import { lin } from '../build/mesh.ts';
import { U } from '../render/paint.ts';

export interface Lawn { x: number; z: number; grass: Grass; show(amount: number, dt: number): void }
const N = 4, BASE = lin(0x98ab74);
const PARS = `float gh(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 1.7); }
float gs(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1., 0.)), f.x), mix(gh(i + vec2(0., 1.)), gh(i + 1.), f.x), f.y); }`;
/** lối đi chéo và vòng giữa của bãi chung thì trụi; bãi nghị viện chừa toà nhà */
function bare(u: number, v: number, hall: boolean): boolean { return hall ? Math.abs(u) < 26 && v > -12.5 && v < 27.4 : Math.abs(Math.abs(u) - Math.abs(v)) < 2.35 || u * u + v * v < 32; }
export function lawn([x0, z0, x1, z1]: readonly [number, number, number, number]): Lawn[] {
  const out: Lawn[] = [], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hall = Math.abs(cx) < 1 && Math.abs(cz) < 1, s = (x1 - x0) / N;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const a = x0 + i * s, b = z0 + j * s, g = new THREE.BufferGeometry(), P: number[] = [], C: number[] = [], M = 16, e = s / M; // lưới con xô lệch: dãy rải đều của `buildGrass` trên một tam giác lớn hiện thành hàng thẳng
    const k = rng(Math.round(a * 3 + b * 7) + 9000), pt = Array.from({ length: (M + 1) ** 2 }, (_, n) => { const u = n % (M + 1), v = Math.floor(n / (M + 1)), w = u && v && u < M && v < M ? 0.7 : 0; return [a + (u + (k() - 0.5) * w) * e, b + (v + (k() - 0.5) * w) * e] as const; });
    for (let u = 0; u < M; u++) for (let v = 0; v < M; v++) { const q = v * (M + 1) + u; for (const n of [q + M + 1, q + M + 2, q + 1, q + M + 1, q + 1, q]) { P.push(pt[n][0], 0.17, pt[n][1]); C.push(...BASE); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const grass = buildGrass({ on: g, density: 36, height: 0.13, width: 0.06, seed: 700 + i * 7 + j * 31 + Math.round(cx), vivid: 0.98, look: { pars: PARS, color: 'diffuseColor.rgb *= .8 * (.8 + .4 * gs(vWp.xz * .16)) * (.85 + .3 * gs(vWp.xz * 1.7));' }, grow: (at) => (bare(at.x - cx, at.z - cz, hall) ? 0 : 1) });
    const m = grass.mesh.material as THREE.MeshStandardMaterial, old = m.onBeforeCompile, key = m.customProgramCacheKey(); grass.mesh.name = 'cỏ'; grass.mesh.castShadow = false;
    m.onBeforeCompile = (sh, r) => { old.call(m, sh, r); Object.assign(sh.uniforms, { uLampMap: U.uLampMap, uLampK: U.uLampK, uNight: U.uNight }); sh.vertexShader = `varying vec2 vAtG;\n${sh.vertexShader.replace('transformed += aPlace.xyz;', 'transformed += aPlace.xyz; vAtG = aPlace.xz;')}`; sh.fragmentShader = `varying vec2 vAtG; uniform sampler2D uLampMap; uniform float uLampK; uniform float uNight;\n${sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uNight > .01) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .36) * texture2D(uLampMap, vAtG * uLampK + .5).r * uNight * 2.;')}`; };
    m.customProgramCacheKey = () => `${key}-den`; grass.amount(0); let now = 0;
    if (grass.count) out.push({ x: a + s / 2, z: b + s / 2, grass, show(k, dt) { if (k !== now) grass.amount(now = k); if (k) grass.time.value += dt; } }); else grass.dispose();
  }
  return out;
}
