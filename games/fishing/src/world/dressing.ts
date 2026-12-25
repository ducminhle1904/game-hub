// Vịnh Hoàng Hôn: nhà, sạp, lửa trại, hải đăng, cây đá, thuyền buồm.
import * as THREE from 'three';
import type { Assets, Env } from '../contracts.ts';
import { POI, heightAt } from '../sim/island.ts';
import { ATMOS } from './atmos.ts';
import { STONE, WOOD_D, bbox, scyl, soft, type Dressing, type IsleExtras, type Kit, type Palette } from './kit.ts';
import { box, merge, paint, place } from '@hub/core/render/geometry.ts';
import { flower } from './veg.ts';

export const palette: Palette = {
  grass: [0x86c440, 0x66ad3a, 0x9ed04a], sand: 0xf6d48d, sand2: 0xeac47c, wet: 0xcf9a62, rock: 0x9d8276, dirt: 0xd39a62, path: 0xdcab6e,
  shoal: 0xd9cf94, mid: 0x34a094, deep: 0x1b7480, layers: [0xc9a06a, 0xa8663f, 0x7d4a3c, 0x5c3b42], water: [0x7df5d4, 0x22c4bc, 0x1b8f98, 0x0f6f80],
  tint: 0xffc7a2, tintK: 0,
  paths: [[0, -8, 0.4, -4.5], [0.4, -4.5, 5, -6], [0.4, -4.5, -5.4, -2.6], [0.4, -4.5, 2.5, 1], [2.5, 1, 6.5, 2], [2.5, 1, -2.2, 7.6]],
  crabs: [-1.95, -1.15], islet: [0x8d6f86, 0x5f9a62, 0xc9a27e], isletTrees: true,
};

const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
// tia đèn hải đăng quét đêm: hai nón mờ cộng sáng
const beamU = { uA: { value: 0 } };
const beamMat = new THREE.ShaderMaterial({
  uniforms: beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
  vertexShader: 'varying float vD; void main(){ vD = abs(position.x) / 26.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform float uA; varying float vD; void main(){ gl_FragColor = vec4(1., .86, .55, pow(max(1. - vD, 0.), 1.6) * uA); }',
});

