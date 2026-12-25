// Nạp model: mỗi pack 1 GLB, mỗi model là 1 node; nhân vật và clip hoạt hình tách riêng.
import * as THREE from 'three';
import { loadGltf, type GLTF } from '@hub/core/assets/gltf.ts';
import { packOf } from '../../../shared/catalog.ts';
import { solidMaterial, type SurfaceMaterial } from './materials.ts';

export interface Part { geo: THREE.BufferGeometry; mat: SurfaceMaterial; cut: SurfaceMaterial }
const file = (name: string): Promise<GLTF> => loadGltf(`/models/kaykit/${name}.glb`);

const parts = new Map<string, Part[]>();
const packs = new Map<string, Promise<void>>();
export function loadPack(pack: string): Promise<void> {
  let p = packs.get(pack);
  if (!p) packs.set(pack, (p = file(pack).then((g) => {
    const mats = new Map<string, { mat: SurfaceMaterial; cut: SurfaceMaterial }>();
    g.scene.updateMatrixWorld(true);
    for (const root of [...g.scene.children]) {
      const list: Part[] = [];
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const src = o.material as THREE.MeshStandardMaterial;
        let m = mats.get(src.name);
        if (!m) {
          const map = src.map;
          if (map) { map.anisotropy = 4; map.colorSpace = THREE.SRGBColorSpace; }
          mats.set(src.name, (m = { mat: solidMaterial(map, src.color, false), cut: solidMaterial(map, src.color, true) }));
        }
        o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
        list.push({ geo: o.geometry, ...m });
      });
      // GLTFLoader đổi tên node (bỏ dấu đặc biệt); tên trong pack chỉ có chữ, số, gạch dưới nên giữ nguyên.
      parts.set(`${pack}/${root.name}`, list);
    }
  })));
  return p;
}
export const partsOf = (id: string): Part[] => {
  const p = parts.get(id);
  if (!p) throw new Error(`Chưa nạp model ${id}`);
  return p;
};
export const loadModels = async (ids: Iterable<string>, onOne?: () => void): Promise<void> => {
  await Promise.all([...new Set([...ids].map(packOf))].map((p) => loadPack(p).then(onOne)));
};
/** Mesh rời (không gộp) của một model. */
export function modelMesh(id: string, cut = false): THREE.Group {
  const g = new THREE.Group();
  for (const p of partsOf(id)) {
    const m = new THREE.Mesh(p.geo, cut ? p.cut : p.mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

export interface CharAsset { scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip> }
const chars = new Map<string, Promise<CharAsset>>();
export function loadChar(name: string): Promise<CharAsset> {
  let p = chars.get(name);
  if (!p) chars.set(name, (p = (async () => {
    const skel = name.startsWith('Skeleton');
    const [c, a] = await Promise.all([file(`char_${name.toLowerCase()}`), file(skel ? 'anim_skeleton' : 'anim_hero')]);
    c.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      const src = o.material as THREE.MeshStandardMaterial;
      if (src.name === 'Glow') { src.emissive.set(0x7fe8ff); src.emissiveIntensity = 3; src.color.set(0x7fe8ff); }
      else { src.roughness = 0.9; src.metalness = 0; }
    });
    return { scene: c.scene, clips: new Map(a.animations.map((x) => [x.name, x])) };
  })()));
  return p;
}
