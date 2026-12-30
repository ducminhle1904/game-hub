// Cây, bụi, đá: bốn BatchedMesh (cây, bụi thấp, đá, bóng đèn), loại theo ô. Xa thì đổi bản ~far. Mỗi vùng một sắc.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { rng } from '@hub/core/math.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { POND, RIM, SHELL, WORLD_R, type MapData, type Placed } from '../../../shared/map.ts';
import { Culler, bake, block, breathing, solid, swaying, type CullItem } from './materials.ts';
import { seeThrough } from './bend.ts';
import { meshHeight, regions } from './terrain.ts';

/** cao, rộng, màu của khối thay thế; nhóm; quãng bỏ hẳn */
const KINDS: Record<string, { h: number; w: number; c: number; group: 'tree' | 'low' | 'rock'; hide: number }> = {
  swirl1: { h: 3.8, w: 1, c: 0x9a2f6e, group: 'tree', hide: 999 }, swirl2: { h: 3.6, w: 1, c: 0xb0447e, group: 'tree', hide: 999 },
  lightTree1: { h: 3.6, w: 0.9, c: 0x2f7fa0, group: 'tree', hide: 999 }, lightTree2: { h: 3.4, w: 0.9, c: 0x3b6fb0, group: 'tree', hide: 999 },
  fern: { h: 1.5, w: 0.8, c: 0x3f8f3a, group: 'low', hide: 70 }, reed: { h: 0.6, w: 0.3, c: 0x8fc24a, group: 'low', hide: 34 }, bulb: { h: 0.9, w: 0.4, c: 0x8a3b8f, group: 'low', hide: 55 },
  rock1: { h: 1, w: 1.5, c: 0x6f7f78, group: 'rock', hide: 999 }, rock2: { h: 0.8, w: 1.5, c: 0x62756f, group: 'rock', hide: 999 },
  rock3: { h: 1.2, w: 1.4, c: 0x7a8a82, group: 'rock', hide: 999 }, rock4: { h: 0.7, w: 1.6, c: 0x6b7a80, group: 'rock', hide: 999 },
};
const FAR = 30, GROUPS = ['tree', 'low', 'rock', 'glow'] as const;
type Group = (typeof GROUPS)[number];
/** sắc cây theo vùng: đầm tím sẫm, đồi Rùa vàng, trại cũ xanh lạnh */
const TINT = { swamp: new THREE.Color(0.7, 0.55, 1.25), turtle: new THREE.Color(1.5, 1.25, 0.5), old: new THREE.Color(0.55, 0.9, 1.2) };
/** y: đặt sẵn độ cao (trên mai rùa), không tính theo đất */
type Plant = Placed & { y?: number };

export interface Flora { root: THREE.Group; dispose(): void }

