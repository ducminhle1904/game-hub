// Cây, bụi, đá: bốn BatchedMesh (cây, bụi thấp, đá, bóng đèn). Xa thì đổi bản ~far; tự loại món ngoài khung theo chỗ đã uốn cong.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { rng } from '@hub/core/math.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RIM, WORLD_R, type MapData, type Placed } from '../../../shared/map.ts';
import { bake, block, breathing, solid, swaying } from './materials.ts';
import { bendPoint } from './bend.ts';
import { meshHeight } from './terrain.ts';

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
interface Item { x: number; y: number; z: number; rad: number; hide: number; far: boolean; parts: { mesh: THREE.BatchedMesh; id: number; near: number; far: number }[] }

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
  const all: Placed[] = [...map.flora, ...rimRocks(map)];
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
  const trees = swaying(0.0065), lows = swaying(0.05), mats: Record<Group, THREE.Material> = { tree: trees.mat, low: lows.mat, rock: solid({ roughness: 0.9, color: new THREE.Color(0.82, 0.9, 1.3) }), glow: breathing(0xffc23c, 0.0065) };
  const root = new THREE.Group(), meshes = {} as Record<Group, THREE.BatchedMesh>, ids = {} as Record<Group, Map<string, number>>, items: Item[] = [];
  const main = { camera: null as THREE.Camera | null };
  for (const group of GROUPS) {
    const set = geos[group];
    let v = 0, ix = 0;
    for (const g of set.values()) { v += g.attributes.position.count; ix += g.index!.count; }
    const mesh = new THREE.BatchedMesh(all.length, Math.max(1, v), Math.max(1, ix), mats[group]);
    mesh.perObjectFrustumCulled = false; mesh.sortObjects = false; mesh.frustumCulled = false;
    mesh.castShadow = group === 'tree' || group === 'rock'; mesh.receiveShadow = group !== 'glow';
    if (group === 'tree') mesh.customDepthMaterial = trees.depth;
    meshes[group] = mesh; ids[group] = new Map();
    for (const [name, g] of set) { ids[group].set(name, mesh.addGeometry(g)); g.dispose(); }
    root.add(mesh);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), normal = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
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
    const mid = H(0, 0), y = mid - (mid - Math.min(e, w, so, no, mid)) * (1 - lean * 0.6) - (k.group === 'rock' ? 0.16 * f.s : 0.08 * f.s);
    m.compose(p.set(f.x, y, f.z), q.setFromAxisAngle(up, (f.r * Math.PI) / 180).premultiply(tilt), s.set(f.s, f.s * (big ? 1.2 : 1), f.s));
    const item: Item = { x: f.x, y: y + (k.h * f.s) / 2, z: f.z, rad: Math.max(k.h, k.w) * f.s * 0.8, hide: k.hide, far: false, parts: [] };
    for (const group of [k.group, 'glow'] as const) {
      const near = ids[group].get(f.m);
      if (near === undefined) continue;
      const mesh = meshes[group], id = mesh.addInstance(near);
      mesh.setMatrixAt(id, m);
      item.parts.push({ mesh, id, near, far: ids[group].get(`${f.m}~`) ?? near });
    }
    items.push(item);
  }
  // loại và đổi mức theo camera chính; lượt vẽ bóng dùng đúng danh sách của khung trước, chỉ bỏ cắt khung
  const frustum = new THREE.Frustum(), vp = new THREE.Matrix4(), sphere = new THREE.Sphere(), eye = new THREE.Vector3();
  const cull = (camera: THREE.Camera | null) => {
    if (camera) frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const it of items) {
      const d = Math.hypot(it.x - eye.x, it.z - eye.z);
      let shown = d < it.hide;
      if (shown && camera) { sphere.center.set(it.x, it.y, it.z); bendPoint(sphere.center, eye); sphere.radius = it.rad; shown = frustum.intersectsSphere(sphere); }
      else if (shown) shown = d < 42;
      const far = it.far ? d > FAR - 3 : d > FAR + 3;
      for (const part of it.parts) {
        part.mesh.setVisibleAt(part.id, shown);
        if (far !== it.far) part.mesh.setGeometryIdAt(part.id, far ? part.far : part.near);
      }
      it.far = far;
    }
  };
  for (const group of GROUPS) {
    const mesh = meshes[group];
    mesh.onBeforeRender = function (renderer, scene, camera, geometry, material, g) {
      main.camera = camera; eye.setFromMatrixPosition(camera.matrixWorld); cull(camera);
      THREE.BatchedMesh.prototype.onBeforeRender.call(this, renderer, scene, camera, geometry, material, g);
    };
    mesh.onBeforeShadow = function (...a: Parameters<THREE.BatchedMesh['onBeforeShadow']>) {
      cull(null);
      THREE.BatchedMesh.prototype.onBeforeShadow.apply(this, a);
    };
  }
  return {
    root,
    dispose() { for (const g of GROUPS) { meshes[g].dispose(); mats[g].dispose(); } trees.depth.dispose(); lows.depth.dispose(); root.clear(); },
  };
}
/** đá lởm chởm trên vách, ngoài tầm đi nên không cần va chạm; thêm ít cây trên cao nguyên để chân trời không trọc */
function rimRocks(map: MapData): Placed[] {
  const rand = rng(map.seed + 11), out: Placed[] = [];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 + rand() * 0.08, r = i % 2 ? RIM + 1 + rand() * 4 : WORLD_R + 1 + rand() * 14;
    // đá dưới chân vách nhỏ hơn: người còn đi tới được tới WORLD_R
    out.push({ m: `rock${1 + Math.floor(rand() * 4)}`, x: Math.cos(a) * r, z: Math.sin(a) * r, r: rand() * 360, s: r > WORLD_R ? 2.4 + rand() * rand() * 4 : 1 + rand() * 1.4 });
  }
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2, r = WORLD_R + 3 + rand() * 22;
    out.push({ m: ['swirl1', 'swirl2', 'lightTree1', 'lightTree2'][Math.floor(rand() * 4)], x: Math.cos(a) * r, z: Math.sin(a) * r, r: rand() * 360, s: 1.2 + rand() });
  }
  return out;
}
