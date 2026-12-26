// Đảo Băng Tâm: tuyết trắng xanh, sông băng dựng đứng, lều tuyết, thông phủ tuyết, băng trôi và cáo.
import * as THREE from 'three';
import { OBSTACLES, POI, heightAt } from '../../sim/island.ts';
import { makeActor } from '../actors.ts';
import { V, bbox, scyl, soft, stone, type IsleBuild, type Palette } from '../kit.ts';
import { cyl, merge, paint, place } from '@hub/core/render/geometry.ts';
import { particles, shard } from './parts.ts';

export const palette: Palette = {
  grass: [0xdbe7f8, 0xcddcf3, 0xe8f0fc], sand: 0xc3d3e8, sand2: 0xd2e0f1, wet: 0x8ea6c4, rock: 0x7e93b8, dirt: 0xa3b8d6, path: 0xa9b7cf,
  shoal: 0xbfdde0, mid: 0x5cacc4, deep: 0x2e7ea0,
  layers: [0xdfeaf8, 0x93b8d8, 0x5d7fa8, 0x3c4f75],
  water: [0xb4f0f2, 0x54c0da, 0x2e92bc, 0x1f749e],
  tint: 0xc3d8f5, tintK: 0.6,
  paths: [[0, -8, 0.4, -4.8], [0.4, -4.8, POI.shop.x - 1.2, -6], [0.4, -4.8, -2.6, -5.6], [-2.6, -5.6, -4.6, -3.4], [-2.6, -5.6, -7, -0.6], [0.4, -4.8, 2.5, 1.5], [2.5, 1.5, 6, 6.5]],
  crabs: [],
  islet: [0x7e93b8, 0xe8f0fc, 0x5d7fa8], isletTrees: false,
  color(_x, y, _z, ny, c) {
    if (y > 8.5 && ny > 0.6) c.setHex(0xeef4ff);
    else if (y > 1.2 && ny < 0.76) c.setHex(ny < 0.6 ? 0x7590bc : 0x9db4d8);
  },
};

const iceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.05, flatShading: true, emissive: 0x1a6fa8, emissiveIntensity: 0.22 });
const SNOW = 0xe4eefc, PINE = [0x2f6a68, 0x3a7a70, 0x285a62];