export async function buildFlora(map: MapData): Promise<Flora> {
  const gltf = await loadGltf('/models/homebound/flora.glb').catch(() => null);
  const geoOf = (name: string): THREE.BufferGeometry | null => {
    const node = gltf?.scene.getObjectByName(name);
    if (!node) return null;
    const parts = bake(node);
    const g = parts.length === 1 ? parts[0] : mergeGeometries(parts)!;
    if (parts.length > 1) for (const p of parts) p.dispose();
    return g;
  };
  const all: Plant[] = [...map.flora, ...rimRocks(map), ...extras(map)];
  const geos: Record<Group, Map<string, THREE.BufferGeometry>> = { tree: new Map(), low: new Map(), rock: new Map(), glow: new Map() };
  for (const [name, k] of Object.entries(KINDS)) {
    const near = geoOf(name) ?? block(k.w, k.h, k.c);
    geos[k.group].set(name, near);
    const far = geoOf(`${name}~far`);
    if (far) geos[k.group].set(`${name}~`, far);
    const glow = geoOf(`${name}Glow`) ?? (!gltf && (name.startsWith('light') || name === 'bulb') ? block(0.3, 0.3, 0xffffff, k.h) : null);
    if (glow) geos.glow.set(name, glow);
    const glowFar = geoOf(`${name}Glow~far`);
    if (glowFar) geos.glow.set(`${name}~`, glowFar);
  }
  const trees = swaying(0.0065), lows = swaying(0.05), mats: Record<Group, THREE.Material> = { tree: seeThrough(trees.mat), low: seeThrough(lows.mat), rock: solid({ roughness: 0.9, color: new THREE.Color(0.82, 0.9, 1.3) }), glow: seeThrough(breathing(0xffc23c, 0.0065)) };
  for (const m of [trees.mat, lows.mat]) m.defines = { ...m.defines, LEAFY: '0.6' }; // lá, mũ nấm cho nắng xuyên qua
  const root = new THREE.Group(), meshes = {} as Record<Group, THREE.BatchedMesh>, ids = {} as Record<Group, Map<string, number>>, culler = new Culler();
  for (const group of GROUPS) {
    const set = geos[group];
    let v = 0, ix = 0;
    for (const g of set.values()) { v += g.attributes.position.count; ix += g.index!.count; }
    const mesh = new THREE.BatchedMesh(all.length, Math.max(1, v), Math.max(1, ix), mats[group]);
        mesh.castShadow = group === 'tree' || group === 'rock'; mesh.receiveShadow = group !== 'glow';
    if (group === 'tree') mesh.customDepthMaterial = trees.depth;
    culler.attach(mesh); meshes[group] = mesh; ids[group] = new Map();
    for (const [name, g] of set) { ids[group].set(name, mesh.addGeometry(g)); g.dispose(); }
    root.add(mesh);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), normal = new THREE.Vector3(), color = new THREE.Color(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const f of all) {
    const k = KINDS[f.m];
    if (!k) continue;
    const big = Math.hypot(f.x, f.z) > WORLD_R;
    // gốc theo điểm thấp nhất quanh chân đế, thân nghiêng một phần theo mặt đất (đá nhiều, cây ít)
    const foot = (k.group === 'rock' ? 0.6 : k.group === 'tree' ? 0.35 : 0.2) * f.s, H = (dx: number, dz: number) => meshHeight(map, f.x + dx, f.z + dz);
    const e = H(foot, 0), w = H(-foot, 0), so = H(0, foot), no = H(0, -foot);
    const lean = k.group === 'rock' ? 0.8 : k.group === 'tree' ? 0.2 : 0.6;
    normal.set((w - e) / (2 * foot), 1, (no - so) / (2 * foot)).normalize();
    tilt.setFromUnitVectors(up, normal.lerp(up, 1 - lean).normalize());
    // nghiêng theo dốc đã đỡ được phần `lean`, chỉ còn phải lún phần chênh còn lại
    const mid = H(0, 0), y = f.y ?? mid - (mid - Math.min(e, w, so, no, mid)) * (1 - lean * 0.6) - (k.group === 'rock' ? 0.16 * f.s : 0.08 * f.s);
    if (f.y !== undefined) tilt.identity();
    m.compose(p.set(f.x, y, f.z), q.setFromAxisAngle(up, (f.r * Math.PI) / 180).premultiply(tilt), s.set(f.s, f.s * (big ? 1.2 : 1), f.s));
    const reg = regions(map, f.x, f.z);
    color.setRGB(1, 1, 1).lerp(TINT.swamp, reg.swamp).lerp(TINT.turtle, reg.turtle).lerp(TINT.old, reg.old);
    const item: CullItem = { x: f.x, y: y + (k.h * f.s) / 2, z: f.z, rad: Math.max(k.h, k.w) * f.s * 0.8, hide: k.hide, lod: k.group === 'low' ? 22 : FAR, parts: [] };
    for (const group of [k.group, 'glow'] as const) {
      const near = ids[group].get(f.m);
      if (near === undefined) continue;
      const mesh = meshes[group], id = mesh.addInstance(near);
      mesh.setMatrixAt(id, m);
      if (group !== 'glow') mesh.setColorAt(id, color);
      item.parts.push({ mesh, id, near, far: ids[group].get(`${f.m}~`) ?? near });
    }
    culler.add(item);
  }
  return {
    root,
    dispose() { for (const g of GROUPS) { meshes[g].dispose(); mats[g].dispose(); } trees.depth.dispose(); lows.depth.dispose(); root.clear(); },
  };
}
/** đá lởm chởm trên vách, ngoài tầm đi nên không cần va chạm; thêm ít cây trên cao nguyên để chân trời không trọc */
function rimRocks(map: MapData): Placed[] {
  const rand = rng(map.seed + 11), out: Placed[] = [];
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2 + rand() * 0.04, r = i % 2 ? RIM + 1 + rand() * 4 : WORLD_R + 1 + rand() * 14;
    out.push({ m: `rock${1 + Math.floor(rand() * 4)}`, x: Math.cos(a) * r, z: Math.sin(a) * r, r: rand() * 360, s: r > WORLD_R ? 2.4 + rand() * rand() * 4 : 1 + rand() * 1.4 });
  }
  for (let i = 0; i < 130; i++) {
    const a = rand() * Math.PI * 2, r = WORLD_R + 3 + rand() * 22;
    out.push({ m: ['swirl1', 'swirl2', 'lightTree1', 'lightTree2'][Math.floor(rand() * 4)], x: Math.cos(a) * r, z: Math.sin(a) * r, r: rand() * 360, s: 1.2 + rand() });
  }
  return out;
}
/** cây thấp thêm cho từng nơi: củ sáng quanh đầm, cỏ nấm trên mép ba tầng mai rùa */
function extras(map: MapData): Plant[] {
  const rand = rng(map.seed + 17), out: Plant[] = [], { swamp, turtle } = map.spots;
  for (let i = 0; i < 160; i++) {
    const a = rand() * Math.PI * 2, d = 6 + rand() * (POND + 8), x = swamp.x + Math.cos(a) * d, z = swamp.z + Math.sin(a) * d;
    if (map.pathDist(x, z) > 1.5 && (!map.water || meshHeight(map, x, z) > map.water.y - 0.25)) out.push({ m: rand() < 0.65 ? 'bulb' : 'reed', x, z, r: rand() * 360, s: 0.8 + rand() * 0.8 });
  }
  const base = map.height(turtle.x, turtle.z);
  SHELL.forEach(([r, h], tier) => {
    for (let i = 0; i < 34 - tier * 8; i++) {
      const a = rand() * Math.PI * 2, d = r - 0.15 - rand() * 0.45;
      out.push({ m: ['fern', 'reed', 'reed', 'bulb'][Math.floor(rand() * 4)], x: turtle.x + Math.cos(a) * d, z: turtle.z + Math.sin(a) * d, y: base + h - 0.05, r: rand() * 360, s: 0.4 + rand() * 0.4 });
    }
  });
  return out;
}