export function build(_assets: Assets, _time: { value: number }, kit: Kit): Dressing & Partial<IsleExtras> {
  const { rand, small, veg, glow, add, shape, prop, block, lamp, lampPost, campfire, low, free, scatter, rock, palmAt, coast } = kit;
  kit.dock(); kit.shop();
  prop('crate1', 3.6, -27.9, 0.3, 0.75, 1); prop('bucket', 2.95, -28, 1, 1.1, 1); prop('barrel1', -3.65, -27.85, 0, 0.8, 1);

  // ── nhà ──
  const h = POI.hut, t = POI.tavern;
  prop('hut1', h.x, h.z, h.ry, 1, low(h.x, h.z, 2));
  prop('hut2', 13.8, -1.6, -Math.PI / 2 - 0.25, 0.8, low(13.8, -1.6, 2)); block(13.8, -1.6, 2.8);
  const houseY = low(t.x, t.z, 3) + 0.1;
  prop('house', t.x, t.z, t.ry, 1, houseY);
  // khối đổ bóng thay cho nhà (vô hình) để không vẽ bóng model nhiều tam giác
  const proxy = new THREE.Mesh(merge([place(box(7, 3, 2.6, 0), 0, 1.5, 0), place(box(3.5, 1.6, 2, 0), -1, 3.6, 0)]), proxyMat);
  proxy.position.set(t.x, houseY, t.z); proxy.castShadow = true;
  lampPost(-0.4, 6.6, heightAt(-0.4, 6.6), -1);
  for (const [name, x, z, sc] of [['barrel2', 5.7, 1.4, 0.9], ['barrel1', 5.3, 2.3, 0.9], ['crate1', 11.3, 1.1, 0.9], ['barrel1', 2.6, 9.4, 1], ['crate1', -8, 9.8, 1], ['logs', 12, 6, 1.2]] as const) { prop(name, x, z, rand() * 6, sc); block(x, z, 0.5); }

  // ── lửa trại ──
  const F = POI.fire, fire = campfire(F.x, F.z);
  prop('logs', -10, -0.4, 0.8); prop('crate1', -9.7, -3, 0.5, 0.7); lamp(-9.7, heightAt(-9.7, -3) + 0.72, -3);
  prop('signArrow', 1.95, -6.4, -0.3); block(1.95, -6.4, 0.25);
  prop('anchor', -4.6, -8.3, 0.7, 0.11, heightAt(-4.6, -8.3) + 0.3, -0.35);

  // ── hải đăng ──
  {
    const L = POI.light, base = low(L.x, L.z, 1.8) - 0.2, top = heightAt(L.x, L.z);
    const at2 = (g: THREE.BufferGeometry, y: number, ry = 0) => add(place(g, L.x, y, L.z, ry));
    at2(scyl(2.1, 2.45, top - base + 0.7, 18, STONE), (top + 0.7 + base) / 2);
    let y = top + 0.7;
    for (let i = 0; i < 5; i++) { const r0 = 1.55 - i * 0.14, r1 = r0 - 0.14; at2(scyl(r1, r0, 1.35, 18, i % 2 ? 0xfff0e0 : 0xe4503f, 0.06), y + 0.675); y += 1.35; }
    at2(scyl(1.3, 1.1, 0.25, 18, 0x5a4256), y + 0.12);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; add(place(box(0.07, 0.5, 0.07, 0x5a4256), L.x + Math.cos(a) * 1.2, y + 0.5, L.z + Math.sin(a) * 1.2)); }
    at2(paint(new THREE.TorusGeometry(1.2, 0.04, 3, 20).rotateX(Math.PI / 2), 0x5a4256), y + 0.75);
    glow.push(place(scyl(0.62, 0.62, 0.95, 14, 0xffc862), L.x, y + 0.72, L.z));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; add(place(box(0.08, 1, 0.08, 0x5a4256), L.x + Math.cos(a) * 0.64, y + 0.74, L.z + Math.sin(a) * 0.64)); }
    at2(scyl(0.85, 0.85, 0.14, 16, 0x5a4256), y + 1.27);
    at2(soft(paint(new THREE.ConeGeometry(1.05, 1.05, 8), 0xd9443a, 0.03, rand)), y + 1.85);
    at2(paint(new THREE.OctahedronGeometry(0.17), 0xffd76a), y + 2.5);
    const dz = -1.55;
    add(place(bbox(0.8, 1.35, 0.2, WOOD_D), L.x, top + 1.35, L.z + dz));
    for (const [wy, wz] of [[3.4, -1.33], [6, -1.06]]) add(place(bbox(0.34, 0.46, 0.16, 0x4a3a55), L.x, top + wy, L.z + wz));
  }

  // ── cây, bụi, đá, cỏ, hoa ──
  // [góc bờ, lùi vào, cao] – dày ở hai mũi ôm vịnh
  for (const [a, inset, hh] of [[-2.55, 2.2, 6.2], [-2.4, 3.8, 4.8], [-2.3, 1.8, 5.2], [-2.75, 3, 5.4], [-0.72, 2, 6], [-0.55, 3.6, 4.6], [-0.42, 1.8, 5.6], [-0.9, 3.4, 5],
    [0.1, 2.5, 5.4], [0.55, 3, 6.4], [0.95, 2.2, 4.8], [1.45, 4, 5.8], [1.9, 2.4, 5], [2.55, 3, 6.2], [3.05, 2.4, 5.2], [-3.0, 4.5, 4.6]] as const) {
    const [x, z] = coast(a, inset); palmAt(x, z, hh, a + (rand() - 0.5) * 0.6, 1 + rand() * 1.4);
  }
  palmAt(-10.4, -3.8, 5.6, -0.3, 1.2); palmAt(11.8, -7.2, 5, -2.2, 1.6); palmAt(4.2, 6.2, 5.8, 2.4, 0.8);

  for (const [a, inset, r] of [[-2.45, 0.2, 1.5], [-2.62, -0.8, 1.1], [-2.3, -0.6, 0.6], [-0.62, 0, 1.6], [-0.48, -1, 0.9], [-0.8, -0.7, 0.55], [-1.25, -1.6, 0.5], [-1.9, -2, 0.6], [0.3, -0.5, 1.2], [1.2, 0, 0.9], [2.2, -0.6, 1.3], [2.85, 0.2, 0.8], [-3.05, -0.4, 1]] as const) {
    const [x, z] = coast(a, inset); rock(x, z, r); rock(x + r * 1.2, z + r * 0.5, r * 0.5); block(x, z, r);
  }
  for (const [x, z, r] of [[-12.5, -5, 0.9], [-6, 4.5, 0.7], [16, 7, 1.2], [-17, 4, 1.4], [-14, 14, 1], [7, 14, 0.9]]) { rock(x, z, r); block(x, z, r); }
  // khóm đá trên sườn đồi hải đăng
  for (let i = 0; i < 14; i++) { const a = rand() * 6.28, d = 3 + rand() * 4, x = POI.light.x + Math.cos(a) * d, z = POI.light.z + Math.sin(a) * d; if (free(x, z, 0.5)) rock(x, z, 0.3 + rand() * 0.6); }

  const LEAF = [0x4f9e3e, 0x6db640, 0x3c8a4a], GRASS = [0x6fb63c, 0x8cc944, 0x57a23a];
  scatter(30, 1.15, 6, 0.9, (x, y, z) => { if (Math.hypot(x - POI.fire.x, z - POI.fire.z) > 4) kit.bush(x, y, z, 0.6 + rand() * 0.55, LEAF); });
  scatter(34, 0.9, 5, 0.5, (x, y, z) => kit.fern(x, y, z, 0.8 + rand() * 0.6, [0x4fae3c, 0x6cbf3a, 0x3d9a44]));
  // bãi cỏ: chỉ một phần điểm rải thành khóm, còn lại cỏ dồn quanh đá, gốc cây, mép đường
  let tufts = 0;
  scatter(320, 1.1, 8, 0.1, (x, _y, z) => { rand(); rand(); kit.burn(20); if (tufts++ % 12 === 0) kit.clump(x, z, 3, 0.45, GRASS); });
  scatter(70, 0.35, 1.05, 0.2, (x, y, z) => { kit.burn(20); if (tufts++ % 3 === 0) kit.clump(x, z, 2, 0.3, [0xb9b255], 0.75, 0); });
  kit.meadow(GRASS);
  // hoa mọc thành khóm
  const petal = [0xff6f91, 0xffe066, 0xffffff, 0xc792ff, 0xff8a4c];
  let patch = 0;
  scatter(30, 1.1, 5, 0.3, (x, _, z) => {
    const hex = petal[patch++ % petal.length];
    for (let i = 0; i < 6; i++) { const px = x + (rand() - 0.5) * 1.1, pz = z + (rand() - 0.5) * 1.1; veg.push(flower(px, heightAt(px, pz), pz, hex, rand)); }
  });
  scatter(14, 1.2, 4, 0.2, (x, y, z) => small.push(place(shape('mushroom'), x, y - 0.02, z, rand() * 6, 0.6 + rand() * 0.6)));
  // vỏ sò, sao biển trên cát
  scatter(30, 0.25, 0.9, 0.1, (x, y, z) => small.push(place(paint(new THREE.ConeGeometry(0.13, 0.05, 5), rand() < 0.4 ? 0xff8a66 : 0xfff0dc), x, y + 0.03, z, rand() * 6)));

  const lightY = heightAt(POI.light.x, POI.light.z) + 0.7 + 6.75 + 0.72;
  const beamGeo = merge([-1, 1].map((d) => paint(new THREE.ConeGeometry(2.6, 26, 12, 1, true).rotateZ((d * Math.PI) / 2).translate(d * 13, 0, 0), 0xffffff)));
  const sweep = new THREE.Mesh(beamGeo, beamMat);
  sweep.position.set(POI.light.x, lightY, POI.light.z); sweep.renderOrder = 4;
  kit.extra.push(proxy, sweep);

  const out = kit.finish();
  // ── thuyền buồm neo (world/ cho nhấp nhô) ──
  const sail = new THREE.Mesh(shape('sailboat').translate(0, -0.35, 0).scale(0.9, 0.9, 0.9), kit.assets.solid);
  sail.position.set(9.5, 0, -17); sail.rotation.set(0, -0.55, 0, 'YXZ'); sail.castShadow = true; sail.receiveShadow = true;
  return {
    ...out, boats: [sail], fire,
    update(dt: number, _now: number, env: Env) {
      sweep.visible = ATMOS.night > 0.05; sweep.rotation.y += dt * 0.55;
      beamU.uA.value = env.night * (0.22 + env.fog * 0.2);
    },
  };
}
