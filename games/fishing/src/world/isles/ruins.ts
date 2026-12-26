// Đảo Cổ Thành: thềm đá bậc thang, đền cột đổ, vòm đá, tinh thể tím, xác tàu mắc cạn, đom đóm.
import * as THREE from 'three';
import { POI, coastR, heightAt } from '../../sim/island.ts';
import { V, bbox, scyl, soft, type IsleBuild, type Palette } from '../kit.ts';
import { blob, merge, paint, place } from '@hub/core/render/geometry.ts';
import { flower } from '../veg.ts';
import { particles, shard, tint } from './parts.ts';

export const palette: Palette = {
  grass: [0x55a878, 0x3f9070, 0x74bd78], sand: 0xe2d6a8, sand2: 0xd3c896, wet: 0x9c9a74, rock: 0x74857c, dirt: 0x8d8a6a, path: 0xbcb798,
  shoal: 0xc4d8a0, mid: 0x25987e, deep: 0x0f5a62,
  layers: [0xb9b684, 0x7c7a58, 0x55604e, 0x39453f],
  water: [0x8af2c6, 0x2cbf98, 0x147a74, 0x0a404c],
  tint: 0xb4e4cc, tintK: 0.4,
  paths: [[0, -8, 0.4, -4.8], [0.4, -4.8, 5, -6], [0.4, -4.8, -2.6, -5.8], [0.4, -4.8, 0, -1.6], [0, -1.6, 0, 6], [-2.6, -5.8, -6.5, -3.4], [0.4, -4.8, 11, -0.6]],
  crabs: [-1.95, -1.15],
  islet: [0x74857c, 0x55a878, 0x55604e], isletTrees: true,
  color(x, y, z, ny, c) {
    const d = Math.max(Math.abs(x), Math.abs(z - 8));
    if (y > 1.6 && d < 10.2) { // lát đá trên thềm, loang rêu
      const n = Math.sin(Math.floor(x / 1.3) * 12.9 + Math.floor(z / 1.3) * 78.2) * 43758.5, k = n - Math.floor(n);
      if (ny < 0.8) c.setHex(0x86907f); else if (k < 0.55 || d < 3) c.setHex(k < 0.3 ? 0xb7b49a : 0xa5a68e);
    }
  },
};

const STONE = [0xc0bda2, 0xaaab93, 0xcfc9ad], MOSS = 0x5f9e5a;
const crystalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, flatShading: true, emissive: 0x7a22e0, emissiveIntensity: 0.4 });

