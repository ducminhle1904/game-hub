// Nạp model: mỗi map một bộ GLB cùng phần dùng chung, mỗi model là 1 node; nhân vật và clip hoạt hình tách riêng.
import * as THREE from 'three';
import { joinBytes, type OnBytes } from '@hub/core/assets/glb.ts';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { packOf } from '../../../shared/catalog.ts';
import kits from './kits.json' with { type: 'json' };
import { solidMaterial, type SurfaceMaterial } from './materials.ts';

export interface Part { geo: THREE.BufferGeometry; mat: SurfaceMaterial; cut: SurfaceMaterial }
/** Bộ model nào nằm ở file nào: `tools/build-kits.ts`. */
const KIT = new Map(Object.entries(kits).flatMap(([kit, ids]) => ids.map((id) => [id, `prop-hunt/${kit}`] as const)));

const parts = new Map<string, Part[]>();
/** Theo pack chứ không theo file: món cùng pack nằm ở hai bộ vẫn chung texture và vật liệu, để gộp vẽ như cũ. */
const mats = new Map<string, { mat: SurfaceMaterial; cut: SurfaceMaterial }>();
const files = new Map<string, Promise<void>>();
/** `idOf`: đổi tên node trong file thành mã model. */
function loadFile(name: string, idOf: (node: string) => string, onBytes?: OnBytes): Promise<void> {
  const gltf = loadGltf(`/models/${name}.glb`, onBytes);
  let p = files.get(name);
  if (!p) files.set(name, (p = gltf.then((g) => {
    const maps = new Set<THREE.Texture>(), kept = new Set<THREE.Texture>();
    g.scene.updateMatrixWorld(true);
    for (const root of [...g.scene.children]) {
      const list: Part[] = [], id = idOf(root.name);
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const src = o.material as THREE.MeshStandardMaterial, key = `${packOf(id)}/${src.name}`, map = src.map;
        if (map) maps.add(map);
        let m = mats.get(key);
        if (!m) {
          if (map) { map.anisotropy = 4; map.colorSpace = THREE.SRGBColorSpace; kept.add(map); }
          mats.set(key, (m = { mat: solidMaterial(map, src.color, false), cut: solidMaterial(map, src.color, true) }));
        }
        o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
        list.push({ geo: o.geometry, ...m });
      });
      if (!parts.has(id)) parts.set(id, list);
    }
    // texture trùng với bộ nạp trước: trả bộ nhớ ngay, không chờ dọn rác
    for (const t of maps) if (!kept.has(t)) (t.image as Partial<ImageBitmap>).close?.();
  })));
  return p;
}
// GLTFLoader đổi tên node (bỏ dấu đặc biệt); tên model chỉ có chữ, số, gạch dưới nên giữ nguyên. Tên pack không có gạch dưới.
const loadKit = (kit: string, onBytes?: OnBytes) => loadFile(kit, (n) => n.replace('_', '/'), onBytes);
const loadPack = (pack: string) => loadFile(`kaykit/${pack}`, (n) => `${pack}/${n}`);

export const partsOf = (id: string): Part[] => {
  const p = parts.get(id);
  if (!p) throw new Error(`Chưa nạp model ${id}`);
  return p;
};
/** Nạp đủ các model. Món không có trong bộ nào (map vừa sửa, trang xem model) hoặc bộ tải hỏng thì lùi về nguyên pack. */
export async function loadModels(ids: Iterable<string>, onProgress?: (k: number) => void): Promise<void> {
  const lack = () => [...new Set(ids)].filter((id) => !parts.has(id));
  const need = [...new Set(lack().map((id) => KIT.get(id)))].filter((k) => k !== undefined), bytes = joinBytes(need.length, (k) => onProgress?.(k));
  await Promise.allSettled(need.map((k, i) => loadKit(k, bytes[i])));
  await Promise.all([...new Set(lack().map(packOf))].map((p) => loadPack(p)));
}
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

export { loadChar, type CharAsset } from '@hub/core/assets/character.ts';