export const build: IsleBuild = (assets, time, kit) => {
  const { rand, add, prop, block, scatter, low, coast } = kit;
  const ice: THREE.BufferGeometry[] = [];
  const iceAt = (x: number, z: number, r: number, h: number, y = heightAt(x, z) - 0.3, lean = 0.12) =>
    ice.push(place(shard(r, h, 6, 0x2f8fc4, 0xd4f3ff, rand), x, y, z, rand() * 6, 1, (rand() - 0.5) * lean * 2, (rand() - 0.5) * lean * 2));

  kit.dock(); kit.shop();
  const fire = kit.campfire(POI.fire.x, POI.fire.z, [[0.4, 'log'], [2.4, 'log'], [4.4, 'bench']]);
  prop('crate1', 5.75, -25.5, 0.3, 0.7, 1); prop('bucketFish', 4.3, -25.35, 1, 0.8, 1); prop('barrel1', 5.05, -25.4, 0, 0.75, 1);

  // ── sông băng: cụm chóp lớn trên đỉnh, lưỡi băng đổ xuống biển phía đông nam ──
  const S = POI.spire;
  iceAt(S.x, S.z, 1.9, 8.5, heightAt(S.x, S.z) - 0.8, 0.05);
  for (let i = 0; i < 9; i++) { const a = i * 0.72 + rand(), d = 1.3 + rand() * 1.7, x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d; iceAt(x, z, 0.55 + rand() * 0.6, 2 + rand() * 4, heightAt(x, z) - 0.8, 0.28); }
  const ang = Math.atan2(S.z, S.x), dx = Math.cos(ang), dz = Math.sin(ang);
  for (let t = 3; t < 17; t += 0.75) for (const side of [-1, 0, 1]) {
    const w = 0.9 + t * 0.09, x = S.x + dx * t - dz * side * w + (rand() - 0.5) * 0.5, z = S.z + dz * t + dx * side * w + (rand() - 0.5) * 0.5, y = heightAt(x, z);
    if (y < -1.2) continue;
    iceAt(x, z, 0.7 + rand() * 0.45, (side ? 0.8 : 0.45) + rand() * (side ? 1.4 : 0.5), Math.max(y, -0.3) - 0.35, 0.2);
    if (y > 0 && !side) block(x, z, 1.6);
  }

  // ── lều tuyết ──
  const G = POI.igloo, gy = low(G.x, G.z, 2) - 0.05, R = 2.3;
  const gx = Math.sin(G.ry), gz = Math.cos(G.ry);
  /** toạ độ theo lều: u sang phải, v ra cửa */
  const at = (u: number, y: number, v: number) => V(G.x + gz * u + gx * v, gy + y, G.z - gx * u + gz * v);
  add(place(soft(paint(new THREE.SphereGeometry(R - 0.14, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2), 0x8fa8cc)), G.x, gy, G.z));
  for (let row = 0; row < 6; row++) {
    const e = ((row + 0.5) / 6.6) * (Math.PI / 2), r = Math.cos(e) * R, y = Math.sin(e) * R, n = Math.max(6, Math.round(r * 8.5));
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) / n) * Math.PI * 2, x = G.x + Math.sin(a) * r, z = G.z + Math.cos(a) * r;
      if (row < 3 && Math.cos(a - G.ry) > 0.86) continue;
      add(place(bbox((r * 6.283) / n - 0.05, 0.54, 0.24, row % 2 ? 0xe9f1ff : 0xd6e4fa, 0.07, 0.07), x, gy + y, z, a, 1, -e));
    }
  }
  add(place(scyl(0.45, 0.62, 0.28, 12, SNOW), G.x, gy + R, G.z));
  // đường hầm cửa: các vòng cung khối tuyết
  for (let j = 0; j < 3; j++) for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI, p = at(Math.cos(a) * 0.86, Math.sin(a) * 0.95 + 0.08, R - 0.25 + j * 0.46);
    add(place(bbox(0.5, 0.3, 0.44, (i + j) % 2 ? 0xe9f1ff : 0xc9dbf6, 0.06, 0.07), p.x, p.y, p.z, G.ry, 1, 0, a - Math.PI / 2));
  }
  const door = at(0, 0.42, R - 0.05);
  kit.glow.push(place(paint(new THREE.CircleGeometry(0.68, 10, 0, Math.PI), 0xff9a3c), door.x, gy + 0.05, door.z, G.ry, [1, 1.15, 1]));
  const lp = at(1.25, 1.15, R + 0.7);
  add(place(scyl(0.05, 0.06, 1.2, 8, 0x5a4256), lp.x, gy + 0.55, lp.z)); kit.lamp(lp.x, gy + 1.28, lp.z, 1.2);
  for (const v of [2.4, 3]) { const p = at(0, 0, v); block(p.x, p.z, 0.8); }
  const warm = new THREE.PointLight(0xffa040, 6, 9, 1.8);
  warm.position.copy(at(0, 0.8, R + 1.1));

  // ── thông phủ tuyết ──
  const pine = (x: number, z: number, h: number) => {
    const y = heightAt(x, z) - 0.1, hex = PINE[(rand() * 3) | 0], ry = rand() * 6;
    add(place(scyl(h * 0.035, h * 0.05, h * 0.3, 7, 0x6b4a45), x, y + h * 0.15, z));
    for (let i = 0; i < 3; i++) {
      const r = h * (0.27 - i * 0.055), th = h * 0.34, cy = y + h * (0.34 + i * 0.22);
      add(place(soft(paint(new THREE.ConeGeometry(r, th, 7), hex, 0.04, rand)), x, cy, z, ry + i));
      add(place(soft(paint(new THREE.ConeGeometry(r * 0.66, th * 0.62, 7, 1, true), SNOW, 0.03, rand)), x, cy + th * 0.215, z, ry + i));
    }
    block(x, z, h * 0.12);
  };
  for (const [a, inset, h] of [[-2.55, 3, 3.8], [-2.8, 4.5, 4.6], [3.05, 4, 3.4], [2.75, 5.5, 4.2], [2.35, 4, 3.6], [2.0, 5, 4.8], [1.65, 3.5, 3.2], [-0.45, 3.5, 3.4], [-0.15, 5, 4.4], [0.15, 3, 3], [-0.8, 3.2, 2.8]] as const) {
    const [x, z] = coast(a, inset); pine(x, z, h); pine(x + 1.4, z + 0.9, h * 0.65);
  }
  scatter(26, 1.3, 8.5, 1, (x, _y, z) => { if (Math.hypot(x - G.x, z - G.z) > 4.5 && Math.hypot(x - S.x, z - S.z) > 5.5 && Math.hypot(x - POI.fire.x, z - POI.fire.z) > 3.5 && !(z < -2 && Math.abs(x) < 9)) pine(x, z, 1.8 + rand() * 2); });

  // ── đá, bụi tuyết, cây khô ──
  for (const [a, inset, s] of [[-2.35, 0, 1.3], [-0.6, -0.2, 1.5], [3.14, -0.3, 1], [2.2, 0, 1.2], [1.35, -0.6, 0.9], [-2.95, 0.4, 0.8]] as const) {
    const [x, z] = coast(a, inset); prop('rockSnow', x, z, rand() * 6, s, heightAt(x, z) - 0.15, 0, 0, true); block(x, z, s);
  }
  scatter(12, 1.2, 8, 0.8, (x, y, z) => { prop('rockSnow', x, z, rand() * 6, 0.35 + rand() * 0.45, y - 0.1); block(x, z, 0.5); });
  scatter(16, 1.1, 6, 0.7, (x, y, z) => prop('bushSnow', x, z, rand() * 6, 0.55 + rand() * 0.5, y - 0.08));
  for (const [x, z] of [[-12.5, -4], [13.5, -1], [-4, 7]]) { prop('deadSnow', x, z, rand() * 6, 0.75, heightAt(x, z) - 0.1, 0, 0, true); block(x, z, 0.3); }
  // cỏ khô ló khỏi tuyết thành khóm
  let tufts = 0;
  scatter(90, 0.9, 5, 0.3, (x, _y, z) => { rand(); rand(); kit.burn(20); if (tufts++ % 3 === 0) kit.clump(x, z, 3, 0.35, [0x9aa9b0, 0xb6a98c], 0.7, 0.15); });
  // ụ tuyết
  scatter(34, 1.1, 7, 0.4, (x, y, z) => kit.small.push(place(stone(0.35 + rand() * 0.45, SNOW, rand, 0.15, 0.02), x, y - 0.06, z, rand() * 6, [1.4, 0.4, 1.2])));
  // khối băng xếp ở bãi
  for (const [x, z, ry] of [[10.6, -7.2, 0.3], [11.6, -6.6, -0.4], [11, -6.9, 0.8]] as const) prop('iceBlock', x, z, ry, 0.8, heightAt(x, z) + (ry > 0.5 ? 0.75 : 0));
  block(11.1, -6.9, 1.2);
  for (const [a, inset] of [[-0.95, -0.4], [-2.2, -0.9], [2.9, -1.2], [0.5, -0.8]] as const) { const [x, z] = coast(a, inset); prop('iceBlock', x, z, rand() * 6, 1.1, -0.35, 0.15, 0.1, true); block(x, z, 0.8); }

  // ── băng trôi: chừa vành r 33-41 và toàn bộ phía trước cầu cho thuyền ──
  const floes: THREE.BufferGeometry[] = [];
  const floe = (a: number, r: number, size: number) => {
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    floes.push(place(shard(size, 0.75, 7, 0x6fb8d8, 0xeaf6ff, rand), x, -0.4, z, rand() * 6));
    floes.push(place(cyl(size * 0.34, size * 0.42, 0.14, 7, SNOW), x, 0.36, z, rand() * 6));
    if (size > 1.6) floes.push(place(shard(size * 0.4, 1 + rand() * 1.6, 5, 0x6fc4e8, 0xf4fbff, rand), x + size * 0.2, 0.2, z, rand() * 6, 1, 0.1));
    OBSTACLES.push({ x, z, r: size * 0.9 });
  };
  for (const [a, r, s] of [[-0.55, 46, 2.6], [-0.3, 43, 1.3], [0.35, 47, 2], [0.95, 44, 3], [1.15, 48, 1.4], [1.8, 46, 1.8], [2.5, 43, 2.4], [2.72, 47, 1.2], [3.35, 45, 2.8], [3.7, 48, 1.5],
    [0.05, 31.5, 0.8], [1.35, 31, 1], [2.15, 31.5, 0.7], [3.1, 31, 0.9]] as const) floe(a, r, s);

  const floeMesh = new THREE.Mesh(merge(floes), iceMat), iceMesh = new THREE.Mesh(merge(ice), iceMat);
  iceMesh.castShadow = true; iceMesh.receiveShadow = true; floeMesh.receiveShadow = true;
  kit.extra.push(iceMesh, floeMesh);

  // ── lấp lánh quanh sông băng ──
  const glint = particles(36, 0.13);
  const gp = Array.from({ length: 36 }, (_, i) => V(S.x + Math.cos(i * 2.4) * (1 + rand() * 4), heightAt(S.x, S.z) + rand() * 6, S.z + Math.sin(i * 2.4) * (1 + rand() * 4)));
  glint.mat.color.set(0x9fe6ff);
  kit.extra.push(glint.points);

  // ── cáo đi dạo phía tây ──
  const fox = makeActor(assets, 'fox', 0.75);
  fox.root.traverse((o) => { o.castShadow = false; });
  const route = [[-12, -2.5], [-13.5, 3], [-12.5, 7], [-8, 7.5], [-10.5, 4.5], [-13, -0.5]];
  let wp = 1, wait = 0, walking = false;
  fox.root.position.set(route[0][0], heightAt(route[0][0], route[0][1]), route[0][1]);
  kit.extra.push(fox.root);

  const boat = new THREE.Mesh(assets.prop('boat').clone().translate(0, -0.22, 0).scale(0.9, 0.9, 0.9), assets.solid);
  boat.position.set(-3.3, 0, -17.6); boat.rotation.set(0, 0.15, 0, 'YXZ'); boat.castShadow = true;

  const update: NonNullable<ReturnType<IsleBuild>['update']> = (dt, now, env) => {
    iceMat.emissiveIntensity = 0.18 + env.night * 0.75;
    warm.intensity = 5 + env.night * 14 + Math.sin(now * 9) * 0.5;
    floeMesh.position.y = Math.sin(now * 0.9) * 0.05;
    glint.mat.opacity = 0.5 + env.night * 0.5;
    for (let i = 0; i < gp.length; i++) {
      const p = gp[i], on = Math.sin(now * 1.7 + i * 5.3) > 0.55;
      glint.pos[i * 3] = p.x; glint.pos[i * 3 + 1] = on ? p.y + Math.sin(now * 0.5 + i) * 0.3 : -20; glint.pos[i * 3 + 2] = p.z;
    }
    glint.dirty();
    fox.mixer.update(dt);
    const f = fox.root.position;
    if (!walking) { if ((wait -= dt) <= 0) { walking = true; fox.play('Walk'); } return; }
    const tx = route[wp][0] - f.x, tz = route[wp][1] - f.z, d = Math.hypot(tx, tz), step = 0.9 * dt;
    if (d <= step) { wp = (wp + 1) % route.length; if (wp % 2 === 0) { walking = false; wait = 2.5 + (wp % 3) * 1.5; fox.play('Idle'); } return; }
    f.x += (tx / d) * step; f.z += (tz / d) * step; f.y = heightAt(f.x, f.z);
    fox.root.rotation.y = Math.atan2(tx, tz);
  };

  const base = kit.finish();
  return { ...base, boats: [boat], fire, update, lights: [warm] };
};