export const build: IsleBuild = (assets, time, kit) => {
  const { rand, add, prop, block, scatter, coast, low } = kit;
  kit.dock(); kit.shop();
  const fire = kit.campfire(-8.6, -5.4, [[0.9, 'log'], [3.2, 'bench']]);
  block(-8.6, -5.4, 0.8);
  prop('crate1', -2.55, -25.4, 0.4, 0.75, 1); prop('barrel1', 2.55, -25.4, 0, 0.75, 1);

  const stone = () => STONE[(rand() * 3) | 0];
  const moss = (x: number, y: number, z: number, r: number) => kit.small.push(place(soft(blob(r, 0, MOSS, rand, 0.25, 0.05), 75), x, y, z, rand() * 6, [1.3, 0.35, 1]));
  /** khối đá xếp */
  const block3 = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => add(place(bbox(w, h, d, stone(), 0.1, Math.min(0.06, Math.min(w, h, d) * 0.25)), x, y, z, ry, 1, (rand() - 0.5) * 0.04, (rand() - 0.5) * 0.04));

  // ── tường kè hai bậc thềm, chừa cửa cầu thang ở mặt bắc ──
  for (const [half, lvl] of [[9.55, 0], [6.55, 1]] as const) {
    for (let side = 0; side < 4; side++) for (let u = -half; u < half - 0.1; u += 1.15) {
      const m = u + 0.57;
      if (side === 0 && Math.abs(m) < 1.9) continue;
      const [x, z] = side === 0 ? [m, 8 - half] : side === 1 ? [half, 8 + m] : side === 2 ? [m, 8 + half] : [-half, 8 + m];
      const inx = side === 1 ? -0.9 : side === 3 ? 0.9 : 0, inz = side === 0 ? 0.9 : side === 2 ? -0.9 : 0;
      const bot = heightAt(x - inx, z - inz) - 0.25, top = heightAt(x + inx, z + inz) + 0.12, ry = side % 2 ? Math.PI / 2 : 0;
      if (top - bot < 0.3 || rand() < 0.07) continue;
      block3(1.1, top - bot, 0.6, x, (top + bot) / 2, z, ry);
      block3(1.18, 0.14, 0.74, x, top + 0.07, z, ry);
      if (rand() < 0.3) moss(x, top + 0.16, z, 0.3 + rand() * 0.2);
    }
    // bậc thang
    const zIn = 8 - half + 0.9, zOut = 8 - half - 0.75, y0 = heightAt(0, zOut) - 0.05, y1 = heightAt(0, zIn) + 0.04, n = 5;
    for (let i = 0; i < n; i++) {
      const h = ((y1 - y0) * (i + 1)) / n, z = zOut + ((zIn - zOut) * (i + 0.5)) / n;
      block3(3.6, h + 0.3, (zIn - zOut) / n + 0.03, 0, y0 + h / 2 - 0.15, z);
    }
    for (const x of [-2.1, 2.1]) {
      const y = heightAt(x, zIn);
      block3(0.6, y - y0 + 0.9, 0.6, x, (y + 0.9 + y0) / 2, zOut + 0.5);
      kit.glow.push(place(paint(new THREE.OctahedronGeometry(0.2), lvl ? 0xc07bff : 0x7dffd0), x, y + 1.18, zOut + 0.5, 0.7, [1, 1.4, 1]));
      block(x, zOut + 0.5, 0.45);
    }
  }

  // ── đền: bệ, vòng cột, xà đá và trán tường sứt ──
  const T = POI.temple, base = heightAt(T.x, T.z);
  block3(7.4, 0.5, 5.6, T.x, base, T.z + 0.2); block3(6.6, 0.3, 4.9, T.x, base + 0.38, T.z + 0.2);
  const fy = base + 0.53, col = (x: number, z: number, h: number) => {
    add(place(bbox(0.72, 0.18, 0.72, stone()), x, fy + 0.09, z));
    add(place(scyl(0.24, 0.3, h, 14, stone()), x, fy + 0.18 + h / 2, z, rand()));
    add(place(bbox(0.7, 0.2, 0.7, stone()), x, fy + 0.28 + h, z));
    if (rand() < 0.5) moss(x + 0.2, fy + 0.2, z - 0.25, 0.22);
  };
  for (const x of [-2.8, -1.1, 1.1, 2.8]) col(T.x + x, T.z - 1.6, 3.1);
  for (const x of [-2.8, 2.8]) col(T.x + x, T.z + 0.3, 3.1);
  col(T.x - 2.8, T.z + 2.2, 3.1); col(T.x - 1.1, T.z + 2.2, 1.7); col(T.x + 1.1, T.z + 2.2, 2.4); col(T.x + 2.8, T.z + 2.2, 0.9);
  const ly = fy + 3.6;
  block3(6.5, 0.42, 0.75, T.x, ly, T.z - 1.6); block3(0.7, 0.4, 2.6, T.x - 2.8, ly, T.z - 0.45); block3(0.7, 0.4, 2.6, T.x + 2.8, ly, T.z - 0.45);
  block3(0.7, 0.38, 2.4, T.x - 2.8, ly - 0.02, T.z + 1.35);
  const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-3.3, 0), new THREE.Vector2(3.3, 0), new THREE.Vector2(1.5, 0.75), new THREE.Vector2(0.9, 0.55), new THREE.Vector2(0, 1.35)]), { depth: 0.5, bevelEnabled: false });
  add(place(paint(gable, 0xc0bda2, 0.1, rand), T.x, ly + 0.2, T.z - 1.85));
  kit.glow.push(place(paint(new THREE.OctahedronGeometry(0.26), 0x9a5cff), T.x, ly + 0.66, T.z - 1.88, 0, [1, 1.3, 0.4]));
  block3(1.3, 0.8, 0.9, T.x, fy + 0.4, T.z + 0.8);
  for (let i = 0; i < 9; i++) moss(T.x - 3 + rand() * 6, ly + 0.22, T.z - 1.6 + (rand() - 0.5) * 0.3, 0.22 + rand() * 0.22);
  // cột đổ nằm dưới chân thềm
  for (const [x, z, ry] of [[-4.6, -0.6, 0.4], [-13, 2, 2.2], [12, 14, 1]] as const) {
    add(place(scyl(0.3, 0.34, 2.4, 14, stone()), x, heightAt(x, z) + 0.26, z, ry, 1, 0, Math.PI / 2)); block(x, z, 0.8);
  }

  // ── vòm, cột, tượng cáo ──
  const relic = (name: string, x: number, z: number, ry: number, s: number, y = heightAt(x, z) - 0.08, rz = 0) =>
    add(place(tint(kit.shape(name), 0xb3b39a), x, y, z, ry, s, 0, rz));
  relic('archRound', 0, -3.3, 0, 1.1); block(-1.5, -3.3, 0.35); block(1.5, -3.3, 0.35);
  for (const [name, x, z, s] of [['column', -5.2, 3.6, 1], ['columnBroken', 5.2, 3.8, 1], ['columnBroken', -8, 9, 1.1], ['column', 8, 12, 1.1], ['columnBroken', 8.2, 6, 0.9], ['column', -13.5, -3, 1.15], ['columnBroken', -11.5, -4.8, 1], ['columnBroken', 4.6, -0.4, 0.8]] as const) {
    relic(name, x, z, rand() * 6, s); block(x, z, 0.5); moss(x + 0.3, heightAt(x, z) + 0.08, z, 0.4);
  }
  relic('archRound', -14, 11, 0.9, 1, heightAt(-14, 11) - 0.5, 0.12); block(-14, 11, 1.2);
  const F = POI.statue;
  add(place(scyl(0.8, 0.95, 0.35, 14, stone()), F.x, heightAt(F.x, F.z) + 0.05, F.z));
  relic('statueFox', F.x, F.z, F.ry, 1.25, heightAt(F.x, F.z) + 0.18);

  // rương và đầu lâu cạnh thềm đền
  prop('chestClosed', T.x + 4.5, T.z - 2.3, Math.PI + 0.5); prop('skull2', T.x - 4.4, T.z - 2.6, Math.PI - 0.5, 0.65);

  // ── tinh thể tím ──
  const gems: THREE.BufferGeometry[] = [];
  const gem = (name: string, x: number, z: number, s: number, rz = 0) => { gems.push(place(kit.shape(name), x, heightAt(x, z) - 0.15, z, rand() * 6, s, 0, rz)); };
  const C = POI.crystal;
  gem('crystal1', C.x, C.z, 1.5); gem('crystal2', C.x - 1.3, C.z - 0.5, 1.1, 0.3); gem('crystal2', C.x + 1.2, C.z + 0.6, 1.3, -0.25); gem('mineral', C.x + 0.4, C.z - 1.3, 0.8);
  for (let i = 0; i < 9; i++) { const a = i * 0.7, x = C.x + Math.cos(a) * (1.5 + rand()), z = C.z + Math.sin(a) * (1.5 + rand()); gems.push(place(shard(0.16 + rand() * 0.14, 0.4 + rand() * 0.8, 5, 0x6a2fc0, 0xd9a8ff, rand), x, heightAt(x, z) - 0.08, z, a, 1, (rand() - 0.5) * 0.6, (rand() - 0.5) * 0.6)); }
  gem('crystal2', -10, 14, 0.9, 0.2); gem('mineral', 17, 6, 0.9); gem('crystal2', 2, 18, 0.8);
  const gemMesh = new THREE.Mesh(merge(gems), crystalMat);
  gemMesh.castShadow = true; kit.extra.push(gemMesh);

  // ── xác tàu mắc cạn bãi tây ──
  const wa = Math.PI - 0.04, [wx, wz] = coast(wa, -1.2);
  prop('wreck', wx, wz, 0.55, 1.15, -0.9, 0.08, 0.2, true);
  for (const k of [-2.4, 0, 2.4]) block(wx + Math.sin(0.55) * k, wz + Math.cos(0.55) * k, 1.7);
  for (let i = 0; i < 7; i++) { const [x, z] = coast(wa + (rand() - 0.5) * 0.45, rand() * 2.5 - 0.3); add(place(bbox(0.14, 0.1, 0.7 + rand(), 0x7a5a42), x, Math.max(0, heightAt(x, z)) + 0.06, z, rand() * 6, 1, (rand() - 0.5) * 0.3)); }
  prop('barrel1', ...coast(wa + 0.2, 1.4), 1, 0.8, undefined, 1.3); prop('crate1', ...coast(wa - 0.22, 1.8), 0.4, 0.8);

  // ── cây, đá, bụi, hoa ──
  for (const [a, inset, h] of [[-2.55, 3, 5], [-2.3, 4.5, 4], [-0.6, 2.5, 5.6], [-0.4, 4, 4.4], [0.35, 3, 5.8], [0.85, 4, 4.6], [1.35, 3, 6], [1.85, 4.5, 4.8], [2.35, 3.2, 5.4], [-2.95, 4.5, 4.2]] as const) {
    const [x, z] = coast(a, inset);
    kit.palmAt(x, z, h, a + rand() - 0.5, 0.8 + rand(), 0xc4f4f0);
  }
  for (const [x, z, s] of [[-15, 5, 1.1], [14, 12, 1.2], [-6, 18, 1], [6, 19, 0.9], [-12.5, 15, 0.9]]) { // cây cổ thụ tán tròn
    const y = low(x, z, 0.6);
    kit.burn(243);
    kit.tree(x, z, y, 5 * s, 0x86dcd0);
    block(x, z, 0.6 * s);
  }
  for (const [a, inset, r] of [[-2.4, -0.3, 1.3], [-0.6, -0.4, 1.4], [0.5, 0, 1], [1.6, -0.5, 1.2], [2.5, -0.2, 0.9]]) { const [x, z] = coast(a, inset); kit.rock(x, z, r, 0x7f8d82); moss(x, heightAt(x, z) + r * 1.15, z, r * 0.6); block(x, z, r); }
  const onStone = (x: number, z: number) => Math.abs(x - T.x) < 4.4 && Math.abs(z - T.z) < 3.6;
  const LEAF = [0x3f9a68, 0x55b87a, 0x2f8a68], GRASS = [0x5fbf7a, 0x7fd08a, 0x3f9a68];
  scatter(40, 1.15, 7, 0.8, (x, y, z) => { if (!onStone(x, z)) kit.bush(x, y, z, 0.5 + rand() * 0.6, LEAF); });
  scatter(40, 0.9, 6, 0.5, (x, y, z) => { if (!onStone(x, z)) kit.fern(x, y, z, 0.7 + rand() * 0.7, LEAF); });
  // chỉ một phần điểm rải thành khóm, còn lại cỏ dồn quanh đá, gốc cây, mép đường
  let tufts = 0;
  scatter(260, 1.1, 8, 0.1, (x, _y, z) => { if (onStone(x, z)) return; rand(); rand(); kit.burn(20); if (tufts++ % 12 === 0) kit.clump(x, z, 3, 0.45, GRASS); });
  kit.meadow(GRASS);
  let patch = 0;
  scatter(22, 1.1, 5, 0.3, (x, _y, z) => {
    const hex = [0xc48bff, 0xffffff, 0x8fe8ff, 0xff9ad0][patch++ % 4];
    for (let i = 0; i < 5; i++) { const px = x + rand() - 0.5, pz = z + rand() - 0.5; kit.veg.push(flower(px, heightAt(px, pz), pz, hex, rand)); }
  });

  // ── đom đóm (đêm) ──
  const N = 70, flies = particles(N, 0.14);
  const home = Array.from({ length: N }, () => { const a = rand() * 6.283, r = Math.sqrt(rand()) * coastR(a) * 0.85, x = Math.cos(a) * r, z = Math.sin(a) * r; return V(x, Math.max(1, heightAt(x, z)) + 0.4 + rand() * 1.8, z); });
  flies.mat.color.set(0xc8ff6a).multiplyScalar(3);
  kit.extra.push(flies.points);

  const gemLight = new THREE.PointLight(0xb05cff, 8, 9, 1.6);
  gemLight.position.set(C.x - 0.5, heightAt(C.x, C.z) + 2, C.z - 1);
  const altar = new THREE.PointLight(0x9a6cff, 4, 8, 1.8);
  altar.position.set(T.x, fy + 1.8, T.z - 0.4);

  const boat = new THREE.Mesh(assets.prop('boat').clone().translate(0, -0.22, 0).scale(0.9, 0.9, 0.9), assets.solid);
  boat.position.set(-3.3, 0, -17.6); boat.rotation.set(0, 0.15, 0, 'YXZ'); boat.castShadow = true;

  const update: NonNullable<ReturnType<IsleBuild>['update']> = (_dt, now, env) => {
    const pulse = Math.sin(now * 1.6) * 0.5 + 0.5;
    crystalMat.emissiveIntensity = 0.3 + env.night * 1.5 + pulse * 0.25;
    gemLight.intensity = 6 + env.night * 30 + pulse * 3;
    altar.intensity = 2 + env.night * 14;
    flies.points.visible = env.night > 0.05;
    if (!flies.points.visible) return;
    flies.mat.opacity = Math.min(1, env.night * 1.4);
    for (let i = 0; i < N; i++) {
      const h = home[i], on = Math.sin(now * 2.3 + i * 4.1) > -0.5;
      flies.pos[i * 3] = h.x + Math.sin(now * 0.4 + i) * 0.9; flies.pos[i * 3 + 1] = on ? h.y + Math.sin(now * 0.9 + i * 2) * 0.35 : -20; flies.pos[i * 3 + 2] = h.z + Math.cos(now * 0.33 + i * 1.7) * 0.9;
    }
    flies.dirty();
  };

  return { ...kit.finish(), boats: [boat], fire, update, lights: [gemLight, altar] };
};
