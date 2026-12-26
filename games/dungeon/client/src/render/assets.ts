// Nạp model KayKit: mỗi pack 1 GLB, mỗi model 1 node, một bộ vật liệu thường và một bộ cho tường.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { surface } from './materials.ts';

export interface Part { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; wall: THREE.MeshStandardMaterial }
const parts = new Map<string, Part[]>();
const packs = new Map<string, Promise<void>>();

function loadPack(pack: string): Promise<void> {
  let p = packs.get(pack);
  if (!p) packs.set(pack, (p = loadGltf(`/models/kaykit/${pack}.glb`).then((g) => {
    const mats = new Map<string, Omit<Part, 'geo'>>();
    g.scene.updateMatrixWorld(true);
    for (const root of g.scene.children) {
      const list: Part[] = [];
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const src = o.material as THREE.MeshStandardMaterial;
        let m = mats.get(src.name);
        if (!m) {
          const map = src.map;
          if (map) { map.anisotropy = 8; map.colorSpace = THREE.SRGBColorSpace; }
          mats.set(src.name, (m = { mat: surface({ map, color: src.color }), wall: surface({ map, color: src.color }, true) }));
        }
        list.push({ geo: o.geometry, ...m });
      });
      parts.set(`${pack}/${root.name}`, list);
    }
  })));
  return p;
}
export const loadModels = async (ids: Iterable<string>, onProgress?: (p: number) => void): Promise<void> => {
  const names = [...new Set([...ids].map((i) => i.split('/')[0]))];
  let n = 0;
  await Promise.all(names.map((p) => loadPack(p).then(() => onProgress?.(++n / names.length))));
};
export function partsOf(id: string): Part[] {
  const p = parts.get(id);
  if (!p) throw new Error(`Chưa nạp model ${id}`);
  return p;
}
/** Mesh rời của một model, cho món đồ cử động. */
export function modelMesh(id: string, wall = false): THREE.Group {
  const g = new THREE.Group();
  for (const p of partsOf(id)) {
    const m = new THREE.Mesh(p.geo, wall ? p.wall : p.mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}
