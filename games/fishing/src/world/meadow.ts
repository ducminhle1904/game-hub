// Thảm cỏ thấp trên đất cỏ của đảo (khóm cỏ to có chủ ý vẫn ở flora.ts). Nguồn ngẫu nhiên riêng, không đụng `rand` của kit.
import * as THREE from 'three';
import { buildGrass, type Grass } from '@hub/core/render/grass.ts';
import { DECKS, OBSTACLES, type IsleId } from '../sim/island.ts';
import { smooth } from '@hub/core/math.ts';
import { pathDistance, type Palette } from './kit.ts';
import { lampLit } from './lamps.ts';

/** khóm mỗi m², chiều cao, màu ngả về, ngả bao nhiêu, độ sáng */
const LOOK: Record<IsleId, [density: number, height: number, tone: number, mix: number, light: number]> = {
  bay: [16, 0.26, 0x6fbf2a, 0.15, 1], ruins: [16, 0.28, 0x4f9a3a, 0.2, 1], frost: [4, 0.2, 0xb9d6c4, 0.6, 0.92], ember: [3, 0.2, 0x6a3a1e, 0.65, 0.75],
};

export function buildMeadow(ground: THREE.BufferGeometry, pal: Palette, id: IsleId): Grass {
  const [density, height, tone, mix, light] = LOOK[id], tint = new THREE.Color(tone), greens = pal.grass.map((h) => new THREE.Color(h));
  const grass = buildGrass({
    on: ground, density, height, width: 0.075, seed: 41, vivid: 1.15,
    grow(at, color) {
      if (at.y <= 1.12) return 0;
      // càng lệch màu cỏ (mép cát, đất, lối đi) càng thưa
      let off = 9;
      for (const g of greens) off = Math.min(off, Math.hypot(color.r - g.r, color.g - g.g, color.b - g.b));
      let k = (1 - smooth(0.06, 0.2, off)) * smooth(0.8, 1.4, pathDistance(pal.paths, at.x, at.z)) * smooth(1.12, 1.35, at.y);
      if (k <= 0) return 0;
      for (const o of OBSTACLES) k *= smooth(o.r, o.r + 0.4, Math.hypot(o.x - at.x, o.z - at.z));
      for (const d of DECKS) if (at.x > d.x0 - 0.3 && at.x < d.x1 + 0.3 && at.z > d.z0 - 0.3 && at.z < d.z1 + 0.3) return 0;
      color.lerp(tint, mix).multiplyScalar(light);
      return k;
    },
  });
  // ban đêm cỏ ăn ánh đèn như đất; lá mỏng cho nắng xuyên qua
  const mat = grass.mesh.material as THREE.MeshStandardMaterial, base = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (s, r) => { base.call(mat, s, r); lampLit(s); };
  mat.customProgramCacheKey = () => `${key()}-lamp`;
  mat.defines = { ...mat.defines, LEAFY: '0.5' };
  return grass;
}
